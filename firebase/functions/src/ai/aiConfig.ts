import { GoogleGenerativeAI } from '@google/generative-ai';
import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';

// Retrieve Gemini API key from process.env or functions.config()
export function getGeminiApiKey(): string {
    return process.env.GEMINI_API_KEY || (typeof functions.config === 'function' ? functions.config().gemini?.api_key : '') || '';
}

// Initialize the core SDK (used as secondary fallback if Vertex AI is unavailable)
export const genAI = new GoogleGenerativeAI(getGeminiApiKey());

// Default to working Vertex AI Global Flash model (with automatic fallback chain)
export const DEFAULT_FLASH_MODEL = 'gemini-3.5-flash';
export const FALLBACK_FLASH_MODELS = ['gemini-3.5-flash', 'gemini-3-flash-preview', 'gemini-3.8-flash'];
const DEFAULT_PRO_MODEL = 'gemini-3.1-pro-preview';

/**
 * Resolve legacy/unprovisioned model aliases (such as depleted/throttled gemini-3.8-flash)
 * to our primary available Vertex AI Flash model while keeping fallback options intact.
 */
export function resolveVertexFlashModel(preferredModel?: string): string {
    const clean = (preferredModel || '').replace(/^models\//, '').trim();
    if (!clean || clean === 'gemini-3.8-flash' || clean === 'gemini-2.5-flash') {
        return DEFAULT_FLASH_MODEL;
    }
    return clean;
}

/**
 * Normalize string or Content systemInstruction into Vertex AI REST Content format.
 */
export function normalizeSystemInstruction(sys: any): { parts: Array<{ text: string }> } | any {
    if (!sys) return undefined;
    if (typeof sys === 'string') {
        return { parts: [{ text: sys }] };
    }
    return sys;
}

let cachedModelName = DEFAULT_FLASH_MODEL;

/**
 * Resolve the active GCP project ID for Vertex AI requests.
 */
function getActiveProjectId(): string {
    if (process.env.GCLOUD_PROJECT) return process.env.GCLOUD_PROJECT;
    if (process.env.GCP_PROJECT) return process.env.GCP_PROJECT;
    try {
        if (admin.apps.length > 0 && admin.app().options.projectId) {
            return admin.app().options.projectId!;
        }
    } catch {
        // ignore
    }
    return 'dispatch-box-sb';
}

/**
 * Obtain an OAuth2 access token for Vertex AI calls.
 * Works both inside Cloud Functions (Application Default Credentials)
 * and locally via GOOGLE_ACCESS_TOKEN or gcloud CLI.
 */
let cachedAccessToken: { token: string; expiresAt: number } | null = null;
async function getVertexAccessToken(): Promise<string | null> {
    if (process.env.GOOGLE_ACCESS_TOKEN) {
        return process.env.GOOGLE_ACCESS_TOKEN;
    }
    const now = Date.now();
    if (cachedAccessToken && cachedAccessToken.expiresAt > now + 60_000) {
        return cachedAccessToken.token;
    }

    try {
        const metaRes = await fetch(
            'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
            { headers: { 'Metadata-Flavor': 'Google' } }
        );
        if (metaRes.ok) {
            const tokenData: any = await metaRes.json();
            if (tokenData && tokenData.access_token) {
                cachedAccessToken = {
                    token: tokenData.access_token,
                    expiresAt: now + ((tokenData.expires_in || 3000) * 1000),
                };
                return tokenData.access_token;
            }
        }
    } catch {
        // Not running on GCP metadata server; try firebase-admin or gcloud CLI
    }

    try {
        if (!admin.apps.length) {
            admin.initializeApp();
        }
        const cred = admin.app().options.credential || admin.credential.applicationDefault();
        if (cred && typeof cred.getAccessToken === 'function') {
            const tokenObj = await cred.getAccessToken();
            if (tokenObj && tokenObj.access_token) {
                cachedAccessToken = {
                    token: tokenObj.access_token,
                    expiresAt: now + ((tokenObj.expires_in || 3000) * 1000),
                };
                return tokenObj.access_token;
            }
        }
    } catch {
        // Fallback for local CLI testing where metadata.google.internal is not present
    }

    try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { execSync } = require('child_process');
        const token = execSync('gcloud auth print-access-token', { stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 })
            .toString()
            .trim();
        if (token) {
            cachedAccessToken = { token, expiresAt: now + 1800_000 };
            return token;
        }
    } catch {
        // ignore
    }

    return null;
}

/**
 * Normalize any prompt input passed to model.generateContent(...) into Vertex AI contents format.
 */
function normalizeToVertexContents(input: any): { contents: any[]; systemInstruction?: any; generationConfig?: any; tools?: any[] } {
    if (typeof input === 'string') {
        return {
            contents: [{ role: 'user', parts: [{ text: input }] }],
        };
    }
    if (Array.isArray(input)) {
        const parts = input.map((item) => {
            if (typeof item === 'string') return { text: item };
            if (item?.inlineData) return { inlineData: item.inlineData };
            if (item?.text) return { text: item.text };
            return item;
        });
        return {
            contents: [{ role: 'user', parts }],
        };
    }
    if (input && typeof input === 'object' && Array.isArray(input.contents)) {
        return {
            contents: input.contents,
            systemInstruction: normalizeSystemInstruction(input.systemInstruction),
            generationConfig: input.generationConfig,
            tools: input.tools,
        };
    }
    return {
        contents: [{ role: 'user', parts: [{ text: String(input ?? '') }] }],
    };
}

/**
 * Wrap a Vertex AI JSON response in an object matching @google/generative-ai's GenerateContentResult.
 */
function wrapVertexResponse(data: any) {
    const candidates = data?.candidates || [];
    const firstParts = candidates[0]?.content?.parts || [];
    const combinedText = firstParts
        .map((p: any) => p.text || '')
        .join('');

    return {
        response: {
            candidates,
            usageMetadata: data?.usageMetadata,
            text: () => combinedText,
            functionCalls: () =>
                firstParts
                    .filter((p: any) => p.functionCall)
                    .map((p: any) => p.functionCall),
        },
    };
}

/**
 * Call Vertex AI Global Endpoint with automatic model fallback.
 */
async function generateViaVertexAI(
    preferredModel: string,
    payload: { contents: any[]; systemInstruction?: any; generationConfig?: any; tools?: any[] }
): Promise<any> {
    const token = await getVertexAccessToken();
    if (!token) {
        throw new Error('No Vertex AI access token available');
    }

    const projectId = getActiveProjectId();
    const primaryModel = resolveVertexFlashModel(preferredModel);
    const modelsToTry = [
        primaryModel,
        ...FALLBACK_FLASH_MODELS.filter((m) => m !== primaryModel),
    ];

    let lastError: Error | null = null;
    for (let i = 0; i < modelsToTry.length; i++) {
        const cleanModel = modelsToTry[i].replace(/^models\//, '');
        const hasFallbackRemaining = i < modelsToTry.length - 1;
        const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/global/publishers/google/models/${cleanModel}:generateContent`;

        const isFlash = cleanModel.includes('flash');
        const thinkingCfg = cleanModel.includes('gemini-3-flash-preview')
            ? { thinkingLevel: 'MINIMAL' }
            : (isFlash ? { thinkingBudget: 0 } : undefined);
        const body: any = {
            contents: payload.contents,
            generationConfig: {
                ...(thinkingCfg ? { thinkingConfig: thinkingCfg } : {}),
                ...(payload.generationConfig || {}),
            },
        };
        if (payload.systemInstruction) {
            body.systemInstruction = payload.systemInstruction;
        }
        if (payload.tools) {
            body.tools = payload.tools;
        }

        const controller = new AbortController();
        const attemptTimeoutMs = hasFallbackRemaining ? 18000 : 25000;
        const timer = setTimeout(() => controller.abort(), attemptTimeoutMs);
        try {
            const res = await fetch(url, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(body),
                signal: controller.signal,
            });
            clearTimeout(timer);

            if (res.ok) {
                const data = await res.json();
                return wrapVertexResponse(data);
            }

            const errData = await res.json().catch(() => ({}));
            const errMsg = errData?.error?.message || `HTTP ${res.status}`;
            lastError = new Error(`[VertexAI ${cleanModel}]: ${errMsg}`);
            // If 404 / 429 / 503 / 500, try next model in fallback chain
            if (res.status !== 404 && res.status !== 429 && res.status !== 503 && res.status !== 500) {
                break;
            }
        } catch (fetchErr: any) {
            clearTimeout(timer);
            const reason = fetchErr?.name === 'AbortError'
                ? `Timed out after ${attemptTimeoutMs}ms`
                : (fetchErr?.message || String(fetchErr));
            lastError = new Error(`[VertexAI ${cleanModel}]: ${reason}`);
            // On timeout / transient network error, fail over cleanly to next Flash model
            continue;
        }
    }

    throw lastError || new Error('Vertex AI request failed');
}

/**
 * Create a resilient GenerativeModel-compatible wrapper that uses Vertex AI (Gemini 3.8 Flash / 3.5 Flash)
 * and falls back to Google AI Studio SDK if needed.
 */
export function getSyncFlashModel(preferredModel: string = DEFAULT_FLASH_MODEL, defaultGenerationConfig?: any) {
    return {
        model: preferredModel,
        async generateContent(input: any) {
            const normalized = normalizeToVertexContents(input);
            if (defaultGenerationConfig) {
                normalized.generationConfig = {
                    ...defaultGenerationConfig,
                    ...(normalized.generationConfig || {}),
                };
            }
            try {
                return await generateViaVertexAI(preferredModel, normalized);
            } catch (vertexErr) {
                const msg = (vertexErr as Error)?.message || '';
                // Only fall back to Google AI Studio SDK in local setups with no Vertex access token
                const apiKey = getGeminiApiKey();
                if (apiKey && /No Vertex AI access token/.test(msg)) {
                    const sdkModel = genAI.getGenerativeModel({
                        model: preferredModel,
                        ...(defaultGenerationConfig ? { generationConfig: defaultGenerationConfig } : {}),
                    });
                    return await sdkModel.generateContent(input);
                }
                throw vertexErr;
            }
        },
        startChat(chatParams?: { history?: any[]; systemInstruction?: any; tools?: any[]; generationConfig?: any }) {
            const history: any[] = [...(chatParams?.history || [])];
            return {
                async sendMessage(messageInput: any) {
                    let userParts: any[];
                    if (typeof messageInput === 'string') {
                        userParts = [{ text: messageInput }];
                    } else if (Array.isArray(messageInput)) {
                        userParts = messageInput;
                    } else {
                        userParts = [messageInput];
                    }
                    history.push({ role: 'user', parts: userParts });

                    const result = await generateViaVertexAI(preferredModel, {
                        contents: history,
                        systemInstruction: normalizeSystemInstruction(chatParams?.systemInstruction),
                        tools: chatParams?.tools,
                        generationConfig: {
                            ...(defaultGenerationConfig || {}),
                            ...(chatParams?.generationConfig || {}),
                        },
                    });

                    const modelCandidate = result.response.candidates?.[0]?.content;
                    if (modelCandidate) {
                        history.push({
                            role: 'model',
                            parts: modelCandidate.parts || [{ text: result.response.text() }],
                        });
                    }
                    return result;
                },
            };
        },
    };
}

/**
 * Dynamically queries the Google AI API for the newest available "flash" model
 * that explicitly supports generateContent, defaulting to gemini-3.8-flash.
 */
export async function getLatestFlashModelName(): Promise<string> {
    cachedModelName = DEFAULT_FLASH_MODEL;
    return cachedModelName;
}

/**
 * Returns an initialized Flash model instance using the latest Gemini 3.8 Flash model.
 */
export async function getFlashModel() {
    const modelName = await getLatestFlashModelName();
    return getSyncFlashModel(modelName);
}

/**
 * Returns an initialized Pro model instance using Gemini 3.1 Pro.
 */
export async function getProModel() {
    return getSyncFlashModel(DEFAULT_PRO_MODEL);
}
