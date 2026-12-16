import { doc, getDoc, type Firestore } from 'firebase/firestore';

export type HostingTargetOption = 'cloudflare_saas' | 'firebase_hosting';
export type EmailRoutingModeOption = 'keep_existing_email' | 'inbound_subdomain' | 'improvmx_forwarding';

export interface CustomDomainDnsRecord {
    type: 'CNAME' | 'TXT' | 'MX' | 'A';
    host: string;
    shortHost: string;
    value: string;
    priority?: number;
    purpose: string;
    category: 'website' | 'verification' | 'outbound_email' | 'inbound_email';
    required: boolean;
}

export interface CustomDomainTenantResolution {
    hostname: string;
    apexDomain?: string;
    orgId: string;
    slug: string;
    name: string;
    branding?: any;
    portalConfig?: any;
    status?: string;
}

export interface RegistrarTipInfo {
    id: 'cloudflare' | 'godaddy' | 'namecheap' | 'squarespace' | 'wix' | 'other';
    label: string;
    whereToClick: string;
    hostHint: string;
    note: string;
}

export const REGISTRAR_TIPS: RegistrarTipInfo[] = [
    {
        id: 'godaddy',
        label: 'GoDaddy',
        whereToClick: 'GoDaddy → My Products → click DNS next to your domain → Add New Record.',
        hostHint: 'Paste ONLY the Short Host (for example portal or s1._domainkey) into Name — GoDaddy automatically adds your domain name to the end.',
        note: 'Warning: If you paste the full domain name into GoDaddy Name, it becomes portal.yourdomain.com.yourdomain.com and will not verify.',
    },
    {
        id: 'cloudflare',
        label: 'Cloudflare DNS',
        whereToClick: 'Cloudflare Dashboard → select your domain → DNS → Records → Add record.',
        hostHint: 'Paste the Short Host (e.g. portal or s1._domainkey) into Name and paste the Value into Target / Content.',
        note: 'Important: Switch the Proxy status toggle to "DNS only" (gray cloud, NOT orange cloud) on these CNAME records so SSL & email validation succeed.',
    },
    {
        id: 'namecheap',
        label: 'Namecheap',
        whereToClick: 'Namecheap → Domain List → Manage → Advanced DNS tab → Add New Record.',
        hostHint: 'Paste ONLY the Short Host (e.g. portal or _dispatchbox) in Host, or @ for root domain.',
        note: 'Set TTL to Automatic (or 5 min) so verification detects your changes quickly.',
    },
    {
        id: 'squarespace',
        label: 'Squarespace / Google Domains',
        whereToClick: 'Squarespace → Domains → select your domain → DNS → DNS Settings → Add Record (Custom Records).',
        hostHint: 'Paste the Short Host into Host (Squarespace appends your root domain automatically).',
        note: 'Leave your existing Google Workspace / Microsoft 365 MX records untouched.',
    },
    {
        id: 'wix',
        label: 'Wix Domains',
        whereToClick: 'Wix Dashboard → Domains → click "..." next to your domain → Manage DNS Records → Add Record.',
        hostHint: 'Enter the Short Host (such as portal) in Host Name and paste Value into Points To.',
        note: 'Do not edit your main website A/CNAME records if your primary site is hosted on Wix.',
    },
    {
        id: 'other',
        label: 'Other Registrar (Route 53, Hostinger, Bluehost, IONOS)',
        whereToClick: 'Log into your domain registrar → Domain Management / DNS Zone Editor → Add DNS Record.',
        hostHint: 'Almost all panels want Short Host (e.g. portal); a few (like AWS Route 53) require Full Host.',
        note: 'Save all rows, wait 5–30 minutes for DNS propagation, then click Verify DNS Now below.',
    },
];

const PLATFORM_EXACT_HOSTS = new Set([
    'localhost',
    '127.0.0.1',
    '0.0.0.0',
    'dispatch-box.com',
    'www.dispatch-box.com',
    'app.dispatch-box.com',
    'customers.dispatch-box.com',
    'service.dispatch-box.com',
    'sb.dispatch-box.com',
    'dispatch-box-sb.web.app',
    'dispatch-box-sb.firebaseapp.com',
    'maintenancemanager-c5533.web.app',
    'maintenancemanager-c5533.firebaseapp.com',
]);

const PLATFORM_HOST_SUFFIXES = [
    '.web.app',
    '.firebaseapp.com',
    '.dispatch-box.com',
    '.localhost',
];

const MULTI_PART_TLDS = new Set([
    'co.uk', 'org.uk', 'ac.uk', 'gov.uk',
    'com.au', 'net.au', 'org.au',
    'co.nz', 'org.nz',
    'co.jp', 'ne.jp', 'or.jp',
    'com.br', 'com.mx', 'co.za', 'co.in', 'com.sg',
]);

export function normalizeHostnameInput(raw: string): string {
    if (!raw || typeof raw !== 'string') return '';
    let value = raw.trim().toLowerCase();
    value = value.replace(/^https?:\/\//i, '');
    value = value.split('/')[0].split('?')[0].split('#')[0];
    value = value.split(':')[0];
    value = value.replace(/\.+$/, '');
    return value;
}

export function extractApexDomain(hostname: string): string {
    const clean = normalizeHostnameInput(hostname);
    if (!clean) return '';
    const parts = clean.split('.').filter(Boolean);
    if (parts.length <= 2) return clean;
    const lastTwo = `${parts[parts.length - 2]}.${parts[parts.length - 1]}`;
    if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
        return parts.slice(-3).join('.');
    }
    return parts.slice(-2).join('.');
}

export function isValidHostnameInput(hostname: string): boolean {
    const clean = normalizeHostnameInput(hostname);
    if (!clean || clean.length > 253 || !clean.includes('.')) return false;
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) return false;
    return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(clean);
}

/**
 * Unify org.customDomain whether stored as string or legacy { domain: string } object.
 */
export function extractCustomDomainString(rawCustomDomain: unknown): string | null {
    if (!rawCustomDomain) return null;
    if (typeof rawCustomDomain === 'string') {
        const clean = normalizeHostnameInput(rawCustomDomain);
        return clean || null;
    }
    if (typeof rawCustomDomain === 'object' && rawCustomDomain !== null && 'domain' in rawCustomDomain) {
        const candidate = (rawCustomDomain as { domain?: unknown }).domain;
        if (typeof candidate === 'string') {
            const clean = normalizeHostnameInput(candidate);
            return clean || null;
        }
    }
    return null;
}

export function isPlatformHost(hostname?: string): boolean {
    const raw = hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '');
    const clean = normalizeHostnameInput(raw);
    if (!clean) return true;
    if (PLATFORM_EXACT_HOSTS.has(clean)) return true;
    return PLATFORM_HOST_SUFFIXES.some((suffix) => clean.endsWith(suffix));
}

const resolutionCache = new Map<string, CustomDomainTenantResolution | null>();

export function clearCustomDomainCache(hostname?: string) {
    if (hostname) {
        resolutionCache.delete(normalizeHostnameInput(hostname));
    } else {
        resolutionCache.clear();
    }
}

export async function resolveCustomDomainTenant(
    db: Firestore,
    hostnameOverride?: string
): Promise<CustomDomainTenantResolution | null> {
    const hostname = normalizeHostnameInput(
        hostnameOverride ?? (typeof window !== 'undefined' ? window.location.hostname : '')
    );
    if (!hostname || isPlatformHost(hostname)) {
        return null;
    }

    if (resolutionCache.has(hostname)) {
        return resolutionCache.get(hostname) ?? null;
    }

    try {
        const snap = await getDoc(doc(db, 'custom_domain_hosts', hostname));
        if (!snap.exists()) {
            resolutionCache.set(hostname, null);
            return null;
        }
        const data = snap.data() as CustomDomainTenantResolution;
        if (data.status === 'paused') {
            resolutionCache.set(hostname, null);
            return null;
        }
        const resolved: CustomDomainTenantResolution = {
            ...data,
            hostname: data.hostname || hostname,
        };
        resolutionCache.set(hostname, resolved);
        return resolved;
    } catch (err) {
        console.warn('[CustomDomain] Host lookup failed:', err);
        return null;
    }
}

export function buildFallbackDispatchBoxPortalUrl(
    org: { slug?: string; name?: string } | null | undefined,
    origin: string
): string {
    const slug =
        org?.slug ||
        (org?.name || '')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');
    return `${origin}/portal/login${slug ? `?org=${slug}` : ''}`;
}

export function buildPortalUrlFromOrg(
    org: {
        customDomain?: unknown;
        customDomainConfig?: {
            websiteVerified?: boolean;
            paused?: boolean;
        };
        slug?: string;
        name?: string;
    } | null | undefined,
    origin: string
): string {
    const customDomain = extractCustomDomainString(org?.customDomain);
    const isVerifiedAndActive =
        Boolean(customDomain) &&
        org?.customDomainConfig?.websiteVerified === true &&
        org?.customDomainConfig?.paused !== true;
    if (isVerifiedAndActive && customDomain) {
        return `https://${customDomain}`;
    }
    return buildFallbackDispatchBoxPortalUrl(org, origin);
}

export const DEFAULT_PORTAL_SIGN_IN_BUTTON_TEXT = 'Email Me a Sign-In Link';

/**
 * Normalize legacy "Send Magic Link" copy to plain-English wording unless
 * an organization customized a completely different CTA label.
 */
export function resolvePortalLoginButtonText(rawButtonText?: string | null): string {
    const trimmed = (rawButtonText || '').trim();
    if (!trimmed) return DEFAULT_PORTAL_SIGN_IN_BUTTON_TEXT;
    if (/^(send\s+)?magic\s+link$/i.test(trimmed)) {
        return DEFAULT_PORTAL_SIGN_IN_BUTTON_TEXT;
    }
    return trimmed;
}

export interface PortalAuthErrorSummary {
    userMessage: string;
    shouldSwitchToPassword: boolean;
}

export function formatPortalAuthError(errorCode?: string | null, fallbackMessage?: string): PortalAuthErrorSummary {
    const code = (errorCode || '').toLowerCase();
    if (code === 'auth/operation-not-allowed') {
        return {
            userMessage:
                'One-click email sign-in links are not enabled yet in Firebase Authentication for this portal. Sign in or create a password account below, or submit a request without signing in.',
            shouldSwitchToPassword: true,
        };
    }
    if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
        return {
            userMessage:
                'This domain is not yet allowlisted for email sign-in links. Please sign in or create an account with a password below.',
            shouldSwitchToPassword: true,
        };
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
        return {
            userMessage: 'Incorrect email or password. Double-check your credentials or create a new portal account below.',
            shouldSwitchToPassword: false,
        };
    }
    if (code === 'auth/email-already-in-use') {
        return {
            userMessage: 'An account with this email already exists. Try signing in with your password or resetting it.',
            shouldSwitchToPassword: false,
        };
    }
    if (code === 'auth/weak-password') {
        return {
            userMessage: 'Please choose a stronger password (at least 6 characters).',
            shouldSwitchToPassword: false,
        };
    }
    return {
        userMessage: fallbackMessage || 'Sign-in could not be completed. Please try again or submit a request without signing in.',
        shouldSwitchToPassword: false,
    };
}

function ensureBindFqdnTarget(raw: string): string {
    const clean = (raw || '').trim();
    if (!clean) return '.';
    return clean.endsWith('.') ? clean : `${clean}.`;
}

/**
 * Generates an RFC 1035 BIND Zone File (.txt) compatible with Cloudflare DNS Import,
 * AWS Route 53, DigitalOcean, and other bulk DNS importers.
 * Automatically appends `; cf_tags=cf-proxied:false` to CNAME rows so Cloudflare imports
 * them as DNS-only (grey cloud) instead of orange-cloud proxied.
 */
export function buildBindZoneFile(apexDomain: string, records: CustomDomainDnsRecord[]): string {
    const cleanApex = normalizeHostnameInput(apexDomain) || 'example.com';
    const lines: string[] = [
        `; DispatchBox DNS Zone Import for ${cleanApex}`,
        `; Upload via Cloudflare (DNS -> Records -> Import), Route 53, or DigitalOcean.`,
        `$ORIGIN ${cleanApex}.`,
        `$TTL 300`,
        '',
    ];

    const seen = new Set<string>();
    for (const rec of records || []) {
        const hostName = (rec.shortHost || rec.host || '@').trim();
        const hostToken = hostName === cleanApex ? '@' : hostName;
        let line = '';

        if (rec.type === 'CNAME') {
            line = `${hostToken}\t300\tIN\tCNAME\t${ensureBindFqdnTarget(rec.value)} ; cf_tags=cf-proxied:false`;
        } else if (rec.type === 'MX') {
            const prio = typeof rec.priority === 'number' ? rec.priority : 10;
            line = `${hostToken}\t300\tIN\tMX\t${prio}\t${ensureBindFqdnTarget(rec.value)}`;
        } else if (rec.type === 'TXT') {
            const escaped = String(rec.value || '').replace(/"/g, '\\"');
            line = `${hostToken}\t300\tIN\tTXT\t"${escaped}"`;
        } else if (rec.type === 'A') {
            line = `${hostToken}\t300\tIN\tA\t${String(rec.value || '').trim()} ; cf_tags=cf-proxied:false`;
        }

        if (line && !seen.has(line)) {
            seen.add(line);
            lines.push(line);
        }
    }

    lines.push('');
    return lines.join('\n');
}
