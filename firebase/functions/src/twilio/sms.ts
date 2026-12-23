import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
const twilio = require("twilio");
import { getFlashModel, getLatestFlashModelName } from "../ai/aiConfig";
import { logGeminiUsage } from "../billing";
import { createAccessToken } from "../accessTokens";
import { resolveOrgCustomerBaseUrl } from "../customDomainHelper";
import {
    getApprovedA2pSmsNumber,
    resolveOutboundSmsSender,
    buildQuoteSmsBody,
    normalizeCustomerBaseUrl,
    isAutoQuoteDraftEnabled,
    isFullQuoteAutomationEnabled,
    shouldAutoSendQuote,
} from "./voiceConfig";

// Initialize Firebase Admin
if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();
const GCLOUD_PROJECT_ID = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || "maintenancemanager-c5533";
const IS_SANDBOX_PROJECT = GCLOUD_PROJECT_ID.includes("-sb");
const APP_URL = process.env.APP_URL || (IS_SANDBOX_PROJECT ? (process.env.SANDBOX_APP_URL || "https://dispatch-box-sb.web.app") : "https://dispatch-box.com");
const WEBHOOK_BASE_URL = `https://us-central1-${GCLOUD_PROJECT_ID}.cloudfunctions.net`;

// Initialize Twilio
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER;

const twilioClient = (() => {
    if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN
        && !TWILIO_ACCOUNT_SID.includes("your-")
        && TWILIO_ACCOUNT_SID.startsWith("AC")) {
        try {
            return twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
        } catch (e) {
            console.warn("[InboundSMS] Failed to initialize Twilio client:", (e as Error).message);
            return null;
        }
    }
    return null;
})();

// Lazy-init Gemini AI is now handled by getFlashModel

interface ParsedSMSData {
    intent: "NEW_TICKET" | "STATUS_CHECK" | "CANCELLATION" | "QUOTE_APPROVAL" | "OTHER";
    issueDescription?: string;
    ticketId?: string;
}

// ---- Keyword patterns for deterministic intent matching ----
const CANCEL_KEYWORDS = ["cancel", "stop", "nevermind", "never mind", "don't come", "dont come", "not needed"];
const STATUS_KEYWORDS = ["status", "update", "where", "when", "eta", "tracking", "schedule", "appointment", "what time", "how long"];
const STOP_KEYWORDS = ["stop", "unsubscribe", "optout", "opt out"];
const APPROVAL_KEYWORDS = ["approved", "approve", "yes, approve", "yes approve", "i approve", "looks good", "go ahead", "sounds good", "do it", "let's do it", "lets do it"];

/**
 * Deterministic keyword-based intent analysis (primary — always reliable)
 */
function analyzeIntentByKeywords(text: string): ParsedSMSData {
    const lower = text.toLowerCase().trim();

    // Check for opt-out first (Twilio compliance)
    if (STOP_KEYWORDS.some(k => lower === k)) {
        return { intent: "OTHER", issueDescription: "Opt-out request" };
    }

    // Check for cancellation
    if (CANCEL_KEYWORDS.some(k => lower.includes(k))) {
        return { intent: "CANCELLATION", issueDescription: text };
    }

    // Check for quote approval
    if (APPROVAL_KEYWORDS.some(k => lower === k || lower.startsWith(k) || lower.includes("approve") || lower.includes("approved"))) {
        return { intent: "QUOTE_APPROVAL", issueDescription: text };
    }

    // Check for status inquiry
    if (STATUS_KEYWORDS.some(k => lower.includes(k))) {
        return { intent: "STATUS_CHECK", issueDescription: text };
    }

    // Default: treat as a new service request
    return { intent: "NEW_TICKET", issueDescription: text };
}

/**
 * AI-enhanced intent analysis (optional fallback — wrapped in try/catch)
 */
async function analyzeIntentWithAI(text: string): Promise<ParsedSMSData | null> {
    try {
        const model = await getFlashModel();

        const prompt = `Analyze this SMS for a Field Service company: "${text}"
Determine the intent: NEW_TICKET, STATUS_CHECK, CANCELLATION, QUOTE_APPROVAL, or OTHER.
If NEW_TICKET, summarize the issue concisely.
Return ONLY valid JSON: { "intent": "...", "issueDescription": "..." }`;

        const result = await model.generateContent(prompt);
        const response = await result.response;

        if (response.usageMetadata?.totalTokenCount) {
            const modelName = await getLatestFlashModelName();
            await logGeminiUsage(response.usageMetadata.totalTokenCount, modelName, "analyzeSMSIntent");
        }

        const textResponse = response.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        const jsonString = textResponse.replace(/```json/g, "").replace(/```/g, "").trim();
        return JSON.parse(jsonString) as ParsedSMSData;
    } catch (e) {
        console.warn("[InboundSMS] AI analysis failed, using keyword fallback:", (e as Error).message);
        return null;
    }
}

/**
 * Analyze SMS intent — keyword-based primary, AI optional enhancement
 */
async function analyzeSMSIntent(text: string): Promise<ParsedSMSData> {
    // 1. Fast, reliable keyword analysis
    const keywordResult = analyzeIntentByKeywords(text);

    // 2. Try AI for better issue descriptions on new tickets (non-blocking)
    if (keywordResult.intent === "NEW_TICKET" && text.length > 20) {
        const aiResult = await analyzeIntentWithAI(text);
        if (aiResult) {
            return aiResult;
        }
    }

    return keywordResult;
}

/**
 * Handles inbound SMS from Twilio.
 */
export const handleInboundSMS = functions.https.onRequest(async (req, res) => {
    const from = req.body.From;
    const body = req.body.Body;
    const to = req.body.To || "";

    console.log(`[InboundSMS] Received from ${from} to ${to}: ${body}`);

    try {
        // Look up which organization owns the receiving number (or recent outbound thread if shared fallback number)
        const org = await getOrgForSMSNumber(to, from);

        // Log inbound message to sms_messages collection
        try {
            let customerName = null;
            let customerId = null;

            if (org?.orgId && org.orgId !== 'default') {
                const orgCustSnap = await db.collection("customers")
                    .where("org_id", "==", org.orgId)
                    .where("phone", "in", [from, from.replace(/\D/g, '')])
                    .limit(1)
                    .get();
                if (!orgCustSnap.empty) {
                    const cDoc = orgCustSnap.docs[0];
                    customerName = cDoc.data().name || `${cDoc.data().firstName || ''} ${cDoc.data().lastName || ''}`.trim() || null;
                    customerId = cDoc.id;
                }
            }

            if (!customerId) {
                const custSnap = await db.collection("customers").where("phone", "in", [from, from.replace(/\D/g, '')]).limit(1).get();
                if (!custSnap.empty) {
                    const cDoc = custSnap.docs[0];
                    customerName = cDoc.data().name || `${cDoc.data().firstName || ''} ${cDoc.data().lastName || ''}`.trim() || null;
                    customerId = cDoc.id;
                }
            }

            await db.collection("sms_messages").add({
                orgId: org?.orgId || 'default',
                sid: req.body.MessageSid || req.body.SmsSid || null,
                direction: 'inbound',
                from,
                to,
                body,
                customerPhone: from,
                customerName,
                customerId,
                status: 'received',
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                timestamp: new Date().toISOString()
            });
        } catch (logErr) {
            console.warn("[InboundSMS] Non-fatal error logging inbound SMS to Firestore:", (logErr as Error).message);
        }

        let replyText = "";
        let processedAsQuote = false;

        // Check if this customer has a pending quote
        if (org?.orgId) {
            const pendingQuote = await getPendingQuoteForPhone(from, org.orgId);
            if (pendingQuote) {
                console.log(`[InboundSMS] Pending quote found: ${pendingQuote.id} for phone ${from}`);
                const { handleQuoteCustomerResponse } = require("../email/quoteNotifications");
                const result = await handleQuoteCustomerResponse({
                    quoteId: pendingQuote.id,
                    customerEmailOrPhone: from,
                    senderName: pendingQuote.customer?.name || "Customer",
                    messageText: body,
                    channel: 'sms',
                    orgId: org.orgId
                });

                if (result.intent === "APPROVE" || result.intent === "CHANGE_REQUEST" || result.intent === "DECLINE") {
                    replyText = result.message;
                    processedAsQuote = true;
                    console.log(`[InboundSMS] Processed SMS as quote response: ${result.intent}`);
                }
            }
        }

        if (!processedAsQuote) {
            // 1. Analyze Intent (keyword-based, with optional AI enhancement)
            const analysis = await analyzeSMSIntent(body);
            console.log(`[InboundSMS] Intent: ${analysis.intent}, Org: ${org?.orgId || 'platform'}`);

            if (analysis.intent === "NEW_TICKET") {
                const ticketRef = await createTicketFromSMS(from, analysis.issueDescription || body, org?.orgId);
                // Generate token for SMS-created ticket
                let trackingInfo = '';
                try {
                    const token = await createAccessToken({
                        resourceType: 'ticket',
                        resourceId: ticketRef.id,
                        orgId: org?.orgId || '',
                        customerPhone: from,
                        permissions: ['view', 'reschedule'],
                        createdBy: 'system',
                        expiresInDays: 90,
                    });
                    trackingInfo = ` Your tracking code: ${token}. View status: https://dispatch-box.com/t/${token}`;
                } catch (e) {
                    console.warn('[InboundSMS] Token generation failed:', (e as Error).message);
                }
                replyText = `Thanks! We've created ticket #${ticketRef.id.substring(0, 8)} for your issue. A technician will be in touch shortly.${trackingInfo}`;
            } else if (analysis.intent === "STATUS_CHECK") {
                // Look up most recent ticket for this phone number
                const recentTicket = await findRecentTicket(from);
                if (recentTicket) {
                    replyText = `Your most recent ticket (#${recentTicket.id.substring(0, 8)}) is currently: ${recentTicket.data()?.status || 'PENDING'}. We'll update you when there's a change.`;
                } else {
                    replyText = "We couldn't find a recent ticket for your number. Please reply with details about your issue and we'll create one for you.";
                }
            } else if (analysis.intent === "CANCELLATION") {
                replyText = "We've received your cancellation request. A team member will review and confirm shortly.";
            } else if (analysis.intent === "QUOTE_APPROVAL") {
                const approvalResult = await handleQuoteApprovalViaSMS(from, org?.orgId);
                replyText = approvalResult.message;
            } else {
                const bizName = org?.orgName || "DispatchBox";
                replyText = `Thanks for contacting ${bizName}. Reply with details about your service needs and we'll create a ticket, or call us directly for urgent issues.`;
            }
        }

        // 2. Send Reply (pass orgId cleanly while sendSMS enforces A2P-approved sender)
        const replyFrom = org?.phoneNumber || TWILIO_PHONE_NUMBER;
        await sendSMS(from, replyText, { orgId: org?.orgId || null, fromNumber: replyFrom });

        // Return empty TwiML (we handle the reply ourselves)
        res.set("Content-Type", "text/xml");
        res.status(200).send("<Response></Response>");
    } catch (error) {
        console.error("[InboundSMS] Error processing SMS:", error);
        // Still return 200 with TwiML to prevent Twilio retry storms
        res.set("Content-Type", "text/xml");
        res.status(200).send("<Response><Message>Sorry, we encountered an error processing your message. Please try again or call us directly.</Message></Response>");
    }
});

async function findRecentTicket(phone: string) {
    const snapshot = await db.collection("tickets")
        .where("requestorPhone", "==", phone)
        .orderBy("createdAt", "desc")
        .limit(1)
        .get();
    return snapshot.empty ? null : snapshot.docs[0];
}

/**
 * Look up which organization owns a phone number used for SMS.
 * If the inbound SMS landed on the shared platform A2P number (or an orphan subscription),
 * resolve the customer's most recent outbound SMS thread so two-way replies route to the right company.
 */
async function getOrgForSMSNumber(calledNumber: string, callerPhone?: string): Promise<{ orgId: string; orgName: string; phoneNumber: string } | null> {
    if (!calledNumber) return null;
    try {
        const digits = calledNumber.replace(/\D/g, '');
        const approvedDigits = getApprovedA2pSmsNumber().replace(/\D/g, '');
        const isSharedApprovedNumber = Boolean(approvedDigits && digits.endsWith(approvedDigits.slice(-10)));

        const snapshot = await db.collection("org_texting_subscriptions")
            .where("status", "==", "active")
            .get();

        let matchedSub: { orgId: string; orgName: string; phoneNumber: string; orgExists: boolean } | null = null;
        for (const doc of snapshot.docs) {
            const data = doc.data();
            const subDigits = (data.phoneNumber || '').replace(/\D/g, '');
            if (subDigits && digits.endsWith(subDigits.slice(-10))) {
                const orgDoc = await db.collection("organizations").doc(doc.id).get();
                const orgName = orgDoc.exists ? (orgDoc.data()?.name || "our company") : "our company";
                matchedSub = { orgId: doc.id, orgName, phoneNumber: data.phoneNumber, orgExists: orgDoc.exists };
                break;
            }
        }

        if (matchedSub && matchedSub.orgExists && !isSharedApprovedNumber) {
            return { orgId: matchedSub.orgId, orgName: matchedSub.orgName, phoneNumber: matchedSub.phoneNumber };
        }

        // Resolve via caller's most recent outbound thread when hitting shared A2P fallback sender (or orphan sub)
        if (callerPhone) {
            const normalizedCaller = normalizePhoneToE164(callerPhone);
            const recentSnap = await db.collection("sms_messages")
                .where("customerPhone", "==", normalizedCaller)
                .limit(15)
                .get();
            const recentOutbound = recentSnap.docs
                .map((d) => d.data())
                .filter((m) => m.direction === 'outbound' && m.orgId && m.orgId !== 'default')
                .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))[0];
            if (recentOutbound?.orgId) {
                const orgDoc = await db.collection("organizations").doc(recentOutbound.orgId).get();
                if (orgDoc.exists) {
                    const orgName = orgDoc.data()?.name || "our company";
                    return { orgId: recentOutbound.orgId, orgName, phoneNumber: matchedSub?.phoneNumber || calledNumber };
                }
            }
        }

        if (matchedSub && matchedSub.orgExists) {
            return { orgId: matchedSub.orgId, orgName: matchedSub.orgName, phoneNumber: matchedSub.phoneNumber };
        }
    } catch (e) {
        console.warn("[InboundSMS] Error looking up org for number:", (e as Error).message);
    }
    return null;
}

async function getPendingQuoteForPhone(phone: string, orgId?: string): Promise<any | null> {
    const customersRef = db.collection("customers");
    let customerQuery = customersRef.where("phone", "==", phone);
    if (orgId) {
        customerQuery = customerQuery.where("org_id", "==", orgId);
    }
    const snap = await customerQuery.get();
    if (snap.empty) {
        // Fallback to legacy organizationId field
        let legacyQuery = customersRef.where("phone", "==", phone);
        if (orgId) {
            legacyQuery = legacyQuery.where("organizationId", "==", orgId);
        }
        const legacySnap = await legacyQuery.get();
        if (legacySnap.empty) return null;
        return getPendingQuoteForCustomer(legacySnap.docs[0].id);
    }
    return getPendingQuoteForCustomer(snap.docs[0].id);
}

async function getPendingQuoteForCustomer(customerId: string): Promise<any | null> {
    const quotesSnap = await db.collection("quotes")
        .where("customer_id", "==", customerId)
        .get();

    if (quotesSnap.empty) return null;

    // Sort quotes to find the latest sent/viewed/tech_review quote
    const pendingQuotes = quotesSnap.docs
        .map(d => ({ id: d.id, ...d.data() } as any))
        .filter(q => q.status === "sent" || q.status === "viewed" || q.status === "tech_review")
        .sort((a, b) => {
            const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return tB - tA; // latest first
        });

    return pendingQuotes.length > 0 ? pendingQuotes[0] : null;
}

/**
 * Handle quote approval from an inbound SMS
 */
async function handleQuoteApprovalViaSMS(phone: string, orgId?: string): Promise<{ success: boolean; message: string }> {
    const customersRef = db.collection("customers");
    let customerQuery = customersRef.where("phone", "==", phone);
    if (orgId) {
        customerQuery = customerQuery.where("organizationId", "==", orgId);
    }
    const snapshot = await customerQuery.get();

    if (snapshot.empty) {
        return { success: false, message: "We couldn't find a matching customer account to approve a quote. Please contact support." };
    }

    const customerDoc = snapshot.docs[0];
    const customerId = customerDoc.id;

    // Find quotes for this customer
    const quotesSnapshot = await db.collection("quotes")
        .where("customer_id", "==", customerId)
        .get();

    if (quotesSnapshot.empty) {
        return { success: false, message: "We couldn't find any pending quotes to approve." };
    }

    // Filter in memory to avoid needing a complex composite index on the fly
    const pendingQuotes = quotesSnapshot.docs
        .map(d => ({ id: d.id, ...d.data() } as any))
        .filter(q => q.status === "sent" || q.status === "viewed" || q.status === "quote_pending")
        .sort((a, b) => {
            const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
            const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
            return tB - tA; // descending
        });

    if (pendingQuotes.length === 0) {
        return { success: false, message: "We couldn't find any pending quotes to approve." };
    }

    const quoteToApprove = pendingQuotes[0];

    try {
        const quoteRef = db.collection("quotes").doc(quoteToApprove.id);

        await quoteRef.update({
            status: 'approved',
            approvedAt: admin.firestore.FieldValue.serverTimestamp(),
            'agreement.customerSignature': {
                dataUrl: 'sms_approval',
                signedAt: admin.firestore.FieldValue.serverTimestamp(),
                signerName: customerDoc.data().name || 'SMS User',
                ipAddress: 'SMS Approval'
            },
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Update the associated job to unscheduled
        if (quoteToApprove.job_id) {
            await db.collection("jobs").doc(quoteToApprove.job_id).update({
                status: 'pending',
                active_quote_id: quoteToApprove.id,
                deposit_required: quoteToApprove.agreement?.requiresDeposit || false,
                deposit_amount: quoteToApprove.agreement?.depositAmount || 0,
                deposit_paid: quoteToApprove.agreement?.depositPaid || false
            });

            // Log communication
            await db.collection("communications").add({
                org_id: quoteToApprove.org_id || orgId || 'unknown',
                customer_id: customerId,
                job_id: quoteToApprove.job_id,
                quote_id: quoteToApprove.id,
                type: "internal_note",
                content: `Quote ${quoteToApprove.quoteNumber || quoteToApprove.id} approved via SMS response from customer.`,
                status: "sent",
                timestamp: admin.firestore.FieldValue.serverTimestamp(),
                createdBy: "system"
            });
        }

        return {
            success: true,
            message: `Thank you! Your quote ${quoteToApprove.quoteNumber ? '#' + quoteToApprove.quoteNumber : ''} has been approved. We'll be in touch to schedule your service.`
        };
    } catch (e) {
        console.error("[InboundSMS] Error approving quote:", e);
        return { success: false, message: "There was an error approving your quote. Please call us to confirm." };
    }
}

async function createTicketFromSMS(phone: string, description: string, orgId?: string) {
    const customersRef = db.collection("customers");
    let customerQuery = customersRef.where("phone", "==", phone);
    if (orgId) {
        customerQuery = customerQuery.where("organizationId", "==", orgId);
    }
    const snapshot = await customerQuery.limit(1).get();

    let customerRef;
    let customerName = "Unknown SMS User";
    let customerId: string | null = null;
    let customerAddress = "";

    if (!snapshot.empty) {
        customerRef = snapshot.docs[0].ref;
        const custData = snapshot.docs[0].data();
        customerName = custData.name || "Unknown SMS User";
        customerAddress = custData.address || "";
        customerId = snapshot.docs[0].id;
    } else {
        const newCustData: any = {
            phone,
            name: "Unknown SMS User",
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            type: "LEAD"
        };
        if (orgId) {
            newCustData.organizationId = orgId;
        }
        customerRef = await customersRef.add(newCustData);
        customerId = customerRef.id;
    }

    // 1. Create the ticket (audit trail)
    const ticketData: any = {
        requestorPhone: phone,
        customerRef,
        description,
        source: "SMS",
        status: "PENDING",
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    };

    if (orgId) {
        ticketData.organizationId = orgId;
    }

    const ticketRef = await db.collection("tickets").add(ticketData);
    console.log(`[InboundSMS] Created ticket ${ticketRef.id} from SMS by ${phone}`);

    // 2. Create a job so dispatchers see it in the Job Intake Dashboard
    const jobData: any = {
        status: "pending",
        priority: "medium",
        customer: {
            name: customerName,
            phone: phone,
            address: customerAddress
        },
        request: {
            description: description,
            photos: [],
            availability: [],
            source: "sms"
        },
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        ticketId: ticketRef.id
    };

    if (orgId) {
        jobData.org_id = orgId;
    }
    if (customerId) {
        jobData.customer_id = customerId;
    }

    const jobRef = await db.collection("jobs").add(jobData);
    console.log(`[InboundSMS] Created job ${jobRef.id} linked to ticket ${ticketRef.id}`);

    // Link the job back to the ticket
    await ticketRef.update({ autoJobId: jobRef.id });

    // 3. If org has autoQuoteEnabled, trigger AI quote generation
    if (orgId) {
        try {
            const orgDoc = await db.collection("organizations").doc(orgId).get();
            const orgData = orgDoc.exists ? orgDoc.data() : undefined;
            if (orgDoc.exists && isAutoQuoteDraftEnabled(orgData)) {
                const fullAutoQuote = isFullQuoteAutomationEnabled(orgData);
                const { autoCreateJobAndQuote } = require("../portal");
                const result = await autoCreateJobAndQuote(orgId, ticketRef.id, {
                    customerName,
                    customerPhone: phone,
                    customerEmail: "",
                    address: customerAddress,
                    description,
                    urgency: "normal",
                    customerId,
                    photoUrls: [],
                });
                console.log(`[InboundSMS] Auto-quote triggered for ticket ${ticketRef.id}, quoteId: ${result.quoteId}`);

                const allowAutoSend = shouldAutoSendQuote({
                    fullAutoQuote,
                    outOfScope: result.scopeReview?.outOfScope,
                });

                if (!allowAutoSend) {
                    console.log(`[InboundSMS] Quote ${result.quoteId || "none"} held in draft for dispatcher/tech review (fullAuto=${fullAutoQuote}, outOfScope=${Boolean(result.scopeReview?.outOfScope)})`);
                } else if (result.quoteId) {
                    try {
                        const { dispatchAutoApprovedQuote } = require("../email/quoteNotifications");
                        const dispatchRes = await dispatchAutoApprovedQuote({
                            orgId,
                            quoteId: result.quoteId,
                            jobId: result.jobId,
                            customerName,
                            customerPhone: phone,
                            preferredChannel: "sms",
                        });
                        console.log(`[InboundSMS] Full auto-quote dispatched (${dispatchRes?.sentVia || "none"}) to ${phone} for quote ${result.quoteId}`);
                    } catch (smsErr) {
                        console.warn("[InboundSMS] Quote SMS failed:", (smsErr as Error).message);
                    }
                }
            }
        } catch (quoteErr) {
            console.warn("[InboundSMS] Auto-quote failed (non-fatal):", (quoteErr as Error).message);
        }
    }

    return ticketRef;
}

/**
 * Normalize a phone number to E.164 format for Twilio.
 */
function normalizePhoneToE164(phone: string): string {
    const hasPlus = phone.startsWith('+');
    const digits = phone.replace(/\D/g, '');
    if (hasPlus && digits.length >= 11) return `+${digits}`;
    if (digits.length === 10) return `+1${digits}`;
    if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
    return hasPlus ? `+${digits}` : `+${digits}`;
}

export interface SendSMSOptions {
    orgId?: string | null;
    fromNumber?: string | null;
    customerId?: string | null;
    customerName?: string | null;
    jobId?: string | null;
    quoteId?: string | null;
    quoteNumber?: string | null;
    subPerMessageRate?: number;
}

export async function sendSMS(
    to: string,
    body: string,
    orgIdOrOptions?: string | SendSMSOptions | null,
    fromNumberOverride?: string | null
): Promise<{ success: boolean; sid?: string; from?: string }> {
    if (!to || !body) {
        console.warn("[InboundSMS] Missing recipient or body. Skipping SMS send.");
        return { success: false };
    }

    let orgId: string | null = null;
    let fromNumber: string | null = null;
    let customerId: string | null = null;
    let customerName: string | null = null;
    let jobId: string | null = null;
    let quoteId: string | null = null;
    let quoteNumber: string | null = null;
    let subPerMessageRate: number = 0;

    if (typeof orgIdOrOptions === 'object' && orgIdOrOptions !== null) {
        orgId = orgIdOrOptions.orgId || null;
        fromNumber = orgIdOrOptions.fromNumber || null;
        customerId = orgIdOrOptions.customerId || null;
        customerName = orgIdOrOptions.customerName || null;
        jobId = orgIdOrOptions.jobId || null;
        quoteId = orgIdOrOptions.quoteId || null;
        quoteNumber = orgIdOrOptions.quoteNumber || null;
        subPerMessageRate = orgIdOrOptions.subPerMessageRate || 0;
    } else if (typeof orgIdOrOptions === 'string') {
        if (orgIdOrOptions.startsWith('+') || orgIdOrOptions.startsWith('(') || /^\d{10,11}$/.test(orgIdOrOptions)) {
            fromNumber = orgIdOrOptions;
        } else {
            orgId = orgIdOrOptions;
            fromNumber = fromNumberOverride || null;
        }
    }

    // Check org subscription for billing rate, requested number, and whether its own dedicated number has A2P approval
    let orgHasDedicatedApprovedSms = false;
    if (orgId) {
        try {
            const subDoc = await db.collection("org_texting_subscriptions").doc(orgId).get();
            if (subDoc.exists && subDoc.data()?.status === "active") {
                const subData = subDoc.data()!;
                if (!fromNumber) {
                    fromNumber = subData.phoneNumber || null;
                }
                subPerMessageRate = subData.perMessageOverageRate || 0.05;
                orgHasDedicatedApprovedSms = subData.a2pDedicatedApproved === true;
            }
        } catch (e) {
            console.warn("[InboundSMS] Error checking org subscription phone number:", (e as Error).message);
        }
    }

    const requestedSender = fromNumber ? normalizePhoneToE164(fromNumber) : (TWILIO_PHONE_NUMBER ? normalizePhoneToE164(TWILIO_PHONE_NUMBER) : null);
    // Route outbound SMS through the A2P-verified sender unless the org has dedicated A2P approval
    const senderNumber = resolveOutboundSmsSender({
        requestedFrom: requestedSender,
        orgHasDedicatedApprovedSms,
    });
    const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID || "MGd2bbaa7d8acb6e34baa6f5b63f63c49b";

    if (!twilioClient) {
        console.warn("[InboundSMS] Twilio not configured. Skipping SMS send.");
        return { success: false };
    }

    try {
        const normalizedTo = normalizePhoneToE164(to);
        const messagePayload: any = {
            body,
            to: normalizedTo,
            from: senderNumber
        };
        if (messagingServiceSid) {
            messagePayload.messagingServiceSid = messagingServiceSid;
        }
        if (WEBHOOK_BASE_URL && !WEBHOOK_BASE_URL.includes("undefined")) {
            messagePayload.statusCallback = `${WEBHOOK_BASE_URL}/handleSMSStatusCallback`;
        }

        const result = await twilioClient.messages.create(messagePayload);
        console.log(`[InboundSMS] SMS sent to ${normalizedTo} from ${senderNumber} (requested=${requestedSender || 'default'}) via MessagingService ${messagingServiceSid}, SID: ${result.sid}`);

        // Save record to sms_messages collection for text history
        try {
            let targetOrgId = orgId;

            if (!targetOrgId && (requestedSender || senderNumber)) {
                const orgLookup = await getOrgForSMSNumber(requestedSender || senderNumber);
                if (orgLookup?.orgId) targetOrgId = orgLookup.orgId;
            }

            // Customer lookup for metadata if not provided
            if (!customerName || !customerId || !targetOrgId) {
                const custSnap = await db.collection("customers").where("phone", "in", [to, normalizedTo, to.replace(/\D/g, '')]).limit(1).get();
                if (!custSnap.empty) {
                    const cDoc = custSnap.docs[0];
                    if (!customerName) customerName = cDoc.data().name || `${cDoc.data().firstName || ''} ${cDoc.data().lastName || ''}`.trim() || null;
                    if (!customerId) customerId = cDoc.id;
                    if (!targetOrgId) targetOrgId = cDoc.data().org_id || cDoc.data().organizationId;
                }
            }

            await db.collection("sms_messages").add({
                orgId: targetOrgId || 'default',
                sid: result.sid,
                direction: 'outbound',
                from: senderNumber,
                requestedFrom: requestedSender || null,
                to: normalizedTo,
                body,
                customerPhone: normalizedTo,
                customerName: customerName || null,
                customerId: customerId || null,
                jobId: jobId || null,
                quoteId: quoteId || null,
                quoteNumber: quoteNumber || null,
                status: result.status || 'queued',
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                timestamp: new Date().toISOString()
            });

            // Log usage for billing
            if (targetOrgId) {
                try {
                    const { logTextingUsage } = require("../textingService");
                    await logTextingUsage(targetOrgId, "sent", subPerMessageRate);
                } catch (uErr) {
                    // non-fatal
                }
            }
        } catch (logErr) {
            console.warn("[InboundSMS] Non-fatal error logging message to Firestore:", (logErr as Error).message);
        }

        return { success: true, sid: result.sid, from: senderNumber };
    } catch (e) {
        console.error(`[InboundSMS] Failed to send SMS to ${to}:`, (e as Error).message);
        throw e;
    }
}

const SMS_STATUS_RANK: Record<string, number> = {
    queued: 1,
    accepted: 1,
    scheduled: 1,
    sending: 2,
    sent: 3,
    delivered: 4,
    undelivered: 4,
    failed: 4,
    canceled: 4,
};

/**
 * Twilio delivery status callback webhook — keeps sms_messages and quote.deliveryLog
 * accurate with real carrier status (delivered, undelivered, failed, 30007, 30034, etc.).
 */
export const handleSMSStatusCallback = functions.https.onRequest(async (req, res) => {
    const { MessageSid, MessageStatus, ErrorCode, ErrorMessage } = req.body || {};
    if (!MessageSid || !MessageStatus) {
        res.status(200).send("OK");
        return;
    }

    const rawStatus = String(MessageStatus).toLowerCase();
    const mappedQuoteStatus: "sent" | "delivered" | "failed" | "undelivered" =
        rawStatus === "delivered"
            ? "delivered"
            : rawStatus === "undelivered"
                ? "undelivered"
                : rawStatus === "failed" || rawStatus === "canceled"
                    ? "failed"
                    : "sent";

    try {
        const msgSnap = await db.collection("sms_messages").where("sid", "==", MessageSid).limit(1).get();
        let linkedQuoteId: string | null = null;
        let msgBody = "";
        if (!msgSnap.empty) {
            const msgDoc = msgSnap.docs[0];
            const currentStatus = String(msgDoc.data().status || "").toLowerCase();
            linkedQuoteId = msgDoc.data().quoteId || null;
            msgBody = String(msgDoc.data().body || "");
            // Ignore late/out-of-order Twilio status webhooks (e.g., cold-started 'queued' finishing after 'delivered')
            if ((SMS_STATUS_RANK[rawStatus] || 0) >= (SMS_STATUS_RANK[currentStatus] || 0)) {
                await msgDoc.ref.update({
                    status: rawStatus,
                    errorCode: ErrorCode ? String(ErrorCode) : null,
                    errorMessage: ErrorMessage || null,
                    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
                });
            }
        }

        if (linkedQuoteId && (rawStatus === "delivered" || mappedQuoteStatus === "failed" || mappedQuoteStatus === "undelivered")) {
            const syncQuoteLog = async (): Promise<boolean> => {
                const quoteRef = db.collection("quotes").doc(linkedQuoteId!);
                const quoteSnap = await quoteRef.get();
                if (!quoteSnap.exists) return true;
                const deliveryLog: any[] = Array.isArray(quoteSnap.data()?.deliveryLog) ? quoteSnap.data()!.deliveryLog : [];
                let matched = false;
                const updatedLog = deliveryLog.map((entry: any) => {
                    if (entry?.sid === MessageSid) {
                        matched = true;
                        const isCarrierWebAppFilter = String(ErrorCode || "") === "30007" && msgBody.includes(".web.app");
                        const failureDetail = isCarrierWebAppFilter
                            ? `Twilio error 30007: Carrier rejected .web.app URL (${ErrorMessage || "Carrier violation"}). Production sends via dispatch-box.com cleanly; for Sandbox SMS, connect a custom subdomain (e.g. sb.dispatch-box.com) or verify your portal domain.`
                            : ErrorCode
                                ? `Twilio error ${ErrorCode}: ${ErrorMessage || "Carrier rejected message"}`
                                : (ErrorMessage || entry.details);
                        return {
                            ...entry,
                            status: mappedQuoteStatus,
                            ...(ErrorCode ? { errorCode: String(ErrorCode) } : {}),
                            ...(ErrorMessage ? { errorMessage: ErrorMessage } : {}),
                            ...(mappedQuoteStatus === "delivered"
                                ? { deliveredAt: new Date().toISOString() }
                                : { details: failureDetail }),
                        };
                    }
                    return entry;
                });
                if (matched) {
                    await quoteRef.update({ deliveryLog: updatedLog });
                }
                return matched;
            };

            const synced = await syncQuoteLog();
            if (!synced) {
                // Client dispatchQuoteDelivery may still be committing deliveryLog right after sendDirectSMS returns
                await new Promise((r) => setTimeout(r, 1500));
                await syncQuoteLog();
            }
        }
    } catch (err) {
        console.error("[SMSStatusCallback] Error updating SMS status:", err);
    }

    res.status(200).send("OK");
});

/**
 * Direct SMS send callable from the Web App Texting Hub & Quote Dispatcher
 */
export const sendDirectSMS = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { to, body, orgId, customerId, customerName, jobId, quoteNumber, quoteId, total, accessToken, isRevision, baseUrl, presentationMode, messageDetailMode } = data;

    if (!to || !orgId || (!body && !quoteId)) {
        throw new functions.https.HttpsError("invalid-argument", "Missing to, orgId, or message body/quoteId");
    }

    try {
        // Look up org phone number and prepare branded token link if sending a quote SMS
        const [subDoc, orgDoc, quoteDoc] = await Promise.all([
            db.collection("org_texting_subscriptions").doc(orgId).get(),
            quoteId && !body ? db.collection("organizations").doc(orgId).get() : Promise.resolve(null),
            quoteId && !body ? db.collection("quotes").doc(quoteId).get() : Promise.resolve(null),
        ]);
        const senderNumber = subDoc.data()?.phoneNumber || TWILIO_PHONE_NUMBER;
        const normalizedTo = normalizePhoneToE164(to);

        let finalBody = body;
        let resolvedQuoteUrl: string | undefined;
        let resolvedToken: string | undefined;

        if (!finalBody && quoteId) {
            const quoteData = quoteDoc && quoteDoc.exists ? quoteDoc.data() : null;
            const orgData = orgDoc && orgDoc.exists ? orgDoc.data() : null;
            const orgName = orgData?.branding?.companyName || orgData?.name || "DispatchBox";

            resolvedToken = accessToken || quoteData?.accessToken;
            if (resolvedToken) {
                const tokDoc = await db.collection("access_tokens").doc(String(resolvedToken)).get();
                const tokData = tokDoc.exists ? tokDoc.data() : null;
                const expired = tokData?.expiresAt?.toDate ? tokData.expiresAt.toDate() <= new Date() : false;
                if (!tokDoc.exists || tokData?.status !== "active" || tokData?.resourceId !== quoteId || expired) {
                    resolvedToken = undefined;
                }
            }

            if (!resolvedToken) {
                resolvedToken = await createAccessToken({
                    resourceType: "quote",
                    resourceId: quoteId,
                    orgId,
                    customerPhone: normalizedTo,
                    customerEmail: quoteData?.customer?.email || undefined,
                    customerName: customerName || quoteData?.customer?.name || "Customer",
                    permissions: ["view", "approve", "decline"],
                    createdBy: "technician",
                    expiresInDays: 90,
                });
            }

            const defaultBaseOrigin = normalizeCustomerBaseUrl(baseUrl || APP_URL, IS_SANDBOX_PROJECT);
            const baseOrigin = resolveOrgCustomerBaseUrl(orgData, defaultBaseOrigin, GCLOUD_PROJECT_ID);
            const resolvedPresentationMode = presentationMode || quoteData?.presentationMode || orgData?.settings?.defaultQuotePresentationMode || "detailed";
            const resolvedMessageDetailMode = messageDetailMode || quoteData?.messageDetailMode || orgData?.settings?.defaultQuoteMessageDetailMode || "link_only";
            resolvedQuoteUrl = `${baseOrigin}/t/${resolvedToken}`;
            finalBody = buildQuoteSmsBody({
                orgName,
                quoteNumber: quoteNumber || quoteData?.quoteNumber,
                total: typeof total === "number" ? total : quoteData?.total,
                quoteUrl: resolvedQuoteUrl,
                isRevision: Boolean(isRevision),
                quote: quoteData,
                presentationMode: resolvedPresentationMode,
                messageDetailMode: resolvedMessageDetailMode,
            });
        }

        const result = await sendSMS(normalizedTo, finalBody, {
            orgId,
            fromNumber: senderNumber,
            customerId,
            customerName,
            jobId,
            quoteId,
            quoteNumber
        });

        console.log(`[sendDirectSMS] Sent direct SMS to ${normalizedTo} (Org: ${orgId}, Customer: ${customerName || customerId}, Job: ${jobId || quoteNumber})`);

        return {
            success: true,
            to: normalizedTo,
            from: result.from || getApprovedA2pSmsNumber(),
            body: finalBody,
            sid: result.sid,
            ...(resolvedQuoteUrl ? { quoteUrl: resolvedQuoteUrl } : {}),
            ...(resolvedToken ? { accessToken: resolvedToken } : {}),
        };
    } catch (error) {
        console.error("[sendDirectSMS] Error sending direct SMS:", error);
        throw new functions.https.HttpsError("internal", (error as Error).message);
    }
});

/**
 * Daily background job to clean up SMS messages older than the organization's retention policy.
 * Runs daily at 03:00 AM UTC.
 */
export const cleanupExpiredSmsMessages = functions.pubsub
    .schedule("0 3 * * *")
    .timeZone("UTC")
    .onRun(async (context) => {
        console.log("[Retention] Starting daily SMS history retention cleanup...");
        try {
            const orgsSnap = await db.collection("organizations").get();
            const now = Date.now();
            let totalPurged = 0;

            for (const orgDoc of orgsSnap.docs) {
                const data = orgDoc.data();
                // Check retention configuration: default is 365 days (1 year). 0 means keep forever.
                const retentionDays = data.smsAutomation?.retentionDays !== undefined
                    ? data.smsAutomation.retentionDays
                    : 365;

                if (retentionDays > 0) {
                    const cutoffDate = new Date(now - retentionDays * 24 * 60 * 60 * 1000);
                    const expiredSnap = await db.collection("sms_messages")
                        .where("orgId", "==", orgDoc.id)
                        .where("createdAt", "<", cutoffDate)
                        .limit(500)
                        .get();

                    if (!expiredSnap.empty) {
                        const batch = db.batch();
                        expiredSnap.docs.forEach(doc => batch.delete(doc.ref));
                        await batch.commit();
                        totalPurged += expiredSnap.size;
                        console.log(`[Retention] Purged ${expiredSnap.size} expired SMS messages for org ${orgDoc.id} (Retention window: ${retentionDays} days)`);
                    }
                }
            }

            console.log(`[Retention] Finished cleanup. Total purged messages: ${totalPurged}`);
        } catch (err) {
            console.error("[Retention] Error running SMS retention cleanup:", err);
        }
    });
