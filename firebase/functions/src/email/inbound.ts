import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as busboy from "busboy";
import * as sgMail from "@sendgrid/mail";
import { logGeminiUsage } from "../billing";
import { v4 as uuidv4 } from "uuid";
import { renderEmailLayout, renderEmailButton } from "./emailTemplate";
import { isAutoQuoteDraftEnabled, isFullQuoteAutomationEnabled, shouldAutoSendQuote } from "../twilio/voiceConfig";

// Initialize Firebase Admin if not already initialized
if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();

// Initialize SendGrid (lazy to avoid deploy analysis crashes)
const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
let sgMailInitialized = false;
function ensureSendGrid() {
    if (!sgMailInitialized && SENDGRID_API_KEY) {
        sgMail.setApiKey(SENDGRID_API_KEY);
        sgMailInitialized = true;
    }
}

// Initialize Gemini AI via centralized Vertex/Flash provider (Gemini 3.8 Flash)
import { getSyncFlashModel } from "../ai/aiConfig";
const model = getSyncFlashModel('gemini-3.8-flash');

// Default DispatchBox email domain for prefix-based routing
const DISPATCH_BOX_DOMAIN = "service.dispatch-box.com";
const APP_BASE_URL = "https://dispatch-box.com";

// ═══════════════════════════════════════════════════════════════
//  TYPES
// ═══════════════════════════════════════════════════════════════

type EmailIntent = "SERVICE_REQUEST" | "INQUIRY" | "SPAM_OR_IRRELEVANT";
type TriageMode = "SMART" | "ALWAYS_CREATE";

interface ParsedTicketData {
    customerName?: string;
    customerPhone?: string;
    customerAddress?: string;
    issueDescription: string;
    urgency: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    suggestedFixes: string[];
    missingFields: string[];
}

interface EmailClassification {
    intent: EmailIntent;
    confidence: number;
    ticketData: ParsedTicketData;
}

interface OrganizationData {
    id: string;
    name: string;
    slug: string;
    branding?: {
        primaryColor?: string;
        logoUrl?: string;
        companyName?: string;
    };
    inboundEmail: {
        prefix?: string;
        aliases?: string[];  // Additional prefix aliases (e.g., ["support.hitopplumbers", "billing.hitopplumbers"])
        customDomains?: string[];
        autoReplyEnabled: boolean;
        autoReplyTemplate?: string;
        triageMode?: TriageMode;
        autoQuoteOnEmail?: boolean;
        spamFilterEnabled?: boolean;
        forwardingEnabled?: boolean;
        forwardTo?: string;
        replyAsProxy?: boolean;
    };
    outboundEmail: {
        fromName: string;
        fromEmail: string;
        replyTo?: string;
    };
    autoQuoteEnabled?: boolean;
    autoApproveScheduling?: boolean;
}

// ═══════════════════════════════════════════════════════════════
//  MAIN HANDLER
// ═══════════════════════════════════════════════════════════════

/**
 * Handles inbound emails from SendGrid Inbound Parse Webhook.
 * Smart triage: trusted customers get auto-tickets, unknown senders
 * receive an intake form link, spam is silently discarded.
 */
export const handleInboundEmail = functions.https.onRequest(async (req, res) => {
    if (req.method !== "POST") {
        res.status(405).send("Method Not Allowed");
        return;
    }

    const busboyInstance = busboy({ headers: req.headers });
    const fields: { [key: string]: string } = {};

    busboyInstance.on("field", (fieldname, val) => {
        fields[fieldname] = val;
    });

    busboyInstance.on("finish", async () => {
        try {
            const emailBody = fields.text || fields.html || "";
            const fromEmail = parseEmailAddress(fields.from);
            const fromName = parseDisplayName(fields.from);
            const toEmail = parseEmailAddress(fields.to);
            const subject = fields.subject || "No Subject";

            console.log(`Received email from: ${fromEmail}, to: ${toEmail}, Subject: ${subject}`);

            // ── PROXY / CUSTOMER PLUS-ADDRESS REPLY DETECTION ──
            // Check if this is a reply routed via plus-addressing
            // e.g., acmeplumbing+T-abc123@dispatch-box.com or acmeplumbing+Q-xyz789@dispatch-box.com
            const plusMatch = toEmail.match(/^([^+]+)\+([^@]+)@/i);
            if (plusMatch) {
                const ref = plusMatch[2]; // e.g., "T-abc123" or "Q-xyz789"
                console.log(`Plus-addressed reply detected for ref: ${ref}`);
                const proxyLookup = await findOrganizationByRecipient(toEmail);
                if (proxyLookup) {
                    const org = proxyLookup.org;
                    if (ref.startsWith("Q-")) {
                        const quoteId = ref.substring(2);
                        console.log(`Routing customer quote response to handleQuoteCustomerResponse for quote: ${quoteId}`);
                        const { handleQuoteCustomerResponse } = require("./quoteNotifications");
                        const result = await handleQuoteCustomerResponse({
                            quoteId,
                            customerEmailOrPhone: fromEmail,
                            senderName: fromName || fromEmail,
                            messageText: emailBody,
                            channel: 'email',
                            orgId: org.id,
                            subject
                        });
                        res.status(200).send(`Quote response processed: ${result.intent}`);
                        return;
                    } else {
                        await handleProxyReply(fromEmail, fromName, subject, emailBody, fields.html || "", ref, org);
                        res.status(200).send("Proxy reply processed");
                        return;
                    }
                }
                console.warn(`No org found for proxy reply to: ${toEmail}`);
                res.status(200).send("No matching organization for proxy reply");
                return;
            }

            // 1. Find the organization for this email
            const orgLookup = await findOrganizationByRecipient(toEmail);

            if (!orgLookup) {
                console.log(`No organization found for recipient: ${toEmail}. Discarding.`);
                res.status(200).send("No matching organization");
                return;
            }

            const org = orgLookup.org;
            const matchedAlias = orgLookup.matchedAlias; // e.g., "support" if support.hitopplumbers@ was used

            console.log(`Routing to organization: ${org.name} (${org.id})`);

            const triageMode: TriageMode = org.inboundEmail?.triageMode || "SMART";
            const spamFilter = org.inboundEmail?.spamFilterEnabled !== false;

            // 2. Classify email with AI
            let classification: EmailClassification;
            try {
                classification = await classifyEmailWithAI(emailBody, subject);
            } catch (aiError) {
                console.warn("AI classification failed, treating as service request:", aiError);
                classification = {
                    intent: "SERVICE_REQUEST",
                    confidence: 0.5,
                    ticketData: {
                        issueDescription: `${subject}\n\n${emailBody}`.substring(0, 500),
                        urgency: "MEDIUM",
                        suggestedFixes: [],
                        missingFields: []
                    }
                };
            }

            // 3. LANE: Spam / Irrelevant — discard silently
            if (spamFilter && classification.intent === "SPAM_OR_IRRELEVANT" && classification.confidence > 0.7) {
                console.log(`Spam/irrelevant email discarded (confidence: ${classification.confidence})`);
                res.status(200).send("Email discarded as irrelevant");
                return;
            }

            // 4. Forward a copy to the org's real email (non-spam only)
            // We store the ticketId after triage so forwarding moves below triage lanes

            // 5. Check if sender is a known customer
            const existingCustomer = await findExistingCustomer(fromEmail, org.id);

            let ticketId: string | null = null;

            if (triageMode === "ALWAYS_CREATE" || existingCustomer) {
                // ── LANE: TRUSTED / ALWAYS_CREATE → auto-ticket ──
                ticketId = await handleTrustedSender(fromEmail, fromName, subject, classification.ticketData, org, existingCustomer, matchedAlias);
            } else {
                // ── LANE: UNKNOWN SENDER → intake form ──
                await handleUnknownSender(fromEmail, fromName, subject, emailBody, classification.ticketData, org);
            }

            // 6. Forward after triage so we have the ticketId for plus-addressing
            const forwardingEnabled = org.inboundEmail?.forwardingEnabled === true;
            const forwardTo = org.inboundEmail?.forwardTo;
            if (forwardingEnabled && forwardTo) {
                try {
                    const fwdPrefix = org.inboundEmail?.prefix || "service";
                    const fwdFrom = `${fwdPrefix}@dispatch-box.com`;
                    const replyAsProxy = org.inboundEmail?.replyAsProxy === true;

                    // If reply-as proxy is enabled and we have a ticket, set Reply-To
                    // to the plus-addressed proxy so replies come back through the system
                    let replyTo: { email: string; name: string };
                    if (replyAsProxy && ticketId) {
                        replyTo = {
                            email: `${fwdPrefix}+${ticketId}@dispatch-box.com`,
                            name: fromName || fromEmail
                        };
                    } else {
                        replyTo = { email: fromEmail, name: fromName || fromEmail };
                    }

                    ensureSendGrid();
                    await sgMail.send({
                        to: forwardTo,
                        from: { email: fwdFrom, name: `${org.name || "DispatchBox"} Inbound` },
                        replyTo,
                        subject: `[Fwd] ${subject}`,
                        text: `--- Forwarded from ${fromName || fromEmail} <${fromEmail}> ---\n\n${emailBody}`,
                        html: fields.html ? `<div style="padding:12px;background:#f3f4f6;border-left:4px solid #6366f1;margin-bottom:16px;font-size:13px;color:#6b7280;">Forwarded from <strong>${fromName || fromEmail}</strong> &lt;${fromEmail}&gt;</div>${fields.html}` : undefined
                    });
                    console.log(`Email forwarded to ${forwardTo}${replyAsProxy ? ` (reply-as proxy: ${replyTo.email})` : ""}`);
                } catch (fwdErr) {
                    console.error("Email forwarding failed (non-fatal):", fwdErr);
                }
            }

            // 7. Store inbound email in Firestore for the in-app inbox
            try {
                const mailbox = matchedAlias || 'primary';
                await db.collection(`organizations/${org.id}/emails`).add({
                    from: fromEmail,
                    fromName: fromName || '',
                    to: toEmail,
                    cc: fields.cc || null,
                    subject,
                    textBody: (emailBody || '').substring(0, 50000), // cap at 50k chars
                    htmlBody: (fields.html || '').substring(0, 100000),
                    mailbox,                    // "primary" | "support" | "billing" etc.
                    sourceAlias: matchedAlias || null,
                    ticketId: ticketId || null,
                    read: false,
                    starred: false,
                    archived: false,
                    direction: 'inbound',
                    intent: classification?.intent || null,
                    receivedAt: admin.firestore.FieldValue.serverTimestamp(),
                    createdAt: admin.firestore.FieldValue.serverTimestamp(),
                });
                console.log(`Email stored in inbox for org ${org.id} (mailbox: ${mailbox})`);

                // Sync to communication history for all customer accounts involved
                const participants = [fromEmail];
                if (fields.cc && typeof fields.cc === 'string') {
                    const ccEmails = fields.cc.split(',').map(e => {
                        const match = e.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9._-]+)/);
                        return match ? match[1].toLowerCase().trim() : e.toLowerCase().trim();
                    }).filter(Boolean);
                    participants.push(...ccEmails);
                }

                for (const email of participants) {
                    let customerId: string | null = null;
                    const custSnap = await db.collection("customers")
                        .where("email", "==", email)
                        .where("org_id", "==", org.id)
                        .limit(1)
                        .get();
                    if (!custSnap.empty) {
                        customerId = custSnap.docs[0].id;
                    } else {
                        const custSnapLegacy = await db.collection("customers")
                            .where("email", "==", email)
                            .where("organizationId", "==", org.id)
                            .limit(1)
                            .get();
                        if (!custSnapLegacy.empty) {
                            customerId = custSnapLegacy.docs[0].id;
                        }
                    }

                    if (customerId) {
                        await db.collection("communications").add({
                            org_id: org.id,
                            customer_id: customerId,
                            type: 'email',
                            direction: 'inbound',
                            status: 'received',
                            subject: subject,
                            content: emailBody,
                            from: fromEmail,
                            to: toEmail,
                            isAutomated: false,
                            containsPII: false,
                            isArchived: false,
                            createdAt: admin.firestore.FieldValue.serverTimestamp()
                        });
                    }
                }
            } catch (storeErr) {
                console.error("Failed to store email in inbox (non-fatal):", storeErr);
            }

            res.status(200).send("Email processed");
        } catch (error) {
            console.error("Error processing inbound email:", error);
            res.status(500).send("Internal Server Error");
        }
    });

    busboyInstance.end(req.rawBody);
});

// ═══════════════════════════════════════════════════════════════
//  TRIAGE LANES
// ═══════════════════════════════════════════════════════════════

/**
 * LANE: Trusted customer or ALWAYS_CREATE mode.
 * Auto-creates ticket, optionally runs auto-quote.
 * Returns the ticket ID for use in forwarding.
 */
async function handleTrustedSender(
    email: string,
    displayName: string,
    subject: string,
    ticketData: ParsedTicketData,
    org: OrganizationData,
    existingCustomer: admin.firestore.DocumentSnapshot | null,
    sourceAlias?: string | null
): Promise<string> {
    // Get or create customer ref
    let customerRef: admin.firestore.DocumentReference;
    let isNew = false;

    if (existingCustomer) {
        customerRef = existingCustomer.ref;
        console.log(`Trusted customer found: ${existingCustomer.id}`);
    } else {
        // ALWAYS_CREATE mode — register new customer as LEAD
        const newRef = db.collection("customers").doc();
        await newRef.set({
            email,
            name: ticketData.customerName || displayName || "Unknown",
            phone: ticketData.customerPhone || "",
            address: ticketData.customerAddress || "",
            org_id: org.id,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            type: "LEAD"
        });
        customerRef = newRef;
        isNew = true;
    }

    // Create ticket
    const ticketRef = await db.collection("tickets").add({
        requestorEmail: email,
        customerRef,
        customerName: existingCustomer?.data()?.name || ticketData.customerName || displayName,
        subject,
        description: ticketData.issueDescription,
        urgency: ticketData.urgency,
        suggestedFixes: ticketData.suggestedFixes,
        status: "PENDING",
        source: "EMAIL",
        sourceAlias: sourceAlias || null, // e.g., "support" if support.hitopplumbers@ was used
        organizationId: org.id,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        aiAnalysis: ticketData
    });

    console.log(`Ticket created: ${ticketRef.id} for trusted sender ${email}`);

    // Auto-quote respects separated Quotes Automation ('manual' | 'partial' | 'auto')
    const hasExplicitQuoteAuto = typeof (org as any)?.automation?.quotes === 'string';
    const shouldAutoQuote = hasExplicitQuoteAuto
        ? isAutoQuoteDraftEnabled(org)
        : (org.inboundEmail?.autoQuoteOnEmail === true || isAutoQuoteDraftEnabled(org));
    const fullAutoQuote = isFullQuoteAutomationEnabled(org);
    let autoQuoteInfo = '';

    if (shouldAutoQuote) {
        try {
            const { autoCreateJobAndQuote } = require("../portal");
            const custName = existingCustomer?.data()?.name || ticketData.customerName || displayName;
            const custPhone = existingCustomer?.data()?.phone || ticketData.customerPhone || '';
            const custAddress = existingCustomer?.data()?.address || ticketData.customerAddress || '';
            const result = await autoCreateJobAndQuote(org.id, ticketRef.id, {
                customerName: custName,
                customerPhone: custPhone,
                customerEmail: email,
                address: custAddress,
                description: ticketData.issueDescription,
                urgency: ticketData.urgency?.toLowerCase() || 'normal',
                customerId: existingCustomer?.id || customerRef.id,
                photoUrls: [],
            });
            if (
                result.quoteId &&
                shouldAutoSendQuote({ fullAutoQuote, outOfScope: result.scopeReview?.outOfScope })
            ) {
                const { dispatchAutoApprovedQuote } = require("./quoteNotifications");
                const dispatchRes = await dispatchAutoApprovedQuote({
                    orgId: org.id,
                    quoteId: result.quoteId,
                    jobId: result.jobId,
                    customerName: custName,
                    customerEmail: email,
                    customerPhone: custPhone || undefined,
                    preferredChannel: 'email',
                });
                autoQuoteInfo = dispatchRes?.quoteUrl
                    ? `\nWe've prepared an initial estimate for your review: ${dispatchRes.quoteUrl}`
                    : `\nWe've prepared an initial estimate for your review.`;
            } else {
                console.log(`[InboundEmail] Quote ${result.quoteId || 'none'} held in draft for dispatcher/tech review (fullAuto=${fullAutoQuote}, outOfScope=${Boolean(result.scopeReview?.outOfScope)})`);
            }
        } catch (err) {
            console.error("Auto-quote on email failed (non-fatal):", err);
        }
    }

    // Send confirmation email
    if (org.inboundEmail?.autoReplyEnabled !== false) {
        // Use the org's dispatch-box address (prefix-based) for consistent branding
        const orgPrefix = org.inboundEmail?.prefix || '';
        const fromAddress = orgPrefix
            ? `${orgPrefix}@service.dispatch-box.com`
            : (org.outboundEmail?.fromEmail || "service@dispatch-box.com");
        const fromNameStr = org.outboundEmail?.fromName || org.name || "DispatchBox";
        const replyToAddr = fromAddress; // replies go back to the org's mailbox

        if (ticketData.missingFields.length > 0 && isNew) {
            await sendEmailReply(
                email,
                `Re: ${subject}`,
                `Hello${ticketData.customerName ? ` ${ticketData.customerName}` : ''},\n\nWe received your request and created a ticket. However, we need a bit more information to assist you efficiently.\n\nPlease reply with the following:\n- ${ticketData.missingFields.join("\n- ")}\n${autoQuoteInfo}\nThank you!\n${fromNameStr}`,
                fromAddress,
                fromNameStr,
                org.id,
                replyToAddr
            );
        } else {
            await sendEmailReply(
                email,
                `Re: ${subject}`,
                org.inboundEmail?.autoReplyTemplate ||
                `Hello${existingCustomer?.data()?.name ? ` ${existingCustomer.data()?.name}` : ''},\n\nYour service request has been received and a ticket has been created. A technician will review your issue shortly.\n\nSummary: ${ticketData.issueDescription}${autoQuoteInfo}\n\nThank you for choosing ${fromNameStr}!`,
                fromAddress,
                fromNameStr,
                org.id,
                replyToAddr
            );
        }
    }

    return ticketRef.id;
}

/**
 * PROXY REPLY HANDLER.
 * When the org owner replies to a forwarded email, the reply comes to
 * {prefix}+{ticketId}@dispatch-box.com. This function relays it to the
 * original customer from the dispatch-box address and logs it on the ticket.
 */
async function handleProxyReply(
    fromEmail: string,
    fromName: string,
    subject: string,
    textBody: string,
    htmlBody: string,
    ticketRef: string,
    org: OrganizationData
) {
    // Look up the ticket to find the original customer email
    const ticketDoc = await db.collection("tickets").doc(ticketRef).get();

    if (!ticketDoc.exists) {
        console.warn(`Proxy reply: ticket ${ticketRef} not found`);
        return;
    }

    const ticket = ticketDoc.data()!;
    const customerEmail = ticket.requestorEmail;

    if (!customerEmail) {
        console.warn(`Proxy reply: no requestorEmail on ticket ${ticketRef}`);
        return;
    }

    // Verify this reply is from the org owner (forwardTo matches sender)
    const forwardTo = org.inboundEmail?.forwardTo;
    if (forwardTo && fromEmail.toLowerCase() !== forwardTo.toLowerCase()) {
        console.warn(`Proxy reply: sender ${fromEmail} doesn't match forwardTo ${forwardTo}. Allowing anyway for flexibility.`);
    }

    // Send the reply to the customer from the dispatch-box address
    const prefix = org.inboundEmail?.prefix || "service";
    const dispatchBoxFrom = `${prefix}@dispatch-box.com`;
    const orgDisplayName = org.outboundEmail?.fromName || org.name || "DispatchBox";

    ensureSendGrid();
    await sgMail.send({
        to: customerEmail,
        from: { email: dispatchBoxFrom, name: orgDisplayName },
        replyTo: { email: dispatchBoxFrom, name: orgDisplayName },
        subject: subject.startsWith("Re:") ? subject : `Re: ${subject}`,
        text: textBody,
        html: htmlBody || undefined
    });

    console.log(`Proxy reply sent to ${customerEmail} from ${dispatchBoxFrom} (ticket: ${ticketRef})`);

    // Log the reply as activity on the ticket
    await db.collection("tickets").doc(ticketRef).collection("activity").add({
        type: "EMAIL_REPLY",
        direction: "OUTBOUND",
        from: dispatchBoxFrom,
        to: customerEmail,
        subject,
        body: textBody.substring(0, 2000),
        sentBy: fromEmail, // the org owner who actually replied
        createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Log to email_logs for customer history
    try {
        await db.collection("email_logs").add({
            to: customerEmail,
            from: dispatchBoxFrom,
            fromName: orgDisplayName,
            subject: subject.startsWith("Re:") ? subject : `Re: ${subject}`,
            htmlBody: (htmlBody || '').substring(0, 50000),
            status: "sent",
            type: "proxy_reply",
            orgId: org.id,
            direction: "outbound",
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
    } catch (logErr) {
        console.error("Failed to log proxy reply to email_logs (non-fatal):", logErr);
    }

    // Store in org inbox
    try {
        await db.collection(`organizations/${org.id}/emails`).add({
            from: dispatchBoxFrom,
            fromName: orgDisplayName,
            to: customerEmail,
            subject: subject.startsWith("Re:") ? subject : `Re: ${subject}`,
            textBody: (textBody || '').substring(0, 50000),
            htmlBody: (htmlBody || '').substring(0, 100000),
            mailbox: 'primary',
            sourceAlias: null,
            ticketId: ticketRef,
            read: true,
            starred: false,
            archived: false,
            direction: 'outbound',
            intent: null,
            emailType: 'proxy_reply',
            receivedAt: admin.firestore.FieldValue.serverTimestamp(),
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
    } catch (storeErr) {
        console.error("Failed to store proxy reply in org inbox (non-fatal):", storeErr);
    }
}

/**
 * LANE: Unknown sender in SMART mode.
 * Creates a pending intake and sends a form link.
 */
async function handleUnknownSender(
    email: string,
    displayName: string,
    subject: string,
    originalBody: string,
    ticketData: ParsedTicketData,
    org: OrganizationData
) {
    // Check for existing pending intake to avoid spamming
    const existingIntake = await db.collection("pending_intakes")
        .where("senderEmail", "==", email)
        .where("orgId", "==", org.id)
        .where("status", "==", "PENDING")
        .limit(1)
        .get();

    if (!existingIntake.empty) {
        console.log(`Pending intake already exists for ${email} → ${org.id}. Skipping duplicate.`);
        return;
    }

    const token = uuidv4();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 48);

    await db.collection("pending_intakes").doc(token).set({
        token,
        orgId: org.id,
        senderEmail: email,
        senderName: ticketData.customerName || displayName || "",
        originalSubject: subject,
        originalBody: originalBody.substring(0, 2000),
        aiAnalysis: ticketData,
        status: "PENDING",
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        expiresAt: admin.firestore.Timestamp.fromDate(expiresAt)
    });

    console.log(`Pending intake created: ${token} for unknown sender ${email}`);

    // Send intake form email
    const fromAddress = org.outboundEmail?.fromEmail || "service@dispatch-box.com";
    const fromNameStr = org.outboundEmail?.fromName || org.name || "DispatchBox";
    const themeColor = org.branding?.primaryColor || "#3B82F6";
    const companyName = org.branding?.companyName || org.name;
    const logoUrl = org.branding?.logoUrl || "";
    const intakeUrl = `${APP_BASE_URL}/intake/${token}`;
    // Use the org's dispatch-box address for the from and reply-to
    const orgPrefix = org.inboundEmail?.prefix || '';
    const orgFromAddr = orgPrefix
        ? `${orgPrefix}@service.dispatch-box.com`
        : fromAddress;
    const replyToAddr = orgFromAddr;

    const htmlBody = buildIntakeFormEmail({
        recipientName: ticketData.customerName || displayName || "there",
        issueSummary: ticketData.issueDescription,
        intakeUrl,
        companyName,
        themeColor,
        logoUrl,
        expiresIn: "48 hours"
    });

    const textBody = `Hi ${ticketData.customerName || displayName || "there"},\n\nWe received your email about: ${ticketData.issueDescription}\n\nTo get a technician assigned to your request, we need a few more details. Please complete this short form:\n\n${intakeUrl}\n\nThis link expires in 48 hours.\n\nThanks,\n${companyName}`;

    await sendHtmlEmailReply(
        email,
        `Action Required — Complete Your Service Request`,
        textBody,
        htmlBody,
        orgFromAddr,
        fromNameStr,
        org.id,
        replyToAddr
    );
}

// ═══════════════════════════════════════════════════════════════
//  AI CLASSIFICATION
// ═══════════════════════════════════════════════════════════════

/**
 * Uses Gemini to classify the email intent AND extract ticket data.
 */
async function classifyEmailWithAI(text: string, subject: string): Promise<EmailClassification> {
    const prompt = `
    You are an AI assistant for a Field Service Management company.
    Analyze the following email to classify its intent and extract ticket information.
    
    Subject: ${subject}
    Body: ${text}

    Respond in JSON format:
    {
      "intent": "SERVICE_REQUEST" | "INQUIRY" | "SPAM_OR_IRRELEVANT",
      "intentConfidence": 0.0 to 1.0,
      "customerName": "(string, if present)",
      "customerPhone": "(string, if present)",
      "customerAddress": "(string, if present)",
      "issueDescription": "(summary of the problem or inquiry)",
      "urgency": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
      "suggestedFixes": ["array of technical suggestions"],
      "missingFields": ["which of 'customerName', 'customerPhone', 'customerAddress' are missing"]
    }

    Intent classification rules:
    - SERVICE_REQUEST: customer needs work done (repair, install, fix, broken, leak, etc.)
    - INQUIRY: general question, pricing inquiry, availability check
    - SPAM_OR_IRRELEVANT: marketing emails, auto-replies, out-of-office, newsletters, unsubscribe notices, promotional content
    
    Respond ONLY with valid JSON, no markdown.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;

    if (response.usageMetadata?.totalTokenCount) {
        await logGeminiUsage(response.usageMetadata.totalTokenCount, 'gemini-3.5-flash', "classifyEmailWithAI");
    }

    const textResponse = response.candidates?.[0].content.parts[0].text || "{}";
    const jsonString = textResponse.replace(/```json/g, "").replace(/```/g, "").trim();

    try {
        const parsed = JSON.parse(jsonString);
        return {
            intent: parsed.intent || "SERVICE_REQUEST",
            confidence: parsed.intentConfidence || 0.5,
            ticketData: {
                customerName: parsed.customerName,
                customerPhone: parsed.customerPhone,
                customerAddress: parsed.customerAddress,
                issueDescription: parsed.issueDescription || text.substring(0, 500),
                urgency: parsed.urgency || "MEDIUM",
                suggestedFixes: parsed.suggestedFixes || [],
                missingFields: parsed.missingFields || []
            }
        };
    } catch (e) {
        console.error("Failed to parse AI classification:", textResponse);
        return {
            intent: "SERVICE_REQUEST",
            confidence: 0.5,
            ticketData: {
                issueDescription: text.substring(0, 500),
                urgency: "MEDIUM",
                suggestedFixes: [],
                missingFields: []
            }
        };
    }
}

// ═══════════════════════════════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════════════════════════════

/**
 * Looks up organization by the recipient email address.
 */
interface OrgLookupResult {
    org: OrganizationData;
    matchedAlias: string | null; // The alias label (e.g., "support") if an alias was matched, null if primary prefix
}

async function findOrganizationByRecipient(toEmail: string): Promise<OrgLookupResult | null> {
    const [localPart, domain] = toEmail.toLowerCase().split("@");

    // Strip plus-addressing suffix: "acmeplumbing+T-123" → "acmeplumbing"
    const prefix = localPart.includes("+") ? localPart.split("+")[0] : localPart;

    if (domain === DISPATCH_BOX_DOMAIN || domain === "dispatch-box.com") {
        // 1. Try exact primary prefix match
        const orgsSnapshot = await db.collection("organizations")
            .where("inboundEmail.prefix", "==", prefix)
            .limit(1)
            .get();

        if (!orgsSnapshot.empty) {
            const doc = orgsSnapshot.docs[0];
            return { org: { id: doc.id, ...doc.data() } as OrganizationData, matchedAlias: null };
        }

        // 2. Try alias match — aliases are stored as full prefixes like "support.hitopplumbers"
        //    or short labels "support" that combine with the org's primary prefix.
        //    Check inboundEmail.aliases array via array-contains.
        const aliasSnapshot = await db.collection("organizations")
            .where("inboundEmail.aliases", "array-contains", prefix)
            .limit(1)
            .get();

        if (!aliasSnapshot.empty) {
            const doc = aliasSnapshot.docs[0];
            const orgData = { id: doc.id, ...doc.data() } as OrganizationData;
            // Derive the alias label — if alias is "support.hitopplumbers" and org prefix is "hitopplumbers",
            // the label is "support". If alias is just "support", the label is "support".
            const orgPrefix = orgData.inboundEmail?.prefix || '';
            let aliasLabel = prefix;
            if (orgPrefix && prefix.endsWith(`.${orgPrefix}`)) {
                aliasLabel = prefix.replace(`.${orgPrefix}`, '');
            }
            console.log(`Matched email alias: ${prefix} → org ${orgData.name} (alias label: ${aliasLabel})`);
            return { org: orgData, matchedAlias: aliasLabel };
        }
    }

    // Check for custom domain match
    const allOrgsSnapshot = await db.collection("organizations").get();
    for (const doc of allOrgsSnapshot.docs) {
        const orgData = doc.data();
        const customDomains = orgData.inboundEmail?.customDomains || [];

        if (customDomains.some((d: string) =>
            d.toLowerCase() === toEmail.toLowerCase() ||
            d.toLowerCase() === `@${domain}`
        )) {
            return { org: { id: doc.id, ...orgData } as OrganizationData, matchedAlias: null };
        }
    }

    return null;
}

/**
 * Finds an existing customer by email within an organization.
 */
async function findExistingCustomer(email: string, orgId: string): Promise<admin.firestore.DocumentSnapshot | null> {
    // Try org_id field
    let snapshot = await db.collection("customers")
        .where("email", "==", email)
        .where("org_id", "==", orgId)
        .limit(1)
        .get();

    if (!snapshot.empty) return snapshot.docs[0];

    // Try organizationId field (legacy)
    snapshot = await db.collection("customers")
        .where("email", "==", email)
        .where("organizationId", "==", orgId)
        .limit(1)
        .get();

    if (!snapshot.empty) return snapshot.docs[0];

    return null;
}

/** Extracts the email address from a "Name <email@example.com>" string. */
function parseEmailAddress(fromHeader: string): string {
    if (!fromHeader) return "unknown@example.com";
    const match = fromHeader.match(/<(.+)>/);
    return match ? match[1] : fromHeader.trim();
}

/** Extracts the display name from a "Name <email@example.com>" string. */
function parseDisplayName(fromHeader: string): string {
    if (!fromHeader) return "";
    const match = fromHeader.match(/^(.+?)\s*</);
    return match ? match[1].replace(/"/g, "").trim() : "";
}

/** Sends a plain text email via SendGrid and logs it. */
async function sendEmailReply(
    to: string, subject: string, text: string,
    fromEmail: string = "service@dispatch-box.com",
    fromName: string = "DispatchBox",
    orgId?: string,
    replyTo?: string
) {
    if (!SENDGRID_API_KEY) {
        console.warn("SendGrid API Key not set. Skipping email send.");
        return;
    }
    try {
        ensureSendGrid();
        await sgMail.send({
            to,
            from: { email: fromEmail, name: fromName },
            ...(replyTo ? { replyTo: { email: replyTo, name: fromName } } : {}),
            subject,
            text
        });
        console.log(`Email sent to ${to} from ${fromName} <${fromEmail}>${replyTo ? ` (reply-to: ${replyTo})` : ''}`);

        // Log to email_logs for customer history
        await db.collection("email_logs").add({
            to,
            from: fromEmail,
            fromName,
            subject,
            status: "sent",
            type: "auto_reply",
            orgId: orgId || null,
            direction: "outbound",
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Store in org inbox
        if (orgId) {
            await db.collection(`organizations/${orgId}/emails`).add({
                from: fromEmail,
                fromName,
                to,
                subject,
                textBody: (text || '').substring(0, 50000),
                htmlBody: '',
                mailbox: 'primary',
                sourceAlias: null,
                ticketId: null,
                read: true,
                starred: false,
                archived: false,
                direction: 'outbound',
                intent: null,
                emailType: 'auto_reply',
                receivedAt: admin.firestore.FieldValue.serverTimestamp(),
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });
        }
    } catch (error) {
        console.error("Error sending email:", error);
    }
}

/** Sends an HTML + text email via SendGrid and logs it. */
async function sendHtmlEmailReply(
    to: string, subject: string, text: string, html: string,
    fromEmail: string = "service@dispatch-box.com",
    fromName: string = "DispatchBox",
    orgId?: string,
    replyTo?: string
) {
    if (!SENDGRID_API_KEY) {
        console.warn("SendGrid API Key not set. Skipping email send.");
        return;
    }
    try {
        ensureSendGrid();
        await sgMail.send({
            to,
            from: { email: fromEmail, name: fromName },
            ...(replyTo ? { replyTo: { email: replyTo, name: fromName } } : {}),
            subject,
            text,
            html
        });
        console.log(`HTML email sent to ${to} from ${fromName} <${fromEmail}>${replyTo ? ` (reply-to: ${replyTo})` : ''}`);

        // Log to email_logs for customer history
        await db.collection("email_logs").add({
            to,
            from: fromEmail,
            fromName,
            subject,
            htmlBody: (html || '').substring(0, 50000),
            status: "sent",
            type: "auto_reply",
            orgId: orgId || null,
            direction: "outbound",
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // Store in org inbox
        if (orgId) {
            await db.collection(`organizations/${orgId}/emails`).add({
                from: fromEmail,
                fromName,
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
                emailType: 'auto_reply',
                receivedAt: admin.firestore.FieldValue.serverTimestamp(),
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });
        }
    } catch (error) {
        console.error("Error sending HTML email:", error);
    }
}

// ═══════════════════════════════════════════════════════════════
//  BRANDED HTML EMAIL TEMPLATE
// ═══════════════════════════════════════════════════════════════

function buildIntakeFormEmail(opts: {
    recipientName: string;
    issueSummary: string;
    intakeUrl: string;
    companyName: string;
    themeColor: string;
    logoUrl: string;
    expiresIn: string;
}): string {
    const { recipientName, issueSummary, intakeUrl, companyName, themeColor, logoUrl, expiresIn } = opts;

    const bodyHtml = `
    <p style="color: #0f172a; font-size: 18px; font-weight: 700; margin: 0 0 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        Hi ${recipientName},
    </p>
    <p style="color: #475569; font-size: 15px; line-height: 1.6; margin: 0 0 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        We received your email inquiry and it looks like you need help with:
    </p>

    <!-- Issue Summary Card -->
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f8fafc; border-left: 4px solid ${themeColor}; border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px 20px; margin: 0 0 24px;">
        <tr>
            <td>
                <p style="color: #1e293b; font-size: 14px; line-height: 1.6; margin: 0; font-style: italic; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    "${issueSummary}"
                </p>
            </td>
        </tr>
    </table>

    <p style="color: #475569; font-size: 14px; line-height: 1.6; margin: 0 0 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        To get a certified service technician assigned to your request right away, please confirm a few quick details:
    </p>

    ${renderEmailButton(intakeUrl, 'Complete Your Request &rarr;', themeColor)}

    <p style="color: #94a3b8; font-size: 13px; text-align: center; margin: 20px 0 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
        This secure link expires in ${expiresIn}. If you didn't initiate this request, you can safely ignore this message.
    </p>`;

    return renderEmailLayout({
        companyName,
        primaryColor: themeColor,
        logoUrl,
        badgeText: 'Complete Service Request',
        badgeVariant: 'info',
        preheaderText: `Complete your service request with ${companyName}`,
        bodyHtml
    });
}
