/**
 * Pure domain normalization, DNS record generation, and mailer sender helpers
 * shared across custom domain registration, verification, and outbound mailers.
 */

export type HostingTarget = 'cloudflare_saas' | 'firebase_hosting';
export type EmailRoutingMode = 'keep_existing_email' | 'inbound_subdomain' | 'improvmx_forwarding';

export interface DnsRecordSpec {
    type: 'CNAME' | 'TXT' | 'MX' | 'A';
    host: string;
    shortHost: string;
    value: string;
    priority?: number;
    purpose: string;
    category: 'website' | 'verification' | 'outbound_email' | 'inbound_email';
    required: boolean;
}

const MULTI_PART_TLDS = new Set([
    'co.uk', 'org.uk', 'ac.uk', 'gov.uk',
    'com.au', 'net.au', 'org.au',
    'co.nz', 'org.nz',
    'co.jp', 'ne.jp', 'or.jp',
    'com.br', 'com.mx', 'co.za', 'co.in', 'com.sg',
]);

/**
 * Strip protocol, port, paths, trailing dots, and whitespace from a user-entered domain/URL.
 */
export function normalizeCustomHostname(raw: string): string {
    if (!raw || typeof raw !== 'string') return '';
    let value = raw.trim().toLowerCase();
    value = value.replace(/^https?:\/\//i, '');
    value = value.split('/')[0].split('?')[0].split('#')[0];
    value = value.split(':')[0];
    value = value.replace(/\.+$/, '');
    return value;
}

/**
 * Basic RFC-safe hostname validation (supports both apex domains and subdomains).
 */
export function isValidHostname(hostname: string): boolean {
    if (!hostname || hostname.length > 253) return false;
    if (!hostname.includes('.')) return false;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) return false;
    return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(hostname);
}

/**
 * Extract the apex/root domain from a hostname (e.g. "portal.acmehvac.com" -> "acmehvac.com").
 */
export function extractApexDomain(hostname: string): string {
    const clean = normalizeCustomHostname(hostname);
    if (!clean) return '';
    const parts = clean.split('.').filter(Boolean);
    if (parts.length <= 2) return clean;
    const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
    if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
        return parts.slice(-3).join('.');
    }
    return parts.slice(-2).join('.');
}

export function isSubdomainHostname(hostname: string): boolean {
    const clean = normalizeCustomHostname(hostname);
    if (!clean) return false;
    return clean !== extractApexDomain(clean);
}

/**
 * Convert a FQDN host into the relative Host/Name field expected by GoDaddy, Namecheap,
 * Cloudflare, Squarespace, etc. (e.g. "portal.acmehvac.com" -> "portal", "acmehvac.com" -> "@").
 */
export function toRelativeDnsHost(fullHost: string, apexDomain: string): string {
    const cleanHost = normalizeCustomHostname(fullHost);
    const cleanApex = normalizeCustomHostname(apexDomain);
    if (!cleanHost) return '@';
    if (!cleanApex || cleanHost === cleanApex) return '@';
    const suffix = `.${cleanApex}`;
    if (cleanHost.endsWith(suffix)) {
        return cleanHost.slice(0, -suffix.length) || '@';
    }
    return cleanHost;
}

/**
 * Normalize raw org.customDomain which historically could be a string OR legacy { domain } object.
 */
export function extractCustomDomainString(rawCustomDomain: unknown): string | null {
    if (!rawCustomDomain) return null;
    if (typeof rawCustomDomain === 'string') {
        const normalized = normalizeCustomHostname(rawCustomDomain);
        return normalized || null;
    }
    if (typeof rawCustomDomain === 'object' && rawCustomDomain !== null && 'domain' in rawCustomDomain) {
        const candidate = (rawCustomDomain as { domain?: unknown }).domain;
        if (typeof candidate === 'string') {
            const normalized = normalizeCustomHostname(candidate);
            return normalized || null;
        }
    }
    return null;
}

export function resolveEmailRoutingMode(mode?: string): EmailRoutingMode {
    if (mode === 'inbound_subdomain' || mode === 'improvmx_forwarding' || mode === 'keep_existing_email') {
        return mode;
    }
    return 'keep_existing_email';
}

export function normalizeInboundSubdomain(sub?: string, apexDomain?: string): string {
    let cleaned = (sub || '').trim().toLowerCase();
    const apex = normalizeCustomHostname(apexDomain || '');
    if (apex && cleaned.endsWith(`.${apex}`)) {
        cleaned = cleaned.slice(0, -(apex.length + 1));
    }
    cleaned = cleaned.split('.')[0].replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
    return cleaned || 'inbound';
}

function normalizeEmailDomainPart(email: string): string {
    const parts = (email || '').trim().toLowerCase().split('@');
    return parts.length === 2 ? parts[1] : '';
}

function isEmailOnVerifiedDomain(senderEmail: string, verifiedDomain: string): boolean {
    const emailDomain = normalizeEmailDomainPart(senderEmail);
    const verifiedApex = extractApexDomain(verifiedDomain);
    if (!emailDomain || !verifiedApex) return false;
    return (
        emailDomain === verifiedDomain ||
        emailDomain === verifiedApex ||
        emailDomain.endsWith(`.${verifiedApex}`)
    );
}

/**
 * Resolve the outbound From address for an organization.
 * Uses the customer's custom domain sender address ONLY after SendGrid domain authentication
 * is verified; otherwise safely uses `{prefix}@dispatch-box.com` (or default fallback) so
 * unverified sender domains never trigger SendGrid delivery failures.
 */
export function resolveOrgFromEmail(params: {
    emailPrefix?: string;
    outboundEmail?: {
        fromEmail?: string;
        fromAddress?: string;
        customDomainVerified?: boolean;
        useCustomDomainFrom?: boolean;
    };
    verifiedDomain?: string | null;
    customDomainConfig?: {
        hostname?: string;
        apexDomain?: string;
        emailVerified?: boolean;
        paused?: boolean;
    };
    customDomain?: unknown;
    defaultFromEmail: string;
}): string {
    const {
        emailPrefix = '',
        outboundEmail,
        verifiedDomain,
        customDomainConfig,
        customDomain,
        defaultFromEmail,
    } = params;

    const configuredFrom = (outboundEmail?.fromEmail || outboundEmail?.fromAddress || '').trim();
    const domainVerified =
        outboundEmail?.customDomainVerified === true ||
        customDomainConfig?.emailVerified === true;
    const candidateVerifiedDomain =
        normalizeCustomHostname(verifiedDomain || '') ||
        normalizeCustomHostname(customDomainConfig?.apexDomain || '') ||
        normalizeCustomHostname(customDomainConfig?.hostname || '') ||
        extractCustomDomainString(customDomain) ||
        '';

    if (
        customDomainConfig?.paused !== true &&
        domainVerified &&
        outboundEmail?.useCustomDomainFrom !== false &&
        configuredFrom &&
        candidateVerifiedDomain &&
        isEmailOnVerifiedDomain(configuredFrom, candidateVerifiedDomain)
    ) {
        return configuredFrom;
    }

    if (emailPrefix) {
        return `${emailPrefix}@dispatch-box.com`;
    }
    if (configuredFrom && configuredFrom.endsWith('@dispatch-box.com')) {
        return configuredFrom;
    }
    if (domainVerified && configuredFrom) {
        return configuredFrom;
    }
    return defaultFromEmail;
}

/**
 * Resolve Reply-To address so replies always route back into DispatchBox's unified inbox
 * even when outbound From displays the customer's verified custom domain.
 */
export function resolveOrgReplyToEmail(params: {
    emailPrefix?: string;
    quoteId?: string;
}): string | undefined {
    const prefix = (params.emailPrefix || '').trim();
    if (!prefix) return undefined;
    if (params.quoteId) {
        return `${prefix}+Q-${params.quoteId}@service.dispatch-box.com`;
    }
    return `${prefix}@service.dispatch-box.com`;
}

/**
 * Use the org's custom portal URL for customer links once website DNS + SSL are verified
 * on the matching Firebase project.
 */
export function resolveOrgCustomerBaseUrl(
    orgData: {
        customDomain?: unknown;
        customDomainConfig?: {
            hostname?: string;
            websiteVerified?: boolean;
            paused?: boolean;
            projectId?: string;
        };
    } | null | undefined,
    fallbackBaseUrl: string,
    currentProjectId?: string
): string {
    if (orgData?.customDomainConfig?.paused === true) {
        return fallbackBaseUrl;
    }
    const verified = orgData?.customDomainConfig?.websiteVerified === true;
    const hostname =
        normalizeCustomHostname(orgData?.customDomainConfig?.hostname || '') ||
        extractCustomDomainString(orgData?.customDomain) ||
        '';
    if (!verified || !hostname || !isValidHostname(hostname)) {
        return fallbackBaseUrl;
    }
    if (
        currentProjectId &&
        orgData?.customDomainConfig?.projectId &&
        orgData.customDomainConfig.projectId !== currentProjectId
    ) {
        return fallbackBaseUrl;
    }
    return `https://${hostname}`;
}

/**
 * Extract only safe, non-sensitive public fields from an organization document for
 * unauthenticated customer portals, quote views, and deposit payment pages.
 */
export function pickPublicPortalOrgFields(orgId: string, data: Record<string, any>): Record<string, any> {
    const portalConfig = data?.portalConfig && typeof data.portalConfig === 'object' ? { ...data.portalConfig } : {};
    const slug = (typeof data?.slug === 'string' && data.slug.trim())
        ? data.slug.trim()
        : (typeof portalConfig.slug === 'string' ? portalConfig.slug.trim() : '');
    const branding = data?.branding && typeof data.branding === 'object' ? { ...data.branding } : {};
    const contactPhone = data?.communicationChannels?.contactPhone || data?.twilioPhoneNumber || data?.phone || '';

    const publicOrg: Record<string, any> = {
        id: orgId,
        name: data?.name || branding.companyName || '',
        slug,
        branding,
        portalConfig: {
            ...portalConfig,
            slug: portalConfig.slug || slug,
            isActive: portalConfig.isActive !== false,
        },
        communicationChannels: contactPhone ? { contactPhone } : {},
    };

    if (data?.address?.state || data?.address?.city) {
        publicOrg.address = {
            ...(data.address.city ? { city: data.address.city } : {}),
            ...(data.address.state ? { state: data.address.state } : {}),
        };
    }
    if (data?.businessDetails?.state) {
        publicOrg.businessDetails = { state: data.businessDetails.state };
    }
    if (Array.isArray(data?.serviceLocations) && data.serviceLocations.length > 0) {
        publicOrg.serviceLocations = data.serviceLocations
            .filter((loc: any) => loc && (loc.city || loc.state))
            .map((loc: any) => ({
                ...(loc.city ? { city: loc.city } : {}),
                ...(loc.state ? { state: loc.state } : {}),
            }));
    }
    if (data?.settings?.termsConfig || data?.settings?.upfrontPaymentPolicy?.disclaimerText) {
        publicOrg.settings = {
            ...(data.settings.termsConfig ? { termsConfig: data.settings.termsConfig } : {}),
            ...(data.settings.upfrontPaymentPolicy?.disclaimerText
                ? { upfrontPaymentPolicy: { disclaimerText: data.settings.upfrontPaymentPolicy.disclaimerText } }
                : {}),
        };
    }

    return publicOrg;
}

/**
 * Build the complete list of copyable DNS records for connecting an existing domain + email.
 */
export function buildCustomerDnsRecords(params: {
    hostname: string;
    orgId: string;
    hostingTarget: HostingTarget;
    hostingCnameTarget: string;
    emailMode: EmailRoutingMode;
    inboundSubdomain?: string;
    sendgridRecords?: Array<{ host: string; type: string; value: string }>;
    cloudflareDcvRecords?: Array<{ host: string; type: string; value: string }>;
    firebaseDnsUpdates?: Array<{ host: string; type: string; value: string }>;
}): DnsRecordSpec[] {
    const cleanHost = normalizeCustomHostname(params.hostname);
    const apexDomain = extractApexDomain(cleanHost);
    const subdomain = isSubdomainHostname(cleanHost);
    const records: DnsRecordSpec[] = [];

    // 1. Website portal routing record
    if (params.firebaseDnsUpdates && params.firebaseDnsUpdates.length > 0) {
        for (const rec of params.firebaseDnsUpdates) {
            const typeUpper = rec.type.toUpperCase() as DnsRecordSpec['type'];
            records.push({
                type: typeUpper,
                host: normalizeCustomHostname(rec.host) || cleanHost,
                shortHost: toRelativeDnsHost(rec.host || cleanHost, apexDomain),
                value: rec.value,
                purpose:
                    typeUpper === 'TXT'
                        ? 'Firebase Hosting domain ownership challenge'
                        : 'Website portal routing — points your portal URL to DispatchBox',
                category: 'website',
                required: true,
            });
        }
    } else if (subdomain) {
        records.push({
            type: 'CNAME',
            host: cleanHost,
            shortHost: toRelativeDnsHost(cleanHost, apexDomain),
            value: params.hostingCnameTarget,
            purpose:
                params.hostingTarget === 'cloudflare_saas'
                    ? 'Website portal routing — points your subdomain via Cloudflare for SaaS SSL'
                    : 'Website portal routing — points your subdomain to Firebase Hosting',
            category: 'website',
            required: true,
        });
    } else {
        // Apex domain fallback guidance (strongly recommend subdomain for zero-risk root site)
        records.push({
            type: 'A',
            host: cleanHost,
            shortHost: '@',
            value: '199.36.158.100',
            purpose: 'Root domain hosting A record (note: using a subdomain like portal.' + apexDomain + ' is safer if you already have a website)',
            category: 'website',
            required: true,
        });
    }

    // 2. Cloudflare DCV / ownership verification TXT if provided
    if (params.cloudflareDcvRecords && params.cloudflareDcvRecords.length > 0) {
        for (const dcv of params.cloudflareDcvRecords) {
            records.push({
                type: (dcv.type.toUpperCase() as DnsRecordSpec['type']) || 'TXT',
                host: normalizeCustomHostname(dcv.host),
                shortHost: toRelativeDnsHost(dcv.host, apexDomain),
                value: dcv.value,
                purpose: 'Cloudflare for SaaS SSL certificate & hostname verification',
                category: 'verification',
                required: true,
            });
        }
    }

    // 3. Universal DispatchBox TXT ownership record
    const verifyHost = `_dispatchbox.${apexDomain}`;
    records.push({
        type: 'TXT',
        host: verifyHost,
        shortHost: toRelativeDnsHost(verifyHost, apexDomain),
        value: `dispatchbox-verify=${params.orgId}`,
        purpose: 'DispatchBox domain ownership verification',
        category: 'verification',
        required: true,
    });

    // 4. Outbound email SendGrid DKIM / domain authentication (never touches root MX!)
    for (const sgRec of params.sendgridRecords || []) {
        const sgHost = normalizeCustomHostname(sgRec.host);
        records.push({
            type: (sgRec.type.toUpperCase() as DnsRecordSpec['type']) || 'CNAME',
            host: sgHost,
            shortHost: toRelativeDnsHost(sgHost, apexDomain),
            value: sgRec.value,
            purpose: 'Branded outbound email authentication (SendGrid SPF/DKIM — safe alongside existing Gmail/M365)',
            category: 'outbound_email',
            required: true,
        });
    }

    // 5. Optional inbound email DNS based on chosen mode
    if (params.emailMode === 'inbound_subdomain') {
        const subLabel = normalizeInboundSubdomain(params.inboundSubdomain, apexDomain);
        const mxHost = `${subLabel}.${apexDomain}`;
        records.push({
            type: 'MX',
            host: mxHost,
            shortHost: toRelativeDnsHost(mxHost, apexDomain),
            value: 'mx.sendgrid.net',
            priority: 10,
            purpose: `Dedicated inbound subdomain MX (leaves your main @${apexDomain} inbox untouched)`,
            category: 'inbound_email',
            required: false,
        });
    } else if (params.emailMode === 'improvmx_forwarding') {
        records.push(
            {
                type: 'MX',
                host: apexDomain,
                shortHost: '@',
                value: 'mx1.improvmx.com',
                priority: 10,
                purpose: 'ImprovMX primary inbound mail server (replaces root MX — only use if you do not have Gmail/M365 on this domain)',
                category: 'inbound_email',
                required: true,
            },
            {
                type: 'MX',
                host: apexDomain,
                shortHost: '@',
                value: 'mx2.improvmx.com',
                priority: 20,
                purpose: 'ImprovMX backup inbound mail server',
                category: 'inbound_email',
                required: true,
            },
            {
                type: 'TXT',
                host: apexDomain,
                shortHost: '@',
                value: 'v=spf1 include:spf.improvmx.com ~all',
                purpose: 'SPF record authorizing ImprovMX forwarding',
                category: 'inbound_email',
                required: true,
            }
        );
    }

    return records;
}

export interface DomainConnectVariables {
    portalHost: string;
    portalTarget: string;
    verifyToken: string;
    sgEmHost?: string;
    sgEmTarget?: string;
    sgDkim1Target?: string;
    sgDkim2Target?: string;
    inboundHost?: string;
}

/**
 * Extracts template variables required by DispatchBox's Domain Connect templates
 * (`dispatch-box.com.custom-portal.json` and `dispatch-box.com.custom-portal-inbound.json`).
 */
export function buildDomainConnectVariables(params: {
    hostname: string;
    apexDomain: string;
    hostingCnameTarget: string;
    verificationToken: string;
    dnsRecords?: DnsRecordSpec[];
    inboundSubdomain?: string;
}): DomainConnectVariables {
    const portalHost = toRelativeDnsHost(normalizeCustomHostname(params.hostname), params.apexDomain);
    const vars: DomainConnectVariables = {
        portalHost,
        portalTarget: params.hostingCnameTarget,
        verifyToken: params.verificationToken,
    };

    for (const rec of params.dnsRecords || []) {
        if (rec.category !== 'outbound_email' || rec.type !== 'CNAME') continue;
        const short = (rec.shortHost || toRelativeDnsHost(rec.host, params.apexDomain)).toLowerCase();
        if (short.startsWith('s1._domainkey')) {
            vars.sgDkim1Target = rec.value;
        } else if (short.startsWith('s2._domainkey')) {
            vars.sgDkim2Target = rec.value;
        } else {
            vars.sgEmHost = short;
            vars.sgEmTarget = rec.value;
        }
    }

    if (params.inboundSubdomain) {
        vars.inboundHost = normalizeInboundSubdomain(params.inboundSubdomain, params.apexDomain);
    }

    return vars;
}

/**
 * Builds the apply query string (before `key`/`sig`) for a Domain Connect synchronous redirect.
 */
export function buildDomainConnectApplyQuery(params: {
    domain: string;
    variables: Record<string, string | undefined>;
    redirectUri?: string;
    state?: string;
}): string {
    const search = new URLSearchParams();
    search.set('domain', normalizeCustomHostname(params.domain));
    for (const [k, v] of Object.entries(params.variables)) {
        if (v !== undefined && v !== '') {
            search.set(k, v);
        }
    }
    if (params.redirectUri) {
        search.set('redirect_uri', params.redirectUri);
    }
    if (params.state) {
        search.set('state', params.state);
    }
    return search.toString();
}
