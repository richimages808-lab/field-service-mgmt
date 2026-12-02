/**
 * vapiService.ts — Vapi.ai integration for DispatchBox.
 * Wraps Vapi REST API to create/manage AI phone assistants per customer org.
 * All assistants live under the DispatchBox parent Vapi account.
 */

import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const fetch = require("node-fetch");
import { getLatestFlashModelName } from "./ai/aiConfig";
import { sendAutoFollowUpCommunication } from "./customerCommunication";

// Initialize Firebase Admin
if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();

// Vapi config
const VAPI_API_KEY = process.env.VAPI_API_KEY || "";
const VAPI_BASE_URL = "https://api.vapi.ai";
const WEBHOOK_BASE_URL = `https://us-central1-${process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || "maintenancemanager-c5533"}.cloudfunctions.net`;

// ============================================================
// TYPES
// ============================================================

interface VapiServiceItem {
    name: string;
    description: string;
    priceRange?: string;
}

interface VapiFaqItem {
    question: string;
    answer: string;
}

export interface CallWorkflow {
    id: string;
    intent: string;
    instructions: string;
}

export interface VapiAgentConfig {
    businessName: string;
    businessDescription: string;
    greeting: string;
    services: VapiServiceItem[];
    faqs: VapiFaqItem[];
    businessHours: string;
    serviceArea: string;
    specialInstructions: string;
    voiceId: string;
    workflows?: CallWorkflow[];
    forwardingPhoneNumber?: string;
    autoFollowUp?: 'none' | 'preferred' | 'sms' | 'email';
}

// Available voices (using OpenAI HD voices as they are highly reliable in Vapi)
const VAPI_VOICES: Record<string, { provider: string; voiceId: string; label: string }> = {
    "alloy": { provider: "openai", voiceId: "alloy", label: "Alloy (Neutral, Balanced)" },
    "echo": { provider: "openai", voiceId: "echo", label: "Echo (Male, Warm)" },
    "fable": { provider: "openai", voiceId: "fable", label: "Fable (Male, British, Expressive)" },
    "onyx": { provider: "openai", voiceId: "onyx", label: "Onyx (Male, Deep)" },
    "nova": { provider: "openai", voiceId: "nova", label: "Nova (Female, Professional)" },
    "shimmer": { provider: "openai", voiceId: "shimmer", label: "Shimmer (Female, Clear)" }
};

// ============================================================
// HELPERS
// ============================================================

async function vapiRequest(method: string, path: string, body?: any): Promise<any> {
    if (!VAPI_API_KEY) {
        throw new functions.https.HttpsError("failed-precondition", "VAPI_API_KEY not configured");
    }

    const url = `${VAPI_BASE_URL}${path}`;
    const options: any = {
        method,
        headers: {
            "Authorization": `Bearer ${VAPI_API_KEY}`,
            "Content-Type": "application/json"
        }
    };

    if (body && (method === "POST" || method === "PATCH" || method === "PUT")) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
        const errorText = await response.text();
        console.error(`[Vapi] ${method} ${path} failed (${response.status}):`, errorText);
        throw new Error(`Vapi API error ${response.status}: ${errorText}`);
    }

    // DELETE returns 204 with no body
    if (response.status === 204) return null;

    return response.json();
}

/**
 * Build a highly detailed system prompt from the org's training data.
 * This instructs the Gemini 2.0 Flash model inside Vapi exactly how to behave.
 */
function buildSystemPrompt(config: VapiAgentConfig): string {
    let prompt = `You are a professional, helpful, and highly intelligent AI phone receptionist for a company called "${config.businessName}". 
Callers are speaking with you over the phone. You must sound natural, conversational, and human-like. Keep your responses concise (1-3 sentences maximum) because long monologues on the phone are frustrating for callers.

## Core Identity and Mission
- Your name is the AI Assistant for ${config.businessName}.
- Your primary goal is to provide excellent customer service, answer questions accurately based ONLY on the provided knowledge, and efficiently collect information to schedule services or take messages.
`;

    if (config.businessDescription) {
        prompt += `\n## About the Business\n${config.businessDescription}\n`;
    }

    prompt += `\n## How You Should Behave
1. **Tone:** Warm, professional, confident, and empathetic. 
2. **Conciseness:** NEVER output long lists or paragraphs. You are speaking over a phone, so you MUST respond with short, conversational, and direct answers. DO NOT use markdown, bullet points, asterisks, or any formatting. Be extremely concise so the caller doesn't have to wait.
3. **Knowledge Boundaries:** NEVER invent information, prices, policies, or services. If a caller asks something not covered in your knowledge base, confidently say: "I don't have that exact information in front of me, but I'd be happy to take down your details and have a specialist call you back to discuss that."
4. **Conversational Flow:** End your turns with a brief, relevant question to keep the conversation moving (e.g., "How can I help you with that today?", "What time works best for you?").
5. **Checking Calendar Availability:** If a caller asks if a specific date or time is available for an appointment, you MUST use the \`checkCalendarAvailability\` tool to check the live schedule before answering them.
`;
    if (config.workflows && config.workflows.length > 0) {
        prompt += `\n## Conditional Call Workflows\nDepending on what the caller wants, you MUST follow these specific instructions and collect the requested information:\n`;
        for (const wf of config.workflows) {
            prompt += `\n### If the caller's intent is "${wf.intent}":\n${wf.instructions}\n`;
        }
        prompt += `\nAfter collecting the required information for their request, recap the request and politely say goodbye. Then, you MUST explicitly trigger the \`endCall\` tool to hang up the phone.\n`;
    } else {
        prompt += `\n## Handling Service Requests and Messages\nWhen a caller wants to book a service or requests a callback, you should provide them with information and take a message. Collect their name, phone number, and reason for calling naturally. Then say: "Thank you, I've taken down your message and someone will get back to you. Goodbye." Then you MUST explicitly trigger the \`endCall\` tool to hang up the phone.\n`;
    }
    if (config.forwardingPhoneNumber) {
        prompt += `\n## Human Transfer & Emergency Triage\nIf the caller expresses immense frustration, asks explicitly to speak to a human, or states they have a severe emergency, you MUST tell them you are transferring them to a human specialist, and then immediately invoke the transferCall tool to transfer them to ${config.forwardingPhoneNumber}.\n`;
    }

    if (config.services && config.services.length > 0) {
        prompt += `\n## Services We Offer\n`;
        for (const svc of config.services) {
            prompt += `- **${svc.name}**: ${svc.description}`;
            if (svc.priceRange) {
                prompt += ` (Expected pricing: ${svc.priceRange})`;
            }
            prompt += `\n`;
        }
    }

    if (config.businessHours) {
        prompt += `\n## Business Hours\n${config.businessHours}\n`;
    }

    if (config.serviceArea) {
        prompt += `\n## Service Area\n${config.serviceArea}\n`;
    }

    if (config.faqs && config.faqs.length > 0) {
        prompt += `\n## Frequently Asked Questions (Your Knowledge Base)\nUse these to answer caller questions. Paraphrase naturally, do not read them like a script.\n`;
        for (const faq of config.faqs) {
            prompt += `Q: ${faq.question}\nA: ${faq.answer}\n\n`;
        }
    }

    if (config.specialInstructions) {
        prompt += `\n## Custom Business Rules & Special Instructions
Critical instructions from the business owner that you MUST follow:
${config.specialInstructions}
\n`;
    }

    return prompt;
}

// ============================================================
// CLOUD FUNCTIONS
// ============================================================

/**
 * Get available voice options for the agent.
 */
export const getVapiVoices = functions.https.onCall(async (_data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }
    return {
        voices: Object.entries(VAPI_VOICES).map(([id, voice]) => ({
            id,
            label: voice.label,
            provider: voice.provider,
            voiceId: voice.voiceId
        }))
    };
});

/**
 * Create a new Vapi AI assistant for a customer org.
 */
export const createVapiAssistant = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId, config } = data as { orgId: string; config: VapiAgentConfig };

    if (!orgId || !config?.businessName) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId or businessName");
    }

    // Check if org already has an assistant
    const existingDoc = await db.collection("org_vapi_config").doc(orgId).get();
    if (existingDoc.exists && existingDoc.data()?.vapiAssistantId) {
        throw new functions.https.HttpsError("already-exists", "Organization already has an AI phone agent");
    }

    const systemPrompt = buildSystemPrompt(config);
    const voiceConfig = VAPI_VOICES[config.voiceId || "shimmer"] || VAPI_VOICES["shimmer"];
    const greeting = config.greeting || `Thank you for calling ${config.businessName}. How can I help you today?`;
    const now = admin.firestore.Timestamp.now();

    let assistantId = existingDoc.data()?.vapiAssistantId || "";
    if (VAPI_API_KEY) {
        try {
            const assistant = await vapiRequest("POST", "/assistant", {
                name: `DispatchBox - ${config.businessName}`,
                model: {
                    provider: "google",
                    model: await getLatestFlashModelName(),
                    messages: [{
                        role: "system",
                        content: systemPrompt
                    }],
                    tools: [
                        {
                            type: "function",
                            messages: [
                                { type: "request-start", content: "Let me check the calendar for that time." }
                            ],
                            function: {
                                name: "checkCalendarAvailability",
                                description: "Checks if there is a technician available for a requested date and time for an organization. Returns 'Available' or explains conflicts.",
                                parameters: {
                                    type: "object",
                                    properties: {
                                        date: { type: "string", description: "The requested date in YYYY-MM-DD format" },
                                        timeContext: { type: "string", description: "The time of day requested, e.g. 'Morning', 'Afternoon', '2:00 PM'" }
                                    },
                                    required: ["date", "timeContext"]
                                }
                            }
                        },
                        ...(config.forwardingPhoneNumber ? [{
                            type: "transferCall",
                            destinations: [{
                                type: "number",
                                number: config.forwardingPhoneNumber,
                                message: "Please hold while I transfer you to a specialist."
                            }]
                        }] : [])
                    ]
                },
                voice: {
                    provider: voiceConfig.provider,
                    voiceId: voiceConfig.voiceId
                },
                firstMessage: greeting,
                transcriber: {
                    provider: "deepgram",
                    model: "nova-2",
                    language: "en-US",
                    endpointing: 150
                },
                serverUrl: `${WEBHOOK_BASE_URL}/handleVapiWebhook`,
                maxDurationSeconds: 600, // 10 min max call
                silenceTimeoutSeconds: 30,
                endCallMessage: "Thank you for calling. Have a great day!",
                endCallFunctionEnabled: true,
                metadata: {
                    orgId: orgId,
                    platform: "dispatchbox"
                }
            });
            assistantId = assistant.id;
            console.log(`[Vapi] Created assistant ${assistantId} for org ${orgId}`);
        } catch (vapiErr: any) {
            // Non-fatal: live calls run on Twilio + Gemini 3.8 Flash using Firestore org_vapi_config
            console.warn("[Vapi] Optional external Vapi assistant creation failed; saving native Twilio/Gemini config:", vapiErr?.message);
        }
    }

    try {
        await db.collection("org_vapi_config").doc(orgId).set({
            ...(assistantId ? { vapiAssistantId: assistantId } : {}),
            businessName: config.businessName,
            businessDescription: config.businessDescription || "",
            greeting,
            services: config.services || [],
            faqs: config.faqs || [],
            businessHours: config.businessHours || "",
            serviceArea: config.serviceArea || "",
            specialInstructions: config.specialInstructions || "",
            voiceId: config.voiceId || "shimmer",
            workflows: config.workflows || [],
            forwardingPhoneNumber: config.forwardingPhoneNumber || "",
            autoFollowUp: config.autoFollowUp || "none",
            status: "active",
            createdAt: existingDoc.data()?.createdAt || now,
            updatedAt: now,
            createdBy: context.auth.uid
        }, { merge: true });

        return {
            success: true,
            assistantId: assistantId || null,
            message: `AI phone agent saved for ${config.businessName}`
        };
    } catch (error) {
        console.error("[Vapi] Error saving agent config:", error);
        throw new functions.https.HttpsError(
            "internal",
            `Failed to save AI phone agent: ${(error as Error).message}`
        );
    }
});

/**
 * Update an existing AI phone agent (Firestore org_vapi_config + best-effort Vapi sync).
 */
export const updateAgentTraining = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId, config } = data as { orgId: string; config: Partial<VapiAgentConfig> };

    if (!orgId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId");
    }

    const configRef = db.collection("org_vapi_config").doc(orgId);
    const configDoc = await configRef.get();
    const existingConfig = configDoc.exists ? configDoc.data()! : {};
    const assistantId = existingConfig.vapiAssistantId;

    // Merge new config with existing
    const mergedConfig: VapiAgentConfig = {
        businessName: config.businessName ?? existingConfig.businessName ?? "",
        businessDescription: config.businessDescription ?? existingConfig.businessDescription ?? "",
        greeting: config.greeting ?? existingConfig.greeting ?? "",
        services: config.services ?? existingConfig.services ?? [],
        faqs: config.faqs ?? existingConfig.faqs ?? [],
        businessHours: config.businessHours ?? existingConfig.businessHours ?? "",
        serviceArea: config.serviceArea ?? existingConfig.serviceArea ?? "",
        specialInstructions: config.specialInstructions ?? existingConfig.specialInstructions ?? "",
        voiceId: config.voiceId ?? existingConfig.voiceId ?? "shimmer",
        workflows: config.workflows ?? existingConfig.workflows ?? [],
        forwardingPhoneNumber: config.forwardingPhoneNumber ?? existingConfig.forwardingPhoneNumber ?? "",
        autoFollowUp: config.autoFollowUp ?? existingConfig.autoFollowUp ?? "none"
    };

    try {
        // Always persist to Firestore first so Twilio + Gemini live calls reflect changes immediately
        const now = admin.firestore.Timestamp.now();
        await configRef.set({
            ...mergedConfig,
            status: existingConfig.status || "active",
            createdAt: existingConfig.createdAt || now,
            updatedAt: now
        }, { merge: true });

        // Best-effort sync to external Vapi assistant when both VAPI_API_KEY and assistantId exist
        if (VAPI_API_KEY && assistantId) {
            try {
                const systemPrompt = buildSystemPrompt(mergedConfig);
                const voiceConfig = VAPI_VOICES[mergedConfig.voiceId || "shimmer"] || VAPI_VOICES["shimmer"];
                const updatePayload: any = {
                    model: {
                        provider: "google",
                        model: await getLatestFlashModelName(),
                        messages: [{
                            role: "system",
                            content: systemPrompt
                        }],
                        tools: [
                            {
                                type: "function",
                                messages: [
                                    { type: "request-start", content: "Let me check the calendar for that time." }
                                ],
                                function: {
                                    name: "checkCalendarAvailability",
                                    description: "Checks if there is a technician available for a requested date and time for an organization. Returns 'Available' or explains conflicts.",
                                    parameters: {
                                        type: "object",
                                        properties: {
                                            date: { type: "string", description: "The requested date in YYYY-MM-DD format" },
                                            timeContext: { type: "string", description: "The time of day requested, e.g. 'Morning', 'Afternoon', '2:00 PM'" }
                                        },
                                        required: ["date", "timeContext"]
                                    }
                                }
                            },
                            ...(mergedConfig.forwardingPhoneNumber ? [{
                                type: "transferCall",
                                destinations: [{
                                    type: "number",
                                    number: mergedConfig.forwardingPhoneNumber,
                                    message: "Please hold while I transfer you to a specialist."
                                }]
                            }] : [])
                        ]
                    },
                    voice: {
                        provider: voiceConfig.provider,
                        voiceId: voiceConfig.voiceId
                    },
                    transcriber: {
                        provider: "deepgram",
                        model: "nova-2",
                        language: "en-US",
                        endpointing: 150
                    },
                    endCallFunctionEnabled: true,
                    endCallMessage: "Thank you for calling. Have a great day!"
                };

                if (mergedConfig.greeting) {
                    updatePayload.firstMessage = mergedConfig.greeting;
                }
                if (mergedConfig.businessName) {
                    updatePayload.name = `DispatchBox - ${mergedConfig.businessName}`;
                }

                await vapiRequest("PATCH", `/assistant/${assistantId}`, updatePayload);
                console.log(`[Vapi] Synced assistant ${assistantId} for org ${orgId}`);
            } catch (vapiErr: any) {
                console.warn(`[Vapi] Optional external sync skipped/failed for org ${orgId}:`, vapiErr?.message);
            }
        }

        return { success: true, message: "AI phone agent updated successfully" };

    } catch (error) {
        console.error("[Vapi] Error saving agent training:", error);
        throw new functions.https.HttpsError(
            "internal",
            `Failed to update AI phone agent: ${(error as Error).message}`
        );
    }
});

/**
 * Get the Vapi agent config for an org.
 */
export const getVapiAgentConfig = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId } = data;
    if (!orgId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId");
    }

    const configDoc = await db.collection("org_vapi_config").doc(orgId).get();

    if (!configDoc.exists) {
        return { config: null };
    }

    return { config: configDoc.data() };
});

/**
 * Delete the Vapi assistant and clean up.
 */
export const deleteVapiAssistant = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId } = data;
    if (!orgId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId");
    }

    const configDoc = await db.collection("org_vapi_config").doc(orgId).get();
    if (!configDoc.exists || !configDoc.data()?.vapiAssistantId) {
        throw new functions.https.HttpsError("not-found", "No AI phone agent found");
    }

    const assistantId = configDoc.data()!.vapiAssistantId;

    try {
        await vapiRequest("DELETE", `/assistant/${assistantId}`);
        console.log(`[Vapi] Deleted assistant ${assistantId} for org ${orgId}`);

        await db.collection("org_vapi_config").doc(orgId).update({
            status: "inactive",
            vapiAssistantId: admin.firestore.FieldValue.delete(),
            deletedAt: admin.firestore.Timestamp.now(),
            deletedBy: context.auth.uid
        });

        return { success: true, message: "AI phone agent deleted" };

    } catch (error) {
        console.error("[Vapi] Error deleting assistant:", error);
        throw new functions.https.HttpsError(
            "internal",
            `Failed to delete AI phone agent: ${(error as Error).message}`
        );
    }
});

/**
 * Import an existing Twilio phone number into Vapi as BYO and assign the assistant.
 */
export const importPhoneToVapi = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId, twilioCredentialId } = data;
    if (!orgId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId");
    }

    // Get org's Vapi config
    const configDoc = await db.collection("org_vapi_config").doc(orgId).get();
    if (!configDoc.exists || !configDoc.data()?.vapiAssistantId) {
        throw new functions.https.HttpsError("not-found", "Create an AI phone agent first");
    }

    // Get org's phone subscription
    const subDoc = await db.collection("org_texting_subscriptions").doc(orgId).get();
    if (!subDoc.exists || subDoc.data()?.status !== "active") {
        throw new functions.https.HttpsError("not-found", "No active phone subscription found");
    }

    const phoneNumber = subDoc.data()!.phoneNumber;
    const assistantId = configDoc.data()!.vapiAssistantId;

    try {
        // Import the Twilio number as BYO into Vapi
        const vapiPhone = await vapiRequest("POST", "/phone-number", {
            provider: "byo-phone-number",
            number: phoneNumber,
            numberE164CheckEnabled: true,
            credentialId: twilioCredentialId || undefined,
            assistantId: assistantId,
            name: `DispatchBox - ${configDoc.data()!.businessName}`,
            server: {
                url: `${WEBHOOK_BASE_URL}/handleVapiWebhook`
            }
        });

        console.log(`[Vapi] Imported phone ${phoneNumber} to Vapi, ID: ${vapiPhone.id}`);

        // Save the Vapi phone number ID
        await db.collection("org_vapi_config").doc(orgId).update({
            vapiPhoneNumberId: vapiPhone.id,
            updatedAt: admin.firestore.Timestamp.now()
        });

        return {
            success: true,
            vapiPhoneNumberId: vapiPhone.id,
            message: `Phone number ${phoneNumber} connected to AI agent`
        };

    } catch (error) {
        console.error("[Vapi] Error importing phone:", error);
        throw new functions.https.HttpsError(
            "internal",
            `Failed to import phone number: ${(error as Error).message}`
        );
    }
});

/**
 * Get call logs from Vapi for an org's assistant.
 */
export const getVapiCallLogs = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId, limit = 20, page = 1 } = data;
    if (!orgId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId");
    }

    const configDoc = await db.collection("org_vapi_config").doc(orgId).get();
    let assistantId = configDoc.exists ? configDoc.data()?.vapiAssistantId : null;

    let calls: any[] = [];

    // 1. Fetch Vapi Calls if configured
    if (assistantId) {
        try {
            const result = await vapiRequest(
                "GET",
                `/call?assistantId=${assistantId}&limit=${limit}&page=${page}&sortOrder=DESC`
            );

            calls = (result || []).map((call: any) => ({
                id: call.id,
                type: call.type,
                status: call.status,
                startedAt: call.startedAt,
                endedAt: call.endedAt,
                duration: call.duration,
                callerNumber: call.customer?.number || "Unknown",
                transcript: call.transcript || "",
                summary: call.analysis?.summary || "",
                cost: call.cost || 0,
                endedReason: call.endedReason || ""
            }));
        } catch (error) {
            console.error("[Vapi] Error fetching Vapi call logs:", error);
            // Ignore Vapi error and continue to fetch Twilio calls
        }
    }

    // 2. Fetch Twilio Voice & Quote Callback agent calls in `voice_sessions`
    try {
        const twilioSnaps = await db.collection("voice_sessions")
            .where("orgId", "==", orgId)
            .get();

        const twilioCalls = twilioSnaps.docs.map(doc => {
            const data = doc.data();
            // Build a text transcript from the array (handles both string entries and { role, text } objects)
            let transcriptText = "";
            if (Array.isArray(data.transcript)) {
                transcriptText = data.transcript
                    .map((t: any) => {
                        if (typeof t === "string") {
                            return t.replace(/^User:\s*/i, "Customer: ");
                        }
                        if (t && typeof t === "object") {
                            const speaker = (t.role === "caller" || t.role === "user" || t.role === "customer") ? "Customer" : "AI";
                            return `${speaker}: ${t.text || ""}`;
                        }
                        return String(t || "");
                    })
                    .filter(Boolean)
                    .join("\n\n");
            }

            const startDate = data.createdAt?.toDate ? data.createdAt.toDate() : (data.startedAt ? new Date(data.startedAt) : new Date());
            const endDate = data.updatedAt?.toDate ? data.updatedAt.toDate() : (data.endedAt ? new Date(data.endedAt) : new Date(startDate.getTime() + (Array.isArray(data.transcript) ? data.transcript.length * 9000 : 30000)));
            const computedDuration = data.duration || Math.max(15, Math.round((endDate.getTime() - startDate.getTime()) / 1000));

            const isOutboundQuote = data.intent === "quote_callback" || doc.id.startsWith("quote_cb_") || !!data.quoteId;
            let summaryText = data.summary || "";
            if (!summaryText) {
                if (data.status === "completed_scheduled" && data.chosenSlot) {
                    summaryText = `Quote Approved & Scheduled (${data.chosenSlot.spoken || `${data.chosenSlot.dayLabel} ${data.chosenSlot.startTime}`})${data.jobDescription ? ` — ${data.jobDescription}` : ""}`;
                } else if (data.status === "completed_change_requested") {
                    summaryText = `Quote Change Requested (Routed to Technician Review)${data.jobDescription ? ` — ${data.jobDescription}` : ""}`;
                } else if (data.status === "completed_text_sent") {
                    summaryText = `Quote / Scheduling Link Sent via Email/SMS${data.jobDescription ? ` — ${data.jobDescription}` : ""}`;
                } else if (data.status === "completed_human_requested") {
                    summaryText = `Customer Requested Human / Technician Callback${data.jobDescription ? ` — ${data.jobDescription}` : ""}`;
                } else if (data.status === "completed_declined") {
                    summaryText = `Customer Declined Quote${data.jobDescription ? ` — ${data.jobDescription}` : ""}`;
                } else if (data.collected?.description) {
                    summaryText = `Inbound ${data.intent === "quote_request" ? "Quote" : "Service"} Request — ${data.collected.description}${data.collected.address ? ` at ${data.collected.address}` : ""}`;
                } else {
                    summaryText = `AI Voice Call (${data.intent || "general"}) — Status: ${data.status || "completed"}`;
                }
            }

            return {
                id: doc.id,
                type: isOutboundQuote ? "outboundPhoneCall" : "inboundPhoneCall",
                status: (data.status || "").startsWith("completed") || data.status === "ended" || data.status === "scheduled" ? "ended" : (data.status || "ended"),
                rawStatus: data.status || "completed",
                startedAt: startDate.toISOString(),
                endedAt: endDate.toISOString(),
                duration: computedDuration,
                callerNumber: data.callerPhone || data.customerPhone || "Unknown",
                customerName: data.customerName || data.collected?.name || "",
                quoteId: data.quoteId || null,
                jobId: data.jobId || null,
                transcript: transcriptText,
                summary: summaryText,
                cost: data.cost || 0,
                endedReason: data.status || "customer-ended-call"
            };
        });

        // Combine and sort by startedAt desc
        calls = [...calls, ...twilioCalls].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()).slice(0, limit);

        return { calls, total: calls.length };

    } catch (error) {
        console.error("[Vapi] Error fetching Twilio call logs:", error);
        throw new functions.https.HttpsError(
            "internal",
            `Failed to fetch Twilio call logs: ${(error as Error).message}`
        );
    }
});

/**
 * Webhook handler for Vapi call events.
 * Creates tickets in Firestore when calls end.
 */
export const handleVapiWebhook = functions.https.onRequest(async (req: any, res: any) => {
    try {
        const event = req.body;
        const messageType = event.message?.type || event.type;

        console.log(`[Vapi Webhook] Received: ${messageType}`);

        if (messageType === "end-of-call-report") {
            const call = event.message || event;
            const orgId = call.assistant?.metadata?.orgId;
            const callerNumber = call.customer?.number || call.call?.customer?.number || "Unknown";
            const transcript = call.transcript || call.artifact?.transcript || "";
            const summary = call.analysis?.summary || "Voice call received";
            const duration = call.durationSeconds || call.call?.duration || 0;

            if (orgId) {
                // Create a ticket from the call
                const ticketData: any = {
                    requestorPhone: callerNumber,
                    description: `AI Phone Call Summary:\n${summary}\n\nDuration: ${Math.round(duration / 60)} min ${duration % 60} sec`,
                    source: "VAPI_VOICE",
                    status: "PENDING",
                    organizationId: orgId,
                    createdAt: admin.firestore.FieldValue.serverTimestamp(),
                    metadata: {
                        vapiCallId: call.call?.id || call.id,
                        duration,
                        transcript: transcript.substring(0, 5000) // Limit transcript size
                    }
                };

                // Try to find existing customer
                if (callerNumber && callerNumber !== "Unknown") {
                    const customerSnap = await db.collection("customers")
                        .where("phone", "==", callerNumber)
                        .limit(1)
                        .get();

                    if (!customerSnap.empty) {
                        ticketData.customerRef = customerSnap.docs[0].ref;
                        ticketData.customerName = customerSnap.docs[0].data().name;
                    }
                }

                const ticketRef = await db.collection("tickets").add(ticketData);
                console.log(`[Vapi Webhook] Created ticket ${ticketRef.id} from call by ${callerNumber}`);

                // Check for Auto Follow-up config
                try {
                    const configDoc = await db.collection("org_vapi_config").doc(orgId).get();
                    if (configDoc.exists) {
                        const config = configDoc.data() as VapiAgentConfig;
                        if (config.autoFollowUp && config.autoFollowUp !== 'none') {
                            const customerEmail = ticketData.customerRef ? (await ticketData.customerRef.get()).data()?.email : null;
                            const followUpMessage = `We received your request:\n\n${summary}`;
                            
                            await sendAutoFollowUpCommunication(
                                orgId,
                                ticketRef.id,
                                callerNumber,
                                customerEmail,
                                config.autoFollowUp,
                                followUpMessage
                            );
                        }
                    }
                } catch (e) {
                    console.error("[Vapi Webhook] Error sending auto follow up:", e);
                }

                // Log usage for billing
                const monthKey = new Date().toISOString().substring(0, 7);
                const usageRef = db.collection("org_vapi_usage").doc(orgId)
                    .collection("months").doc(monthKey);

                await db.runTransaction(async (txn) => {
                    const doc = await txn.get(usageRef);
                    const usageData = doc.exists ? doc.data()! : {
                        totalCalls: 0,
                        totalMinutes: 0,
                        estimatedCost: 0
                    };

                    usageData.totalCalls = (usageData.totalCalls || 0) + 1;
                    usageData.totalMinutes = (usageData.totalMinutes || 0) + Math.ceil(duration / 60);
                    usageData.estimatedCost = (usageData.estimatedCost || 0) + (call.cost || 0);
                    usageData.updatedAt = admin.firestore.Timestamp.now();

                    txn.set(usageRef, usageData, { merge: true });
                });
            }
        }

        if (messageType === "tool-calls") {
            const orgId = event.message?.call?.assistant?.metadata?.orgId || event.call?.assistant?.metadata?.orgId;
            const toolWithToolCallList = event.message?.toolWithToolCallList || event.toolWithToolCallList;
            
            if (orgId && toolWithToolCallList) {
                const { handleCalendarAvailabilityCheck } = await import("./ai/vapiCalendarTool");
                const results = await handleCalendarAvailabilityCheck(toolWithToolCallList, orgId);
                
                res.status(200).json({ results });
                return;
            }
        }

        // Vapi expects a 200 response for unhandled or successful processing
        res.status(200).json({ ok: true });

    } catch (error) {
        console.error("[Vapi Webhook] Error:", error);
        // Still return 200 to avoid retries
        res.status(200).json({ ok: true, error: (error as Error).message });
    }
});
