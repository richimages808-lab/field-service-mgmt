import React, { useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { db } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { useNavigate, useParams } from 'react-router-dom';
import {
    CheckCircle2, AlertCircle, ArrowRight, DollarSign, Clock, MapPin,
    Percent, ShieldAlert, Sparkles, Building2, Smartphone, CreditCard,
    X, Save, Check, LayoutGrid, ChevronDown,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { SettingsSelectRow } from './settings/SettingsDropdownUI';

export interface SetupRequirement {
    id: string;
    title: string;
    category: 'financial' | 'operations' | 'profile' | 'integrations';
    icon: React.ReactNode;
    isConfigured: (org: any, user: any) => boolean;
    currentValueDescription: (org: any, user: any) => string;
    whenIncluded: string;
    whenNotIncluded: string;
    settingsTab: string;
    highlightParam: string;
    quickInputType?: 'number' | 'text';
    quickInputUnit?: string;
    quickInputKey?: string;
    quickInputSubkey?: string;
}

export const SETUP_REQUIREMENTS: SetupRequirement[] = [
    {
        id: 'companyInfo',
        title: 'Company Profile, Service Locations & Capabilities',
        category: 'profile',
        icon: <Building2 className="w-5 h-5 text-cyan-500" />,
        isConfigured: (org) => {
            const hasName = Boolean(org?.name && org.name !== 'New Organization');
            const hasTrade = Boolean(org?.settings?.industry || org?.settings?.businessType || org?.businessProfile);
            const hasAreasOrServices = Boolean((org?.settings?.serviceAreas?.length || 0) > 0 || (org?.settings?.servicesOffered?.length || 0) > 0);
            return hasName && (hasTrade || hasAreasOrServices);
        },
        currentValueDescription: (org) => {
            const name = org?.settings?.dbaName || org?.settings?.businessName || org?.name || 'Company Name Not Set';
            const trade = org?.settings?.businessType || org?.settings?.industry || org?.businessProfile;
            const areasCount = org?.settings?.serviceAreas?.length || 0;
            const servicesCount = org?.settings?.servicesOffered?.filter((s: any) => s.active !== false)?.length || 0;
            if (trade && (areasCount > 0 || servicesCount > 0)) {
                return `${name} • ${trade} (${areasCount} areas, ${servicesCount} scopes)`;
            }
            if (trade) return `${name} • ${trade}`;
            return name;
        },
        whenIncluded: 'Your customer portal, quote generator, invoices, and online booking display verified business branding, coverage zones, and AI standard services.',
        whenNotIncluded: 'Customer communications lack business identity, coverage radius, and pre-configured service offerings.',
        settingsTab: 'profile',
        highlightParam: 'companyInfo',
    },
    {
        id: 'shopAddress',
        title: 'Shop / Dispatch Starting Address',
        category: 'operations',
        icon: <MapPin className="w-5 h-5 text-red-500" />,
        isConfigured: (org, user) => {
            const loc = org?.settings?.primaryServiceLocation;
            const orgLoc = loc?.street || loc?.city || org?.settings?.serviceLocations?.[0]?.address || org?.settings?.address;
            const userLoc = user?.startLocation?.address;
            return Boolean(orgLoc || userLoc);
        },
        currentValueDescription: (org, user) => {
            const loc = org?.settings?.primaryServiceLocation;
            const formatted = [loc?.street, loc?.city, loc?.state].filter(Boolean).join(', ');
            const orgLoc = formatted || org?.settings?.serviceLocations?.[0]?.address || org?.settings?.address;
            const userLoc = user?.startLocation?.address;
            return orgLoc || userLoc || 'Not configured';
        },
        whenIncluded: 'AI schedule optimizer sequences appointments with real Google Maps drive times starting from your shop, warehouse, or home base.',
        whenNotIncluded: 'AI route calculation defaults to generic coordinates, producing inaccurate drive durations and route previews.',
        settingsTab: 'profile',
        highlightParam: 'address',
    },
    {
        id: 'operatingHours',
        title: 'Company Working Hours & Time Zone',
        category: 'operations',
        icon: <Clock className="w-5 h-5 text-purple-500" />,
        isConfigured: (org) => org?.settings?.operatingHoursStart != null && org?.settings?.timezone != null,
        currentValueDescription: (org) => {
            const start = org?.settings?.operatingHoursStart ?? 8;
            const end = org?.settings?.operatingHoursEnd ?? 17;
            const tz = org?.settings?.timezone || 'Default';
            const fmt = (h: number) => (h === 0 ? '12 AM' : h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`);
            return `${fmt(start)} – ${fmt(end)} (${tz.split('/')[1]?.replace('_', ' ') || tz})`;
        },
        whenIncluded: 'Calendars, Dispatcher Console, and booking portals constrain appointments to your actual working shift in your local timezone.',
        whenNotIncluded: 'Defaults to 8:00 AM – 5:00 PM Eastern, risking out-of-hours slots or timezone mismatches.',
        settingsTab: 'scheduling',
        highlightParam: 'operatingHours',
    },
    {
        id: 'notifications',
        title: 'Customer Appointment Confirmations & SMS',
        category: 'integrations',
        icon: <Smartphone className="w-5 h-5 text-emerald-500" />,
        isConfigured: (org) => org?.settings?.jobScheduledNotification?.enabled !== false && org?.settings?.jobNotifEnabled !== false,
        currentValueDescription: (org) => (
            org?.settings?.jobScheduledNotification?.enabled !== false
                ? 'Enabled (Automated)'
                : 'Disabled'
        ),
        whenIncluded: 'Sends automated dispatch confirmations, technician en-route updates, and appointment reminders to customers.',
        whenNotIncluded: 'Customers receive no automated updates and must be called or texted manually.',
        settingsTab: 'scheduling',
        highlightParam: 'jobNotifEnabled',
    },
    {
        id: 'navigationLayout',
        title: 'Workspace Layout & Navigation Style',
        category: 'operations',
        icon: <LayoutGrid className="w-5 h-5 text-indigo-500" />,
        isConfigured: (org) => Boolean(org?.settings?.layoutMode || org?.layoutSettings?.layoutMode),
        currentValueDescription: (org) => {
            const mode = org?.settings?.layoutMode || org?.layoutSettings?.layoutMode || 'modern-hub';
            const arch = org?.settings?.navArchitecture || org?.layoutSettings?.navArchitecture || 'default';
            const modeNames: Record<string, string> = {
                'modern-hub': 'Modern Hub (Sidebar)',
                'streamlined': 'Streamlined (Top Nav)',
                'compact-pro': 'Compact Pro (Rail)',
            };
            return `${modeNames[mode] || 'Modern Hub'} • ${arch === 'default' ? 'Standard Menu' : arch}`;
        },
        whenIncluded: 'Lets your team work in your preferred UI density and menu structure.',
        whenNotIncluded: 'Defaults to Modern Hub left sidebar with standard menu groups.',
        settingsTab: 'layout',
        highlightParam: 'layout',
    },
    {
        id: 'baseHourlyRate',
        title: 'Base Hourly Labor Rate',
        category: 'financial',
        icon: <DollarSign className="w-5 h-5 text-emerald-500" />,
        isConfigured: (org) => {
            const val = org?.rateCard?.baseHourlyRate ?? org?.settings?.baseHourlyRate;
            return val != null && val > 0;
        },
        currentValueDescription: (org) => {
            const val = org?.rateCard?.baseHourlyRate ?? org?.settings?.baseHourlyRate ?? 100;
            return `$${Number(val).toFixed(2)} / hr`;
        },
        whenIncluded: 'AI quote generation and job pricing compute labor costs according to your actual billing rate.',
        whenNotIncluded: 'Falls back to $100.00/hr, which may misprice specialized trades.',
        settingsTab: 'financial',
        highlightParam: 'baseHourlyRate',
        quickInputType: 'number',
        quickInputUnit: '$/hr',
        quickInputKey: 'rateCard',
        quickInputSubkey: 'baseHourlyRate',
    },
    {
        id: 'materialMarkup',
        title: 'Default Material & Parts Markup',
        category: 'financial',
        icon: <Percent className="w-5 h-5 text-blue-500" />,
        isConfigured: (org) => {
            const val = org?.rateCard?.materialMarkup ?? org?.settings?.materialMarkup;
            return val != null && val > 0;
        },
        currentValueDescription: (org) => {
            const val = org?.rateCard?.materialMarkup ?? org?.settings?.materialMarkup ?? 30;
            return `${val}% markup`;
        },
        whenIncluded: 'Wholesale material and supplier catalog costs are automatically marked up on quotes and invoices.',
        whenNotIncluded: 'Defaults to fallback markup, risking margin loss on parts.',
        settingsTab: 'financial',
        highlightParam: 'materialMarkup',
        quickInputType: 'number',
        quickInputUnit: '%',
        quickInputKey: 'rateCard',
        quickInputSubkey: 'materialMarkup',
    },
    {
        id: 'driveTimeCharge',
        title: 'Default Drive Time & Travel Fee',
        category: 'financial',
        icon: <DollarSign className="w-5 h-5 text-orange-500" />,
        isConfigured: (org) => {
            const cost = org?.rateCard?.driveTimeCharge ?? org?.settings?.driveTimeCharge ?? 0;
            const time = org?.rateCard?.defaultDriveTimeMinutes ?? org?.settings?.defaultDriveTimeMinutes ?? 0;
            return cost > 0 || time > 0;
        },
        currentValueDescription: (org) => {
            const cost = org?.rateCard?.driveTimeCharge ?? org?.settings?.driveTimeCharge ?? 0;
            const time = org?.rateCard?.defaultDriveTimeMinutes ?? org?.settings?.defaultDriveTimeMinutes ?? 0;
            const parts = [];
            if (cost > 0) parts.push(`$${Number(cost).toFixed(2)} travel fee`);
            if (time > 0) parts.push(`${time}m drive time`);
            return parts.length > 0 ? parts.join(' • ') : 'Not set (Optional)';
        },
        whenIncluded: 'Automatically prefills your transit buffer duration on the schedule and travel fee on quotes.',
        whenNotIncluded: 'Travel duration and fee default to none ($0.00).',
        settingsTab: 'financial',
        highlightParam: 'driveTimeCharge',
        quickInputType: 'number',
        quickInputUnit: '$',
        quickInputKey: 'rateCard',
        quickInputSubkey: 'driveTimeCharge',
    },
    {
        id: 'defaultTaxRate',
        title: 'Sales Tax Rate',
        category: 'financial',
        icon: <Percent className="w-5 h-5 text-amber-500" />,
        isConfigured: (org) => {
            const val = org?.settings?.defaultTaxRate;
            return val != null && val > 0;
        },
        currentValueDescription: (org) => `${org?.settings?.defaultTaxRate ?? 4.712}%`,
        whenIncluded: 'Applies accurate sales tax automatically on all customer quotes and invoices.',
        whenNotIncluded: 'Uses system fallback rate (4.712%) or zero.',
        settingsTab: 'financial',
        highlightParam: 'defaultTaxRate',
        quickInputType: 'number',
        quickInputUnit: '%',
        quickInputKey: 'settings',
        quickInputSubkey: 'defaultTaxRate',
    },
    {
        id: 'upfrontPayment',
        title: 'Upfront Deposit Policy',
        category: 'financial',
        icon: <ShieldAlert className="w-5 h-5 text-indigo-500" />,
        isConfigured: (org) => Boolean(org?.settings?.upfrontPaymentEnabled === true || org?.settings?.upfrontPaymentPolicy?.enabled === true),
        currentValueDescription: (org) => {
            const enabled = org?.settings?.upfrontPaymentEnabled === true || org?.settings?.upfrontPaymentPolicy?.enabled === true;
            if (!enabled) return 'Disabled (No deposit required)';
            const rule = org?.settings?.upfrontPaymentPolicy?.defaultRule || org?.settings?.upfrontPaymentRule || 'always';
            return `Active (${String(rule).replace(/_/g, ' ')})`;
        },
        whenIncluded: 'Quotes display an "Approve & Pay Deposit" checkout step before scheduling.',
        whenNotIncluded: 'Customers can approve quotes without immediate upfront deposit.',
        settingsTab: 'financial',
        highlightParam: 'upfrontPayment',
    },
    {
        id: 'stripePayment',
        title: 'Stripe Online Payment Processing',
        category: 'integrations',
        icon: <CreditCard className="w-5 h-5 text-violet-500" />,
        isConfigured: (org) => Boolean(org?.settings?.stripeEnabled || org?.settings?.stripeConnected || org?.settings?.stripePublishableKey),
        currentValueDescription: (org) => (
            org?.settings?.stripeEnabled || org?.settings?.stripeConnected
                ? 'Connected (Accepting Cards & ACH)'
                : 'Not Connected / Demo Mode'
        ),
        whenIncluded: 'Customers can pay invoices and deposits online by card or ACH with automatic ledger sync.',
        whenNotIncluded: 'Online checkout stays in test/offline mode.',
        settingsTab: 'integrations',
        highlightParam: 'stripe',
    },
];

interface OnboardingSetupGuideProps {
    onClose?: () => void;
    embedded?: boolean;
}

export const OnboardingSetupGuide: React.FC<OnboardingSetupGuideProps> = ({ onClose, embedded = false }) => {
    const { organization, user } = useAuth();
    const navigate = useNavigate();
    const { orgSlug } = useParams<{ orgSlug?: string }>();
    const [selectedCategory, setSelectedCategory] = useState<'all' | 'financial' | 'operations' | 'profile' | 'integrations'>('all');
    const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'done'>('all');
    const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
    const [inlineValues, setInlineValues] = useState<Record<string, any>>({});
    const [savingId, setSavingId] = useState<string | null>(null);

    const orgPath = (path: string) => {
        if (!orgSlug) return path;
        return `/${orgSlug}${path.startsWith('/') ? path : `/${path}`}`;
    };

    const totalCount = SETUP_REQUIREMENTS.length;
    const configuredCount = SETUP_REQUIREMENTS.filter(r => r.isConfigured(organization, user)).length;
    const percentComplete = Math.round((configuredCount / totalCount) * 100);

    const filteredRequirements = SETUP_REQUIREMENTS.filter(r => {
        const matchesCat = selectedCategory === 'all' || r.category === selectedCategory;
        if (!matchesCat) return false;
        const done = r.isConfigured(organization, user);
        if (statusFilter === 'pending') return !done;
        if (statusFilter === 'done') return done;
        return true;
    });

    const toggleExpand = (id: string, currentlyOpen: boolean) => {
        setExpandedIds(prev => ({ ...prev, [id]: !currentlyOpen }));
    };

    const handleQuickSave = async (req: SetupRequirement) => {
        if (!organization?.id) return;
        const val = inlineValues[req.id];
        if (val == null || val === '') return;

        setSavingId(req.id);
        try {
            const orgRef = doc(db, 'organizations', organization.id);
            const numVal = req.quickInputType === 'number' ? parseFloat(val) : val;
            if (req.quickInputKey && req.quickInputSubkey) {
                await updateDoc(orgRef, { [`${req.quickInputKey}.${req.quickInputSubkey}`]: numVal });
            }
            toast.success(`Saved ${req.title}!`);
            setInlineValues(prev => ({ ...prev, [req.id]: undefined }));
        } catch (err) {
            console.error('Failed to quick-save setting:', err);
            toast.error('Failed to save setting');
        } finally {
            setSavingId(null);
        }
    };

    const handleNavigateToSetting = (req: SetupRequirement) => {
        const url = orgPath(`/settings?tab=${req.settingsTab}&highlight=${req.highlightParam}`);
        if (onClose) onClose();
        navigate(url);
    };

    const content = (
        <div className="space-y-5">
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-violet-800 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
                <div className="relative z-10">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-xs font-semibold text-blue-100 mb-2">
                                <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                                Onboarding Setup Guide &amp; Feature Readiness
                            </div>
                            <h2 className="text-2xl font-bold tracking-tight">System Configuration &amp; Setup Checklist</h2>
                            <p className="text-blue-100 text-xs md:text-sm mt-1 max-w-2xl leading-relaxed">
                                Filter by category or status below, expand any checklist dropdown to review impact or set values inline, or jump straight to its Settings tab.
                            </p>
                        </div>
                        {onClose && !embedded && (
                            <button
                                onClick={onClose}
                                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition self-start"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        )}
                    </div>

                    <div className="mt-5 p-4 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="w-full md:w-2/3">
                            <div className="flex justify-between text-xs font-medium mb-1.5">
                                <span>Configuration Progress</span>
                                <span className="font-bold">{configuredCount} of {totalCount} Completed ({percentComplete}%)</span>
                            </div>
                            <div className="w-full h-3 bg-white/20 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-emerald-400 to-green-300 transition-all duration-500 rounded-full"
                                    style={{ width: `${percentComplete}%` }}
                                />
                            </div>
                        </div>
                        <div className="text-right self-end md:self-auto">
                            <p className="text-[11px] text-blue-200">Pending Actions</p>
                            <p className="text-lg font-bold text-yellow-300">{totalCount - configuredCount} items</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Dropdown Filters */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SettingsSelectRow
                    id="checklist-category-filter"
                    label="Filter by Settings Area"
                    value={selectedCategory}
                    onChange={(val) => setSelectedCategory(val as any)}
                    options={[
                        { value: 'all', label: `All Categories (${totalCount} items)` },
                        { value: 'profile', label: 'Company Profile' },
                        { value: 'operations', label: 'Operations, Hours & Layout' },
                        { value: 'financial', label: 'Financial Rates, Taxes & Deposits' },
                        { value: 'integrations', label: 'Payments & Customer Comms' },
                    ]}
                />

                <SettingsSelectRow
                    id="checklist-status-filter"
                    label="Filter by Status"
                    value={statusFilter}
                    onChange={(val) => setStatusFilter(val as any)}
                    options={[
                        { value: 'all', label: `Show All (${totalCount})` },
                        { value: 'pending', label: `Needs Configuration (${totalCount - configuredCount})` },
                        { value: 'done', label: `Configured (${configuredCount})` },
                    ]}
                />
            </div>

            {/* Collapsible Checklist Dropdown Cards */}
            <div className="space-y-3">
                {filteredRequirements.map(req => {
                    const isDone = req.isConfigured(organization, user);
                    const currDesc = req.currentValueDescription(organization, user);
                    const isOpen = expandedIds[req.id] ?? !isDone;

                    return (
                        <div
                            key={req.id}
                            className={`rounded-xl border transition shadow-2xs bg-white overflow-hidden ${
                                isDone ? 'border-slate-200' : 'border-amber-200 bg-amber-50/15'
                            }`}
                        >
                            <button
                                type="button"
                                aria-expanded={isOpen}
                                onClick={() => toggleExpand(req.id, isOpen)}
                                className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                            >
                                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                                        isDone ? 'bg-emerald-50 border border-emerald-200' : 'bg-amber-100 border border-amber-300'
                                    }`}>
                                        {req.icon}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="font-bold text-slate-900 text-sm sm:text-base">{req.title}</h3>
                                            <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold inline-flex items-center gap-1 ${
                                                isDone ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                            }`}>
                                                {isDone ? <CheckCircle2 className="w-3 h-3 text-emerald-600" /> : <AlertCircle className="w-3 h-3 text-amber-600" />}
                                                {isDone ? 'Configured' : 'Needs Configuration'}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                                            Current: <strong className="text-slate-700">{currDesc}</strong>
                                        </p>
                                    </div>
                                </div>
                                <ChevronDown className={`w-4 h-4 text-slate-400 flex-shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                            </button>

                            {isOpen && (
                                <div className="px-5 pb-5 pt-3 border-t border-slate-100 space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-100 text-xs">
                                            <p className="font-semibold text-emerald-900 flex items-center gap-1 mb-1">
                                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                                When configured:
                                            </p>
                                            <p className="text-emerald-800 leading-relaxed">{req.whenIncluded}</p>
                                        </div>
                                        <div className="p-3 rounded-lg bg-rose-50/60 border border-rose-100 text-xs">
                                            <p className="font-semibold text-rose-900 flex items-center gap-1 mb-1">
                                                <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                                                When left unconfigured:
                                            </p>
                                            <p className="text-rose-800 leading-relaxed">{req.whenNotIncluded}</p>
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                        {req.quickInputType ? (
                                            <div className="flex items-center gap-2">
                                                <div className="relative">
                                                    <input
                                                        type={req.quickInputType}
                                                        placeholder="Quick set..."
                                                        value={inlineValues[req.id] ?? ''}
                                                        onChange={(e) => setInlineValues({ ...inlineValues, [req.id]: e.target.value })}
                                                        className="w-36 px-3 py-1.5 pr-10 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                                    />
                                                    {req.quickInputUnit && (
                                                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-medium">
                                                            {req.quickInputUnit}
                                                        </span>
                                                    )}
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleQuickSave(req)}
                                                    disabled={inlineValues[req.id] == null || inlineValues[req.id] === '' || savingId === req.id}
                                                    className="px-3 py-1.5 bg-slate-900 hover:bg-black text-white text-xs font-semibold rounded-lg disabled:opacity-40 inline-flex items-center gap-1"
                                                >
                                                    <Save className="w-3 h-3" />
                                                    Quick Save
                                                </button>
                                            </div>
                                        ) : <div />}

                                        <button
                                            type="button"
                                            onClick={() => handleNavigateToSetting(req)}
                                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition shadow-xs"
                                        >
                                            <span>Open in Settings</span>
                                            <ArrowRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );

    if (embedded) return content;

    return (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 relative">
                {content}
            </div>
        </div>
    );
};
