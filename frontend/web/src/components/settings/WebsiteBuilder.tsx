import React, { useState, useRef, useCallback } from 'react';
import { Palette, Upload, Type, MessageSquare, LayoutTemplate, Link as LinkIcon, Facebook, Instagram, Globe, Image as ImageIcon, Loader2, X, Trash2, Copy, Check, ExternalLink, Mail, Share2 } from 'lucide-react';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { doc, updateDoc } from 'firebase/firestore';
import { storage, db } from '../../firebase';
import { CustomerPortalLogin } from '../../pages/portal/CustomerPortalLogin';
import { useAuth } from '../../auth/AuthProvider';
import { SectionEditor } from './SectionEditor';
import { SettingsSectionAccordion, SettingsSelectRow } from './SettingsDropdownUI';
import { CustomDomainConnectPanel } from './CustomDomainConnectPanel';
import { buildFallbackDispatchBoxPortalUrl, buildPortalUrlFromOrg, extractCustomDomainString } from '../../lib/customDomainHelper';
import { v4 as uuidv4 } from 'uuid';
import toast from 'react-hot-toast';

interface WebsiteBuilderProps {
    settings: any;
    onChange: (field: string, value: any) => void;
}



const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

/** Tiny component for a copiable link row */
const CopyableField: React.FC<{ label: string; value: string; icon: React.ReactNode; isLink?: boolean }> = ({ label, value, icon, isLink }) => {
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(value);
        setCopied(true);
        toast.success(`${label} copied!`);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-lg px-4 py-3 group hover:border-indigo-300 hover:bg-indigo-50/30 transition-all">
            <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center">
                {icon}
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</p>
                {isLink ? (
                    <a href={value} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-indigo-700 hover:underline truncate block">
                        {value}
                    </a>
                ) : (
                    <p className="text-sm font-semibold text-gray-900 truncate">{value}</p>
                )}
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
                {isLink && (
                    <a
                        href={value}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-100 transition"
                        title="Open in new tab"
                    >
                        <ExternalLink className="w-4 h-4" />
                    </a>
                )}
                <button
                    onClick={handleCopy}
                    className={`p-2 rounded-lg transition ${copied ? 'text-green-600 bg-green-100' : 'text-gray-400 hover:text-indigo-600 hover:bg-indigo-100'}`}
                    title="Copy to clipboard"
                >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
            </div>
        </div>
    );
};

interface ImageUploadZoneProps {
    id: string;
    label: string;
    hint: string;
    currentUrl: string;
    accept?: string;
    aspectLabel?: string;
    onUpload: (url: string) => void;
    onRemove: () => void;
    orgId: string;
    storagePath: string;
}

const ImageUploadZone: React.FC<ImageUploadZoneProps> = ({
    id,
    label,
    hint,
    currentUrl,
    accept = 'image/png,image/jpeg,image/svg+xml,image/webp',
    aspectLabel,
    onUpload,
    onRemove,
    orgId,
    storagePath
}) => {
    const [uploading, setUploading] = useState(false);
    const [dragActive, setDragActive] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFile = useCallback(async (file: File) => {
        if (!file.type.startsWith('image/')) {
            toast.error('Please select an image file');
            return;
        }
        if (file.size > MAX_FILE_SIZE) {
            toast.error('File too large — max 5MB');
            return;
        }

        setUploading(true);
        try {
            const ext = file.name.split('.').pop() || 'png';
            const fileName = `${storagePath}-${uuidv4()}.${ext}`;
            const storageRef = ref(storage, `organizations/${orgId}/${fileName}`);
            await uploadBytes(storageRef, file);
            const downloadUrl = await getDownloadURL(storageRef);
            onUpload(downloadUrl);
            toast.success(`${label} uploaded!`);
        } catch (err: any) {
            console.error(`Error uploading ${label}:`, err);
            toast.error(`Failed to upload ${label}`);
        } finally {
            setUploading(false);
        }
    }, [orgId, storagePath, label, onUpload]);

    const handleDrop = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file) handleFile(file);
    }, [handleFile]);

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(true);
    }, []);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setDragActive(false);
    }, []);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) handleFile(file);
        // Reset so re-selecting the same file triggers onChange
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    return (
        <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>

            {currentUrl ? (
                /* Preview with remove / replace */
                <div className="relative group rounded-xl overflow-hidden border border-gray-200 bg-gray-50">
                    <img
                        src={currentUrl}
                        alt={label}
                        className="w-full h-36 object-contain bg-[repeating-conic-gradient(#f3f4f6_0%_25%,transparent_0%_50%)] bg-[length:16px_16px]"
                    />
                    {/* Hover overlay */}
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploading}
                            className="px-3 py-1.5 bg-white text-gray-800 rounded-lg text-sm font-medium flex items-center gap-1.5 hover:bg-gray-100 transition shadow"
                        >
                            <Upload className="w-3.5 h-3.5" />
                            Replace
                        </button>
                        <button
                            type="button"
                            onClick={onRemove}
                            className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm font-medium flex items-center gap-1.5 hover:bg-red-700 transition shadow"
                        >
                            <Trash2 className="w-3.5 h-3.5" />
                            Remove
                        </button>
                    </div>
                    {uploading && (
                        <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
                            <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                        </div>
                    )}
                </div>
            ) : (
                /* Drop zone */
                <div
                    id={id}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onClick={() => fileInputRef.current?.click()}
                    className={`
                        relative flex flex-col items-center justify-center w-full h-36 border-2 border-dashed rounded-xl cursor-pointer transition-all duration-200
                        ${dragActive
                            ? 'border-indigo-500 bg-indigo-50 scale-[1.01]'
                            : 'border-gray-300 bg-gray-50 hover:bg-gray-100 hover:border-gray-400'
                        }
                        ${uploading ? 'opacity-60 pointer-events-none' : ''}
                    `}
                >
                    {uploading ? (
                        <>
                            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mb-2" />
                            <p className="text-sm font-medium text-gray-600">Uploading...</p>
                        </>
                    ) : (
                        <>
                            <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center mb-2">
                                <ImageIcon className="w-5 h-5 text-indigo-600" />
                            </div>
                            <p className="text-sm text-gray-600 font-medium">
                                <span className="text-indigo-600">Click to upload</span> or drag & drop
                            </p>
                            <p className="text-xs text-gray-400 mt-1">PNG, JPG, SVG, or WebP — max 5MB</p>
                            {aspectLabel && (
                                <p className="text-xs text-gray-400">{aspectLabel}</p>
                            )}
                        </>
                    )}
                </div>
            )}

            <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept={accept}
                onChange={handleInputChange}
                disabled={uploading}
            />
            <p className="text-xs text-gray-500 mt-1.5">{hint}</p>
        </div>
    );
};

export const WebsiteBuilder: React.FC<WebsiteBuilderProps> = ({ settings, onChange }) => {
    const { organization } = useAuth();
    const orgId = organization?.id || '';

    // Create a mock organization for the live preview
    const previewOrg = {
        id: 'preview',
        name: settings.name || 'Your Company',
        slug: 'preview',
        branding: {
            primaryColor: settings.primaryColor || '#3B82F6',
            secondaryColor: settings.secondaryColor || '#1e3a8a',
            accentColor: settings.accentColor || '#f59e0b',
            logoUrl: settings.logoUrl,
            companyName: settings.name,
            heroImageUrl: settings.heroImageUrl,
            fontFamily: settings.fontFamily || 'Inter',
            welcomeMessage: settings.welcomeMessage,
            buttonStyle: settings.buttonStyle || 'rounded',
            buttonText: settings.buttonText || 'Send Magic Link',
            headerSubtitle: settings.headerSubtitle || 'Service History & Account',
            tagline: settings.tagline || '',
            socialLinks: {
                facebook: settings.socialFacebook,
                instagram: settings.socialInstagram,
                yelp: settings.socialYelp,
                website: settings.socialWebsite
            }
        }
    };

    const handleLogoUploaded = (url: string) => {
        onChange('logoUrl', url);
    };

    const handleHeroUploaded = (url: string) => {
        onChange('heroImageUrl', url);
    };

    return (
        <div className="flex flex-col lg:flex-row gap-8">
            {/* Left Column: Collapsible Dropdown Controls */}
            <div className="flex-1 space-y-4 max-w-xl">
                <div>
                    <h2 className="text-xl font-bold text-gray-900 mb-1 flex items-center gap-2">
                        <LayoutTemplate className="w-5 h-5 text-indigo-600" />
                        Website Builder
                    </h2>
                    <p className="text-sm text-gray-500">Customize how your customer portal appears to customers.</p>
                </div>

                {/* 0. Shareable Links */}
                {(() => {
                    const liveSlug = (settings.name || '')
                        .toLowerCase().trim()
                        .replace(/[^a-z0-9\s-]/g, '')
                        .replace(/\s+/g, '-')
                        .replace(/-+/g, '-')
                        .replace(/^-|-$/g, '');

                    const liveEmailPrefix = settings.emailPrefix || liveSlug;
                    const configuredDomain = extractCustomDomainString(organization?.customDomain);
                    const domainConfig = organization?.customDomainConfig;
                    const isDomainActive = Boolean(
                        configuredDomain && domainConfig?.websiteVerified === true && domainConfig?.paused !== true
                    );
                    const portalUrl = buildPortalUrlFromOrg(
                        {
                            customDomain: organization?.customDomain,
                            customDomainConfig: domainConfig,
                            slug: organization?.slug || liveSlug,
                            name: settings.name || organization?.name,
                        },
                        window.location.origin
                    );
                    const fallbackPortalUrl = buildFallbackDispatchBoxPortalUrl(
                        { slug: organization?.slug || liveSlug, name: settings.name || organization?.name },
                        window.location.origin
                    );
                    const serviceEmail = liveEmailPrefix ? `${liveEmailPrefix}@dispatch-box.com` : '';

                    return (
                        <SettingsSectionAccordion
                            title="1. Share Portal & Service Links"
                            subtitle="Copy customer login URL and service email for your site or business cards"
                            summary={
                                isDomainActive && configuredDomain
                                    ? configuredDomain
                                    : liveSlug
                                    ? `/portal/login?org=${liveSlug}`
                                    : 'Portal Link'
                            }
                            icon={<Share2 className="w-5 h-5" />}
                            iconBgClassName="bg-indigo-100 text-indigo-600"
                            defaultOpen={true}
                        >
                            <CopyableField
                                label="Customer Portal URL"
                                value={portalUrl}
                                icon={<Globe className="w-4 h-4" />}
                                isLink
                            />
                            {configuredDomain && domainConfig?.paused === true && (
                                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                                    Custom domain (<strong>{configuredDomain}</strong>) is <strong>paused</strong>. All customer links and emails have reverted safely to DispatchBox defaults until you resume below.
                                </div>
                            )}
                            {configuredDomain && domainConfig?.paused !== true && domainConfig?.websiteVerified !== true && (
                                <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                                    <strong>{configuredDomain}</strong> is still waiting for DNS/SSL verification, so DispatchBox keeps your live Customer Portal URL on its default working address until verification finishes.
                                </div>
                            )}
                            {isDomainActive && (
                                <p className="text-[11px] text-slate-500">
                                    Always-working backup URL:{' '}
                                    <span className="font-mono text-slate-700">{fallbackPortalUrl}</span> (pause or revert anytime in the Custom Domain panel below).
                                </p>
                            )}
                            {serviceEmail && (
                                <CopyableField
                                    label="Service Email"
                                    value={serviceEmail}
                                    icon={<Mail className="w-4 h-4" />}
                                />
                            )}
                            <p className="text-xs text-gray-500 leading-relaxed">
                                Share this URL on your website, social media, and email signatures so customers can sign in, view jobs, and pay invoices.
                            </p>
                        </SettingsSectionAccordion>
                    );
                })()}

                <CustomDomainConnectPanel
                    orgId={orgId}
                    orgName={settings.name || organization?.name}
                    emailPrefix={settings.emailPrefix || organization?.inboundEmail?.prefix}
                    defaultOpen={Boolean(extractCustomDomainString(organization?.customDomain))}
                />

                {/* 1. Imagery */}
                <SettingsSectionAccordion
                    title="2. Logos & Hero Background Image"
                    subtitle="Upload company logo and portal login hero artwork"
                    summary={settings.logoUrl ? 'Logo uploaded' : 'No logo yet'}
                    icon={<Upload className="w-5 h-5" />}
                    iconBgClassName="bg-slate-100 text-slate-600"
                    defaultOpen={false}
                >
                    <ImageUploadZone
                        id="logo-upload-zone"
                        label="Company Logo"
                        hint="Appears in the portal header and customer emails/quotes."
                        currentUrl={settings.logoUrl || ''}
                        orgId={orgId}
                        storagePath="logo"
                        aspectLabel="Recommended: square or wide transparent PNG"
                        onUpload={handleLogoUploaded}
                        onRemove={() => onChange('logoUrl', '')}
                    />

                    <ImageUploadZone
                        id="hero-upload-zone"
                        label="Hero Background Image"
                        hint="High-quality background image for the login split screen."
                        currentUrl={settings.heroImageUrl || ''}
                        orgId={orgId}
                        storagePath="hero"
                        aspectLabel="Recommended: landscape 1920×1080+"
                        onUpload={handleHeroUploaded}
                        onRemove={() => onChange('heroImageUrl', '')}
                    />
                </SettingsSectionAccordion>

                {/* 2. Colors & Typography */}
                <SettingsSectionAccordion
                    title="3. Theme Preset, Colors & Typography"
                    subtitle="Choose a quick color theme preset or fine-tune brand hex codes and font"
                    summary={settings.fontFamily || 'Inter'}
                    icon={<Palette className="w-5 h-5" />}
                    iconBgClassName="bg-purple-50 text-purple-600"
                    defaultOpen={false}
                >
                    {(() => {
                        const themes = [
                            { name: 'Ocean', primary: '#0ea5e9', secondary: '#0c4a6e', accent: '#38bdf8' },
                            { name: 'Sunset', primary: '#f97316', secondary: '#7c2d12', accent: '#fbbf24' },
                            { name: 'Forest', primary: '#16a34a', secondary: '#14532d', accent: '#4ade80' },
                            { name: 'Royal', primary: '#7c3aed', secondary: '#4c1d95', accent: '#a78bfa' },
                            { name: 'Ember', primary: '#dc2626', secondary: '#450a0a', accent: '#f87171' },
                            { name: 'Slate', primary: '#475569', secondary: '#0f172a', accent: '#94a3b8' },
                            { name: 'Rose', primary: '#e11d48', secondary: '#4c0519', accent: '#fb7185' },
                            { name: 'Teal', primary: '#0d9488', secondary: '#134e4a', accent: '#2dd4bf' },
                            { name: 'Indigo', primary: '#6366f1', secondary: '#312e81', accent: '#818cf8' },
                            { name: 'Amber', primary: '#d97706', secondary: '#451a03', accent: '#fbbf24' },
                        ];
                        const matchedTheme = themes.find(t =>
                            t.primary?.toLowerCase() === (settings.primaryColor || '').toLowerCase() &&
                            t.secondary?.toLowerCase() === (settings.secondaryColor || '').toLowerCase()
                        );
                        return (
                            <SettingsSelectRow
                                id="brand-theme-preset"
                                label="Quick Color Theme Preset"
                                value={matchedTheme?.name || 'custom'}
                                onChange={(val) => {
                                    const t = themes.find(x => x.name === val);
                                    if (t) {
                                        onChange('primaryColor', t.primary);
                                        onChange('secondaryColor', t.secondary);
                                        onChange('accentColor', t.accent);
                                    }
                                }}
                                options={[
                                    ...themes.map(t => ({ value: t.name, label: `${t.name} Theme` })),
                                    ...(!matchedTheme ? [{ value: 'custom', label: 'Custom Colors' }] : []),
                                ]}
                            />
                        );
                    })()}

                    <div className="grid grid-cols-3 gap-4">
                        {[
                            { label: 'Primary', field: 'primaryColor', value: settings.primaryColor, hint: 'Header & buttons' },
                            { label: 'Secondary', field: 'secondaryColor', value: settings.secondaryColor || '#ffffff', hint: 'Backgrounds' },
                            { label: 'Accent', field: 'accentColor', value: settings.accentColor || '#f59e0b', hint: 'Highlights' },
                        ].map(color => (
                            <div key={color.field}>
                                <label className="block text-xs font-semibold text-gray-700 mb-1.5">{color.label}</label>
                                <input
                                    type="color"
                                    value={color.value}
                                    onChange={(e) => onChange(color.field, e.target.value)}
                                    className="w-full h-12 border-2 border-gray-200 rounded-xl cursor-pointer bg-transparent"
                                    style={{ padding: 0 }}
                                />
                                <input
                                    type="text"
                                    value={color.value}
                                    onChange={(e) => onChange(color.field, e.target.value)}
                                    className="mt-1.5 w-full px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg font-mono text-xs text-center"
                                />
                                <p className="text-[10px] text-gray-400 mt-0.5 text-center">{color.hint}</p>
                            </div>
                        ))}
                    </div>

                    <SettingsSelectRow
                        id="brand-font-family"
                        label="Portal Font Family"
                        value={settings.fontFamily || 'Inter'}
                        onChange={(val) => onChange('fontFamily', val)}
                        options={[
                            { value: 'Inter', label: 'Inter — Modern & Clean' },
                            { value: 'Roboto', label: 'Roboto — Familiar & Friendly' },
                            { value: 'Playfair Display', label: 'Playfair Display — Elegant Serif' },
                            { value: 'Outfit', label: 'Outfit — Geometric & Bold' },
                            { value: 'Poppins', label: 'Poppins — Rounded & Warm' },
                            { value: 'Montserrat', label: 'Montserrat — Strong & Professional' },
                            { value: 'Lato', label: 'Lato — Neutral & Universal' },
                            { value: 'Open Sans', label: 'Open Sans — Readable & Accessible' },
                            { value: 'Raleway', label: 'Raleway — Thin & Stylish' },
                            { value: 'DM Sans', label: 'DM Sans — Compact & Modern' },
                        ]}
                    />
                </SettingsSectionAccordion>

                {/* 2b. Button & Layout */}
                <SettingsSectionAccordion
                    title="4. Button Shape & Header Copy"
                    subtitle="Set login button styling, CTA label, subtitle, and tagline"
                    summary={`${settings.buttonStyle || 'rounded'} buttons`}
                    icon={<LayoutTemplate className="w-5 h-5" />}
                    iconBgClassName="bg-blue-50 text-blue-600"
                    defaultOpen={false}
                >
                    <SettingsSelectRow
                        id="brand-button-style"
                        label="Button Shape Style"
                        value={settings.buttonStyle || 'rounded'}
                        onChange={(val) => onChange('buttonStyle', val)}
                        options={[
                            { value: 'rounded', label: 'Rounded Corners (8px radius)' },
                            { value: 'pill', label: 'Pill Shaped (Full capsule edges)' },
                            { value: 'square', label: 'Square Edges (0px radius)' },
                        ]}
                    />

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Sign-In Button Label</label>
                        <input
                            type="text"
                            value={settings.buttonText || ''}
                            onChange={(e) => onChange('buttonText', e.target.value)}
                            placeholder="Email Me a Sign-In Link"
                            className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Header Subtitle</label>
                        <input
                            type="text"
                            value={settings.headerSubtitle || ''}
                            onChange={(e) => onChange('headerSubtitle', e.target.value)}
                            placeholder="Service History & Account"
                            className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Business Tagline</label>
                        <input
                            type="text"
                            value={settings.tagline || ''}
                            onChange={(e) => onChange('tagline', e.target.value)}
                            placeholder="Your trusted home service experts since 2010"
                            className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm"
                        />
                    </div>
                </SettingsSectionAccordion>

                {/* 3. Messaging & Social */}
                <SettingsSectionAccordion
                    title="5. Welcome Message & Social Links"
                    subtitle="Set login greeting and external website/social URLs"
                    defaultOpen={false}
                    icon={<MessageSquare className="w-5 h-5" />}
                    iconBgClassName="bg-emerald-50 text-emerald-600"
                >
                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Welcome Message</label>
                        <textarea
                            value={settings.welcomeMessage || ''}
                            onChange={(e) => onChange('welcomeMessage', e.target.value)}
                            rows={3}
                            placeholder="Welcome to our customer portal!"
                            className="w-full px-3.5 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm resize-none"
                        />
                    </div>

                    <div className="space-y-2.5">
                        <label className="block text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                            <LinkIcon className="w-3.5 h-3.5" /> Social &amp; Web Links
                        </label>
                        <div className="flex rounded-md shadow-xs">
                            <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm">
                                <Globe className="w-4 h-4" />
                            </span>
                            <input
                                type="text"
                                value={settings.socialWebsite || ''}
                                onChange={(e) => onChange('socialWebsite', e.target.value)}
                                placeholder="https://yourwebsite.com"
                                className="flex-1 min-w-0 block w-full px-3 py-2 rounded-none rounded-r-md border border-gray-300 text-sm"
                            />
                        </div>
                        <div className="flex rounded-md shadow-xs">
                            <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm">
                                <Facebook className="w-4 h-4" />
                            </span>
                            <input
                                type="text"
                                value={settings.socialFacebook || ''}
                                onChange={(e) => onChange('socialFacebook', e.target.value)}
                                placeholder="https://facebook.com/yourpage"
                                className="flex-1 min-w-0 block w-full px-3 py-2 rounded-none rounded-r-md border border-gray-300 text-sm"
                            />
                        </div>
                        <div className="flex rounded-md shadow-xs">
                            <span className="inline-flex items-center px-3 rounded-l-md border border-r-0 border-gray-300 bg-gray-50 text-gray-500 text-sm">
                                <Instagram className="w-4 h-4" />
                            </span>
                            <input
                                type="text"
                                value={settings.socialInstagram || ''}
                                onChange={(e) => onChange('socialInstagram', e.target.value)}
                                placeholder="https://instagram.com/yourpage"
                                className="flex-1 min-w-0 block w-full px-3 py-2 rounded-none rounded-r-md border border-gray-300 text-sm"
                            />
                        </div>
                    </div>
                </SettingsSectionAccordion>

                {/* 4. Website Sections */}
                <SettingsSectionAccordion
                    title="6. Custom Public Portal Page Sections"
                    subtitle="Reorder and customize public portal sections (About, Services, FAQs, Testimonials)"
                    summary={`${(settings.sections || []).filter((s: any) => s.enabled !== false).length} sections`}
                    icon={<LayoutTemplate className="w-5 h-5" />}
                    iconBgClassName="bg-amber-50 text-amber-600"
                    defaultOpen={false}
                >
                    <SectionEditor
                        sections={settings.sections || []}
                        onChange={(newSections) => onChange('sections', newSections)}
                        orgId={orgId}
                        primaryColor={settings.primaryColor || '#6366f1'}
                        orgSlug={(settings.name || '').toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')}
                        websiteTheme={settings.websiteTheme || null}
                        onThemeChange={(theme) => onChange('websiteTheme', theme)}
                    />
                </SettingsSectionAccordion>
            </div>

            {/* Right Column: Live Preview */}
            <div className="flex-1 lg:max-w-[500px]">
                <div className="sticky top-6">
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold text-gray-900 border-b-2 border-indigo-500 pb-1 inline-block">Live Preview</h3>
                        <span className="text-xs bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full font-medium flex items-center gap-1.5 animate-pulse">
                            <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
                            Real-time
                        </span>
                    </div>
                    
                    {/* The Device Frame */}
                    <div className="bg-gray-900 rounded-3xl p-3 shadow-2xl border-4 border-gray-800">
                        <div className="bg-white rounded-2xl overflow-hidden h-[700px] relative">
                            {/* We instantiate the actual Login component and pass it the mocked org to force branding render without backend call */}
                            <CustomerPortalLogin previewOverride={previewOrg} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
