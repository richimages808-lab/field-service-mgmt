/**
 * Unified Custom Domain & Email Integration Manager
 *
 * Replaces fragmented schema writes across customDomainService.ts / domainService.ts
 * with one coherent pipeline supporting:
 * 1. Website / Customer Portal Hostname Routing (Cloudflare for SaaS CNAME + optional Firebase Hosting API)
 * 2. Outbound Branded Email Authentication (SendGrid Domain Auth / DKIM — zero impact to existing MX)
 * 3. Safe Inbound Email Routing (Keep existing Gmail/M365, optional inbound subdomain MX, or ImprovMX forwarding)
 * 4. Public hostname-to-tenant lookup (`custom_domain_hosts/{hostname}`) for unauthenticated SPA boot
 */

import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as crypto from "crypto";
import * as dns from "dns";
import {
    DnsRecordSpec,
    EmailRoutingMode,
    HostingTarget,
    buildCustomerDnsRecords,
    buildDomainConnectApplyQuery,
    buildDomainConnectVariables,
    extractApexDomain,
    extractCustomDomainString,
    isSubdomainHostname,
    isValidHostname,
    normalizeCustomHostname,
    normalizeInboundSubdomain,
    resolveEmailRoutingMode,
} from "./customDomainHelper";

if (!admin.apps.length) {
    admin.initializeApp();
}

const db = admin.firestore();
const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || "";
const CLOUDFLARE_API_TOKEN = process.env.CLOUDFLARE_API_TOKEN || "";
const CLOUDFLARE_ZONE_ID = process.env.CLOUDFLARE_ZONE_ID || "";
const IMPROVMX_API_KEY = process.env.IMPROVMX_API_KEY || "";

function getProjectId(): string {
    return (
        process.env.GCLOUD_PROJECT ||
        process.env.GCP_PROJECT ||
        (process.env.FIREBASE_CONFIG ? JSON.parse(process.env.FIREBASE_CONFIG).projectId : "") ||
        "maintenancemanager-c5533"
    );
}

function getHostingSiteId(): string {
    return process.env.FIREBASE_HOSTING_SITE_ID || getProjectId();
}

function isSandboxEnv(): boolean {
    const pid = getProjectId();
    return pid === "dispatch-box-sb" || pid.includes("-sb");
}

function resolveDefaultHostingTarget(requested?: string): HostingTarget {
    if (requested === "cloudflare_saas" || requested === "firebase_hosting") {
        return requested;
    }
    if (CLOUDFLARE_API_TOKEN && CLOUDFLARE_ZONE_ID) {
        return "cloudflare_saas";
    }
    return isSandboxEnv() ? "firebase_hosting" : "cloudflare_saas";
}

function resolveHostingCnameTarget(target: HostingTarget): string {
    if (target === "cloudflare_saas") {
        return process.env.CLOUDFLARE_SAAS_CNAME_TARGET || "customers.dispatch-box.com";
    }
    return `${getHostingSiteId()}.web.app`;
}

async function assertOrgAccess(uid: string, orgId: string): Promise<void> {
    const userDoc = await db.collection("users").doc(uid).get();
    if (!userDoc.exists) {
        throw new functions.https.HttpsError("permission-denied", "User profile not found");
    }
    const userData = userDoc.data() || {};
    const userOrg = userData.org_id || userData.orgId;
    const isSiteAdmin = userData.role === "site_admin" || userData.role === "admin";
    if (userOrg !== orgId && !isSiteAdmin) {
        throw new functions.https.HttpsError(
            "permission-denied",
            "You do not have permission to manage custom domains for this organization"
        );
    }
}

// ============================================
// SENDGRID WHITELABEL API HELPERS
// ============================================

async function sendGridRequest(method: string, path: string, body?: unknown): Promise<any> {
    if (!SENDGRID_API_KEY) {
        throw new Error("SENDGRID_API_KEY not configured");
    }
    const response = await fetch(`https://api.sendgrid.com/v3${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${SENDGRID_API_KEY}`,
            "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    if (!response.ok) {
        throw new Error(`SendGrid API error ${response.status}: ${text}`);
    }
    return text ? JSON.parse(text) : {};
}

function extractSendGridDnsList(sgDomainObj: any): Array<{ host: string; type: string; value: string }> {
    const records: Array<{ host: string; type: string; value: string }> = [];
    if (!sgDomainObj?.dns || typeof sgDomainObj.dns !== "object") return records;
    for (const [, val] of Object.entries(sgDomainObj.dns as Record<string, any>)) {
        if (val && typeof val === "object" && val.host && val.type && val.data) {
            records.push({
                host: String(val.host),
                type: String(val.type).toUpperCase(),
                value: String(val.data),
            });
        }
    }
    return records;
}

async function ensureSendGridDomainAuth(apexDomain: string): Promise<{
    domainId: number | null;
    records: Array<{ host: string; type: string; value: string }>;
    valid: boolean;
    error?: string;
}> {
    if (!SENDGRID_API_KEY) {
        return { domainId: null, records: [], valid: false, error: "SENDGRID_API_KEY not configured" };
    }
    try {
        const sgResult = await sendGridRequest("POST", "/whitelabel/domains", {
            domain: apexDomain,
            automatic_security: true,
            custom_spf: false,
            default: false,
        });
        return {
            domainId: sgResult.id || null,
            records: extractSendGridDnsList(sgResult),
            valid: Boolean(sgResult.valid),
        };
    } catch (createErr) {
        // Fallback: lookup existing authenticated domain in SendGrid for this apex domain
        try {
            const existing = await sendGridRequest("GET", `/whitelabel/domains?domain=${encodeURIComponent(apexDomain)}`);
            const match = Array.isArray(existing)
                ? existing.find((d: any) => normalizeCustomHostname(d.domain) === apexDomain)
                : null;
            if (match) {
                return {
                    domainId: match.id || null,
                    records: extractSendGridDnsList(match),
                    valid: Boolean(match.valid),
                };
            }
        } catch {
            // ignore secondary lookup error
        }
        return {
            domainId: null,
            records: [],
            valid: false,
            error: (createErr as Error).message,
        };
    }
}

// ============================================
// CLOUDFLARE FOR SAAS API HELPERS (OPTIONAL ENV)
// ============================================

interface CloudflareHostnameState {
    registered: boolean;
    customHostnameId?: string;
    status?: string;
    sslStatus?: string;
    dcvRecords: Array<{ host: string; type: string; value: string }>;
    error?: string;
}

async function cfRequest(method: string, path: string, body?: unknown): Promise<any> {
    const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`,
            "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    const json = await response.json();
    if (!response.ok || json.success === false) {
        const errMsg = json?.errors?.[0]?.message || `Cloudflare API error ${response.status}`;
        throw new Error(errMsg);
    }
    return json.result;
}

function parseCloudflareDcv(cfResult: any): Array<{ host: string; type: string; value: string }> {
    const out: Array<{ host: string; type: string; value: string }> = [];
    if (cfResult?.ownership_verification?.name && cfResult?.ownership_verification?.value) {
        out.push({
            host: cfResult.ownership_verification.name,
            type: (cfResult.ownership_verification.type || "TXT").toUpperCase(),
            value: cfResult.ownership_verification.value,
        });
    }
    const validationRecords = cfResult?.ssl?.validation_records;
    if (Array.isArray(validationRecords)) {
        for (const rec of validationRecords) {
            if (rec?.txt_name && rec?.txt_value) {
                out.push({
                    host: rec.txt_name,
                    type: "TXT",
                    value: rec.txt_value,
                });
            }
        }
    }
    return out;
}

async function tryRegisterCloudflareCustomHostname(hostname: string): Promise<CloudflareHostnameState> {
    if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ZONE_ID) {
        return { registered: false, dcvRecords: [], error: "Cloudflare API credentials not configured" };
    }
    try {
        const result = await cfRequest("POST", `/zones/${CLOUDFLARE_ZONE_ID}/custom_hostnames`, {
            hostname,
            ssl: {
                method: "txt",
                type: "dv",
                settings: { min_tls_version: "1.2" },
            },
        });
        return {
            registered: true,
            customHostnameId: result.id,
            status: result.status,
            sslStatus: result.ssl?.status,
            dcvRecords: parseCloudflareDcv(result),
        };
    } catch {
        try {
            const list = await cfRequest(
                "GET",
                `/zones/${CLOUDFLARE_ZONE_ID}/custom_hostnames?hostname=${encodeURIComponent(hostname)}`
            );
            const match = Array.isArray(list) ? list[0] : null;
            if (match) {
                return {
                    registered: true,
                    customHostnameId: match.id,
                    status: match.status,
                    sslStatus: match.ssl?.status,
                    dcvRecords: parseCloudflareDcv(match),
                };
            }
        } catch (getErr) {
            return { registered: false, dcvRecords: [], error: (getErr as Error).message };
        }
        return { registered: false, dcvRecords: [], error: "Unable to create Cloudflare custom hostname" };
    }
}

async function tryCheckCloudflareCustomHostname(customHostnameId?: string, hostname?: string): Promise<CloudflareHostnameState | null> {
    if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ZONE_ID) return null;
    try {
        let result: any = null;
        if (customHostnameId) {
            result = await cfRequest("GET", `/zones/${CLOUDFLARE_ZONE_ID}/custom_hostnames/${customHostnameId}`);
        } else if (hostname) {
            const list = await cfRequest(
                "GET",
                `/zones/${CLOUDFLARE_ZONE_ID}/custom_hostnames?hostname=${encodeURIComponent(hostname)}`
            );
            result = Array.isArray(list) ? list[0] : null;
        }
        if (!result) return null;
        return {
            registered: true,
            customHostnameId: result.id,
            status: result.status,
            sslStatus: result.ssl?.status,
            dcvRecords: parseCloudflareDcv(result),
        };
    } catch (err) {
        return { registered: false, dcvRecords: [], error: (err as Error).message };
    }
}

async function tryDeleteCloudflareCustomHostname(customHostnameId?: string): Promise<void> {
    if (!CLOUDFLARE_API_TOKEN || !CLOUDFLARE_ZONE_ID || !customHostnameId) return;
    try {
        await cfRequest("DELETE", `/zones/${CLOUDFLARE_ZONE_ID}/custom_hostnames/${customHostnameId}`);
    } catch (err) {
        console.warn("[CustomDomain] Non-fatal Cloudflare delete error:", (err as Error).message);
    }
}

// ============================================
// FIREBASE HOSTING CUSTOM DOMAINS v1beta1 API
// ============================================

interface FirebaseHostingDomainState {
    registered: boolean;
    hostState?: string;
    ownershipState?: string;
    certState?: string;
    dnsUpdates: Array<{ host: string; type: string; value: string }>;
    error?: string;
}

async function getGcpAccessToken(): Promise<string | null> {
    try {
        const credential = admin.app().options.credential || admin.credential.applicationDefault();
        const tokenObj = await credential.getAccessToken();
        return tokenObj?.access_token || null;
    } catch {
        return null;
    }
}

function parseFirebaseDnsUpdates(payload: any): Array<{ host: string; type: string; value: string }> {
    const out: Array<{ host: string; type: string; value: string }> = [];
    const desired = payload?.requiredDnsUpdates?.desired;
    if (!Array.isArray(desired)) return out;
    for (const set of desired) {
        if (!Array.isArray(set?.records)) continue;
        for (const rec of set.records) {
            if (rec?.domainName && rec?.type && rec?.rdata) {
                out.push({
                    host: String(rec.domainName),
                    type: String(rec.type).toUpperCase(),
                    value: String(rec.rdata),
                });
            }
        }
    }
    return out;
}

async function trySyncFirebaseHostingDomain(hostname: string, createIfMissing = false): Promise<FirebaseHostingDomainState> {
    const projectId = getProjectId();
    const siteId = getHostingSiteId();
    const accessToken = await getGcpAccessToken();
    if (!accessToken) {
        return { registered: false, dnsUpdates: [], error: "No GCP access token available" };
    }
    const baseUrl = `https://firebasehosting.googleapis.com/v1beta1/projects/${projectId}/sites/${siteId}/customDomains`;

    try {
        if (createIfMissing) {
            await fetch(`${baseUrl}?customDomainId=${encodeURIComponent(hostname)}`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({}),
            });
        }

        const getRes = await fetch(`${baseUrl}/${encodeURIComponent(hostname)}`, {
            method: "GET",
            headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (!getRes.ok) {
            const errText = await getRes.text();
            return { registered: false, dnsUpdates: [], error: `Firebase Hosting API ${getRes.status}: ${errText}` };
        }
        const json = await getRes.json();
        return {
            registered: true,
            hostState: json.hostState,
            ownershipState: json.ownershipState,
            certState: json.cert?.state || json.certState,
            dnsUpdates: parseFirebaseDnsUpdates(json),
        };
    } catch (err) {
        return { registered: false, dnsUpdates: [], error: (err as Error).message };
    }
}

async function tryDeleteFirebaseHostingDomain(hostname: string): Promise<void> {
    const projectId = getProjectId();
    const siteId = getHostingSiteId();
    const accessToken = await getGcpAccessToken();
    if (!accessToken) return;
    try {
        await fetch(
            `https://firebasehosting.googleapis.com/v1beta1/projects/${projectId}/sites/${siteId}/customDomains/${encodeURIComponent(hostname)}`,
            {
                method: "DELETE",
                headers: { Authorization: `Bearer ${accessToken}` },
            }
        );
    } catch (err) {
        console.warn("[CustomDomain] Non-fatal Firebase Hosting delete error:", (err as Error).message);
    }
}

// ============================================
// PUBLIC HOSTNAME LOOKUP DOCUMENT SYNC
// ============================================

async function syncPublicHostnameLookup(params: {
    hostname: string;
    apexDomain: string;
    orgId: string;
    orgData: Record<string, any>;
    status: string;
}) {
    const { hostname, apexDomain, orgId, orgData, status } = params;
    const slug =
        orgData.slug ||
        (orgData.name || "")
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9\s-]/g, "")
            .replace(/\s+/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");

    await db.collection("custom_domain_hosts").doc(hostname).set(
        {
            hostname,
            apexDomain,
            orgId,
            slug,
            name: orgData.branding?.companyName || orgData.name || "",
            branding: orgData.branding || null,
            portalConfig: orgData.portalConfig || null,
            status,
            projectId: getProjectId(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
    );
}

// ============================================
// LIVE DNS VERIFICATION HELPERS
// ============================================

async function checkWebsiteDns(hostname: string, target: HostingTarget, expectedCnameTarget: string): Promise<boolean> {
    const expectedNormalized = normalizeCustomHostname(expectedCnameTarget);
    const projectSiteHost = normalizeCustomHostname(`${getHostingSiteId()}.web.app`);
    try {
        if (isSubdomainHostname(hostname)) {
            const cnames = await dns.promises.resolveCname(hostname);
            return cnames.some((rec) => {
                const clean = normalizeCustomHostname(rec);
                return (
                    clean === expectedNormalized ||
                    clean === projectSiteHost ||
                    clean.endsWith(".dispatch-box.com") ||
                    clean.endsWith(".web.app") ||
                    clean.endsWith(".firebaseapp.com")
                );
            });
        }
        const aRecords = await dns.promises.resolve4(hostname);
        if (target === "firebase_hosting") {
            return aRecords.includes("199.36.158.100");
        }
        return aRecords.length > 0;
    } catch {
        return false;
    }
}

async function checkOwnershipTxtDns(hostname: string, apexDomain: string, orgId: string): Promise<boolean> {
    const expectedToken = `dispatchbox-verify=${orgId}`;
    const hostsToCheck = [`_dispatchbox.${apexDomain}`, hostname, apexDomain];
    for (const h of hostsToCheck) {
        try {
            const txtSets = await dns.promises.resolveTxt(h);
            const flat = txtSets.map((chunks) => chunks.join(""));
            if (flat.some((val) => val.includes(expectedToken))) {
                return true;
            }
        } catch {
            // continue checking other candidate TXT hosts
        }
    }
    return false;
}

async function checkInboundMxDns(host: string, expectedFragment: string): Promise<boolean> {
    try {
        const mxRecords = await dns.promises.resolveMx(host);
        return mxRecords.some((rec) => rec.exchange.toLowerCase().includes(expectedFragment.toLowerCase()));
    } catch {
        return false;
    }
}

// ============================================
// CORE REGISTRATION PIPELINE (SHARED)
// ============================================

async function executeCustomDomainRegistration(params: {
    orgId: string;
    rawDomain: string;
    hostingTarget?: string;
    emailMode?: string;
    senderEmail?: string;
    inboundSubdomain?: string;
}) {
    const hostname = normalizeCustomHostname(params.rawDomain);
    if (!hostname || !isValidHostname(hostname)) {
        throw new functions.https.HttpsError(
            "invalid-argument",
            "Please enter a valid domain or subdomain (for example: portal.yourcompany.com)"
        );
    }

    const apexDomain = extractApexDomain(hostname);
    const hostingTarget = resolveDefaultHostingTarget(params.hostingTarget);
    const hostingCnameTarget = resolveHostingCnameTarget(hostingTarget);
    const emailMode: EmailRoutingMode = resolveEmailRoutingMode(params.emailMode);
    const inboundSubdomain = normalizeInboundSubdomain(params.inboundSubdomain, apexDomain);

    // Ensure hostname isn't already claimed by a different org
    const existingHostDoc = await db.collection("custom_domain_hosts").doc(hostname).get();
    if (existingHostDoc.exists && existingHostDoc.data()?.orgId !== params.orgId) {
        throw new functions.https.HttpsError(
            "already-exists",
            "This domain or subdomain is already registered to another organization"
        );
    }

    const legacyDomainSnap = await db
        .collection("org_custom_domains")
        .where("domain", "==", hostname)
        .limit(1)
        .get();
    if (!legacyDomainSnap.empty && legacyDomainSnap.docs[0].id !== params.orgId) {
        throw new functions.https.HttpsError(
            "already-exists",
            "This domain or subdomain is already registered to another organization"
        );
    }

    const orgRef = db.collection("organizations").doc(params.orgId);
    const orgSnap = await orgRef.get();
    if (!orgSnap.exists) {
        throw new functions.https.HttpsError("not-found", "Organization not found");
    }
    const orgData = orgSnap.data() || {};

    // Cleanup old hostname lookup if the org is switching from a different custom domain
    const previousDoc = await db.collection("org_custom_domains").doc(params.orgId).get();
    const previousHostname = extractCustomDomainString(
        previousDoc.data()?.domain || orgData.customDomain
    );
    if (previousHostname && previousHostname !== hostname) {
        await db.collection("custom_domain_hosts").doc(previousHostname).delete().catch(() => undefined);
    }

    // Determine clean outbound sender email on their domain
    const rawSender = (params.senderEmail || "").trim().toLowerCase();
    const validSenderEmail =
        rawSender &&
        rawSender.includes("@") &&
        (rawSender.endsWith(`@${apexDomain}`) || rawSender.endsWith(`.${apexDomain}`))
            ? rawSender
            : `service@${apexDomain}`;

    // 1. Hosting control plane registration (Cloudflare for SaaS or Firebase Hosting API)
    let cloudflareState: CloudflareHostnameState = { registered: false, dcvRecords: [] };
    let firebaseState: FirebaseHostingDomainState = { registered: false, dnsUpdates: [] };

    if (hostingTarget === "cloudflare_saas") {
        cloudflareState = await tryRegisterCloudflareCustomHostname(hostname);
    } else {
        firebaseState = await trySyncFirebaseHostingDomain(hostname, true);
    }

    // 2. SendGrid Domain Authentication for branded From: emails without touching root MX
    const sendgridState = await ensureSendGridDomainAuth(apexDomain);

    // 3. Optional ImprovMX setup if they explicitly chose full forwarding mode (domains without existing email)
    if (emailMode === "improvmx_forwarding" && IMPROVMX_API_KEY) {
        try {
            await fetch("https://api.improvmx.com/v3/domains/", {
                method: "POST",
                headers: {
                    Authorization: `Basic ${Buffer.from(`api:${IMPROVMX_API_KEY}`).toString("base64")}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ domain: apexDomain }),
            });
            const forwardTarget = orgData.inboundEmail?.prefix
                ? `${orgData.inboundEmail.prefix}@dispatch-box.com`
                : orgData.inboundEmail?.forwardTo;
            if (forwardTarget) {
                await fetch(`https://api.improvmx.com/v3/domains/${apexDomain}/aliases`, {
                    method: "POST",
                    headers: {
                        Authorization: `Basic ${Buffer.from(`api:${IMPROVMX_API_KEY}`).toString("base64")}`,
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({ alias: "*", forward: forwardTarget }),
                });
            }
        } catch (imxErr) {
            console.warn("[CustomDomain] Non-fatal ImprovMX setup error:", (imxErr as Error).message);
        }
    }

    // 4. Build normalized customer DNS checklist
    const dnsRecords: DnsRecordSpec[] = buildCustomerDnsRecords({
        hostname,
        orgId: params.orgId,
        hostingTarget,
        hostingCnameTarget,
        emailMode,
        inboundSubdomain,
        sendgridRecords: sendgridState.records,
        cloudflareDcvRecords: cloudflareState.dcvRecords,
        firebaseDnsUpdates: firebaseState.dnsUpdates,
    });

    const verificationToken = `dispatchbox-verify=${params.orgId}`;
    const customDomainRecord = {
        orgId: params.orgId,
        domain: hostname,
        hostname,
        apexDomain,
        isSubdomain: isSubdomainHostname(hostname),
        hostingTarget,
        hostingCnameTarget,
        emailMode,
        senderEmail: validSenderEmail,
        inboundSubdomain,
        verificationToken,
        status: "pending_dns",
        dnsRecords,
        sendgrid: {
            domainId: sendgridState.domainId,
            dnsRecords: sendgridState.records,
            verified: sendgridState.valid,
            error: sendgridState.error || null,
        },
        cloudflare: {
            registered: cloudflareState.registered,
            customHostnameId: cloudflareState.customHostnameId || null,
            status: cloudflareState.status || null,
            sslStatus: cloudflareState.sslStatus || null,
            error: cloudflareState.error || null,
        },
        firebaseHosting: {
            registered: firebaseState.registered,
            siteId: getHostingSiteId(),
            hostState: firebaseState.hostState || null,
            ownershipState: firebaseState.ownershipState || null,
            certState: firebaseState.certState || null,
            error: firebaseState.error || null,
        },
        hosting: {
            verified: false,
            target: hostingCnameTarget,
        },
        verification: {
            websiteVerified: false,
            ownershipVerified: false,
            emailVerified: sendgridState.valid,
            inboundVerified: false,
        },
        createdAt: previousDoc.exists
            ? previousDoc.data()?.createdAt || admin.firestore.FieldValue.serverTimestamp()
            : admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    await db.collection("org_custom_domains").doc(params.orgId).set(customDomainRecord);

    // Sync public hostname lookup for zero-auth boot resolution
    await syncPublicHostnameLookup({
        hostname,
        apexDomain,
        orgId: params.orgId,
        orgData,
        status: "pending_dns",
    });

    // Update organizations/{orgId} with consistent string customDomain + structured customDomainConfig
    const inboundDomainsToAdd: string[] = [];
    if (emailMode === "improvmx_forwarding") {
        inboundDomainsToAdd.push(`@${apexDomain}`);
    } else if (emailMode === "inbound_subdomain") {
        inboundDomainsToAdd.push(`@${inboundSubdomain}.${apexDomain}`);
    }

    const orgUpdate: Record<string, any> = {
        customDomain: hostname,
        customDomainConfig: {
            hostname,
            apexDomain,
            isSubdomain: isSubdomainHostname(hostname),
            hostingTarget,
            hostingCnameTarget,
            emailMode,
            senderEmail: validSenderEmail,
            inboundSubdomain,
            status: "pending_dns",
            websiteVerified: false,
            ownershipVerified: false,
            emailVerified: sendgridState.valid,
            inboundVerified: false,
            sslStatus: cloudflareState.sslStatus || firebaseState.certState || "pending",
            projectId: getProjectId(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        "outboundEmail.fromEmail": validSenderEmail,
        "outboundEmail.customDomainVerified": sendgridState.valid,
        "outboundEmail.useCustomDomainFrom": true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    if (inboundDomainsToAdd.length > 0) {
        orgUpdate["inboundEmail.customDomains"] = admin.firestore.FieldValue.arrayUnion(...inboundDomainsToAdd);
    }

    await orgRef.update(orgUpdate);

    return {
        success: true,
        domain: hostname,
        hostname,
        apexDomain,
        hostingTarget,
        hostingCnameTarget,
        emailMode,
        senderEmail: validSenderEmail,
        inboundSubdomain,
        status: "pending_dns",
        dnsRecords,
        verificationToken,
        sendgridError: sendgridState.error || null,
        cloudflareStatus: cloudflareState.status || null,
        firebaseHostingStatus: firebaseState.hostState || null,
        message: `Add the DNS records below at your domain registrar for ${apexDomain}, then click Verify DNS.`,
    };
}

// ============================================
// CALLABLE EXPORTS
// ============================================

export const registerCustomDomain = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId, domain, hostingTarget, emailMode, senderEmail, inboundSubdomain } = data || {};
    if (!orgId || !domain) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId or domain");
    }

    await assertOrgAccess(context.auth.uid, orgId);
    return executeCustomDomainRegistration({
        orgId,
        rawDomain: domain,
        hostingTarget,
        emailMode,
        senderEmail,
        inboundSubdomain,
    });
});

export const setupExistingDomain = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId, domain, hostingTarget, emailMode, senderEmail, inboundSubdomain } = data || {};
    if (!orgId || !domain) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId or domain");
    }

    await assertOrgAccess(context.auth.uid, orgId);
    return executeCustomDomainRegistration({
        orgId,
        rawDomain: domain,
        hostingTarget,
        emailMode,
        senderEmail,
        inboundSubdomain,
    });
});

export const verifyCustomDomain = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId } = data || {};
    if (!orgId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId");
    }

    await assertOrgAccess(context.auth.uid, orgId);
    return executeVerifyCustomDomain(orgId);
});

async function executeVerifyCustomDomain(orgId: string) {
    const domainRef = db.collection("org_custom_domains").doc(orgId);
    const domainDoc = await domainRef.get();
    if (!domainDoc.exists) {
        throw new functions.https.HttpsError("not-found", "No custom domain registered for this organization");
    }

    const domainData = domainDoc.data()!;
    const hostname = normalizeCustomHostname(domainData.hostname || domainData.domain);
    const apexDomain = domainData.apexDomain || extractApexDomain(hostname);
    const hostingTarget: HostingTarget =
        domainData.hostingTarget === "firebase_hosting" ? "firebase_hosting" : "cloudflare_saas";
    const hostingCnameTarget =
        domainData.hostingCnameTarget || resolveHostingCnameTarget(hostingTarget);
    const emailMode: EmailRoutingMode = resolveEmailRoutingMode(domainData.emailMode);
    const inboundSubdomain = normalizeInboundSubdomain(domainData.inboundSubdomain, apexDomain);

    // 1. Website DNS check
    let websiteVerified = await checkWebsiteDns(hostname, hostingTarget, hostingCnameTarget);
    const ownershipVerified = await checkOwnershipTxtDns(hostname, apexDomain, orgId);

    // 2. Control plane SSL / host state check
    let cloudflareState: CloudflareHostnameState | null = null;
    let firebaseState: FirebaseHostingDomainState | null = null;

    if (hostingTarget === "cloudflare_saas") {
        cloudflareState = await tryCheckCloudflareCustomHostname(
            domainData.cloudflare?.customHostnameId,
            hostname
        );
        if (cloudflareState?.status === "active") {
            websiteVerified = true;
        }
    } else {
        firebaseState = await trySyncFirebaseHostingDomain(hostname, false);
        if (firebaseState.registered && firebaseState.hostState === "HOST_ACTIVE") {
            websiteVerified = true;
        }
    }

    // 3. SendGrid domain authentication check
    let emailVerified = false;
    let sendgridValidationDetails: any = null;
    if (domainData.sendgrid?.domainId && SENDGRID_API_KEY) {
        try {
            const sgRes = await sendGridRequest(
                "POST",
                `/whitelabel/domains/${domainData.sendgrid.domainId}/validate`
            );
            emailVerified = Boolean(sgRes?.valid);
            sendgridValidationDetails = sgRes?.validation_results || null;
        } catch (err) {
            console.warn("[CustomDomain] SendGrid verify error:", (err as Error).message);
        }
    }

    // 4. Optional inbound MX check
    let inboundVerified = emailMode === "keep_existing_email";
    if (emailMode === "inbound_subdomain") {
        inboundVerified = await checkInboundMxDns(`${inboundSubdomain}.${apexDomain}`, "sendgrid.net");
    } else if (emailMode === "improvmx_forwarding") {
        inboundVerified = await checkInboundMxDns(apexDomain, "improvmx.com");
    }

    const isPaused = Boolean(domainData.paused);
    const allVerified = websiteVerified && (domainData.sendgrid?.domainId ? emailVerified : ownershipVerified);
    const anyVerified = websiteVerified || ownershipVerified || emailVerified;
    const status = isPaused ? "paused" : allVerified ? "active" : anyVerified ? "partial" : "pending_dns";
    const sslStatus =
        cloudflareState?.sslStatus ||
        firebaseState?.certState ||
        (websiteVerified ? "provisioning_or_active" : "pending");

    await domainRef.update({
        status,
        paused: isPaused,
        "hosting.verified": websiteVerified,
        "sendgrid.verified": emailVerified,
        "verification.websiteVerified": websiteVerified,
        "verification.ownershipVerified": ownershipVerified,
        "verification.emailVerified": emailVerified,
        "verification.inboundVerified": inboundVerified,
        ...(cloudflareState
            ? {
                  "cloudflare.status": cloudflareState.status || null,
                  "cloudflare.sslStatus": cloudflareState.sslStatus || null,
              }
            : {}),
        ...(firebaseState?.registered
            ? {
                  "firebaseHosting.hostState": firebaseState.hostState || null,
                  "firebaseHosting.ownershipState": firebaseState.ownershipState || null,
                  "firebaseHosting.certState": firebaseState.certState || null,
              }
            : {}),
        lastVerifiedAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const orgRef = db.collection("organizations").doc(orgId);
    const orgSnap = await orgRef.get();
    const orgData = orgSnap.data() || {};

    await syncPublicHostnameLookup({
        hostname,
        apexDomain,
        orgId,
        orgData,
        status: isPaused ? "paused" : websiteVerified ? "active" : status,
    });

    const orgUpdate: Record<string, any> = {
        customDomain: hostname,
        "customDomainConfig.status": status,
        "customDomainConfig.paused": isPaused,
        "customDomainConfig.websiteVerified": websiteVerified,
        "customDomainConfig.ownershipVerified": ownershipVerified,
        "customDomainConfig.emailVerified": emailVerified,
        "customDomainConfig.inboundVerified": inboundVerified,
        "customDomainConfig.sslStatus": sslStatus,
        "customDomainConfig.projectId": getProjectId(),
        "customDomainConfig.updatedAt": admin.firestore.FieldValue.serverTimestamp(),
        "outboundEmail.customDomainVerified": emailVerified,
        "outboundEmail.useCustomDomainFrom": !isPaused,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    if (domainData.senderEmail && !isPaused) {
        orgUpdate["outboundEmail.fromEmail"] = domainData.senderEmail;
    } else if (isPaused) {
        const prefix = orgData.inboundEmail?.prefix || "";
        orgUpdate["outboundEmail.fromEmail"] = prefix ? `${prefix}@dispatch-box.com` : "service@dispatch-box.com";
    }

    if (inboundVerified && emailMode === "inbound_subdomain") {
        orgUpdate["inboundEmail.customDomains"] = admin.firestore.FieldValue.arrayUnion(
            `@${inboundSubdomain}.${apexDomain}`
        );
    } else if (inboundVerified && emailMode === "improvmx_forwarding") {
        orgUpdate["inboundEmail.customDomains"] = admin.firestore.FieldValue.arrayUnion(`@${apexDomain}`);
    }

    await orgRef.update(orgUpdate);

    return {
        success: true,
        domain: hostname,
        hostname,
        status,
        sslStatus,
        allVerified,
        verification: {
            website: websiteVerified,
            ownership: ownershipVerified,
            email: emailVerified,
            inbound: inboundVerified,
        },
        sendgridValidationDetails,
        message: allVerified
            ? `${hostname} is fully verified and ready for customers!`
            : `Checked DNS for ${hostname}: website ${websiteVerified ? "connected" : "waiting on CNAME"}, branded email ${emailVerified ? "verified" : "waiting on DKIM CNAMEs"}. DNS changes typically propagate in 5-30 minutes.`,
    };
}

function formatPrivateKeyPem(raw: string): string {
    return raw.includes("\\n") ? raw.replace(/\\n/g, "\n") : raw;
}

export const checkDomainConnectAvailability = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId, redirectOrigin } = data || {};
    if (!orgId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId");
    }

    await assertOrgAccess(context.auth.uid, orgId);

    const domainDoc = await db.collection("org_custom_domains").doc(orgId).get();
    if (!domainDoc.exists) {
        throw new functions.https.HttpsError("not-found", "Generate DNS instructions for your domain first.");
    }

    const d = domainDoc.data()!;
    const hostname = normalizeCustomHostname(d.hostname || d.domain);
    const apexDomain = d.apexDomain || extractApexDomain(hostname);
    const emailMode = resolveEmailRoutingMode(d.emailMode);
    const serviceId = emailMode === "inbound_subdomain" ? "custom-portal-inbound" : "custom-portal";

    let dcApiHost = "";
    try {
        const txtRecords = await dns.promises.resolveTxt(`_domainconnect.${apexDomain}`);
        dcApiHost = (txtRecords?.[0]?.join("") || "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    } catch {
        return {
            supported: false,
            apexDomain,
            templateEnabledAtProvider: false,
            signingConfigured: Boolean(process.env.DOMAIN_CONNECT_PRIVATE_KEY),
            message: `Your DNS host for ${apexDomain} does not publish a _domainconnect discovery record.`,
        };
    }

    if (!dcApiHost) {
        return {
            supported: false,
            apexDomain,
            templateEnabledAtProvider: false,
            signingConfigured: Boolean(process.env.DOMAIN_CONNECT_PRIVATE_KEY),
            message: `No Domain Connect endpoint found for ${apexDomain}.`,
        };
    }

    try {
        const settingsRes = await fetch(`https://${dcApiHost}/v2/${encodeURIComponent(apexDomain)}/settings`);
        if (!settingsRes.ok) {
            throw new Error(`Discovery HTTP ${settingsRes.status}`);
        }
        const settingsJson = await settingsRes.json();
        const urlSyncUX = String(settingsJson?.urlSyncUX || "").replace(/\/+$/, "");
        const providerId = String(settingsJson?.providerId || dcApiHost);
        const providerDisplayName = String(settingsJson?.providerDisplayName || settingsJson?.providerName || providerId);

        let templateEnabledAtProvider = false;
        try {
            const tplRes = await fetch(
                `https://${dcApiHost}/v2/domainTemplates/providers/dispatch-box.com/services/${serviceId}`
            );
            templateEnabledAtProvider = tplRes.ok;
        } catch {
            templateEnabledAtProvider = false;
        }

        const hostingCnameTarget =
            d.hostingCnameTarget || resolveHostingCnameTarget(d.hostingTarget === "firebase_hosting" ? "firebase_hosting" : "cloudflare_saas");
        const vars = buildDomainConnectVariables({
            hostname,
            apexDomain,
            hostingCnameTarget,
            verificationToken: d.verificationToken || `dispatchbox-verify=${orgId}`,
            dnsRecords: d.dnsRecords || [],
            inboundSubdomain: d.inboundSubdomain,
        });

        const safeRedirect =
            typeof redirectOrigin === "string" && redirectOrigin.startsWith("https://")
                ? `${redirectOrigin.replace(/\/+$/, "")}/settings?tab=branding`
                : `https://${getHostingSiteId()}.web.app/settings?tab=branding`;

        const queryNoSig = buildDomainConnectApplyQuery({
            domain: apexDomain,
            variables: vars as unknown as Record<string, string | undefined>,
            redirectUri: safeRedirect,
            state: orgId,
        });

        const rawPrivKey = (process.env.DOMAIN_CONNECT_PRIVATE_KEY || "").trim();
        const signingConfigured = Boolean(rawPrivKey);
        let applyUrl: string | null = null;
        if (urlSyncUX && signingConfigured) {
            const signer = crypto.createSign("RSA-SHA256");
            signer.update(queryNoSig);
            const sig = signer.sign(formatPrivateKeyPem(rawPrivKey), "base64");
            applyUrl = `${urlSyncUX}/v2/domainTemplates/providers/dispatch-box.com/services/${serviceId}/apply?${queryNoSig}&key=_dcpubkeyv1&sig=${encodeURIComponent(sig)}`;
        }

        return {
            supported: Boolean(urlSyncUX),
            apexDomain,
            providerId,
            providerDisplayName,
            serviceId,
            urlSyncUX,
            templateEnabledAtProvider,
            signingConfigured,
            readyToLaunch: Boolean(urlSyncUX && templateEnabledAtProvider && signingConfigured && applyUrl),
            applyUrl,
            message: !templateEnabledAtProvider
                ? `${providerDisplayName} supports Domain Connect, and your account is wired for it—awaiting DispatchBox template approval on ${providerDisplayName}. Use Scoped Token Auto-Apply or Zone File Import right now.`
                : !signingConfigured
                ? `${providerDisplayName} template is enabled, awaiting RSA signing key configuration (DOMAIN_CONNECT_PRIVATE_KEY).`
                : `Ready! Click to sign into ${providerDisplayName} and apply your DNS records automatically.`,
        };
    } catch (err: any) {
        return {
            supported: false,
            apexDomain,
            templateEnabledAtProvider: false,
            signingConfigured: Boolean(process.env.DOMAIN_CONNECT_PRIVATE_KEY),
            message: `Domain Connect lookup failed: ${err?.message || "unknown error"}`,
        };
    }
});

async function cfCustomerDnsRequest(apiToken: string, method: string, path: string, body?: unknown): Promise<any> {
    const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${apiToken}`,
            "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    if (!res.ok || json?.success === false) {
        const msg = json?.errors?.[0]?.message || `Cloudflare API error (${res.status})`;
        throw new Error(msg);
    }
    return json.result;
}

/**
 * Uses a temporary user-supplied Zone:DNS:Edit API token (never saved or logged)
 * to automatically create/update all required DispatchBox DNS records on Cloudflare
 * with Cloudflare Proxy turned OFF (`proxied: false`).
 */
export const autoApplyCustomDomainDns = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId, provider, apiToken, action } = data || {};
    const mode: "apply" | "revert" = action === "revert" ? "revert" : "apply";
    if (!orgId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId");
    }
    if (provider !== "cloudflare") {
        throw new functions.https.HttpsError(
            "invalid-argument",
            "Only Cloudflare scoped API tokens are supported for token DNS management right now."
        );
    }
    const cleanToken = typeof apiToken === "string" ? apiToken.trim() : "";
    if (!cleanToken) {
        throw new functions.https.HttpsError("invalid-argument", "Paste your Cloudflare API token first.");
    }

    await assertOrgAccess(context.auth.uid, orgId);

    const domainDoc = await db.collection("org_custom_domains").doc(orgId).get();
    if (!domainDoc.exists) {
        throw new functions.https.HttpsError("not-found", "No custom domain record found for this organization.");
    }

    const domainData = domainDoc.data()!;
    const hostname = normalizeCustomHostname(domainData.hostname || domainData.domain);
    const apexDomain = domainData.apexDomain || extractApexDomain(hostname);
    const records: DnsRecordSpec[] = Array.isArray(domainData.dnsRecords) ? domainData.dnsRecords : [];
    if (records.length === 0) {
        throw new functions.https.HttpsError("failed-precondition", "No DNS records generated for this domain.");
    }

    let zoneId = "";
    try {
        const zones = await cfCustomerDnsRequest(
            cleanToken,
            "GET",
            `/zones?name=${encodeURIComponent(apexDomain)}`
        );
        zoneId = Array.isArray(zones) && zones[0]?.id ? String(zones[0].id) : "";
    } catch (err: any) {
        throw new functions.https.HttpsError(
            "permission-denied",
            `Cloudflare rejected this token: ${err?.message || "Invalid token"}`
        );
    }

    if (!zoneId) {
        throw new functions.https.HttpsError(
            "not-found",
            `This Cloudflare token could not find zone "${apexDomain}". Make sure the token has Zone -> DNS -> Edit permission for ${apexDomain}.`
        );
    }

    const existingRecords: any[] = await cfCustomerDnsRequest(
        cleanToken,
        "GET",
        `/zones/${zoneId}/dns_records?per_page=100`
    );

    if (mode === "revert") {
        let deleted = 0;
        let notFound = 0;
        const errors: string[] = [];

        for (const rec of records) {
            const fqdn = normalizeCustomHostname(rec.host || apexDomain);
            const typeUpper = String(rec.type || "").toUpperCase();
            if (!["CNAME", "TXT", "MX", "A"].includes(typeUpper)) continue;
            const cleanValue =
                typeUpper === "CNAME" || typeUpper === "MX"
                    ? String(rec.value || "").trim().replace(/\.+$/, "")
                    : String(rec.value || "").trim();

            const exactMatches = existingRecords.filter((e) => {
                if (e.type !== typeUpper || normalizeCustomHostname(e.name) !== fqdn) return false;
                const existingVal = String(e.content || "").trim().replace(/^"|"$/g, "").replace(/\.+$/, "");
                return existingVal === cleanValue;
            });

            if (exactMatches.length === 0) {
                notFound++;
                continue;
            }
            for (const m of exactMatches) {
                try {
                    await cfCustomerDnsRequest(cleanToken, "DELETE", `/zones/${zoneId}/dns_records/${m.id}`);
                    deleted++;
                } catch (delErr: any) {
                    errors.push(`${typeUpper} ${fqdn}: ${delErr?.message || "Delete failed"}`);
                }
            }
        }

        return {
            success: errors.length === 0,
            provider: "cloudflare",
            action: "revert",
            deleted,
            notFound,
            errors,
            message:
                errors.length === 0
                    ? `Removed ${deleted} DispatchBox DNS record(s) from Cloudflare (${notFound} already absent).`
                    : `Removed ${deleted} record(s), with ${errors.length} issue(s): ${errors.join("; ")}`,
        };
    }

    let created = 0;
    let updated = 0;
    let alreadyPresent = 0;
    const errors: string[] = [];

    for (const rec of records) {
        const fqdn = normalizeCustomHostname(rec.host || apexDomain);
        const typeUpper = String(rec.type || "").toUpperCase();
        if (!["CNAME", "TXT", "MX", "A"].includes(typeUpper)) continue;

        const cleanValue =
            typeUpper === "CNAME" || typeUpper === "MX"
                ? String(rec.value || "").trim().replace(/\.+$/, "")
                : String(rec.value || "").trim();

        const payload: Record<string, any> = {
            type: typeUpper,
            name: fqdn,
            content: cleanValue,
            ttl: 300,
            proxied: false,
        };
        if (typeUpper === "MX") {
            payload.priority = typeof rec.priority === "number" ? rec.priority : 10;
        }

        try {
            if (typeUpper === "TXT") {
                const exactTxt = existingRecords.find(
                    (e) =>
                        e.type === "TXT" &&
                        normalizeCustomHostname(e.name) === fqdn &&
                        String(e.content || "").replace(/^"|"$/g, "") === cleanValue
                );
                if (exactTxt) {
                    alreadyPresent++;
                    continue;
                }
                const isVerifySub = fqdn === `_dispatchbox.${apexDomain}`;
                const existingDispatchboxTxt = isVerifySub
                    ? existingRecords.find(
                          (e) => e.type === "TXT" && normalizeCustomHostname(e.name) === fqdn
                      )
                    : null;

                if (existingDispatchboxTxt?.id) {
                    await cfCustomerDnsRequest(
                        cleanToken,
                        "PATCH",
                        `/zones/${zoneId}/dns_records/${existingDispatchboxTxt.id}`,
                        payload
                    );
                    updated++;
                } else {
                    await cfCustomerDnsRequest(cleanToken, "POST", `/zones/${zoneId}/dns_records`, payload);
                    created++;
                }
            } else {
                const match = existingRecords.find(
                    (e) =>
                        e.type === typeUpper &&
                        normalizeCustomHostname(e.name) === fqdn &&
                        (typeUpper !== "MX" || Number(e.priority ?? 10) === Number(payload.priority))
                );
                if (match) {
                    const existingVal = String(match.content || "").trim().replace(/\.+$/, "");
                    if (existingVal === cleanValue && match.proxied === false) {
                        alreadyPresent++;
                    } else {
                        await cfCustomerDnsRequest(
                            cleanToken,
                            "PATCH",
                            `/zones/${zoneId}/dns_records/${match.id}`,
                            payload
                        );
                        updated++;
                    }
                } else {
                    await cfCustomerDnsRequest(cleanToken, "POST", `/zones/${zoneId}/dns_records`, payload);
                    created++;
                }
            }
        } catch (recErr: any) {
            errors.push(`${typeUpper} ${fqdn}: ${recErr?.message || "Failed"}`);
        }
    }

    const verification = await executeVerifyCustomDomain(orgId);
    return {
        success: errors.length === 0,
        provider: "cloudflare",
        created,
        updated,
        alreadyPresent,
        errors,
        verification,
        message:
            errors.length === 0
                ? `Cloudflare DNS updated (${created} created, ${updated} updated, ${alreadyPresent} already set with Proxy OFF).`
                : `Applied with ${errors.length} issue(s): ${errors.join("; ")}`,
    };
});

export const getCustomDomainStatus = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId } = data || {};
    if (!orgId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId");
    }

    await assertOrgAccess(context.auth.uid, orgId);

    const domainDoc = await db.collection("org_custom_domains").doc(orgId).get();
    if (!domainDoc.exists) {
        const orgSnap = await db.collection("organizations").doc(orgId).get();
        const orgData = orgSnap.data() || {};
        const fallbackDomain = extractCustomDomainString(orgData.customDomain);
        return {
            configured: Boolean(fallbackDomain),
            domain: fallbackDomain,
            hostname: fallbackDomain,
            status: fallbackDomain ? "legacy" : "none",
            dnsRecords: [],
            emailVerified: Boolean(orgData.outboundEmail?.customDomainVerified),
            hostingVerified: Boolean(orgData.customDomainConfig?.websiteVerified),
        };
    }

    const d = domainDoc.data()!;
    return {
        configured: true,
        domain: d.hostname || d.domain,
        hostname: d.hostname || d.domain,
        apexDomain: d.apexDomain || extractApexDomain(d.domain),
        hostingTarget: d.hostingTarget || "cloudflare_saas",
        hostingCnameTarget: d.hostingCnameTarget || resolveHostingCnameTarget(resolveDefaultHostingTarget()),
        emailMode: d.emailMode || "keep_existing_email",
        senderEmail: d.senderEmail || "",
        inboundSubdomain: d.inboundSubdomain || "inbound",
        status: d.status || "pending_dns",
        paused: Boolean(d.paused),
        sslStatus: d.cloudflare?.sslStatus || d.firebaseHosting?.certState || "pending",
        dnsRecords: d.dnsRecords || [],
        verificationToken: d.verificationToken || `dispatchbox-verify=${orgId}`,
        emailVerified: Boolean(d.verification?.emailVerified ?? d.sendgrid?.verified),
        hostingVerified: Boolean(d.verification?.websiteVerified ?? d.hosting?.verified),
        ownershipVerified: Boolean(d.verification?.ownershipVerified),
        inboundVerified: Boolean(d.verification?.inboundVerified),
        lastVerifiedAt: d.lastVerifiedAt || null,
    };
});

export const removeCustomDomain = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId } = data || {};
    if (!orgId) {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId");
    }

    await assertOrgAccess(context.auth.uid, orgId);

    const domainRef = db.collection("org_custom_domains").doc(orgId);
    const domainDoc = await domainRef.get();

    const orgRef = db.collection("organizations").doc(orgId);
    const orgSnap = await orgRef.get();
    const orgData = orgSnap.data() || {};

    let hostnameToDelete = extractCustomDomainString(orgData.customDomain);

    if (domainDoc.exists) {
        const d = domainDoc.data()!;
        hostnameToDelete = normalizeCustomHostname(d.hostname || d.domain) || hostnameToDelete;

        if (d.sendgrid?.domainId && SENDGRID_API_KEY) {
            try {
                await sendGridRequest("DELETE", `/whitelabel/domains/${d.sendgrid.domainId}`);
            } catch (e) {
                console.warn("[CustomDomain] Non-fatal SendGrid delete error:", (e as Error).message);
            }
        }
        if (d.cloudflare?.customHostnameId) {
            await tryDeleteCloudflareCustomHostname(d.cloudflare.customHostnameId);
        }
        if (d.firebaseHosting?.registered && hostnameToDelete) {
            await tryDeleteFirebaseHostingDomain(hostnameToDelete);
        }
        await domainRef.delete();
    }

    if (hostnameToDelete) {
        await db.collection("custom_domain_hosts").doc(hostnameToDelete).delete().catch(() => undefined);
    }

    const emailPrefix = orgData.inboundEmail?.prefix || "";
    const resetFromEmail = emailPrefix ? `${emailPrefix}@dispatch-box.com` : "service@dispatch-box.com";

    await orgRef.update({
        customDomain: admin.firestore.FieldValue.delete(),
        customDomainConfig: admin.firestore.FieldValue.delete(),
        "outboundEmail.customDomainVerified": false,
        "outboundEmail.fromEmail": resetFromEmail,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {
        success: true,
        message: "Custom domain disconnected and reverted to standard DispatchBox routing.",
    };
});

/**
 * Non-destructive rollback toggle: pauses custom domain URL + branded From email
 * immediately so traffic falls back cleanly to default DispatchBox links without
 * deleting generated DNS records or verification state.
 */
export const toggleCustomDomainPause = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError("unauthenticated", "Must be authenticated");
    }

    const { orgId, paused } = data || {};
    if (!orgId || typeof paused !== "boolean") {
        throw new functions.https.HttpsError("invalid-argument", "Missing orgId or paused boolean");
    }

    await assertOrgAccess(context.auth.uid, orgId);

    const domainRef = db.collection("org_custom_domains").doc(orgId);
    const domainDoc = await domainRef.get();
    if (!domainDoc.exists) {
        throw new functions.https.HttpsError("not-found", "No custom domain configured for this organization");
    }

    const d = domainDoc.data()!;
    const hostname = normalizeCustomHostname(d.hostname || d.domain);
    const apexDomain = d.apexDomain || extractApexDomain(hostname);

    await domainRef.update({
        paused,
        status: paused ? "paused" : d.verification?.websiteVerified ? "active" : "pending_dns",
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    const orgRef = db.collection("organizations").doc(orgId);
    const orgSnap = await orgRef.get();
    const orgData = orgSnap.data() || {};
    const emailPrefix = orgData.inboundEmail?.prefix || "";
    const defaultFromEmail = emailPrefix ? `${emailPrefix}@dispatch-box.com` : "service@dispatch-box.com";

    if (paused) {
        await syncPublicHostnameLookup({
            hostname,
            apexDomain,
            orgId,
            orgData,
            status: "paused",
        });

        await orgRef.update({
            "customDomainConfig.paused": true,
            "customDomainConfig.status": "paused",
            "outboundEmail.useCustomDomainFrom": false,
            "outboundEmail.fromEmail": defaultFromEmail,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        return {
            success: true,
            paused: true,
            message: `Paused ${hostname}. All customer portal links and emails have reverted immediately to DispatchBox defaults without losing your DNS settings.`,
        };
    }

    await orgRef.update({
        "customDomainConfig.paused": false,
        "outboundEmail.useCustomDomainFrom": true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    const verification = await executeVerifyCustomDomain(orgId);
    return {
        success: true,
        paused: false,
        verification,
        message: verification.allVerified
            ? `Resumed ${hostname} — custom portal and branded email are active again.`
            : `Resumed ${hostname}. Checked live DNS status.`,
    };
});
