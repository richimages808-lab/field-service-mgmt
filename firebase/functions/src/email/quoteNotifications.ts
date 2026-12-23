import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as sgMail from "@sendgrid/mail";
import { createAccessToken } from "../accessTokens";
import { resolveOrgCustomerBaseUrl, resolveOrgFromEmail } from "../customDomainHelper";
import { autoCreateJobAndQuote } from "../portal";
import { getFlashModel } from "../ai/aiConfig";
import { handleQuoteApproved } from "../workflow/quoteApproval";
import {
    buildCustomerQuoteBreakdown,
    buildQuoteSmsBody,
    CustomerQuoteBreakdown,
    formatCustomerScopeOfWork,
    getQuoteModificationSummary,
    isAutoQuoteDraftEnabled,
    isFullQuoteAutomationEnabled,
    normalizeCustomerBaseUrl,
    normalizeQuoteMessageDetailMode,
    normalizeQuotePresentationMode,
    shouldAutoSendQuote,
    QuoteModificationSummary,
} from "../twilio/voiceConfig";
import { computeLaborDurationMinutes, mergeRefinedLineItems } from "../ai/quoteRefinement";
import {
    renderEmailLayout,
    renderEmailButton,
    renderTrackingCodeBlock,
    renderStepTimeline
} from "./emailTemplate";

// Initialize Firebase Admin if not already initialized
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
const APP_BASE_URL = "https://dispatch-box.com";

/**
 * Dynamically resolves the base URL for customer links.
 * Prioritizes client-provided origin (normalizing prod .web.app to dispatch-box.com),
 * then sandbox project detection, then defaults to production.
 */
export function getAppBaseUrl(overrideUrl?: string): string {
    const projectId = process.env.GCLOUD_PROJECT ||
        (process.env.FIREBASE_CONFIG ? JSON.parse(process.env.FIREBASE_CONFIG).projectId : "");
    const isSandbox = projectId === "dispatch-box-sb" || Boolean(projectId && projectId.includes("-sb"));
    if (overrideUrl && typeof overrideUrl === "string" && overrideUrl.startsWith("http")) {
        return normalizeCustomerBaseUrl(overrideUrl, isSandbox);
    }
    if (isSandbox) {
        return (process.env.SANDBOX_APP_URL || "https://dispatch-box-sb.web.app").replace(/\/+$/, "");
    }
    return process.env.APP_BASE_URL || APP_BASE_URL;
}

// ============================================
// HELPER: CLEAN TICKET DESCRIPTION
// ============================================
function cleanTicketDescription(desc: string): string {
    const rawDesc = desc || '';
    const descLines = rawDesc.split('\n');
    let cleanDescription = rawDesc;
    const prefixEnd = descLines.findIndex((line: string) => line.trim() === '');
    if (prefixEnd >= 0 && prefixEnd < descLines.length - 1) {
        cleanDescription = descLines.slice(prefixEnd + 1).join('\n').trim() || rawDesc;
    }
    return cleanDescription;
}

// ============================================
// HELPER: SEND EMAIL WITH LOGGING
// ============================================

interface EmailLogContext {
    orgId?: string;          // If provided, email is stored in org inbox
    emailType?: string;      // e.g., "quote_notification", "ticket_confirmation"
    replyTo?: string;        // Reply-to address for routing replies back through the system
}

export async function sendEmailWithLog(
    to: string,
    subject: string,
    html: string,
    text: string,
    fromEmail: string = FROM_EMAIL,
    fromName: string = "DispatchBox",
    context?: EmailLogContext
): Promise<boolean> {
    if (!SENDGRID_API_KEY) {
        console.warn("SendGrid API Key not set. Logging email instead.");
        await db.collection("email_logs").add({
            to,
            from: fromEmail,
            fromName,
            subject,
            status: "skipped_no_api_key",
            type: context?.emailType || "quote_notification",
            orgId: context?.orgId || null,
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        return false;
    }

    // Check suppression list
    try {
        const { isEmailSuppressed } = require("./webhooks");
        if (await isEmailSuppressed(to)) {
            console.warn(`[QuoteEmail] Skipping suppressed address: ${to}`);
            await db.collection("email_logs").add({
                to,
                from: fromEmail,
                fromName,
                subject,
                status: "skipped_suppressed",
                type: context?.emailType || "quote_notification",
                orgId: context?.orgId || null,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });
            return false;
        }
    } catch (e) {
        console.warn("[QuoteEmail] Suppression check failed (non-fatal):", (e as Error).message);
    }

    try {
        const [sgRes] = await sgMail.send({
            to,
            from: { email: fromEmail, name: fromName },
            ...(context?.replyTo ? { replyTo: { email: context.replyTo, name: fromName } } : {}),
            subject,
            html,
            text
        });
        const sendgridMessageId = sgRes?.headers?.["x-message-id"] || sgRes?.headers?.["X-Message-Id"] || null;

        // Log successful send (enriched for customer history)
        await db.collection("email_logs").add({
            to,
            from: fromEmail,
            fromName,
            subject,
            htmlBody: (html || '').substring(0, 50000),
            status: "sent",
            type: context?.emailType || "quote_notification",
            orgId: context?.orgId || null,
            direction: "outbound",
            ...(sendgridMessageId ? { sendgridMessageId } : {}),
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Store in org inbox for the Email page
        if (context?.orgId) {
            try {
                await db.collection(`organizations/${context.orgId}/emails`).add({
                    from: fromEmail,
                    fromName: fromName,
                    to,
                    subject,
                    textBody: (text || '').substring(0, 50000),
                    htmlBody: (html || '').substring(0, 100000),
                    mailbox: 'primary',
                    sourceAlias: null,
                    ticketId: null,
                    read: true,
                    starred: false,
                    archived: false,
                    direction: 'outbound',
                    intent: null,
                    emailType: context.emailType || 'automated',
                    receivedAt: admin.firestore.FieldValue.serverTimestamp(),
                    createdAt: admin.firestore.FieldValue.serverTimestamp(),
                });
            } catch (storeErr) {
                console.error("Failed to store email in org inbox (non-fatal):", storeErr);
            }
        }

        console.log(`[QuoteEmail] Sent to ${to}: ${subject}`);
        return true;
    } catch (error) {
        console.error("[QuoteEmail] Error sending email:", error);
        await db.collection("email_logs").add({
            to,
            from: fromEmail,
            fromName,
            subject,
            status: "failed",
            type: context?.emailType || "quote_notification",
            orgId: context?.orgId || null,
            error: (error as Error).message,
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        return false;
    }
}

// ============================================
// HELPER: GET ORG BRANDING
// ============================================

async function getOrgBranding(orgId: string) {
    try {
        const orgDoc = await db.collection("organizations").doc(orgId).get();
        if (!orgDoc.exists) return null;
        const data = orgDoc.data()!;
        const emailPrefix = data.inboundEmail?.prefix || '';
        const orgFromEmail = resolveOrgFromEmail({
            emailPrefix,
            outboundEmail: data.outboundEmail,
            customDomainConfig: data.customDomainConfig,
            customDomain: data.customDomain,
            defaultFromEmail: FROM_EMAIL,
        });
        const projectId =
            process.env.GCLOUD_PROJECT ||
            (process.env.FIREBASE_CONFIG ? JSON.parse(process.env.FIREBASE_CONFIG).projectId : "");
        return {
            companyName: data.branding?.companyName || data.name || "DispatchBox",
            primaryColor: data.branding?.primaryColor || "#2563eb",
            logoUrl: data.branding?.logoUrl || "",
            fromEmail: orgFromEmail,
            fromName: data.outboundEmail?.fromName || data.name || "DispatchBox",
            emailPrefix,
            phone: data.phone || data.contactPhone || data.branding?.phone || "",
            address: data.address || data.branding?.address || "",
            website: data.branding?.socialLinks?.website || data.website || "",
            timezone: data.settings?.timezone || "Pacific/Honolulu",
            defaultQuotePresentationMode: normalizeQuotePresentationMode(data.settings?.defaultQuotePresentationMode),
            defaultQuoteMessageDetailMode: normalizeQuoteMessageDetailMode(data.settings?.defaultQuoteMessageDetailMode),
            customerBaseUrl: resolveOrgCustomerBaseUrl(data, getAppBaseUrl(), projectId),
        };
    } catch {
        return null;
    }
}

// ============================================
// HELPER: GET TECH EMAIL FOR ORG
// ============================================

async function getOrgOwnerEmail(orgId: string): Promise<string | null> {
    // Try to find the org owner/admin
    const usersSnap = await db.collection("users")
        .where("org_id", "==", orgId)
        .where("role", "in", ["owner", "admin", "dispatcher"])
        .limit(1)
        .get();

    if (!usersSnap.empty) {
        return usersSnap.docs[0].data().email || null;
    }

    // Fallback: check the org document for a contact email
    const orgDoc = await db.collection("organizations").doc(orgId).get();
    if (orgDoc.exists) {
        const data = orgDoc.data()!;
        return data.contactEmail || data.outboundEmail?.fromEmail || data.inboundEmail?.forwardTo || null;
    }

    return null;
}

// ============================================
// UNIFIED CUSTOMER RESPONSE HANDLER
// ============================================

export async function handleQuoteCustomerResponse(params: {
    quoteId: string;
    customerEmailOrPhone: string;
    senderName: string;
    messageText: string;
    channel: "email" | "sms" | "voice";
    orgId: string;
    subject?: string;
}): Promise<{ success: boolean; intent: string; message: string }> {
    const { quoteId, customerEmailOrPhone, senderName, messageText, channel, orgId, subject } = params;

    console.log(`[QuoteCustomerResponse] Handling response for quote ${quoteId} via ${channel} from ${customerEmailOrPhone} (${senderName})`);

    const quoteRef = db.collection("quotes").doc(quoteId);
    const quoteSnap = await quoteRef.get();

    if (!quoteSnap.exists) {
        console.error(`[QuoteCustomerResponse] Quote ${quoteId} not found`);
        return { success: false, intent: "UNKNOWN", message: "Quote not found" };
    }

    const quote = quoteSnap.data()!;

    // 1. Classify customer response using Gemini 3.8 Flash
    const { getSyncFlashModel } = require("../ai/aiConfig");
    const model = getSyncFlashModel('gemini-3.8-flash');

    const prompt = `You are an AI assistant for a Field Service Management system.
Analyze the following message from a customer responding to a service quote:
Message: "${messageText}"

Classify their intent into one of the following categories:
- APPROVE: Customer accepts, approves, signing, or agrees to the quote (e.g. "I approve", "go ahead", "sounds good", "looks great let's schedule").
- CHANGE_REQUEST: Customer requests changes, modifications, pricing adjustments, removals, additions, or different scope of work (e.g. "can we only replace the piping for one thing", "remove the sinks", "is there a cheaper option", "change it to faucet only").
- DECLINE: Customer explicitly rejects, declines, or cancels the quote (e.g. "I decline", "too expensive, not interested", "no thank you", "cancel the quote").
- OTHER_MESSAGE: General question, inquiry, checking availability, or other reply that is not a clear approval, decline, or change request.

Also, extract a clean, concise summary (1-2 sentences maximum) of their request or feedback. Do not include signatures or headers.

Respond strictly in JSON format (do not include markdown code block formatting like \`\`\`json):
{
  "intent": "APPROVE" | "CHANGE_REQUEST" | "DECLINE" | "OTHER_MESSAGE",
  "cleanSummary": "Concise summary of their response"
}
`;

    let intent = "OTHER_MESSAGE";
    let cleanSummary = messageText;

    try {
        const result = await model.generateContent(prompt);
        const text = result.response.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
        const jsonString = text.replace(/```json/g, "").replace(/```/g, "").trim();
        const parsed = JSON.parse(jsonString);

        intent = parsed.intent || "OTHER_MESSAGE";
        cleanSummary = parsed.cleanSummary || messageText;
        console.log(`[QuoteCustomerResponse] Classified intent: ${intent}, Summary: "${cleanSummary}"`);
    } catch (e) {
        console.error("[QuoteCustomerResponse] Failed to classify response with AI:", e);
        // Basic fallback
        const lower = messageText.toLowerCase();
        if (lower.includes("approve") || lower.includes("accept") || lower.includes("sounds good") || lower.includes("go ahead")) {
            intent = "APPROVE";
        } else if (lower.includes("change") || lower.includes("modify") || lower.includes("remove") || lower.includes("only") || lower.includes("instead")) {
            intent = "CHANGE_REQUEST";
        } else if (lower.includes("decline") || lower.includes("reject") || lower.includes("cancel")) {
            intent = "DECLINE";
        }
    }

    const existingNotes = quote.customerNotes || [];
    const timestamp = new Date().toISOString();

    // Add communication entry to communications stream (to be shown in timeline)
    try {
        await db.collection("communications").add({
            org_id: orgId,
            customer_id: quote.customer_id,
            job_id: quote.job_id || null,
            quote_id: quoteId,
            type: channel === 'email' ? 'email' : channel === 'sms' ? 'sms' : 'call',
            direction: 'inbound',
            status: 'received',
            subject: subject || `Quote Response (${channel})`,
            content: messageText,
            from: customerEmailOrPhone,
            to: channel === 'email' ? `${orgId}@service.dispatch-box.com` : 'system',
            isAutomated: false,
            containsPII: false,
            isArchived: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        console.log(`[QuoteCustomerResponse] Logged response in communications stream`);
    } catch (commsErr) {
        console.error("[QuoteCustomerResponse] Failed to log communication:", commsErr);
    }

    let replyMessage = "";

    if (intent === "APPROVE") {
        const approveNote = {
            text: cleanSummary,
            createdAt: timestamp,
            author: "customer" as const,
            type: "message" as const,
            source: channel
        };
        const statusNote = {
            text: `Quote approved by customer via ${channel}`,
            createdAt: timestamp,
            author: "system" as const,
            type: "status_change" as const,
        };

        await quoteRef.update({
            status: "approved",
            approvedAt: admin.firestore.FieldValue.serverTimestamp(),
            customerNotes: [...existingNotes, approveNote, statusNote],
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        if (quote.job_id) {
            await db.collection("jobs").doc(quote.job_id).update({
                status: "pending", // Reset to pending to schedule
                active_quote_id: quoteId,
                quoteStatus: "approved",
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });
        }

        replyMessage = `Thank you! Quote #${quote.quoteNumber || quoteId.substring(0, 6)} has been approved. We will contact you shortly to schedule your service.`;

    } else if (intent === "CHANGE_REQUEST") {
        const changeNote = {
            text: cleanSummary,
            createdAt: timestamp,
            author: "customer" as const,
            type: "message" as const,
            source: channel
        };
        const statusNote = {
            text: `Customer requested changes via ${channel} — awaiting technician review`,
            createdAt: timestamp,
            author: "system" as const,
            type: "status_change" as const,
            waitingFor: "tech" as const,
        };

        // This update triggers the onQuoteStatusChange trigger, which runs Gemini revision
        await quoteRef.update({
            status: "tech_review",
            customerNotes: [...existingNotes, changeNote, statusNote],
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        replyMessage = `We've received your change request: "${cleanSummary}". The technician is reviewing the quote and will send an updated version shortly.`;

    } else if (intent === "DECLINE") {
        const declineNote = {
            text: cleanSummary,
            createdAt: timestamp,
            author: "customer" as const,
            type: "message" as const,
            source: channel
        };
        const statusNote = {
            text: `Quote declined by customer via ${channel}`,
            createdAt: timestamp,
            author: "system" as const,
            type: "status_change" as const,
        };

        await quoteRef.update({
            status: "declined",
            declinedAt: admin.firestore.FieldValue.serverTimestamp(),
            customerNotes: [...existingNotes, declineNote, statusNote],
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        replyMessage = `We understand. Quote #${quote.quoteNumber || quoteId.substring(0, 6)} has been marked as declined. Let us know if you need anything else.`;

    } else {
        const otherNote = {
            text: cleanSummary,
            createdAt: timestamp,
            author: "customer" as const,
            type: "message" as const,
            source: channel
        };

        await quoteRef.update({
            customerNotes: [...existingNotes, otherNote],
            updatedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        replyMessage = `Thank you for your message. We've recorded it and will get back to you shortly.`;
    }

    if (channel === 'sms') {
        try {
            const { sendSMS } = require("../twilio/sms");
            const subDoc = await db.collection("org_texting_subscriptions").doc(orgId).get();
            const fromNum = subDoc.exists ? subDoc.data()?.phoneNumber : null;
            await sendSMS(customerEmailOrPhone, replyMessage, orgId, fromNum);
        } catch (smsErr) {
            console.warn("[QuoteCustomerResponse] Failed to send SMS reply:", smsErr);
        }
    }

    if (channel === 'email') {
        try {
            const branding = await getOrgBranding(orgId);
            const fromEmail = branding?.fromEmail || FROM_EMAIL;
            const fromName = branding?.fromName || "DispatchBox";
            const replyTo = branding?.emailPrefix ? `${branding.emailPrefix}+Q-${quoteId}@service.dispatch-box.com` : undefined;

            await sendEmailWithLog(
                customerEmailOrPhone,
                subject?.startsWith("Re:") ? subject : `Re: ${subject || `Quote Response`}`,
                `<p>${replyMessage.replace(/\n/g, '<br/>')}</p>`,
                replyMessage,
                fromEmail,
                fromName,
                { orgId, emailType: 'quote_response_reply', replyTo }
            );
        } catch (emailErr) {
            console.warn("[QuoteCustomerResponse] Failed to send email reply:", emailErr);
        }
    }

    return { success: true, intent, message: replyMessage };
}

// ============================================
// AI QUOTE REVISION (tech_review)
// ============================================

async function runAIQuoteRevision(quoteId: string, after: any, noteText: string): Promise<number | null> {
    try {
        console.log(`[AIQuoteRevision] Starting AI revision for quote ${quoteId} based on note: "${noteText}"`);
        const model = await getFlashModel();

        const baselineItems: any[] = Array.isArray(after.lineItems) ? after.lineItems : [];
        const existingLaborItem = baselineItems.find((i: any) => i.type === 'labor' && Number(i.unitPrice) > 0);
        const techHourlyRate = existingLaborItem ? Number(existingLaborItem.unitPrice) : 100;
        const currentLaborHours = baselineItems
            .filter((i: any) => i.type === 'labor')
            .reduce((sum: number, i: any) => sum + (Number(i.quantity) || 0), 0);

        const prompt = `You are an expert technician coordinator. Revise this existing quote based on the customer's change request while strictly honoring all technician edits (item selections, unit prices, hourly rates, vendors, fees, and current labor hours).

**Original Scope of Work:**
${after.scopeOfWork || 'None'}

**Customer's Change Request:**
"${noteText}"

**Current Line Items (with Technician Pricing & Quantities — Total Labor = ${currentLaborHours} hr(s) at $${techHourlyRate}/hr):**
${JSON.stringify(baselineItems, null, 2)}

**Instructions (CRITICAL):**
1. Evaluate the customer's request holistically.
2. **Preserve Technician Edits & Scale Proportionally:**
   - Keep existing item IDs ("existingId"), descriptions, hourly rates ($${techHourlyRate}/hr), custom vendor prices ("unitPriceChanged": false), and any custom fees/travel/discounts unless the customer explicitly asks to remove/replace them.
   - When the customer asks to add or scale units of existing quoted work (e.g., "Add 1 more outlet in a separate room" to a 1-outlet quote, or "double it", or "change to 3"), scale the EXISTING labor item's hours proportionally (e.g., ${currentLaborHours || 1} hr -> ${(currentLaborHours || 1) * 2} hrs) and scale matching EXISTING fixture/material quantities proportionally using their existing unit prices! Keep bulk/reusable consumables (like electrical tape) at qty 1 unless clearly insufficient.
   - NEVER substitute unrelated circuit breakers, panels, or upgraded fixtures unless explicitly requested.
3. Add new items ("action": "add") ONLY for new work not already represented on the quote, and NEVER include technician tools (wrench, multimeter, drill, LOTO kit, etc.).
4. Every existing line item ID MUST appear in "lineItems" with "action": "keep" | "update" | "remove".
5. Respond ONLY with valid JSON (no markdown fences):
{
  "scopeOfWork": "Updated internal scope of work description",
  "customerScopeSummary": "High-level 1-2 sentence customer-facing overview of what will be performed (NO internal step-by-step technician instructions)",
  "isAdditive": true,
  "lineItems": [
    {
      "existingId": "existing line item id or null if new",
      "action": "keep" | "update" | "add" | "remove",
      "type": "labor" | "material" | "equipment" | "travel" | "fee" | "discount",
      "description": "Item description (exact baseline description for keep/update)",
      "descriptionChanged": false,
      "quantity": number,
      "unit": "hours" | "each" | "flat" | "day",
      "unitPrice": number,
      "unitPriceChanged": false,
      "taxable": boolean,
      "isOptional": boolean,
      "notes": "Reasoning/notes"
    }
  ]
}
`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const textResponse = response.text() || "{}";
        const jsonMatch = textResponse.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || [null, textResponse];
        const jsonString = (jsonMatch[1] || textResponse).trim();
        let parsed: any;
        try {
            parsed = JSON.parse(jsonString);
        } catch {
            const firstBrace = jsonString.indexOf('{');
            const lastBrace = jsonString.lastIndexOf('}');
            if (firstBrace !== -1 && lastBrace !== -1) {
                parsed = JSON.parse(jsonString.substring(firstBrace, lastBrace + 1));
            } else {
                throw new Error("Unable to parse JSON from AI quote revision");
            }
        }

        if (parsed.lineItems && Array.isArray(parsed.lineItems)) {
            const merged = mergeRefinedLineItems({
                existingLineItems: baselineItems,
                aiItems: parsed.lineItems,
                defaultHourlyRate: techHourlyRate,
                defaultMarkup: 30,
                isAdditive: parsed.isAdditive !== false,
            });
            const finalLineItems = merged.lineItems;

            // Recalculate totals based on the revised line items
            const nonOptional = finalLineItems.filter((i: any) => !i.isOptional);
            const subtotal = finalLineItems.reduce((sum: number, i: any) => sum + (Number(i.total) || 0), 0);

            // Calculate tax
            const taxRate = after.taxRate || 0;
            const displayTax = after.displayTax !== false;
            const taxableAmount = nonOptional.filter((i: any) => i.taxable).reduce((sum: number, i: any) => sum + (Number(i.total) || 0), 0);
            const taxAmount = displayTax ? Math.round(taxableAmount * (taxRate / 100) * 100) / 100 : 0;

            // Calculate discount
            let discountAmount = 0;
            if (after.discountValue > 0) {
                if (after.discountType === 'percentage') {
                    discountAmount = subtotal * (after.discountValue / 100);
                } else {
                    discountAmount = after.discountValue;
                }
            }
            const discountedSubtotal = Math.max(0, subtotal - discountAmount);
            const total = Math.round((discountedSubtotal + taxAmount) * 100) / 100;
            const estimatedDuration = merged.updatedDurationMinutes || computeLaborDurationMinutes(finalLineItems) || after.estimatedDuration;

            console.log(`[AIQuoteRevision] Revised quote ${quoteId} total: $${total} (previous: $${after.total})`);

            // Update in Firestore as a proposal
            await db.collection('quotes').doc(quoteId).update({
                aiRevisionProposal: {
                    lineItems: finalLineItems,
                    scopeOfWork: parsed.scopeOfWork || after.scopeOfWork,
                    customerScopeSummary: formatCustomerScopeOfWork({
                        customerScopeSummary: parsed.customerScopeSummary,
                        scopeOfWork: parsed.scopeOfWork || after.scopeOfWork,
                    }),
                    ...(estimatedDuration ? { estimatedDuration } : {}),
                    subtotal,
                    taxAmount,
                    total,
                    customerRequest: noteText,
                    createdAt: new Date().toISOString(),
                    status: "pending_review"
                },
                updatedAt: admin.firestore.FieldValue.serverTimestamp()
            });

            // If there's an associated ticket, update its autoQuoteTotal
            const ticketSnap = await db.collection('tickets').where('autoQuoteId', '==', quoteId).limit(1).get();
            if (!ticketSnap.empty) {
                await ticketSnap.docs[0].ref.update({
                    autoQuoteTotal: total
                });
            }

            return total;
        }
    } catch (err) {
        console.error('[AIQuoteRevision] AI revision failed:', err);
    }
    return null;
}


// ============================================
// EMAIL TEMPLATES
// ============================================

function escapeEmailHtml(val: any): string {
    return String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function buildQuoteEmailBreakdownSection(opts: {
    breakdown?: CustomerQuoteBreakdown | null;
    rawLineItems?: any[];
}): { html: string; text: string } {
    const breakdown = opts.breakdown;
    if (!breakdown) return { html: '', text: '' };
    const includeDetails =
        (breakdown.messageDetailMode === 'email_only' || breakdown.messageDetailMode === 'email_and_sms') &&
        breakdown.presentationMode !== 'single_price';

    if (!includeDetails) return { html: '', text: '' };

    const hasAnyItems =
        breakdown.laborItems.length > 0 ||
        breakdown.partItems.length > 0 ||
        breakdown.otherItems.length > 0 ||
        breakdown.categoryTotals.length > 0;
    if (!hasAnyItems) return { html: '', text: '' };

    const htmlParts: string[] = [];
    const textLines: string[] = ['', 'QUOTE BREAKDOWN:'];

    const renderRowHtml = (leftTitle: string, leftSub: string, rightPrice: string, muted: boolean = false) => `
        <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #f1f5f9; vertical-align: top;">
                <div style="color: ${muted ? '#475569' : '#0f172a'}; font-size: 13px; font-weight: 600; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${escapeEmailHtml(leftTitle)}</div>
                ${leftSub ? `<div style="color: #64748b; font-size: 11px; margin-top: 2px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${escapeEmailHtml(leftSub)}</div>` : ''}
            </td>
            <td align="right" style="padding: 8px 0 8px 12px; border-bottom: 1px solid #f1f5f9; vertical-align: top; white-space: nowrap; color: #0f172a; font-size: 13px; font-weight: 700; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                ${rightPrice}
            </td>
        </tr>`;

    if (breakdown.presentationMode === 'category_rollup') {
        htmlParts.push(`
        <table width="100%" cellpadding="0" cellspacing="0" border="0">
            ${breakdown.categoryTotals.map(cat =>
                renderRowHtml(`${cat.label} Subtotal`, `${cat.count} item${cat.count === 1 ? '' : 's'}`, `$${cat.total.toFixed(2)}`)
            ).join('')}
        </table>`);
        breakdown.categoryTotals.forEach(cat => {
            textLines.push(`- ${cat.label} Subtotal: $${cat.total.toFixed(2)}`);
        });
    } else if (breakdown.presentationMode === 'labor_itemized_parts_total') {
        if (breakdown.laborItems.length > 0) {
            htmlParts.push(`
            <p style="color: #0369a1; font-size: 11px; font-weight: 700; margin: 0 0 6px; text-transform: uppercase; letter-spacing: 0.6px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                Labor (Hours &amp; Cost)
            </p>
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 14px;">
                ${breakdown.laborItems.map(item =>
                    renderRowHtml(
                        item.description,
                        `${item.qtyUnitLabel} × $${item.unitPrice.toFixed(2)}`,
                        `$${item.total.toFixed(2)}`
                    )
                ).join('')}
            </table>`);
            textLines.push('Labor:');
            breakdown.laborItems.forEach(item => {
                textLines.push(`- ${item.description} (${item.qtyUnitLabel} @ $${item.unitPrice.toFixed(2)}): $${item.total.toFixed(2)}`);
            });
        }

        if (breakdown.partItems.length > 0) {
            htmlParts.push(`
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; margin: 0 0 14px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 8px;">
                    <tr>
                        <td style="color: #0f172a; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                            Parts &amp; Materials Needed (${breakdown.partItems.length})
                        </td>
                        <td align="right" style="color: #0f172a; font-size: 13px; font-weight: 800; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                            Parts Total: $${breakdown.partsTotal.toFixed(2)}
                        </td>
                    </tr>
                </table>
                <ul style="margin: 0; padding-left: 18px; color: #334155; font-size: 12px; line-height: 1.6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    ${breakdown.partItems.map(part =>
                        `<li><strong>${escapeEmailHtml(part.description)}</strong> (${escapeEmailHtml(part.qtyUnitLabel)})</li>`
                    ).join('')}
                </ul>
            </div>`);
            textLines.push(`Parts Needed (Parts Total: $${breakdown.partsTotal.toFixed(2)}):`);
            breakdown.partItems.forEach(part => {
                textLines.push(`- ${part.description} (${part.qtyUnitLabel})`);
            });
        }

        if (breakdown.otherItems.length > 0) {
            htmlParts.push(`
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 10px;">
                ${breakdown.otherItems.map(item =>
                    renderRowHtml(
                        item.description,
                        item.isCompanyFunded ? `${item.qtyUnitLabel} • Provided by contractor ($0.00)` : `${item.qtyUnitLabel} × $${item.unitPrice.toFixed(2)}`,
                        item.isCompanyFunded ? 'Included' : `$${item.total.toFixed(2)}`
                    )
                ).join('')}
            </table>`);
            breakdown.otherItems.forEach(item => {
                textLines.push(`- ${item.description}: ${item.isCompanyFunded ? 'Included' : `$${item.total.toFixed(2)}`}`);
            });
        }
    } else {
        // detailed
        const rawMaterials = (Array.isArray(opts.rawLineItems) ? opts.rawLineItems : []).filter(i => i && i.type === 'material');
        const allDetailedRows: string[] = [];

        breakdown.laborItems.forEach(item => {
            allDetailedRows.push(renderRowHtml(item.description, `${item.qtyUnitLabel} × $${item.unitPrice.toFixed(2)}`, `$${item.total.toFixed(2)}`));
            textLines.push(`- ${item.description} (${item.qtyUnitLabel} @ $${item.unitPrice.toFixed(2)}): $${item.total.toFixed(2)}`);
        });
        breakdown.partItems.forEach((part, idx) => {
            const rawMat = rawMaterials.find((m, mIdx) => (m?.id && String(m.id) === part.id) || mIdx === idx);
            const unitPrice = Number(rawMat?.unitPrice ?? 0);
            const lineTotal = Number(rawMat?.total ?? (part.quantity * unitPrice));
            allDetailedRows.push(renderRowHtml(part.description, `${part.qtyUnitLabel} × $${unitPrice.toFixed(2)}`, `$${lineTotal.toFixed(2)}`));
            textLines.push(`- ${part.description} (${part.qtyUnitLabel} @ $${unitPrice.toFixed(2)}): $${lineTotal.toFixed(2)}`);
        });
        breakdown.otherItems.forEach(item => {
            allDetailedRows.push(renderRowHtml(
                item.description,
                item.isCompanyFunded ? `${item.qtyUnitLabel} • Provided by contractor ($0.00)` : `${item.qtyUnitLabel} × $${item.unitPrice.toFixed(2)}`,
                item.isCompanyFunded ? 'Included' : `$${item.total.toFixed(2)}`
            ));
            textLines.push(`- ${item.description}: ${item.isCompanyFunded ? 'Included' : `$${item.total.toFixed(2)}`}`);
        });

        htmlParts.push(`
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 10px;">
            ${allDetailedRows.join('')}
        </table>`);
    }

    const summaryRows: string[] = [
        `<tr><td style="padding: 4px 0; color: #64748b; font-size: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">Subtotal</td><td align="right" style="padding: 4px 0; color: #0f172a; font-size: 12px; font-weight: 600;">$${breakdown.subtotal.toFixed(2)}</td></tr>`
    ];
    textLines.push(`Subtotal: $${breakdown.subtotal.toFixed(2)}`);
    if (breakdown.displayTax && breakdown.taxAmount > 0) {
        summaryRows.push(`<tr><td style="padding: 4px 0; color: #64748b; font-size: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">Tax (${breakdown.taxRate}%)</td><td align="right" style="padding: 4px 0; color: #0f172a; font-size: 12px; font-weight: 600;">$${breakdown.taxAmount.toFixed(2)}</td></tr>`);
        textLines.push(`Tax (${breakdown.taxRate}%): $${breakdown.taxAmount.toFixed(2)}`);
    }
    if (breakdown.discount > 0) {
        summaryRows.push(`<tr><td style="padding: 4px 0; color: #16a34a; font-size: 12px; font-weight: 600;">Discount${breakdown.discountReason ? ` (${escapeEmailHtml(breakdown.discountReason)})` : ''}</td><td align="right" style="padding: 4px 0; color: #16a34a; font-size: 12px; font-weight: 700;">-$${breakdown.discount.toFixed(2)}</td></tr>`);
        textLines.push(`Discount: -$${breakdown.discount.toFixed(2)}`);
    }
    summaryRows.push(`<tr><td style="padding: 8px 0 0; border-top: 1px solid #cbd5e1; color: #0f172a; font-size: 14px; font-weight: 800;">Total</td><td align="right" style="padding: 8px 0 0; border-top: 1px solid #cbd5e1; color: #2563eb; font-size: 15px; font-weight: 800;">$${breakdown.total.toFixed(2)}</td></tr>`);
    textLines.push(`Total: $${breakdown.total.toFixed(2)}`);

    const html = `
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; margin: 0 0 24px; padding: 18px 20px;">
        <tr>
            <td>
                <p style="color: #64748b; font-size: 11px; font-weight: 700; margin: 0 0 12px; text-transform: uppercase; letter-spacing: 0.8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    Quote Breakdown
                </p>
                ${htmlParts.join('')}
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #e2e8f0;">
                    ${summaryRows.join('')}
                </table>
            </td>
        </tr>
    </table>`;

    return { html, text: textLines.join('\n') };
}

export function buildQuoteEmailToCustomer(opts: {
    customerName: string;
    quoteNumber: string;
    total: number;
    scopeOfWork: string;
    quoteLink: string;
    validUntil: string;
    companyName: string;
    primaryColor: string;
    logoUrl: string;
    phone?: string;
    email?: string;
    address?: string;
    website?: string;
    modificationSummary?: QuoteModificationSummary | null;
    breakdown?: CustomerQuoteBreakdown | null;
    rawLineItems?: any[];
}): { html: string; text: string } {
    const { customerName, quoteNumber, total, scopeOfWork, quoteLink, validUntil, companyName, primaryColor, logoUrl, phone, email, address, website, modificationSummary, breakdown, rawLineItems } = opts;
    const isModified = Boolean(modificationSummary?.isModified);
    const breakdownSection = buildQuoteEmailBreakdownSection({ breakdown, rawLineItems });
    const isLaborPartsMode = breakdown?.presentationMode === 'labor_itemized_parts_total';
    const introSentence = isModified
        ? "Here is your updated service quote. You can review the updated details and approve it online anytime."
        : isLaborPartsMode
            ? "We've prepared an upfront service estimate for your request. You can review the labor breakdown, parts needed, and project total below, and approve it online anytime."
            : "We've prepared an upfront service estimate for your request. You can review the breakdown and approve it online anytime.";
    const modTopHtml = isModified && modificationSummary ? `
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; margin: 0 0 18px; padding: 10px 14px;">
        <tr>
            <td>
                <p style="color: #1e3a8a; font-size: 13px; line-height: 1.45; margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    <strong>Updated Quote:</strong> Original quote #${modificationSummary.originalQuoteNumber} ($${modificationSummary.originalTotal.toFixed(2)}) has been updated to <strong>$${total.toFixed(2)}</strong> below.
                </p>
            </td>
        </tr>
    </table>` : '';
    const modBottomHtml = isModified && modificationSummary?.requestedChange ? `
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; margin: 0 0 22px; padding: 10px 14px;">
        <tr>
            <td>
                <p style="color: #334155; font-size: 13px; line-height: 1.45; margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    <strong style="color: #0f172a;">Requested change${modificationSummary.requestedChange.requestedAtLabel ? ` (${modificationSummary.requestedChange.requestedAtLabel})` : ''}:</strong> &ldquo;${modificationSummary.requestedChange.text}&rdquo;
                </p>
            </td>
        </tr>
    </table>` : '';

    const bodyHtml = `
    <p style="color: #0f172a; font-size: 18px; font-weight: 700; margin: 0 0 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        Hi ${customerName},
    </p>
    <p style="color: #475569; font-size: 15px; line-height: 1.6; margin: 0 0 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        ${introSentence}
    </p>

    ${modTopHtml}

    <!-- Total Callout Card -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; margin: 0 0 24px; padding: 24px 20px; text-align: center;">
        <tr>
            <td align="center">
                <p style="color: #64748b; font-size: 11px; font-weight: 700; margin: 0 0 6px; text-transform: uppercase; letter-spacing: 0.8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    Estimated Total
                </p>
                <p style="color: #0f172a; font-size: 34px; font-weight: 800; margin: 0 0 8px; letter-spacing: -0.5px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    $${total.toFixed(2)}
                </p>
                <p style="color: #64748b; font-size: 13px; margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    Quote #${quoteNumber} • Valid until ${validUntil}
                </p>
            </td>
        </tr>
    </table>

    ${scopeOfWork && scopeOfWork !== 'See full quote for details.' ? `
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; margin: 0 0 24px; padding: 18px 20px;">
        <tr>
            <td>
                <p style="color: #64748b; font-size: 11px; font-weight: 700; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 0.8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    Scope of Work
                </p>
                <p style="color: #1e293b; font-size: 14px; line-height: 1.6; margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    ${scopeOfWork}
                </p>
            </td>
        </tr>
    </table>` : ''}

    ${breakdownSection.html}

    ${modBottomHtml}

    ${renderEmailButton(quoteLink, 'Review & Approve Quote &rarr;', primaryColor)}

    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 20px 0 0;">
        <tr>
            <td align="center">
                <p style="color: #94a3b8; font-size: 12px; margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    🔒 Secure Customer Portal • Instant Online Approval • No Sign-up Required
                </p>
            </td>
        </tr>
    </table>`;

    const html = renderEmailLayout({
        companyName,
        primaryColor,
        logoUrl,
        badgeText: isModified ? 'Updated Quote Ready' : 'Estimate & Quote Ready',
        badgeVariant: 'info',
        preheaderText: `Your ${isModified ? 'updated ' : ''}quote #${quoteNumber} from ${companyName} is ready for review ($${total.toFixed(2)})`,
        bodyHtml,
        footerPhone: phone,
        footerEmail: email,
        footerAddress: address,
        footerWebsite: website
    });

    const modTopText = isModified && modificationSummary
        ? `\nUpdated Quote: Original quote #${modificationSummary.originalQuoteNumber} ($${modificationSummary.originalTotal.toFixed(2)}) updated to $${total.toFixed(2)}.\n`
        : '';
    const modBottomText = isModified && modificationSummary?.requestedChange
        ? `\nRequested change${modificationSummary.requestedChange.requestedAtLabel ? ` (${modificationSummary.requestedChange.requestedAtLabel})` : ''}: "${modificationSummary.requestedChange.text}"\n`
        : '';

    const text = `Hi ${customerName},\n${modTopText}\n${isModified ? "Here is your updated quote:" : "We've prepared a quote for your service request."}\n\nQuote Number: ${quoteNumber}\nEstimated Total: $${total.toFixed(2)}\nValid Until: ${validUntil}\n${scopeOfWork ? `\nScope of Work:\n${scopeOfWork}\n` : ''}${breakdownSection.text ? `${breakdownSection.text}\n` : ''}${modBottomText}\nView and approve your quote here:\n${quoteLink}\n\nThank you!\n${companyName}`;

    return { html, text };
}

function buildTechNotificationEmail(opts: {
    heading: string;
    message: string;
    details: { label: string; value: string }[];
    ctaText?: string;
    ctaUrl?: string;
    companyName: string;
    primaryColor: string;
    accentColor?: string;
    badgeVariant?: 'success' | 'warning' | 'info' | 'neutral';
}): { html: string; text: string } {
    const { heading, message, details, ctaText, ctaUrl, companyName, primaryColor } = opts;

    const detailsRows = details.map(d => `
        <tr>
            <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; color: #64748b; font-size: 13px; font-weight: 500; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                ${d.label}
            </td>
            <td style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; color: #0f172a; font-size: 14px; font-weight: 600; text-align: right; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                ${d.value}
            </td>
        </tr>
    `).join('');

    const bodyHtml = `
    <h2 style="color: #0f172a; font-size: 18px; font-weight: 700; margin: 0 0 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        ${heading}
    </h2>
    <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        ${message}
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px 20px; margin: 0 0 20px;">
        ${detailsRows}
    </table>

    ${ctaText && ctaUrl ? renderEmailButton(ctaUrl, `${ctaText} &rarr;`, primaryColor) : ''}
    `;

    const html = renderEmailLayout({
        companyName,
        primaryColor,
        badgeText: 'Team Dispatch Notification',
        badgeVariant: opts.badgeVariant || 'neutral',
        bodyHtml
    });

    const detailsText = details.map(d => `${d.label}: ${d.value}`).join('\n');
    const text = `${heading}\n\n${message}\n\n${detailsText}\n${ctaUrl ? `\nView in Dashboard: ${ctaUrl}` : ''}\n\n- ${companyName}`;

    return { html, text };
}


// ============================================
// CALLABLE: SEND QUOTE EMAIL TO CUSTOMER
// ============================================

/**
 * Callable function to send a quote email to the customer.
 * Called from the frontend when a tech "sends" a quote.
 */
export const sendQuoteEmail = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { quoteId, baseUrl: clientBaseUrl, presentationMode: overridePresentationMode, messageDetailMode: overrideMessageDetailMode } = data;
    if (!quoteId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing quoteId");
    }

    // Get quote
    const quoteDoc = await db.collection("quotes").doc(quoteId).get();
    if (!quoteDoc.exists) {
        throw new functions.https.HttpsError("not-found", "Quote not found");
    }

    const quote = quoteDoc.data()!;
    const customerEmail = quote.customer?.email;

    if (!customerEmail) {
        throw new functions.https.HttpsError("failed-precondition", "Customer email not found on quote");
    }

    // Get org branding
    const branding = await getOrgBranding(quote.org_id);
    const companyName = branding?.companyName || "DispatchBox";
    const primaryColor = branding?.primaryColor || "#4F46E5";
    const logoUrl = branding?.logoUrl || "";
    const fromEmail = branding?.fromEmail || FROM_EMAIL;
    const fromName = branding?.fromName || "DispatchBox";

    // Resolve base URL dynamically (verified custom domain first, then sandbox/client origin)
    const appBaseUrl = branding?.customerBaseUrl || getAppBaseUrl(clientBaseUrl);

    // Generate access token for frictionless quote access
    let quoteLink = `${appBaseUrl}/quote/${quoteId}`;
    let trackingCode = '';
    try {
        const token = await createAccessToken({
            resourceType: 'quote',
            resourceId: quoteId,
            orgId: quote.org_id,
            customerEmail,
            customerPhone: quote.customer?.phone,
            customerName: quote.customer?.name,
            permissions: ['view', 'approve', 'decline'],
            createdBy: 'email',
            expiresInDays: 90,
        });
        quoteLink = `${appBaseUrl}/t/${token}`;
        trackingCode = token;
        console.log(`[QuoteEmail] Generated token ${token} for quote ${quoteId} (base: ${appBaseUrl})`);
    } catch (tokenErr) {
        console.warn('[QuoteEmail] Token generation failed, using direct link:', (tokenErr as Error).message);
    }

    // Format valid until
    let validUntilStr = "30 days";
    if (quote.validUntil) {
        const validDate = quote.validUntil.toDate ? quote.validUntil.toDate() : new Date(quote.validUntil);
        validUntilStr = validDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    }

    const modificationSummary = getQuoteModificationSummary(quote, branding?.timezone);
    const resolvedPresentationMode = normalizeQuotePresentationMode(
        overridePresentationMode || quote.presentationMode || branding?.defaultQuotePresentationMode
    );
    const resolvedMessageDetailMode = normalizeQuoteMessageDetailMode(
        overrideMessageDetailMode || quote.messageDetailMode || branding?.defaultQuoteMessageDetailMode
    );
    const emailBreakdown = buildCustomerQuoteBreakdown(
        { ...quote, presentationMode: resolvedPresentationMode, messageDetailMode: resolvedMessageDetailMode },
        { isInternal: false }
    );

    const { html, text } = buildQuoteEmailToCustomer({
        customerName: quote.customer?.name || "Customer",
        quoteNumber: quote.quoteNumber || `Q-${quoteId.substring(0, 6).toUpperCase()}`,
        total: quote.total || 0,
        scopeOfWork: formatCustomerScopeOfWork(quote, "See full quote for details."),
        quoteLink,
        validUntil: validUntilStr,
        companyName,
        primaryColor,
        logoUrl,
        phone: branding?.phone,
        email: branding?.fromEmail,
        address: branding?.address,
        website: branding?.website,
        modificationSummary,
        breakdown: emailBreakdown,
        rawLineItems: quote.lineItems || [],
    });

    const success = await sendEmailWithLog(
        customerEmail,
        `${modificationSummary.isModified ? 'Updated Service Quote' : 'Your Service Quote'} from ${companyName} — ${quote.quoteNumber || ''}`,
        html,
        text,
        fromEmail,
        fromName,
        {
            orgId: quote.org_id,
            emailType: 'quote_sent',
            replyTo: branding?.emailPrefix ? `${branding.emailPrefix}+Q-${quoteId}@service.dispatch-box.com` : undefined
        }
    );

    // Update quote to record email was sent
    if (success) {
        const updateData: any = {
            emailSentAt: admin.firestore.FieldValue.serverTimestamp(),
            emailSentTo: customerEmail,
        };
        if (trackingCode) updateData.accessToken = trackingCode;
        await quoteDoc.ref.update(updateData);
    }

    return {
        success,
        message: success ? `Quote email sent to ${customerEmail}` : "Failed to send quote email",
        quoteLink,
        trackingCode: trackingCode || undefined,
    };
});

/**
 * Mark an AI-generated quote as sent (`status: 'sent'`, `sentAt`, `sentVia`) and dispatch it to
 * the customer over SMS and/or email. Only called when Full Quote Automation is explicitly enabled
 * by the organization (and the quote is not flagged out-of-scope).
 */
export async function dispatchAutoApprovedQuote(params: {
    orgId: string;
    quoteId: string;
    jobId?: string | null;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    preferredChannel?: string;
    smsFromNumber?: string | null;
}): Promise<{ sentVia?: string; quoteUrl?: string }> {
    const { orgId, quoteId, jobId, customerName, customerPhone, customerEmail, preferredChannel, smsFromNumber } = params;
    const quoteRef = db.collection("quotes").doc(quoteId);
    const quoteDoc = await quoteRef.get();
    if (!quoteDoc.exists) {
        console.warn(`[AutoQuoteDispatch] Quote ${quoteId} not found — skipping dispatch.`);
        return {};
    }

    const quote = quoteDoc.data()!;
    const resolvedEmail = customerEmail || quote.customer?.email || "";
    const resolvedPhone = customerPhone || quote.customer?.phone || "";
    const resolvedName = customerName || quote.customer?.name || "Customer";
    const quoteNumber = quote.quoteNumber || `Q-${quoteId.substring(0, 6).toUpperCase()}`;
    const total = typeof quote.total === "number" ? quote.total : 0;

    const branding = await getOrgBranding(orgId);
    const companyName = branding?.companyName || "DispatchBox";
    const primaryColor = branding?.primaryColor || "#4F46E5";
    const logoUrl = branding?.logoUrl || "";
    const fromEmail = branding?.fromEmail || FROM_EMAIL;
    const fromName = branding?.fromName || companyName;
    const appBaseUrl = branding?.customerBaseUrl || getAppBaseUrl();

    let quoteUrl = `${appBaseUrl}/quote/${quoteId}`;
    let trackingCode = "";
    try {
        trackingCode = await createAccessToken({
            resourceType: "quote",
            resourceId: quoteId,
            orgId,
            customerEmail: resolvedEmail || undefined,
            customerPhone: resolvedPhone || undefined,
            customerName: resolvedName,
            permissions: ["view", "approve", "decline"],
            createdBy: "system",
            expiresInDays: 90,
        });
        quoteUrl = `${appBaseUrl}/t/${trackingCode}`;
    } catch (tokenErr) {
        console.warn("[AutoQuoteDispatch] Quote token generation failed:", (tokenErr as Error).message);
    }

    const pref = String(preferredChannel || "").toLowerCase();
    const wantsSms = Boolean(resolvedPhone) && (/\b(text|sms|both)\b/.test(pref) || (!/\bemail\b/.test(pref) && !resolvedEmail) || !pref);
    const wantsEmail = Boolean(resolvedEmail) && (/\b(email|both)\b/.test(pref) || !wantsSms);

    let sentSms = false;
    let sentEmail = false;

    const resolvedPresentationMode = normalizeQuotePresentationMode(
        quote.presentationMode || branding?.defaultQuotePresentationMode
    );
    const resolvedMessageDetailMode = normalizeQuoteMessageDetailMode(
        quote.messageDetailMode || branding?.defaultQuoteMessageDetailMode
    );
    const autoQuoteBreakdown = buildCustomerQuoteBreakdown(
        { ...quote, presentationMode: resolvedPresentationMode, messageDetailMode: resolvedMessageDetailMode },
        { isInternal: false }
    );

    if (wantsSms && resolvedPhone) {
        try {
            const { sendSMS } = require("../twilio/sms");
            const smsBody = buildQuoteSmsBody({
                orgName: companyName,
                quoteNumber,
                total,
                quoteUrl,
                isRevision: false,
                quote,
                presentationMode: resolvedPresentationMode,
                messageDetailMode: resolvedMessageDetailMode,
            });
            const smsRes = await sendSMS(resolvedPhone, smsBody, {
                orgId,
                fromNumber: smsFromNumber || undefined,
                customerName: resolvedName,
                jobId: jobId || quote.job_id || quote.jobId || null,
                quoteId,
                quoteNumber,
            });
            sentSms = Boolean(smsRes?.success);
        } catch (smsErr) {
            console.warn("[AutoQuoteDispatch] Quote SMS failed:", (smsErr as Error).message);
        }
    }

    if (wantsEmail && resolvedEmail) {
        try {
            let validUntilStr = "30 days";
            if (quote.validUntil) {
                const validDate = quote.validUntil.toDate ? quote.validUntil.toDate() : new Date(quote.validUntil);
                validUntilStr = validDate.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
            }
            const { html, text } = buildQuoteEmailToCustomer({
                customerName: resolvedName,
                quoteNumber,
                total,
                scopeOfWork: formatCustomerScopeOfWork(quote, "See full quote for details."),
                quoteLink: quoteUrl,
                validUntil: validUntilStr,
                companyName,
                primaryColor,
                logoUrl,
                phone: branding?.phone,
                email: branding?.fromEmail,
                address: branding?.address,
                website: branding?.website,
                breakdown: autoQuoteBreakdown,
                rawLineItems: quote.lineItems || [],
            });
            sentEmail = await sendEmailWithLog(
                resolvedEmail,
                `Your Service Quote from ${companyName} — ${quoteNumber}`,
                html,
                text,
                fromEmail,
                fromName,
                {
                    orgId,
                    emailType: "quote_sent",
                    replyTo: branding?.emailPrefix ? `${branding.emailPrefix}+Q-${quoteId}@service.dispatch-box.com` : undefined,
                }
            );
        } catch (emailErr) {
            console.warn("[AutoQuoteDispatch] Quote email failed:", (emailErr as Error).message);
        }

        if (!sentEmail && !sentSms && resolvedPhone) {
            try {
                const { sendSMS } = require("../twilio/sms");
                const smsBody = buildQuoteSmsBody({
                    orgName: companyName,
                    quoteNumber,
                    total,
                    quoteUrl,
                    isRevision: false,
                    quote,
                    presentationMode: resolvedPresentationMode,
                    messageDetailMode: resolvedMessageDetailMode,
                });
                const fallbackRes = await sendSMS(resolvedPhone, smsBody, {
                    orgId,
                    fromNumber: smsFromNumber || undefined,
                    customerName: resolvedName,
                    jobId: jobId || quote.job_id || quote.jobId || null,
                    quoteId,
                    quoteNumber,
                });
                sentSms = Boolean(fallbackRes?.success);
            } catch (fallbackErr) {
                console.warn("[AutoQuoteDispatch] Fallback SMS failed:", (fallbackErr as Error).message);
            }
        }
    }

    const sentVia = sentSms && sentEmail ? "both" : sentEmail ? "email" : sentSms ? "sms" : undefined;
    if (sentVia) {
        const updateData: any = {
            status: "sent",
            sentAt: admin.firestore.FieldValue.serverTimestamp(),
            sentVia,
            autoSent: true,
        };
        if (trackingCode) updateData.accessToken = trackingCode;
        if (sentEmail && resolvedEmail) {
            updateData.emailSentAt = admin.firestore.FieldValue.serverTimestamp();
            updateData.emailSentTo = resolvedEmail;
        }
        if (sentSms && resolvedPhone) {
            updateData.smsSentAt = admin.firestore.FieldValue.serverTimestamp();
            updateData.smsSentTo = resolvedPhone;
        }
        await quoteRef.update(updateData).catch((e) =>
            console.warn("[AutoQuoteDispatch] Failed to update quote status after send:", (e as Error).message)
        );
    }

    return { sentVia, quoteUrl };
}

// ============================================
// CALLABLE: GENERATE AI QUOTE REVISION
// ============================================
export const generateAIQuoteRevision = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { quoteId, customerRequest } = data;
    if (!quoteId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing quoteId");
    }

    const quoteDoc = await db.collection("quotes").doc(quoteId).get();
    if (!quoteDoc.exists) {
        throw new functions.https.HttpsError("not-found", "Quote not found");
    }

    const quoteData = quoteDoc.data()!;
    let noteText = customerRequest;
    if (!noteText) {
        const customerNotes = quoteData.customerNotes || [];
        const latestCustomerNote = [...customerNotes].reverse().find((n: any) => n.author === "customer");
        noteText = latestCustomerNote?.text || "The customer has requested changes.";
    }

    const revisedTotal = await runAIQuoteRevision(quoteId, quoteData, noteText);
    return {
        success: revisedTotal !== null,
        total: revisedTotal
    };
});


// NOTE: The old naive server auto-scheduler (autoScheduleApprovedJobServer) was removed.
// Scheduling after approval is handled by workflow/jobWorkflowTrigger.ts → workflow/autoSchedule.ts.

// ============================================
// FIRESTORE TRIGGER: QUOTE STATUS CHANGES
// Notifies the tech/dispatcher when customers
// interact with quotes.
// ============================================

export const onQuoteStatusChange = functions.firestore
    .document("quotes/{quoteId}")
    .onUpdate(async (change, context) => {
        const before = change.before.data();
        const after = change.after.data();
        const quoteId = context.params.quoteId;

        // Only fire on status changes
        if (before.status === after.status) {
            return null;
        }

        const orgId = after.org_id;
        if (!orgId) return null;

        // ── SERVER-SIDE JOB UPDATE ON APPROVAL (CRITICAL) ──
        // Runs for every approval path (public link or logged-in staff) so the
        // result never depends on who clicked Approve. Creates the job for
        // standalone quotes and moves it to 'unscheduled'. The job workflow
        // trigger then applies the Ready-to-Schedule gate and auto-schedules.
        // Must run BEFORE the owner-email lookup below, which can exit early.
        if (after.status === "approved" && before.status !== "approved") {
            try {
                await handleQuoteApproved(quoteId, after);
            } catch (jobErr) {
                console.error(`[QuoteNotify] Failed to apply approval to job for quote ${quoteId}:`, jobErr);
            }
        }

        // Get the tech/owner email
        const techEmail = await getOrgOwnerEmail(orgId);
        if (!techEmail) {
            console.log(`[QuoteNotify] No tech/owner email found for org ${orgId}`);
            return null;
        }

        const branding = await getOrgBranding(orgId);
        const primaryColor = branding?.primaryColor || "#4F46E5";
        const customerName = after.customer?.name || "A customer";
        const quoteNumber = after.quoteNumber || `Q-${quoteId.substring(0, 6).toUpperCase()}`;
        let total = after.total || 0;
        const dashboardUrl = `${getAppBaseUrl()}/quotes/${quoteId}`;

        // ── QUOTE APPROVED ──
        if (after.status === "approved" && before.status !== "approved") {
            const { html, text } = buildTechNotificationEmail({
                heading: "✅ Quote Approved!",
                message: `Great news! ${customerName} has approved your quote. The job is ready to be scheduled.`,
                details: [
                    { label: "Quote", value: quoteNumber },
                    { label: "Customer", value: customerName },
                    { label: "Total", value: `$${total.toFixed(2)}` },
                    { label: "Approved At", value: new Date().toLocaleString() },
                ],
                ctaText: "View Quote & Schedule Job",
                ctaUrl: dashboardUrl,
                companyName: branding?.companyName || "DispatchBox",
                primaryColor,
                accentColor: "#dcfce7", // green tint
            });

            await sendEmailWithLog(techEmail, `✅ Quote ${quoteNumber} Approved — $${total.toFixed(2)}`, html, text, undefined, undefined, { orgId, emailType: 'quote_approved' });

            // Job update for approvals runs at the top of this trigger (handleQuoteApproved).
        }

        // ── QUOTE DECLINED ──
        if (after.status === "declined" && before.status !== "declined") {
            const reason = after.declineReason || "No reason provided";
            const { html, text } = buildTechNotificationEmail({
                heading: "❌ Quote Declined",
                message: `${customerName} has declined the quote.${reason !== "No reason provided" ? ` Reason: "${reason}"` : ""}`,
                details: [
                    { label: "Quote", value: quoteNumber },
                    { label: "Customer", value: customerName },
                    { label: "Total", value: `$${total.toFixed(2)}` },
                    { label: "Reason", value: reason },
                ],
                ctaText: "View Quote Details",
                ctaUrl: dashboardUrl,
                companyName: branding?.companyName || "DispatchBox",
                primaryColor,
                accentColor: "#fee2e2", // red tint
            });

            await sendEmailWithLog(techEmail, `❌ Quote ${quoteNumber} Declined`, html, text, undefined, undefined, { orgId, emailType: 'quote_declined' });
        }

        // ── QUOTE CHANGE REQUEST (tech_review) ──
        if (after.status === "tech_review" && before.status !== "tech_review") {
            // Get the latest customer note
            const customerNotes = after.customerNotes || [];
            const latestCustomerNote = [...customerNotes].reverse().find((n: any) => n.author === "customer");
            const noteText = latestCustomerNote?.text || "The customer has requested changes.";

            // Run AI revision and update total
            const revisedTotal = await runAIQuoteRevision(quoteId, after, noteText);
            if (revisedTotal !== null) {
                total = revisedTotal;
            }

            const { html, text } = buildTechNotificationEmail({
                heading: "🔄 Change Request",
                message: `${customerName} has requested changes to the quote. Please review and respond.`,
                details: [
                    { label: "Quote", value: quoteNumber },
                    { label: "Customer", value: customerName },
                    { label: "Total", value: `$${total.toFixed(2)}` },
                    { label: "Customer's Request", value: `"${noteText.substring(0, 150)}${noteText.length > 150 ? '...' : ''}"` },
                ],
                ctaText: "Review & Respond",
                ctaUrl: dashboardUrl,
                companyName: branding?.companyName || "DispatchBox",
                primaryColor,
                accentColor: "#fef3c7", // amber tint
            });

            await sendEmailWithLog(techEmail, `🔄 Quote ${quoteNumber} — Customer Change Request`, html, text, undefined, undefined, { orgId, emailType: 'quote_change_request' });
        }

        // ── QUOTE SENT — Auto-evaluate deposit policy ──
        // When a quote is sent (or re-sent after revisions), evaluate the org's
        // upfront payment policy and apply deposit settings if they weren't
        // explicitly configured by the tech. This ensures the customer always
        // sees the correct deposit requirement, even if the tech skipped or
        // forgot to set it in the quote editor.
        if (after.status === "sent" && before.status !== "sent") {
            // Only evaluate if deposit was NOT explicitly configured or waived.
            // depositExplicitlyWaived is set when the tech checks "No Deposit Required"
            // in the InlineAIQuotePanel — we must respect that override.
            const depositCondition = after.depositCondition || "none";
            const hasExplicitDeposit = after.agreement?.requiresDeposit === true && (after.agreement?.depositAmount || 0) > 0;
            const wasExplicitlyWaived = after.depositExplicitlyWaived === true;

            if (!hasExplicitDeposit && !wasExplicitlyWaived && depositCondition !== "custom") {
                try {
                    const { evaluateDepositRequirement } = require("../depositEvaluator");
                    const evaluation = await evaluateDepositRequirement(
                        orgId,
                        quoteId,
                        after.customer_id || undefined
                    );

                    if (evaluation.required && evaluation.amount > 0) {
                        await change.after.ref.update({
                            "agreement.requiresDeposit": true,
                            "agreement.depositAmount": evaluation.amount,
                            "depositCondition": evaluation.rule,
                        });
                        console.log(`[QuoteNotify] Auto-applied deposit policy for quote ${quoteId}: $${evaluation.amount.toFixed(2)} (${evaluation.rule})`);
                    }
                } catch (depositErr) {
                    console.warn(`[QuoteNotify] Deposit evaluation failed for quote ${quoteId} (non-fatal):`, depositErr);
                }
            }
        }

        // ── QUOTE VIEWED ──
        // Also evaluate deposit here as a fallback for quotes sent before the
        // auto-evaluation trigger was deployed. When the customer opens the
        // quote, we evaluate and apply the deposit so the approval button
        // shows "Approve & Pay $X.XX" instead of just "Approve".
        if (after.status === "viewed" && before.status === "sent") {
            console.log(`[QuoteNotify] Quote ${quoteNumber} viewed by customer`);

            const depositCondition = after.depositCondition || "none";
            const hasExplicitDeposit = after.agreement?.requiresDeposit === true && (after.agreement?.depositAmount || 0) > 0;
            const wasExplicitlyWaived = after.depositExplicitlyWaived === true;

            if (!hasExplicitDeposit && !wasExplicitlyWaived && depositCondition !== "custom") {
                try {
                    const { evaluateDepositRequirement } = require("../depositEvaluator");
                    const evaluation = await evaluateDepositRequirement(
                        orgId,
                        quoteId,
                        after.customer_id || undefined
                    );

                    if (evaluation.required && evaluation.amount > 0) {
                        await change.after.ref.update({
                            "agreement.requiresDeposit": true,
                            "agreement.depositAmount": evaluation.amount,
                            "depositCondition": evaluation.rule,
                        });
                        console.log(`[QuoteNotify] Auto-applied deposit on view for quote ${quoteId}: $${evaluation.amount.toFixed(2)} (${evaluation.rule})`);
                    }
                } catch (depositErr) {
                    console.warn(`[QuoteNotify] Deposit evaluation on view failed for quote ${quoteId} (non-fatal):`, depositErr);
                }
            }
        }

        return null;

    });

// ============================================
// FIRESTORE TRIGGER: NEW TICKET → TECH EMAIL
// Notifies the tech/owner when a new service
// request ticket is created.
// ============================================

export const onNewTicketCreated = functions.runWith({ timeoutSeconds: 300, memory: '1GB' }).firestore
    .document("tickets/{ticketId}")
    .onCreate(async (snap, context) => {
        const ticket = snap.data();
        const orgId = ticket.organizationId;

        if (!orgId) return null;

        const branding = await getOrgBranding(orgId);
        const primaryColor = branding?.primaryColor || "#4F46E5";
        const companyName = branding?.companyName || "DispatchBox";
        const source = ticket.source || "UNKNOWN";
        const sourceLabel = source === "EMAIL" ? "📧 Email" :
            source === "PHONE" ? "📞 Phone Call" :
                source === "PORTAL" ? "🌐 Portal" :
                    source === "AI_CALL" ? "🤖 AI Voice" : `📋 ${source}`;

        // ── 1. Notify the tech/owner ──
        const techEmail = await getOrgOwnerEmail(orgId);
        if (techEmail) {
            const dashboardUrl = `${getAppBaseUrl()}/intake`;
            const { html, text } = buildTechNotificationEmail({
                heading: "📋 New Service Request",
                message: `A new service request has arrived and needs your attention.`,
                details: [
                    { label: "Source", value: sourceLabel },
                    { label: "Customer", value: ticket.customerName || ticket.requestorEmail || "Unknown" },
                    { label: "Subject", value: ticket.subject || "Service Request" },
                    { label: "Urgency", value: (ticket.urgency || "MEDIUM").toUpperCase() },
                    { label: "Description", value: (ticket.description || "").substring(0, 150) + ((ticket.description || "").length > 150 ? "..." : "") },
                ],
                ctaText: "View in Dashboard",
                ctaUrl: dashboardUrl,
                companyName,
                primaryColor,
                accentColor: "#dbeafe", // blue tint
            });

            await sendEmailWithLog(
                techEmail,
                `📋 New Service Request — ${ticket.customerName || ticket.subject || 'New Request'}`,
                html,
                text,
                undefined,
                undefined,
                { orgId, emailType: 'new_ticket_tech' }
            );
        } else {
            console.log(`[TicketNotify] No tech/owner email found for org ${orgId}`);
        }

        // ── 2. Send confirmation email to the customer (with tracking code) ──
        const customerEmail = ticket.requestorEmail;
        if (customerEmail) {
            const customerName = ticket.requestorName || ticket.customerName || "there";
            const logoUrl = branding?.logoUrl || "";
            const fromEmail = branding?.fromEmail || FROM_EMAIL;
            const fromName = branding?.fromName || companyName;

            // Generate access token for the ticket
            let trackingCode = '';
            let trackingUrl = '';
            try {
                const token = await createAccessToken({
                    resourceType: 'ticket',
                    resourceId: snap.id,
                    orgId,
                    customerEmail,
                    customerPhone: ticket.requestorPhone,
                    customerName,
                    permissions: ['view', 'reschedule'],
                    createdBy: 'system',
                    expiresInDays: 90,
                });
                trackingCode = token;
                trackingUrl = `${branding?.customerBaseUrl || getAppBaseUrl()}/t/${token}`;
                console.log(`[TicketNotify] Generated token ${token} for ticket ${snap.id}`);
            } catch (tokenErr) {
                console.warn('[TicketNotify] Token generation failed:', (tokenErr as Error).message);
            }

            const { html: custHtml, text: custText } = buildCustomerConfirmationEmail({
                customerName,
                description: ticket.description || ticket.subject || "Service request",
                companyName,
                primaryColor,
                logoUrl,
                trackingCode,
                trackingUrl,
                phone: branding?.phone,
                email: branding?.fromEmail,
                address: branding?.address,
                website: branding?.website,
            });

            await sendEmailWithLog(
                customerEmail,
                `✅ We received your request — ${companyName}`,
                custHtml,
                custText,
                fromEmail,
                fromName,
                {
                    orgId,
                    emailType: 'ticket_confirmation',
                    replyTo: branding?.emailPrefix ? `${branding.emailPrefix}@service.dispatch-box.com` : undefined
                }
            );
        }

        // ── 3. Background AI Quote Generation for portal submissions ──
        const isPortalSource = ['WEBSITE_PORTAL', 'WEBSITE_PORTAL_QUOTE', 'WEBSITE_PORTAL_SCHEDULED'].includes(source);
        if (isPortalSource) {
            const isQuoteRequest = source === 'WEBSITE_PORTAL_QUOTE' || ticket.intent === 'quote_request';

            // Respect separated Quotes Automation ('manual' | 'partial' | 'auto') when configured
            const orgDoc = await db.collection('organizations').doc(orgId).get();
            const orgData = orgDoc.exists ? orgDoc.data() : undefined;
            const hasExplicitQuoteAuto = typeof orgData?.automation?.quotes === 'string';
            const autoQuoteEnabled = hasExplicitQuoteAuto
                ? isAutoQuoteDraftEnabled(orgData)
                : (isQuoteRequest || isAutoQuoteDraftEnabled(orgData));

            if (autoQuoteEnabled) {
                console.log(`[TicketNotify] Starting background AI quote generation for ticket ${snap.id} (source: ${source})`);
                try {
                    // Extract original description (strip prefix lines added by portal)
                    const cleanDescription = cleanTicketDescription(ticket.description || '');

                    // Find customer ref if exists
                    let customerId: string | null = null;
                    if (ticket.customerRef) {
                        customerId = ticket.customerRef.id || null;
                    }

                    const autoQuoteResult = await autoCreateJobAndQuote(orgId, snap.id, {
                        customerName: ticket.requestorName || ticket.customerName || 'Customer',
                        customerPhone: ticket.requestorPhone || '',
                        customerEmail: ticket.requestorEmail || '',
                        address: ticket.address || '',
                        description: cleanDescription,
                        urgency: ticket.metadata?.urgency || 'normal',
                        customerId,
                        photoUrls: ticket.photoUrls || [],
                    });

                    // For scheduled bookings, also set the scheduled_at on the auto-created job
                    if (source === 'WEBSITE_PORTAL_SCHEDULED' && autoQuoteResult.jobId && ticket.metadata?.scheduledAt) {
                        await db.collection('jobs').doc(autoQuoteResult.jobId).update({
                            scheduled_at: ticket.metadata.scheduledAt,
                            status: 'scheduled',
                            scheduledSlot: ticket.metadata.requestedSlot || 'morning',
                            scheduledByCustomer: true,
                        });
                    }

                    // Update ticket with the auto-created job/quote IDs
                    const ticketUpdate: any = {};
                    if (autoQuoteResult.jobId) ticketUpdate.autoJobId = autoQuoteResult.jobId;
                    if (autoQuoteResult.quoteId) ticketUpdate.autoQuoteId = autoQuoteResult.quoteId;
                    if (Object.keys(ticketUpdate).length > 0) {
                        await snap.ref.update(ticketUpdate);
                    }

                    // Re-link any job_photos that were created with ticketId as job_id
                    if (autoQuoteResult.jobId) {
                        try {
                            const photosSnap = await db.collection('job_photos')
                                .where('ticket_id', '==', snap.id)
                                .where('job_id', '==', snap.id) // these were placeholder-linked
                                .get();
                            if (!photosSnap.empty) {
                                const batch = db.batch();
                                photosSnap.docs.forEach(doc => {
                                    batch.update(doc.ref, { job_id: autoQuoteResult.jobId });
                                });
                                await batch.commit();
                                console.log(`[TicketNotify] Re-linked ${photosSnap.size} photos to job ${autoQuoteResult.jobId}`);
                            }
                        } catch (photoErr) {
                            console.warn('[TicketNotify] Photo re-link failed (non-fatal):', photoErr);
                        }
                    }

                    const fullAutoQuote = isFullQuoteAutomationEnabled(orgData);
                    if (
                        autoQuoteResult.quoteId &&
                        shouldAutoSendQuote({ fullAutoQuote, outOfScope: autoQuoteResult.scopeReview?.outOfScope })
                    ) {
                        await dispatchAutoApprovedQuote({
                            orgId,
                            quoteId: autoQuoteResult.quoteId,
                            jobId: autoQuoteResult.jobId,
                            customerName: ticket.requestorName || ticket.customerName || 'Customer',
                            customerEmail: ticket.requestorEmail || undefined,
                            customerPhone: ticket.requestorPhone || undefined,
                            preferredChannel: ticket.requestorEmail ? 'email' : 'sms',
                        });
                        console.log(`[TicketNotify] Full quote automation enabled — auto-dispatched quote ${autoQuoteResult.quoteId}`);
                    } else {
                        // Safe default: hold generated draft quote for dispatcher/tech review before contacting customer.
                        console.log(`[TicketNotify] Quote ${autoQuoteResult.quoteId || 'none'} held in draft for dispatcher/tech review (fullAuto=${fullAutoQuote}, outOfScope=${Boolean(autoQuoteResult.scopeReview?.outOfScope)})`);
                    }

                    console.log(`[TicketNotify] Background AI quote completed: job=${autoQuoteResult.jobId}, quote=${autoQuoteResult.quoteId}`);
                } catch (aiErr) {
                    console.error('[TicketNotify] Background AI quote generation failed (non-fatal):', aiErr);
                    // Non-fatal — ticket and confirmation emails were already sent
                }
            }
        }

        return null;
    });

// ============================================
// EMAIL TEMPLATE: CUSTOMER REQUEST CONFIRMATION
// ============================================

function buildCustomerConfirmationEmail(opts: {
    customerName: string;
    description: string;
    companyName: string;
    primaryColor: string;
    logoUrl: string;
    trackingCode?: string;
    trackingUrl?: string;
    phone?: string;
    email?: string;
    address?: string;
    website?: string;
}): { html: string; text: string } {
    const { customerName, description, companyName, primaryColor, logoUrl, trackingCode, trackingUrl, phone, email, address, website } = opts;

    let requestType = '';
    let parsedUrgency = '';
    let cleanDesc = description;

    if (description.startsWith('[Portal') || description.startsWith('[Public')) {
        const lines = description.split('\n');
        if (lines[0]?.startsWith('[')) {
            requestType = lines[0].replace(/[\[\]]/g, '').trim();
        }
        if (lines[1]?.toLowerCase().startsWith('urgency:')) {
            parsedUrgency = lines[1].replace(/urgency:/i, '').trim();
        }
        const blankIdx = lines.findIndex(line => line.trim() === '');
        if (blankIdx !== -1) {
            cleanDesc = lines.slice(blankIdx + 1).join('\n').trim() || description;
        }
    }

    const bodyHtml = `
    <p style="color: #0f172a; font-size: 18px; font-weight: 700; margin: 0 0 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        Hi ${customerName},
    </p>
    <p style="color: #475569; font-size: 15px; line-height: 1.6; margin: 0 0 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        Thank you for reaching out! We've received your service request and our dispatch team has been notified.
    </p>

    <!-- Request Details Card -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; margin: 0 0 24px;">
        <tr>
            <td>
                <p style="color: #64748b; font-size: 11px; font-weight: 700; margin: 0 0 10px; text-transform: uppercase; letter-spacing: 0.8px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    Your Request Details
                </p>
                ${requestType || parsedUrgency ? `
                <table cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 12px;">
                    <tr>
                        ${requestType ? `<td><span style="background-color: #eff6ff; color: #1e40af; border: 1px solid #bfdbfe; font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 6px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${requestType}</span></td>` : ''}
                        ${parsedUrgency ? `<td style="padding-left: 8px;"><span style="background-color: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 6px; text-transform: capitalize; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">Priority: ${parsedUrgency}</span></td>` : ''}
                    </tr>
                </table>
                ` : ''}
                <p style="color: #1e293b; font-size: 14px; line-height: 1.6; margin: 0; white-space: pre-wrap; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">${cleanDesc.substring(0, 500)}${cleanDesc.length > 500 ? '...' : ''}</p>
            </td>
        </tr>
    </table>

    <!-- Tracking Code Block -->
    ${trackingCode ? renderTrackingCodeBlock(trackingCode, trackingUrl, primaryColor) : ''}

    <!-- Modern Steps Timeline -->
    ${renderStepTimeline([
        { title: 'Request Review', description: 'Our team reviews your issue specifications and service technician availability.' },
        { title: 'Estimate & Planning', description: "We'll prepare a clear upfront quote or confirm your appointment details." },
        { title: 'Service Dispatch', description: 'A certified service professional will arrive at your scheduled window.' }
    ])}

    <p style="color: #94a3b8; font-size: 13px; text-align: center; margin: 24px 0 0; line-height: 1.5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        We typically respond within a few hours during business hours.<br>No need to reply directly to this automated confirmation.
    </p>`;

    const html = renderEmailLayout({
        companyName,
        primaryColor,
        logoUrl,
        badgeText: 'Request Received ✓',
        badgeVariant: 'success',
        preheaderText: `We received your service request — ${companyName}`,
        bodyHtml,
        footerPhone: phone,
        footerEmail: email,
        footerAddress: address,
        footerWebsite: website
    });

    const text = `Hi ${customerName},\n\nThank you for reaching out! We've received your service request and our team has been notified.\n\nYour Request:\n${requestType ? `Type: ${requestType}\n` : ''}${parsedUrgency ? `Priority: ${parsedUrgency.toUpperCase()}\n` : ''}\n${cleanDesc}\n${trackingCode ? `\nYour Tracking Code: ${trackingCode}\nTrack your request: ${trackingUrl || 'Visit our portal and enter your code'}\n` : ''}\nWhat happens next?\n1. Our team reviews your request\n2. We'll prepare a detailed quote if applicable\n3. We'll reach out to schedule your service\n\nWe typically respond within a few hours during business hours.\n\nThank you!\n${companyName}`;

    return { html, text };
}

export async function sendScheduleSelectionEmail(opts: {
    customerEmail: string;
    customerName: string;
    orgId: string;
    quoteId: string;
    slots: any[];
}): Promise<boolean> {
    const { customerEmail, customerName, orgId, quoteId, slots } = opts;

    const branding = await getOrgBranding(orgId);
    const companyName = branding?.companyName || "DispatchBox";
    const primaryColor = branding?.primaryColor || "#2563eb";
    const logoUrl = branding?.logoUrl || "";
    const fromEmail = branding?.fromEmail || FROM_EMAIL;
    const fromName = branding?.fromName || "DispatchBox";

    const appBaseUrl = branding?.customerBaseUrl || getAppBaseUrl();
    let quoteLink = `${appBaseUrl}/quote/${quoteId}`;
    try {
        const token = await createAccessToken({
            resourceType: 'quote',
            resourceId: quoteId,
            orgId,
            customerEmail,
            permissions: ['view', 'approve', 'decline'],
            createdBy: 'email',
            expiresInDays: 90,
        });
        quoteLink = `${appBaseUrl}/t/${token}`;
    } catch (e) {
        console.warn('Failed to create token for schedule email:', e);
    }

    const slotListHtml = slots.map(s => `
        <tr>
            <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; color: #1e293b;">
                📅 <strong>${s.dayLabel}</strong>, ${s.date}
            </td>
            <td style="padding: 10px 14px; border-bottom: 1px solid #e2e8f0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 14px; color: #64748b; text-align: right;">
                ${s.startTime} – ${s.endTime}
            </td>
        </tr>
    `).join('');
    const slotListText = slots.map(s => `- ${s.dayLabel}, ${s.date} from ${s.startTime} to ${s.endTime}`).join('\n');

    const bodyHtml = `
    <p style="color: #0f172a; font-size: 18px; font-weight: 700; margin: 0 0 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        Hi ${customerName},
    </p>
    <p style="color: #475569; font-size: 15px; line-height: 1.6; margin: 0 0 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        Your quote has been approved! The next step is to choose your preferred appointment time.
    </p>

    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; margin: 0 0 24px;">
        <tr>
            <td colspan="2" style="padding: 12px 14px; background-color: #f1f5f9; border-bottom: 1px solid #e2e8f0;">
                <p style="color: #334155; font-size: 12px; font-weight: 700; margin: 0; text-transform: uppercase; letter-spacing: 0.6px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    Recommended Available Times
                </p>
            </td>
        </tr>
        ${slotListHtml}
    </table>

    ${renderEmailButton(quoteLink, 'Choose Your Date & Time &rarr;', primaryColor)}

    <p style="color: #94a3b8; font-size: 13px; text-align: center; margin: 20px 0 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        Click the button above to pick your preferred slot on the customer portal.
    </p>`;

    const html = renderEmailLayout({
        companyName,
        primaryColor,
        logoUrl,
        badgeText: 'Schedule Appointment 📅',
        badgeVariant: 'purple',
        preheaderText: `Choose your service appointment window with ${companyName}`,
        bodyHtml,
        footerPhone: branding?.phone,
        footerEmail: branding?.fromEmail,
        footerAddress: branding?.address,
        footerWebsite: branding?.website
    });

    const text = `Hi ${customerName},\n\nYour quote has been approved! The next step is to schedule your service appointment.\n\nRecommended Available Times:\n${slotListText}\n\nChoose your preferred date and time on the portal:\n${quoteLink}\n\nThank you!\n${companyName}`;

    return sendEmailWithLog(
        customerEmail,
        `Schedule Your Service Appointment with ${companyName}`,
        html,
        text,
        fromEmail,
        fromName,
        {
            orgId,
            emailType: 'schedule_selection_request',
            replyTo: branding?.emailPrefix ? `${branding.emailPrefix}+Q-${quoteId}@service.dispatch-box.com` : undefined
        }
    );
}

