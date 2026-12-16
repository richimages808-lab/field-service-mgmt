import React, { useCallback, useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import {
    AlertTriangle,
    Check,
    CheckCircle2,
    ChevronDown,
    Clock,
    Copy,
    Download,
    ExternalLink,
    Globe,
    HelpCircle,
    KeyRound,
    Loader2,
    Mail,
    RefreshCw,
    ShieldCheck,
    Trash2,
    Upload,
    Zap,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { functions } from '../../firebase';
import { SettingsSectionAccordion } from './SettingsDropdownUI';
import {
    CustomDomainDnsRecord,
    EmailRoutingModeOption,
    HostingTargetOption,
    REGISTRAR_TIPS,
    buildBindZoneFile,
    extractApexDomain,
    isValidHostnameInput,
    normalizeHostnameInput,
} from '../../lib/customDomainHelper';

interface CustomDomainConnectPanelProps {
    orgId?: string;
    orgName?: string;
    emailPrefix?: string;
    defaultOpen?: boolean;
    variant?: 'accordion' | 'card';
}

interface CustomDomainStatusResponse {
    configured: boolean;
    domain: string | null;
    hostname?: string | null;
    apexDomain?: string;
    hostingTarget?: HostingTargetOption;
    hostingCnameTarget?: string;
    emailMode?: EmailRoutingModeOption;
    senderEmail?: string;
    inboundSubdomain?: string;
    status: string;
    paused?: boolean;
    sslStatus?: string;
    dnsRecords: CustomDomainDnsRecord[];
    verificationToken?: string;
    emailVerified?: boolean;
    hostingVerified?: boolean;
    ownershipVerified?: boolean;
    inboundVerified?: boolean;
}

function getDefaultHostingTargetForEnv(): HostingTargetOption {
    if (
        import.meta.env.VITE_FIREBASE_PROJECT_ID === 'dispatch-box-sb' ||
        (typeof window !== 'undefined' &&
            (window.location.hostname.includes('dispatch-box-sb') ||
                window.location.hostname.toLowerCase() === 'sb.dispatch-box.com'))
    ) {
        return 'firebase_hosting';
    }
    return 'cloudflare_saas';
}

const DNS_GROUP_LABELS: Record<CustomDomainDnsRecord['category'], { title: string; badge: string; hint: string }> = {
    website: {
        title: 'Part A — Point Your Portal Web Address',
        badge: 'Website Portal',
        hint: 'Connects your subdomain (like portal.yourcompany.com) to your DispatchBox customer portal. Does not change your main website.',
    },
    verification: {
        title: 'Part B — Verify Domain Ownership',
        badge: 'Ownership',
        hint: 'Confirms to DispatchBox and SSL providers that you control this domain.',
    },
    outbound_email: {
        title: 'Part C — Send Quotes & Invoices From Your Domain',
        badge: 'Branded Email',
        hint: 'Allows DispatchBox to send quotes, receipts, and invoices from your address without landing in spam.',
    },
    inbound_email: {
        title: 'Part D — Inbound Email Routing',
        badge: 'Inbound Mail',
        hint: 'Routes incoming mail on this host straight into your DispatchBox unified inbox.',
    },
};

export const CustomDomainConnectPanel: React.FC<CustomDomainConnectPanelProps> = ({
    orgId,
    emailPrefix,
    defaultOpen = false,
    variant = 'accordion',
}) => {
    const [loadingStatus, setLoadingStatus] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [removing, setRemoving] = useState(false);
    const [togglingPause, setTogglingPause] = useState(false);
    const [confirmDisconnect, setConfirmDisconnect] = useState(false);
    const [revertCfToken, setRevertCfToken] = useState('');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    const [hostnameInput, setHostnameInput] = useState('');
    const [hostingTarget, setHostingTarget] = useState<HostingTargetOption>(getDefaultHostingTargetForEnv);
    const [emailMode, setEmailMode] = useState<EmailRoutingModeOption>('keep_existing_email');
    const [senderEmailInput, setSenderEmailInput] = useState('');
    const [inboundSubdomainInput, setInboundSubdomainInput] = useState('inbound');
    const [selectedRegistrar, setSelectedRegistrar] = useState<(typeof REGISTRAR_TIPS)[number]['id']>('godaddy');

    const [statusData, setStatusData] = useState<CustomDomainStatusResponse | null>(null);
    const [applyMethod, setApplyMethod] = useState<'cloudflare_token' | 'zone_import' | 'domain_connect' | 'manual'>('cloudflare_token');
    const [cfApiToken, setCfApiToken] = useState('');
    const [applyingToken, setApplyingToken] = useState(false);
    const [applyResult, setApplyResult] = useState<string | null>(null);
    const [showZonePreview, setShowZonePreview] = useState(false);
    const [loadingDc, setLoadingDc] = useState(false);
    const [dcStatus, setDcStatus] = useState<{
        supported?: boolean;
        providerDisplayName?: string;
        templateEnabledAtProvider?: boolean;
        readyToLaunch?: boolean;
        applyUrl?: string | null;
        message?: string;
    } | null>(null);

    const checkDomainConnect = useCallback(async () => {
        if (!orgId) return;
        setLoadingDc(true);
        try {
            const dcFn = httpsCallable<any, any>(functions, 'checkDomainConnectAvailability');
            const res = await dcFn({
                orgId,
                redirectOrigin: typeof window !== 'undefined' ? window.location.origin : undefined,
            });
            setDcStatus(res.data || null);
        } catch {
            // Optional progressive discovery — keep silent on transient network error
        } finally {
            setLoadingDc(false);
        }
    }, [orgId]);

    const fetchStatus = useCallback(async () => {
        if (!orgId) return;
        setLoadingStatus(true);
        try {
            const getStatusFn = httpsCallable<{ orgId: string }, CustomDomainStatusResponse>(
                functions,
                'getCustomDomainStatus'
            );
            const res = await getStatusFn({ orgId });
            const data = res.data;
            setStatusData(data);
            if (data.configured && (data.hostname || data.domain)) {
                const loadedHost = data.hostname || data.domain || '';
                setHostnameInput(loadedHost);
                if (data.hostingTarget) setHostingTarget(data.hostingTarget);
                if (data.emailMode) setEmailMode(data.emailMode);
                if (data.senderEmail) setSenderEmailInput(data.senderEmail);
                if (data.inboundSubdomain) setInboundSubdomainInput(data.inboundSubdomain);
            }
        } catch (err) {
            console.warn('[CustomDomainPanel] Could not load status:', err);
        } finally {
            setLoadingStatus(false);
        }
    }, [orgId]);

    useEffect(() => {
        void fetchStatus();
    }, [fetchStatus]);

    useEffect(() => {
        if (statusData?.configured && orgId) {
            void checkDomainConnect();
        } else {
            setDcStatus(null);
        }
    }, [statusData?.configured, orgId, checkDomainConnect]);

    const cleanHost = normalizeHostnameInput(hostnameInput);
    const apexPreview = extractApexDomain(cleanHost);
    const activeRegistrarTip =
        REGISTRAR_TIPS.find((r) => r.id === selectedRegistrar) || REGISTRAR_TIPS[0];

    const handleCopy = async (key: string, text: string, label: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedKey(key);
            toast.success(`${label} copied`);
            setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
        } catch {
            toast.error('Copy failed');
        }
    };

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!orgId) {
            toast.error('Organization ID not loaded yet');
            return;
        }
        if (!cleanHost || !isValidHostnameInput(cleanHost)) {
            toast.error('Enter a valid portal web address, such as portal.yourcompany.com');
            return;
        }

        const effectiveSender =
            senderEmailInput.trim().toLowerCase() || (apexPreview ? `service@${apexPreview}` : '');

        setSubmitting(true);
        try {
            const registerFn = httpsCallable<any, any>(functions, 'registerCustomDomain');
            const res = await registerFn({
                orgId,
                domain: cleanHost,
                hostingTarget,
                emailMode,
                senderEmail: effectiveSender,
                inboundSubdomain: inboundSubdomainInput,
            });
            toast.success('Step 2 ready! Add the DNS records shown below inside your domain account.');
            setStatusData({
                configured: true,
                domain: res.data.domain,
                hostname: res.data.hostname,
                apexDomain: res.data.apexDomain,
                hostingTarget: res.data.hostingTarget,
                hostingCnameTarget: res.data.hostingCnameTarget,
                emailMode: res.data.emailMode,
                senderEmail: res.data.senderEmail,
                inboundSubdomain: res.data.inboundSubdomain,
                status: res.data.status || 'pending_dns',
                dnsRecords: res.data.dnsRecords || [],
                verificationToken: res.data.verificationToken,
                emailVerified: false,
                hostingVerified: false,
                ownershipVerified: false,
            });
            setSenderEmailInput(res.data.senderEmail || effectiveSender);
            setApplyResult(null);
            void checkDomainConnect();
        } catch (err: any) {
            toast.error(err?.message || 'Failed to register custom domain');
        } finally {
            setSubmitting(false);
        }
    };

    const handleVerify = async () => {
        if (!orgId) return;
        setVerifying(true);
        try {
            const verifyFn = httpsCallable<any, any>(functions, 'verifyCustomDomain');
            const res = await verifyFn({ orgId });
            toast.success(res.data?.message || 'DNS status refreshed');
            await fetchStatus();
        } catch (err: any) {
            toast.error(err?.message || 'Verification check failed');
        } finally {
            setVerifying(false);
        }
    };

    const handleDownloadZoneFile = () => {
        if (!statusData?.dnsRecords?.length) return;
        const zoneApex = statusData.apexDomain || apexPreview || 'domain';
        const content = buildBindZoneFile(zoneApex, statusData.dnsRecords);
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${zoneApex}-dispatchbox-dns.txt`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success(`Downloaded ${zoneApex}-dispatchbox-dns.txt for Cloudflare/DNS Import`);
    };

    const handleAutoApplyCloudflare = async () => {
        if (!orgId) return;
        const trimmed = cfApiToken.trim();
        if (!trimmed) {
            toast.error('Paste your Cloudflare DNS-Edit API token first');
            return;
        }
        setApplyingToken(true);
        setApplyResult(null);
        try {
            const applyFn = httpsCallable<any, any>(functions, 'autoApplyCustomDomainDns');
            const res = await applyFn({
                orgId,
                provider: 'cloudflare',
                apiToken: trimmed,
            });
            setCfApiToken('');
            setApplyResult(res.data?.message || 'Cloudflare DNS records updated');
            toast.success(res.data?.message || 'Cloudflare DNS records applied!');
            await fetchStatus();
        } catch (err: any) {
            const msg = err?.message || 'Failed to apply DNS records via Cloudflare token';
            setApplyResult(msg);
            toast.error(msg);
        } finally {
            setApplyingToken(false);
        }
    };

    const handleTogglePause = async (nextPaused: boolean) => {
        if (!orgId) return;
        setTogglingPause(true);
        try {
            const toggleFn = httpsCallable<any, any>(functions, 'toggleCustomDomainPause');
            const res = await toggleFn({ orgId, paused: nextPaused });
            toast.success(
                res.data?.message ||
                    (nextPaused
                        ? 'Custom domain paused — reverted to DispatchBox defaults'
                        : 'Custom domain resumed')
            );
            await fetchStatus();
        } catch (err: any) {
            toast.error(err?.message || 'Could not update custom domain pause state');
        } finally {
            setTogglingPause(false);
        }
    };

    const handleDisconnect = async () => {
        if (!orgId) return;
        setRemoving(true);
        try {
            const trimmedToken = revertCfToken.trim();
            if (trimmedToken) {
                const applyFn = httpsCallable<any, any>(functions, 'autoApplyCustomDomainDns');
                const cfRes = await applyFn({
                    orgId,
                    provider: 'cloudflare',
                    apiToken: trimmedToken,
                    action: 'revert',
                });
                setRevertCfToken('');
                if (cfRes.data?.message) {
                    toast.success(cfRes.data.message);
                }
            }
            const removeFn = httpsCallable<any, any>(functions, 'removeCustomDomain');
            await removeFn({ orgId });
            toast.success('Custom domain disconnected and reverted to DispatchBox defaults');
            setConfirmDisconnect(false);
            setHostnameInput('');
            setSenderEmailInput('');
            setApplyResult(null);
            setStatusData({
                configured: false,
                domain: null,
                status: 'none',
                paused: false,
                dnsRecords: [],
            });
        } catch (err: any) {
            toast.error(err?.message || 'Failed to disconnect custom domain');
        } finally {
            setRemoving(false);
        }
    };

    const configuredDomain = statusData?.configured ? (statusData.hostname || statusData.domain) : null;
    const serviceDispatchEmail = emailPrefix ? `${emailPrefix}@dispatch-box.com` : 'your @dispatch-box.com address';
    const replyRoutingEmail = emailPrefix ? `${emailPrefix}@service.dispatch-box.com` : 'your DispatchBox inbox';

    const isPaused = Boolean(statusData?.paused || statusData?.status === 'paused');

    const summaryText = configuredDomain
        ? `${configuredDomain} (${
              isPaused
                  ? 'Paused — Using DispatchBox Default'
                  : statusData?.status === 'active'
                  ? 'Connected & Active'
                  : statusData?.hostingVerified || statusData?.emailVerified
                  ? 'Partially verified'
                  : 'Waiting on DNS'
          })`
        : 'Optional — Use portal.yourcompany.com & service@yourcompany.com';

    const groupedRecords = (['website', 'verification', 'outbound_email', 'inbound_email'] as const)
        .map((category) => ({
            category,
            meta: DNS_GROUP_LABELS[category],
            rows: (statusData?.dnsRecords || []).filter((r) => r.category === category),
        }))
        .filter((g) => g.rows.length > 0);

    const innerContent = (
        <div className="space-y-5">
            {/* Plain-English Overview Banner */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    <div className="text-xs text-slate-700 leading-relaxed">
                        <p className="font-semibold text-slate-900">
                            How to use your own website domain &amp; email (without breaking your current site or inbox)
                        </p>
                        <p className="mt-0.5 text-slate-600">
                            You keep your existing company website (<code className="font-mono bg-white px-1 rounded border border-slate-200">www.{apexPreview || 'yourcompany.com'}</code>) and your existing Gmail / Outlook / Microsoft 365 inbox. You simply connect a portal web address like{' '}
                            <code className="font-mono bg-white px-1 rounded border border-slate-200">portal.{apexPreview || 'yourcompany.com'}</code> so customers book, view quotes, and receive emails under your brand.
                        </p>
                    </div>
                </div>

                {/* 4 Simple Steps Visual Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5 min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                            Step 1
                        </span>
                        <p className="text-xs font-semibold text-slate-900 mt-1">Pick Portal Address</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 break-words">
                            Enter <span className="font-mono break-all text-slate-700">portal.{apexPreview || 'yourcompany.com'}</span> &amp; your sender email below.
                        </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5 min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                            Step 2
                        </span>
                        <p className="text-xs font-semibold text-slate-900 mt-1">Generate DNS Lines</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            Click the button below to get exact copy-paste rows for your domain host.
                        </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5 min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                            Step 3
                        </span>
                        <p className="text-xs font-semibold text-slate-900 mt-1">Paste at Registrar</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            Log into GoDaddy / Cloudflare / Namecheap → DNS Settings → paste each row.
                        </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5 min-w-0">
                        <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                            Step 4
                        </span>
                        <p className="text-xs font-semibold text-slate-900 mt-1">Verify &amp; Link</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                            Wait 5–30 mins, click <strong>Verify DNS Now</strong>, then link your main website button here.
                        </p>
                    </div>
                </div>
            </div>

            {loadingStatus && !statusData ? (
                <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Checking your current custom domain settings...
                </div>
            ) : null}

            {/* Step 1 Form */}
            <form onSubmit={handleRegister} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="cd-portal-host" className="block text-xs font-semibold text-slate-700 mb-1">
                            1. Portal Web Address
                        </label>
                        <input
                            id="cd-portal-host"
                            type="text"
                            value={hostnameInput}
                            onChange={(e) => {
                                const val = e.target.value;
                                setHostnameInput(val);
                                const clean = normalizeHostnameInput(val);
                                const apex = extractApexDomain(clean);
                                if (apex && (!senderEmailInput || senderEmailInput.startsWith('service@'))) {
                                    setSenderEmailInput(`service@${apex}`);
                                }
                            }}
                            placeholder="portal.yourcompany.com"
                            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                            Use a sub-address like <code className="font-mono">portal.acmehvac.com</code> or <code className="font-mono">book.acmehvac.com</code> so your main website stays untouched.
                        </p>
                    </div>

                    <div>
                        <label htmlFor="cd-sender-email" className="block text-xs font-semibold text-slate-700 mb-1">
                            2. Email Address Customers See (&ldquo;From&rdquo;)
                        </label>
                        <input
                            id="cd-sender-email"
                            type="email"
                            value={senderEmailInput}
                            onChange={(e) => setSenderEmailInput(e.target.value)}
                            placeholder={apexPreview ? `service@${apexPreview}` : 'service@yourcompany.com'}
                            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 font-mono"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                            Replies automatically route to <code className="font-mono">{replyRoutingEmail}</code> inside DispatchBox.
                        </p>
                    </div>
                </div>

                <div>
                    <label htmlFor="cd-email-mode" className="block text-xs font-semibold text-slate-700 mb-1">
                        3. Existing Company Email Setup
                    </label>
                    <select
                        id="cd-email-mode"
                        value={emailMode}
                        onChange={(e) => setEmailMode(e.target.value as EmailRoutingModeOption)}
                        className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-indigo-500"
                    >
                        <option value="keep_existing_email">
                            Keep My Existing Gmail / Outlook / Microsoft 365 Inbox + Send Branded Quotes (Recommended)
                        </option>
                        <option value="inbound_subdomain">
                            Keep Main Inbox + Create a Separate Subdomain for DispatchBox Tickets (@{inboundSubdomainInput || 'inbound'}.{apexPreview || 'yourdomain.com'})
                        </option>
                        <option value="improvmx_forwarding">
                            I Have No Email Inbox on This Domain Yet — Forward All Mail Into DispatchBox
                        </option>
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">
                        {emailMode === 'keep_existing_email'
                            ? 'Recommended for active businesses: never changes your existing inbox MX settings, so none of your current company email is interrupted.'
                            : emailMode === 'inbound_subdomain'
                            ? `Adds a separate MX record only on ${inboundSubdomainInput || 'inbound'}.${apexPreview || 'yourdomain.com'}. Your main @${apexPreview || 'yourdomain.com'} inbox stays untouched.`
                            : 'Only select this if the domain does not already have Gmail, Outlook, or Zoho Mail configured.'}
                    </p>
                </div>

                {emailMode === 'inbound_subdomain' && (
                    <div className="max-w-xs">
                        <label htmlFor="cd-inbound-sub" className="block text-xs font-semibold text-slate-700 mb-1">
                            Inbound Subdomain Prefix
                        </label>
                        <div className="flex items-center gap-1.5">
                            <input
                                id="cd-inbound-sub"
                                type="text"
                                value={inboundSubdomainInput}
                                onChange={(e) =>
                                    setInboundSubdomainInput(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
                                }
                                placeholder="inbound"
                                className="w-32 px-3 py-1.5 text-sm border border-slate-300 rounded-lg font-mono"
                            />
                            <span className="text-xs font-mono text-slate-500">
                                .{apexPreview || 'yourcompany.com'}
                            </span>
                        </div>
                    </div>
                )}

                {/* Advanced routing edge tucked neatly away so everyday business owners aren't confused */}
                <details className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs">
                    <summary className="cursor-pointer font-medium text-slate-600 flex items-center justify-between list-none">
                        <span>Advanced: Hosting Routing Target ({hostingTarget === 'firebase_hosting' ? 'Firebase Hosting Direct' : 'Cloudflare Edge / Production'})</span>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </summary>
                    <div className="pt-2.5 mt-2 border-t border-slate-200 space-y-1.5">
                        <label htmlFor="cd-hosting-target" className="block text-[11px] font-semibold text-slate-700">
                            SSL &amp; Portal Routing Edge (Most users leave this on the automatic default)
                        </label>
                        <select
                            id="cd-hosting-target"
                            value={hostingTarget}
                            onChange={(e) => setHostingTarget(e.target.value as HostingTargetOption)}
                            className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="cloudflare_saas">
                                Production Custom Domain Edge (customers.dispatch-box.com)
                            </option>
                            <option value="firebase_hosting">
                                Sandbox / Firebase Hosting Direct (.web.app)
                            </option>
                        </select>
                    </div>
                </details>

                <div className="flex flex-wrap items-center gap-3">
                    <button
                        type="submit"
                        disabled={submitting || !cleanHost}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                        {submitting ? (
                            <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating Your DNS Steps...</>
                        ) : configuredDomain ? (
                            <><RefreshCw className="w-3.5 h-3.5" /> Update &amp; Refresh DNS Records</>
                        ) : (
                            <><Globe className="w-3.5 h-3.5" /> Step 2: Generate My DNS Setup Instructions</>
                        )}
                    </button>

                    {configuredDomain && (
                        <button
                            type="button"
                            onClick={handleVerify}
                            disabled={verifying}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold transition-colors cursor-pointer"
                        >
                            {verifying ? (
                                <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Checking DNS Live...</>
                            ) : (
                                <><ShieldCheck className="w-3.5 h-3.5" /> Step 4: Verify DNS Now</>
                            )}
                        </button>
                    )}

                    {configuredDomain && (
                        <a
                            href={`https://${configuredDomain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                        >
                            Test https://{configuredDomain} <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                    )}
                </div>
            </form>

            {/* Step 3 & 4 Guided DNS Instructions */}
            {statusData?.configured && configuredDomain && (
                <div className="space-y-4 pt-4 border-t border-slate-200">
                    {/* Instant Safe Revert / Rollback Control */}
                    <div className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${isPaused ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="text-xs space-y-0.5">
                            <p className="font-bold text-slate-900">
                                {isPaused
                                    ? `Custom Domain Paused (${configuredDomain})`
                                    : 'Need to Go Back? Instant Rollback & Safe Fallback'}
                            </p>
                            <p className="text-[11px] text-slate-600">
                                {isPaused
                                    ? 'All portal links and emails are safely routed back to DispatchBox defaults while keeping your DNS checklist saved.'
                                    : 'If custom DNS or email ever causes issues, pause immediately to fall back to working DispatchBox links without losing your setup, or disconnect completely below.'}
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => handleTogglePause(!isPaused)}
                                disabled={togglingPause}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                    isPaused
                                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                        : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
                                }`}
                            >
                                {togglingPause
                                    ? 'Updating...'
                                    : isPaused
                                    ? 'Resume Custom Domain'
                                    : 'Pause & Revert to DispatchBox'}
                            </button>
                            <button
                                type="button"
                                onClick={() => setConfirmDisconnect(true)}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer"
                            >
                                Disconnect &amp; Remove
                            </button>
                        </div>
                    </div>

                    {confirmDisconnect && (
                        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 space-y-3 text-xs">
                            <div className="flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                                <div>
                                    <p className="font-bold text-rose-950">
                                        Disconnect {configuredDomain} and revert back to dispatch-box.com?
                                    </p>
                                    <p className="text-[11px] text-rose-800 mt-0.5">
                                        This removes custom domain routing, resets outbound From email to {serviceDispatchEmail}, and lets you start fresh anytime.
                                    </p>
                                </div>
                            </div>

                            <div className="bg-white border border-rose-200 rounded-lg p-3 space-y-1.5">
                                <label className="block text-[11px] font-semibold text-slate-700">
                                    Optional: Paste a temporary Cloudflare DNS-Edit token to also delete DispatchBox DNS rows from Cloudflare automatically
                                </label>
                                <input
                                    type="password"
                                    value={revertCfToken}
                                    onChange={(e) => setRevertCfToken(e.target.value)}
                                    placeholder="Leave blank to disconnect DispatchBox only..."
                                    className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                                />
                                <p className="text-[10px] text-slate-500">
                                    Only removes exact DispatchBox records (never touches your root website, app subdomain, or existing Gmail/M365 MX records).
                                </p>
                            </div>

                            <div className="flex flex-wrap justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setConfirmDisconnect(false);
                                        setRevertCfToken('');
                                    }}
                                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDisconnect}
                                    disabled={removing}
                                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-semibold cursor-pointer"
                                >
                                    {removing
                                        ? 'Reverting...'
                                        : revertCfToken.trim()
                                        ? 'Delete Cloudflare Rows & Disconnect'
                                        : 'Confirm Disconnect'}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Live Status Indicators */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className={`p-3 rounded-xl border flex items-center gap-2.5 ${statusData.hostingVerified ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                            {statusData.hostingVerified ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                            )}
                            <div>
                                <p className="text-xs font-semibold">1. Portal Web Address</p>
                                <p className="text-[11px] opacity-85">
                                    {statusData.hostingVerified ? `Live at ${configuredDomain}` : 'Waiting for Website CNAME'}
                                </p>
                            </div>
                        </div>

                        <div className={`p-3 rounded-xl border flex items-center gap-2.5 ${statusData.ownershipVerified ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                            {statusData.ownershipVerified ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                            )}
                            <div>
                                <p className="text-xs font-semibold">2. Ownership Check</p>
                                <p className="text-[11px] opacity-85">
                                    {statusData.ownershipVerified ? 'Verified' : 'Waiting for TXT record'}
                                </p>
                            </div>
                        </div>

                        <div className={`p-3 rounded-xl border flex items-center gap-2.5 ${statusData.emailVerified ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                            {statusData.emailVerified ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            ) : (
                                <Mail className="w-4 h-4 text-amber-600 shrink-0" />
                            )}
                            <div>
                                <p className="text-xs font-semibold">3. Branded Email</p>
                                <p className="text-[11px] opacity-85">
                                    {statusData.emailVerified ? `Sending as ${statusData.senderEmail}` : 'Waiting for 3 Email CNAMEs'}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Choose Automatic or Manual DNS Application */}
                    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5 shadow-xs">
                        <div>
                            <h4 className="text-xs font-bold text-slate-900">
                                Step 3: Choose How to Apply These DNS Records
                            </h4>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Pick whichever option fits your domain host best — all options create the exact same records safely alongside your main website and inbox.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                            <button
                                type="button"
                                onClick={() => setApplyMethod('cloudflare_token')}
                                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                    applyMethod === 'cloudflare_token'
                                        ? 'border-indigo-500 bg-indigo-50/80 ring-1 ring-indigo-500'
                                        : 'border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                                    <KeyRound className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                    <span>Auto-Apply (Token)</span>
                                </div>
                                <p className="text-[11px] text-slate-600 mt-1">
                                    Fastest for <strong>Cloudflare</strong>: paste a 1-time DNS token &amp; we write all rows automatically.
                                </p>
                            </button>

                            <button
                                type="button"
                                onClick={() => setApplyMethod('zone_import')}
                                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                    applyMethod === 'zone_import'
                                        ? 'border-indigo-500 bg-indigo-50/80 ring-1 ring-indigo-500'
                                        : 'border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                                    <Upload className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span>1-Click Import File</span>
                                </div>
                                <p className="text-[11px] text-slate-600 mt-1">
                                    Download a <code>.txt</code> zone file &amp; upload in Cloudflare <strong>Import</strong>, Route 53, or DigitalOcean.
                                </p>
                            </button>

                            <button
                                type="button"
                                onClick={() => setApplyMethod('domain_connect')}
                                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                    applyMethod === 'domain_connect'
                                        ? 'border-indigo-500 bg-indigo-50/80 ring-1 ring-indigo-500'
                                        : 'border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                                    <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    <span>Host Login (OAuth)</span>
                                </div>
                                <p className="text-[11px] text-slate-600 mt-1">
                                    Log in directly at supported hosts (Cloudflare, GoDaddy, IONOS) when enabled.
                                </p>
                            </button>

                            <button
                                type="button"
                                onClick={() => setApplyMethod('manual')}
                                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                    applyMethod === 'manual'
                                        ? 'border-indigo-500 bg-indigo-50/80 ring-1 ring-indigo-500'
                                        : 'border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                                    <Copy className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                                    <span>Manual Copy-Paste</span>
                                </div>
                                <p className="text-[11px] text-slate-600 mt-1">
                                    Works everywhere (GoDaddy, Namecheap, Wix, Squarespace) using the boxes below.
                                </p>
                            </button>
                        </div>

                        {/* Method A: Scoped Cloudflare API Token Auto-Apply */}
                        {applyMethod === 'cloudflare_token' && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-bold text-slate-900">
                                        Instant Auto-Apply via Scoped Cloudflare Token (Never Stored)
                                    </span>
                                    <a
                                        href="https://dash.cloudflare.com/profile/api-tokens"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-indigo-700 font-semibold hover:bg-indigo-50"
                                    >
                                        Open Cloudflare API Tokens <ExternalLink className="w-3 h-3" />
                                    </a>
                                </div>
                                <ol className="list-decimal pl-5 text-[11px] text-slate-600 space-y-0.5">
                                    <li>Click <strong>Create Token</strong> → <strong>Use template</strong> next to <strong>Edit zone DNS</strong>.</li>
                                    <li>Under <strong>Zone Resources</strong>, pick only <strong>{statusData.apexDomain || apexPreview || 'your domain'}</strong>, then create and copy the token.</li>
                                    <li>Paste below — DispatchBox writes all CNAME/TXT/MX rows with <strong>Proxy OFF (DNS only)</strong>, runs verification, and immediately discards the token.</li>
                                </ol>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                        type="password"
                                        value={cfApiToken}
                                        onChange={(e) => setCfApiToken(e.target.value)}
                                        placeholder="Paste temporary Cloudflare DNS-Edit token..."
                                        className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleAutoApplyCloudflare}
                                        disabled={applyingToken || !cfApiToken.trim()}
                                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
                                    >
                                        {applyingToken ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                                        {applyingToken ? 'Applying DNS...' : 'Auto-Apply & Verify Now'}
                                    </button>
                                </div>
                                {applyResult && (
                                    <div className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-[11px] text-slate-700">
                                        {applyResult}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Method B: BIND Zone File Bulk Download / Import */}
                        {applyMethod === 'zone_import' && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5 text-xs">
                                <p className="font-bold text-slate-900">
                                    Download a 1-Click DNS Zone Import File (.txt) — No API Tokens Required
                                </p>
                                <p className="text-[11px] text-slate-600">
                                    In Cloudflare, go to <strong>DNS → Records</strong>, click <strong>Import</strong> (next to <em>+ Add record</em>), and upload this file. It includes all portal, ownership, and email rows with <code>cf-proxied:false</code> pre-set.
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={handleDownloadZoneFile}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg transition cursor-pointer"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        Download {statusData.apexDomain || apexPreview || 'domain'}-dispatchbox-dns.txt
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleCopy('zone-text-copy', buildBindZoneFile(statusData.apexDomain || apexPreview || 'domain', statusData.dnsRecords), 'Zone file text')}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-medium rounded-lg cursor-pointer"
                                    >
                                        {copiedKey === 'zone-text-copy' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                        Copy File Text
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setShowZonePreview((prev) => !prev)}
                                        className="px-3 py-2 text-xs text-indigo-700 font-medium hover:underline cursor-pointer"
                                    >
                                        {showZonePreview ? 'Hide Preview' : 'Preview File'}
                                    </button>
                                </div>
                                {showZonePreview && (
                                    <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                                        {buildBindZoneFile(statusData.apexDomain || apexPreview || 'domain', statusData.dnsRecords)}
                                    </pre>
                                )}
                            </div>
                        )}

                        {/* Method C: Native OAuth (Domain Connect) */}
                        {applyMethod === 'domain_connect' && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-bold text-slate-900">
                                        Native DNS Host Login (Domain Connect OAuth)
                                    </span>
                                    <button
                                        type="button"
                                        onClick={checkDomainConnect}
                                        disabled={loadingDc}
                                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline cursor-pointer"
                                    >
                                        {loadingDc ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                                        Re-check Host
                                    </button>
                                </div>
                                {loadingDc ? (
                                    <p className="text-[11px] text-slate-500">Checking if your DNS host publishes Domain Connect...</p>
                                ) : dcStatus?.readyToLaunch && dcStatus.applyUrl ? (
                                    <div className="space-y-2">
                                        <p className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                                            Detected <strong>{dcStatus.providerDisplayName}</strong>! Click below to sign in at {dcStatus.providerDisplayName} and approve adding all DNS records in one click.
                                        </p>
                                        <a
                                            href={dcStatus.applyUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg"
                                        >
                                            Log In to {dcStatus.providerDisplayName} &amp; Apply Automatically <ExternalLink className="w-3.5 h-3.5" />
                                        </a>
                                    </div>
                                ) : (
                                    <div className="text-[11px] text-slate-700 bg-amber-50 border border-amber-200 rounded-lg p-2.5 space-y-1">
                                        <p className="font-semibold text-amber-900">
                                            {dcStatus?.supported
                                                ? `${dcStatus.providerDisplayName || 'Your DNS host'} detected via Domain Connect`
                                                : 'Native host login not active for this domain yet'}
                                        </p>
                                        <p>
                                            {dcStatus?.message ||
                                                'Use Auto-Apply (Token) or 1-Click Import File above for immediate automated setup.'}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Registrar-specific click-by-click walkthrough (Manual Copy-Paste) */}
                    <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-indigo-950">
                                Manual Reference: Individual Copy-Paste Records
                            </span>
                            <div className="flex items-center gap-2">
                                <label htmlFor="cd-registrar-select" className="text-[11px] font-medium text-indigo-900">
                                    Where is your domain hosted?
                                </label>
                                <select
                                    id="cd-registrar-select"
                                    value={selectedRegistrar}
                                    onChange={(e) => setSelectedRegistrar(e.target.value as any)}
                                    className="px-2.5 py-1 text-xs bg-white border border-indigo-300 rounded-lg text-indigo-950 font-semibold"
                                >
                                    {REGISTRAR_TIPS.map((tip) => (
                                        <option key={tip.id} value={tip.id}>
                                            {tip.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="text-xs text-indigo-950 space-y-1">
                            <p><strong>Where to click:</strong> {activeRegistrarTip.whereToClick}</p>
                            <p><strong>What to paste in Host/Name:</strong> {activeRegistrarTip.hostHint}</p>
                            <p className="text-indigo-800"><strong>Watch out:</strong> {activeRegistrarTip.note}</p>
                        </div>
                    </div>

                    {/* Grouped DNS Checklist */}
                    {groupedRecords.map((group) => (
                        <div key={group.category} className="border border-slate-200 rounded-xl overflow-hidden">
                            <div className="bg-slate-100 px-3.5 py-2.5 border-b border-slate-200">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-slate-900">
                                        {group.meta.title} ({group.rows.length})
                                    </span>
                                    <span className="text-[11px] text-slate-500">Click either box to copy</span>
                                </div>
                                <p className="text-[11px] text-slate-600 mt-0.5">{group.meta.hint}</p>
                            </div>
                            <div className="divide-y divide-slate-200 bg-white">
                                {group.rows.map((rec, idx) => {
                                    const hostKey = `${group.category}-host-${idx}`;
                                    const valKey = `${group.category}-val-${idx}`;
                                    return (
                                        <div key={`${rec.type}-${rec.host}-${idx}`} className="p-3 space-y-1.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-indigo-100 text-indigo-800 font-mono">
                                                    Type: {rec.type}
                                                </span>
                                                {rec.priority !== undefined && (
                                                    <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-100 text-slate-700 font-mono">
                                                        Priority: {rec.priority}
                                                    </span>
                                                )}
                                                <span className="text-xs text-slate-600">{rec.purpose}</span>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopy(hostKey, rec.shortHost || rec.host, 'DNS Short Host')}
                                                    className="text-left px-3 py-2 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200 transition-colors cursor-pointer"
                                                    title={`Copy Host/Name (${rec.shortHost || rec.host})`}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                                                            Host / Name (Paste This)
                                                        </span>
                                                        {copiedKey === hostKey ? (
                                                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                                                        ) : (
                                                            <Copy className="w-3.5 h-3.5 text-slate-400" />
                                                        )}
                                                    </div>
                                                    <p className="text-xs font-mono font-bold text-slate-900 truncate">
                                                        {rec.shortHost || rec.host}
                                                    </p>
                                                    {rec.shortHost && rec.shortHost !== rec.host && (
                                                        <p className="text-[10px] font-mono text-slate-400 truncate">
                                                            Full name: {rec.host}
                                                        </p>
                                                    )}
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => handleCopy(valKey, rec.value, 'DNS Value')}
                                                    className="text-left px-3 py-2 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200 transition-colors cursor-pointer"
                                                    title="Copy Target / Value"
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                                                            Points To / Value
                                                        </span>
                                                        {copiedKey === valKey ? (
                                                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                                                        ) : (
                                                            <Copy className="w-3.5 h-3.5 text-slate-400" />
                                                        )}
                                                    </div>
                                                    <p className="text-xs font-mono font-bold text-slate-900 break-all">
                                                        {rec.value}
                                                    </p>
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ))}

                    {/* Clear Gmail / M365 Existing Inbox Guide */}
                    {emailMode === 'keep_existing_email' && (
                        <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5 space-y-2">
                            <p className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                                <Mail className="w-4 h-4 text-emerald-700" />
                                How Your Existing Email Works With DispatchBox
                            </p>
                            <ul className="text-xs text-emerald-900 space-y-1 list-disc pl-5">
                                <li>
                                    <strong>Sending:</strong> Quotes, invoices, and appointment emails will display <strong>From:</strong>{' '}
                                    <code className="font-mono bg-white px-1 rounded border border-emerald-200">{statusData.senderEmail || `service@${apexPreview || 'yourdomain.com'}`}</code> as soon as the 3 Branded Email CNAME rows verify.
                                </li>
                                <li>
                                    <strong>Customer Replies:</strong> Every quote/invoice automatically sets <strong>Reply-To</strong> to{' '}
                                    <code className="font-mono bg-white px-1 rounded border border-emerald-200">{replyRoutingEmail}</code> so replies stay organized right inside DispatchBox.
                                </li>
                                <li>
                                    <strong>Optional Auto-Forward New Inquiries:</strong> If customers also send new emails straight to{' '}
                                    <code className="font-mono">{statusData.senderEmail || `info@${apexPreview || 'yourdomain.com'}`}</code> and you want them to automatically create DispatchBox service tickets, add a forwarding filter inside Gmail or Microsoft 365 to forward a copy to:
                                    {emailPrefix && (
                                        <button
                                            type="button"
                                            onClick={() => handleCopy('forward-copy', serviceDispatchEmail, 'DispatchBox Forwarding Address')}
                                            className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-emerald-300 text-emerald-900 font-mono text-[11px] font-semibold hover:bg-emerald-100 cursor-pointer"
                                        >
                                            {serviceDispatchEmail}
                                            {copiedKey === 'forward-copy' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                        </button>
                                    )}
                                </li>
                            </ul>
                        </div>
                    )}

                    {/* Step 4 Finish: Linking From Their Website + Troubleshooting */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                            <p className="text-xs font-bold text-slate-900">
                                Add This Link to Your Main Website Menu
                            </p>
                            <p className="text-[11px] text-slate-600">
                                On your main website (<span className="font-mono">{apexPreview || 'yourcompany.com'}</span>), add a button labeled <strong>Client Portal</strong> or <strong>Book Service</strong> pointing to:
                            </p>
                            <button
                                type="button"
                                onClick={() => handleCopy('portal-url-copy', `https://${configuredDomain}`, 'Customer Portal URL')}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-mono font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                            >
                                <span className="truncate">https://{configuredDomain}</span>
                                {copiedKey === 'portal-url-copy' ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                ) : (
                                    <Copy className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                )}
                            </button>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                            <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
                                Still Showing &ldquo;Waiting&rdquo;? Check 3 Things:
                            </p>
                            <ul className="text-[11px] text-slate-600 space-y-1 list-disc pl-4">
                                <li>Wait <strong>5–30 minutes</strong> after saving records in DNS.</li>
                                <li>In <strong>Cloudflare</strong>, turn Proxy off (gray cloud, DNS only).</li>
                                <li>In <strong>GoDaddy / Namecheap</strong>, make sure Name is <span className="font-mono">portal</span> (not doubled).</li>
                            </ul>
                        </div>
                    </div>

                    {/* Note: Rollback & Disconnect controls live at top of Step 3/4 panel */}
                </div>
            )}
        </div>
    );

    if (variant === 'card') {
        return <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">{innerContent}</div>;
    }

    return (
        <SettingsSectionAccordion
            title="Custom Website Domain & Branded Email"
            subtitle="Step-by-step setup to use your own web link (portal.yourcompany.com) & email address"
            summary={summaryText}
            icon={<Globe className="w-5 h-5" />}
            iconBgClassName="bg-emerald-50 text-emerald-600"
            defaultOpen={defaultOpen}
        >
            {innerContent}
        </SettingsSectionAccordion>
    );
};
