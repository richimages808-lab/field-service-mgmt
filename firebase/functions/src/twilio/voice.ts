import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as sgMail from "@sendgrid/mail";
import { createAccessToken } from "../accessTokens";
import { resolveOrgFromEmail, resolveOrgReplyToEmail } from "../customDomainHelper";
import { evaluateDepositRequirement, sendDepositPaymentLink } from "../depositEvaluator";
import {
    buildKnowledgeAndWorkflowPromptSection,
    formatCustomerScopeOfWork,
    isAutoQuoteDraftEnabled,
    isFullQuoteAutomationEnabled,
    isLowConfidenceNoise,
    resolveVoiceAgentSettings,
    ResolvedVoiceSettings,
    shouldAutoSendQuote,
} from "./voiceConfig";

// Initialize Firebase Admin
if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();

// Initialize SendGrid
const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
if (SENDGRID_API_KEY) {
    sgMail.setApiKey(SENDGRID_API_KEY);
}
const FROM_EMAIL = "service@dispatch-box.com";

const WEBHOOK_BASE_URL = `https://us-central1-${process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || "maintenancemanager-c5533"}.cloudfunctions.net`;

// ============================================================================
// In-memory caches (persist across warm invocations within the same instance)
// ============================================================================

// Address validation cache — avoids redundant Maps API calls for repeated/similar addresses
const addressCache = new Map<string, { result: AddressValidationResult; ts: number }>();
const ADDRESS_CACHE_TTL = 1000 * 60 * 30; // 30 minutes
const ADDRESS_CACHE_MAX = 200;

// Org knowledge & voice config cache — keep short (60s) so UI edits apply right away
const orgKnowledgeCache = new Map<string, { data: ResolvedVoiceSettings; ts: number }>();
const ORG_CACHE_TTL = 1000 * 60; // 1 minute

// Voice profile cache
const voiceProfileCache = new Map<string, { data: any; ts: number }>();
const PROFILE_CACHE_TTL = 1000 * 60;  // 1 minute

// ━━━ Enhanced STT Helpers ━━━
// Twilio Gather attributes for improved speech recognition accuracy & fast turnaround
const STT_BASE_ATTRS = 'enhanced="true" speechModel="phone_call" language="en-US"';
function buildGatherAttrs(action: string, timeout: number = 10, hints?: string, speechTimeout: string | number = 1): string {
    const base = `input="speech" action="${action}" timeout="${timeout}" speechTimeout="${speechTimeout}" ${STT_BASE_ATTRS}`;
    return hints ? `${base} hints="${escapeXml(hints)}"` : base;
}
// Context-specific hint sets for common voice intake fields
const HINTS_GREETING = 'quote, estimate, service, repair, fix, schedule, appointment, change, cancel, plumbing, electrical, HVAC, water heater, toilet, faucet, drain, leak, shower, talk to someone, voicemail';
const HINTS_NAME = 'first name, last name';
const HINTS_ADDRESS = 'street, road, drive, lane, avenue, boulevard, circle, court, place, way, apartment, unit, suite, north, south, east, west';
const HINTS_CONTACT = 'call, text, email, phone, message, call me, text me, email me';
const HINTS_YESNO = 'yes, yeah, yep, correct, no, nope, that is right, sounds good';

// Gemini response timeout — bail to keyword fallback if Gemini takes too long
// 12 seconds gives Gemini enough time even under load; Twilio allows up to 15s before timeout
const GEMINI_TIMEOUT_MS = 12000;

/**
 * sendVoiceEmail — Helper to send customer emails during voice sessions.
 */
async function sendVoiceEmail(
    toEmail: string,
    subject: string,
    textBody: string,
    htmlBody: string,
    orgId?: string
): Promise<boolean> {
    if (!SENDGRID_API_KEY) {
        console.warn("[Voice Email] SendGrid API Key not set. Logging email instead.");
        return false;
    }
    try {
        let fromEmail = FROM_EMAIL;
        let fromName = "DispatchBox";
        let replyTo: string | undefined = undefined;

        if (orgId) {
            try {
                const orgDoc = await db.collection("organizations").doc(orgId).get();
                if (orgDoc.exists) {
                    const data = orgDoc.data()!;
                    fromName = data.branding?.companyName || data.name || "DispatchBox";
                    const emailPrefix = data.inboundEmail?.prefix || '';
                    fromEmail = resolveOrgFromEmail({
                        emailPrefix,
                        outboundEmail: data.outboundEmail,
                        customDomainConfig: data.customDomainConfig,
                        customDomain: data.customDomain,
                        defaultFromEmail: FROM_EMAIL,
                    });
                    fromName = data.outboundEmail?.fromName || fromName;
                    replyTo = resolveOrgReplyToEmail({ emailPrefix });
                }
            } catch (brandingErr) {
                console.warn("[Voice Email] Branding lookup failed:", brandingErr);
            }
        }

        await sgMail.send({
            to: toEmail,
            from: { email: fromEmail, name: fromName },
            ...(replyTo ? { replyTo: { email: replyTo, name: fromName } } : {}),
            subject,
            text: textBody,
            html: htmlBody
        });
        console.log(`[Voice Email] Email successfully sent to ${toEmail}: ${subject}`);
        return true;
    } catch (err) {
        console.error("[Voice Email] SendGrid error:", err);
        return false;
    }
}

/**
 * Race a promise against a timeout. Returns the promise result or throws on timeout.
 */
function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
    return Promise.race([
        promise,
        new Promise<T>((_, reject) =>
            setTimeout(() => reject(new Error(`[${label}] timed out after ${ms}ms`)), ms)
        )
    ]);
}

// ============================================================================
// Address Validation via Google Maps Geocoding API
// ============================================================================

interface AddressValidationResult {
    valid: boolean;
    formattedAddress: string | null;
    confidence: 'high' | 'partial' | 'none';
    originalInput: string;
}

async function validateAddress(rawAddress: string): Promise<AddressValidationResult> {
    const apiKey = process.env.GOOGLE_MAPS_KEY;
    if (!apiKey) {
        console.warn("[Voice] GOOGLE_MAPS_KEY not set, skipping address validation");
        return { valid: true, formattedAddress: rawAddress, confidence: 'high', originalInput: rawAddress };
    }

    // Check in-memory cache first (keyed on normalized address)
    const cacheKey = rawAddress.toLowerCase().trim().replace(/[^a-z0-9 ]/g, '');
    const cached = addressCache.get(cacheKey);
    if (cached && (Date.now() - cached.ts) < ADDRESS_CACHE_TTL) {
        console.log(`[Voice] Address cache HIT: "${rawAddress}"`);
        return cached.result;
    }

    try {
        const encoded = encodeURIComponent(rawAddress);
        const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encoded}&key=${apiKey}`;
        const response = await withTimeout(fetch(url), 6000, 'Maps Geocode');
        const data = await response.json();

        if (data.status === 'OK' && data.results && data.results.length > 0) {
            const result = data.results[0];
            const formatted = result.formatted_address;
            const types = result.geometry?.location_type;

            // ROOFTOP or RANGE_INTERPOLATED = high confidence (exact or near-exact match)
            // GEOMETRIC_CENTER = partial (neighborhood/area level)
            // APPROXIMATE = low confidence
            if (types === 'ROOFTOP' || types === 'RANGE_INTERPOLATED') {
                console.log(`[Voice] Address validated (high): "${rawAddress}" -> "${formatted}"`);
                const validResult: AddressValidationResult = { valid: true, formattedAddress: formatted, confidence: 'high', originalInput: rawAddress };
                cacheAddressResult(rawAddress, validResult);
                return validResult;
            } else if (types === 'GEOMETRIC_CENTER') {
                // Check if we got at least a street-level result
                const hasStreet = result.address_components?.some((c: any) => c.types.includes('route'));
                if (hasStreet) {
                    console.log(`[Voice] Address validated (partial with street): "${rawAddress}" -> "${formatted}"`);
                    const partialResult: AddressValidationResult = { valid: true, formattedAddress: formatted, confidence: 'partial', originalInput: rawAddress };
                    cacheAddressResult(rawAddress, partialResult);
                    return partialResult;
                }
                console.log(`[Voice] Address too vague (area only): "${rawAddress}" -> "${formatted}"`);
                return { valid: false, formattedAddress: formatted, confidence: 'partial', originalInput: rawAddress };
            } else {
                console.log(`[Voice] Address low confidence: "${rawAddress}" -> "${formatted}" (${types})`);
                return { valid: false, formattedAddress: formatted, confidence: 'partial', originalInput: rawAddress };
            }
        }

        console.log(`[Voice] Address not found: "${rawAddress}" (status: ${data.status})`);
        return { valid: false, formattedAddress: null, confidence: 'none', originalInput: rawAddress };

    } catch (error) {
        console.error("[Voice] Address validation error:", (error as Error).message);
        // On error (including timeout), accept the address as-is rather than blocking the flow
        return { valid: true, formattedAddress: rawAddress, confidence: 'high', originalInput: rawAddress };
    }
}

/** Store a validated address result in the cache */
function cacheAddressResult(rawAddress: string, result: AddressValidationResult) {
    const cacheKey = rawAddress.toLowerCase().trim().replace(/[^a-z0-9 ]/g, '');
    // Evict oldest entries if cache is full
    if (addressCache.size >= ADDRESS_CACHE_MAX) {
        const firstKey = addressCache.keys().next().value;
        if (firstKey) addressCache.delete(firstKey);
    }
    addressCache.set(cacheKey, { result, ts: Date.now() });
}

/**
 * Expand common address abbreviations for natural TTS readback.
 * Converts things like "123 Main St Apt 4B" → "123 Main Street, Apartment 4B"
 */
function expandAddressForSpeech(address: string): string {
    if (!address) return address;

    // Map of abbreviations → full words (case-insensitive matching, preserving surrounding text)
    const expansions: [RegExp, string][] = [
        // Street types (most common first)
        [/\bSt\.?\b(?!\s*(Suite|Paul|Louis|Cloud|Pete|Charles|George|Aug|Joseph|Clair|Croix))/gi, "Street"],
        [/\bAve\.?\b/gi, "Avenue"],
        [/\bBlvd\.?\b/gi, "Boulevard"],
        [/\bDr\.?\b(?!\s*[A-Z][a-z])/gi, "Drive"],   // Avoid expanding "Dr. Smith"
        [/\bLn\.?\b/gi, "Lane"],
        [/\bRd\.?\b/gi, "Road"],
        [/\bCt\.?\b/gi, "Court"],
        [/\bCir\.?\b/gi, "Circle"],
        [/\bPl\.?\b/gi, "Place"],
        [/\bPkwy\.?\b/gi, "Parkway"],
        [/\bHwy\.?\b/gi, "Highway"],
        [/\bTrl\.?\b/gi, "Trail"],
        [/\bTer\.?\b/gi, "Terrace"],

        // Unit / suite types
        [/\bApt\.?\b/gi, "Apartment"],
        [/\bSte\.?\b/gi, "Suite"],
        [/\bFl\.?\b/gi, "Floor"],
        [/\bRm\.?\b/gi, "Room"],
        [/\bBldg\.?\b/gi, "Building"],
        [/\bUnit\b/gi, "Unit"],

        // Directionals (at word boundaries only)
        [/\bN\.?\b(?=\s+[A-Z0-9])/g, "North"],
        [/\bS\.?\b(?=\s+[A-Z0-9])/g, "South"],
        [/\bE\.?\b(?=\s+[A-Z0-9])/g, "East"],
        [/\bW\.?\b(?=\s+[A-Z0-9])/g, "West"],
        [/\bNE\.?\b/gi, "Northeast"],
        [/\bNW\.?\b/gi, "Northwest"],
        [/\bSE\.?\b/gi, "Southeast"],
        [/\bSW\.?\b/gi, "Southwest"],

        // Misc
        [/\bMt\.?\b/gi, "Mount"],
        [/\bFt\.?\b/gi, "Fort"],
        [/,\s*HI(?=\s+\d{5}|\s*,|\s*$)/g, ", Hawaii"],
    ];

    let expanded = address;
    for (const [pattern, replacement] of expansions) {
        expanded = expanded.replace(pattern, replacement);
    }

    // Strip trailing country code ", USA" / ", US" for smoother speech readback
    expanded = expanded.replace(/,\s*(?:USA|US)\s*$/i, "");

    // Add a comma before unit designators for a natural pause
    // "123 Main Street Apartment 4B" → "123 Main Street, Apartment 4B"
    expanded = expanded.replace(/(\w)\s+(Apartment|Suite|Unit|Floor|Room|Building)\s+/gi, "$1, $2 ");

    return expanded;
}

// Gemini 3.8 Flash AI for voice conversation (via centralized Vertex/Flash provider)
let geminiModel: any = null;

function getGeminiModel() {
    if (geminiModel) return geminiModel;
    try {
        const { getSyncFlashModel } = require("../ai/aiConfig");
        geminiModel = getSyncFlashModel('gemini-3.8-flash');
        return geminiModel;
    } catch (e) {
        console.error("[Voice] Failed to initialize Gemini:", (e as Error).message);
        return null;
    }
}

// ============================================================================
// Send Customer Portal Link via SMS (and email if available)
// ============================================================================

const APP_URL = process.env.APP_URL || ((process.env.GCLOUD_PROJECT || '').includes('-sb') ? (process.env.SANDBOX_APP_URL || 'https://dispatch-box-sb.web.app').replace(/\/+$/, '') : 'https://dispatch-box.com');

async function sendPortalLinkToCustomer(
    customerPhone: string,
    orgId: string | null | undefined,
    customerEmail?: string
): Promise<void> {
    try {
        // Get org slug for branded portal URL
        let portalUrl = `${APP_URL}/portal/login`;
        let orgName = "our team";
        let senderNumber = process.env.TWILIO_PHONE_NUMBER;

        if (orgId) {
            const [orgDoc, subSnap] = await Promise.all([
                db.collection("organizations").doc(orgId).get(),
                db.collection("org_texting_subscriptions").doc(orgId).get(),
            ]);
            if (orgDoc.exists) {
                const orgData = orgDoc.data();
                const slug = orgData?.slug || orgData?.portalConfig?.slug;
                orgName = orgData?.name || "our team";
                if (slug) {
                    portalUrl = `${APP_URL}/portal/login?org=${slug}`;
                }
            }

            // Use org's dedicated number if available
            if (subSnap.exists && subSnap.data()?.phoneNumber) {
                senderNumber = subSnap.data()?.phoneNumber;
            }
        }

        // Send SMS and optional email in parallel before returning so serverless CPU cannot freeze mid-flight
        const smsBody = `Hi! Thanks for calling ${orgName}. You can view and update your service request, verify your address, check quotes, and more at your customer portal: ${portalUrl}`;
        const tasks: Promise<void>[] = [];

        if (customerPhone) {
            tasks.push((async () => {
                try {
                    const { sendSMS } = require("./sms");
                    await sendSMS(customerPhone, smsBody, {
                        orgId: orgId || null,
                        fromNumber: senderNumber
                    });
                    console.log(`[Voice] Portal link SMS sent to ${customerPhone}`);
                } catch (smsErr) {
                    console.warn("[Voice] Error sending portal link SMS:", (smsErr as Error).message);
                }
            })());
        }

        // Also send email if we have one (using internal SendGrid helper directly, not onCallV2 wrapper)
        if (customerEmail) {
            tasks.push((async () => {
                try {
                    const emailHtml = `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                            <h2 style="color: #3B82F6;">Your Customer Portal</h2>
                            <p>Hi there! Thanks for calling ${orgName}.</p>
                            <p>You can view and manage your service requests, verify your address, check quotes, review past work, and more through your customer portal:</p>
                            <div style="text-align: center; margin: 24px 0;">
                                <a href="${portalUrl}" style="background-color: #3B82F6; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold;">
                                    Open Customer Portal
                                </a>
                            </div>
                            <p style="color: #666; font-size: 14px;">If you have any questions, just reply to this email or give us a call.</p>
                            <p style="color: #999; font-size: 12px;">&copy; ${new Date().getFullYear()} ${orgName}. All rights reserved.</p>
                        </div>
                    `;
                    await sendVoiceEmail(
                        customerEmail,
                        `Your Customer Portal - ${orgName}`,
                        smsBody,
                        emailHtml,
                        orgId || undefined
                    );
                    console.log(`[Voice] Portal link email sent to ${customerEmail}`);
                } catch (emailErr) {
                    console.warn("[Voice] Portal link email failed (non-fatal):", (emailErr as Error).message);
                }
            })());
        }

        await Promise.all(tasks);
    } catch (error) {
        console.error("[Voice] Failed to send portal link:", (error as Error).message);
        // Non-fatal - don't block the call flow
    }
}

/**
 * Look up which organization owns the called phone number.
 * Returns org data or null if using the platform default number.
 */
/**
 * Load unified resolved voice configuration for an org by merging:
 * - `organizations/{orgId}` (name, businessProfile, settings, callbackMode, aiVoiceProfileId)
 * - `org_vapi_config/{orgId}` (AI Phone Agent custom greeting, training, workflows, FAQs, services)
 * - `ai_agent_config/{orgId}` (legacy fallback if present)
 * - `ai_voice_profiles/{profileId}` (greeting fallback, intake steps, required fields, timeouts)
 */
async function loadResolvedOrgVoiceConfig(
    orgId: string,
    orgDataOverride?: Record<string, any> | null,
    forceRefresh: boolean = false
): Promise<ResolvedVoiceSettings> {
    const cached = orgKnowledgeCache.get(orgId);
    if (!forceRefresh && cached && (Date.now() - cached.ts) < ORG_CACHE_TTL && !orgDataOverride) {
        return cached.data;
    }

    let orgData = orgDataOverride || null;
    let voiceConfigData: any = null;
    let legacyAgentData: any = null;

    try {
        const [orgSnap, vapiSnap, legacySnap] = await Promise.all([
            orgData ? Promise.resolve(null) : db.collection("organizations").doc(orgId).get(),
            db.collection("org_vapi_config").doc(orgId).get(),
            db.collection("ai_agent_config").doc(orgId).get(),
        ]);

        if (!orgData && orgSnap && orgSnap.exists) {
            orgData = orgSnap.data() || null;
        }
        if (vapiSnap.exists) {
            voiceConfigData = vapiSnap.data() || null;
        }
        if (legacySnap.exists) {
            legacyAgentData = legacySnap.data() || null;
        }
    } catch (e) {
        console.warn("[Voice] Error loading org voice config:", (e as Error).message);
    }

    const profileId = String(orgData?.aiVoiceProfileId || "standard-intake").trim();
    let profileData: any = null;

    if (profileId) {
        const cachedProfile = voiceProfileCache.get(profileId);
        if (cachedProfile && (Date.now() - cachedProfile.ts) < PROFILE_CACHE_TTL) {
            profileData = cachedProfile.data;
        } else {
            try {
                const profileDoc = await db.collection("ai_voice_profiles").doc(profileId).get();
                if (profileDoc.exists) {
                    profileData = profileDoc.data();
                    voiceProfileCache.set(profileId, { data: profileData, ts: Date.now() });
                }
            } catch (e) {
                console.warn("[Voice] Error loading voice profile:", (e as Error).message);
            }
        }
    }

    const resolved = resolveVoiceAgentSettings({
        orgId,
        orgData,
        voiceConfigData,
        legacyAgentData,
        profileData,
    });

    orgKnowledgeCache.set(orgId, { data: resolved, ts: Date.now() });
    return resolved;
}

async function getOrgForNumber(calledNumber: string, forceRefresh: boolean = false): Promise<{
    orgId: string;
    orgName: string;
    callForwardNumber?: string;
    callbackMode?: string;
    aiVoiceProfileId?: string;
    resolved?: ResolvedVoiceSettings;
} | null> {
    if (!calledNumber) return null;
    try {
        const digits = calledNumber.replace(/\D/g, '');
        if (digits.length < 10) return null;
        const last10 = digits.slice(-10);

        const snapshot = await db.collection("org_texting_subscriptions")
            .where("status", "==", "active")
            .get();

        const candidates: { docId: string; data: any }[] = [];
        for (const doc of snapshot.docs) {
            const data = doc.data();
            const subDigits = (data.phoneNumber || '').replace(/\D/g, '');
            if (subDigits && subDigits.slice(-10) === last10) {
                candidates.push({ docId: doc.id, data });
            }
        }

        if (candidates.length === 0) return null;

        let chosen = candidates[0];
        let chosenOrgData: any = null;
        let bestScore = -1;

        const orgSnaps = await Promise.all(
            candidates.map((c) => db.collection("organizations").doc(c.docId).get())
        );

        candidates.forEach((candidate, idx) => {
            const orgSnap = orgSnaps[idx];
            const orgExists = orgSnap.exists;
            const orgData = orgExists ? orgSnap.data() : null;
            const orgTwilioDigits = String(orgData?.twilioPhoneNumber || orgData?.phoneNumber || '').replace(/\D/g, '');
            const subUpdatedMs = candidate.data.updatedAt?.toDate
                ? candidate.data.updatedAt.toDate().getTime()
                : (candidate.data.updatedAt ? new Date(candidate.data.updatedAt).getTime() : 0);

            let score = 0;
            if (orgExists) score += 1000;
            if (orgTwilioDigits && orgTwilioDigits.slice(-10) === last10) score += 500;
            if (orgData?.slug === 'hitopplumbers' || orgData?.aiVoiceProfileId) score += 50;
            if (Number.isFinite(subUpdatedMs)) score += Math.min(subUpdatedMs / 1e12, 40);

            if (score > bestScore) {
                bestScore = score;
                chosen = candidate;
                chosenOrgData = orgData;
            }
        });

        const resolved = await loadResolvedOrgVoiceConfig(chosen.docId, chosenOrgData, forceRefresh);
        return {
            orgId: chosen.docId,
            orgName: resolved.companyName,
            callForwardNumber: resolved.callForwardNumber,
            callbackMode: resolved.callbackMode,
            aiVoiceProfileId: resolved.aiVoiceProfileId,
            resolved,
        };
    } catch (e) {
        console.warn("[Voice] Error looking up org for number:", (e as Error).message);
    }
    return null;
}

/**
 * Log a customer question that the AI couldn't fully answer so the
 * business owner can review it and add an answer to the knowledge base.
 */
async function logCustomerQuestion(orgId: string, question: string, callerPhone: string, sessionId: string): Promise<void> {
    try {
        // Deduplicate - don't log the same question twice within 24 hours
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const existing = await db.collection("customer_questions")
            .where("orgId", "==", orgId)
            .where("question", "==", question)
            .where("createdAt", ">=", oneDayAgo)
            .limit(1)
            .get();
        if (!existing.empty) return; // Already logged recently

        await db.collection("customer_questions").add({
            orgId,
            question,
            callerPhone,
            sessionId,
            status: 'pending', // pending | promoted | dismissed
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        console.log(`[Voice] Logged customer question for org ${orgId}: "${question}"`);
    } catch (e) {
        console.warn("[Voice] Error logging customer question:", (e as Error).message);
    }
}

/**
 * Handles inbound Voice calls from Twilio.
 * Creates a session in Firestore for multi-turn intake conversation.
 */
export const handleInboundCall = functions.runWith({ minInstances: 1, timeoutSeconds: 60 }).https.onRequest(async (req: any, res: any) => {
    const from = req.body?.From || "";
    const to = req.body?.To || "";

    console.log(`[Voice] Inbound call from ${from} to ${to}`);

    const sessionId = `voice_${from}_${Date.now()}`;
    const [org, rawCallerRecords] = await Promise.all([
        getOrgForNumber(to, true),
        from ? fetchRawCallerRecords(from) : Promise.resolve(null),
    ]);
    const resolved = org?.resolved || null;
    const preloadedCallerContext = rawCallerRecords
        ? resolveCallerContextFromSnaps(from, org?.orgId, rawCallerRecords.customersDocs, rawCallerRecords.jobsDocs)
        : null;
    const companyName = resolved?.companyName || org?.orgName || "DispatchBox";
    const greeting = resolved?.greeting || `Hi, this is Amy with ${companyName}, how can I help you? For example, I can schedule a service, get you a quote, change an appointment, or answer a question.`;
    const ttsVoice = resolved?.voice || "Google.en-US-Neural2-F";
    const gatherTimeout = resolved?.gatherTimeout || 10;
    const greetingHints = resolved?.dynamicHints || HINTS_GREETING;

    await db.collection("voice_sessions").doc(sessionId).set({
        callerPhone: from,
        calledNumber: to,
        orgId: org?.orgId || null,
        orgName: companyName,
        aiVoiceProfileId: resolved?.aiVoiceProfileId || org?.aiVoiceProfileId || null,
        callForwardNumber: resolved?.callForwardNumber || org?.callForwardNumber || null,
        ...(preloadedCallerContext ? { callerContext: preloadedCallerContext } : {}),
        greetingSpoken: greeting,
        transcript: [],
        collected: { name: null, address: null, description: null, urgency: null, availability: null, email: null, contactPreference: null },
        intent: null, // service_request | quote_request | status_check | voicemail | other
        turn: 0,
        status: "active",
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Build the initial greeting from the org's configured greeting & voice profile
    // If no speech after greeting, redirect to gather handler with nsc=1 to start retry loop
    const gatherAction = buildGatherAction(sessionId, from, to, 1, 0, true);
    const retryAction = buildGatherAction(sessionId, from, to, 1, 1, true);
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Gather ${buildGatherAttrs(gatherAction, gatherTimeout, greetingHints, 1)}>
        <Say voice="${escapeXml(ttsVoice)}">${sanitizeForTts(escapeXml(greeting))}</Say>
    </Gather>
    <Redirect>${retryAction}</Redirect>
</Response>`;

    res.set("Content-Type", "text/xml");
    res.status(200).send(twiml);
});
/**
 * Handles speech input from the caller with session-based multi-turn intake.
 * Loads conversation history from Firestore, feeds it to Gemini, and saves updated state.
 */
export const handleVoiceGather = functions.runWith({ minInstances: 1, timeoutSeconds: 60 }).https.onRequest(async (req: any, res: any) => {
    const speechResult = req.body?.SpeechResult || "";
    const speechConfidence = req.body?.Confidence;
    const from = req.query?.from || req.body?.From || "";
    const to = req.query?.to || req.body?.To || "";
    const sessionId = req.query?.session || "";
    const turn = parseInt(req.query?.turn || "1");
    const noSpeechCount = parseInt(req.query?.nsc || "0");

    console.log(`[Voice] Gather turn ${turn}: "${speechResult}" (confidence: ${speechConfidence ?? 'n/a'}, noSpeechCount: ${noSpeechCount})`);

    if (!speechResult) {
        const retryOrg = to ? await getOrgForNumber(to) : null;
        const ttsVoice = retryOrg?.resolved?.voice || "Google.en-US-Neural2-F";
        const gatherTimeout = retryOrg?.resolved?.gatherTimeout || 10;
        const retryHints = retryOrg?.resolved?.dynamicHints || HINTS_GREETING;

        // Retry up to 3 times before scheduling a callback
        const retryPrompts = [
            "I'm still here! Take your time. What can I help you with today?",
            "Are you still there? I'd love to help - just let me know what you need.",
            "It sounds like we may be having some connection trouble. No worries at all - we'll give you a call right back in about 5 minutes to pick up where we left off."
        ];

        if (noSpeechCount < 2) {
            const retryAction = buildGatherAction(sessionId, from, to, turn, noSpeechCount + 1, true);
            const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Gather ${buildGatherAttrs(retryAction, gatherTimeout, retryHints, 1)}>
        <Say voice="${escapeXml(ttsVoice)}">${escapeXml(retryPrompts[noSpeechCount])}</Say>
    </Gather>
    <Redirect>${retryAction}</Redirect>
</Response>`;
            res.set("Content-Type", "text/xml");
            return res.status(200).send(twiml);
        }

        // 3rd failure - schedule a callback in 5 minutes and hang up
        console.log(`[Voice] No speech after 3 attempts. Scheduling callback for ${from}`);
        await scheduleRetryCallback(sessionId, from, to);

        const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="${escapeXml(ttsVoice)}">${escapeXml(retryPrompts[2])}</Say>
    <Hangup/>
</Response>`;
        res.set("Content-Type", "text/xml");
        return res.status(200).send(twiml);
    }

    let resolvedTtsVoice = "Google.en-US-Neural2-F";
    try {
        const turnPrepStart = Date.now();
        // Load session doc first — skips full org_texting_subscriptions scan whenever session.orgId already exists
        const sessionRef = db.collection("voice_sessions").doc(sessionId);
        const sessionDoc = await sessionRef.get();
        const session = sessionDoc.exists ? sessionDoc.data()! : {
            callerPhone: from, calledNumber: to, orgId: null, orgName: "DispatchBox",
            transcript: [], collected: {}, intent: null
        };

        let resolvedOrgId: string | null = session.orgId || null;
        let resolvedConfig: ResolvedVoiceSettings | null = null;
        if (!resolvedOrgId && to) {
            const toOrg = await getOrgForNumber(to);
            resolvedOrgId = toOrg?.orgId || null;
            resolvedConfig = toOrg?.resolved || null;
        }

        // Load org voice config (cached) + caller context (preloaded on Turn 0 / cached after Turn 1) in parallel
        const cachedSessionCaller: CallerContext | null = session.callerContext || null;
        const [hydratedConfig, fetchedCallerInfo] = await Promise.all([
            resolvedConfig
                ? Promise.resolve(resolvedConfig)
                : (resolvedOrgId ? loadResolvedOrgVoiceConfig(resolvedOrgId) : Promise.resolve(null)),
            cachedSessionCaller
                ? Promise.resolve(cachedSessionCaller)
                : getCallerContext(from, resolvedOrgId || undefined),
        ]);
        resolvedConfig = hydratedConfig;
        const callerInfo = fetchedCallerInfo;
        if (!session.callerContext && callerInfo) {
            session.callerContext = callerInfo;
        }
        const turnPrepMs = Date.now() - turnPrepStart;
        if (turnPrepMs > 500) {
            console.log(`[Voice] Turn ${turn} prep took ${turnPrepMs}ms (cachedCaller=${Boolean(cachedSessionCaller)})`);
        }

        const org = resolvedOrgId ? {
            orgId: resolvedOrgId,
            orgName: resolvedConfig?.companyName || session.orgName || "DispatchBox",
            callForwardNumber: resolvedConfig?.callForwardNumber || session.callForwardNumber || undefined,
            callbackMode: resolvedConfig?.callbackMode || undefined,
            aiVoiceProfileId: resolvedConfig?.aiVoiceProfileId || session.aiVoiceProfileId || undefined,
            resolved: resolvedConfig || undefined,
        } : null;

        const ttsVoice = resolvedConfig?.voice || "Google.en-US-Neural2-F";
        resolvedTtsVoice = ttsVoice;
        const gatherTimeout = resolvedConfig?.gatherTimeout || 10;
        const defaultHints = resolvedConfig?.dynamicHints || HINTS_GREETING;

        // Guard low/zero-confidence STT noise before writing to transcript
        const transcript: { role: string; text: string; timestamp?: string }[] = session.transcript || [];
        if (isLowConfidenceNoise(turn, transcript.length, speechResult, speechConfidence)) {
            console.log(`[Voice] Ignoring low-confidence noise on turn ${turn} "${speechResult}" (confidence: ${speechConfidence}). Re-prompting.`);
            const retryNoiseAction = buildGatherAction(sessionId, from, to, turn, 0, true);
            const fallbackPrompt = transcript.length === 0
                ? "Sorry, I didn't quite catch that. How can I help you today? I can schedule a service, get you a quote, change an appointment, or answer a question."
                : "Sorry, I didn't quite catch that. Could you repeat that for me?";
            const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Gather ${buildGatherAttrs(retryNoiseAction, gatherTimeout, defaultHints, 1)}>
        <Say voice="${escapeXml(ttsVoice)}">${escapeXml(fallbackPrompt)}</Say>
    </Gather>
    <Redirect>${buildGatherAction(sessionId, from, to, turn, noSpeechCount + 1, true)}</Redirect>
</Response>`;
            res.set("Content-Type", "text/xml");
            return res.status(200).send(twiml);
        }

        const lastAssistantMsg = [...transcript].reverse().find((t) => t.role === "assistant")?.text || session.greetingSpoken || resolvedConfig?.greeting || "";
        transcript.push({ role: "caller", text: speechResult, timestamp: new Date().toISOString() });

        // ━━━ Monitor customer corrections and rebukes ━━━
        const inputLowerSpeech = speechResult.toLowerCase().trim();
        const REBUKE_PATTERNS = /\b(wrong|incorrect|error|mistake|not right|not correct|got it wrong|no it is|no it's|restart|start over|no to that|nope to)\b/i;
        const isRebuke = REBUKE_PATTERNS.test(inputLowerSpeech);

        const previousAction = session.lastAction || null;
        const isAmbiguousNegative = /^(no|nope)$/i.test(inputLowerSpeech);
        const isConfirmRebuke = isAmbiguousNegative && previousAction === 'confirm';

        let correctionsCount = session.collected?._correctionsCount || 0;
        if ((isRebuke || isConfirmRebuke) && previousAction !== 'confirm_address' && previousAction !== 'confirm_new_address') {
            correctionsCount += 1;
            console.log(`[Voice] Detected customer rebuke/correction: "${speechResult}". New corrections count: ${correctionsCount}`);
        }

        // Intercept address confirmation responses (both on-file address & newly geocoded address)
        if (previousAction === 'confirm_address') {
            const isAffirmative = /\b(yes|yeah|yep|correct|right|that's right|that is right|sounds good|go ahead|perfect|ok|okay|sure|absolutely|yup)\b/.test(inputLowerSpeech)
                && !/\b(no|nope|different|another|other|not)\b/.test(inputLowerSpeech);

            if (!session.collected) {
                session.collected = {};
            }
            if (isAffirmative) {
                console.log("[Voice] Caller confirmed the address on file.");
                session.collected._addressChecked = true;
                session.collected._addressValidated = true;
                session.collected._addressRejected = false;
            } else {
                console.log("[Voice] Caller rejected the address on file or requested a different one.");
                delete session.collected.address;
                session.collected._addressChecked = false;
                session.collected._addressValidated = false;
                session.collected._addressRejected = true;
            }
        } else if (previousAction === 'confirm_new_address') {
            const isAffirmative = /\b(yes|yeah|yep|correct|right|that's right|that is right|sounds good|go ahead|perfect|ok|okay|sure|absolutely|yup)\b/.test(inputLowerSpeech)
                && !/\b(no|nope|not|wrong|different)\b/.test(inputLowerSpeech);

            if (!session.collected) {
                session.collected = {};
            }
            if (isAffirmative) {
                console.log("[Voice] Caller confirmed newly geocoded address.");
                session.collected._addressValidated = true;
                session.collected._addressChecked = true;
                session.collected._pendingNewAddressConfirm = false;
            } else {
                console.log("[Voice] Caller rejected newly geocoded address — requesting correction.");
                delete session.collected.address;
                session.collected._addressValidated = false;
                session.collected._addressChecked = false;
                session.collected._pendingNewAddressConfirm = false;
            }
        }

        // ━━━ Quick Response Engine ━━━
        // Skip the Gemini API call only for clear predictable turns (deferring custom workflows/FAQs to Gemini)
        const sessionStatus = session.status || 'active';
        const quickResponse = tryQuickResponse(
            speechResult,
            session.collected || {},
            turn,
            callerInfo,
            session.intent || null,
            previousAction,
            sessionStatus,
            lastAssistantMsg,
            Boolean(resolvedConfig?.hasCustomTraining),
            resolvedConfig
        );

        // Use quick response if available, otherwise fall back to AI
        const aiResponse = quickResponse
            ? quickResponse
            : await processVoiceWithAI(speechResult, callerInfo, org, turn, session.collected, transcript, sessionStatus);

        // Merge any newly collected fields
        const collected = {
            ...(session.collected || {}),
            ...(aiResponse.collectedFields || {}),
            _correctionsCount: correctionsCount
        };

        // ━━━ Auto-fill known caller data into collected ━━━
        // Ensures callerInfo fields are always in the collected object for ticket creation,
        // even when the quick-response engine skipped asking about them.
        if (callerInfo?.address && !collected.address && !collected._addressRejected && !collected._pendingNewAddressConfirm) {
            collected.address = callerInfo.address;
            collected._addressSource = 'caller_record';
        }
        if (callerInfo?.name && callerInfo.name !== 'Unknown Caller' && !collected.name) {
            collected.name = callerInfo.name;
        }
        // Sync intent into collected so createTicketFromVoice can always read it
        if (aiResponse.intent || session.intent) {
            collected.intent = aiResponse.intent || session.intent;
        }

        // ——— Address Validation & Explicit Customer Confirmation ———
        // Whenever a caller gives a new street address, resolve via Maps and ALWAYS confirm it before advancing.
        const newAddress = aiResponse.collectedFields?.address;
        const previousAddress = session.collected?.address;
        if (newAddress && newAddress !== previousAddress && previousAction !== 'confirm_address') {
            const addressAttempts = (session.collected?._addressAttempts || 0) + 1;
            collected._addressAttempts = addressAttempts;

            const validation = await validateAddress(newAddress);

            if (validation.valid && validation.formattedAddress) {
                collected.address = validation.formattedAddress;
                collected._addressValidated = false;
                collected._pendingNewAddressConfirm = true;
                collected._addressRejected = false;
                console.log(`[Voice] Address validated on attempt ${addressAttempts} (awaiting customer confirmation): "${newAddress}" -> "${validation.formattedAddress}"`);

                aiResponse.message = `I found that address as ${expandAddressForSpeech(validation.formattedAddress)}. Is that correct?`;
                aiResponse.action = 'continue';
            } else if (addressAttempts >= 2) {
                // 2nd failed attempt — stop asking, tell them we'll send a portal link
                console.log(`[Voice] Address failed validation ${addressAttempts} times. Sending portal link.`);
                collected._addressSkipped = true;
                collected._addressValidated = false;
                collected._pendingNewAddressConfirm = false;
                collected.address = newAddress;
                collected._correctionsCount = (collected._correctionsCount || 0) + 1;

                const customerEmail = collected.email || '';
                sendPortalLinkToCustomer(from, org?.orgId, customerEmail || undefined)
                    .then(() => console.log(`[Voice] Portal link sent to ${from}`))
                    .catch((e: Error) => console.warn(`[Voice] Portal link send failed: ${e.message}`));

                aiResponse.message = "No worries at all! I'm sending you a text right now with a link to your customer portal. You can verify your address, view your service request, check quotes, and more from there. Now let me continue with your request.";
                aiResponse.action = 'continue';
            } else {
                // 1st failed attempt — ask to repeat the address
                console.log(`[Voice] Address validation failed (attempt ${addressAttempts}): "${newAddress}"`);
                delete collected.address;
                collected._addressAttempts = addressAttempts;
                collected._pendingNewAddressConfirm = false;

                const suggestion = validation.formattedAddress
                    ? `I found something close: ${expandAddressForSpeech(validation.formattedAddress)}. Is that right, or could you repeat your full street address?`
                    : "I wasn't able to verify that address. Could you repeat your full street address including the street number and city?";
                aiResponse.message = suggestion;
                aiResponse.action = 'continue';
            }
        }

        // Prepare base session state — persisted in a single Firestore write at the end of the turn
        const effectiveLastAction = collected._pendingNewAddressConfirm ? 'confirm_new_address' : (aiResponse.action || null);
        const baseSessionState: Record<string, any> = {
            ...session,
            collected,
            intent: aiResponse.intent || session.intent,
            lastAction: effectiveLastAction,
            turn,
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        };

        // ━━━ Check for Representative Callback Handoff (correctionsCount >= 2) ━━━
        if (collected._correctionsCount >= 2) {
            console.log(`[Voice] Corrections count reached ${collected._correctionsCount}. Triggering human representative callback.`);
            collected._requiresHumanFollowup = true;
            collected._representativeCallback = true;

            const handoffMsg = "I want to make sure we get all of your details exactly right, so I'm going to have a representative call you directly at this number shortly to get everything finalized and schedule your service. Thank you so much for your patience, and have a wonderful day!";
            transcript.push({ role: "assistant", text: handoffMsg, timestamp: new Date().toISOString() });

            const [ticketRef] = await Promise.all([
                createTicketFromVoice(from, collected, org?.orgId, transcript),
                sessionRef.set({ ...baseSessionState, transcript, collected, status: "completed", ticketCreated: true, lastAction: "end_call" }, { merge: true }),
            ]);

            if (ticketRef) {
                await db.collection("tickets").doc(ticketRef.id).update({
                    transcript,
                    aiConfidenceNotes: "AI Voice Agent handed off to representative callback due to multiple corrections/failures."
                });
            }

            const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="${escapeXml(ttsVoice)}">${sanitizeForTts(escapeXml(handoffMsg))}</Say>
    <Hangup/>
</Response>`;
            res.set("Content-Type", "text/xml");
            return res.status(200).send(twiml);
        }

        const maxTurns = resolvedConfig?.maxTurns || 12;
        const lowerSpeech = speechResult.toLowerCase().trim();
        const isAffirmative = /\b(yes|yeah|yep|correct|right|that's right|that is right|sounds good|go ahead|perfect|ok|okay|sure|absolutely|yup)\b/.test(lowerSpeech);

        const alreadyCreatedTicket = Boolean(session.ticketCreated || sessionStatus === "completed");

        if (previousAction === "confirm" && isAffirmative && !alreadyCreatedTicket) {
            console.log(`[Voice] Caller confirmed after confirm turn - creating ticket immediately.`);
            collected._confirmed = true;

            const hasAddress = !!collected.address;
            const hasEmail = !!collected.email;
            const contactPref = collected.contactPreference || (hasEmail ? 'email' : 'text');
            const isQuote = /quote/i.test(collected.description || '') || (aiResponse.intent || session.intent) === 'quote_request';
            let closingMsg = "I've created your service request.";
            if (!hasAddress) {
                closingMsg += ` We'll follow up by ${contactPref} to confirm your service address.`;
            } else if (hasEmail) {
                closingMsg += " You'll receive a confirmation email with your ticket details shortly.";
            }
            if (isQuote) {
                closingMsg += resolvedConfig?.nextStepsQuote
                    ? ` ${resolvedConfig.nextStepsQuote}`
                    : resolvedConfig?.fullQuoteAutomation
                        ? ` We'll get a quote over to you by ${contactPref} shortly.`
                        : ` Our team will review your request and send your quote by ${contactPref} once approved.`;
            } else {
                closingMsg += resolvedConfig?.nextStepsService
                    ? ` ${resolvedConfig.nextStepsService}`
                    : ` Someone from our team will be reaching out shortly by ${contactPref} to get you scheduled.`;
            }

            transcript.push({ role: "assistant", text: closingMsg, timestamp: new Date().toISOString() });
            const [ticketRef1] = await Promise.all([
                createTicketFromVoice(from, collected, org?.orgId, transcript),
                sessionRef.set({ ...baseSessionState, transcript, collected, status: "completed", ticketCreated: true }, { merge: true }),
            ]);
            if (ticketRef1) {
                await db.collection("tickets").doc(ticketRef1.id).update({ transcript });
            }

            const doneAction = buildGatherAction(sessionId, from, to, turn + 1, 0, true);
            const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Gather ${buildGatherAttrs(doneAction, gatherTimeout, HINTS_YESNO, 1)}>
        <Say voice="${escapeXml(ttsVoice)}">${sanitizeForTts(escapeXml(closingMsg))} Is there anything else I can help you with?</Say>
        <Pause length="1"/>
    </Gather>
    <Say voice="${escapeXml(ttsVoice)}">Thank you for calling. Have a great day!</Say>
    <Hangup/>
</Response>`;
            res.set("Content-Type", "text/xml");
            return res.status(200).send(twiml);

        } else if ((aiResponse.action === "confirm" || aiResponse.action === "create_ticket") && !alreadyCreatedTicket) {
            console.log(`[Voice] Creating ticket and gathering for anything else`);
            collected._confirmed = true;
            const closingMsg = aiResponse.message;
            transcript.push({ role: "assistant", text: closingMsg, timestamp: new Date().toISOString() });

            const [ticketRef2] = await Promise.all([
                createTicketFromVoice(from, collected, org?.orgId, transcript),
                sessionRef.set({ ...baseSessionState, transcript, collected, status: "completed", ticketCreated: true }, { merge: true }),
            ]);
            if (ticketRef2) {
                await db.collection("tickets").doc(ticketRef2.id).update({ transcript });
            }

            const doneAction = buildGatherAction(sessionId, from, to, turn + 1, 0, true);
            const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Gather ${buildGatherAttrs(doneAction, gatherTimeout, HINTS_YESNO, 1)}>
        <Say voice="${escapeXml(ttsVoice)}">${sanitizeForTts(escapeXml(closingMsg))}</Say>
        <Pause length="1"/>
    </Gather>
    <Say voice="${escapeXml(ttsVoice)}">Thank you for calling. Have a great day!</Say>
    <Hangup/>
</Response>`;
            res.set("Content-Type", "text/xml");
            return res.status(200).send(twiml);

        } else if (aiResponse.action === "check_status") {
            transcript.push({ role: "assistant", text: aiResponse.message, timestamp: new Date().toISOString() });
            await sessionRef.set({ ...baseSessionState, transcript, intent: "status_check" }, { merge: true });

            const statusAction = buildGatherAction(sessionId, from, to, turn + 1, 0, true);
            const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Gather ${buildGatherAttrs(statusAction, gatherTimeout, HINTS_YESNO, 1)}>
        <Say voice="${escapeXml(ttsVoice)}">${sanitizeForTts(escapeXml(aiResponse.message))} Is there anything else I can help you with?</Say>
        <Pause length="1"/>
    </Gather>
    <Say voice="${escapeXml(ttsVoice)}">Thank you for calling. Goodbye!</Say>
    <Hangup/>
</Response>`;
            res.set("Content-Type", "text/xml");
            return res.status(200).send(twiml);

        } else if (aiResponse.action === "answer_question") {
            transcript.push({ role: "assistant", text: aiResponse.message, timestamp: new Date().toISOString() });
            await Promise.all([
                sessionRef.set({ ...baseSessionState, transcript }, { merge: true }),
                aiResponse.questionLogged && org?.orgId
                    ? logCustomerQuestion(org.orgId, aiResponse.questionLogged, from, sessionId)
                    : Promise.resolve(),
            ]);

            const continueAction = buildGatherAction(sessionId, from, to, turn + 1, 0, true);
            const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Gather ${buildGatherAttrs(continueAction, gatherTimeout, defaultHints, 1)}>
        <Say voice="${escapeXml(ttsVoice)}">${sanitizeForTts(escapeXml(aiResponse.message))}</Say>
    </Gather>
    <Redirect>${continueAction}</Redirect>
</Response>`;
            res.set("Content-Type", "text/xml");
            return res.status(200).send(twiml);

        } else if (aiResponse.action === "end_call") {
            transcript.push({ role: "assistant", text: aiResponse.message, timestamp: new Date().toISOString() });
            await sessionRef.set({ ...baseSessionState, transcript, status: "ended" }, { merge: true });
            const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="${escapeXml(ttsVoice)}">${sanitizeForTts(escapeXml(aiResponse.message))}</Say>
    <Hangup/>
</Response>`;
            res.set("Content-Type", "text/xml");
            return res.status(200).send(twiml);

        } else if (aiResponse.action === "voicemail") {
            const forwardNumber = session.callForwardNumber || resolvedConfig?.callForwardNumber;
            await sessionRef.set({ ...baseSessionState, transcript, status: forwardNumber ? "transferred" : "voicemail" }, { merge: true });

            if (forwardNumber) {
                const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="${escapeXml(ttsVoice)}">Absolutely, let me connect you with someone right now. Please hold.</Say>
    <Dial>${escapeXml(forwardNumber)}</Dial>
</Response>`;
                res.set("Content-Type", "text/xml");
                return res.status(200).send(twiml);
            } else {
                const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="${escapeXml(ttsVoice)}">${sanitizeForTts(escapeXml(aiResponse.message))}</Say>
    <Record action="${WEBHOOK_BASE_URL}/handleVoicemailRecording" maxLength="120" playBeep="true" />
</Response>`;
                res.set("Content-Type", "text/xml");
                return res.status(200).send(twiml);
            }

        } else {
            if (turn >= maxTurns) {
                await Promise.all([
                    createTicketFromVoice(from, collected, org?.orgId, transcript),
                    sessionRef.set({ ...baseSessionState, transcript, status: "completed_max_turns" }, { merge: true }),
                ]);
                const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="${escapeXml(ttsVoice)}">${sanitizeForTts(escapeXml(aiResponse.message))} I've created a service request with everything you've shared. Someone from our team will follow up shortly.</Say>
    <Hangup/>
</Response>`;
                res.set("Content-Type", "text/xml");
                return res.status(200).send(twiml);
            }

            transcript.push({ role: "assistant", text: aiResponse.message, timestamp: new Date().toISOString() });
            await Promise.all([
                sessionRef.set({ ...baseSessionState, transcript }, { merge: true }),
                aiResponse.questionLogged && org?.orgId
                    ? logCustomerQuestion(org.orgId, aiResponse.questionLogged, from, sessionId)
                    : Promise.resolve(),
            ]);

            const continueAction = buildGatherAction(sessionId, from, to, turn + 1, 0, true);
            const msgLower = (aiResponse.message || '').toLowerCase();
            const dynamicHints = (effectiveLastAction === 'confirm_address' || effectiveLastAction === 'confirm_new_address' || /\b(is that correct|is that right|sound good|does that look|confirm|recap)\b/i.test(msgLower)) ? HINTS_YESNO
                : /\b(name|who am i speaking|can i get your name)\b/i.test(msgLower) ? HINTS_NAME
                    : /\b(address|location|street|where.*(service|work))\b/i.test(msgLower) ? HINTS_ADDRESS
                        : /\b(call.*text.*email|reach you|contact|prefer)\b/i.test(msgLower) ? HINTS_CONTACT
                            : defaultHints;
            const gatherSpeechTimeout = dynamicHints === HINTS_ADDRESS ? 2 : 1;
            const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Gather ${buildGatherAttrs(continueAction, gatherTimeout, dynamicHints, gatherSpeechTimeout)}>
        <Say voice="${escapeXml(ttsVoice)}">${sanitizeForTts(escapeXml(aiResponse.message))}</Say>
    </Gather>
    <Redirect>${continueAction}</Redirect>
</Response>`;
            res.set("Content-Type", "text/xml");
            return res.status(200).send(twiml);
        }

    } catch (error) {
        console.error("[Voice] Error processing speech:", error);
        const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="${escapeXml(resolvedTtsVoice)}">I'm sorry, I'm having trouble right now. Let me take a message. Please leave a detailed message after the beep.</Say>
    <Record action="${WEBHOOK_BASE_URL}/handleVoicemailRecording" maxLength="120" playBeep="true" />
</Response>`;
        res.set("Content-Type", "text/xml");
        return res.status(200).send(twiml);
    }
});


/**
 * Webhook for when recording is complete.
 * Twilio sends RecordingUrl in the body.
 */
export const handleVoicemailRecording = functions.https.onRequest(async (req: any, res: any) => {
    const recordingUrl = req.body.RecordingUrl;
    const from = req.body.From;
    const to = req.body.To || "";

    console.log(`Received voicemail from ${from}: ${recordingUrl}`);

    try {
        const org = await getOrgForNumber(to);
        await createTicketFromVoice(from, { description: `Voicemail received. Recording: ${recordingUrl}` }, org?.orgId, []);

        res.set("Content-Type", "text/xml");
        res.status(200).send("<Response><Say voice='Google.en-US-Neural2-F'>Thank you. Your message has been received and a ticket has been created. We'll get back to you soon. Goodbye!</Say><Hangup/></Response>");
    } catch (error) {
        console.error("Error processing voicemail:", error);
        res.set("Content-Type", "text/xml");
        res.status(200).send("<Response><Hangup/></Response>");
    }
});

// ============================================================================
// ============================================================================
// Quick Response Engine — bypasses AI for common, predictable turns
// ============================================================================

/**
 * Attempts to handle the caller's speech without calling Gemini.
 * Returns an AIVoiceResponse if the input is a common pattern, or null to fall through to AI.
 */
function tryQuickResponse(
    speech: string,
    collected: Record<string, any>,
    turn: number,
    callerInfo: CallerContext | null,
    currentIntent: string | null,
    lastAction: string | null,
    sessionStatus: string,
    lastAssistantMsg: string = '',
    hasCustomTraining: boolean = false,
    resolvedConfig: ResolvedVoiceSettings | null = null
): AIVoiceResponse | null {
    const lower = speech.toLowerCase().trim().replace(/[.,!?]+$/, '');
    const words = lower.split(/\s+/);
    const wordCount = words.length;

    // ─── 0. Post-Completion Wrap-Up Check ───
    // Only end the call on explicit negative / done / goodbye responses (including multi-phrase "No thanks, have a great day"); always let follow-up questions through!
    if (sessionStatus === 'completed') {
        const cleanedClosing = lower
            .replace(/[,;!?]+/g, " ")
            .replace(/\.(?=\s|$)/g, " ")
            .replace(/\b(no thank you|no thanks|thank you|thanks|have a wonderful day|have a good day|have a great day|good bye|goodbye|bye|nothing else|no more|that's all|that is all|that's it|i'm good|im good|i'm all set|all set|no|nope|nah|nothing|good|ok|okay)\b/gi, " ")
            .replace(/\s+/g, " ")
            .trim();
        const hasClosingIntent = /\b(no|nope|nah|nothing|that's all|that's it|good|all set|bye|goodbye|thank|thanks)\b/i.test(lower);
        if (hasClosingIntent && cleanedClosing === "") {
            console.log(`[Voice][Quick] Completed session closing cleanly on "${speech}".`);
            return {
                message: "Thanks again for calling. Have a wonderful day!",
                action: "end_call",
                intent: currentIntent || "service_request",
                collectedFields: {}
            };
        }
    }

    // ─── Determine what field is missing next ───
    const hasDescription = !!collected.description;
    const hasAddress = !!collected.address && (collected._addressValidated || collected._addressChecked || collected._addressSkipped);
    const hasAddressOnFile = !!callerInfo?.address;
    const hasContactPref = !!collected.contactPreference;

    // Sanity-check callerInfo.name
    const GARBLED_NAME_PATTERNS = /^(which is|which|what is|that is|this is|who is|how is|it is|there is|here is|let me|tell me|give me|help me)$/i;
    const callerNameIsValid = callerInfo
        && callerInfo.name !== 'Unknown Caller'
        && !GARBLED_NAME_PATTERNS.test(callerInfo.name.trim());
    const hasName = !!collected.name || callerNameIsValid;

    // ─── 1. Goodbye / end call detection ───
    const isExplicitGoodbye = /^(goodbye|bye|that's all|that is all|no thanks|no thank you|nothing else|i'm good|all set|have a good day)$/i.test(lower);
    const isAmbiguousNegative = /^(no|nope)$/i.test(lower);
    const isPostCompletion = sessionStatus === 'completed' || lastAction === 'create_ticket' || lastAction === 'check_status' || lastAction === 'answer_question';

    if (isExplicitGoodbye || (isAmbiguousNegative && isPostCompletion)) {
        console.log(`[Voice][Quick] Detected goodbye: "${speech}" (lastAction=${lastAction}, status=${sessionStatus})`);
        return {
            message: "Thank you for calling! Have a great day.",
            action: "end_call",
            intent: currentIntent || "service_request",
            collectedFields: {}
        };
    }

    // ─── 1b. Address confirmation fast-paths (confirm_address / confirm_new_address) ───
    const isQuoteFlow = currentIntent === "quote_request" || /quote/i.test(collected.description || "");
    const nextAfterVerifiedAddress = (): AIVoiceResponse | null => {
        if (!hasContactPref) {
            return {
                message: "Great! What is the best way to reach you, by call, text, or email?",
                action: "continue",
                intent: currentIntent || "service_request",
                collectedFields: {}
            };
        }
        if (!isQuoteFlow && !collected.availability) {
            return {
                message: "Great! What days and times work best for you for the service?",
                action: "continue",
                intent: currentIntent || "service_request",
                collectedFields: {}
            };
        }
        return null;
    };

    if (lastAction === "confirm_new_address") {
        if (collected._addressValidated) {
            const nextResp = nextAfterVerifiedAddress();
            if (nextResp) {
                console.log(`[Voice][Quick] Confirmed new address — advancing immediately.`);
                return nextResp;
            }
        } else if (!collected.address && wordCount <= 5 && !/\d/.test(lower)) {
            console.log(`[Voice][Quick] Rejected new address without correction — re-asking immediately.`);
            return {
                message: "Sorry about that. What is the full street address where the work will be done?",
                action: "continue",
                intent: currentIntent || "service_request",
                collectedFields: {}
            };
        }
    }

    if (lastAction === "confirm_address") {
        if (collected._addressChecked && wordCount <= 5) {
            const nextResp = nextAfterVerifiedAddress();
            if (nextResp) {
                console.log(`[Voice][Quick] Confirmed address on file — advancing immediately.`);
                return nextResp;
            }
        } else if (collected._addressRejected && wordCount <= 6 && !/\d/.test(lower)) {
            console.log(`[Voice][Quick] Caller wants a different address — asking immediately.`);
            return {
                message: "No problem. What is the full street address where the work will be done?",
                action: "continue",
                intent: currentIntent || "service_request",
                collectedFields: {}
            };
        }
    }

    if (callerInfo?.email && !collected.email && /email on file/i.test(lastAssistantMsg)) {
        const isAff = /\b(yes|yeah|yep|correct|right|sure|please|ok|okay|yup|use that)\b/i.test(lower)
            && !/\b(no|nope|different|another|other)\b/i.test(lower);
        if (isAff) {
            console.log(`[Voice][Quick] Confirmed email on file (${callerInfo.email}).`);
            collected.email = callerInfo.email;
            if (!isQuoteFlow && !collected.availability) {
                return {
                    message: "Got it! What days and times work best for you?",
                    action: "continue",
                    intent: currentIntent || "service_request",
                    collectedFields: { email: callerInfo.email }
                };
            }
            return null; // Let Gemini generate final quote recap with all fields populated
        }
        if (wordCount <= 5 && !lower.includes('@')) {
            return {
                message: "No problem. What email address should we send that to?",
                action: "continue",
                intent: currentIntent || "service_request",
                collectedFields: {}
            };
        }
    }

    if (isAmbiguousNegative && !isPostCompletion) {
        console.log(`[Voice][Quick] Ambiguous "no" mid-conversation — deferring to AI (lastAction=${lastAction})`);
        return null;
    }

    // ─── 2. "Talk to a person / human / manager" (any turn) ───
    if (/\b(speak|talk|human|person|manager|real person|representative|someone|live)\b/i.test(lower)) {
        console.log(`[Voice][Quick] Detected voicemail request: "${speech}"`);
        return {
            message: "Of course! Let me take a message and have someone call you back shortly.",
            action: "voicemail",
            intent: "voicemail",
            collectedFields: {}
        };
    }

    // ─── 2b. Universal fast-paths for generic Turn 1-2 intents & contact preferences ───
    const callerFirstName = callerNameIsValid
        ? callerInfo!.name.trim().split(/\s+/)[0]
        : (collected.name ? String(collected.name).trim().split(/\s+/)[0] : "");

    if (!hasDescription && turn <= 2 && wordCount <= 8 && !/\b(hours|open|price|cost|how much|where|when|why)\b/i.test(lower)) {
        const normalizedOpening = lower.replace(/[,!?.]+/g, " ");
        const coreIntentWords = normalizedOpening
            .replace(/\b(hi|hello|hey|good morning|good afternoon|good evening|i'd|id|i|want|need|to|get|a|an|the|please|can|you|help|me|would|like|um|uh|just|book|set up|schedule)\b/gi, " ")
            .replace(/\s+/g, " ")
            .trim();
        if (/^(quote|quotes|estimate|estimates|pricing)$/.test(coreIntentWords)) {
            console.log(`[Voice][Quick] Pure quote intent fast-path: "${speech}"`);
            return {
                message: hasName
                    ? `${callerFirstName ? `Hi ${callerFirstName}, ` : ""}I can certainly help you get a quote. What specific service or installation work do you need done?`
                    : "I can certainly help you get a quote! Can I get your first and last name?",
                action: "continue",
                intent: "quote_request",
                collectedFields: {}
            };
        }
        const coreServiceWords = normalizedOpening
            .replace(/\b(hi|hello|hey|good morning|good afternoon|good evening|i'd|id|i|want|need|to|get|a|an|the|please|can|you|help|me|would|like|um|uh|just|book|set up)\b/gi, " ")
            .replace(/\s+/g, " ")
            .trim();
        if (/^(service|appointment|schedule|repair|technician|someone out)$/.test(coreServiceWords)) {
            console.log(`[Voice][Quick] Pure service intent fast-path: "${speech}"`);
            return {
                message: hasName
                    ? `${callerFirstName ? `Hi ${callerFirstName}, ` : ""}I'd be happy to help get that scheduled. What specific issue or service do you need help with?`
                    : "I'd be happy to help schedule a service! Can I get your first and last name?",
                action: "continue",
                intent: "service_request",
                collectedFields: {}
            };
        }
    }

    if (!hasContactPref && hasDescription && hasName && hasAddress && !collected._pendingNewAddressConfirm && wordCount <= 6) {
        const cleanedContact = lower
            .replace(/[,;!?]+/g, " ")
            .replace(/\.(?=\s|$)/g, " ")
            .replace(/\b(uh|um|oh|please|probably|maybe|prefer|by|via|make it|just|either|is fine|is good|is best|works|best)\b/gi, " ")
            .replace(/\s+/g, " ")
            .trim();
        const CONTACT_MAP: Record<string, string> = {
            "call": "call",
            "phone": "call",
            "phone call": "call",
            "call me": "call",
            "text": "text",
            "sms": "text",
            "text message": "text",
            "text me": "text",
            "email": "email",
            "e-mail": "email",
            "email me": "email",
            "text and email": "text and email",
            "text or email": "text and email",
            "email and text": "text and email",
            "email or text": "text and email",
            "call and email": "call and email",
            "call or text": "call or text",
            "text or call": "call or text",
        };
        const normalizedPref = CONTACT_MAP[cleanedContact];
        if (normalizedPref) {
            if (normalizedPref.includes("email") && !collected.email) {
                console.log(`[Voice][Quick] Contact preference (${normalizedPref}) needs email — asking immediately.`);
                return {
                    message: callerInfo?.email
                        ? `Got it! Should I send that to your email on file, ${callerInfo.email}?`
                        : "Got it! Could you provide your email address so we can send that over?",
                    action: "continue",
                    intent: currentIntent || "service_request",
                    collectedFields: { contactPreference: normalizedPref }
                };
            }
            if (normalizedPref === "call" || normalizedPref === "text" || normalizedPref === "call or text") {
                if (!isQuoteFlow && !collected.availability) {
                    const label = normalizedPref === "call" ? "Call" : normalizedPref === "text" ? "Text" : "Call or text";
                    console.log(`[Voice][Quick] Contact preference (${normalizedPref}) for service — asking availability immediately.`);
                    return {
                        message: `${label} works great! What days and times work best for you?`,
                        action: "continue",
                        intent: currentIntent || "service_request",
                        collectedFields: { contactPreference: normalizedPref }
                    };
                }
                if (isQuoteFlow) {
                    const verb = normalizedPref === "call" ? "call you back" : normalizedPref === "text" ? "text you" : "call or text you";
                    const spokenAddr = expandAddressForSpeech(String(collected.address));
                    const readyClause = resolvedConfig?.fullQuoteAutomation
                        ? `we will ${verb} once it is ready`
                        : `our team will review your request and ${verb} once your quote is approved`;
                    console.log(`[Voice][Quick] Quote complete (${normalizedPref}) — creating ticket immediately.`);
                    return {
                        message: `To recap, you need a quote for ${collected.description} at ${spokenAddr}, and ${readyClause}. Is there anything else I can help with?`,
                        action: "create_ticket",
                        intent: "quote_request",
                        collectedFields: { contactPreference: normalizedPref }
                    };
                }
            }
        }
    }

    // ─── 2c. Instant Business Hours / Service Area FAQ fast-paths ───
    const suffixPrompt = sessionStatus === "completed"
        ? "Is there anything else I can help you with?"
        : (!hasDescription ? "How can I help you today?" : "Would you like to continue with your request?");

    if (resolvedConfig?.businessHours && /\b(hours of operation|business hours|what hours|when are you open|are you open|opening hours|close today)\b/i.test(lower)) {
        const cleanHours = resolvedConfig.businessHours.replace(/\.+$/, "");
        console.log(`[Voice][Quick] Answered business hours FAQ immediately.`);
        return {
            message: `Our business hours are ${cleanHours}. ${suffixPrompt}`,
            action: "answer_question",
            intent: "general_question",
            collectedFields: {}
        };
    }

    if (resolvedConfig?.serviceArea && /\b(service area|areas do you cover|where are you located|what areas|which areas|do you serve|locations do you)\b/i.test(lower)) {
        const cleanArea = resolvedConfig.serviceArea.replace(/\.+$/, "");
        console.log(`[Voice][Quick] Answered service area FAQ immediately.`);
        return {
            message: `We serve ${cleanArea}. ${suffixPrompt}`,
            action: "answer_question",
            intent: "general_question",
            collectedFields: {}
        };
    }

    // ─── 3. Intent detection (only for orgs without custom workflows/instructions/profile steps) ───
    if (!hasCustomTraining && !hasDescription && turn <= 2) {
        // Service / repair / fix request
        if (/\b(service|repair|fix|broken|leak|replace|install|maintenance|plumb|drain|toilet|faucet|water heater|pipe|clog|ac |hvac|heating|cooling)\b/i.test(lower)) {
            console.log(`[Voice][Quick] Detected service intent: "${speech}"`);
            const isSpecific = wordCount >= 3 || /\b(toilet|faucet|water heater|pipe|drain|leak|clog|ac |hvac|shower)\b/i.test(lower);
            if (isSpecific) {
                if (hasName) {
                    let nextQuestion = "";
                    let nextAction: 'continue' | 'confirm_address' = "continue";
                    if (hasAddressOnFile && !collected._addressChecked && !collected._addressValidated) {
                        nextQuestion = `I have your address as ${expandAddressForSpeech(callerInfo!.address!)} on file — is that where the work will be done, or is it a different location?`;
                        nextAction = "confirm_address";
                    } else if (!hasAddress) {
                        nextQuestion = "What's the address or area for the service?";
                    } else {
                        nextQuestion = "What's the best way to reach you — call, text, or email?";
                    }
                    return {
                        message: `Got it. ${nextQuestion}`,
                        action: nextAction,
                        intent: "service_request",
                        collectedFields: { description: speech }
                    };
                }
                return {
                    message: "Got it! Can I get your name?",
                    action: "continue",
                    intent: "service_request",
                    collectedFields: { description: speech }
                };
            }
            if (hasName) {
                if (!hasDescription) {
                    return {
                        message: "Sure thing! What kind of issue are you experiencing?",
                        action: "continue",
                        intent: "service_request",
                        collectedFields: {}
                    };
                }
                let nextQuestion = "";
                let nextAction: 'continue' | 'confirm_address' = "continue";
                if (hasAddressOnFile && !collected._addressChecked && !collected._addressValidated) {
                    nextQuestion = `I have your address as ${expandAddressForSpeech(callerInfo!.address!)} on file — is that where the work will be done, or is it a different location?`;
                    nextAction = "confirm_address";
                } else if (!hasAddress) {
                    nextQuestion = "What's the address or area for the service?";
                } else {
                    nextQuestion = "What's the best way to reach you — call, text, or email?";
                }
                return {
                    message: `Sure thing! ${nextQuestion}`,
                    action: nextAction,
                    intent: "service_request",
                    collectedFields: {}
                };
            }
            return {
                message: "Sure thing! Can I get your name?",
                action: "continue",
                intent: "service_request",
                collectedFields: {}
            };
        }

        // Quote request
        if (/\b(quote|close|estimate|price|pricing|cost|how much)\b/i.test(lower)) {
            console.log(`[Voice][Quick] Detected quote intent: "${speech}"`);
            const strippedDesc = lower
                .replace(/\b(i need|i want|can i get|get me|i'd like|give me)\b/gi, '')
                .replace(/\b(a |an )\b/gi, '')
                .replace(/\b(quote|close|estimate|price|pricing|cost|how much)\b/gi, '')
                .replace(/\b(for|to|on|about|regarding)\b/gi, '')
                .trim();
            const hasDescriptionInSpeech = strippedDesc.length > 5 && strippedDesc.split(/\s+/).length >= 2;

            if (hasDescriptionInSpeech) {
                console.log(`[Voice][Quick] Quote intent includes description: "${strippedDesc}"`);
                let nextQuestion = "";
                let nextAction: 'continue' | 'confirm_address' = "continue";
                if (!hasName) {
                    nextQuestion = "Can I get your name?";
                } else if (hasAddressOnFile && !collected._addressChecked && !collected._addressValidated) {
                    nextQuestion = `I have your address as ${expandAddressForSpeech(callerInfo!.address!)} on file — is that where the work will be done, or is it a different location?`;
                    nextAction = "confirm_address";
                } else if (!hasAddress) {
                    nextQuestion = "What's the address or area for the service?";
                } else {
                    nextQuestion = "What's the best way to reach you — call, text, or email?";
                }
                return {
                    message: `Got it! ${nextQuestion}`,
                    action: nextAction,
                    intent: "quote_request",
                    collectedFields: { description: speech }
                };
            }

            if (hasName) {
                if (!hasDescription) {
                    return {
                        message: "Absolutely! What do you need a quote for?",
                        action: "continue",
                        intent: "quote_request",
                        collectedFields: {}
                    };
                }
                let nextQuestion = "";
                let nextAction: 'continue' | 'confirm_address' = "continue";
                if (hasAddressOnFile && !collected._addressChecked && !collected._addressValidated) {
                    nextQuestion = `I have your address as ${expandAddressForSpeech(callerInfo!.address!)} on file — is that where the work will be done, or is it a different location?`;
                    nextAction = "confirm_address";
                } else if (!hasAddress) {
                    nextQuestion = "What's the address or area for the service?";
                } else {
                    nextQuestion = "What's the best way to reach you — call, text, or email?";
                }
                return {
                    message: `Absolutely! ${nextQuestion}`,
                    action: nextAction,
                    intent: "quote_request",
                    collectedFields: {}
                };
            }
            return {
                message: "Absolutely! Can I get your name first?",
                action: "continue",
                intent: "quote_request",
                collectedFields: {}
            };
        }

        // Appointment change / reschedule
        const isChangeOut = /\bchange\s+out\b/i.test(lower);
        const hasAppointmentContext = /\b(reschedule|cancel|move|appointment|existing)\b/i.test(lower);
        const hasChangeAlone = /\bchange\b/i.test(lower) && !isChangeOut;
        if (hasAppointmentContext || hasChangeAlone) {
            console.log(`[Voice][Quick] Detected appointment change: "${speech}"`);
            return {
                message: "I can help with that! Can I get your name so I can look up your appointment?",
                action: "continue",
                intent: "status_check",
                collectedFields: {}
            };
        }

        // Check status
        if (/\b(check|status|update|where|when|my job|my ticket)\b/i.test(lower)) {
            console.log(`[Voice][Quick] Detected status check: "${speech}"`);
            return {
                message: "Let me look into that. Can I get your name?",
                action: "continue",
                intent: "status_check",
                collectedFields: {}
            };
        }
    }

    // ─── 4. Name extraction (ONLY when the assistant actually asked for the caller's name) ───
    const assistantAskedForName = /\b(name|who am i speaking|first.*last)\b/i.test(lastAssistantMsg);
    if (!hasCustomTraining && assistantAskedForName && !hasName && (hasDescription || turn <= 3) && wordCount <= 4) {
        const looksLikeName = wordCount <= 3
            && !/\b(me|i|my|you|we|us|hi|hey|hello|yes|no|yeah|nope|ok|sure|call|text|email|help|service|quote|fix|repair|answer|question|please|something|someone|unknown|nothing|none|um|uh)\b/i.test(lower)
            && /^[a-z\s'-]+$/i.test(lower);
        if (looksLikeName) {
            const name = lower.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
            console.log(`[Voice][Quick] Extracted name: "${name}"`);

            let nextQuestion = "";
            let nextAction: 'continue' | 'confirm_address' = "continue";

            if (!hasDescription) {
                nextQuestion = "What's going on that you need help with?";
            } else if (hasAddressOnFile && !collected._addressChecked && !collected._addressValidated) {
                nextQuestion = `I have your address as ${expandAddressForSpeech(callerInfo!.address!)} on file — is that where the work will be done, or is it a different location?`;
                nextAction = "confirm_address";
            } else if (!hasAddress) {
                nextQuestion = "What's the address or area for the service?";
            } else {
                nextQuestion = "What's the best way to reach you — call, text, or email?";
            }

            return {
                message: `Thanks, ${name}! ${nextQuestion}`,
                action: nextAction,
                intent: currentIntent || "service_request",
                collectedFields: { name }
            };
        }
    }

    // ─── 5. Contact preference (call / text / email) ───
    if (!hasCustomTraining && !hasContactPref && hasDescription && hasName) {
        if (/^(call|phone|call me|phone call|give me a call)$/i.test(lower)) {
            console.log(`[Voice][Quick] Contact preference: call`);
            if (currentIntent === "quote_request") {
                if (!hasAddress) {
                    let nextQuestion = "";
                    let nextAction: 'continue' | 'confirm_address' = "continue";
                    if (hasAddressOnFile && !collected._addressChecked && !collected._addressValidated) {
                        nextQuestion = `I have your address as ${expandAddressForSpeech(callerInfo!.address!)} on file — is that where the work will be done, or is it a different location?`;
                        nextAction = "confirm_address";
                    } else {
                        nextQuestion = "What's the address or area for the service?";
                    }
                    return {
                        message: `Got it, call is best. Before we finalize, ${nextQuestion}`,
                        action: nextAction,
                        intent: "quote_request",
                        collectedFields: { contactPreference: "call" }
                    };
                }
                const addr = collected.address || 'your address on file';
                const desc = collected.description || 'the work you described';
                const cName = collected.name || 'there';
                const callbackFollowUp = resolvedConfig?.fullQuoteAutomation
                    ? 'We will call you back once the quote is ready.'
                    : 'Our team will review your request and call you back once your quote is approved.';
                return {
                    message: `Got it, ${cName}. To recap, you need a quote for ${desc} at ${addr}. ${callbackFollowUp} Is there anything else I can help with?`,
                    action: "create_ticket",
                    intent: "quote_request",
                    collectedFields: { contactPreference: "call" }
                };
            }

            if (!hasAddress) {
                let nextQuestion = "";
                let nextAction: 'continue' | 'confirm_address' = "continue";
                if (hasAddressOnFile && !collected._addressChecked && !collected._addressValidated) {
                    nextQuestion = `I have your address as ${expandAddressForSpeech(callerInfo!.address!)} on file — is that where the work will be done, or is it a different location?`;
                    nextAction = "confirm_address";
                } else {
                    nextQuestion = "What's the address or area for the service?";
                }
                return {
                    message: `Call works! Before we schedule, ${nextQuestion}`,
                    action: nextAction,
                    intent: currentIntent || "service_request",
                    collectedFields: { contactPreference: "call" }
                };
            }
            return {
                message: "Call it is! What days and times work best for you?",
                action: "continue",
                intent: currentIntent || "service_request",
                collectedFields: { contactPreference: "call" }
            };
        }
        if (/^(text|text me|message|sms|text message)$/i.test(lower)) {
            console.log(`[Voice][Quick] Contact preference: text`);
            if (currentIntent === "quote_request") {
                if (!hasAddress) {
                    let nextQuestion = "";
                    let nextAction: 'continue' | 'confirm_address' = "continue";
                    if (hasAddressOnFile && !collected._addressChecked && !collected._addressValidated) {
                        nextQuestion = `I have your address as ${expandAddressForSpeech(callerInfo!.address!)} on file — is that where the work will be done, or is it a different location?`;
                        nextAction = "confirm_address";
                    } else {
                        nextQuestion = "What's the address or area for the service?";
                    }
                    return {
                        message: `Got it, text is best. Before we finalize, ${nextQuestion}`,
                        action: nextAction,
                        intent: "quote_request",
                        collectedFields: { contactPreference: "text" }
                    };
                }
                const addr = collected.address || 'your address on file';
                const desc = collected.description || 'the work you described';
                const cName = collected.name || 'there';
                const textFollowUp = resolvedConfig?.fullQuoteAutomation
                    ? 'We will text you once the quote is ready.'
                    : 'Our team will review your request and text you once your quote is approved.';
                return {
                    message: `Got it, ${cName}. To recap, you need a quote for ${desc} at ${addr}. ${textFollowUp} Is there anything else I can help with?`,
                    action: "create_ticket",
                    intent: "quote_request",
                    collectedFields: { contactPreference: "text" }
                };
            }

            if (!hasAddress) {
                let nextQuestion = "";
                let nextAction: 'continue' | 'confirm_address' = "continue";
                if (hasAddressOnFile && !collected._addressChecked && !collected._addressValidated) {
                    nextQuestion = `I have your address as ${expandAddressForSpeech(callerInfo!.address!)} on file — is that where the work will be done, or is it a different location?`;
                    nextAction = "confirm_address";
                } else {
                    nextQuestion = "What's the address or area for the service?";
                }
                return {
                    message: `Text works! Before we schedule, ${nextQuestion}`,
                    action: nextAction,
                    intent: currentIntent || "service_request",
                    collectedFields: { contactPreference: "text" }
                };
            }
            return {
                message: "Text works! What days and times work best for you?",
                action: "continue",
                intent: currentIntent || "service_request",
                collectedFields: { contactPreference: "text" }
            };
        }
        if (/^(email|email me|e-?mail)$/i.test(lower)) {
            console.log(`[Voice][Quick] Contact preference: email`);
            if (!hasAddress) {
                let nextQuestion = "";
                let nextAction: 'continue' | 'confirm_address' = "continue";
                if (hasAddressOnFile && !collected._addressChecked && !collected._addressValidated) {
                    nextQuestion = `I have your address as ${expandAddressForSpeech(callerInfo!.address!)} on file — is that where the work will be done, or is it a different location?`;
                    nextAction = "confirm_address";
                } else {
                    nextQuestion = "What's the address or area for the service?";
                }
                return {
                    message: `Email works! Before we continue, ${nextQuestion}`,
                    action: nextAction,
                    intent: currentIntent || "service_request",
                    collectedFields: { contactPreference: "email" }
                };
            }
            return {
                message: "Sure, email works! What's your email address?",
                action: "continue",
                intent: currentIntent || "service_request",
                collectedFields: { contactPreference: "email" }
            };
        }
    }

    // Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ No quick match - fall through to AI Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬
    return null;
}

// ============================================================================
// AI Processing
// ============================================================================

interface AIVoiceResponse {
    message: string;
    action: 'continue' | 'confirm_address' | 'create_ticket' | 'confirm' | 'check_status' | 'end_call' | 'voicemail' | 'answer_question';
    intent?: string;
    collectedFields?: Record<string, string>;
    questionLogged?: string; // The general question the caller asked, for knowledge base logging
}

async function processVoiceWithAI(
    speechInput: string,
    callerInfo: CallerContext | null,
    org: { orgId: string; orgName: string; aiVoiceProfileId?: string; resolved?: ResolvedVoiceSettings } | null,
    turn: number,
    collected: Record<string, any>,
    transcript: { role: string; text: string; timestamp?: string }[],
    sessionStatus: string = 'active'
): Promise<AIVoiceResponse> {
    const model = getGeminiModel();
    const resolved = org?.resolved || (org?.orgId ? await loadResolvedOrgVoiceConfig(org.orgId) : null);

    if (!model) {
        return processVoiceWithKeywords(speechInput, callerInfo, collected, resolved, sessionStatus);
    }

    try {
        const companyName = resolved?.companyName || org?.orgName || "DispatchBox";
        const callerContext = callerInfo
            ? `Known caller: ${callerInfo.name} (phone: ${callerInfo.phone}). ${callerInfo.recentJobs.length} recent jobs.${callerInfo.recentJobs.length > 0 ? ` Latest: "${callerInfo.recentJobs[0].description}" - ${callerInfo.recentJobs[0].status}.` : ''}`
            : "Caller is not yet in our system.";

        // Build transcript history for context
        const historyStr = transcript.slice(-10).map(t => `${t.role === 'caller' ? 'CALLER' : 'YOU'}: ${t.text}`).join('\n');

        // Show what we've collected so far (shallow clone so we never mutate caller's session object unexpectedly)
        const col = { ...(collected || {}) };
        // For known callers, auto-fill address from their customer record
        // Apply garbled-name check — STT artifacts like "Which Is" shouldn't count as known
        const GARBLED_NAMES = /^(which is|which|what is|that is|this is|who is|how is|it is|there is|here is|let me|tell me|give me|help me)$/i;
        const isKnownCaller = callerInfo && callerInfo.name !== 'Unknown Caller' && !GARBLED_NAMES.test(callerInfo.name.trim());
        const knownAddress = callerInfo?.address || '';
        const effectiveKnownAddress = col._addressRejected ? '' : knownAddress;
        const knownEmail = callerInfo?.email || '';
        // Determine if this is a quote request — affects which fields are required
        const isQuoteIntent = col._quoteIntent || col.intent === 'quote_request' || /quote/i.test(col.description || '') ||
            transcript.some((t: any) => /quote|estimate|price/i.test(t.text || ''));
        const availabilityDisplay = isQuoteIntent
            ? (col.availability || 'N/A (not needed for quotes - DO NOT ASK)')
            : (col.availability || 'NOT YET');
        const collectedStr = [
            `Intent: ${col.intent || 'NOT YET CLARIFIED (ask whether they want a quote or to schedule service if unclear)'}`,
            `Name: ${col.name || (isKnownCaller ? callerInfo!.name + ' (from caller ID)' : 'NOT YET')}`,
            `Issue/Description: ${col.description || 'NOT YET'}`,
            `Address: ${col.address || (effectiveKnownAddress ? effectiveKnownAddress + ' (on file)' : 'NOT YET')}`,
            `Email: ${col.email || (knownEmail ? knownEmail + ' (on file — if email delivery is requested, ask to confirm before sending)' : 'NOT YET')}`,
            `Contact Preference: ${col.contactPreference || 'NOT YET'}`,
            `Availability: ${availabilityDisplay}`,
            `Urgency: ${col.urgency || 'NOT YET'}`
        ].join('\n');

        // Auto-fill known caller fields into prompt context only (never silently pre-fill email without asking)
        if (isKnownCaller && !col.name) col.name = callerInfo!.name;
        if (effectiveKnownAddress && !col.address) col.address = effectiveKnownAddress;

        // Address instructions depend on whether caller is known
        const spokenAddress = effectiveKnownAddress ? expandAddressForSpeech(effectiveKnownAddress) : '';
        const addressInstructions = isKnownCaller && effectiveKnownAddress
            ? (isQuoteIntent
                ? `The caller is a KNOWN CUSTOMER with address "${spokenAddress}" on file. Once you have a specific and verified description of the work, you MUST confirm the service address by asking: "I have your address as ${spokenAddress} on file — is that where the work will be done, or is it a different location?" and set the "action" to "confirm_address". Do NOT skip this step.`
                : `The caller is a KNOWN CUSTOMER with address "${spokenAddress}" on file. Once you have a specific and verified description of the work, confirm by asking: "I have your address as ${spokenAddress} on file — is that where the work will be done, or is it a different location?" and set the "action" to "confirm_address".`)
            : `For the address: You MUST ask the customer for their full service address once the description of the work is specific and verified.`;

        // Build unified business training, workflows, FAQs, and voice profile intake section
        const knowledgeSection = resolved ? buildKnowledgeAndWorkflowPromptSection(resolved) : '';

        let fallbackInstructions = `4. RETRIES & ALTERNATE COMMUNICATION: If you have to ask for the SAME piece of information more than twice because the caller's answer is unclear, DO NOT keep asking. Instead, switch to an alternate method: "I'm having a little trouble getting that. Would you prefer to text or email us about this instead?" If they agree, say "Great, please text or email us at our main number and we'll get right back to you. Have a great day!" and select "end_call".`;
        if (resolved?.enableFallbackCommunication === false) {
            fallbackInstructions = `4. RETRIES: If you have to ask for the SAME piece of information more than twice because the caller's answer is unclear, politely ask one more time. DO NOT offer to switch to text or email.`;
        }

        let confirmationInstructions = `8. ONLY confirm ONCE. When you do the final recap, end with "Is there anything else that I can help you with?". Do NOT ask "does that sound right?"`;
        if (resolved?.requireConfirmation === true) {
            confirmationInstructions = `8. CONFIRMATION REQUIRED: After collecting a piece of information, ALWAYS repeat it back to the caller to confirm it is correct before moving on. When you do the final recap, you MUST ask "Does that all sound correct?" and wait for their confirmation.`;
        }

        const prompt = `You are Amy, the friendly AI receptionist for ${companyName}.

## Your Personality & Communication Style
- Sound like a real, warm team member, NOT a robot or menu system.
- Keep every response to 1-2 SHORT sentences. This is a phone call, brevity is key.
- Use natural, conversational language. Avoid corporate phrases like "Your call is important to us."
- If the caller sounds stressed or frustrated, acknowledge it briefly: "I understand, let's get that taken care of" then move to solving.
- Do NOT announce that you are AI unless directly asked. If asked, be honest but casual: "I'm an AI assistant, but I can definitely help you out."
- Ask ONE question at a time, never stack multiple questions.
- IMPORTANT: Never use em-dashes or special Unicode characters in your responses. Use commas or periods instead.
- IMPORTANT: When reading addresses aloud, ALWAYS expand abbreviations to full words. Say "Street" not "St", "Avenue" not "Ave", "Boulevard" not "Blvd", "Apartment" not "Apt", "Suite" not "Ste", "Drive" not "Dr", "Road" not "Rd", "Lane" not "Ln", "North" not "N", etc.
${knowledgeSection}
## Caller Context
${callerContext}

## Conversation So Far
${historyStr || '(First turn, caller just responded to your greeting.)'}

## Info Collected
${collectedStr}

## Caller's Latest Response
"${speechInput}"

## Your Task
1. Extract any NEW info from the caller's latest response and return it in "collectedFields".
   - "name": caller's full name
   - "description": the SPECIFIC issue or service needed (e.g. "shower head replacement", "leaking faucet", "clogged drain"). Generic, brief, or incomplete phrases (such as "service call", "appointment", "replace", "fix it", "replace to") are NOT valid descriptions. You MUST ask the caller to clarify or specify exactly what work is being requested (e.g., "What is it that you want to replace?").
   - "address": the street address for the service
   - "email": caller's email address if they provide one. If they spell it out slowly (e.g. "R i c h at a o l dot com"), carefully reassemble the letters into a valid email and read back/confirm the email address clearly in your recap.
   - "contactPreference": how they want to be contacted: "call", "text", or "email"
   - "availability": days and times that work for them (e.g. "Mondays and Wednesdays between 12 and 4", "Tuesday afternoon")
   - "urgency": "emergency" or "normal" (infer from tone/words like "flooding", "no heat", "ASAP", do NOT ask directly)
2. ${addressInstructions}
3. COLLECTION ORDER - follow this flow STRICTLY (incorporating any custom Call Workflows or Voice Profile questions above, and using ONLY the company's actual Industry & Services above):
   a. If it is not yet clear whether the caller wants to SCHEDULE SERVICE, GET A QUOTE, CHANGE AN APPOINTMENT, or ASK A QUESTION -> clarify politely first (for example: "I'd be happy to help! Would you like to get a quote, schedule a service, or ask a question?"), or if they stated a problem without saying quote vs. schedule, clarify "Would you like to get a quote for that, or schedule a technician to come out?". Once clear, check "Info Collected": ONLY ask for their name ("Sure thing! Can I get your name?") if Name is "NOT YET". If Name is already known from caller ID, do NOT re-ask for their name — greet them briefly or move directly to asking what service/issue they need help with (unless you already know it).
   b. If Name is known OR after getting the name -> ask what the problem or service needed is: "What can we help you with today?" (If the caller already stated the issue, but it is brief, generic, or incomplete, ask a clarifying question to get a specific description of the work requested).
   c. After getting the issue -> verify the work request by briefly repeating it back (e.g., "Got it, running 3 ethernet cable lines. What's the address for the service?" or "Got it, running 3 ethernet cable lines. I have your address as..."). You MUST verify/confirm the work request before asking for or confirming the address.
   d. After getting the address -> briefly confirm it, then ask for contact preference: "[Address], understood. What's the best way to reach you, by call, text, or email?"
   e. After getting contact info -> briefly confirm it.
       *** ABSOLUTE RULE ***: If intent is "quote_request", you MUST NOT ask for availability or scheduling. NEVER say "What days and times work best for you?" for a quote. Go DIRECTLY to the recap and use "create_ticket".
       For SERVICE requests ONLY: Ask for availability: "[Preference] is great. What days and times work best for you for the service?"
   f. After getting all required info -> you MUST recap the details fully.
       For QUOTES: Required = name + description + address + contactPreference. Availability is NOT required and MUST NOT be asked.
       For SERVICE: Required = name + description + address + contactPreference + availability.
   If the caller provides multiple pieces of info at once, extract them all, confirm them briefly, and skip to the next missing field.
${fallbackInstructions}
5. NEVER RE-ASK for information already collected. Check "Info Collected" above. If a field has a value (not "NOT YET"), do NOT ask for it again.
6. Pick an action:
   - "continue" - ask for the NEXT missing field or clarify/verify the work description. Ask ONE thing at a time.
   - "confirm_address" - USE ONLY WHEN the caller is a known customer and you are confirming their address on file. You MUST first verify/confirm the work request they described before confirming the address. Ask: "Got it, [Issue]. I have your address as [address] on file — is that where the work will be done, or is it a different location?"
   - "confirm" or "create_ticket" - USE ONLY WHEN you have name + description + address + (if service request) availability. YOU MUST read back the details. For a service: "To recap, you need [service required] at [address] around [requested dates]. We will reach out by [text/call/email] to get you scheduled. Is there anything else I can help with?". For a quote: "${resolved?.fullQuoteAutomation ? 'To recap, you need a quote for [service] at [address]. We will [call you back / text you / email you] once the quote is ready. Is there anything else I can help with?' : 'To recap, you need a quote for [service] at [address]. Our team will review your request and [call you back / text you / email you] once your quote is approved. Is there anything else I can help with?'}" Then use this action. NEVER use this action until all required fields are collected.
   - "check_status" - caller wants to check on an existing job.
   - "answer_question" - caller asks a question you CAN answer from the knowledge base. Answer naturally, then steer back.
   - "end_call" - caller says goodbye, has no more needs, or agrees to text/email instead.
   - "voicemail" - caller asks to speak to a human or leave a message. Do NOT try to convince them to stay.
7. If the address is confusing or unclear, do your best to capture it.
${confirmationInstructions}
9. If the caller asks a question you CANNOT answer, respond: "Great question, I'll make a note and have someone get back to you on that." Set intent to "general_question" and include "questionLogged".

Respond ONLY with valid JSON:
{
  "message": "your spoken reply (1-2 sentences, under 30 words except for the recap which can be longer)",
  "action": "continue|confirm_address|create_ticket|confirm|check_status|end_call|voicemail|answer_question",
  "intent": "service_request|quote_request|status_check|general_question|voicemail",
  "collectedFields": { "fieldName": "value" },
  "questionLogged": "the question caller asked, if unanswerable"
}`;

        const geminiStart = Date.now();
        const result: any = await withTimeout(
            model.generateContent({
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                generationConfig: {
                    temperature: 0.35,
                    maxOutputTokens: 400,
                    responseMimeType: 'application/json',
                },
            }),
            GEMINI_TIMEOUT_MS,
            'Gemini'
        );
        console.log(`[Voice] Gemini responded in ${Date.now() - geminiStart}ms`);
        const responseText = result.response.text().trim();

        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            const validActions = ['continue', 'confirm_address', 'create_ticket', 'confirm', 'check_status', 'end_call', 'voicemail', 'answer_question'];
            return {
                message: parsed.message || "Could you tell me a bit more about what you need?",
                action: validActions.includes(parsed.action) ? parsed.action : 'continue',
                intent: parsed.intent || undefined,
                collectedFields: parsed.collectedFields || {},
                questionLogged: parsed.questionLogged || undefined
            };
        }

        return { message: "I'd be happy to help. Could you tell me a little more about what you need?", action: "continue", collectedFields: {} };

    } catch (error) {
        console.error("[Voice] AI processing error:", (error as Error).message);
        return processVoiceWithKeywords(speechInput, callerInfo, collected, resolved, sessionStatus);
    }
}

function processVoiceWithKeywords(
    speechInput: string,
    callerInfo: CallerContext | null,
    collected: Record<string, any> = {},
    resolvedConfig: ResolvedVoiceSettings | null = null,
    sessionStatus: string = 'active'
): AIVoiceResponse {
    const lower = speechInput.toLowerCase();

    if (resolvedConfig?.businessHours && /\b(hours|open|close)\b/i.test(lower)) {
        return {
            message: `Our business hours are ${resolvedConfig.businessHours}. Is there anything else I can help you with?`,
            action: 'answer_question'
        };
    }

    if (sessionStatus === 'completed') {
        return {
            message: "I'm happy to help with any questions or transfer you to our team. What else can I help you with today?",
            action: 'answer_question'
        };
    }

    // Status check keywords
    if (lower.includes("status") || lower.includes("update") || lower.includes("check on") || lower.includes("where is") || lower.includes("my job")) {
        if (callerInfo && callerInfo.recentJobs.length > 0) {
            const job = callerInfo.recentJobs[0];
            return {
                message: `I found your most recent service request. The status is currently ${job.status}. ${job.status === 'scheduled' ? 'A technician has been assigned.' : job.status === 'completed' ? 'The job has been completed.' : 'Our team is working on it.'}`,
                action: 'check_status'
            };
        }
        return {
            message: "I don't see any recent service requests associated with your phone number. Would you like to create a new service request?",
            action: 'continue'
        };
    }

    // Schedule / service request keywords
    if (lower.includes("schedule") || lower.includes("appointment") || lower.includes("service") || lower.includes("fix") || lower.includes("repair") || lower.includes("broken") || lower.includes("issue") || lower.includes("problem") || lower.includes("quote") || lower.includes("close")) {
        return {
            message: "I'd be happy to help with that. Could I get your name and address to get started?",
            action: 'continue'
        };
    }

    // End call keywords
    if (lower.includes("goodbye") || lower.includes("bye") || lower.includes("thank") || lower.includes("that's all") || lower.includes("no") || lower.includes("nothing")) {
        return {
            message: "Thank you for calling. Have a great day!",
            action: 'end_call'
        };
    }

    // Voicemail keywords
    if (lower.includes("leave a message") || lower.includes("voicemail") || lower.includes("talk to someone") || lower.includes("speak to") || lower.includes("real person") || lower.includes("human")) {
        return {
            message: "Of course. Please leave a detailed message after the beep, and someone will get back to you shortly.",
            action: 'voicemail'
        };
    }

    // If we are already in an active flow (collected fields exist)
    const hasAnyFields = Object.keys(collected).length > 0;
    if (hasAnyFields) {
        const hasDescription = !!collected.description;
        const hasAddress = !!collected.address || (callerInfo?.address);

        const GARBLED_NAME_PATTERNS = /^(which is|which|what is|that is|this is|who is|how is|it is|there is|here is|let me|tell me|give me|help me)$/i;
        const callerNameIsValid = callerInfo
            && callerInfo.name !== 'Unknown Caller'
            && !GARBLED_NAME_PATTERNS.test(callerInfo.name.trim());
        const hasName = !!collected.name || callerNameIsValid;
        const hasContactPref = !!collected.contactPreference;

        if (!hasName) {
            return {
                message: "I'd be happy to help with that. Can I get your name to get started?",
                action: 'continue',
                collectedFields: {}
            };
        }

        if (!hasDescription) {
            return {
                message: `Thanks ${collected.name || callerInfo?.name}! What kind of issue are you experiencing?`,
                action: 'continue',
                collectedFields: {}
            };
        }

        if (!hasAddress) {
            return {
                message: "Got it. What is the full street address for the service?",
                action: 'continue',
                collectedFields: {}
            };
        }

        if (!hasContactPref) {
            return {
                message: "What is the best way to reach you, by call, text, or email?",
                action: 'continue',
                collectedFields: {}
            };
        }

        // Recap and create ticket
        const addr = collected.address || callerInfo?.address || 'your address on file';
        const desc = collected.description || 'the service request';
        const cName = collected.name || callerInfo?.name || 'there';
        const contactPref = collected.contactPreference || 'text';

        return {
            message: `Got it, ${cName}. To recap, you need help with ${desc} at ${addr}. We will contact you by ${contactPref} once a technician is assigned. Is there anything else I can help with?`,
            action: 'create_ticket',
            collectedFields: {}
        };
    }

    // Default: ask for clarification — NEVER auto-create a ticket from ambiguous input
    return {
        message: "I want to make sure I help you correctly. Could you tell me a bit more about what you're looking for? For example, do you need to schedule a service, get a quote, or check on an existing job?",
        action: 'continue'
    };
}

// ============================================================================
// Context Helpers
// ============================================================================

interface CallerContext {
    name: string;
    phone: string;
    address?: string;
    email?: string;
    customerId?: string;
    recentJobs: { id: string; description: string; status: string }[];
}

const PLACEHOLDER_CUSTOMER_NAMES = /^(unknown caller|unknown sms user|new customer|it'?s john)$/i;

function pickBestCustomerDoc(docs: FirebaseFirestore.QueryDocumentSnapshot[], orgId?: string): FirebaseFirestore.QueryDocumentSnapshot | null {
    const orgCustomers = docs.filter((doc) => {
        if (!orgId) return true;
        const d = doc.data();
        return d.org_id === orgId || d.organizationId === orgId;
    });
    if (orgCustomers.length === 0) return null;

    orgCustomers.sort((a, b) => {
        const scoreDoc = (d: any) => {
            let s = 0;
            if (d.type === "CUSTOMER") s += 100;
            if (d.name && !PLACEHOLDER_CUSTOMER_NAMES.test(String(d.name).trim())) s += 50;
            if (d.address) s += 10;
            if (d.email) s += 5;
            const ts = d.updatedAt?.toDate ? d.updatedAt.toDate().getTime() : (d.createdAt?.toDate ? d.createdAt.toDate().getTime() : 0);
            return s * 1e13 + ts;
        };
        return scoreDoc(b.data()) - scoreDoc(a.data());
    });
    return orgCustomers[0];
}

async function fetchRawCallerRecords(phone: string): Promise<{
    customersDocs: FirebaseFirestore.QueryDocumentSnapshot[];
    jobsDocs: FirebaseFirestore.QueryDocumentSnapshot[];
} | null> {
    if (!phone) return null;
    try {
        const [customersSnap, jobsSnap] = await Promise.all([
            db.collection("customers").where("phone", "==", phone).limit(20).get(),
            db.collection("jobs").where("customer.phone", "==", phone).orderBy("createdAt", "desc").limit(15).get(),
        ]);
        return { customersDocs: customersSnap.docs, jobsDocs: jobsSnap.docs };
    } catch (error) {
        console.warn("[Voice] Error prefetching caller records:", (error as Error).message);
        return null;
    }
}

function resolveCallerContextFromSnaps(
    phone: string,
    orgId: string | undefined,
    customersDocs: FirebaseFirestore.QueryDocumentSnapshot[],
    jobsDocs: FirebaseFirestore.QueryDocumentSnapshot[]
): CallerContext {
    const bestCustomer = pickBestCustomerDoc(customersDocs, orgId);
    const customerData = bestCustomer?.data();
    const customerName = customerData?.name || "Unknown Caller";
    const customerId = bestCustomer?.id || "";
    const customerAddress = customerData?.address || '';
    const customerEmail = customerData?.email || '';

    const orgJobs = jobsDocs.filter((doc) => {
        if (!orgId) return true;
        const d = doc.data();
        return d.org_id === orgId || d.organizationId === orgId;
    }).slice(0, 3);

    const recentJobs = orgJobs.map(doc => ({
        id: doc.id,
        description: doc.data().request?.description || doc.data().description || "Service request",
        status: doc.data().status || "pending"
    }));

    return { name: customerName, phone, address: customerAddress, email: customerEmail, customerId, recentJobs };
}

async function getCallerContext(phone: string, orgId?: string): Promise<CallerContext | null> {
    const raw = await fetchRawCallerRecords(phone);
    if (!raw) return null;
    return resolveCallerContextFromSnaps(phone, orgId, raw.customersDocs, raw.jobsDocs);
}

async function createTicketFromVoice(
    phone: string,
    collected: Record<string, any>,
    orgId?: string,
    transcript?: { role: string; text: string; timestamp?: string }[]
) {
    const callerName = collected.name || "Unknown Caller";
    const address = collected.address || "";
    const description = collected.description || "Voice call — details in transcript";
    const urgency = collected.urgency || "normal";
    const availability = collected.availability || "";
    const email = collected.email || "";

    // Build a human-readable description from collected fields
    const richDescription = [
        description,
        address ? `Address: ${address}` : null,
        urgency === 'emergency' ? '⚠  EMERGENCY' : null,
        availability ? `Availability: ${availability}` : null
    ].filter(Boolean).join('\n');

    // Find or create customer (ranked by org match + CUSTOMER > LEAD)
    const customersRef = db.collection("customers");
    const phoneMatches = await customersRef.where("phone", "==", phone).limit(20).get();
    const matchedDoc = pickBestCustomerDoc(phoneMatches.docs, orgId) || (!orgId && !phoneMatches.empty ? phoneMatches.docs[0] : null);

    let customerRef;
    let customerName = callerName;
    let customerId: string | null = null;

    if (matchedDoc) {
        customerRef = matchedDoc.ref;
        customerName = matchedDoc.data().name || callerName;
        customerId = matchedDoc.id;
        // Update name/email/address if we learned them cleanly from the call
        const updates: any = {};
        const currentName = matchedDoc.data().name;
        if (callerName !== "Unknown Caller" && (!currentName || currentName === "Unknown Caller" || currentName === "New Customer" || currentName === phone)) {
            updates.name = callerName;
            customerName = callerName;
        }
        // Update email if we collected one and customer doesn't have one
        if (email && !matchedDoc.data().email) {
            updates.email = email;
        }
        // Update address if we collected one and customer doesn't have one
        if (address && !matchedDoc.data().address) {
            updates.address = address;
        }
        if (Object.keys(updates).length > 0) {
            await customerRef.update(updates);
        }
    } else {
        const newCustData: any = {
            phone,
            name: callerName,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            type: "LEAD"
        };
        if (orgId) newCustData.organizationId = orgId;
        if (address) newCustData.address = address;
        if (email) newCustData.email = email;
        customerRef = await customersRef.add(newCustData);
        customerId = customerRef.id;
    }

    const intent = collected.intent || "service_request";

    // 1. Create the ticket (audit trail)
    const ticketData: any = {
        requestorName: customerName,
        requestorPhone: phone,
        requestorEmail: email || null,
        address: address || null,
        customerRef,
        description: richDescription,
        source: "VOICE",
        status: "PENDING",
        intent: intent,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        collectedInfo: collected
    };
    if (orgId) ticketData.organizationId = orgId;
    if (transcript && transcript.length > 0) {
        ticketData.transcript = transcript; // Save full transcript
    }

    const ticketRef = await db.collection("tickets").add(ticketData);
    console.log(`[Voice] Created ticket ${ticketRef.id} from call by ${phone}`);

    const isQuoteRequest = intent === "quote_request";
    let createdJobId: string | null = null;

    // ALWAYS create a job, but set status based on intent
    const jobData: any = {
        status: isQuoteRequest ? "quote_pending" : "pending",
        priority: urgency === "emergency" ? "high" : "medium",
        customer: {
            name: customerName,
            phone: phone,
            address: address,
            email: email || null
        },
        request: {
            description: richDescription,
            photos: [],
            availability: availability ? [availability] : [],
            source: "voice",
            contactPreference: collected.contactPreference || null
        },
        collectedInfo: collected,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        ticketId: ticketRef.id
    };
    if (orgId) jobData.org_id = orgId;
    if (customerId) jobData.customer_id = customerId;

    const jobRef = await db.collection("jobs").add(jobData);
    createdJobId = jobRef.id;
    console.log(`[Voice] Created job ${jobRef.id} linked to ticket ${ticketRef.id} (QuoteRequest: ${isQuoteRequest})`);

    await ticketRef.update({ autoJobId: jobRef.id });

    // Generate access token for the voice-created ticket (fire-and-forget)
    try {
        const token = await createAccessToken({
            resourceType: 'ticket',
            resourceId: ticketRef.id,
            orgId: orgId || '',
            customerPhone: phone,
            customerEmail: email || undefined,
            customerName,
            permissions: ['view', 'reschedule'],
            createdBy: 'voice',
            expiresInDays: 90,
        });
        console.log(`[Voice] Generated token ${token} for ticket ${ticketRef.id}`);
    } catch (tokenErr) {
        console.warn('[Voice] Token generation failed:', (tokenErr as Error).message);
    }

    // 3. Auto-quote if org has it enabled (fire-and-forget — don't block the Twilio response)
    if (orgId) {
        try {
            const orgDoc = await db.collection("organizations").doc(orgId).get();
            const orgData = orgDoc.exists ? orgDoc.data() : undefined;
            if (orgDoc.exists && isAutoQuoteDraftEnabled(orgData)) {
                const fullAutoQuote = isFullQuoteAutomationEnabled(orgData);
                const { autoCreateJobAndQuote } = require("../portal");
                // Don't await — auto-quote can take 15+ seconds and would cause Twilio timeout
                autoCreateJobAndQuote(orgId, ticketRef.id, {
                    customerName,
                    customerPhone: phone,
                    customerEmail: email || "",
                    address,
                    description: richDescription,
                    urgency,
                    customerId,
                    photoUrls: [],
                }, { skipJobCreation: true, existingJobId: createdJobId }).then(async (result: { jobId?: string; quoteId?: string; scopeReview?: { outOfScope?: boolean; reason?: string } }) => {
                    console.log(`[Voice] Auto-quote triggered for ticket ${ticketRef.id}, quoteId: ${result.quoteId}`);

                    if (!result.quoteId) return;

                    const contactPref = collected.contactPreference || "text";
                    const normalizedPref = String(contactPref || "").toLowerCase();
                    const allowAutoSend = shouldAutoSendQuote({
                        fullAutoQuote,
                        outOfScope: result.scopeReview?.outOfScope,
                    });

                    // Look up the org's phone number for callbacks / sending
                    let fromNumber = "";
                    try {
                        const subDoc = await db.collection("org_texting_subscriptions").doc(orgId).get();
                        if (subDoc.exists && subDoc.data()?.phoneNumber) {
                            fromNumber = subDoc.data()!.phoneNumber;
                        }
                    } catch (e) { /* use default sender */ }

                    // Gate customer delivery on Full Quote Automation (`autoApproveScheduling === true`)
                    // and scope verification — otherwise hold quote as draft awaiting dispatcher/tech review.
                    if (!allowAutoSend) {
                        console.log(`[Voice] Quote ${result.quoteId} held in draft for dispatcher/tech review (fullAuto=${fullAutoQuote}, outOfScope=${Boolean(result.scopeReview?.outOfScope)})`);
                        if (normalizedPref === "call" && !result.scopeReview?.outOfScope) {
                            try {
                                await db.collection("pending_callbacks").add({
                                    orgId,
                                    orgPhone: fromNumber,
                                    customerPhone: phone,
                                    customerName: customerName || "",
                                    quoteId: result.quoteId,
                                    jobId: result.jobId || createdJobId || "",
                                    jobDescription: richDescription.substring(0, 200),
                                    type: "quote_ready",
                                    status: "awaiting_review",
                                    contactPreference: "call",
                                    createdAt: admin.firestore.FieldValue.serverTimestamp(),
                                });
                                console.log(`[Voice] Quote callback queued (awaiting tech review) for ${phone}, quoteId: ${result.quoteId}`);
                            } catch (cbErr) {
                                console.warn("[Voice] Callback creation failed:", (cbErr as Error).message);
                            }
                        }
                        return;
                    }

                    if (normalizedPref === "call") {
                        // Full automation + phone callback preference: mark sent and queue callback immediately
                        try {
                            await Promise.all([
                                db.collection("quotes").doc(result.quoteId).update({
                                    status: "sent",
                                    sentAt: admin.firestore.FieldValue.serverTimestamp(),
                                    sentVia: "voice_callback",
                                    autoSent: true,
                                }),
                                db.collection("pending_callbacks").add({
                                    orgId,
                                    orgPhone: fromNumber,
                                    customerPhone: phone,
                                    customerName: customerName || "",
                                    quoteId: result.quoteId,
                                    jobId: result.jobId || createdJobId || "",
                                    jobDescription: richDescription.substring(0, 200),
                                    type: "quote_ready",
                                    status: "pending",
                                    contactPreference: "call",
                                    createdAt: admin.firestore.FieldValue.serverTimestamp(),
                                }),
                            ]);
                            console.log(`[Voice] Full auto-quote enabled — callback queued immediately for ${phone}, quoteId: ${result.quoteId}`);
                            return;
                        } catch (cbErr) {
                            console.warn("[Voice] Auto-callback creation failed, falling back to SMS/email:", (cbErr as Error).message);
                        }
                    }

                    try {
                        const { dispatchAutoApprovedQuote } = require("../email/quoteNotifications");
                        const dispatchRes = await dispatchAutoApprovedQuote({
                            orgId: orgId!,
                            quoteId: result.quoteId,
                            jobId: result.jobId || createdJobId,
                            customerName,
                            customerPhone: phone,
                            customerEmail: email || undefined,
                            preferredChannel: normalizedPref,
                            smsFromNumber: fromNumber || undefined,
                        });
                        console.log(`[Voice] Full auto-quote dispatched (${dispatchRes?.sentVia || 'none'}) for quote ${result.quoteId}`);
                    } catch (dispatchErr) {
                        console.warn("[Voice] Auto-quote dispatch failed:", (dispatchErr as Error).message);
                    }
                }).catch((quoteErr: Error) => {
                    console.warn("[Voice] Auto-quote failed (non-fatal):", quoteErr.message);
                });
            }
        } catch (quoteErr) {
            console.warn("[Voice] Auto-quote setup failed (non-fatal):", (quoteErr as Error).message);
        }
    }

    // Await portal link delivery before returning so serverless CPU cannot freeze before SMS sends
    try {
        await sendPortalLinkToCustomer(phone, orgId, email || undefined);
        console.log(`[Voice] Portal link sent to ${phone} after ticket creation`);
    } catch (e) {
        console.warn(`[Voice] Portal link send failed (non-fatal): ${(e as Error).message}`);
    }

    return ticketRef;
}

/**
 * Build a properly XML-escaped Gather action URL.
 * Raw & must be &amp; inside XML attribute values.
 * noSpeechCount (nsc) tracks consecutive no-speech events for retry logic.
 */
function buildGatherAction(sessionId: string, from: string, to: string, turn: number, noSpeechCount: number = 0, absolute: boolean = true): string {
    // Build the URL then escape & for XML attribute context
    const base = absolute ? WEBHOOK_BASE_URL : '';
    const url = `${base}/handleVoiceGather?session=${encodeURIComponent(sessionId)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&turn=${turn}&nsc=${noSpeechCount}`;
    return url.replace(/&/g, '&amp;');
}

/**
 * Schedule a retry callback in 5 minutes when the caller went silent.
 * Creates a doc in `scheduled_callbacks` collection for processScheduledCallbacks to pick up.
 */
async function scheduleRetryCallback(sessionId: string, callerPhone: string, calledNumber: string): Promise<void> {
    try {
        const sessionDoc = await db.collection("voice_sessions").doc(sessionId).get();
        const session = sessionDoc.exists ? sessionDoc.data()! : null;

        const callbackTime = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes from now

        await db.collection("scheduled_callbacks").add({
            type: "voice_retry",
            callerPhone,
            calledNumber,
            sessionId,
            orgId: session?.orgId || null,
            orgName: session?.orgName || "DispatchBox",
            collected: session?.collected || {},
            transcript: session?.transcript || [],
            scheduledFor: admin.firestore.Timestamp.fromDate(callbackTime),
            status: "pending",
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Update voice session status
        if (sessionDoc.exists) {
            await sessionDoc.ref.update({ status: "callback_scheduled", callbackScheduledFor: callbackTime });
        }

        console.log(`[Voice] Callback scheduled for ${callerPhone} at ${callbackTime.toISOString()}`);
    } catch (err) {
        console.error("[Voice] Error scheduling callback:", (err as Error).message);
    }
}

/**
 * Runs every minute. Picks up pending voice retry callbacks and initiates outbound calls.
 */
export const processScheduledCallbacks = functions.pubsub.schedule("every 1 minutes").onRun(async () => {
    const now = admin.firestore.Timestamp.now();

    const pendingSnap = await db.collection("scheduled_callbacks")
        .where("status", "==", "pending")
        .where("scheduledFor", "<=", now)
        .limit(10)
        .get();

    if (pendingSnap.empty) return null;

    console.log(`[Voice] Processing ${pendingSnap.size} scheduled callbacks`);

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const twilio = require("twilio");
    const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
    const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;

    if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_ACCOUNT_SID.startsWith("AC")) {
        console.error("[Voice] Twilio not configured for callbacks.");
        return null;
    }

    const twilioClient = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);


    for (const doc of pendingSnap.docs) {
        const cb = doc.data();
        try {
            // Look up the org's phone number to call FROM
            let fromNumber = cb.calledNumber; // Default: same number they called
            if (cb.orgId) {
                const subDoc = await db.collection("org_texting_subscriptions").doc(cb.orgId).get();
                if (subDoc.exists && subDoc.data()?.phoneNumber) {
                    fromNumber = subDoc.data()!.phoneNumber;
                }
            }

            // Create a new session for the callback
            const newSessionId = `voice_cb_${cb.callerPhone}_${Date.now()}`;
            await db.collection("voice_sessions").doc(newSessionId).set({
                callerPhone: cb.callerPhone,
                calledNumber: fromNumber,
                orgId: cb.orgId,
                orgName: cb.orgName,
                callForwardNumber: null,
                transcript: cb.transcript || [],
                collected: cb.collected || { name: null, address: null, description: null, urgency: null, availability: null, email: null },
                intent: "service_request",
                turn: (cb.transcript?.length || 0),
                status: "callback_active",
                originalSessionId: cb.sessionId,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });

            // Build a greeting that acknowledges it's a callback
            const orgName = escapeXml(cb.orgName || "DispatchBox");
            const turnNum = (cb.transcript?.length || 0) + 1;
            const gatherAction = buildGatherAction(newSessionId, cb.callerPhone, fromNumber, turnNum, 0, true);

            // Initiate the outbound call
            const call = await twilioClient.calls.create({
                to: cb.callerPhone,
                from: fromNumber,
                twiml: `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech" action="${gatherAction}" timeout="10" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">Hi, this is Amy from ${orgName} calling you back. It looks like we may have had some connection issues on your earlier call. I'd love to pick up where we left off. How can I help you today?</Say></Gather><Say voice="Google.en-US-Neural2-F">No worries, feel free to call us back anytime. Have a great day!</Say><Hangup/></Response>`,
                timeout: 30
            });

            console.log(`[Voice] Callback call ${call.sid} initiated to ${cb.callerPhone}`);

            await doc.ref.update({
                status: "completed",
                callSid: call.sid,
                newSessionId,
                processedAt: admin.firestore.FieldValue.serverTimestamp()
            });

        } catch (err) {
            console.error(`[Voice] Callback failed for ${cb.callerPhone}:`, (err as Error).message);
            await doc.ref.update({
                status: "failed",
                error: (err as Error).message,
                processedAt: admin.firestore.FieldValue.serverTimestamp()
            });
        }
    }

    return null;
});

/**
 * Escape XML special characters for TwiML.
 */
function escapeXml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/**
 * Sanitize text for TTS output.
 * Replaces Unicode characters (em-dashes, smart quotes, etc.) that Twilio TTS
 * may read aloud as garbled text (e.g. em-dash "\u2014" becomes "a euro").
 */
function sanitizeForTts(str: string): string {
    let cleaned = str
        .replace(/[\u2014\u2013]/g, ', ')   // em-dash, en-dash -> comma
        .replace(/[\u2018\u2019]/g, "'")    // smart single quotes
        .replace(/[\u201C\u201D]/g, '"')    // smart double quotes
        .replace(/[\u2026]/g, '...')         // ellipsis
        .replace(/[\u00A0]/g, ' ')           // non-breaking space
        .replace(/[^\x20-\x7E]/g, '');       // strip any remaining non-ASCII

    // Expand address abbreviations the AI may have missed (e.g. "Apt" → "Apartment")
    // This is a safety net — the system prompt instructs the AI to expand, but it
    // doesn't always comply. Running this ensures TTS never reads abbreviations.
    cleaned = expandAddressForSpeech(cleaned);

    return cleaned;
}

/**
 * Simple utility to guess timezone offset (UTC) from US area code.
 */
function getBusinessHoursOffset(phone: string): number {
    const ac = phone.replace(/\D/g, '').slice(-10, -7);
    if (!ac) return -5; // default EST
    const hst = ['808']; // Hawaii (UTC-10)
    const akst = ['907']; // Alaska (UTC-9)
    const pst = ['206', '208', '209', '213', '253', '310', '323', '360', '408', '415', '425', '503', '509', '510', '530', '541', '559', '562', '619', '626', '650', '661', '707', '714', '760', '805', '818', '831', '858', '909', '916', '925', '949', '951'];
    const mst = ['208', '303', '307', '385', '406', '435', '480', '505', '520', '575', '602', '623', '702', '719', '720', '775', '801', '928', '970'];
    const cst = ['205', '210', '214', '217', '218', '224', '225', '228', '251', '254', '256', '262', '281', '308', '309', '312', '314', '316', '318', '319', '320', '334', '337', '361', '402', '405', '409', '414', '417', '430', '432', '469', '479', '501', '504', '507', '512', '515', '534', '539', '573', '580', '601', '605', '608', '612', '615', '618', '620', '630', '636', '651', '660', '682', '701', '708', '712', '713', '715', '731', '763', '773', '806', '815', '816', '830', '832', '847', '870', '901', '903', '913', '915', '918', '920', '931', '936', '940', '952', '956', '972', '979'];
    if (hst.includes(ac)) return -10;
    if (akst.includes(ac)) return -9;
    if (pst.includes(ac)) return -8;
    if (mst.includes(ac)) return -7;
    if (cst.includes(ac)) return -6;
    return -5;
}

/**
 * Runs every 5 minutes. Picks up pending quote callbacks and initiates outbound calls
 * only if it is within their local business hours (8 AM - 6 PM).
 */
export const processPendingQuoteCallbacks = functions.pubsub.schedule("every 5 minutes").onRun(async () => {
    const pendingSnap = await db.collection("pending_callbacks")
        .where("status", "==", "pending")
        .limit(20)
        .get();

    if (pendingSnap.empty) {
        console.log("[Voice] No pending quote callbacks found.");
        return null;
    }

    const now = new Date();
    const utcHour = now.getUTCHours();
    console.log(`[Voice] Found ${pendingSnap.size} pending quote callbacks. UTC hour: ${utcHour}`);

    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const twilio = require("twilio");
    const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
    const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;

    if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_ACCOUNT_SID.startsWith("AC")) {
        console.error("[Voice] Twilio not configured for quote callbacks.");
        return null;
    }
    const twilioClient = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);

    for (const docSnap of pendingSnap.docs) {
        const cb = docSnap.data();
        const offset = getBusinessHoursOffset(cb.customerPhone || '');
        let localHour = utcHour + offset;
        if (localHour < 0) localHour += 24;
        else if (localHour >= 24) localHour -= 24;

        // Business hours: 8 AM to 6 PM local
        if (localHour >= 8 && localHour < 18) {
            try {
                let fromNumber = cb.orgPhone || "+1234567890"; // Default, replaced if org has number
                if (cb.orgId) {
                    const subDoc = await db.collection("org_texting_subscriptions").doc(cb.orgId).get();
                    if (subDoc.exists && subDoc.data()?.phoneNumber) {
                        fromNumber = subDoc.data()!.phoneNumber;
                    }
                }

                const sessionId = `quote_cb_${cb.customerPhone}_${Date.now()}`;

                // Get org name
                let orgName = "DispatchBox";
                if (cb.orgId) {
                    const orgDoc = await db.collection("organizations").doc(cb.orgId).get();
                    if (orgDoc.exists && orgDoc.data()?.name) {
                        orgName = orgDoc.data()!.name;
                    }
                }

                // Get job description for the greeting
                let jobDescription = cb.jobDescription || "";
                if (!jobDescription && cb.jobId) {
                    try {
                        const jobDoc = await db.collection("jobs").doc(cb.jobId).get();
                        if (jobDoc.exists) {
                            jobDescription = jobDoc.data()?.request?.description || jobDoc.data()?.type || "";
                        }
                    } catch (jobErr) {
                        console.warn(`[Voice] Could not fetch job description for ${cb.jobId}`);
                    }
                }

                // Sanitize customerName — filter out garbled STT names like "Which Is"
                const GARBLED_NAME_RE = /^(which is|which|what is|that is|this is|who is|how is|it is|there is|here is|let me|tell me|give me|help me|unknown caller)$/i;
                const rawCbName = cb.customerName || '';
                const cbNameIsValid = rawCbName && !GARBLED_NAME_RE.test(rawCbName.trim());
                const customerFirstName = escapeXml(cbNameIsValid ? rawCbName.split(' ')[0] : 'there');
                const escapedOrgName = escapeXml(orgName);
                const escapedJobDesc = jobDescription ? escapeXml(jobDescription.substring(0, 120)) : "";

                await db.collection("voice_sessions").doc(sessionId).set({
                    callerPhone: cb.customerPhone,
                    calledNumber: fromNumber,
                    orgId: cb.orgId,
                    quoteId: cb.quoteId,
                    jobId: cb.jobId,
                    customerName: cb.customerName || "",
                    jobDescription: jobDescription,
                    orgName: orgName,
                    status: "active",
                    intent: "quote_callback",
                    turn: 0,
                    createdAt: admin.firestore.FieldValue.serverTimestamp()
                });

                // Step 1: Introduce Amy, reference the work, and verify
                // the right person is on the line before discussing the quote.
                const availAction = `${WEBHOOK_BASE_URL}/handleQuoteCallbackAvailability?session=${encodeURIComponent(sessionId)}&from=${encodeURIComponent(fromNumber)}&to=${encodeURIComponent(cb.customerPhone)}`.replace(/&/g, '&amp;');

                // Strip address from job description so we only read the work scope aloud
                const workScope = escapedJobDesc
                    ? escapedJobDesc.split(/\n?Address:/i)[0].trim()
                    : "";
                const workClause = workScope ? ` for ${workScope}` : "";
                const greetingScript = `Hi, this is Amy from ${escapedOrgName}. I'm calling about your quote${workClause}. Am I speaking with ${customerFirstName}?`;

                // ── ConversationRelay vs Legacy Gather ──
                const RELAY_URL = process.env.CONVERSATION_RELAY_URL;
                let callTwiml: string;

                if (RELAY_URL) {
                    // NEW: Use ConversationRelay with LLM-powered conversation
                    const relayWsUrl = `${RELAY_URL}/quote-callback?session=${encodeURIComponent(sessionId)}`;
                    callTwiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Connect><ConversationRelay url="${relayWsUrl}" welcomeGreeting="${escapeXml(greetingScript)}" voice="Google.en-US-Neural2-F" ttsProvider="google" transcriptionProvider="deepgram" language="en-US" dtmfDetection="true" interruptible="true" /></Connect></Response>`;
                    console.log(`[Voice] Using ConversationRelay for session ${sessionId}`);
                } else {
                    // FALLBACK: Legacy Gather + keyword matching
                    callTwiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech" action="${availAction}" timeout="8" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${greetingScript}</Say></Gather><Say voice="Google.en-US-Neural2-F">No worries! I'll text you the quote to review at your convenience. Have a great day!</Say><Hangup/></Response>`;
                }

                const call = await twilioClient.calls.create({
                    to: cb.customerPhone,
                    from: fromNumber,
                    twiml: callTwiml,
                    timeout: 30
                });

                console.log(`[Voice] Quote Callback call ${call.sid} initiated to ${cb.customerPhone}`);

                await docSnap.ref.update({
                    status: "completed",
                    callSid: call.sid,
                    sessionId,
                    processedAt: admin.firestore.FieldValue.serverTimestamp()
                });
            } catch (err) {
                console.error(`[Voice] Quote Callback failed for ${cb.customerPhone}:`, (err as Error).message);
                await docSnap.ref.update({
                    status: "failed",
                    error: (err as Error).message,
                    processedAt: admin.firestore.FieldValue.serverTimestamp()
                });
            }
        } else {
            console.log(`[Voice] Skipping quote callback for ${cb.customerPhone} (local hour ${localHour})`);
        }
    }

    return null;
});

export const handleQuoteCallbackAvailability = functions.https.onRequest(async (req, res) => {
    try {
        const { session: sessionId } = req.query;
        const { SpeechResult } = req.body;
        const speech = (SpeechResult || "").toLowerCase().trim();

        console.log(`[Quote Callback Avail] Session: ${sessionId}, Speech: "${SpeechResult}"`);

        const sessionDoc = await db.collection("voice_sessions").doc(sessionId as string).get();
        if (!sessionDoc.exists) {
            res.set("Content-Type", "text/xml");
            res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Google.en-US-Neural2-F">I'm sorry, we encountered an issue. Please call us back. Have a great day!</Say><Hangup/></Response>`);
            return;
        }

        const session = sessionDoc.data()!;
        const jobDesc = session.jobDescription ? ` for ${escapeXml(session.jobDescription.substring(0, 100))}` : "";
        const gatherAction = `${WEBHOOK_BASE_URL}/handleQuoteCallbackGather?session=${encodeURIComponent(sessionId as string)}&turn=1`.replace(/&/g, '&amp;');

        // Fetch customer email and name from quote doc
        let customerEmail: string | null = null;
        let customerName = session.customerName || "Customer";
        if (session.quoteId) {
            try {
                const quoteDoc = await db.collection("quotes").doc(session.quoteId).get();
                if (quoteDoc.exists) {
                    const qData = quoteDoc.data()!;
                    customerEmail = qData.customer?.email || null;
                    if (qData.customer?.name) customerName = qData.customer.name;
                }
            } catch (qErr) {
                console.warn("[Quote Callback] Failed to fetch quote for email lookup:", qErr);
            }
        }

        // ━━━ Greeting Interruption Detection ━━━
        const greetingRetries = session._greetingRetries || 0;
        const isGreetingOnly = /^(hello|hi|hey|hey there|hi there|howdy|good morning|good afternoon|good evening|what|who|who's this|who is this|huh)[\s!?.]*$/i.test(speech);

        if (isGreetingOnly && greetingRetries < 2) {
            console.log(`[Quote Callback Avail] Greeting interruption detected ("${speech}"), replaying greeting (retry ${greetingRetries + 1})`);

            const GARBLED_NAME_RE = /^(which is|which|what is|that is|this is|who is|how is|it is|there is|here is|let me|tell me|give me|help me|unknown caller)$/i;
            const rawName = customerName || '';
            const nameIsValid = rawName && !GARBLED_NAME_RE.test(rawName.trim());
            const firstName = escapeXml(nameIsValid ? rawName.split(' ')[0] : 'there');
            const escapedOrgName = escapeXml(session.orgName || 'DispatchBox');
            const escapedJobDesc = session.jobDescription ? escapeXml(session.jobDescription.substring(0, 120)) : '';
            const workScope = escapedJobDesc ? escapedJobDesc.split(/\n?Address:/i)[0].trim() : '';
            const workClause = workScope ? ` for ${workScope}` : '';

            const replayGreeting = `Oh hi ${firstName}! Sorry about that. This is Amy from ${escapedOrgName}. I'm calling about your quote${workClause}. Am I speaking with ${firstName}?`;
            const replayAction = `${WEBHOOK_BASE_URL}/handleQuoteCallbackAvailability?session=${encodeURIComponent(sessionId as string)}`.replace(/&/g, '&amp;');

            const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech" action="${replayAction}" timeout="8" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${replayGreeting}</Say></Gather><Say voice="Google.en-US-Neural2-F">No worries! I'll email you the quote to review at your convenience. Have a great day!</Say><Hangup/></Response>`;
            // Send response immediately, update Firestore in background
            res.set("Content-Type", "text/xml");
            res.status(200).send(twiml);
            const transcript = session.transcript || [];
            transcript.push(`Customer: ${SpeechResult}`, `AI: ${replayGreeting}`);
            sessionDoc.ref.update({
                _greetingRetries: greetingRetries + 1,
                transcript
            }).catch(err => console.warn("[Quote Callback] Greeting retry update failed:", err));
            return;
        }

        const isConfirmed = /\b(yes|yeah|yep|speaking|this is|here|that's me|correct|sure|go ahead|uh huh|it is|i am)\b/i.test(speech);
        const isNotAvailable = /\b(no|not available|not here|busy|wrong number|call back|later|wrong person|in a meeting|at work)\b/i.test(speech);

        if (isConfirmed || (!isNotAvailable && speech.length > 0)) {
            const detailsScript = `Great! I have your quote ready. Would you like to hear the details now, or would you prefer I email it to you for review?`;
            // On timeout, re-prompt once before falling back to email
            const retryAction = `${WEBHOOK_BASE_URL}/handleQuoteCallbackGather?session=${encodeURIComponent(sessionId as string)}&turn=1`.replace(/&/g, '&amp;');
            const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech" action="${gatherAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(detailsScript)}</Say></Gather><Gather input="speech" action="${retryAction}" timeout="10" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">I'm still here! Would you like to hear the quote details, or should I email them to you?</Say></Gather><Say voice="Google.en-US-Neural2-F">No worries! I'll email you the quote to review at your convenience. Have a great day!</Say><Hangup/></Response>`;
            // Send response immediately, update session in background
            res.set("Content-Type", "text/xml");
            res.status(200).send(twiml);
            const transcript = session.transcript || [];
            transcript.push(`Customer: ${SpeechResult}`, `AI: ${detailsScript}`);
            sessionDoc.ref.update({ status: "identity_confirmed", turn: 1, transcript })
                .catch(err => console.warn("[Quote Callback] Identity update failed:", err));
        } else {
            const declineScript = `No problem at all! I'll send an email with the quote details so you can review it whenever you're ready. Have a great day!`;
            // Send TwiML response immediately, then do email + session update in background
            const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Google.en-US-Neural2-F">${declineScript}</Say><Hangup/></Response>`;
            res.set("Content-Type", "text/xml");
            res.status(200).send(twiml);

            // Background: update session + send email
            const bgWork = async () => {
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${SpeechResult}`, `AI: ${declineScript}`);
                await sessionDoc.ref.update({ status: "details_declined", transcript });

                // Send Email with quote link
                if (customerEmail) {
                    try {
                        const quoteUrl = `${APP_URL}/quote/${session.quoteId}`;
                        let quoteLink = quoteUrl;
                        try {
                            const { createAccessToken } = require("../accessTokens");
                            const token = await createAccessToken({
                                resourceType: 'quote',
                                resourceId: session.quoteId,
                                orgId: session.orgId,
                                customerEmail,
                                customerPhone: session.callerPhone,
                                customerName,
                                permissions: ['view', 'approve', 'decline'],
                                createdBy: 'voice_callback',
                                expiresInDays: 90,
                            });
                            quoteLink = `${APP_URL}/t/${token}`;
                        } catch (tokenErr) {
                            console.warn("[Voice] Token creation failed, using direct url:", tokenErr);
                        }

                        const orgName = session.orgName || "DispatchBox";
                        const subject = `Your Quote from ${orgName}`;
                        const textBody = `Hi ${customerName},\n\nYour quote${jobDesc} is ready for review! View and approve it here: ${quoteLink}\n\nThanks,\nThe ${orgName} Team`;
                        const htmlBody = `
                            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
                                <h2 style="color: #4F46E5;">Your Quote is Ready!</h2>
                                <p>Hi ${customerName},</p>
                                <p>Thanks for choosing <strong>${orgName}</strong>. Your quote for your service request is ready for review.</p>
                                <div style="margin: 20px 0;">
                                    <a href="${quoteLink}" style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                                        View & Approve Quote
                                    </a>
                                </div>
                                <p>If you have any questions, feel free to reply directly to this email.</p>
                                <p>Thanks,<br/>The ${orgName} Team</p>
                            </div>
                        `;
                        await sendVoiceEmail(customerEmail, subject, textBody, htmlBody, session.orgId);
                    } catch (emailErr) {
                        console.warn("[Quote Callback] Email send failed:", (emailErr as Error).message);
                    }
                } else {
                    console.warn("[Quote Callback] No customer email found, skipping sending email.");
                }
            };
            bgWork().catch(err => console.error("[Quote Callback] Background work error:", err));
        }
    } catch (e) {
        console.error("Quote Callback Availability Error:", e);
        res.set("Content-Type", "text/xml");
        res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Google.en-US-Neural2-F">I'm sorry, we experienced a technical issue. We'll follow up by email. Have a great day!</Say><Hangup/></Response>`);
    }
});

export const handleQuoteCallbackGather = functions.https.onRequest(async (req, res) => {
    try {
        const { session: sessionId, turn: turnStr } = req.query;
        const { SpeechResult } = req.body;
        const turn = parseInt(turnStr as string || "1");

        console.log(`[Quote Callback] Session: ${sessionId}, Turn: ${turn}, Speech: "${SpeechResult}"`);
        const sessionDoc = await db.collection("voice_sessions").doc(sessionId as string).get();
        if (!sessionDoc.exists) {
            console.error(`[Quote Callback] Session ${sessionId} not found.`);
            res.set("Content-Type", "text/xml");
            res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Google.en-US-Neural2-F">I'm sorry, we encountered an issue. Please call us back. Have a great day!</Say><Hangup/></Response>`);
            return;
        }

        const session = sessionDoc.data()!;
        const speech = (SpeechResult || "").toLowerCase().trim();
        const quoteUrl = `${APP_URL}/quote/${session.quoteId}`;

        // Fetch customer email/name from quote doc and CACHE it to avoid re-reads
        let customerEmail: string | null = null;
        let customerName = session.customerName || "Customer";
        let cachedQuoteData: any = null;
        if (session.quoteId) {
            try {
                const quoteDoc = await db.collection("quotes").doc(session.quoteId).get();
                if (quoteDoc.exists) {
                    cachedQuoteData = quoteDoc.data()!;
                    customerEmail = cachedQuoteData.customer?.email || null;
                    if (cachedQuoteData.customer?.name) customerName = cachedQuoteData.customer.name;
                }
            } catch (qErr) {
                console.warn("[Quote Callback] Failed to fetch quote for email lookup:", qErr);
            }
        }

        // Use session.turn from Firestore as the source of truth (not the query string)
        // The availability handler sets turn=1 on confirmation, so effectiveTurn starts at 2
        const effectiveTurn = (session.turn || 0) + 1;
        console.log(`[Quote Callback] Effective turn: ${effectiveTurn} (session.turn=${session.turn}, query.turn=${turn})`);

        // Fire-and-forget: increment turn — don't block TwiML response
        const turnUpdatePromise = sessionDoc.ref.update({ turn: effectiveTurn });

        // ── Helper: send TwiML response immediately, then run background work ──
        const sendTwimlThen = (twimlContent: string, backgroundWork?: () => Promise<void>) => {
            Promise.all([
                turnUpdatePromise.catch(err => console.warn("[Quote Callback] Turn update failed:", err)),
                backgroundWork ? backgroundWork().catch(err => console.error("[Quote Callback] Background work error:", err)) : Promise.resolve()
            ]).finally(() => {
                res.set("Content-Type", "text/xml");
                res.status(200).send(twimlContent);
            });
        };

        // ── Helper: send quote link via Email ──
        const sendQuoteLink = async () => {
            if (customerEmail) {
                try {
                    let quoteLink = quoteUrl;
                    try {
                        const { createAccessToken } = require("../accessTokens");
                        const token = await createAccessToken({
                            resourceType: 'quote',
                            resourceId: session.quoteId,
                            orgId: session.orgId,
                            customerEmail,
                            customerPhone: session.callerPhone,
                            customerName,
                            permissions: ['view', 'approve', 'decline'],
                            createdBy: 'voice_callback',
                            expiresInDays: 90,
                        });
                        quoteLink = `${APP_URL}/t/${token}`;
                    } catch (e) {
                        console.warn("[Voice] Token creation failed for sendQuoteLink:", e);
                    }
                    const orgName = session.orgName || "DispatchBox";
                    const subject = `Your Quote from ${orgName}`;
                    const textBody = `Hi ${customerName},\n\nYour quote is ready for review! View and approve it here: ${quoteLink}\n\nThanks,\nThe ${orgName} Team`;
                    const htmlBody = `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
                            <h2 style="color: #4F46E5;">Your Quote is Ready!</h2>
                            <p>Hi ${customerName},</p>
                            <p>Thanks for choosing <strong>${orgName}</strong>. Your quote for your service request is ready for review.</p>
                            <div style="margin: 20px 0;">
                                <a href="${quoteLink}" style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                                    View & Approve Quote
                                </a>
                            </div>
                            <p>If you have any questions, feel free to reply directly to this email.</p>
                            <p>Thanks,<br/>The ${orgName} Team</p>
                        </div>
                    `;
                    await sendVoiceEmail(customerEmail, subject, textBody, htmlBody, session.orgId);
                } catch (emailErr) {
                    console.warn("[Quote Callback] Email failed:", (emailErr as Error).message);
                }
            } else {
                console.warn("[Quote Callback] No customer email found, skipping sending email.");
            }
        };

        // ── Helper: approve quote in Firestore + upsert customer (parallelized) ──
        const approveQuoteAndUpsertCustomer = async () => {
            try {
                // Run quote + job updates in parallel
                const writePromises: Promise<any>[] = [
                    db.collection("quotes").doc(session.quoteId).update({
                        status: "approved", approvedAt: admin.firestore.FieldValue.serverTimestamp(), approvedVia: "ai_voice_callback"
                    })
                ];
                if (session.jobId) {
                    writePromises.push(
                        db.collection("jobs").doc(session.jobId).update({
                            quoteStatus: "approved", active_quote_id: session.quoteId, updatedAt: admin.firestore.FieldValue.serverTimestamp()
                        })
                    );
                }
                await Promise.all(writePromises);

                // Upsert customer record (depends on query result, so sequential)
                const orgId = session.orgId;
                const custPhone = session.callerPhone;
                if (custPhone && orgId) {
                    const snap = await db.collection("customers").where("org_id", "==", orgId).where("phone", "==", custPhone).limit(1).get();
                    if (snap.empty) {
                        await db.collection("customers").add({
                            org_id: orgId, name: customerName, phone: custPhone, contactType: "Customer",
                            billing: { terms: "net30" }, approvedQuotes: [session.quoteId],
                            createdAt: admin.firestore.FieldValue.serverTimestamp(), source: "ai_voice_callback"
                        });
                    } else {
                        const cDoc = snap.docs[0];
                        const existing = cDoc.data().approvedQuotes || [];
                        if (!existing.includes(session.quoteId)) existing.push(session.quoteId);
                        await cDoc.ref.update({ approvedQuotes: existing, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
                    }
                }
            } catch (err) {
                console.error("[Quote Callback] Approve/upsert error:", (err as Error).message);
            }
        };

        // ── Helper: build quote speech from cached data (no re-read) ──
        const buildQuoteSpeechFromCache = (): string => {
            if (!cachedQuoteData) return "";
            try {
                const total = `$${(cachedQuoteData.total || 0).toFixed(2)}`;
                const mode = cachedQuoteData.presentationMode || "single_price";
                const items = (cachedQuoteData.lineItems || []).map((item: any) => ({
                    type: item.type || "labor",
                    description: item.description || "",
                    quantity: item.quantity || 1,
                    unit: item.unit || (item.type === "labor" ? "hours" : "each"),
                    unitPrice: item.unitPrice || 0,
                    total: item.total || 0
                }));
                const { buildQuoteSpeech } = require("./outboundCall");
                const discountInfo = (cachedQuoteData.discount && cachedQuoteData.discount > 0)
                    ? { amount: cachedQuoteData.discount, reason: cachedQuoteData.discountReason || undefined }
                    : undefined;
                return buildQuoteSpeech(mode, total, items, discountInfo);
            } catch (qErr) {
                console.warn("[Quote Callback] Failed to build quote speech from cache:", (qErr as Error).message);
                return "";
            }
        };

        const nextAction = `${WEBHOOK_BASE_URL}/handleQuoteCallbackGather?session=${encodeURIComponent(sessionId as string)}&amp;turn=${turn + 1}`;
        const jobDesc = session.jobDescription ? ` for the ${escapeXml(session.jobDescription.substring(0, 100))}` : "";

        // ── Greeting detection ──
        if (/^(hello|hi|hey|hey there|hi there|good morning|good afternoon|good evening|howdy|what's up|yo|sup)[\s!?.]*$/i.test(speech) && effectiveTurn <= 2) {
            const greetReply = `Hi there! Your quote${jobDesc} is complete. Just a heads up, if any unforeseen issues come up during the work, your technician will go over those with you before proceeding. Would you like to approve the quote now so we can schedule your service, would you like me to email it to you to review, or would you prefer someone call you to discuss?`;
            const t = `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech" action="${nextAction}" timeout="15" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${greetReply}</Say></Gather><Gather input="speech" action="${nextAction}" timeout="10" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">Take your time! You can approve the quote, ask me to email it, or request changes. What would you like to do?</Say></Gather><Say voice="Google.en-US-Neural2-F">No worries, I'll email you the quote to review. Have a great day!</Say><Hangup/></Response>`;
            sendTwimlThen(t, async () => {
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${SpeechResult}`, `AI: ${greetReply}`);
                await sessionDoc.ref.update({ transcript });
            });
            return;
        }

        let twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>`;

        // Helper: check if speech mentions a specific day or time-of-day for fast-track scheduling
        const extractDayTimePreference = (s: string) => {
            const dayNames = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
            const days = dayNames.filter(d => s.includes(d));
            const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
            const dayOfWeekNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
            if (s.includes("tomorrow")) days.push(dayOfWeekNames[tomorrow.getDay()]);
            const wantsMorning = /\b(morning|early|\d+\s*am|a\.m\.)\b/i.test(s);
            const wantsAfternoon = /\b(afternoon|later|pm|evening)\b/i.test(s);
            return { days, wantsMorning, wantsAfternoon, hasPref: days.length > 0 || wantsMorning || wantsAfternoon };
        };

        const wantsTextOrEmail = /\b(text me|text it|email me|email it|send me|send it|quote link|email the|send the|in a meeting|walking into a meeting|busy right now|at work)\b/i.test(speech);
        const explicitApprove = !wantsTextOrEmail && /\b(approve|accept|let's do it|lets do it|book it|schedule it|go ahead and approve|go ahead and schedule|i saw it|already saw|already looked|sounds good let's|sounds great let's)\b/i.test(speech);
        const explicitHuman = /\b(discuss|talk to|speak to|speak with|talk with|call me|call back|someone call|real person|human|representative|plumber|technician call)\b/i.test(speech);
        const explicitDecline = /\b(not interested|cancel|never mind|don't want|do not want|pass on|decline)\b/i.test(speech);
        const isSpecificChangeRequest = /\b(remove|take off|drop the|knock off|without the|cheaper|lower the|modify|adjust|too expensive|too high|too much)\b/i.test(speech);
        const isFactualQuestion = (
            /\b(how much is|what is included|what's included|does that include|does this include|is labor|breakdown between|is there a warranty|what is the warranty|what warranty|any warranty|why is it|how long is the warranty)\b/i.test(speech) ||
            (speech.includes("?") && /\b(how much|what is|what's|does that|does this|is labor|are parts|why is|which part|included|warranty|breakdown|cost|price)\b/i.test(speech))
        ) && !explicitApprove && !isSpecificChangeRequest && !explicitHuman && !wantsTextOrEmail;

        // -- STEP 3: First response after "Would you like to hear the details?" --
        if (effectiveTurn === 2 && !explicitApprove && !explicitHuman && !explicitDecline && !isSpecificChangeRequest) {
            const wantsToHear = /\b(yes|yeah|yep|sure|go ahead|please|okay|ok|absolutely|definitely|tell me|hear|details|of course|let's hear|read|breakdown|what is it|how much)\b/i.test(speech);
            const wantsText = /\b(text|email|send|link|message|in a meeting|busy right now|at work)\b/i.test(speech);
            const hasQuestions = /\b(question|change|concern|not sure|wondering|different)\b/i.test(speech);

            if (wantsText) {
                const emailSay = `Sure thing! I'll email you the quote right now so you can review and approve it at your convenience. Have a great day!`;
                twiml += `<Say voice="Google.en-US-Neural2-F">${emailSay}</Say><Hangup/></Response>`;
                sendTwimlThen(twiml, async () => {
                    await sendQuoteLink();
                    const transcript = session.transcript || [];
                    transcript.push(`Customer: ${SpeechResult}`, `AI: ${emailSay}`);
                    await sessionDoc.ref.update({ status: "completed_text_sent", transcript });
                });
                return;
            } else if (wantsToHear) {
                // Use cached quote data — no second Firestore read
                const quoteSpeech = buildQuoteSpeechFromCache();
                const quoteSpeechPrefix = quoteSpeech ? " " + quoteSpeech : "";

                const optionsScript = `Here are your quote details.${quoteSpeechPrefix} Please keep in mind that while this quote reflects our best estimate, if any unforeseen issues arise during the work, your technician will review those changes with you before proceeding. Would you like to approve the quote now so we can get you scheduled, would you like me to email it to you for review, or do you have any questions or changes you'd like to discuss?`;
                twiml += `<Gather input="speech" action="${nextAction}" timeout="15" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(optionsScript)}</Say></Gather>`;
                // Re-prompt on first timeout instead of hanging up
                twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">Take your time! Just to recap your options: you can say approve to approve the quote and get scheduled, email to have it sent to you, or you can request changes. What would you like to do?</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries! I'll email you the quote to review at your convenience. Have a great day!</Say><Hangup/></Response>`;
                sendTwimlThen(twiml, async () => {
                    const transcript = session.transcript || [];
                    transcript.push(`Customer: ${SpeechResult}`, `AI: ${optionsScript}`);
                    await sessionDoc.ref.update({ status: "details_presented", transcript });
                });
                return;
            } else if (hasQuestions) {
                const questionPrompt = `Of course! Please go ahead and tell me what questions you have or what changes you'd like, and I'll make sure the technician gets your feedback right away.`;
                const questionAction = `${WEBHOOK_BASE_URL}/handleQuoteCallbackGather?session=${encodeURIComponent(sessionId as string)}&amp;turn=${turn + 1}`;
                twiml += `<Gather input="speech" action="${questionAction}" timeout="15" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${questionPrompt}</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the quote and you can reply with any questions. Have a great day!</Say><Hangup/></Response>`;
                sendTwimlThen(twiml, async () => {
                    const transcript = session.transcript || [];
                    transcript.push(`Customer: ${SpeechResult}`, `AI: ${questionPrompt}`);
                    await sessionDoc.ref.update({ status: "customer_has_questions", transcript });
                });
                return;
            } else {
                const repromptSay = `I'm sorry, I didn't quite catch that. Would you like me to read you the quote details, email them to you, or would you prefer to discuss with someone from our team?`;
                twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${repromptSay}</Say></Gather>`;
                twiml += `<Gather input="speech" action="${nextAction}" timeout="10" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">I'm still here! Just say hear the details, email it, or speak to someone.</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries! I'll email you the quote to review at your convenience. Have a great day!</Say><Hangup/></Response>`;
                sendTwimlThen(twiml, async () => {
                    const transcript = session.transcript || [];
                    transcript.push(`Customer: ${SpeechResult || ""}`, `AI: ${repromptSay}`);
                    await sessionDoc.ref.update({ transcript });
                });
                return;
            }
        }

        // -- Factual Question about Quote Breakdown / Scope (answered via Gemini 3.8 Flash) --
        if (isFactualQuestion && cachedQuoteData) {
            let aiAnswer = "";
            const model = getGeminiModel();
            if (model) {
                try {
                    const itemsDesc = (cachedQuoteData.lineItems || [])
                        .map((li: any) => `${li.description || li.type} (${li.type}): $${Number(li.total || 0).toFixed(2)}`)
                        .join("; ");
                    const qPrompt = `You are Amy, a warm AI phone assistant for ${session.orgName || "our team"}.
The customer is asking a question about their service quote for "${session.jobDescription || "service"}".
Quote Total: $${Number(cachedQuoteData.total || 0).toFixed(2)}
Line Items: ${itemsDesc || "Flat rate"}
High-Level Scope Summary: ${formatCustomerScopeOfWork(cachedQuoteData, "Standard professional installation and service.")}
Customer asked: "${SpeechResult}"

Answer their question directly at a high level in 1 to 2 short spoken sentences (do NOT read internal step-by-step technician instructions, no markdown, no symbols), then end with: "Would you like to approve the quote and get scheduled, or would you like to request a change?"`;
                    const qRes: any = await withTimeout(model.generateContent(qPrompt), 3500, "QuoteQA");
                    aiAnswer = sanitizeForTts(qRes.response.text().trim());
                } catch (qErr) {
                    console.warn("[Quote Callback] Gemini QA fallback:", (qErr as Error).message);
                }
            }
            if (!aiAnswer) {
                const quoteSpeech = buildQuoteSpeechFromCache();
                aiAnswer = `${quoteSpeech} Would you like to approve the quote and get scheduled, or would you like to request an adjustment?`;
            }
            twiml += `<Gather input="speech" action="${nextAction}" timeout="15" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(aiAnswer)}</Say></Gather>`;
            twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the quote to review. Have a great day!</Say><Hangup/></Response>`;
            sendTwimlThen(twiml, async () => {
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${SpeechResult}`, `AI: ${aiAnswer}`);
                await sessionDoc.ref.update({ status: "details_presented", transcript });
            });
            return;
        }

        // -- Customer describing their questions/changes (after Amy prompted them) --
        if (session.status === "customer_has_questions" && speech.length > 2) {
            const customerFeedback = SpeechResult || "Customer provided feedback via phone";
            const feedbackSay = `Got it! I've noted your feedback and the technician will review it and get back to you shortly. I'll also email you a link to the quote where you can add any additional details. Thank you for your time, and have a great day!`;
            twiml += `<Say voice="Google.en-US-Neural2-F">${feedbackSay}</Say><Hangup/></Response>`;
            // Send response immediately, do all writes in background
            sendTwimlThen(twiml, async () => {
                try {
                    const changeNote = {
                        text: customerFeedback,
                        createdAt: new Date().toISOString(),
                        author: "customer" as const,
                        type: "message" as const,
                        source: "ai_voice_callback"
                    };
                    const statusNote = {
                        text: "Customer requested changes via AI callback — awaiting technician review",
                        createdAt: new Date().toISOString(),
                        author: "system" as const,
                        type: "status_change" as const,
                        waitingFor: "tech" as const,
                    };
                    const existingNotes = cachedQuoteData?.customerNotes || [];
                    existingNotes.push(changeNote, statusNote);
                    await db.collection("quotes").doc(session.quoteId).update({
                        customerNotes: existingNotes,
                        status: "tech_review",
                        updatedAt: admin.firestore.FieldValue.serverTimestamp()
                    });
                } catch (crErr) {
                    console.warn("[Quote Callback] Question/change note write failed:", (crErr as Error).message);
                }
                await sendQuoteLink();
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${SpeechResult}`, `AI: ${feedbackSay}`);
                await sessionDoc.ref.update({ status: "completed_change_requested", transcript });
            });
            return;
        }

        // ── Change Request (customer wants to modify the quote) — Check BEFORE generic "yes/sure" approval! ──
        if (isSpecificChangeRequest || speech.includes("change") || speech.includes("modify") || speech.includes("adjust") || speech.includes("remove") || speech.includes("cheaper") || speech.includes("lower") || speech.includes("too much") || speech.includes("too high")) {
            let changeAck = `Absolutely, I understand! Let me note your request for changes and have the technician review it. They'll update the quote and get back to you shortly. In the meantime, I'll email you a link to the current quote where you can also submit any additional details. Have a great day!`;
            const model = getGeminiModel();
            if (model) {
                try {
                    const ackPrompt = `You are Amy, a warm AI phone assistant for ${session.orgName || "our team"}.
The customer just requested a modification to their quote: "${SpeechResult}"
Write a warm, empathetic 2-sentence spoken response acknowledging the exact change they asked for, letting them know you've sent their note to the technician for review and are emailing them the quote link. End with "Have a great day!" (No markdown or symbols).`;
                    const ackRes: any = await withTimeout(model.generateContent(ackPrompt), 3000, "ChangeAck");
                    const generatedAck = sanitizeForTts(ackRes.response.text().trim());
                    if (generatedAck && generatedAck.length > 20) changeAck = generatedAck;
                } catch { /* use default ack */ }
            }
            twiml += `<Say voice="Google.en-US-Neural2-F">${escapeXml(changeAck)}</Say><Hangup/></Response>`;
            sendTwimlThen(twiml, async () => {
                try {
                    const changeNote = {
                        text: SpeechResult || "Customer requested changes via phone",
                        createdAt: new Date().toISOString(),
                        author: "customer",
                        source: "ai_voice_callback"
                    };
                    const existingNotes = cachedQuoteData?.customerNotes || [];
                    existingNotes.push(changeNote);
                    await db.collection("quotes").doc(session.quoteId).update({
                        customerNotes: existingNotes,
                        status: "tech_review",
                        updatedAt: admin.firestore.FieldValue.serverTimestamp()
                    });
                } catch (crErr) {
                    console.warn("[Quote Callback] Change request note write failed:", (crErr as Error).message);
                }
                await sendQuoteLink();
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${SpeechResult}`, `AI: ${changeAck}`);
                await sessionDoc.ref.update({ status: "completed_change_requested", transcript });
            });
            return;

            // ── Human discussion ──
        } else if (explicitHuman || speech.includes("discuss") || speech.includes("talk") || speech.includes("call me") || speech.includes("call back") || speech.includes("someone call") || speech.includes("person") || speech.includes("human") || speech.includes("speak") || speech.includes("representative")) {
            const humanSay = `Absolutely! I'll have someone from our team call you to go over the quote before we schedule anything. They'll reach out shortly. Have a great day!`;
            twiml += `<Say voice="Google.en-US-Neural2-F">${humanSay}</Say><Hangup/></Response>`;
            sendTwimlThen(twiml, async () => {
                try {
                    await db.collection("pending_callbacks").add({
                        orgId: session.orgId, customerPhone: session.callerPhone, customerName: customerName,
                        quoteId: session.quoteId, jobId: session.jobId || "", type: "human_followup",
                        status: "needs_human_callback", reason: SpeechResult || "Customer wants to discuss quote before scheduling",
                        createdAt: admin.firestore.FieldValue.serverTimestamp()
                    });
                } catch (e2) { console.warn("[Quote Callback] Human CB write failed"); }
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${SpeechResult}`, `AI: ${humanSay}`);
                await sessionDoc.ref.update({ status: "completed_human_requested", transcript });
            });
            return;

            // -- Text/Email --
        } else if (!explicitApprove && (wantsTextOrEmail || speech.includes("text") || speech.includes("email") || speech.includes("link") || speech.includes("message") || speech.includes("send") || speech.includes("in a meeting") || speech.includes("busy"))) {
            const emailSay = `Sure thing! I'll email you the quote right now so you can review and approve it at your convenience. Have a great day!`;
            twiml += `<Say voice="Google.en-US-Neural2-F">${emailSay}</Say><Hangup/></Response>`;
            sendTwimlThen(twiml, async () => {
                await sendQuoteLink();
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${SpeechResult}`, `AI: ${emailSay}`);
                await sessionDoc.ref.update({ status: "completed_text_sent", transcript });
            });
            return;

            // -- Share Details (read quote without approving) --
        } else if (!explicitApprove && (speech.includes("detail") || speech.includes("hear") || speech.includes("tell me") || speech.includes("share") || speech.includes("what is") || speech.includes("what's the") || speech.includes("how much") || speech.includes("go over") || speech.includes("read") || speech.includes("repeat") || speech.includes("break") || speech.includes("breakdown"))) {
            const quoteSpeech = buildQuoteSpeechFromCache() || "I wasn't able to pull up the details right now.";
            const shareSay = `Of course! ${quoteSpeech} Would you like to approve the quote and get scheduled, have it emailed to you, or would you prefer someone from our team call you to discuss?`;

            twiml += `<Gather input="speech" action="${nextAction}" timeout="15" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(shareSay)}</Say></Gather>`;
            twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">Take your time! You can approve the quote, ask me to email it, or request changes. What would you prefer?</Say></Gather>`;
            twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the quote to review. Have a great day!</Say><Hangup/></Response>`;
            sendTwimlThen(twiml, async () => {
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${SpeechResult}`, `AI: ${shareSay}`);
                await sessionDoc.ref.update({ transcript });
            });
            return;

            // —— Approve + Schedule ——
        } else if (explicitApprove || speech.includes("approve") || speech.includes("accept") || speech.includes("yes") || speech.includes("yeah") || speech.includes("yep") || speech.includes("sure") || speech.includes("go ahead") || speech.includes("schedule") || speech.includes("okay") || speech.includes("sounds good") || speech.includes("let's do it") || speech.includes("book") || speech.includes("the quote now") || speech.includes("do it now") || speech.includes("for the quote") || speech.includes("confirm") || speech.includes("agreed") || speech.includes("i'm good") || speech.includes("ready")) {
            const total = cachedQuoteData ? (cachedQuoteData.total || 0).toFixed(2) : "unknown";
            const schedAction = `${WEBHOOK_BASE_URL}/handleQuoteSchedulingGather?session=${encodeURIComponent(sessionId as string)}&amp;turn=1`;

            // Check if the customer ALREADY stated a day or time preference in the same sentence!
            const pref = extractDayTimePreference(speech);
            let assignedTechId: string | null = null;
            if (session.jobId) {
                try {
                    const jobDoc = await db.collection("jobs").doc(session.jobId).get();
                    assignedTechId = jobDoc.exists ? (jobDoc.data()!.assigned_to || jobDoc.data()!.assigned_technician_id || null) : null;
                } catch (e) { /* no assigned tech */ }
            }

            const { computeAvailableSlots } = require("./outboundCall");
            const allSlots = await computeAvailableSlots(session.orgId, assignedTechId, session.jobId);
            if (allSlots.length === 0) {
                const awaitingPartsSay = `Wonderful! Your quote${jobDesc} for $${total} has been approved, and I'll email a copy for your records. Because your technician has set this job to schedule only after all required parts are physically received in stock, we are ordering your parts now and will reach out to lock in your appointment window as soon as they arrive. Have a wonderful day!`;
                twiml += `<Say voice="Google.en-US-Neural2-F">${escapeXml(awaitingPartsSay)}</Say><Hangup/></Response>`;
                sendTwimlThen(twiml, async () => {
                    await approveQuoteAndUpsertCustomer();
                    const transcript = session.transcript || [];
                    transcript.push(`Customer: ${SpeechResult}`, `AI: ${awaitingPartsSay}`);
                    await sessionDoc.ref.update({
                        status: "completed_awaiting_parts",
                        assignedTechId: assignedTechId || null,
                        transcript
                    });
                    await sendQuoteLink();
                });
                return;
            }
            const materialReadySpoken = allSlots[0]?.materialReadySpoken;
            const blockedDaysBeforeReady: string[] = allSlots[0]?.blockedDaysBeforeReady || [];
            const asksForNextWeek = /\b(next\s+week|next\s+(monday|tuesday|wednesday|thursday|friday))\b/i.test(speech);

            if (pref.hasPref) {
                const requestedBlocked = !asksForNextWeek ? pref.days.filter((d: string) => blockedDaysBeforeReady.includes(d)) : [];
                const allowedDays = pref.days.filter((d: string) => !requestedBlocked.includes(d));
                let matchingSlots = allSlots.filter((s: any) => {
                    const sDay = s.dayLabel?.toLowerCase();
                    if (!asksForNextWeek && blockedDaysBeforeReady.includes(sDay)) return false;
                    const dayMatch = allowedDays.length === 0 ? (requestedBlocked.length === 0) : allowedDays.includes(sDay);
                    if (!dayMatch) return false;
                    const isMorning = s.spoken?.includes("morning");
                    const isAfternoon = s.spoken?.includes("afternoon") || s.spoken?.includes("evening");
                    if (pref.wantsMorning && !pref.wantsAfternoon) return isMorning;
                    if (pref.wantsAfternoon && !pref.wantsMorning) return isAfternoon;
                    return true;
                });
                const earliestPostMaterialSlots = allSlots.filter((s: any) => !blockedDaysBeforeReady.includes(s.dayLabel?.toLowerCase()));
                const fallbackPool = earliestPostMaterialSlots.length > 0 ? earliestPostMaterialSlots : allSlots;
                const slotsToOffer = (matchingSlots.length > 0 ? matchingSlots : fallbackPool).slice(0, 4);
                const slotListSpeech = slotsToOffer.length === 1
                    ? `We have an opening ${slotsToOffer[0].spoken}. Does that work for you?`
                    : slotsToOffer.map((s: any, i: number) => `Option ${i + 1}, ${s.spoken}`).join(". ") + ". Which works best for you?";
                const blockedNames = requestedBlocked.map((d: string) => d.charAt(0).toUpperCase() + d.slice(1)).join(" or ");
                const fastTrackSay = (requestedBlocked.length > 0 && matchingSlots.length === 0 && materialReadySpoken)
                    ? `Wonderful! Your quote${jobDesc} for $${total} has been approved, and I'll email a copy for your records. Because the parts needed for your service are estimated to arrive by ${materialReadySpoken}, we can't schedule on ${blockedNames} before the parts arrive. Once your parts are in, here are our earliest openings: ${slotListSpeech}`
                    : matchingSlots.length > 0
                        ? `Wonderful! Your quote${jobDesc} for $${total} has been approved, and I'll email a copy for your records.${materialReadySpoken ? ` Your parts will be ready in time for your preferred day.` : ""} For your preferred time, here's what we have available: ${slotListSpeech}`
                        : `Wonderful! Your quote${jobDesc} for $${total} has been approved. We didn't have openings at that exact time, but here are our closest available slots: ${slotListSpeech}`;

                twiml += `<Gather input="speech" action="${schedAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(fastTrackSay)}</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you to schedule at your convenience. Have a great day!</Say><Hangup/></Response>`;

                sendTwimlThen(twiml, async () => {
                    await approveQuoteAndUpsertCustomer();
                    const transcript = session.transcript || [];
                    transcript.push(`Customer: ${SpeechResult}`, `AI: ${fastTrackSay}`);
                    await sessionDoc.ref.update({
                        status: "approved_scheduling",
                        assignedTechId: assignedTechId || null,
                        availableSlots: slotsToOffer,
                        transcript
                    });
                    await sendQuoteLink();
                });
                return;
            }

            const approveSay = (materialReadySpoken && blockedDaysBeforeReady.length > 0)
                ? `Great! Your quote${jobDesc} comes to $${total} and has been approved. I'll also email you a copy for your records. Since the parts needed for your job are estimated to arrive by ${materialReadySpoken}, our earliest available appointments start on ${materialReadySpoken}. Which day on or after ${materialReadySpoken} works best for you?`
                : `Great! Your quote${jobDesc} comes to $${total} and has been approved. I'll also email you a copy for your records. Now let's get you scheduled. Which days of the week work best for you for scheduling?`;
            twiml += `<Gather input="speech" action="${schedAction}" timeout="10" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${approveSay}</Say></Gather>`;
            twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you to schedule at your convenience. Have a great day!</Say><Hangup/></Response>`;

            sendTwimlThen(twiml, async () => {
                await approveQuoteAndUpsertCustomer();
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${SpeechResult}`, `AI: ${approveSay}`);
                await sessionDoc.ref.update({
                    status: "approved_scheduling",
                    assignedTechId: assignedTechId || null,
                    transcript
                });
                await sendQuoteLink();
            });
            return;

            // ── Decline ── (use word-boundary regex to avoid false matches like "now" containing "no")
        } else if (explicitDecline || /\b(no)\b/i.test(speech) || speech.includes("not interested") || speech.includes("cancel") || speech.includes("never mind") || speech.includes("not right now") || speech.includes("don't want") || speech.includes("pass") || speech.includes("no thanks") || speech.includes("no thank")) {
            const declineSay = `No problem at all! If you change your mind, feel free to give us a call. Have a great day!`;
            twiml += `<Say voice="Google.en-US-Neural2-F">${declineSay}</Say><Hangup/></Response>`;
            sendTwimlThen(twiml, async () => {
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${SpeechResult}`, `AI: ${declineSay}`);
                await sessionDoc.ref.update({ status: "completed_declined", transcript });
            });
            return;

            // ── Unclear ──
        } else {
            if (effectiveTurn <= 4) {
                const unclearSay = `I'm sorry, I didn't quite catch that. You can approve the quote now to get scheduled, I can email it to you, or I can have someone call you to discuss. What would you prefer?`;
                twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${unclearSay}</Say></Gather>`;
                twiml += `<Gather input="speech" action="${nextAction}" timeout="10" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">I'm still here! Just say approve, email, or request changes.</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the quote. Have a great day!</Say><Hangup/></Response>`;
                sendTwimlThen(twiml, async () => {
                    const transcript = session.transcript || [];
                    transcript.push(`Customer: ${SpeechResult || "No speech"}`, `AI: ${unclearSay}`);
                    await sessionDoc.ref.update({ transcript });
                });
            } else {
                const fallbackSay = `No worries! I'll email you the quote so you can review it. Have a great day!`;
                twiml += `<Say voice="Google.en-US-Neural2-F">${fallbackSay}</Say><Hangup/></Response>`;
                sendTwimlThen(twiml, async () => {
                    await sendQuoteLink();
                    const transcript = session.transcript || [];
                    transcript.push(`Customer: ${SpeechResult || ""}`, `AI: ${fallbackSay}`);
                    await sessionDoc.ref.update({ status: "completed_fallback", transcript });
                });
            }
            return;
        }
    } catch (e) {
        console.error("Quote Callback Gather Error:", e);
        res.set("Content-Type", "text/xml");
        res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Google.en-US-Neural2-F">I'm sorry, we experienced a technical issue. We'll follow up by text. Have a great day!</Say><Hangup/></Response>`);
    }
});

/**
 * handleQuoteSchedulingGather — After on-call quote approval, handles time slot selection.
 */
export const handleQuoteSchedulingGather = functions.https.onRequest(async (req, res) => {
    try {
        const { session: sessionId, turn: turnStr } = req.query;
        const { SpeechResult } = req.body;
        const turn = parseInt(turnStr as string || "1");
        console.log(`[Quote Scheduling] Session: ${sessionId}, Turn: ${turn}, Speech: "${SpeechResult}"`);

        const sessionDoc = await db.collection("voice_sessions").doc(sessionId as string).get();
        if (!sessionDoc.exists) {
            res.set("Content-Type", "text/xml");
            res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Google.en-US-Neural2-F">Sorry, we hit an issue. We'll follow up by email. Have a great day!</Say><Hangup/></Response>`);
            return;
        }

        const session = sessionDoc.data()!;
        const rawSpeech = SpeechResult || session.pendingSpeech || "";
        const speech = rawSpeech.toLowerCase().trim();
        let twiml = `<?xml version="1.0" encoding="UTF-8"?><Response>`;
        const nextAction = `${WEBHOOK_BASE_URL}/handleQuoteSchedulingGather?session=${encodeURIComponent(sessionId as string)}&amp;turn=${turn + 1}`;

        // Fetch customer email and name from quote doc
        let customerEmail: string | null = null;
        let customerName = session.customerName || "Customer";
        if (session.quoteId) {
            try {
                const quoteDoc = await db.collection("quotes").doc(session.quoteId).get();
                if (quoteDoc.exists) {
                    const qData = quoteDoc.data()!;
                    customerEmail = qData.customer?.email || null;
                    if (qData.customer?.name) customerName = qData.customer.name;
                }
            } catch (qErr) {
                console.warn("[Quote Callback] Failed to fetch quote for email lookup:", qErr);
            }
        }

        // Helper: send Email fallback with all available slots
        const sendSlotsEmail = async (slots: any[]) => {
            if (!customerEmail) {
                console.warn("[Scheduling] No email found to send slots.");
                return;
            }
            try {
                const list = slots.map((s: any, i: number) => `${i + 1}. ${s.dayLabel} ${s.startTime}-${s.endTime}`).join("\n");
                const listHtml = slots.map((s: any, i: number) => `<li style="padding: 10px; margin: 5px 0; background-color: #f3f4f6; border-radius: 4px;"><strong>${i + 1}.</strong> ${s.dayLabel}, ${s.date} from ${s.startTime} to ${s.endTime}</li>`).join("");
                const orgName = session.orgName || 'Our team';
                const quoteUrl = `${APP_URL}/quote/${session.quoteId}`;
                let quoteLink = quoteUrl;
                try {
                    const { createAccessToken } = require("../accessTokens");
                    const token = await createAccessToken({
                        resourceType: 'quote',
                        resourceId: session.quoteId,
                        orgId: session.orgId,
                        customerEmail,
                        customerPhone: session.callerPhone,
                        customerName,
                        permissions: ['view', 'approve', 'decline'],
                        createdBy: 'voice_callback',
                        expiresInDays: 90,
                    });
                    quoteLink = `${APP_URL}/t/${token}`;
                } catch (e) {
                    console.warn("[Voice] Token creation failed for slots link:", e);
                }

                const subject = `Schedule Your Service — ${orgName}`;
                const textBody = `Hi ${customerName},\n\nYour quote has been approved! Here are the available times to schedule your appointment:\n\n${list}\n\nPlease click the link below to select your preferred time slot:\n${quoteLink}\n\n- The ${orgName} Team`;
                const htmlBody = `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
                        <h2 style="color: #4F46E5;">Approved! Let's Get You Scheduled</h2>
                        <p>Hi ${customerName},</p>
                        <p>Your quote has been approved! 🎉 Here are the available times to schedule your appointment:</p>
                        <ul style="list-style-type: none; padding: 0;">
                            ${listHtml}
                        </ul>
                        <p>To pick your preferred slot, click the link below to select a time directly on our portal:</p>
                        <div style="margin: 20px 0;">
                            <a href="${quoteLink}" style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                                Choose Time Slot
                            </a>
                        </div>
                        <p>Thanks,<br/>The ${orgName} Team</p>
                    </div>
                `;
                await sendVoiceEmail(customerEmail, subject, textBody, htmlBody, session.orgId);
            } catch (e2) { console.warn("[Scheduling] Slot Email failed", e2); }
        };

        // ===== TURN 1: Customer tells us what day works =====
        if (!session.availableSlots || session.availableSlots.length === 0) {
            const { computeAvailableSlots } = require("./outboundCall");
            const techId = session.assignedTechId || null;
            const allSlots = await computeAvailableSlots(session.orgId, techId, session.jobId);
            const materialReadySpoken = allSlots[0]?.materialReadySpoken;
            const blockedDaysBeforeReady: string[] = allSlots[0]?.blockedDaysBeforeReady || [];
            const asksForNextWeek = /\b(next\s+week|next\s+(monday|tuesday|wednesday|thursday|friday))\b/i.test(speech);

            // Parse requested days from speech
            const dayNames = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
            const requestedDays = dayNames.filter(d => speech.includes(d));
            // Also detect relative terms
            const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
            const dayOfWeekNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
            if (speech.includes("tomorrow")) requestedDays.push(dayOfWeekNames[tomorrow.getDay()]);
            if (speech.includes("today")) requestedDays.push(dayOfWeekNames[new Date().getDay()]);
            // Time-of-day preference
            const wantsMorning = /\b(morning|early|\d+\s*am|a\.m\.)\b/i.test(speech);
            const wantsAfternoon = /\b(afternoon|later|pm|evening)\b/i.test(speech);

            const requestedBlocked = !asksForNextWeek ? requestedDays.filter(d => blockedDaysBeforeReady.includes(d)) : [];
            const allowedRequestedDays = requestedDays.filter(d => !requestedBlocked.includes(d));
            const postMaterialPool = !asksForNextWeek
                ? allSlots.filter((s: any) => !blockedDaysBeforeReady.includes(s.dayLabel?.toLowerCase()))
                : allSlots;
            const effectivePool = postMaterialPool.length > 0 ? postMaterialPool : allSlots;

            // If customer only asked for a day BEFORE parts are estimated to be ready, explain and offer earliest post-material slots!
            if (requestedBlocked.length > 0 && allowedRequestedDays.length === 0 && materialReadySpoken) {
                const blockedNames = requestedBlocked.map(d => d.charAt(0).toUpperCase() + d.slice(1)).join(" or ");
                let earliestForPref = effectivePool.filter((s: any) => {
                    if (wantsMorning && !wantsAfternoon) return s.spoken?.includes("morning");
                    if (wantsAfternoon && !wantsMorning) return s.spoken?.includes("afternoon") || s.spoken?.includes("evening");
                    return true;
                });
                if (earliestForPref.length === 0) earliestForPref = effectivePool;
                const offeredAfterParts = earliestForPref.slice(0, 4);
                const slotList = offeredAfterParts.map((s: any, i: number) => `Option ${i + 1}, ${s.spoken}`).join(". ");
                const partsDelaySay = `I'm sorry, we can't schedule on ${blockedNames} because the parts needed for your job are estimated to arrive by ${materialReadySpoken}. Once the parts arrive, our earliest openings are: ${slotList}. Which of those works best for you?`;
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${rawSpeech}`, `AI: ${partsDelaySay}`);
                await sessionDoc.ref.update({ availableSlots: offeredAfterParts, pendingSpeech: admin.firestore.FieldValue.delete(), transcript });
                twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(partsDelaySay)}</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the available times. Have a great day!</Say><Hangup/></Response>`;
                res.set("Content-Type", "text/xml"); res.status(200).send(twiml); return;
            }

            let matchingSlots = effectivePool;
            if (allowedRequestedDays.length > 0) {
                matchingSlots = effectivePool.filter((s: any) => {
                    const dayMatches = allowedRequestedDays.includes(s.dayLabel?.toLowerCase());
                    if (!dayMatches) return false;

                    const isMorningSlot = s.spoken?.includes("morning");
                    const isAfternoonSlot = s.spoken?.includes("afternoon") || s.spoken?.includes("evening");

                    if (wantsMorning && wantsAfternoon) {
                        return isMorningSlot || isAfternoonSlot;
                    } else if (wantsMorning) {
                        return isMorningSlot;
                    } else if (wantsAfternoon) {
                        return isAfternoonSlot;
                    }
                    return true;
                });
            } else {
                if (wantsMorning && wantsAfternoon) {
                    matchingSlots = effectivePool.filter((s: any) => s.spoken?.includes("morning") || s.spoken?.includes("afternoon") || s.spoken?.includes("evening"));
                } else if (wantsMorning) {
                    matchingSlots = effectivePool.filter((s: any) => s.spoken?.includes("morning"));
                } else if (wantsAfternoon) {
                    matchingSlots = effectivePool.filter((s: any) => s.spoken?.includes("afternoon") || s.spoken?.includes("evening"));
                }
            }

            // If no matches for their preference, offer all post-material slots
            if (matchingSlots.length === 0 && requestedDays.length > 0) {
                const availDays = [...new Set(effectivePool.map((s: any) => s.dayLabel))].join(", ");
                const noMatchSay = `I'm sorry, we don't have availability on ${requestedDays.join(" or ")}${wantsMorning ? " in the morning" : wantsAfternoon ? " in the afternoon" : ""}. We do have openings on ${availDays}. Which of those days would work for you?`;
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${rawSpeech}`, `AI: ${noMatchSay}`);
                await sessionDoc.ref.update({ availableSlots: effectivePool, pendingSpeech: admin.firestore.FieldValue.delete(), transcript });
                twiml += `<Gather input="speech" action="${nextAction}" timeout="10" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(noMatchSay)}</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the available times. Have a great day!</Say><Hangup/></Response>`;
                res.set("Content-Type", "text/xml"); res.status(200).send(twiml); return;
            }

            // If no day specified at all (unclear speech), ask again
            if (requestedDays.length === 0 && !wantsMorning && !wantsAfternoon && speech.length < 3) {
                const availDays = [...new Set(allSlots.map((s: any) => s.dayLabel))].join(", ");
                const reaskSay = `I didn't quite catch that. We have availability on ${availDays}. Which days of the week work best for you, or would you prefer morning or afternoon?`;
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${rawSpeech || ""}`, `AI: ${reaskSay}`);
                await sessionDoc.ref.update({ pendingSpeech: admin.firestore.FieldValue.delete(), transcript });
                twiml += `<Gather input="speech" action="${nextAction}" timeout="10" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(reaskSay)}</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the available times. Have a great day!</Say><Hangup/></Response>`;
                res.set("Content-Type", "text/xml"); res.status(200).send(twiml); return;
            }

            // Present matching slots (up to 6)
            const slotsToOffer = matchingSlots.slice(0, 6);
            let slotSpeech = "";
            if (slotsToOffer.length === 1) slotSpeech = `We have an opening ${slotsToOffer[0].spoken}. Does that work for you?`;
            else {
                slotSpeech = slotsToOffer.map((s: any, i: number) => `Option ${i + 1}, ${s.spoken}`).join(". ") + ". Which works best?";
            }

            const transcript = session.transcript || [];
            transcript.push(`Customer: ${rawSpeech}`, `AI: ${slotSpeech}`);
            await sessionDoc.ref.update({ availableSlots: slotsToOffer, pendingSpeech: admin.firestore.FieldValue.delete(), transcript });

            twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(slotSpeech)}</Say></Gather>`;
            twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the available times. Have a great day!</Say><Hangup/></Response>`;
            res.set("Content-Type", "text/xml"); res.status(200).send(twiml); return;
        }

        // ===== Check if we're confirming a pending slot FIRST =====
        const slots = session.availableSlots || [];
        if (session.pendingSlot) {
            const pending = session.pendingSlot;
            const isConfirm = /\b(yes|yeah|yep|correct|right|sure|that's right|perfect|sounds good|go ahead|confirm|book it|that works|lock it in)\b/i.test(speech);
            const isDeny = /\b(no|nope|wrong|not right|incorrect|different|change|actually)\b/i.test(speech);

            // Detect time-of-day preference that conflicts with pending slot
            const wantsMorningNow = /\b(morning|early|\d+\s*am|a\.m\.)\b/i.test(speech);
            const wantsAfternoonNow = /\b(afternoon|pm|evening|later)\b/i.test(speech);
            const pendingIsMorning = pending.spoken?.includes("morning") || /\bAM\b/.test(pending.endTime || '');
            const pendingIsAfternoon = pending.spoken?.includes("afternoon") || pending.spoken?.includes("evening") || /\bPM\b/.test(pending.startTime || '');
            const timeConflict = (wantsAfternoonNow && pendingIsMorning) || (wantsMorningNow && pendingIsAfternoon);

            if (isConfirm && !isDeny) {
                // Customer confirmed — NOW book it
                let depositEval = { required: false, amount: 0, reason: "" };
                try {
                    if (session.orgId && session.quoteId) {
                        depositEval = await evaluateDepositRequirement(
                            session.orgId,
                            session.quoteId,
                            session.customerId
                        );
                    }
                } catch (depErr) {
                    console.warn("[Quote Scheduling] Deposit evaluation failed (non-blocking):", depErr);
                }

                let confirmSpeech = `Perfect! You're all set for ${pending.spoken}.`;
                if (depositEval.required && depositEval.amount > 0) {
                    confirmSpeech += ` One last thing. To finalize your appointment, a deposit of $${depositEval.amount.toFixed(2)} is required. We're sending you a secure payment link by text right now. Once paid, your appointment is locked in.`;
                } else {
                    confirmSpeech += ` We've sent you a confirmation as well.`;
                }
                confirmSpeech += ` Thank you for choosing ${session.orgName || 'us'}. Have a wonderful day!`;

                twiml += `<Say voice="Google.en-US-Neural2-F">${escapeXml(confirmSpeech)}</Say><Hangup/></Response>`;
                if (session.jobId) {
                    await db.collection("jobs").doc(session.jobId).update({
                        status: "scheduled", scheduledDate: pending.date, scheduledTime: pending.startTime,
                        scheduledWindow: `${pending.startTime} - ${pending.endTime}`, scheduledDay: pending.dayLabel,
                        scheduledAt: admin.firestore.Timestamp.now(), scheduledVia: "ai_quote_callback"
                    });
                }
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${rawSpeech}`, `AI: ${confirmSpeech}`);
                await sessionDoc.ref.update({ status: "completed_scheduled", chosenSlot: pending, pendingSlot: admin.firestore.FieldValue.delete(), transcript });
                res.set("Content-Type", "text/xml"); res.status(200).send(twiml);

                const bgConfirm = async () => {

                    if (customerEmail) {
                        try {
                            const orgName = session.orgName || 'Our team';
                            const quoteUrl = `${APP_URL}/quote/${session.quoteId}`;
                            let quoteLink = quoteUrl;
                            try {
                                const { createAccessToken } = require("../accessTokens");
                                const token = await createAccessToken({
                                    resourceType: 'quote',
                                    resourceId: session.quoteId,
                                    orgId: session.orgId,
                                    customerEmail,
                                    customerPhone: session.callerPhone,
                                    customerName,
                                    permissions: ['view', 'approve', 'decline'],
                                    createdBy: 'voice_callback',
                                    expiresInDays: 90,
                                });
                                quoteLink = `${APP_URL}/t/${token}`;
                            } catch (e) {
                                console.warn("[Voice] Token creation failed for confirmation email:", e);
                            }

                            const subject = `Appointment Confirmed — ${orgName}`;
                            const textBody = `Hi ${customerName},\n\nYour appointment is confirmed for ${pending.dayLabel}, ${pending.date} from ${pending.startTime} to ${pending.endTime}.\n\nView details here: ${quoteLink}\n\nThank you!\n- The ${orgName} Team`;
                            const htmlBody = `
                                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 8px;">
                                    <h2 style="color: #10B981;">Appointment Confirmed! ✅</h2>
                                    <p>Hi ${customerName},</p>
                                    <p>Your appointment has been confirmed. Here are the details:</p>
                                    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; padding: 15px; border-radius: 6px; margin: 15px 0;">
                                        <p style="margin: 5px 0;"><strong>Date:</strong> ${pending.dayLabel}, ${pending.date}</p>
                                        <p style="margin: 5px 0;"><strong>Time Window:</strong> ${pending.startTime} to ${pending.endTime}</p>
                                    </div>
                                    <p>A technician will arrive during this window. You can view/manage your appointment anytime here:</p>
                                    <div style="margin: 20px 0;">
                                        <a href="${quoteLink}" style="background-color: #10B981; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
                                            View Appointment Details
                                        </a>
                                    </div>
                                    <p>Thank you for choosing <strong>${orgName}</strong>!</p>
                                </div>
                            `;
                            await sendVoiceEmail(customerEmail, subject, textBody, htmlBody, session.orgId);
                        } catch (e2) { console.warn("[Scheduling] Confirmed Email failed:", (e2 as Error).message); }
                    }

                    if (depositEval.required && depositEval.amount > 0) {
                        try {
                            await sendDepositPaymentLink({
                                orgId: session.orgId,
                                jobId: session.jobId || "",
                                quoteId: session.quoteId,
                                customerPhone: session.callerPhone,
                                customerEmail: customerEmail || undefined,
                                customerName,
                                depositAmount: depositEval.amount,
                                depositReason: depositEval.reason
                            });
                        } catch (depSendErr) {
                            console.warn("[Scheduling] Deposit payment link send failed:", depSendErr);
                        }
                    }
                };
                bgConfirm().catch(err => console.error("[Scheduling] Background confirm error:", err));
                return;
            } else if (timeConflict) {
                const preferredTime = wantsAfternoonNow ? "afternoon" : "morning";
                const alternativeSlots = slots.filter((s: any) => {
                    if (wantsAfternoonNow) return s.spoken?.includes("afternoon") || s.spoken?.includes("evening");
                    if (wantsMorningNow) return s.spoken?.includes("morning");
                    return false;
                });

                const transcript = session.transcript || [];
                if (alternativeSlots.length > 0) {
                    const altList = alternativeSlots.map((s: any, i: number) => `Option ${i + 1}, ${s.spoken}`).join(". ");
                    const altSay = `I understand you'd prefer ${preferredTime}. Here are our ${preferredTime} options: ${altList}. Which one works best?`;
                    transcript.push(`Customer: ${rawSpeech}`, `AI: ${altSay}`);
                    await sessionDoc.ref.update({ availableSlots: alternativeSlots, pendingSlot: admin.firestore.FieldValue.delete(), transcript });
                    twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(altSay)}</Say></Gather>`;
                    twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll send you the available times. Have a great day!</Say><Hangup/></Response>`;
                } else {
                    const slotList = slots.map((s: any, i: number) => `Option ${i + 1}, ${s.spoken}`).join(". ");
                    const noAltSay = `I'm sorry, we don't have any ${preferredTime} appointments available right now. Here are our current openings: ${slotList}. Would any of these work, or should I send you the options to review?`;
                    transcript.push(`Customer: ${rawSpeech}`, `AI: ${noAltSay}`);
                    await sessionDoc.ref.update({ pendingSlot: admin.firestore.FieldValue.delete(), transcript });
                    twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(noAltSay)}</Say></Gather>`;
                    twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll send you the available times. Have a great day!</Say><Hangup/></Response>`;
                }
                res.set("Content-Type", "text/xml"); res.status(200).send(twiml); return;
            } else if (isDeny) {
                const slotList = slots.map((s: any, i: number) => `Option ${i + 1}, ${s.spoken}`).join(". ");
                const denySay = `No problem! Let me re-read the options. ${slotList}. Which one works best, or would you prefer a different day?`;
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${rawSpeech}`, `AI: ${denySay}`);
                await sessionDoc.ref.update({ pendingSlot: admin.firestore.FieldValue.delete(), transcript });
                twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(denySay)}</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll send you the available times. Have a great day!</Say><Hangup/></Response>`;
            } else {
                const reconfirmSay = `I'm sorry, I didn't catch that. Just to confirm, I have you down for ${pending.spoken}. Is that correct? You can say yes to confirm, or no to see other options.`;
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${rawSpeech || ""}`, `AI: ${reconfirmSay}`);
                await sessionDoc.ref.update({ transcript });
                twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(reconfirmSay)}</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll send you the times to review at your convenience. Have a great day!</Say><Hangup/></Response>`;
            }
            res.set("Content-Type", "text/xml"); res.status(200).send(twiml); return;
        }

        // ===== TURN 2+: Customer picks from presented slots or switches day =====
        let chosen: any = null;
        const isRejection = /\b(neither|none|not those|nope|no|don't work|doesn't work|won't work|none of)\b/i.test(speech);
        const dayNames = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
        const mentionedDays = dayNames.filter(d => speech.includes(d));
        const currentDays = slots.map((s: any) => s.dayLabel?.toLowerCase()).filter(Boolean);

        // If they rejected current slots OR asked for a day not in current slots, and named a new day right now, compute immediately!
        const novelDays = mentionedDays.filter(d => !currentDays.includes(d));
        const targetSwitchDays = novelDays.length > 0 ? novelDays : mentionedDays;
        if (targetSwitchDays.length > 0 && (isRejection || novelDays.length > 0)) {
            const { computeAvailableSlots } = require("./outboundCall");
            const techId = session.assignedTechId || null;
            const allSlots = await computeAvailableSlots(session.orgId, techId, session.jobId);
            const materialReadySpoken = allSlots[0]?.materialReadySpoken;
            const blockedDaysBeforeReady: string[] = allSlots[0]?.blockedDaysBeforeReady || [];
            const asksForNextWeek = /\b(next\s+week|next\s+(monday|tuesday|wednesday|thursday|friday))\b/i.test(speech);
            const wantsMorning = /\b(morning|early|\d+\s*am|a\.m\.)\b/i.test(speech);
            const wantsAfternoon = /\b(afternoon|later|pm|evening)\b/i.test(speech);

            const requestedBlocked = !asksForNextWeek ? targetSwitchDays.filter(d => blockedDaysBeforeReady.includes(d)) : [];
            const allowedSwitchDays = targetSwitchDays.filter(d => !requestedBlocked.includes(d));
            if (requestedBlocked.length > 0 && allowedSwitchDays.length === 0 && materialReadySpoken) {
                const blockedNames = requestedBlocked.map(d => d.charAt(0).toUpperCase() + d.slice(1)).join(" or ");
                const postMatSlots = allSlots.filter((s: any) => !blockedDaysBeforeReady.includes(s.dayLabel?.toLowerCase()));
                const offeredAfterParts = (postMatSlots.length > 0 ? postMatSlots : allSlots).slice(0, 4);
                const slotList = offeredAfterParts.map((s: any, i: number) => `Option ${i + 1}, ${s.spoken}`).join(". ");
                const partsDelaySay = `I'm sorry, we can't schedule on ${blockedNames} because the parts needed for your job are estimated to arrive by ${materialReadySpoken}. Once the parts arrive, here are our earliest openings: ${slotList}. Which works best?`;
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${rawSpeech}`, `AI: ${partsDelaySay}`);
                await sessionDoc.ref.update({ availableSlots: offeredAfterParts, transcript });
                twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(partsDelaySay)}</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the available times. Have a great day!</Say><Hangup/></Response>`;
                res.set("Content-Type", "text/xml"); res.status(200).send(twiml); return;
            }

            const newDaySlots = allSlots.filter((s: any) => {
                const sDay = s.dayLabel?.toLowerCase();
                if (!asksForNextWeek && blockedDaysBeforeReady.includes(sDay)) return false;
                if (!allowedSwitchDays.includes(sDay)) return false;
                if (wantsMorning && !wantsAfternoon) return s.spoken?.includes("morning");
                if (wantsAfternoon && !wantsMorning) return s.spoken?.includes("afternoon") || s.spoken?.includes("evening");
                return true;
            });

            const offered = (newDaySlots.length > 0 ? newDaySlots : allSlots.filter((s: any) => allowedSwitchDays.includes(s.dayLabel?.toLowerCase()))).slice(0, 4);
            if (offered.length > 0) {
                const slotSpeech = offered.length === 1
                    ? `No problem! For ${targetSwitchDays[0]}, we have an opening ${offered[0].spoken}. Does that work for you?`
                    : `No problem! Here's what we have on ${targetSwitchDays.join(" or ")}: ` + offered.map((s: any, i: number) => `Option ${i + 1}, ${s.spoken}`).join(". ") + ". Which works best?";
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${rawSpeech}`, `AI: ${slotSpeech}`);
                await sessionDoc.ref.update({ availableSlots: offered, transcript });
                twiml += `<Gather input="speech" action="${nextAction}" timeout="12" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(slotSpeech)}</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the available times. Have a great day!</Say><Hangup/></Response>`;
                res.set("Content-Type", "text/xml"); res.status(200).send(twiml); return;
            }
        }

        if (!isRejection) {
            const matchOne = /\b(one|1|first|won)\b/i.test(speech) || /\boption\s+(one|1|won)\b/i.test(speech);
            const matchTwo = /\b(two|too|2|second|thru|through|later)\b/i.test(speech) || /\boption\s+(two|to|too|2)\b/i.test(speech);
            const matchThree = /\b(three|3|third|tree)\b/i.test(speech) || /\boption\s+(three|3|free|tree)\b/i.test(speech);
            const matchFour = /\b(four|4|fourth|for)\b/i.test(speech) || /\boption\s+(four|4|for)\b/i.test(speech);
            const matchFive = /\b(five|5|fifth)\b/i.test(speech) || /\boption\s+(five|5)\b/i.test(speech);
            const matchSix = /\b(six|6|sixth|sex)\b/i.test(speech) || /\boption\s+(six|6)\b/i.test(speech);

            if (matchOne && slots[0]) chosen = slots[0];
            else if (matchTwo && slots[1]) chosen = slots[1];
            else if (matchThree && slots[2]) chosen = slots[2];
            else if (matchFour && slots[3]) chosen = slots[3];
            else if (matchFive && slots[4]) chosen = slots[4];
            else if (matchSix && slots[5]) chosen = slots[5];
            else if ((/\b(yes|sure|sounds good|that works|perfect)\b/i.test(speech)) && slots[0]) chosen = slots[0];
            else if (/\bmorning\b/i.test(speech)) chosen = slots.find((s: any) => s.spoken?.includes("morning"));
            else if (/\bafternoon\b/i.test(speech)) chosen = slots.find((s: any) => s.spoken?.includes("afternoon"));
        }

        // Day-of-week match within available slots
        if (!chosen && !isRejection) {
            for (const day of dayNames) {
                if (speech.includes(day)) { chosen = slots.find((s: any) => s.dayLabel?.toLowerCase() === day); break; }
            }
        }

        // Gemini 3.8 Flash fallback for natural phrasing (e.g. "Let's do the 9 to 11 window" or "the 2 PM slot")
        if (!chosen && !isRejection && slots.length > 0 && speech.length > 3) {
            const model = getGeminiModel();
            if (model) {
                try {
                    const slotDesc = slots.map((s: any, i: number) => `Option ${i + 1}: ${s.spoken}`).join("\n");
                    const gPrompt = `Available appointment slots:\n${slotDesc}\n\nCustomer said: "${rawSpeech}"\nWhich option number (1 to ${slots.length}) did they choose? Reply with ONLY the single digit, or "none".`;
                    const gRes: any = await withTimeout(model.generateContent(gPrompt), 2500, "SlotPick");
                    const numMatch = gRes.response.text().trim().match(/\b([1-6])\b/);
                    if (numMatch) {
                        const idx = parseInt(numMatch[1], 10) - 1;
                        if (slots[idx]) chosen = slots[idx];
                    }
                } catch { /* ignore */ }
            }
        }

        if (chosen) {
            // Don't book yet — ask for confirmation first
            const confirmPrompt = `Just to confirm, I have you down for ${chosen.spoken}. Is that correct?`;
            const transcript = session.transcript || [];
            transcript.push(`Customer: ${rawSpeech}`, `AI: ${confirmPrompt}`);
            await sessionDoc.ref.update({ pendingSlot: chosen, transcript });
            twiml += `<Gather input="speech" action="${nextAction}" timeout="10" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${escapeXml(confirmPrompt)}</Say></Gather>`;
            twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you to confirm at your convenience. Have a great day!</Say><Hangup/></Response>`;
        } else if (isRejection) {
            if (turn <= 3) {
                const rejectPrompt = `I understand those don't work. Which days of the week work best for you for scheduling?`;
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${rawSpeech}`, `AI: ${rejectPrompt}`);
                await sessionDoc.ref.update({ availableSlots: admin.firestore.FieldValue.delete(), transcript });
                twiml += `<Gather input="speech" action="${nextAction}" timeout="10" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${rejectPrompt}</Say></Gather>`;
                twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the available times. Have a great day!</Say><Hangup/></Response>`;
            } else {
                await sendSlotsEmail(slots);
                const emailFallbackSay = `No worries! I've emailed you the available times so you can pick one at your convenience. Have a great day!`;
                twiml += `<Say voice="Google.en-US-Neural2-F">${emailFallbackSay}</Say><Hangup/></Response>`;
                const transcript = session.transcript || [];
                transcript.push(`Customer: ${rawSpeech || ""}`, `AI: ${emailFallbackSay}`);
                await sessionDoc.ref.update({ status: "completed_schedule_sms", transcript });
            }
        } else if (turn <= 3) {
            const repromptSched = `I'm sorry, I didn't quite catch that. Could you tell me which option works best? You can say option 1, option 2, or option 3, or tell me a different day that works.`;
            twiml += `<Gather input="speech" action="${nextAction}" timeout="8" speechTimeout="auto" language="en-US"><Say voice="Google.en-US-Neural2-F">${repromptSched}</Say></Gather>`;
            twiml += `<Say voice="Google.en-US-Neural2-F">No worries, I'll email you the available times. Have a great day!</Say><Hangup/></Response>`;
            const transcript = session.transcript || [];
            transcript.push(`Customer: ${rawSpeech || ""}`, `AI: ${repromptSched}`);
            await sessionDoc.ref.update({ transcript });
        } else {
            await sendSlotsEmail(slots);
            const emailFallbackSay = `No worries! I've emailed you the available times so you can pick one at your convenience. Have a great day!`;
            twiml += `<Say voice="Google.en-US-Neural2-F">${emailFallbackSay}</Say><Hangup/></Response>`;
            const transcript = session.transcript || [];
            transcript.push(`Customer: ${rawSpeech || ""}`, `AI: ${emailFallbackSay}`);
            await sessionDoc.ref.update({ status: "completed_schedule_sms", transcript });
        }

        res.set("Content-Type", "text/xml");
        res.status(200).send(twiml);
    } catch (e) {
        console.error("Quote Scheduling Error:", e);
        res.set("Content-Type", "text/xml");
        res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Google.en-US-Neural2-F">I'm sorry, we hit a technical issue. We'll follow up by email. Have a great day!</Say><Hangup/></Response>`);
    }
});

// ============================================================================
// Session Cleanup — sweep orphaned "active" sessions to "abandoned"
// Runs every 15 minutes. Sessions older than 30 minutes with no update
// are considered abandoned (caller hung up without completing the flow).
// ============================================================================
export const cleanupAbandonedVoiceSessions = functions.pubsub
    .schedule('every 15 minutes')
    .timeZone('America/Los_Angeles')
    .onRun(async () => {
        const cutoff = admin.firestore.Timestamp.fromDate(
            new Date(Date.now() - 30 * 60 * 1000) // 30 minutes ago
        );

        try {
            // Find active sessions that haven't been updated in 30+ minutes
            const staleSnapshot = await db.collection("voice_sessions")
                .where("status", "==", "active")
                .where("updatedAt", "<", cutoff)
                .limit(50) // Process in batches to avoid timeouts
                .get();

            if (staleSnapshot.empty) {
                console.log("[Voice Cleanup] No stale sessions found.");
                return null;
            }

            const batch = db.batch();
            let count = 0;

            for (const doc of staleSnapshot.docs) {
                const session = doc.data();
                const hasTranscript = session.transcript && session.transcript.length > 0;
                const hasCollected = session.collected && Object.keys(session.collected).some(
                    (k: string) => !k.startsWith('_') && session.collected[k]
                );

                batch.update(doc.ref, {
                    status: "abandoned",
                    abandonedAt: admin.firestore.FieldValue.serverTimestamp(),
                    abandonReason: hasTranscript
                        ? `Caller disconnected after ${session.transcript.length} transcript entries`
                        : "No interaction recorded — likely an immediate hangup",
                    // Preserve partial data for dispatcher review if any was collected
                    ...(hasCollected ? { partialDataAvailable: true } : {})
                });
                count++;
            }

            await batch.commit();
            console.log(`[Voice Cleanup] Marked ${count} sessions as abandoned.`);
            return null;
        } catch (error) {
            console.error("[Voice Cleanup] Error:", (error as Error).message);
            return null;
        }
    });
