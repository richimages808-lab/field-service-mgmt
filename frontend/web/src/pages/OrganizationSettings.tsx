import React, { useState, useEffect } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { usePlanFeatures } from '../hooks/usePlanFeatures';
import { doc, updateDoc, collection, query, where, onSnapshot, getDocs, addDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, functions } from '../firebase';
import { httpsCallable } from 'firebase/functions';
import toast from 'react-hot-toast';
import { OnboardingSetupGuide } from '../components/OnboardingSetupGuide';
import { IndustrySearchDropdown } from '../components/settings/IndustrySearchDropdown';
import { CompanyServicesManager } from '../components/settings/CompanyServicesManager';
import { ServiceLocationsManager, type PrimaryLocation } from '../components/settings/ServiceLocationsManager';
import {
    type CatalogServiceItem,
    type IndustrySector,
    type IndustrySpecialty,
    BUILTIN_INDUSTRY_CATALOG
} from '../lib/industryCatalog';
import {
    Building2,
    Mail,
    Palette,
    CreditCard,
    Save,
    CheckCircle,
    AlertCircle,
    Loader2,
    Crown,
    Users,
    DollarSign,
    Box,
    Tags,
    Shield,
    Info,
    Plus,
    X,
    Trash2,
    AtSign,
    Puzzle,
    Calendar,
    MapPin,
    Kanban,
    MessageSquare,
    Bot,
    Wrench,
    ClipboardList,
    Package,
    Sparkles,
    Clock,
    Settings,
    Radio,
    Bell,
    Phone,
    Smartphone,
    Globe,
    Briefcase,
    Car,
    Check,
    Copy,
    LayoutGrid,
    Boxes,
    Warehouse,
    ClipboardCheck,
    Download,
    FileText,
    History,
    RotateCcw
} from 'lucide-react';
import { NavigationLayoutSettings } from '../components/settings/NavigationLayoutSettings';
import { WorkflowSetup } from '../components/settings/WorkflowSetup';
import { Workflow } from 'lucide-react';
import { ManageVendorsModal } from '../components/inventory/ManageVendorsModal';
import { InventoryCategoriesManager } from '../components/settings/InventoryCategoriesManager';
import { getDefaultInventorySettings } from '../utils/defaultInventoryCategories';
import { WebsiteBuilder } from '../components/settings/WebsiteBuilder';
import { CustomDomainConnectPanel } from '../components/settings/CustomDomainConnectPanel';
import { EmailSignatureBuilder } from '../components/settings/EmailSignatureBuilder';
import { FollowUpEngineSettings } from '../components';
import { SchedulingRules } from './admin/SchedulingRules';
import { AssetTrackerDeviceManager } from '../components/settings/AssetTrackerDeviceManager';
import { ServicesCatalog } from './admin/ServicesCatalog';
import { AdminIntegrations } from './admin/AdminIntegrations';
import { AIPhoneAgent } from './admin/AIPhoneAgent';
import { TextingSettings } from '../components/settings/TextingSettings';
import { TrackerAccountLogin } from '../types';
import { AutomationModesPanel } from '../components/settings/AutomationModesPanel';
import {
    formatServiceEmailAddress,
    formatAliasEmailAddress,
    extractAliasLabel,
    buildStoredAliasEntry,
    copyTextToClipboard
} from '../lib/emailAddressUtils';
import {
    SettingsBooleanSelect,
    SettingsSectionAccordion,
    SettingsSelectRow,
} from '../components/settings/SettingsDropdownUI';
import { useOrgWorkflow } from '../lib/workflowSettings';
import {
    ALL_JURISDICTIONS,
    TERM_CATEGORIES,
    generateSystemDefaultTerms,
    resolveQuoteTerms,
    getConfiguredRegions,
    appendRegionVersionSnapshot,
    QUOTE_PRESENTATION_MODE_OPTIONS,
    QUOTE_MESSAGE_DETAIL_OPTIONS,
    normalizeQuotePresentationMode,
    normalizeQuoteMessageDetailMode,
    type QuotePresentationModeValue,
    type QuoteMessageDetailModeValue,
    type OrgTermsConfig,
    type TermSectionOverride,
    type TermCategory,
    type TermItem,
    type JurisdictionDocumentMeta,
    type JurisdictionLegalQAItem,
    type LegalDocumentVersion,
    getCountryForJurisdiction
} from '../lib/quoteTerms';
import {
    exportLegalDocumentPDF,
    exportLegalDocumentWord,
    formatLegalDocumentPlainText,
    buildLegalDocumentMailtoUrl,
    type LegalExportDocumentPayload
} from '../lib/legalDocExport';

/** Convert a company name into a URL-safe slug: "ACME HVAC Services" → "acme-hvac-services" */
const slugify = (name: string): string =>
    name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, '')  // strip non-alphanumeric
        .replace(/\s+/g, '-')           // spaces → hyphens
        .replace(/-+/g, '-')            // collapse multiple hyphens
        .replace(/^-|-$/g, '');         // trim leading/trailing hyphens

export interface SectionItem {
    id: string;
    title: string;
    content: string;
    imageUrl?: string;
    rating?: number;
}

export interface ContentSection {
    id: string;
    type: 'hero' | 'about' | 'services' | 'gallery' | 'faq' | 'testimonials' | 'cta' | 'team' | 'hours' | 'serviceAreas' | 'certifications' | 'stats' | 'text' | 'twoColumn' | 'beforeAfter';
    title: string;
    content: string;
    enabled: boolean;
    order: number;
    items?: SectionItem[];
    imageUrl?: string;
    ctaText?: string;
    ctaLink?: string;
}

export interface WebsiteTheme {
    id: string;
    heroStyle: 'fullwidth' | 'split' | 'centered' | 'minimal';
    sectionSpacing: 'compact' | 'normal' | 'spacious';
    headingStyle: 'sans' | 'serif' | 'bold-caps';
    cardStyle: 'flat' | 'elevated' | 'bordered' | 'glass';
    colorMode: 'light' | 'dark' | 'auto';
}

interface OrgSettings {
    name: string;
    businessName: string;
    dbaName: string;
    phone: string;
    supportEmail: string;
    websiteUrl: string;
    industry: string;
    businessType: string;
    businessSubSpecialty: string;
    serviceAreas: string[];
    primaryServiceLocation: PrimaryLocation;
    servicesOffered: CatalogServiceItem[];
    emailPrefix: string;
    emailAliases: string[];  // Additional prefix aliases
    autoReplyEnabled: boolean;
    autoReplyTemplate: string;
    forwardingEnabled: boolean;
    forwardTo: string;
    replyAsProxy: boolean;
    fromName: string;
    primaryColor: string;
    logoUrl: string;
    defaultTaxRate: number;
    defaultPlatformFeePercent: number;
    // Branding & Website Options
    secondaryColor: string;
    accentColor: string;
    heroImageUrl: string;
    fontFamily: string;
    welcomeMessage: string;
    buttonStyle: 'rounded' | 'pill' | 'square';
    buttonText: string;
    headerSubtitle: string;
    tagline: string;
    socialFacebook: string;
    socialInstagram: string;
    socialYelp: string;
    socialWebsite: string;
    // Advanced sections
    sections: ContentSection[];
    // Website theme
    websiteTheme: WebsiteTheme | null;
    // Upfront Payment Policy
    upfrontPaymentEnabled: boolean;
    upfrontPaymentRule: string;
    upfrontPaymentRules: string[];
    upfrontOverThreshold: number;
    upfrontPaidEstimateAmount: number;
    upfrontDepositPercent: number;
    upfrontDisclaimerText: string;
    emailSignatureEnabled: boolean;
    emailSignature: string;
    moduleComms: boolean;
    moduleEmail: boolean;
    moduleSms: boolean;
    moduleVoiceAgent: boolean;
    moduleFollowup?: boolean;
    moduleFinancial: boolean;
    moduleInvoices: boolean;
    moduleQuotes: boolean;
    moduleInventory: boolean;
    moduleMaterials: boolean;
    moduleTools: boolean;
    modulePartsPrep?: boolean;
    moduleReceiving?: boolean;
    moduleWarehousing?: boolean;
    moduleTrackers?: boolean;
    modulePurchaseOrders: boolean;
    moduleKanban: boolean;
    moduleCalendar: boolean;
    moduleDispatch: boolean;
    baseHourlyRate: number;
    materialMarkup: number;
    equipmentQuotePolicy?: 'one_time_only' | 'all' | 'internal_only';
    autoQueueEquipmentPO?: boolean;
    defaultQuotePresentationMode?: QuotePresentationModeValue;
    defaultQuoteMessageDetailMode?: QuoteMessageDetailModeValue;
    driveTimeCharge: number;
    defaultDriveTimeMinutes?: number;
    serviceLocations: { id: string; state: string; taxName: string; taxRate: number; }[];
    termsConfig: OrgTermsConfig;
    operatingHoursStart: number; // 0-23, e.g. 8 = 8 AM in company timezone
    operatingHoursEnd: number;   // 0-23, e.g. 17 = 5 PM in company timezone
    timezone: string;            // IANA timezone, e.g. 'America/New_York'
    defaultSourcingStrategy: string; // 'optimal' | 'lowest_cost' | 'fastest_shipping' | 'highest_quality' | 'preferred_vendor' | 'item_default'
    defaultVendorId: string; // Fallback vendor for items without individual vendor assignments
    situationRules?: Record<string, string>;
    dispatchMode: 'assign_only' | 'assign_and_schedule'; // Controls whether techs can self-schedule or need dispatcher to set times
    deleteJobRoles: string[];
    deleteQuoteRoles: string[];
    activeTrackerTypes?: string[];
    trackerLogins?: TrackerAccountLogin[];
    trackerAlertsTechSms?: boolean;
    trackerAlertsTechPush?: boolean;
    trackerAlertsDispatcherConsole?: boolean;
    trackerAlertDistanceFt?: number;
    jobNotifEnabled?: boolean;
    jobNotifTiming?: 'instant' | 'delayed' | 'manual';
    jobNotifDelayMinutes?: number;
    jobNotifDefaultChannel?: 'customer_preference' | 'sms' | 'email' | 'phone_call' | 'all';
    jobNotifResetOnReschedule?: boolean;
    scopeApprovalPolicy: {
        requireApproval: 'always' | 'threshold' | 'materials_only' | 'never';
        defaultApprover: 'customer' | 'dispatcher' | 'both' | 'none';
        costThreshold: number;
        percentageThreshold: number;
    };
}

export type SettingsTabId =
    | 'onboarding'
    | 'workflow'
    | 'profile'
    | 'categories'
    | 'email'
    | 'branding'
    | 'billing'
    | 'financial'
    | 'policies'
    | 'vendors'
    | 'modules'
    | 'legal'
    | 'followup'
    | 'scheduling'
    | 'trackers'
    | 'services'
    | 'integrations'
    | 'sms'
    | 'voice'
    | 'layout';

export const OrganizationSettings: React.FC = () => {
    const { user, organization } = useAuth();
    const { org: liveOrg } = useOrgWorkflow();
    const { plan, getDaysUntilTrialExpires } = usePlanFeatures();
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const tabParam = searchParams.get('tab') as SettingsTabId | null;
    const highlightParam = searchParams.get('highlight');
    const isOnboardingPath = location.pathname.endsWith('/onboarding');

    const [settings, setSettings] = useState<OrgSettings>({
        name: '',
        businessName: '',
        dbaName: '',
        phone: '',
        supportEmail: '',
        websiteUrl: '',
        industry: '',
        businessType: '',
        businessSubSpecialty: '',
        serviceAreas: [],
        primaryServiceLocation: {
            street: '',
            city: '',
            state: '',
            zip: '',
            country: 'US',
            radiusMiles: 35
        },
        servicesOffered: [],
        emailPrefix: '',
        emailAliases: [],
        autoReplyEnabled: false,
        autoReplyTemplate: '',
        forwardingEnabled: false,
        forwardTo: '',
        replyAsProxy: false,
        fromName: '',
        primaryColor: '#6366f1',
        logoUrl: '',
        defaultTaxRate: 4.712,
        defaultPlatformFeePercent: 4.4,
        secondaryColor: '#ffffff',
        accentColor: '#f59e0b',
        heroImageUrl: '',
        fontFamily: 'Inter',
        welcomeMessage: 'Welcome to our customer portal. Sign in to view and manage your services.',
        buttonStyle: 'rounded',
        buttonText: 'Email Me a Sign-In Link',
        headerSubtitle: 'Service History & Account',
        tagline: '',
        socialFacebook: '',
        socialInstagram: '',
        socialYelp: '',
        socialWebsite: '',
        sections: [],
        websiteTheme: null,
        upfrontPaymentEnabled: false,
        upfrontPaymentRule: 'none',
        upfrontPaymentRules: [],
        upfrontOverThreshold: 500,
        upfrontPaidEstimateAmount: 75,
        upfrontDepositPercent: 50,
        upfrontDisclaimerText: 'This deposit is non-refundable if services are cancelled within 24 hours of the scheduled appointment. Deposit amount will be deducted from your final invoice.',
        emailSignatureEnabled: false,
        emailSignature: '',
        moduleComms: true,
        moduleEmail: true,
        moduleSms: true,
        moduleVoiceAgent: true,
        moduleFollowup: true,
        moduleFinancial: true,
        moduleInvoices: true,
        moduleQuotes: true,
        moduleInventory: true,
        moduleMaterials: true,
        moduleTools: true,
        modulePartsPrep: true,
        moduleReceiving: true,
        moduleWarehousing: true,
        moduleTrackers: true,
        modulePurchaseOrders: true,
        moduleKanban: true,
        moduleCalendar: true,
        moduleDispatch: true,
        baseHourlyRate: 100,
        materialMarkup: 30,
        equipmentQuotePolicy: 'one_time_only',
        autoQueueEquipmentPO: true,
        defaultQuotePresentationMode: 'detailed',
        defaultQuoteMessageDetailMode: 'link_only',
        driveTimeCharge: 0,
        defaultDriveTimeMinutes: 0,
        serviceLocations: [],
        termsConfig: {},
        operatingHoursStart: 8,
        operatingHoursEnd: 17,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York',
        defaultSourcingStrategy: 'optimal',
        defaultVendorId: '',
        dispatchMode: 'assign_and_schedule',
        deleteJobRoles: ['admin', 'owner', 'dispatcher'],
        deleteQuoteRoles: ['admin', 'owner', 'dispatcher'],
        jobNotifEnabled: true,
        jobNotifTiming: 'delayed',
        jobNotifDelayMinutes: 30,
        jobNotifDefaultChannel: 'customer_preference',
        jobNotifResetOnReschedule: true,
        scopeApprovalPolicy: {
            requireApproval: 'threshold',
            defaultApprover: 'both',
            costThreshold: 100,
            percentageThreshold: 15
        }
    });
    const [activeTab, setActiveTabState] = useState<SettingsTabId>(
        tabParam || (isOnboardingPath ? 'onboarding' : 'profile')
    );
    const [rateAiPrompt, setRateAiPrompt] = useState('');
    const [isSuggestingRates, setIsSuggestingRates] = useState(false);
    const [rateAiRationale, setRateAiRationale] = useState('');
    const [newAliasInput, setNewAliasInput] = useState('');
    const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
    const [savingAliases, setSavingAliases] = useState(false);

    const handleCopyEmail = async (address: string) => {
        if (!address) return;
        const ok = await copyTextToClipboard(address);
        if (ok) {
            setCopiedEmail(address);
            toast.success(`Copied ${address}`);
            window.setTimeout(() => {
                setCopiedEmail(prev => (prev === address ? null : prev));
            }, 2200);
        } else {
            toast.error('Could not copy automatically — highlight the address and press Ctrl+C');
        }
    };

    const persistEmailAliases = async (updatedAliases: string[], successMessage?: string) => {
        setSettings(prev => ({ ...prev, emailAliases: updatedAliases }));
        setSaveSuccess(false);
        if (organization?.id) {
            setSavingAliases(true);
            try {
                await updateDoc(doc(db, 'organizations', organization.id), {
                    'inboundEmail.aliases': updatedAliases,
                });
                if (successMessage) toast.success(successMessage);
            } catch (e) {
                console.warn('Could not immediately save email aliases to Firestore (will apply on Save):', e);
                if (successMessage) toast.success(`${successMessage} (click Save Changes to sync)`);
            } finally {
                setSavingAliases(false);
            }
        } else if (successMessage) {
            toast.success(successMessage);
        }
    };

    const handleAddAlias = () => {
        const entry = buildStoredAliasEntry(newAliasInput, settings.emailPrefix);
        if (!entry) {
            toast.error('Enter a valid department alias (letters, numbers, and hyphens only).');
            return;
        }
        const duplicate = settings.emailAliases.some(
            (existing) => existing.toLowerCase() === entry.storedAlias.toLowerCase()
                || formatAliasEmailAddress(existing, settings.emailPrefix) === entry.fullAddress
        );
        if (duplicate) {
            toast.error(`${entry.fullAddress} is already in your aliases.`);
            return;
        }
        setNewAliasInput('');
        void persistEmailAliases(
            [...settings.emailAliases, entry.storedAlias],
            `Added ${entry.fullAddress} — click Copy to test`
        );
    };

    const setActiveTab = (tab: SettingsTabId) => {
        setActiveTabState(tab);
        const newParams = new URLSearchParams(searchParams);
        newParams.set('tab', tab);
        setSearchParams(newParams);
    };

    useEffect(() => {
        if (isOnboardingPath && activeTab !== 'onboarding') {
            setActiveTabState('onboarding');
        } else if (tabParam && tabParam !== activeTab) {
            setActiveTabState(tabParam);
        }
    }, [tabParam, isOnboardingPath]);

    // Auto-navigate and scroll to highlighted configuration field if present
    useEffect(() => {
        if (!highlightParam) return;

        const highlightTabMap: Record<string, SettingsTabId> = {
            driveTimeCharge: 'financial',
            defaultDriveTime: 'financial',
            driveTime: 'financial',
            baseHourlyRate: 'financial',
            materialMarkup: 'financial',
            defaultTaxRate: 'financial',
            serviceLocations: 'financial',
            upfrontPayment: 'financial',
            operatingHours: 'scheduling',
            dispatchMode: 'scheduling',
            jobNotifEnabled: 'scheduling',
            equipmentPolicy: 'policies',
            equipmentQuotePolicy: 'policies',
            scopeApprovalPolicy: 'policies',
            deletePermissions: 'policies',
            stripe: 'integrations',
            sms: 'sms',
            voice: 'voice',
            branding: 'branding',
            categories: 'categories',
        };

        const targetTab = highlightTabMap[highlightParam];
        if (targetTab && activeTab !== targetTab) {
            setActiveTabState(targetTab);
            const newParams = new URLSearchParams(searchParams);
            newParams.set('tab', targetTab);
            setSearchParams(newParams, { replace: true });
        }

        const timer = setTimeout(() => {
            const fieldId = (highlightParam === 'defaultDriveTime' || highlightParam === 'driveTime')
                ? 'setting-field-driveTimeCharge'
                : `setting-field-${highlightParam}`;
            const el = document.getElementById(fieldId);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }, 250);

        return () => clearTimeout(timer);
    }, [highlightParam, activeTab]);

    const [isSaving, setIsSaving] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [error, setError] = useState('');

    const [newLocState, setNewLocState] = useState('');
    const [newLocTaxName, setNewLocTaxName] = useState('');
    const [newLocTaxRate, setNewLocTaxRate] = useState<number>(0);
    const [editingLocId, setEditingLocId] = useState<string | null>(null);
    const [editingLocState, setEditingLocState] = useState('');
    const [editingLocTaxName, setEditingLocTaxName] = useState('');
    const [editingLocTaxRate, setEditingLocTaxRate] = useState<number>(0);

    const [loadingAI, setLoadingAI] = useState(false);
    const [orgVendors, setOrgVendors] = useState<Array<{ id: string; name: string; active?: boolean }>>([]);

    // Load org vendors for default vendor dropdown
    useEffect(() => {
        if (!organization?.id) return;
        const q = query(collection(db, 'vendors'), where('organizationId', '==', organization.id));
        const unsub = onSnapshot(q, (snap) => {
            setOrgVendors(snap.docs.map(d => ({ id: d.id, name: d.data().name || 'Unnamed', active: d.data().active })));
        });
        return () => unsub();
    }, [organization?.id]);

    useEffect(() => {
        if (!organization?.id) return;

        // Fetch the FULL organization document from Firestore
        // (AuthProvider only loads a subset — branding, settings, etc. are missing)
        const loadFullOrg = async () => {
            try {
                const orgRef = doc(db, 'organizations', organization.id);
                const { getDoc } = await import('firebase/firestore');
                const snap = await getDoc(orgRef);
                if (!snap.exists()) return;

                const d = snap.data();
                setSettings({
                    name: d.name || '',
                    businessName: d.settings?.businessName || d.businessName || d.name || '',
                    dbaName: d.settings?.dbaName || d.branding?.companyName || '',
                    phone: d.settings?.phone || d.phone || '',
                    supportEmail: d.settings?.supportEmail || d.outboundEmail?.fromEmail || '',
                    websiteUrl: d.settings?.websiteUrl || d.website || '',
                    industry: d.settings?.industry !== undefined
                        ? d.settings.industry
                        : (d.industry || (d.businessProfile && d.businessProfile !== 'general'
                            ? d.businessProfile.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
                            : '')),
                    businessType: d.settings?.businessType !== undefined ? d.settings.businessType : (d.businessType || ''),
                    businessSubSpecialty: d.settings?.businessSubSpecialty || '',
                    serviceAreas: d.settings?.serviceAreas || [],
                    primaryServiceLocation: d.settings?.primaryServiceLocation || {
                        street: d.settings?.address?.street || '',
                        city: d.settings?.address?.city || '',
                        state: d.settings?.address?.state || '',
                        zip: d.settings?.address?.zip || '',
                        radiusMiles: d.settings?.address?.radiusMiles || 35
                    },
                    servicesOffered: d.settings?.servicesOffered || [],
                    emailPrefix: d.inboundEmail?.prefix || slugify(d.name || ''),
                    emailAliases: d.inboundEmail?.aliases || [],
                    autoReplyEnabled: d.inboundEmail?.autoReplyEnabled ?? false,
                    autoReplyTemplate: d.inboundEmail?.autoReplyTemplate || 'Thank you for contacting us! We have received your message and will respond shortly.',
                    forwardingEnabled: d.inboundEmail?.forwardingEnabled ?? false,
                    forwardTo: d.inboundEmail?.forwardTo || '',
                    replyAsProxy: d.inboundEmail?.replyAsProxy ?? false,
                    fromName: d.outboundEmail?.fromName || d.name || '',
                    primaryColor: d.branding?.primaryColor || '#6366f1',
                    logoUrl: d.branding?.logoUrl || '',
                    defaultTaxRate: d.settings?.defaultTaxRate ?? 4.712,
                    defaultPlatformFeePercent: d.settings?.defaultPlatformFeePercent ?? 4.4,
                    secondaryColor: d.branding?.secondaryColor || '#ffffff',
                    accentColor: d.branding?.accentColor || '#f59e0b',
                    heroImageUrl: d.branding?.heroImageUrl || '',
                    fontFamily: d.branding?.fontFamily || 'Inter',
                    welcomeMessage: d.branding?.welcomeMessage || 'Welcome to our customer portal. Sign in to view and manage your services.',
                    buttonStyle: d.branding?.buttonStyle || 'rounded',
                    buttonText: (!d.branding?.buttonText || /^send\s+magic\s+link$/i.test(d.branding.buttonText.trim())) ? 'Email Me a Sign-In Link' : d.branding.buttonText,
                    headerSubtitle: d.branding?.headerSubtitle || 'Service History & Account',
                    tagline: d.branding?.tagline || '',
                    socialFacebook: d.branding?.socialLinks?.facebook || '',
                    socialInstagram: d.branding?.socialLinks?.instagram || '',
                    socialYelp: d.branding?.socialLinks?.yelp || '',
                    socialWebsite: d.branding?.socialLinks?.website || '',
                    sections: d.branding?.sections || [],
                    websiteTheme: d.branding?.websiteTheme || null,
                    upfrontPaymentEnabled: d.settings?.upfrontPaymentPolicy?.enabled ?? false,
                    upfrontPaymentRule: d.settings?.upfrontPaymentPolicy?.defaultRule || 'none',
                    upfrontPaymentRules: d.settings?.upfrontPaymentPolicy?.defaultRules || (d.settings?.upfrontPaymentPolicy?.defaultRule && d.settings.upfrontPaymentPolicy.defaultRule !== 'none' ? [d.settings.upfrontPaymentPolicy.defaultRule] : []),
                    upfrontOverThreshold: d.settings?.upfrontPaymentPolicy?.overThreshold ?? 500,
                    upfrontPaidEstimateAmount: d.settings?.upfrontPaymentPolicy?.paidEstimateAmount ?? 75,
                    upfrontDepositPercent: d.settings?.upfrontPaymentPolicy?.depositPercent ?? 50,
                    upfrontDisclaimerText: d.settings?.upfrontPaymentPolicy?.disclaimerText || 'This deposit is non-refundable if services are cancelled within 24 hours of the scheduled appointment. Deposit amount will be deducted from your final invoice.',
                    emailSignatureEnabled: d.outboundEmail?.signatureEnabled ?? false,
                    emailSignature: d.outboundEmail?.signature || '',
                    moduleComms: d.settings?.enabledModules?.comms ?? true,
                    moduleEmail: d.settings?.enabledModules?.email ?? true,
                    moduleSms: d.settings?.enabledModules?.sms ?? true,
                    moduleVoiceAgent: d.settings?.enabledModules?.voiceAgent ?? true,
                    moduleFollowup: d.settings?.enabledModules?.followup ?? true,
                    moduleFinancial: d.settings?.enabledModules?.financial ?? true,
                    moduleInvoices: d.settings?.enabledModules?.invoices ?? true,
                    moduleQuotes: d.settings?.enabledModules?.quotes ?? true,
                    moduleInventory: d.settings?.enabledModules?.inventory ?? true,
                    moduleMaterials: d.settings?.enabledModules?.materials ?? true,
                    moduleTools: d.settings?.enabledModules?.tools ?? true,
                    modulePartsPrep: d.settings?.enabledModules?.partsPrep ?? true,
                    moduleReceiving: d.settings?.enabledModules?.receiving ?? true,
                    moduleWarehousing: d.settings?.enabledModules?.warehousing ?? true,
                    moduleTrackers: d.settings?.enabledModules?.trackers ?? true,
                    modulePurchaseOrders: d.settings?.enabledModules?.purchaseOrders ?? true,
                    moduleKanban: d.settings?.enabledModules?.kanban ?? true,
                    moduleCalendar: d.settings?.enabledModules?.calendar ?? true,
                    moduleDispatch: d.settings?.enabledModules?.dispatch ?? true,
                    baseHourlyRate: d.rateCard?.baseHourlyRate ?? 100,
                    materialMarkup: d.rateCard?.materialMarkup ?? 30,
                    equipmentQuotePolicy: d.settings?.equipmentQuotePolicy || 'one_time_only',
                    autoQueueEquipmentPO: d.settings?.autoQueueEquipmentPO ?? true,
                    defaultQuotePresentationMode: normalizeQuotePresentationMode(d.settings?.defaultQuotePresentationMode),
                    defaultQuoteMessageDetailMode: normalizeQuoteMessageDetailMode(d.settings?.defaultQuoteMessageDetailMode),
                    driveTimeCharge: d.rateCard?.driveTimeCharge ?? d.rateCard?.driveTimeCost ?? d.settings?.driveTimeCharge ?? 0,
                    defaultDriveTimeMinutes: d.rateCard?.defaultDriveTimeMinutes ?? d.settings?.defaultDriveTimeMinutes ?? 0,
                    serviceLocations: d.settings?.serviceLocations || [],
                    termsConfig: d.settings?.termsConfig || {},
                    operatingHoursStart: d.settings?.operatingHoursStart ?? 8,
                    operatingHoursEnd: d.settings?.operatingHoursEnd ?? 17,
                    timezone: d.settings?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York',
                    defaultSourcingStrategy: d.settings?.defaultSourcingStrategy || 'optimal',
                    defaultVendorId: d.settings?.defaultVendorId || '',
                    dispatchMode: d.settings?.dispatchMode || 'assign_and_schedule',
                    deleteJobRoles: d.settings?.deleteJobRoles || ['admin', 'owner', 'dispatcher'],
                    deleteQuoteRoles: d.settings?.deleteQuoteRoles || ['admin', 'owner', 'dispatcher'],
                    jobNotifEnabled: d.settings?.jobScheduledNotification?.enabled ?? true,
                    jobNotifTiming: d.settings?.jobScheduledNotification?.timing || 'delayed',
                    jobNotifDelayMinutes: d.settings?.jobScheduledNotification?.delayMinutes ?? 30,
                    jobNotifDefaultChannel: d.settings?.jobScheduledNotification?.defaultChannel || 'customer_preference',
                    jobNotifResetOnReschedule: d.settings?.jobScheduledNotification?.resetTimerOnReschedule ?? true,
                    scopeApprovalPolicy: d.settings?.scopeApprovalPolicy || {
                        requireApproval: 'threshold',
                        defaultApprover: 'both',
                        costThreshold: 100,
                        percentageThreshold: 15
                    },
                    activeTrackerTypes: d.settings?.activeTrackerTypes || d.trackerSettings?.activeTrackerTypes || ['apple_airtag', 'tile_pro', 'minew_ble_tag', 'samsara_ag52'],
                    trackerLogins: d.settings?.trackerLogins || d.trackerSettings?.trackerLogins || [],
                    trackerAlertsTechSms: d.settings?.trackerAlertsTechSms ?? d.trackerSettings?.trackerAlertsTechSms ?? true,
                    trackerAlertsTechPush: d.settings?.trackerAlertsTechPush ?? d.trackerSettings?.trackerAlertsTechPush ?? true,
                    trackerAlertsDispatcherConsole: d.settings?.trackerAlertsDispatcherConsole ?? d.trackerSettings?.trackerAlertsDispatcherConsole ?? true,
                    trackerAlertDistanceFt: d.settings?.trackerAlertDistanceFt ?? d.trackerSettings?.trackerAlertDistanceFt ?? 500
                });
            } catch (err) {
                console.error('Error loading full org settings:', err);
            }
        };

        loadFullOrg();
    }, [organization?.id]);

    const handleInputChange = (field: keyof OrgSettings, value: any) => {
        setSettings(prev => {
            const next = { ...prev, [field]: value };

            // When the name changes, auto-derive slug and email prefix
            if (field === 'name' && typeof value === 'string') {
                next.emailPrefix = slugify(value);
                // Also keep fromName in sync if it was matching the old name
                if (prev.fromName === prev.name) {
                    next.fromName = value;
                }
            }

            return next;
        });
        setSaveSuccess(false);
    };

    const handleModuleToggle = (moduleKey: keyof OrgSettings, value: boolean) => {
        setSettings(prev => {
            const next = { ...prev, [moduleKey]: value };

            // Parent category toggled OFF -> turn OFF all sub-features
            if (moduleKey === 'moduleComms' && !value) {
                next.moduleEmail = false;
                next.moduleSms = false;
                next.moduleVoiceAgent = false;
                next.moduleFollowup = false;
            }
            if (moduleKey === 'moduleFinancial' && !value) {
                next.moduleInvoices = false;
                next.moduleQuotes = false;
            }
            if (moduleKey === 'moduleInventory' && !value) {
                next.moduleMaterials = false;
                next.moduleTools = false;
                next.modulePartsPrep = false;
                next.moduleReceiving = false;
                next.moduleWarehousing = false;
            }

            // Parent category toggled ON -> turn ON all sub-features
            if (moduleKey === 'moduleComms' && value) {
                next.moduleEmail = true;
                next.moduleSms = true;
                next.moduleVoiceAgent = true;
                next.moduleFollowup = true;
            }
            if (moduleKey === 'moduleFinancial' && value) {
                next.moduleInvoices = true;
                next.moduleQuotes = true;
            }
            if (moduleKey === 'moduleInventory' && value) {
                next.moduleMaterials = true;
                next.moduleTools = true;
                next.modulePartsPrep = true;
                next.moduleReceiving = true;
                next.moduleWarehousing = true;
            }

            // Sub-feature toggles:
            // Comms
            if (['moduleEmail', 'moduleSms', 'moduleVoiceAgent', 'moduleFollowup'].includes(moduleKey)) {
                next.moduleComms = next.moduleEmail || next.moduleSms || next.moduleVoiceAgent || (next.moduleFollowup ?? false);
            }
            // Financial
            if (['moduleInvoices', 'moduleQuotes'].includes(moduleKey)) {
                next.moduleFinancial = next.moduleInvoices || next.moduleQuotes;
            }
            // Inventory
            if (['moduleMaterials', 'moduleTools', 'modulePartsPrep', 'moduleReceiving', 'moduleWarehousing'].includes(moduleKey)) {
                next.moduleInventory = next.moduleMaterials || next.moduleTools || (next.modulePartsPrep ?? false) || (next.moduleReceiving ?? false) || (next.moduleWarehousing ?? false);
            }

            return next;
        });
        setSaveSuccess(false);
    };

    const handleAddServiceLocation = async () => {
        const areaName = newLocState.trim();
        if (!areaName) return;

        setLoadingAI(true);
        const toastId = toast.loading(`AI is researching typical tax rates for "${areaName}"...`);

        try {
            const { httpsCallable } = await import('firebase/functions');
            const { functions } = await import('../firebase');
            const lookupLocationTaxRateFn = httpsCallable(functions, 'lookupLocationTaxRate');

            const res = await lookupLocationTaxRateFn({
                address: areaName,
                orgId: organization?.id || 'demo-org',
                tradeCategory: settings.name || 'general home services'
            });

            const data = res.data as any;
            const taxName = data?.taxName || 'Sales Tax';
            const taxRate = data?.taxRate ?? 0;

            const newLoc = {
                id: crypto.randomUUID(),
                state: areaName,
                taxName,
                taxRate
            };

            setSettings(prev => ({
                ...prev,
                serviceLocations: [...(prev.serviceLocations || []), newLoc]
            }));

            setNewLocState('');
            setSaveSuccess(false);
            toast.success(`Successfully added ${areaName}: Sourced standard ${taxName} (${taxRate}%) via AI.`, { id: toastId });
        } catch (err: any) {
            console.error('AI tax lookup failed on add:', err);

            // Fallback to default/standard values so they can still add it and edit manually
            const fallbackLoc = {
                id: crypto.randomUUID(),
                state: areaName,
                taxName: 'Sales Tax',
                taxRate: 0
            };

            setSettings(prev => ({
                ...prev,
                serviceLocations: [...(prev.serviceLocations || []), fallbackLoc]
            }));

            setNewLocState('');
            setSaveSuccess(false);
            toast.error(`Added ${areaName} with fallback rate. Click Edit to manually configure.`, { id: toastId });
        } finally {
            setLoadingAI(false);
        }
    };

    const handleStartEditLocation = (loc: any) => {
        setEditingLocId(loc.id);
        setEditingLocState(loc.state);
        setEditingLocTaxName(loc.taxName);
        setEditingLocTaxRate(loc.taxRate);
    };

    const handleSaveEditLocation = () => {
        if (!editingLocId || !editingLocState.trim() || !editingLocTaxName.trim()) return;
        setSettings(prev => ({
            ...prev,
            serviceLocations: (prev.serviceLocations || []).map(loc => 
                loc.id === editingLocId 
                    ? { ...loc, state: editingLocState.trim(), taxName: editingLocTaxName.trim(), taxRate: editingLocTaxRate }
                    : loc
            )
        }));
        setEditingLocId(null);
        setEditingLocState('');
        setEditingLocTaxName('');
        setEditingLocTaxRate(0);
        setSaveSuccess(false);
    };

    const handleDeleteLocation = (id: string) => {
        setSettings(prev => ({
            ...prev,
            serviceLocations: (prev.serviceLocations || []).filter(loc => loc.id !== id)
        }));
        setSaveSuccess(false);
    };

    const handleSave = async () => {
        if (!organization) return;

        setIsSaving(true);
        setError('');

        try {
            const orgRef = doc(db, 'organizations', organization.id);
            const newSlug = slugify(settings.name);
            await updateDoc(orgRef, {
                name: settings.name,
                slug: newSlug,
                businessName: settings.businessName || settings.name,
                industry: settings.industry || '',
                businessType: settings.businessType || '',
                businessProfile: settings.industry ? settings.industry.toLowerCase().replace(/[^a-z0-9]/g, '_') : '',
                'settings.businessName': settings.businessName || settings.name,
                'settings.dbaName': settings.dbaName || '',
                'settings.phone': settings.phone || '',
                'settings.supportEmail': settings.supportEmail || '',
                'settings.websiteUrl': settings.websiteUrl || '',
                'settings.industry': settings.industry || '',
                'settings.businessType': settings.businessType || '',
                'settings.businessSubSpecialty': settings.businessSubSpecialty || '',
                'settings.serviceAreas': settings.serviceAreas || [],
                'settings.primaryServiceLocation': settings.primaryServiceLocation || {},
                'settings.servicesOffered': settings.servicesOffered || [],
                'inboundEmail.prefix': settings.emailPrefix || newSlug,
                'inboundEmail.aliases': settings.emailAliases || [],
                'inboundEmail.autoReplyEnabled': settings.autoReplyEnabled,
                'inboundEmail.autoReplyTemplate': settings.autoReplyTemplate,
                'inboundEmail.forwardingEnabled': settings.forwardingEnabled,
                'inboundEmail.forwardTo': settings.forwardTo || null,
                'inboundEmail.replyAsProxy': settings.replyAsProxy,
                'outboundEmail.fromName': settings.fromName,
                'outboundEmail.signatureEnabled': settings.emailSignatureEnabled,
                'outboundEmail.signature': settings.emailSignature,
                'branding.companyName': settings.dbaName || settings.businessName || settings.name,
                'branding.primaryColor': settings.primaryColor,
                'branding.secondaryColor': settings.secondaryColor,
                'branding.accentColor': settings.accentColor,
                'branding.logoUrl': settings.logoUrl,
                'branding.heroImageUrl': settings.heroImageUrl,
                'branding.fontFamily': settings.fontFamily,
                'branding.welcomeMessage': settings.welcomeMessage,
                'branding.buttonStyle': settings.buttonStyle,
                'branding.buttonText': settings.buttonText,
                'branding.headerSubtitle': settings.headerSubtitle,
                'branding.tagline': settings.tagline,
                'branding.socialLinks': {
                    facebook: settings.socialFacebook,
                    instagram: settings.socialInstagram,
                    yelp: settings.socialYelp,
                    website: settings.socialWebsite
                },
                'settings.defaultTaxRate': settings.defaultTaxRate,
                'settings.defaultPlatformFeePercent': settings.defaultPlatformFeePercent,
                'settings.upfrontPaymentPolicy': {
                    enabled: settings.upfrontPaymentEnabled,
                    defaultRule: settings.upfrontPaymentRules.length > 0 ? settings.upfrontPaymentRules[0] : 'none',
                    defaultRules: settings.upfrontPaymentRules,
                    overThreshold: settings.upfrontOverThreshold,
                    paidEstimateAmount: settings.upfrontPaidEstimateAmount,
                    depositPercent: settings.upfrontDepositPercent,
                    disclaimerText: settings.upfrontDisclaimerText
                },
                'settings.scopeApprovalPolicy': settings.scopeApprovalPolicy,
                'settings.enabledModules': {
                    comms: settings.moduleComms,
                    email: settings.moduleEmail,
                    sms: settings.moduleSms,
                    voiceAgent: settings.moduleVoiceAgent,
                    followup: settings.moduleFollowup ?? true,
                    financial: settings.moduleFinancial,
                    invoices: settings.moduleInvoices,
                    quotes: settings.moduleQuotes,
                    inventory: settings.moduleInventory,
                    materials: settings.moduleMaterials,
                    tools: settings.moduleTools,
                    partsPrep: settings.modulePartsPrep ?? true,
                    receiving: settings.moduleReceiving ?? true,
                    warehousing: settings.moduleWarehousing ?? true,
                    trackers: settings.moduleTrackers ?? true,
                    purchaseOrders: settings.modulePurchaseOrders,
                    kanban: settings.moduleKanban,
                    calendar: settings.moduleCalendar,
                    dispatch: settings.moduleDispatch
                },
                'settings.serviceLocations': settings.serviceLocations || [],
                'settings.termsConfig': settings.termsConfig || {},
                'settings.defaultSourcingStrategy': settings.defaultSourcingStrategy || 'optimal',
                'settings.defaultVendorId': settings.defaultVendorId || '',
                'settings.situationRules': settings.situationRules || {},
                'settings.deleteJobRoles': settings.deleteJobRoles || ['admin', 'owner', 'dispatcher'],
                'settings.deleteQuoteRoles': settings.deleteQuoteRoles || ['admin', 'owner', 'dispatcher'],
                'rateCard.baseHourlyRate': settings.baseHourlyRate,
                'settings.defaultHourlyRate': settings.baseHourlyRate,
                'rateCard.materialMarkup': settings.materialMarkup,
                'settings.materialMarkup': settings.materialMarkup,
                'settings.equipmentQuotePolicy': settings.equipmentQuotePolicy || 'one_time_only',
                'settings.autoQueueEquipmentPO': settings.autoQueueEquipmentPO ?? true,
                'settings.defaultQuotePresentationMode': settings.defaultQuotePresentationMode || 'detailed',
                'settings.defaultQuoteMessageDetailMode': settings.defaultQuoteMessageDetailMode || 'link_only',
                'rateCard.driveTimeCharge': settings.driveTimeCharge,
                'rateCard.driveTimeCost': settings.driveTimeCharge,
                'rateCard.defaultDriveTimeMinutes': settings.defaultDriveTimeMinutes || 0,
                'settings.defaultDriveTimeMinutes': settings.defaultDriveTimeMinutes || 0,
                'settings.driveTimeCharge': settings.driveTimeCharge,
                'branding.sections': settings.sections || [],
                'branding.websiteTheme': settings.websiteTheme || null,
                // Also sync to portalConfig for public portal compatibility
                'portalConfig.slug': newSlug,
                'portalConfig.isActive': true,
                updatedAt: new Date()
            });

            // Sync requireTermsAgreement setting to open, non-overridden quotes so public links reflect org policy immediately
            if (organization?.id) {
                try {
                    const requireTerms = settings.termsConfig?.requireTermsAgreement !== false;
                    const quotesSnap = await getDocs(
                        query(
                            collection(db, 'quotes'),
                            where('org_id', '==', organization.id),
                            where('status', 'in', ['draft', 'sent', 'viewed', 'tech_review'])
                        )
                    );
                    const toSync = quotesSnap.docs.filter(d => !d.data()?.agreement?.termsOverridden && d.data()?.agreement?.termsRequired !== requireTerms);
                    for (let i = 0; i < toSync.length; i += 400) {
                        const batch = writeBatch(db);
                        toSync.slice(i, i + 400).forEach(qDoc => {
                            batch.update(qDoc.ref, { 'agreement.termsRequired': requireTerms });
                        });
                        await batch.commit();
                    }
                } catch (syncErr) {
                    console.warn('Could not sync termsRequired to active quotes (non-fatal):', syncErr);
                }
            }

            // Sync active services into products_services catalog
            if (organization?.id && settings.servicesOffered && settings.servicesOffered.length > 0) {
                try {
                    const activeServices = settings.servicesOffered.filter(s => s.active !== false);
                    const existingSnap = await getDocs(query(collection(db, 'products_services'), where('org_id', '==', organization.id)));
                    const existingMap = new Map<string, string>();
                    existingSnap.docs.forEach(d => {
                        const nameKey = (d.data().name || '').toLowerCase().trim();
                        if (nameKey) existingMap.set(nameKey, d.id);
                    });

                    for (const s of activeServices) {
                        const sData = {
                            name: s.name,
                            description: s.description || '',
                            unit_price: Number(s.unit_price) || 0,
                            type: 'service' as const,
                            category: s.category || 'repair',
                            estimatedDuration: s.estimated_duration_minutes || 60,
                            org_id: organization.id,
                            updatedAt: serverTimestamp()
                        };

                        const key = s.name.toLowerCase().trim();
                        const existingDocId = existingMap.get(key);
                        if (existingDocId) {
                            await updateDoc(doc(db, 'products_services', existingDocId), sData);
                        } else {
                            await addDoc(collection(db, 'products_services'), {
                                ...sData,
                                createdAt: serverTimestamp()
                            });
                        }
                    }
                    console.log(`[ServicesSync] Synced ${activeServices.length} active services to products_services`);
                } catch (syncErr) {
                    console.warn('[ServicesSync] Error syncing products_services:', syncErr);
                }
            }

            // Sync company profile changes into AI Phone Agent config (org_vapi_config)
            if (organization?.id) {
                try {
                    const { getDoc: fsGetDoc, setDoc: fsSetDoc } = await import('firebase/firestore');
                    const vapiRef = doc(db, 'org_vapi_config', organization.id);
                    const vapiSnap = await fsGetDoc(vapiRef);
                    const syncedName = (settings.businessName || settings.name || '').trim();
                    const syncedArea = (settings.serviceAreas || []).filter(Boolean).join(', ');
                    const fmtHour = (h: number) => {
                        const hr = h % 12 === 0 ? 12 : h % 12;
                        return `${hr}:00 ${h >= 12 ? 'p.m.' : 'a.m.'}`;
                    };
                    const syncedHours = `Mon-Fri ${fmtHour(settings.operatingHoursStart)} to ${fmtHour(settings.operatingHoursEnd)}`;
                    const syncedServices = (settings.servicesOffered || [])
                        .filter(s => s.active !== false && s.name?.trim())
                        .map(s => ({
                            name: s.name.trim(),
                            description: (s.description || s.name).trim(),
                            priceRange: s.unit_price ? `$${s.unit_price}` : ''
                        }));

                    if (!vapiSnap.exists()) {
                        await fsSetDoc(vapiRef, {
                            businessName: syncedName,
                            businessDescription: '',
                            greeting: `Thank you for calling ${syncedName || 'our company'}. How can I help you today? For example, I can schedule a service, get you a quote, change an appointment, or answer a question.`,
                            services: syncedServices,
                            faqs: [],
                            businessHours: syncedHours,
                            serviceArea: syncedArea,
                            specialInstructions: '',
                            voiceId: 'shimmer',
                            workflows: [
                                {
                                    id: 'default-request-quote',
                                    intent: 'Requesting quote',
                                    instructions: 'Ask for caller name, specific work needed, full service address, and preferred contact method (call, text, or email). Do NOT ask for availability on quote calls. Recap and let them know we will follow up with a quote.'
                                },
                                {
                                    id: 'default-schedule-service',
                                    intent: 'Schedule a service',
                                    instructions: 'Ask for caller name, specific problem or service needed, full service address, preferred contact method, and best days/times for service. Recap all details and confirm someone will reach out to schedule.'
                                },
                                {
                                    id: 'default-ask-question',
                                    intent: 'Asking a question',
                                    instructions: 'Answer directly using the business FAQs, hours, service area, and services catalog. If unknown, take their name and contact info for a callback.'
                                }
                            ],
                            forwardingPhoneNumber: '',
                            autoFollowUp: 'none',
                            status: 'active',
                            updatedAt: new Date().toISOString()
                        });
                    } else {
                        const existingVapi = vapiSnap.data() || {};
                        const prevOrgNames = [
                            (organization.name || '').trim().toLowerCase(),
                            ((organization as any).businessName || '').trim().toLowerCase(),
                            ((organization as any).settings?.businessName || '').trim().toLowerCase(),
                        ].filter(Boolean);
                        const prevIndustry = String((organization as any).settings?.industry || (organization as any).industry || (organization as any).businessProfile || '').trim().toLowerCase();
                        const nextIndustry = String(settings.industry || settings.businessType || '').trim().toLowerCase();
                        const industryChanged = Boolean(nextIndustry && prevIndustry && nextIndustry !== prevIndustry);
                        const existingNameLower = (existingVapi.businessName || '').trim().toLowerCase();
                        const updates: Record<string, any> = {};

                        if (syncedName && (!existingNameLower || prevOrgNames.includes(existingNameLower))) {
                            updates.businessName = syncedName;
                        }
                        if (syncedArea && (industryChanged || !existingVapi.serviceArea)) {
                            updates.serviceArea = syncedArea;
                        }
                        if (syncedHours && (industryChanged || !existingVapi.businessHours)) {
                            updates.businessHours = syncedHours;
                        }
                        if (syncedServices.length > 0 && (industryChanged || !Array.isArray(existingVapi.services) || existingVapi.services.every((s: any) => !s?.name?.trim()))) {
                            updates.services = syncedServices;
                        }
                        if (industryChanged) {
                            const industryLabel = settings.industry || settings.businessType;
                            const descLower = String(existingVapi.businessDescription || '').toLowerCase();
                            if (!existingVapi.businessDescription || (prevIndustry && !descLower.includes(industryLabel.toLowerCase()))) {
                                updates.businessDescription = `${syncedName || existingVapi.businessName || 'Our team'} provides ${industryLabel}${settings.businessType ? ` (${settings.businessType})` : ''} services.`;
                            }
                        }
                        if (Object.keys(updates).length > 0) {
                            updates.updatedAt = new Date().toISOString();
                            await fsSetDoc(vapiRef, updates, { merge: true });
                        }
                    }
                } catch (voiceSyncErr) {
                    console.warn('[VoiceConfigSync] Non-fatal sync warning:', voiceSyncErr);
                }
            }

            // Automatically dismiss configuration highlight alert and clear URL param
            if (highlightParam) {
                const newParams = new URLSearchParams(searchParams);
                newParams.delete('highlight');
                setSearchParams(newParams, { replace: true });
            }

            toast.success('Organization profile & service catalog saved!');
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 3000);
        } catch (err: any) {
            console.error('Error saving settings:', err);
            setError(err.message || 'Failed to save settings');
        } finally {
            setIsSaving(false);
        }
    };

    const getPlanBadge = () => {
        const colors = {
            trial: 'bg-amber-100 text-amber-800',
            individual: 'bg-blue-100 text-blue-800',
            small_business: 'bg-green-100 text-green-800',
            enterprise: 'bg-yellow-100 text-yellow-800'
        };

        return (
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${colors[plan] || colors.individual}`}>
                {plan === 'enterprise' && <Crown className="w-4 h-4 mr-1" />}
                {plan.replace('_', ' ').toUpperCase()}
            </span>
        );
    };

    const [isGeneratingServices, setIsGeneratingServices] = useState(false);
    const [forceOpenServicesSection, setForceOpenServicesSection] = useState(false);

    const handleClearIndustry = async () => {
        setSettings(prev => ({
            ...prev,
            industry: '',
            businessType: '',
            businessSubSpecialty: '',
        }));
        setSaveSuccess(false);
        if (organization?.id) {
            try {
                await updateDoc(doc(db, 'organizations', organization.id), {
                    industry: '',
                    businessType: '',
                    businessProfile: '',
                    'settings.industry': '',
                    'settings.businessType': '',
                    'settings.businessSubSpecialty': '',
                });
            } catch (e) {
                console.warn('Could not immediately clear industry fields in Firestore (will apply on Save):', e);
            }
        }
        toast.success('Business type cleared. Pick or type a new trade anytime.');
    };

    const handleSelectIndustry = async (sector: IndustrySector, specialty: IndustrySpecialty, isCustom = false) => {
        const sectorName = sector.name;
        const specialtyName = specialty.name;

        setSettings(prev => ({
            ...prev,
            industry: sectorName,
            businessType: specialtyName
        }));
        setSaveSuccess(false);

        // If specialty has pre-configured standard services in catalog, populate them immediately
        if (specialty.standardServices && specialty.standardServices.length > 0) {
            const mappedServices: CatalogServiceItem[] = specialty.standardServices.map(s => ({
                ...s,
                active: true
            }));

            const defaultInv = getDefaultInventorySettings(specialtyName || sectorName);

            setSettings(prev => ({
                ...prev,
                servicesOffered: mappedServices
            }));

            // Sync to Firestore organization doc immediately so Categories tab and Quote builders have defaults
            if (organization?.id) {
                try {
                    const orgRef = doc(db, 'organizations', organization.id);
                    await updateDoc(orgRef, {
                        'settings.industry': sectorName,
                        'settings.businessType': specialtyName,
                        'settings.servicesOffered': mappedServices,
                        'inventorySettings.workCategories': defaultInv.workCategories,
                        'inventorySettings.toolCategories': defaultInv.toolCategories,
                        'inventorySettings.materialCategories': defaultInv.materialCategories,
                    });
                } catch (e) {
                    console.error('Failed to sync trade defaults to organization doc', e);
                }
            }

            toast.success(`Loaded ${specialty.standardServices.length} operational service scopes & inventory categories for ${specialtyName}`);
            setForceOpenServicesSection(true);
            return;
        }

        // If custom or no preconfigured services, call AI / resilient fallback generator
        setForceOpenServicesSection(true);
        await generateServicesWithAI(specialtyName, sectorName);
    };

    const suggestRatesWithAI = async () => {
        setIsSuggestingRates(true);
        const toastId = toast.loading('AI is suggesting typical labor, markup, and trip rates...');
        try {
            const locStr = [
                settings.primaryServiceLocation?.city,
                settings.primaryServiceLocation?.state,
            ].filter(Boolean).join(', ');
            const autoFillFn = httpsCallable(functions, 'autoFillServicesAndRatesWithAI');
            const res = await autoFillFn({
                orgId: organization?.id,
                promptText: rateAiPrompt.trim(),
                serviceTypeFocus: 'service',
                businessName: settings.businessName || settings.name,
                industry: settings.industry,
                businessType: settings.businessType,
                location: locStr,
                currentRates: {
                    baseHourlyRate: settings.baseHourlyRate,
                    materialMarkup: settings.materialMarkup,
                    driveTimeCharge: settings.driveTimeCharge,
                },
            });
            const data = res.data as any;
            if (data?.rates) {
                setSettings(prev => ({
                    ...prev,
                    baseHourlyRate: Number(data.rates.baseHourlyRate) || prev.baseHourlyRate,
                    materialMarkup: Number(data.rates.materialMarkup ?? prev.materialMarkup),
                    driveTimeCharge: Number(data.rates.driveTimeCharge ?? prev.driveTimeCharge),
                }));
                setRateAiRationale(data.rates.rationale || '');
                setSaveSuccess(false);
                toast.success('AI filled suggested rates — review or adjust manually, then click Save.', { id: toastId });
            } else {
                toast.error('AI could not generate rate suggestions.', { id: toastId });
            }
        } catch (err: any) {
            console.error('[AI Rates] Failed to suggest rates:', err);
            toast.error(err?.message || 'Failed to suggest rates with AI.', { id: toastId });
        } finally {
            setIsSuggestingRates(false);
        }
    };

    const generateServicesWithAI = async (businessType: string, industry: string, refinementPrompt?: string) => {
        setIsGeneratingServices(true);
        const toastId = toast.loading(
            refinementPrompt
                ? `AI is refining trade service hierarchy based on your prompt...`
                : `AI is generating comprehensive trade service hierarchy for ${businessType}...`
        );

        try {
            const generateCompanyServicesWithAI = httpsCallable(functions, 'generateCompanyServicesWithAI');
            const res = await generateCompanyServicesWithAI({
                businessType,
                industry,
                refinementPrompt,
                currentServices: settings.servicesOffered
            });
            const data = res.data as any;

            if (data?.success && Array.isArray(data.services) && data.services.length > 0) {
                const newServices: CatalogServiceItem[] = data.services.map((s: any) => ({
                    ...s,
                    active: true
                }));

                const defaultInv = getDefaultInventorySettings(data.recommendedSpecialty || businessType || industry);

                setSettings(prev => ({
                    ...prev,
                    servicesOffered: newServices,
                    industry: data.recommendedIndustry || prev.industry,
                    businessType: data.recommendedSpecialty || prev.businessType
                }));

                if (organization?.id) {
                    try {
                        const orgRef = doc(db, 'organizations', organization.id);
                        await updateDoc(orgRef, {
                            'settings.industry': data.recommendedIndustry || industry,
                            'settings.businessType': data.recommendedSpecialty || businessType,
                            'settings.servicesOffered': newServices,
                            'inventorySettings.workCategories': defaultInv.workCategories,
                            'inventorySettings.toolCategories': defaultInv.toolCategories,
                            'inventorySettings.materialCategories': defaultInv.materialCategories,
                        });
                    } catch (e) {
                        console.error('Failed to sync AI trade defaults to organization doc', e);
                    }
                }

            toast.success(`Populated ${newServices.length} trade capabilities & categories!`, { id: toastId });
            setForceOpenServicesSection(true);
            } else {
                throw new Error('AI returned no services');
            }
        } catch (err: any) {
            console.warn('[AI Services] Fallback to local catalog:', err);
            const btLower = (businessType || '').toLowerCase();
            const indLower = (industry || '').toLowerCase();
            const matchedSector = BUILTIN_INDUSTRY_CATALOG.find(s =>
                (btLower && (s.name.toLowerCase().includes(btLower) || s.specialties.some(sp => sp.name.toLowerCase().includes(btLower) || sp.keywords.some(k => btLower.includes(k.toLowerCase()))))) ||
                (indLower && (s.name.toLowerCase().includes(indLower) || s.specialties.some(sp => sp.name.toLowerCase().includes(indLower))))
            );

            const matchedSpecialty = matchedSector?.specialties.find(sp =>
                btLower && (sp.name.toLowerCase().includes(btLower) || sp.keywords.some(k => btLower.includes(k.toLowerCase())))
            ) || matchedSector?.specialties[0];

            const fallbackServices = matchedSpecialty?.standardServices || [];
            if (fallbackServices.length > 0 && !refinementPrompt) {
                const mappedFallback: CatalogServiceItem[] = fallbackServices.map(s => ({
                    ...s,
                    active: true,
                    isFlatFee: Boolean(s.isFlatFee ?? (s.category === 'diagnostic' || s.category === 'maintenance' || (s.unit_price && s.unit_price > 0)))
                }));
                const defaultInv = getDefaultInventorySettings(matchedSpecialty?.name || businessType || matchedSector?.name || 'General');

                setSettings(prev => ({
                    ...prev,
                    industry: matchedSector?.name || prev.industry,
                    servicesOffered: mappedFallback
                }));

                if (organization?.id) {
                    try {
                        const orgRef = doc(db, 'organizations', organization.id);
                        await updateDoc(orgRef, {
                            ...(matchedSector?.name ? { 'settings.industry': matchedSector.name } : {}),
                            'settings.servicesOffered': mappedFallback,
                            'inventorySettings.workCategories': defaultInv.workCategories,
                            'inventorySettings.toolCategories': defaultInv.toolCategories,
                            'inventorySettings.materialCategories': defaultInv.materialCategories,
                        });
                    } catch (e) {
                        console.error('Failed to sync fallback defaults to organization doc', e);
                    }
                }

                toast.success(`Loaded standard trade capabilities for ${matchedSpecialty?.name || businessType || matchedSector?.name}`, { id: toastId });
                setForceOpenServicesSection(true);
            } else {
                toast.error('Could not auto-lookup services automatically. You can add scopes directly below in Section 4.', { id: toastId });
                setForceOpenServicesSection(true);
            }
        } finally {
            setIsGeneratingServices(false);
        }
    };

    interface SettingsTab { id: SettingsTabId; label: string; icon: typeof Building2; }

    const tabGroups: { label: string; tabs: SettingsTab[] }[] = [
        {
            label: 'Getting Started',
            tabs: [
                { id: 'onboarding', label: 'Setup Checklist', icon: Sparkles },
                { id: 'workflow', label: 'Workflow & Automation', icon: Workflow },
            ]
        },
        {
            label: 'Company',
            tabs: [
                { id: 'profile', label: 'Profile', icon: Building2 },
                { id: 'branding', label: 'Branding & Website', icon: Palette },
                { id: 'layout', label: 'Navigation & Layout', icon: LayoutGrid },
            ]
        },
        {
            label: 'Operations',
            tabs: [
                { id: 'modules', label: 'Active Modules', icon: Puzzle },
                { id: 'services', label: 'Services Catalog', icon: Briefcase },
                { id: 'scheduling', label: 'Scheduling Rules', icon: Calendar },
                { id: 'policies', label: 'Job & Quote Policies', icon: Shield },
                { id: 'trackers', label: 'Asset Trackers & Alerts', icon: Radio },
                { id: 'categories', label: 'Categories', icon: Tags },
            ]
        },
        {
            label: 'Financial',
            tabs: [
                { id: 'billing', label: 'Plan & Billing', icon: CreditCard },
                { id: 'financial', label: 'Rates, Taxes & Deposits', icon: DollarSign },
                { id: 'vendors', label: 'Vendors & Suppliers', icon: Box },
                { id: 'integrations', label: 'Integrations & Payments', icon: Globe },
            ]
        },
        {
            label: 'Communications',
            tabs: [
                { id: 'email', label: 'Email Settings', icon: Mail },
                { id: 'sms', label: 'Texting & SMS', icon: Smartphone },
                { id: 'voice', label: 'AI Voice Agent', icon: Bot },
                { id: 'followup', label: 'Follow-up Engine', icon: Clock },
                { id: 'legal', label: 'Legal & Terms', icon: ClipboardList },
            ]
        }
    ];

    // Flat tabs array for compatibility
    const tabs = tabGroups.flatMap(g => g.tabs);

    return (
        <div className="max-w-7xl mx-auto">
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900">Organization Settings</h1>
                <p className="text-gray-500 mt-1">All setup forms and company options organized into clean dropdown sections</p>
            </div>

            {/* Settings layout: vertical sidebar + content */}
            <div className="flex flex-col md:flex-row gap-6">
                {/* Left sidebar nav */}
                <nav className="hidden md:block w-56 flex-shrink-0" aria-label="Settings sections">
                    <div className="bg-white rounded-lg shadow-sm border border-gray-100 py-2 sticky top-20">
                        {tabGroups.map((group, gi) => (
                            <div key={group.label}>
                                {gi > 0 && <div className="border-t border-gray-100 my-1.5" />}
                                <div className="px-4 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">{group.label}</div>
                                {group.tabs.map((tab) => {
                                    const Icon = tab.icon;
                                    return (
                                        <button
                                            key={tab.id}
                                            onClick={() => setActiveTab(tab.id)}
                                            className={`w-full flex items-center gap-2.5 px-4 py-2 text-sm font-medium transition-colors rounded-none ${activeTab === tab.id
                                                ? 'bg-blue-50 text-blue-700 border-l-2 border-blue-600'
                                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900 border-l-2 border-transparent'
                                                }`}
                                        >
                                            <Icon className="w-4 h-4 flex-shrink-0" />
                                            {tab.label}
                                        </button>
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </nav>

                {/* Mobile: grouped dropdown selector */}
                <div className="md:hidden w-full">
                    <div className="bg-white rounded-xl shadow-xs border border-gray-200 p-3">
                        <SettingsSelectRow
                            id="mobile-settings-tab-select"
                            label="Settings Category"
                            value={activeTab}
                            onChange={(val) => setActiveTab(val as SettingsTabId)}
                            groups={tabGroups.map(g => ({
                                label: g.label,
                                options: g.tabs.map(t => ({ value: t.id, label: t.label })),
                            }))}
                        />
                    </div>
                </div>

                {/* Right content area */}
                <div className="flex-1 min-w-0">
                    <div className="bg-white rounded-lg shadow-sm overflow-visible">
                <div className="p-6">
                    {/* Guidance Banner when navigated via a configuration deep-link */}
                    {highlightParam && (
                        <div className={`mb-6 p-4 rounded-xl shadow-sm border-2 flex flex-wrap items-start justify-between gap-4 transition-all ${
                            (highlightParam === 'driveTimeCharge' || highlightParam === 'defaultDriveTime' || highlightParam === 'driveTime') && (settings.driveTimeCharge > 0 || (settings.defaultDriveTimeMinutes || 0) > 0)
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                                : 'bg-amber-50 border-amber-300 text-amber-950'
                        }`}>
                            <div className="flex items-start gap-3 max-w-2xl">
                                {(highlightParam === 'driveTimeCharge' || highlightParam === 'defaultDriveTime' || highlightParam === 'driveTime') && (settings.driveTimeCharge > 0 || (settings.defaultDriveTimeMinutes || 0) > 0) ? (
                                    <CheckCircle className="w-5 h-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                                ) : (
                                    <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0 animate-bounce" />
                                )}
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-sm font-bold">
                                            {(highlightParam === 'driveTimeCharge' || highlightParam === 'defaultDriveTime' || highlightParam === 'driveTime') && (settings.driveTimeCharge > 0 || (settings.defaultDriveTimeMinutes || 0) > 0)
                                                ? 'Changes Detected — Ready to Save'
                                                : 'Configuration Required'}
                                        </h3>
                                        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                                            (highlightParam === 'driveTimeCharge' || highlightParam === 'defaultDriveTime' || highlightParam === 'driveTime') && (settings.driveTimeCharge > 0 || (settings.defaultDriveTimeMinutes || 0) > 0)
                                                ? 'bg-emerald-200 text-emerald-900'
                                                : 'bg-amber-200 text-amber-900'
                                        }`}>
                                            {(highlightParam === 'driveTimeCharge' || highlightParam === 'defaultDriveTime' || highlightParam === 'driveTime') && (settings.driveTimeCharge > 0 || (settings.defaultDriveTimeMinutes || 0) > 0)
                                                ? 'Ready to Apply'
                                                : 'Action Needed'}
                                        </span>
                                    </div>
                                    <p className="text-xs mt-1 leading-relaxed opacity-90">
                                        {(highlightParam === 'driveTimeCharge' || highlightParam === 'defaultDriveTime' || highlightParam === 'driveTime') && "Configure your optional Default Drive Time (duration) and optional Drive Time Cost ($) below. Once configured and saved, this alert will dismiss and your settings will automatically prefill when creating new jobs and quotes."}
                                        {highlightParam === 'baseHourlyRate' && "Set your standard Labor Hourly Rate below. This is used by the AI quoting and job estimator to accurately compute labor costs."}
                                        {highlightParam === 'materialMarkup' && "Set your Default Material Markup percentage below. This markup is automatically applied to all parts and supplies added to customer jobs and proposals."}
                                        {highlightParam === 'operatingHours' && "Configure your company's operating hours and primary time zone below for proper calendar scheduling and technician booking availability."}
                                        {highlightParam === 'defaultTaxRate' && "Set your standard sales tax rate below so invoices and estimates calculate taxes accurately and comply with local regulations."}
                                        {highlightParam === 'upfrontPayment' && "Configure upfront deposit rules below to require customer payments before dispatching technicians."}
                                        {!['driveTimeCharge', 'defaultDriveTime', 'driveTime', 'baseHourlyRate', 'materialMarkup', 'operatingHours', 'defaultTaxRate', 'upfrontPayment'].includes(highlightParam) && `Complete configuration for ${highlightParam} below to ensure all features function properly.`}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 flex-shrink-0 self-center sm:self-auto">
                                <button
                                    type="button"
                                    onClick={handleSave}
                                    disabled={isSaving}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition disabled:opacity-50"
                                >
                                    {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                                    <span>Save & Apply</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const newParams = new URLSearchParams(searchParams);
                                        newParams.delete('highlight');
                                        setSearchParams(newParams, { replace: true });
                                    }}
                                    className="text-xs font-semibold text-gray-600 hover:text-gray-900 hover:bg-gray-100 px-2.5 py-1.5 rounded-md border border-gray-300 transition-colors"
                                >
                                    Dismiss
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Setup Checklist Tab */}
                    {activeTab === 'onboarding' && (
                        <div>
                            <OnboardingSetupGuide embedded />
                        </div>
                    )}

                    {/* Profile Tab */}
                    {activeTab === 'profile' && (
                        <div className="space-y-4">
                            {highlightParam === 'companyInfo' && (
                                <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 flex items-start justify-between gap-3 shadow-sm">
                                    <div className="flex items-start gap-3">
                                        <Sparkles className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                                        <div>
                                            <h4 className="font-bold text-amber-900 text-sm flex items-center gap-2">
                                                Setup Checklist: Company Profile, Service Locations &amp; Trade Capabilities
                                                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">
                                                    Action Needed
                                                </span>
                                            </h4>
                                            <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                                                Expand each dropdown section below to configure your legal brand, trade specialty, service areas, and standard service capabilities.
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleSave}
                                        disabled={isSaving}
                                        className="px-4 py-2 text-xs font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white shadow-sm flex-shrink-0 transition-colors"
                                    >
                                        {isSaving ? 'Saving...' : 'Save & Apply'}
                                    </button>
                                </div>
                            )}

                            <SettingsSectionAccordion
                                id="profile-section-brand"
                                title="1. Company Identification & Brand"
                                subtitle="Core legal entity name, customer-facing DBA name, and primary contact info"
                                summary={settings.dbaName || settings.name || 'Not configured'}
                                badge={getPlanBadge()}
                                icon={<Building2 className="w-5 h-5" />}
                                iconBgClassName="bg-indigo-50 text-indigo-600"
                                defaultOpen={true}
                                forceOpen={highlightParam === 'companyInfo'}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Organization / Legal Name *
                                        </label>
                                        <input
                                            type="text"
                                            value={settings.name}
                                            onChange={(e) => handleInputChange('name', e.target.value)}
                                            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-xs"
                                            placeholder="e.g. Island Flow Services LLC"
                                        />
                                        <p className="text-[11px] text-slate-400 mt-1">Legal entity name used for billing and contracts.</p>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            DBA / Public Brand Name
                                        </label>
                                        <input
                                            type="text"
                                            value={settings.dbaName}
                                            onChange={(e) => handleInputChange('dbaName', e.target.value)}
                                            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-xs"
                                            placeholder="e.g. Island Flow Plumbing"
                                        />
                                        <p className="text-[11px] text-slate-400 mt-1">Displayed to customers on quotes, portal, and SMS.</p>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Business Phone Number
                                        </label>
                                        <div className="relative">
                                            <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="tel"
                                                value={settings.phone}
                                                onChange={(e) => handleInputChange('phone', e.target.value)}
                                                className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-xs"
                                                placeholder="(808) 555-0199"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Customer Support Email
                                        </label>
                                        <div className="relative">
                                            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="email"
                                                value={settings.supportEmail}
                                                onChange={(e) => handleInputChange('supportEmail', e.target.value)}
                                                className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-xs"
                                                placeholder="service@islandflowplumbing.com"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Company Website URL
                                        </label>
                                        <div className="relative">
                                            <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="url"
                                                value={settings.websiteUrl}
                                                onChange={(e) => handleInputChange('websiteUrl', e.target.value)}
                                                className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white shadow-xs"
                                                placeholder="https://islandflowplumbing.com"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Organization ID
                                        </label>
                                        <input
                                            type="text"
                                            value={organization?.id || ''}
                                            disabled
                                            className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 text-slate-500 font-mono"
                                        />
                                        <p className="text-[11px] text-slate-400 mt-1">Unique platform tenant identifier</p>
                                    </div>
                                </div>
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="profile-section-industry"
                                title="2. Industry Trade & Business Specialty"
                                subtitle="Search or pick your trade to configure relevant services and AI scope boundaries"
                                summary={settings.businessType || settings.industry || 'Not selected'}
                                icon={<Briefcase className="w-5 h-5" />}
                                iconBgClassName="bg-purple-50 text-purple-600"
                                defaultOpen={false}
                                forceOpen={highlightParam === 'companyInfo'}
                            >
                                <div className="space-y-3">
                                    <label className="block text-xs font-semibold text-slate-700">
                                        Select Trade Sector &amp; Business Specialty
                                    </label>
                                    <IndustrySearchDropdown
                                        selectedSectorName={settings.industry}
                                        selectedSpecialtyName={settings.businessType}
                                        onSelect={handleSelectIndustry}
                                        onClear={handleClearIndustry}
                                        orgId={organization?.id}
                                    />
                                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1 flex-wrap gap-2">
                                        <span>
                                            Type any trade (e.g. &quot;Residential Plumbing&quot;, &quot;HVAC&quot;, &quot;Low Voltage Cabling&quot;) or clear to pick another.
                                        </span>
                                        <div className="flex items-center gap-3">
                                            {(settings.businessType || settings.industry) && (
                                                <button
                                                    type="button"
                                                    onClick={handleClearIndustry}
                                                    className="text-rose-600 hover:text-rose-800 font-medium inline-flex items-center gap-1"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                    Clear Business Type
                                                </button>
                                            )}
                                            {(settings.businessType || settings.industry) && (
                                                <button
                                                    type="button"
                                                    onClick={() => generateServicesWithAI(settings.businessType || settings.industry, settings.industry)}
                                                    disabled={isGeneratingServices}
                                                    className="text-indigo-600 hover:text-indigo-800 font-medium inline-flex items-center gap-1 disabled:opacity-50"
                                                >
                                                    {isGeneratingServices ? (
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                    ) : (
                                                        <Sparkles className="w-3.5 h-3.5" />
                                                    )}
                                                    Lookup / Populate Services for Trade
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="setting-field-address"
                                title="3. Service Locations & Dispatch Radius"
                                subtitle="Define headquarters starting address, covered cities, and dispatch radius"
                                summary={settings.primaryServiceLocation?.city
                                    ? `${settings.primaryServiceLocation.city}, ${settings.primaryServiceLocation.state || ''} • ${settings.serviceAreas?.length || 0} areas`
                                    : `${settings.serviceAreas?.length || 0} areas`}
                                icon={<MapPin className="w-5 h-5" />}
                                iconBgClassName="bg-emerald-50 text-emerald-600"
                                defaultOpen={false}
                                forceOpen={highlightParam === 'address' || highlightParam === 'companyInfo'}
                                highlighted={highlightParam === 'address'}
                            >
                                <ServiceLocationsManager
                                    primaryLocation={settings.primaryServiceLocation || {}}
                                    onPrimaryLocationChange={(loc) => handleInputChange('primaryServiceLocation', loc)}
                                    serviceAreas={settings.serviceAreas || []}
                                    onServiceAreasChange={(areas) => handleInputChange('serviceAreas', areas)}
                                />
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="profile-section-services"
                                title="4. Trade Capabilities & AI Service Scopes"
                                subtitle="Active capabilities synced into your catalog and used to ground AI estimates"
                                summary={`${(settings.servicesOffered || []).filter((s: any) => s.active !== false).length} active scopes`}
                                icon={<Wrench className="w-5 h-5" />}
                                iconBgClassName="bg-blue-50 text-blue-600"
                                defaultOpen={false}
                                forceOpen={forceOpenServicesSection}
                            >
                                <CompanyServicesManager
                                    services={settings.servicesOffered || []}
                                    onChange={(updated) => handleInputChange('servicesOffered', updated)}
                                    businessType={settings.businessType}
                                    industry={settings.industry}
                                    onRefineWithAI={async (prompt) => {
                                        await generateServicesWithAI(settings.businessType || settings.industry || 'Field Service', settings.industry || 'General', prompt);
                                    }}
                                    isGeneratingAI={isGeneratingServices}
                                />
                            </SettingsSectionAccordion>
                        </div>
                    )}

                    {/* Email Settings Tab */}
                    {activeTab === 'email' && (
                        <div className="space-y-4">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-xs">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Email Routing &amp; Automation</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Configure your service inbox (<span className="font-mono">{settings.emailPrefix || 'prefix'}@dispatch-box.com</span>), department aliases, inbound forwarding, auto-replies, and signature.
                                    </p>
                                </div>
                            </div>

                            <SettingsSectionAccordion
                                id="email-section-routing"
                                title="1. Service Email & Department Aliases"
                                subtitle="Outbound sender name and custom department @dispatch-box.com aliases"
                                summary={`${formatServiceEmailAddress(settings.emailPrefix) || 'unconfigured@dispatch-box.com'} • ${settings.emailAliases.length} aliases`}
                                icon={<Mail className="w-5 h-5" />}
                                iconBgClassName="bg-blue-50 text-blue-600"
                                defaultOpen={true}
                            >
                                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                                    <div className="text-sm text-blue-900 flex flex-wrap items-center gap-2 min-w-0">
                                        {settings.emailPrefix ? (
                                            <>
                                                <span className="font-medium text-blue-800">Service Email:</span>
                                                <code className="font-mono font-semibold text-blue-950 bg-white/80 px-2 py-0.5 rounded-md border border-blue-200 select-all">
                                                    {formatServiceEmailAddress(settings.emailPrefix)}
                                                </code>
                                            </>
                                        ) : (
                                            <span>No email prefix configured. Contact support to set up your service email.</span>
                                        )}
                                    </div>
                                    {settings.emailPrefix && (
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleCopyEmail(formatServiceEmailAddress(settings.emailPrefix))}
                                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                                                    copiedEmail === formatServiceEmailAddress(settings.emailPrefix)
                                                        ? 'bg-emerald-600 border-emerald-600 text-white'
                                                        : 'bg-white border-blue-300 text-blue-800 hover:bg-blue-600 hover:text-white hover:border-blue-600'
                                                }`}
                                                title="Copy full service email address"
                                            >
                                                {copiedEmail === formatServiceEmailAddress(settings.emailPrefix) ? (
                                                    <><Check className="w-3.5 h-3.5" /> Copied</>
                                                ) : (
                                                    <><Copy className="w-3.5 h-3.5" /> Copy</>
                                                )}
                                            </button>
                                            <a
                                                href={`mailto:${formatServiceEmailAddress(settings.emailPrefix)}?subject=${encodeURIComponent(`Test email to ${formatServiceEmailAddress(settings.emailPrefix)}`)}`}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-blue-200 text-blue-700 hover:bg-blue-100 transition-colors"
                                                title="Open your mail client to send a test email"
                                            >
                                                <Mail className="w-3.5 h-3.5" /> Test Email
                                            </a>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        From Name (Outbound Emails)
                                    </label>
                                    <input
                                        type="text"
                                        value={settings.fromName}
                                        onChange={(e) => handleInputChange('fromName', e.target.value)}
                                        className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                                        placeholder="ACME HVAC Support"
                                    />
                                </div>

                                <div className="pt-2 border-t border-slate-100">
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                        <label className="block text-xs font-semibold text-slate-700">Email Aliases</label>
                                        {settings.emailAliases.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const all = [
                                                        ...(settings.emailPrefix ? [formatServiceEmailAddress(settings.emailPrefix)] : []),
                                                        ...settings.emailAliases.map((a) => formatAliasEmailAddress(a, settings.emailPrefix)),
                                                    ].filter(Boolean);
                                                    void handleCopyEmail(all.join(', '));
                                                }}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold transition-colors"
                                                title="Copy primary email and all department aliases"
                                            >
                                                <Copy className="w-3 h-3" /> Copy All ({settings.emailAliases.length + (settings.emailPrefix ? 1 : 0)})
                                            </button>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500 mb-2.5">
                                        Department addresses routed to your inbox (<span className="font-mono">.{settings.emailPrefix || 'yourcompany'}@dispatch-box.com</span>). Click Copy or send a test email anytime.
                                    </p>

                                    {settings.emailAliases.length > 0 && (
                                        <div className="flex flex-wrap gap-2 mb-3">
                                            {settings.emailAliases.map((alias, i) => {
                                                const fullEmail = formatAliasEmailAddress(alias, settings.emailPrefix);
                                                const aliasLabel = extractAliasLabel(alias, settings.emailPrefix);
                                                const isCopied = copiedEmail === fullEmail;
                                                return (
                                                    <div
                                                        key={fullEmail || i}
                                                        className={`inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-xl border text-xs transition-colors ${
                                                            isCopied
                                                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                                                                : 'bg-indigo-50/70 border-indigo-200 text-indigo-900'
                                                        }`}
                                                    >
                                                        <code className="font-mono font-medium select-all cursor-text">{fullEmail}</code>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleCopyEmail(fullEmail)}
                                                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-semibold transition-colors ${
                                                                isCopied
                                                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                                                    : 'bg-white border-indigo-200 text-indigo-700 hover:bg-indigo-600 hover:text-white hover:border-indigo-600'
                                                            }`}
                                                            title={`Copy ${fullEmail}`}
                                                        >
                                                            {isCopied ? (
                                                                <><Check className="w-3 h-3" /> Copied</>
                                                            ) : (
                                                                <><Copy className="w-3 h-3" /> Copy</>
                                                            )}
                                                        </button>
                                                        <a
                                                            href={`mailto:${fullEmail}?subject=${encodeURIComponent(`Test email to ${aliasLabel || fullEmail}`)}`}
                                                            className="p-1 rounded-lg text-indigo-600 hover:bg-indigo-200/70 transition-colors"
                                                            title={`Send test email to ${fullEmail}`}
                                                        >
                                                            <Mail className="w-3.5 h-3.5" />
                                                        </a>
                                                        <button
                                                            type="button"
                                                            disabled={savingAliases}
                                                            onClick={() => persistEmailAliases(
                                                                settings.emailAliases.filter((_: string, idx: number) => idx !== i),
                                                                `Removed ${fullEmail}`
                                                            )}
                                                            className="p-1 rounded-lg text-indigo-400 hover:text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                                                            title={`Remove ${fullEmail}`}
                                                        >
                                                            <X className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}

                                    <div className="flex flex-wrap items-center gap-2">
                                        <div className="flex items-stretch flex-1 min-w-[260px] max-w-lg rounded-xl border border-slate-300 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-indigo-500">
                                            <input
                                                type="text"
                                                id="new-alias-input"
                                                value={newAliasInput}
                                                onChange={(e) => setNewAliasInput(e.target.value)}
                                                placeholder="e.g., support"
                                                className="flex-1 min-w-[110px] px-3.5 py-2 border-0 focus:outline-none text-sm font-mono bg-transparent"
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        handleAddAlias();
                                                    }
                                                }}
                                            />
                                            <span className="inline-flex items-center px-3 bg-slate-50 border-l border-slate-200 text-xs text-slate-500 font-mono whitespace-nowrap">
                                                .{settings.emailPrefix || 'yourcompany'}@dispatch-box.com
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={savingAliases}
                                            onClick={handleAddAlias}
                                            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50"
                                        >
                                            <Plus className="w-3.5 h-3.5" /> Add
                                        </button>
                                    </div>
                                    {(() => {
                                        const preview = buildStoredAliasEntry(newAliasInput, settings.emailPrefix);
                                        if (!preview) return null;
                                        return (
                                            <p className="text-[11px] text-slate-500 mt-1.5">
                                                New address:{' '}
                                                <code className="font-mono font-semibold text-indigo-700 select-all">
                                                    {preview.fullAddress}
                                                </code>
                                            </p>
                                        );
                                    })()}
                                </div>
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="email-section-forwarding"
                                title="2. Inbound Email Forwarding & Reply Proxy"
                                subtitle="Forward incoming emails to an external address and mask replies"
                                summary={settings.forwardingEnabled ? `Forward to ${settings.forwardTo || 'pending'}` : 'Disabled'}
                                icon={<AtSign className="w-5 h-5" />}
                                iconBgClassName="bg-indigo-50 text-indigo-600"
                                defaultOpen={false}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <SettingsBooleanSelect
                                        id="email-forwarding-enabled"
                                        label="Forward Inbound Emails"
                                        value={settings.forwardingEnabled}
                                        onChange={(val) => handleInputChange('forwardingEnabled', val)}
                                        trueLabel="Enabled — Forward non-spam inbound emails"
                                        falseLabel="Disabled — Keep in DispatchBox Inbox only"
                                        trueDescription="Forwards a copy of incoming messages to your personal inbox."
                                        falseDescription="All incoming emails stay strictly inside DispatchBox Email Inbox."
                                    />

                                    {settings.forwardingEnabled && (
                                        <SettingsBooleanSelect
                                            id="email-reply-proxy"
                                            label="Reply-As Proxy"
                                            value={settings.replyAsProxy}
                                            onChange={(val) => handleInputChange('replyAsProxy', val)}
                                            trueLabel="Enabled — Replies send via @dispatch-box.com"
                                            falseLabel="Disabled — Normal direct reply"
                                            trueDescription={`Shields your personal email by routing replies through ${settings.emailPrefix || 'service'}@dispatch-box.com.`}
                                        />
                                    )}
                                </div>

                                {settings.forwardingEnabled && (
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">Forward To Email</label>
                                        <input
                                            type="email"
                                            value={settings.forwardTo}
                                            onChange={(e) => handleInputChange('forwardTo', e.target.value)}
                                            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                                            placeholder="owner@acmeplumbing.com"
                                        />
                                    </div>
                                )}
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="email-section-autoreply"
                                title="3. Inbound Auto-Reply & Signature"
                                subtitle="Configure automatic acknowledgement replies and branded outgoing signature"
                                summary={`Auto-Reply: ${settings.autoReplyEnabled ? 'On' : 'Off'} • Signature: ${settings.emailSignatureEnabled ? 'On' : 'Off'}`}
                                icon={<CheckCircle className="w-5 h-5" />}
                                iconBgClassName="bg-emerald-50 text-emerald-600"
                                defaultOpen={false}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <SettingsBooleanSelect
                                        id="email-autoreply-enabled"
                                        label="Auto-Reply to Customer Emails"
                                        value={settings.autoReplyEnabled}
                                        onChange={(val) => handleInputChange('autoReplyEnabled', val)}
                                        trueLabel="Enabled — Send confirmation reply"
                                        falseLabel="Disabled — No automatic reply"
                                    />

                                    <SettingsBooleanSelect
                                        id="email-signature-enabled"
                                        label="Append Email Signature"
                                        value={settings.emailSignatureEnabled}
                                        onChange={(val) => handleInputChange('emailSignatureEnabled', val)}
                                        trueLabel="Enabled — Append branded signature"
                                        falseLabel="Disabled — No signature"
                                    />
                                </div>

                                {settings.autoReplyEnabled && (
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">Auto-Reply Template</label>
                                        <textarea
                                            value={settings.autoReplyTemplate}
                                            onChange={(e) => handleInputChange('autoReplyTemplate', e.target.value)}
                                            rows={3}
                                            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500"
                                            placeholder="Thank you for contacting us..."
                                        />
                                    </div>
                                )}

                                {settings.emailSignatureEnabled && (
                                    <div className="pt-2 border-t border-slate-100">
                                        <label className="block text-xs font-semibold text-slate-700 mb-2">Signature Builder</label>
                                        <EmailSignatureBuilder
                                            value={settings.emailSignature || ''}
                                            onChange={(val) => handleInputChange('emailSignature', val)}
                                            orgPrimaryColor={settings.primaryColor || '#4F46E5'}
                                            orgLogoUrl={settings.logoUrl || ''}
                                            orgName={settings.name || ''}
                                        />
                                    </div>
                                )}
                            </SettingsSectionAccordion>

                            <CustomDomainConnectPanel
                                orgId={organization?.id}
                                orgName={settings.name}
                                emailPrefix={settings.emailPrefix}
                                defaultOpen={false}
                            />
                        </div>
                    )}

                    {/* Branding Tab */}
                    {activeTab === 'branding' && (
                        <div className="space-y-6">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm mx-6 mt-6">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Branding & Customer Portal Website</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Customize your customer-facing appearance. Your colors, logo, and typography define the styling of your public portal, system-generated emails, and PDFs. The Website Builder below allows you to construct a custom homepage with widgets, social links, FAQs, and a booking portal.
                                    </p>
                                </div>
                            </div>
                            <WebsiteBuilder settings={settings} onChange={handleInputChange} />
                        </div>
                    )}

                    {/* Financial Settings Tab (Rates, Taxes & Deposits) */}
                    {activeTab === 'financial' && (
                        <div className="space-y-4">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-xs">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Rates, Taxes &amp; Deposits</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Configure hourly labor rates, material markups, travel fees, regional sales tax rules, and upfront deposit policies.
                                    </p>
                                </div>
                            </div>

                            {/* 1. Standard Rates, Markup & Drive Time */}
                            <SettingsSectionAccordion
                                id="setting-field-baseHourlyRate"
                                title="1. Labor Rate, Material Markup & Travel Fees"
                                subtitle="Default rates used by estimators and AI quotes for labor, parts markup, and trip charges"
                                summary={`$${settings.baseHourlyRate}/hr • ${settings.materialMarkup}% markup • $${settings.driveTimeCharge || 0} travel`}
                                icon={<DollarSign className="w-5 h-5" />}
                                iconBgClassName="bg-emerald-50 text-emerald-600"
                                defaultOpen={true}
                                forceOpen={['baseHourlyRate', 'materialMarkup', 'driveTimeCharge', 'defaultDriveTime', 'driveTime'].includes(highlightParam || '')}
                                highlighted={['baseHourlyRate', 'materialMarkup', 'driveTimeCharge', 'defaultDriveTime', 'driveTime'].includes(highlightParam || '')}
                            >
                                {/* Small AI Quick Auto-Fill Bar for Default Rates */}
                                <div className="bg-indigo-50/70 border border-indigo-200/80 rounded-xl p-3 space-y-2 mb-4">
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                        <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-900 shrink-0">
                                            <Sparkles className="w-4 h-4 text-indigo-600" />
                                            <span>AI Auto-Fill Rates:</span>
                                        </div>
                                        <input
                                            type="text"
                                            value={rateAiPrompt}
                                            onChange={(e) => setRateAiPrompt(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    suggestRatesWithAI();
                                                }
                                            }}
                                            placeholder={`Typical jobs for ${settings.businessType || settings.industry || 'your company'} (optional)...`}
                                            className="flex-1 px-3 py-1.5 text-xs border border-indigo-200 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                        />
                                        <button
                                            type="button"
                                            onClick={suggestRatesWithAI}
                                            disabled={isSuggestingRates}
                                            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
                                        >
                                            {isSuggestingRates ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                                            {isSuggestingRates ? 'Estimating...' : 'Suggest Rates'}
                                        </button>
                                    </div>
                                    {rateAiRationale && (
                                        <p className="text-[11px] text-indigo-800">{rateAiRationale} Edit any field below and click Save Changes.</p>
                                    )}
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="block text-xs font-semibold text-slate-800">Base Hourly Rate ($/hr)</label>
                                            {highlightParam === 'baseHourlyRate' && (
                                                <span className="text-[10px] font-bold text-amber-800 bg-amber-200 px-2 py-0.5 rounded-full uppercase">Required</span>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">$</span>
                                            <input
                                                type="number"
                                                value={settings.baseHourlyRate}
                                                onChange={(e) => handleInputChange('baseHourlyRate', parseFloat(e.target.value) || 0)}
                                                min="0"
                                                className="w-full px-4 py-2 pl-7 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                        <p className="text-xs text-slate-500 mt-1">Default hourly labor rate used for quotes and T&amp;M billing.</p>
                                    </div>

                                    <div id="setting-field-materialMarkup">
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="block text-xs font-semibold text-slate-800">Default Material Markup (%)</label>
                                            {highlightParam === 'materialMarkup' && (
                                                <span className="text-[10px] font-bold text-amber-800 bg-amber-200 px-2 py-0.5 rounded-full uppercase">Required</span>
                                            )}
                                        </div>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                value={settings.materialMarkup}
                                                onChange={(e) => handleInputChange('materialMarkup', parseFloat(e.target.value) || 0)}
                                                min="0"
                                                className="w-full px-4 py-2 pr-8 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
                                            />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">%</span>
                                        </div>
                                        <p className="text-xs text-slate-500 mt-1">Markup automatically added over supplier part costs.</p>
                                    </div>
                                </div>

                                <div id="setting-field-driveTimeCharge" className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <SettingsSelectRow
                                            id="fin-drive-time-preset"
                                            label="Default Drive Time Buffer (Optional)"
                                            value={[0, 15, 30, 45, 60].includes(settings.defaultDriveTimeMinutes || 0) ? String(settings.defaultDriveTimeMinutes || 0) : 'custom'}
                                            onChange={(val) => {
                                                if (val !== 'custom') handleInputChange('defaultDriveTimeMinutes', parseInt(val, 10));
                                            }}
                                            options={[
                                                { value: '0', label: 'None (0 minutes)', description: 'No fixed default transit buffer between jobs.' },
                                                { value: '15', label: '15 Minutes', description: 'Adds 15 minutes estimated travel buffer between appointments.' },
                                                { value: '30', label: '30 Minutes', description: 'Adds 30 minutes estimated travel buffer between appointments.' },
                                                { value: '45', label: '45 Minutes', description: 'Adds 45 minutes estimated travel buffer between appointments.' },
                                                { value: '60', label: '60 Minutes (1 Hour)', description: 'Adds 1 hour estimated travel buffer between appointments.' },
                                                ...([0, 15, 30, 45, 60].includes(settings.defaultDriveTimeMinutes || 0) ? [] : [{ value: 'custom', label: `Custom (${settings.defaultDriveTimeMinutes}m)` }]),
                                            ]}
                                        />
                                        <div className="mt-2 flex items-center gap-2">
                                            <span className="text-[11px] text-slate-500">Or exact mins:</span>
                                            <input
                                                type="number"
                                                value={settings.defaultDriveTimeMinutes || ''}
                                                onChange={(e) => handleInputChange('defaultDriveTimeMinutes', Math.max(0, parseInt(e.target.value, 10) || 0))}
                                                placeholder="0"
                                                min="0"
                                                step="5"
                                                className="w-24 px-2.5 py-1 border border-slate-300 rounded-lg text-xs"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <SettingsSelectRow
                                            id="fin-drive-charge-preset"
                                            label="Drive Time Cost / Travel Fee (Optional)"
                                            value={[0, 25, 35, 50, 75].includes(settings.driveTimeCharge || 0) ? String(settings.driveTimeCharge || 0) : 'custom'}
                                            onChange={(val) => {
                                                if (val !== 'custom') handleInputChange('driveTimeCharge', parseFloat(val));
                                            }}
                                            options={[
                                                { value: '0', label: 'No Travel Fee ($0.00)', description: 'No automatic trip or dispatch charge added to estimates.' },
                                                { value: '25', label: '$25.00 Flat Travel Fee', description: 'Adds a $25 trip recovery fee on quotes.' },
                                                { value: '35', label: '$35.00 Flat Travel Fee', description: 'Adds a $35 trip recovery fee on quotes.' },
                                                { value: '50', label: '$50.00 Flat Travel Fee', description: 'Adds a $50 trip recovery fee on quotes.' },
                                                { value: '75', label: '$75.00 Flat Travel Fee', description: 'Adds a $75 trip recovery fee on quotes.' },
                                                ...([0, 25, 35, 50, 75].includes(settings.driveTimeCharge || 0) ? [] : [{ value: 'custom', label: `Custom ($${settings.driveTimeCharge})` }]),
                                            ]}
                                        />
                                        <div className="mt-2 flex items-center gap-2">
                                            <span className="text-[11px] text-slate-500">Or exact fee ($):</span>
                                            <input
                                                type="number"
                                                value={settings.driveTimeCharge || ''}
                                                onChange={(e) => handleInputChange('driveTimeCharge', Math.max(0, parseFloat(e.target.value) || 0))}
                                                placeholder="0.00"
                                                min="0"
                                                step="5"
                                                className="w-24 px-2.5 py-1 border border-slate-300 rounded-lg text-xs"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {user?.site_admin && (
                                    <div className="pt-4 border-t border-slate-100 max-w-xs">
                                        <label className="block text-xs font-semibold text-slate-800 mb-1">
                                            Default Platform Fee (%)
                                        </label>
                                        <div className="relative">
                                            <input
                                                type="number"
                                                value={settings.defaultPlatformFeePercent || 0}
                                                onChange={(e) => handleInputChange('defaultPlatformFeePercent', parseFloat(e.target.value) || 0)}
                                                step="0.01"
                                                min="0"
                                                className="w-full px-3.5 py-2 pr-8 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
                                            />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">%</span>
                                        </div>
                                    </div>
                                )}
                            </SettingsSectionAccordion>

                            {/* 2. Sales Tax & Location-Based Tax Rates */}
                            <SettingsSectionAccordion
                                id="setting-field-defaultTaxRate"
                                title="2. Sales Tax & Location-Based Tax Rates"
                                subtitle="Fallback sales tax rate and region-specific tax overrides"
                                summary={`${settings.defaultTaxRate}% default • ${settings.serviceLocations?.length || 0} custom regions`}
                                icon={<MapPin className="w-5 h-5" />}
                                iconBgClassName="bg-indigo-50 text-indigo-600"
                                defaultOpen={false}
                                forceOpen={highlightParam === 'defaultTaxRate' || highlightParam === 'serviceLocations'}
                                highlighted={highlightParam === 'defaultTaxRate' || highlightParam === 'serviceLocations'}
                            >
                                <div className="max-w-xs">
                                    <label className="block text-xs font-semibold text-slate-800 mb-1">Default Sales Tax Rate (%)</label>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            value={settings.defaultTaxRate}
                                            onChange={(e) => handleInputChange('defaultTaxRate', parseFloat(e.target.value) || 0)}
                                            step="0.001"
                                            min="0"
                                            className="w-full px-3.5 py-2 pr-8 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500"
                                        />
                                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">%</span>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">Applied when a job address does not match a custom service region below.</p>
                                </div>

                                <div className="space-y-4 pt-4 border-t border-slate-100 max-w-4xl">
                                    <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
                                        <div className="px-4 py-3 bg-slate-100/50 border-b border-slate-200 flex items-center justify-between">
                                            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">Active Service Regions ({settings.serviceLocations?.length || 0})</span>
                                        </div>

                                        {(!settings.serviceLocations || settings.serviceLocations.length === 0) ? (
                                            <div className="p-6 text-center text-slate-500 text-sm">
                                                No location-specific tax rates configured yet. AI will auto-resolve typical tax rates for new areas using live tax lookups.
                                            </div>
                                        ) : (
                                            <div className="divide-y divide-slate-200">
                                                {settings.serviceLocations.map((loc) => {
                                                    const isEditing = editingLocId === loc.id;
                                                    return (
                                                        <div key={loc.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors">
                                                            {isEditing ? (
                                                                <div className="flex flex-1 flex-wrap items-center gap-3">
                                                                    <div className="flex-1 min-w-[120px]">
                                                                        <label className="block text-[10px] text-slate-500 mb-0.5">State/Area</label>
                                                                        <input
                                                                            type="text"
                                                                            value={editingLocState}
                                                                            onChange={(e) => setEditingLocState(e.target.value)}
                                                                            className="w-full text-sm px-3 py-1.5 border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
                                                                        />
                                                                    </div>
                                                                    <div className="flex-1 min-w-[140px]">
                                                                        <label className="block text-[10px] text-slate-500 mb-0.5">Tax Name</label>
                                                                        <input
                                                                            type="text"
                                                                            value={editingLocTaxName}
                                                                            onChange={(e) => setEditingLocTaxName(e.target.value)}
                                                                            className="w-full text-sm px-3 py-1.5 border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
                                                                        />
                                                                    </div>
                                                                    <div className="w-[100px]">
                                                                        <label className="block text-[10px] text-slate-500 mb-0.5">Rate (%)</label>
                                                                        <input
                                                                            type="number"
                                                                            value={editingLocTaxRate}
                                                                            onChange={(e) => setEditingLocTaxRate(parseFloat(e.target.value) || 0)}
                                                                            step="0.001"
                                                                            min="0"
                                                                            className="w-full text-sm px-3 py-1.5 border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 text-right"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div className="flex flex-1 items-center gap-3">
                                                                    <div className="w-10 h-10 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600 font-bold text-sm">
                                                                        {loc.state.substring(0, 2).toUpperCase()}
                                                                    </div>
                                                                    <div>
                                                                        <div className="text-sm font-semibold text-slate-800">{loc.state}</div>
                                                                        <div className="text-xs text-slate-500">{loc.taxName}</div>
                                                                    </div>
                                                                    <div className="ml-auto md:ml-8 font-bold text-slate-800 text-sm">
                                                                        {loc.taxRate}%
                                                                    </div>
                                                                </div>
                                                            )}

                                                            <div className="flex items-center gap-2 self-end md:self-auto">
                                                                {isEditing ? (
                                                                    <>
                                                                        <button
                                                                            type="button"
                                                                            onClick={handleSaveEditLocation}
                                                                            className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700"
                                                                        >
                                                                            <CheckCircle className="w-3.5 h-3.5" /> Save
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setEditingLocId(null)}
                                                                            className="px-3 py-1.5 bg-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-300"
                                                                        >
                                                                            Cancel
                                                                        </button>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleStartEditLocation(loc)}
                                                                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"
                                                                            title="Edit Location"
                                                                        >
                                                                            <Tags className="w-4 h-4" />
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleDeleteLocation(loc.id)}
                                                                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg"
                                                                            title="Delete Location"
                                                                        >
                                                                            <X className="w-4 h-4" />
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>

                                    <div className="bg-white border border-slate-200 rounded-xl p-4">
                                        <h4 className="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-1.5 font-sans">
                                            <Plus className="w-4 h-4 text-indigo-500" /> Add Custom Service Region
                                        </h4>
                                        <div className="flex flex-col sm:flex-row gap-3 items-end max-w-xl">
                                            <div className="flex-1 w-full">
                                                <label className="block text-xs font-medium text-slate-600 mb-1 font-sans">State / Area / Region Name</label>
                                                <input
                                                    type="text"
                                                    value={newLocState}
                                                    onChange={(e) => setNewLocState(e.target.value)}
                                                    disabled={loadingAI}
                                                    className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                                                    placeholder="e.g. Hawaii, California, HI, CA"
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' && newLocState.trim() && !loadingAI) {
                                                            e.preventDefault();
                                                            handleAddServiceLocation();
                                                        }
                                                    }}
                                                />
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleAddServiceLocation}
                                                disabled={loadingAI || !newLocState.trim()}
                                                className="w-full sm:w-auto px-5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-lg text-sm hover:from-indigo-700 hover:to-purple-700 disabled:opacity-45 flex items-center justify-center gap-2 h-[38px]"
                                            >
                                                {loadingAI ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing...</> : <><Plus className="w-4 h-4" /> Add Location</>}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </SettingsSectionAccordion>

                            {/* 3. Upfront Payment & Deposit Policy */}
                            <SettingsSectionAccordion
                                id="setting-field-upfrontPayment"
                                title="3. Upfront Payment & Deposit Policy"
                                subtitle="Require customers to fund a deposit before approved jobs can be scheduled"
                                summary={settings.upfrontPaymentEnabled
                                    ? `Enabled (${(settings.upfrontPaymentRules || []).length || 1} rule${(settings.upfrontPaymentRules || []).length === 1 ? '' : 's'} • ${settings.upfrontDepositPercent}% deposit)`
                                    : 'Disabled'}
                                icon={<Shield className="w-5 h-5" />}
                                iconBgClassName="bg-blue-50 text-blue-600"
                                defaultOpen={false}
                                forceOpen={highlightParam === 'upfrontPayment'}
                                highlighted={highlightParam === 'upfrontPayment'}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <SettingsBooleanSelect
                                        id="fin-upfront-enabled"
                                        label="Require Upfront Deposit"
                                        value={settings.upfrontPaymentEnabled}
                                        onChange={(val) => handleInputChange('upfrontPaymentEnabled', val)}
                                        trueLabel="Enabled — Collect deposit based on rules below"
                                        falseLabel="Disabled — Customers approve without upfront payment"
                                        trueDescription="Quotes display an 'Approve & Pay Deposit' checkout step via Stripe."
                                        falseDescription="Customers approve quotes with signature only; collect payment on completion."
                                    />

                                    {settings.upfrontPaymentEnabled && (
                                        <SettingsSelectRow
                                            id="fin-upfront-primary-rule"
                                            label="Deposit Trigger Rule"
                                            value={(settings.upfrontPaymentRules || []).length > 1
                                                ? 'multiple'
                                                : ((settings.upfrontPaymentRules || [])[0] || 'new_customers_only')}
                                            onChange={(val) => {
                                                if (val === 'multiple') {
                                                    if ((settings.upfrontPaymentRules || []).length < 2) {
                                                        handleInputChange('upfrontPaymentRules', ['new_customers_only', 'over_threshold']);
                                                    }
                                                } else {
                                                    handleInputChange('upfrontPaymentRules', [val]);
                                                }
                                            }}
                                            options={[
                                                { value: 'always', label: 'Always Require Deposit', description: 'Eliminates payment risk on every quote.' },
                                                { value: 'new_customers_only', label: 'New Customers Only (Recommended)', description: 'Protects against new-customer no-shows while staying frictionless for repeat clients.' },
                                                { value: 'over_threshold', label: 'Quotes Over $ Threshold', description: 'Collect deposit only on larger jobs exceeding your dollar limit.' },
                                                { value: 'materials_only', label: '100% of Materials / Parts Cost', description: 'Customer pays upfront for ordered parts and materials.' },
                                                { value: 'paid_estimate', label: 'Paid On-Site Estimate Fee', description: 'Charges a flat upfront evaluation fee deducted from final invoice.' },
                                                { value: 'multiple', label: 'Combine Multiple Rules (Custom Selection)', description: 'Combine multiple rules; highest matching deposit amount applies.' },
                                            ]}
                                        />
                                    )}
                                </div>

                                {settings.upfrontPaymentEnabled && (
                                    <div className="space-y-4 pt-3 border-t border-slate-100">
                                        {(settings.upfrontPaymentRules || []).length > 1 && (
                                            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-2">
                                                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide block">Combined Rules (Highest Deposit Wins)</span>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                                    {[
                                                        { id: 'always', label: 'Always Require Deposit' },
                                                        { id: 'new_customers_only', label: 'New Customers Only' },
                                                        { id: 'over_threshold', label: 'Quotes Over $ Threshold' },
                                                        { id: 'materials_only', label: '100% of Materials/Parts' },
                                                        { id: 'paid_estimate', label: 'Paid Estimate Fee' },
                                                    ].map(rule => {
                                                        const checked = (settings.upfrontPaymentRules || []).includes(rule.id);
                                                        return (
                                                            <label key={rule.id} className="flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={checked}
                                                                    onChange={() => {
                                                                        const curr = settings.upfrontPaymentRules || [];
                                                                        const next = checked ? curr.filter(r => r !== rule.id) : [...curr, rule.id];
                                                                        handleInputChange('upfrontPaymentRules', next);
                                                                    }}
                                                                    className="w-4 h-4 text-blue-600 rounded"
                                                                />
                                                                {rule.label}
                                                            </label>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            {(settings.upfrontPaymentRules || []).includes('over_threshold') && (
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 mb-1">Threshold Amount ($)</label>
                                                    <input
                                                        type="number"
                                                        value={settings.upfrontOverThreshold}
                                                        onChange={(e) => handleInputChange('upfrontOverThreshold', parseFloat(e.target.value) || 0)}
                                                        min="0"
                                                        step="50"
                                                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                                                    />
                                                </div>
                                            )}

                                            {(settings.upfrontPaymentRules || []).includes('paid_estimate') && (
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 mb-1">Paid Estimate Fee ($)</label>
                                                    <input
                                                        type="number"
                                                        value={settings.upfrontPaidEstimateAmount}
                                                        onChange={(e) => handleInputChange('upfrontPaidEstimateAmount', parseFloat(e.target.value) || 0)}
                                                        min="0"
                                                        step="5"
                                                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                                                    />
                                                </div>
                                            )}

                                            {(settings.upfrontPaymentRules || []).some(r => ['always', 'new_customers_only', 'over_threshold'].includes(r)) && (
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 mb-1">Default Deposit (%)</label>
                                                    <input
                                                        type="number"
                                                        value={settings.upfrontDepositPercent}
                                                        onChange={(e) => handleInputChange('upfrontDepositPercent', parseFloat(e.target.value) || 0)}
                                                        min="1"
                                                        max="100"
                                                        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                                                    />
                                                </div>
                                            )}
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Disclaimer</label>
                                            <textarea
                                                value={settings.upfrontDisclaimerText}
                                                onChange={(e) => handleInputChange('upfrontDisclaimerText', e.target.value)}
                                                rows={2}
                                                className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm"
                                                placeholder="This deposit is non-refundable..."
                                            />
                                        </div>
                                    </div>
                                )}
                            </SettingsSectionAccordion>
                        </div>
                    )}

                    {/* Job & Quote Policies Tab (Operations Governance) */}
                    {activeTab === 'policies' && (
                        <div className="space-y-4">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-xs">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Job, Quote &amp; Approval Policies</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Configure Quotes &amp; Jobs automation levels, on-site scope change re-approval thresholds, equipment billing behavior, and staff deletion permissions.
                                    </p>
                                </div>
                            </div>

                            {organization?.id && (
                                <SettingsSectionAccordion
                                    id="policies-section-automation"
                                    title="1. Quotes & Jobs Automation Levels (Auto-Saves)"
                                    subtitle="Control whether Quotes and Jobs run manually, AI-assisted, or fully automated"
                                    icon={<Sparkles className="w-5 h-5" />}
                                    iconBgClassName="bg-purple-100 text-purple-600"
                                    defaultOpen={true}
                                >
                                    <AutomationModesPanel
                                        orgId={organization.id}
                                        orgData={liveOrg || organization}
                                        sections={['quotes', 'jobs']}
                                    />
                                </SettingsSectionAccordion>
                            )}

                            <SettingsSectionAccordion
                                id="setting-field-scopeApprovalPolicy"
                                title="2. Scope Change Approval Policy"
                                subtitle="Define when on-site work additions require customer or dispatcher sign-off"
                                summary={`${settings.scopeApprovalPolicy.requireApproval} • Approver: ${settings.scopeApprovalPolicy.defaultApprover}`}
                                icon={<Shield className="w-5 h-5" />}
                                iconBgClassName="bg-indigo-100 text-indigo-600"
                                defaultOpen={false}
                                forceOpen={highlightParam === 'scopeApprovalPolicy'}
                                highlighted={highlightParam === 'scopeApprovalPolicy'}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <SettingsSelectRow
                                        id="policy-scope-trigger"
                                        label="When Does a Scope Change Require Approval?"
                                        value={settings.scopeApprovalPolicy.requireApproval}
                                        onChange={(val) => {
                                            setSettings(prev => ({
                                                ...prev,
                                                scopeApprovalPolicy: { ...prev.scopeApprovalPolicy, requireApproval: val as any },
                                            }));
                                            setSaveSuccess(false);
                                        }}
                                        options={[
                                            { value: 'threshold', label: 'Over Cost / Percentage Threshold', description: 'Re-approval required only when cost increases exceed your dollar or % threshold.' },
                                            { value: 'always', label: 'Always Require Approval', description: 'Every scope addition or modification requires formal signoff.' },
                                            { value: 'materials_only', label: 'When Materials Added', description: 'Labor edits are allowed; adding new parts requires signoff.' },
                                            { value: 'never', label: 'Pre-Authorized On-Site', description: 'Technicians are empowered to amend scope without prior signoff.' },
                                        ]}
                                    />

                                    <SettingsSelectRow
                                        id="policy-scope-approver"
                                        label="Default Approver for Scope Changes"
                                        value={settings.scopeApprovalPolicy.defaultApprover}
                                        onChange={(val) => {
                                            setSettings(prev => ({
                                                ...prev,
                                                scopeApprovalPolicy: { ...prev.scopeApprovalPolicy, defaultApprover: val as any },
                                            }));
                                            setSaveSuccess(false);
                                        }}
                                        options={[
                                            { value: 'both', label: 'Customer & Dispatcher (Two-tier signoff)', description: 'Both office/dispatcher and the customer must sign off.' },
                                            { value: 'customer', label: 'Customer Only (SMS, Email, or Portal)', description: 'Sends amendment directly to customer for signature.' },
                                            { value: 'dispatcher', label: 'Dispatcher Only (Internal review)', description: 'Internal dispatcher reviews without prompting the customer.' },
                                            { value: 'none', label: 'No Approval (Auto-authorized)', description: 'Amendments apply immediately.' },
                                        ]}
                                    />
                                </div>

                                {settings.scopeApprovalPolicy.requireApproval === 'threshold' && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Cost Threshold ($)</label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="25"
                                                value={settings.scopeApprovalPolicy.costThreshold}
                                                onChange={(e) => {
                                                    const val = parseFloat(e.target.value) || 0;
                                                    setSettings(prev => ({
                                                        ...prev,
                                                        scopeApprovalPolicy: { ...prev.scopeApprovalPolicy, costThreshold: val },
                                                    }));
                                                    setSaveSuccess(false);
                                                }}
                                                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Percentage Increase (%)</label>
                                            <input
                                                type="number"
                                                min="0"
                                                max="100"
                                                value={settings.scopeApprovalPolicy.percentageThreshold}
                                                onChange={(e) => {
                                                    const val = parseFloat(e.target.value) || 0;
                                                    setSettings(prev => ({
                                                        ...prev,
                                                        scopeApprovalPolicy: { ...prev.scopeApprovalPolicy, percentageThreshold: val },
                                                    }));
                                                    setSaveSuccess(false);
                                                }}
                                                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
                                            />
                                        </div>
                                    </div>
                                )}
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="setting-field-equipmentPolicy"
                                title="3. Equipment Quoting & Tool Procurement Policy"
                                subtitle="Control how tools and rentals appear on customer quotes vs internal purchase orders"
                                summary={settings.equipmentQuotePolicy === 'all' ? 'Bill All Equipment' : settings.equipmentQuotePolicy === 'internal_only' ? 'Internal Only' : 'One-Time / Rentals Only'}
                                icon={<Wrench className="w-5 h-5" />}
                                iconBgClassName="bg-amber-50 text-amber-600"
                                defaultOpen={false}
                                forceOpen={highlightParam === 'equipmentPolicy' || highlightParam === 'equipmentQuotePolicy'}
                                highlighted={highlightParam === 'equipmentPolicy' || highlightParam === 'equipmentQuotePolicy'}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <SettingsSelectRow
                                        id="policy-equipment-quoting"
                                        label="Default Equipment Quoting Behavior"
                                        value={settings.equipmentQuotePolicy || 'one_time_only'}
                                        onChange={(val) => handleInputChange('equipmentQuotePolicy', val)}
                                        options={[
                                            { value: 'one_time_only', label: 'One-Time / Rentals Only (Recommended)', description: 'Bills customers for disposable/job rentals while shop tools ($0) go to procurement.' },
                                            { value: 'all', label: 'Bill All Equipment (Full Pass-Through)', description: 'Every equipment item identified or added is billed to the customer.' },
                                            { value: 'internal_only', label: 'Internal Only ($0.00 / Company Absorbed)', description: 'Equipment never bills the customer; all needs route to procurement POs.' },
                                        ]}
                                    />

                                    <SettingsBooleanSelect
                                        id="policy-auto-queue-po"
                                        label="Auto-Queue Equipment in Procurement Backlog"
                                        value={settings.autoQueueEquipmentPO ?? true}
                                        onChange={(val) => handleInputChange('autoQueueEquipmentPO', val)}
                                        trueLabel="Enabled — Add to Purchase Orders > Backlog"
                                        falseLabel="Disabled — Manage tool orders manually"
                                        trueDescription="Surfaces required job tools automatically in Purchase Orders > Backlog."
                                    />
                                </div>
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="setting-field-deletePermissions"
                                title="4. Deletion & Audit Permissions"
                                subtitle="Authorize which staff roles may delete jobs and quotes (all deletions are audit-logged)"
                                summary={`Jobs: ${settings.deleteJobRoles?.includes('technician') ? 'All Staff' : settings.deleteJobRoles?.includes('dispatcher') ? 'Admin & Dispatch' : 'Admins Only'}`}
                                icon={<Trash2 className="w-5 h-5" />}
                                iconBgClassName="bg-red-50 text-red-600"
                                defaultOpen={false}
                                forceOpen={highlightParam === 'deletePermissions'}
                            >
                                {(() => {
                                    const toTier = (roles: string[] = []) => {
                                        const hasDisp = roles.includes('dispatcher');
                                        const hasTech = roles.includes('technician');
                                        if (hasDisp && hasTech) return 'all_staff';
                                        if (hasDisp) return 'admin_dispatcher';
                                        if (hasTech) return 'admin_tech';
                                        return 'admin_only';
                                    };
                                    const fromTier = (tier: string) => {
                                        if (tier === 'all_staff') return ['admin', 'owner', 'dispatcher', 'technician'];
                                        if (tier === 'admin_dispatcher') return ['admin', 'owner', 'dispatcher'];
                                        if (tier === 'admin_tech') return ['admin', 'owner', 'technician'];
                                        return ['admin', 'owner'];
                                    };
                                    const roleOptions = [
                                        { value: 'admin_only', label: 'Admins & Owners Only', description: 'Strict control — only organization owners and admins can delete records.' },
                                        { value: 'admin_dispatcher', label: 'Admins, Owners & Dispatchers', description: 'Dispatchers can clean up canceled or duplicate records alongside admins.' },
                                        { value: 'admin_tech', label: 'Admins, Owners & Technicians', description: 'Field techs can remove drafts they own; dispatchers restricted.' },
                                        { value: 'all_staff', label: 'All Internal Staff (Admins, Dispatchers & Techs)', description: 'All internal roles can delete records with full audit trail.' },
                                    ];
                                    return (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <SettingsSelectRow
                                                id="policy-delete-jobs"
                                                label="Who Can Delete Jobs?"
                                                value={toTier(settings.deleteJobRoles)}
                                                onChange={(val) => handleInputChange('deleteJobRoles', fromTier(val))}
                                                options={roleOptions}
                                            />
                                            <SettingsSelectRow
                                                id="policy-delete-quotes"
                                                label="Who Can Delete Quotes?"
                                                value={toTier(settings.deleteQuoteRoles)}
                                                onChange={(val) => handleInputChange('deleteQuoteRoles', fromTier(val))}
                                                options={roleOptions}
                                            />
                                        </div>
                                    );
                                })()}
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="setting-field-quoteCommunication"
                                title="5. Quote Display & Messaging Defaults"
                                subtitle="Control how labor and parts pricing appear on customer quote portals, emails, and SMS texts"
                                summary={`${QUOTE_PRESENTATION_MODE_OPTIONS.find(o => o.value === settings.defaultQuotePresentationMode)?.shortLabel || 'Detailed Line Items'} • ${settings.defaultQuoteMessageDetailMode === 'email_and_sms' ? 'Email & SMS Details' : settings.defaultQuoteMessageDetailMode === 'email_only' ? 'Email Details' : settings.defaultQuoteMessageDetailMode === 'sms_only' ? 'SMS Details' : 'Link Only'}`}
                                icon={<FileText className="w-5 h-5" />}
                                iconBgClassName="bg-blue-50 text-blue-600"
                                defaultOpen={false}
                                forceOpen={highlightParam === 'quoteCommunication' || highlightParam === 'defaultQuotePresentationMode'}
                                highlighted={highlightParam === 'quoteCommunication' || highlightParam === 'defaultQuotePresentationMode'}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <SettingsSelectRow
                                        id="policy-quote-presentation-mode"
                                        label="Default Quote Presentation Mode"
                                        value={settings.defaultQuotePresentationMode || 'detailed'}
                                        onChange={(val) => handleInputChange('defaultQuotePresentationMode', val)}
                                        options={QUOTE_PRESENTATION_MODE_OPTIONS.map(opt => ({
                                            value: opt.value,
                                            label: opt.label,
                                            description: opt.description,
                                        }))}
                                    />

                                    <SettingsSelectRow
                                        id="policy-quote-message-detail-mode"
                                        label="Default Text & Email Quote Details"
                                        value={settings.defaultQuoteMessageDetailMode || 'link_only'}
                                        onChange={(val) => handleInputChange('defaultQuoteMessageDetailMode', val)}
                                        options={QUOTE_MESSAGE_DETAIL_OPTIONS.map(opt => ({
                                            value: opt.value,
                                            label: opt.label,
                                            description: opt.description,
                                        }))}
                                    />
                                </div>
                            </SettingsSectionAccordion>
                        </div>
                    )}

                    {/* Legal & Terms Tab */}
                    {activeTab === 'legal' && (
                        <LegalTermsTab
                            settings={settings}
                            setSettings={setSettings}
                            setSaveSuccess={setSaveSuccess}
                            organizationId={organization?.id}
                        />
                    )}

                    {/* Billing Tab */}
                    {activeTab === 'billing' && (
                        <div className="space-y-6">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Plan Subscription & Billing</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Manage your subscription status, view trial metrics, and review active billing integrations. Upgrading unlocks premium features, additional team seats, AI phone agents, and raises catalog limits.
                                    </p>
                                </div>
                            </div>
                            <div>
                                <h2 className="text-lg font-semibold text-gray-900 mb-4">Plan & Billing</h2>

                                <div className="bg-gradient-to-br from-blue-50 to-amber-50 border border-blue-200 rounded-lg p-6 mb-6">
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <h3 className="text-xl font-bold text-gray-900">Current Plan</h3>
                                            <div className="flex items-center gap-3 mt-2">
                                                {getPlanBadge()}
                                                {organization?.maxTechs && (
                                                    <span className="text-sm text-gray-600 flex items-center gap-1">
                                                        <Users className="w-4 h-4" />
                                                        Up to {organization.maxTechs} technicians
                                                    </span>
                                                )}
                                            </div>
                                            {plan === 'trial' && (
                                                <p className="text-sm text-gray-600 mt-2">
                                                    Trial expires in {getDaysUntilTrialExpires()} days
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="grid md:grid-cols-2 gap-4">
                                    {/* Individual Plan Card */}
                                    <div className={`border-2 rounded-lg p-5 ${plan === 'individual' ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}>
                                        <h3 className="font-bold text-lg">Individual</h3>
                                        <p className="text-sm text-gray-600 mt-1">For solo technicians</p>
                                        <ul className="mt-4 space-y-2 text-sm">
                                            <li className="flex items-start gap-2">
                                                <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                                Ticket management
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                                Customer database
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                                Invoicing
                                            </li>
                                        </ul>
                                        {plan !== 'individual' && (
                                            <button className="mt-4 w-full px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition">
                                                Downgrade
                                            </button>
                                        )}
                                    </div>

                                    {/* Small Business Card */}
                                    <div className={`border-2 rounded-lg p-5 ${plan === 'small_business' ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}>
                                        <div className="flex items-center gap-2">
                                            <h3 className="font-bold text-lg">Small Business</h3>
                                            <span className="px-2 py-0.5 bg-green-100 text-green-800 text-xs font-semibold rounded">POPULAR</span>
                                        </div>
                                        <p className="text-sm text-gray-600 mt-1">For teams of 2-5</p>
                                        <ul className="mt-4 space-y-2 text-sm">
                                            <li className="flex items-start gap-2">
                                                <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                                Everything in Individual
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                                Team management
                                            </li>
                                            <li className="flex items-start gap-2">
                                                <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                                Dispatcher console
                                            </li>
                                        </ul>
                                        {plan === 'individual' && (
                                            <button className="mt-4 w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition">
                                                Upgrade
                                            </button>
                                        )}
                                    </div>

                                    {/* Enterprise Card */}
                                    <div className={`border-2 rounded-lg p-5 md:col-span-2 ${plan === 'enterprise' ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}>
                                        <div className="flex items-center gap-2">
                                            <Crown className="w-5 h-5 text-yellow-600" />
                                            <h3 className="font-bold text-lg">Enterprise</h3>
                                        </div>
                                        <p className="text-sm text-gray-600 mt-1">For larger organizations</p>
                                        <div className="grid md:grid-cols-2 gap-4 mt-4">
                                            <ul className="space-y-2 text-sm">
                                                <li className="flex items-start gap-2">
                                                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                                    Everything in Small Business
                                                </li>
                                                <li className="flex items-start gap-2">
                                                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                                    Unlimited technicians
                                                </li>
                                            </ul>
                                            <ul className="space-y-2 text-sm">
                                                <li className="flex items-start gap-2">
                                                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                                    Advanced analytics
                                                </li>
                                                <li className="flex items-start gap-2">
                                                    <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
                                                    Custom integrations
                                                </li>
                                            </ul>
                                        </div>
                                        {plan !== 'enterprise' && (
                                            <button className="mt-4 px-6 py-2 bg-gradient-to-r from-blue-600 to-amber-600 text-white rounded-lg hover:from-blue-700 hover:to-amber-700 transition">
                                                Contact Sales
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Active Modules Tab */}
                    {activeTab === 'modules' && (
                        <div className="space-y-4">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-xs">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Active Modules &amp; Feature Visibility</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Enable or disable application modules and sub-features below. For Dispatch Mode and Appointment Confirmations, use <strong>Operations → Scheduling Rules</strong>.
                                    </p>
                                </div>
                            </div>

                            <SettingsSectionAccordion
                                id="modules-section-comms"
                                title="1. Communications Hub Modules"
                                subtitle="Email client, texting log, AI phone receptionist, and follow-up engine"
                                summary={settings.moduleComms ? 'Enabled' : 'Disabled'}
                                icon={<Mail className="w-5 h-5" />}
                                iconBgClassName="bg-blue-50 text-blue-600"
                                defaultOpen={true}
                            >
                                <SettingsBooleanSelect
                                    id="module-comms-master"
                                    label="Communications Hub Suite"
                                    value={settings.moduleComms}
                                    onChange={(val) => handleModuleToggle('moduleComms', val)}
                                    trueLabel="Enabled — Show Communications features"
                                    falseLabel="Disabled — Hide all Communications modules"
                                />

                                {settings.moduleComms && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                                        <SettingsBooleanSelect
                                            id="module-email"
                                            label="Email Client"
                                            value={settings.moduleEmail}
                                            onChange={(val) => handleModuleToggle('moduleEmail', val)}
                                        />
                                        <SettingsBooleanSelect
                                            id="module-sms"
                                            label="Texting & SMS Log"
                                            value={settings.moduleSms}
                                            onChange={(val) => handleModuleToggle('moduleSms', val)}
                                        />
                                        <SettingsBooleanSelect
                                            id="module-voice"
                                            label="AI Voice Receptionist"
                                            value={settings.moduleVoiceAgent}
                                            onChange={(val) => handleModuleToggle('moduleVoiceAgent', val)}
                                        />
                                        <SettingsBooleanSelect
                                            id="module-followup"
                                            label="Automated Follow-up Engine"
                                            value={settings.moduleFollowup ?? true}
                                            onChange={(val) => handleModuleToggle('moduleFollowup', val)}
                                        />
                                    </div>
                                )}
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="modules-section-financial"
                                title="2. Invoicing & Estimates Modules"
                                subtitle="Customer quotes/proposals and online card-collectable invoices"
                                summary={settings.moduleFinancial ? 'Enabled' : 'Disabled'}
                                icon={<DollarSign className="w-5 h-5" />}
                                iconBgClassName="bg-indigo-50 text-indigo-600"
                                defaultOpen={false}
                            >
                                <SettingsBooleanSelect
                                    id="module-financial-master"
                                    label="Invoicing & Estimates Suite"
                                    value={settings.moduleFinancial}
                                    onChange={(val) => handleModuleToggle('moduleFinancial', val)}
                                    trueLabel="Enabled — Enable billing & estimates"
                                    falseLabel="Disabled — Hide billing & estimates"
                                />

                                {settings.moduleFinancial && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                                        <SettingsBooleanSelect
                                            id="module-quotes"
                                            label="Proposals & Estimates"
                                            value={settings.moduleQuotes}
                                            onChange={(val) => handleModuleToggle('moduleQuotes', val)}
                                        />
                                        <SettingsBooleanSelect
                                            id="module-invoices"
                                            label="Digital Invoicing"
                                            value={settings.moduleInvoices}
                                            onChange={(val) => handleModuleToggle('moduleInvoices', val)}
                                        />
                                    </div>
                                )}
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="modules-section-inventory"
                                title="3. Inventory, Warehousing & Purchase Orders"
                                subtitle="Materials stock levels, tools fleet audit, job prep staging, receiving, bins, and vendor POs"
                                summary={settings.moduleInventory ? 'Inventory On' : 'Inventory Off'}
                                icon={<Box className="w-5 h-5" />}
                                iconBgClassName="bg-teal-50 text-teal-600"
                                defaultOpen={false}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <SettingsBooleanSelect
                                        id="module-inventory-master"
                                        label="Inventory Tracking Suite"
                                        value={settings.moduleInventory}
                                        onChange={(val) => handleModuleToggle('moduleInventory', val)}
                                    />
                                    <SettingsBooleanSelect
                                        id="module-po"
                                        label="Purchase Orders & Procurement"
                                        value={settings.modulePurchaseOrders}
                                        onChange={(val) => handleModuleToggle('modulePurchaseOrders', val)}
                                    />
                                </div>

                                {settings.moduleInventory && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
                                        <SettingsBooleanSelect
                                            id="module-materials"
                                            label="Materials & Parts Catalog"
                                            value={settings.moduleMaterials}
                                            onChange={(val) => handleModuleToggle('moduleMaterials', val)}
                                        />
                                        <SettingsBooleanSelect
                                            id="module-tools"
                                            label="Tool Fleet Audit"
                                            value={settings.moduleTools}
                                            onChange={(val) => handleModuleToggle('moduleTools', val)}
                                        />
                                        <SettingsBooleanSelect
                                            id="module-parts-prep"
                                            label="Parts & Prep Hub"
                                            value={settings.modulePartsPrep ?? true}
                                            onChange={(val) => handleModuleToggle('modulePartsPrep', val)}
                                        />
                                        <SettingsBooleanSelect
                                            id="module-receiving"
                                            label="Receiving & PO Inspection"
                                            value={settings.moduleReceiving ?? true}
                                            onChange={(val) => handleModuleToggle('moduleReceiving', val)}
                                        />
                                        <SettingsBooleanSelect
                                            id="module-warehousing"
                                            label="Warehousing & Bin Locations"
                                            value={settings.moduleWarehousing ?? true}
                                            onChange={(val) => handleModuleToggle('moduleWarehousing', val)}
                                        />
                                    </div>
                                )}
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="modules-section-operations"
                                title="4. Dispatch Views & Asset Trackers"
                                subtitle="Kanban board, multi-view calendar, dispatcher GPS map, and BLE/GPS tracker telemetry"
                                summary={`${[settings.moduleKanban && 'Kanban', settings.moduleCalendar && 'Calendar', settings.moduleDispatch && 'Map', (settings.moduleTrackers !== false) && 'Trackers'].filter(Boolean).length} enabled`}
                                icon={<Kanban className="w-5 h-5" />}
                                iconBgClassName="bg-emerald-50 text-emerald-600"
                                defaultOpen={false}
                            >
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <SettingsBooleanSelect
                                        id="module-kanban"
                                        label="Kanban Board"
                                        value={settings.moduleKanban}
                                        onChange={(val) => handleModuleToggle('moduleKanban', val)}
                                    />
                                    <SettingsBooleanSelect
                                        id="module-calendar"
                                        label="Interactive Calendar"
                                        value={settings.moduleCalendar}
                                        onChange={(val) => handleModuleToggle('moduleCalendar', val)}
                                    />
                                    <SettingsBooleanSelect
                                        id="module-dispatch"
                                        label="Dispatcher Map & GPS"
                                        value={settings.moduleDispatch}
                                        onChange={(val) => handleModuleToggle('moduleDispatch', val)}
                                    />
                                    <SettingsBooleanSelect
                                        id="module-trackers"
                                        label="Asset Trackers & Telemetry (IoT / BLE)"
                                        value={settings.moduleTrackers !== false}
                                        onChange={(val) => handleInputChange('moduleTrackers', val)}
                                    />
                                </div>
                            </SettingsSectionAccordion>
                        </div>
                    )}

                    {/* Vendors Tab */}
                    {activeTab === 'vendors' && (
                        <div className="space-y-4">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-xs">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Vendors & Sourcing Strategy Center</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Configure vendor accounts and set intelligent materials sourcing priorities tailored to different job situations (Emergency Callouts, Standard Visits, Bulk Restocking, or Warranty Work).
                                    </p>
                                </div>
                            </div>

                            <SettingsSectionAccordion
                                id="vendors-section-sourcing-matrix"
                                title="1. Procurement & Situation Sourcing Matrix"
                                subtitle="Automatically select the optimal vendor & location depending on the job situation."
                                icon={<Package className="w-4 h-4" />}
                                badge="Situation-Aware"
                                summary={`Default: ${settings.defaultSourcingStrategy || 'total_visit_cost'}`}
                                defaultOpen={true}
                            >
                                <div className="space-y-3">
                                    <SettingsSelectRow
                                        id="vendor-rule-emergency"
                                        label="🚨 Emergency & Urgent Callouts"
                                        help="High priority dispatch where technician downtime costs more than parts."
                                        value={settings.situationRules?.emergency || 'urgent_local_availability'}
                                        onChange={(val) => handleInputChange('situationRules', { ...settings.situationRules, emergency: val })}
                                        options={[
                                            { value: 'urgent_local_availability', label: 'Urgent Issue / Emergency Local Stock (Instant Pickup)' },
                                            { value: 'local_availability', label: 'Local Counter Availability' },
                                            { value: 'fastest_shipping', label: 'Fastest Shipping' },
                                            { value: 'total_visit_cost', label: 'Total Visit Cost' },
                                        ]}
                                    />

                                    <SettingsSelectRow
                                        id="vendor-rule-standard"
                                        label="🛠️ Standard Service Visits"
                                        help="Routine repair or maintenance jobs scheduled in advance."
                                        value={settings.situationRules?.standard || 'total_visit_cost'}
                                        onChange={(val) => handleInputChange('situationRules', { ...settings.situationRules, standard: val })}
                                        options={[
                                            { value: 'total_visit_cost', label: 'Total Visit Cost (Bundled Single Supplier)' },
                                            { value: 'optimal', label: 'Optimal Balanced Pick' },
                                            { value: 'lowest_cost', label: 'Lowest Unit Price' },
                                            { value: 'preferred_vendor', label: 'Preferred Vendor First' },
                                        ]}
                                    />

                                    <SettingsSelectRow
                                        id="vendor-rule-bulk"
                                        label="📦 Bulk Stock Replenishment"
                                        help="Restocking truck or warehouse inventory in advance."
                                        value={settings.situationRules?.bulk_restock || 'lowest_cost'}
                                        onChange={(val) => handleInputChange('situationRules', { ...settings.situationRules, bulk_restock: val })}
                                        options={[
                                            { value: 'lowest_cost', label: 'Lowest Unit Price (Commodity Sourcing)' },
                                            { value: 'best_value', label: 'Best Value (Lowest Cost Per Unit)' },
                                            { value: 'preferred_vendor', label: 'Preferred Vendor Only' },
                                        ]}
                                    />

                                    <SettingsSelectRow
                                        id="vendor-rule-quality"
                                        label="🏆 High-Quality / Warranty Work"
                                        help="Critical installations where preventing warranty callbacks is key."
                                        value={settings.situationRules?.high_quality || 'highest_quality'}
                                        onChange={(val) => handleInputChange('situationRules', { ...settings.situationRules, high_quality: val })}
                                        options={[
                                            { value: 'highest_quality', label: 'Highest Quality / Longest Lasting' },
                                            { value: 'preferred_vendor', label: 'Preferred Vendor Only' },
                                            { value: 'optimal', label: 'Optimal Balanced Pick' },
                                        ]}
                                    />

                                    <SettingsSelectRow
                                        id="vendor-default-strategy"
                                        label="Global Default Strategy"
                                        help="Fallback strategy used when no specific situation rule matches."
                                        value={settings.defaultSourcingStrategy || 'total_visit_cost'}
                                        onChange={(val) => handleInputChange('defaultSourcingStrategy', val)}
                                        options={[
                                            { value: 'optimal', label: 'Optimal (Balanced Pick)' },
                                            { value: 'total_visit_cost', label: 'Total Visit Cost Optimization' },
                                            { value: 'local_availability', label: 'Local Parts Availability' },
                                            { value: 'urgent_local_availability', label: 'Urgent Issue / Emergency Stock' },
                                            { value: 'lowest_cost', label: 'Lowest Cost' },
                                            { value: 'fastest_shipping', label: 'Fastest Shipping' },
                                            { value: 'highest_quality', label: 'Highest Quality / Durability' },
                                            { value: 'preferred_vendor', label: 'Preferred Vendor Only' },
                                        ]}
                                    />

                                    <SettingsSelectRow
                                        id="vendor-fallback-id"
                                        label="Default Fallback Vendor"
                                        help="Primary supplier chosen if multiple vendors tie on score or availability."
                                        value={settings.defaultVendorId || ''}
                                        onChange={(val) => handleInputChange('defaultVendorId', val)}
                                        options={[
                                            { value: '', label: '— No default fallback vendor —' },
                                            ...orgVendors.filter(v => v.active !== false).map(v => ({
                                                value: v.id,
                                                label: v.name,
                                            })),
                                        ]}
                                    />
                                </div>
                            </SettingsSectionAccordion>

                            <SettingsSectionAccordion
                                id="vendors-section-directory"
                                title="2. Vendor Directory & Catalog Links"
                                subtitle="Add, edit, or deactivate approved parts suppliers and preferred accounts."
                                icon={<Building2 className="w-4 h-4" />}
                                summary={`${orgVendors.filter(v => v.active !== false).length} active vendor(s)`}
                                defaultOpen={false}
                            >
                                <div className="h-[600px]">
                                    <ManageVendorsModal isEmbedded />
                                </div>
                            </SettingsSectionAccordion>
                        </div>
                    )}

                    {/* Categories Tab */}
                    {activeTab === 'categories' && (
                        <div className="space-y-6">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Categories of Work & Inventory Manager</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Customize categories of work scopes, truck equipment, and parts/materials. Auto-filled based on your trade specialty so AI estimates, tech dispatch, and inventory stay organized.
                                    </p>
                                </div>
                            </div>
                            <InventoryCategoriesManager />
                        </div>
                    )}

                    {/* Follow-up Engine Tab */}
                    {activeTab === 'followup' && (
                        <div className="space-y-4">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-xs">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Follow-Up Engine &amp; Automated Outreach</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Control the overall automation level for Follow-Ups &amp; Reminders first, then configure trigger rules and monitor pending customer follow-ups.
                                    </p>
                                </div>
                            </div>
                            {organization?.id && (
                                <SettingsSectionAccordion
                                    id="followup-section-automation"
                                    title="1. Follow-Ups & Reminders Automation Level (Auto-Saves)"
                                    subtitle="Choose Fully Manual, Partially Automated (reminders only), or Fully Automated"
                                    icon={<Clock className="w-5 h-5" />}
                                    iconBgClassName="bg-emerald-50 text-emerald-600"
                                    defaultOpen={true}
                                >
                                    <AutomationModesPanel
                                        orgId={organization.id}
                                        orgData={liveOrg || organization}
                                        sections={['followUps']}
                                    />
                                </SettingsSectionAccordion>
                            )}
                            <FollowUpEngineSettings />
                        </div>
                    )}

                    {/* Workflow Setup Tab */}
                    {activeTab === 'workflow' && <WorkflowSetup />}

                    {/* Scheduling Rules Tab */}
                    {activeTab === 'scheduling' && (
                        <SchedulingRules isEmbedded highlightParam={highlightParam} />
                    )}

                    {/* Services Catalog Tab */}
                    {activeTab === 'services' && (
                        <div className="space-y-6">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Services & Standard Products Catalog</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Configure billable labor services, diagnostic fees, and standard installation materials. These line items are instantly selectable when creating jobs, customer estimates, and AI auto-quotes.
                                    </p>
                                </div>
                            </div>
                            <ServicesCatalog isEmbedded />
                        </div>
                    )}

                    {/* Integrations & Payments Tab */}
                    {activeTab === 'integrations' && (
                        <div className="space-y-6">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Payment Gateways & API Integrations</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Connect your Stripe merchant account to collect credit card deposits, customer quote approvals, and instant invoice payments. Configure accounting synchronization and tax gateways.
                                    </p>
                                </div>
                            </div>
                            <AdminIntegrations isEmbedded />
                        </div>
                    )}

                    {/* Texting & SMS Tab */}
                    {activeTab === 'sms' && (
                        <TextingSettings />
                    )}

                    {/* AI Voice Agent Tab */}
                    {activeTab === 'voice' && (
                        <AIPhoneAgent isEmbedded />
                    )}

                    {/* Asset Trackers & Left-Behind Alerts Tab */}
                    {activeTab === 'trackers' && (
                        <AssetTrackerDeviceManager
                            settings={settings}
                            onUpdateSettings={async (newSettings) => {
                                setSettings(prev => ({ ...prev, ...newSettings }));
                                setSaveSuccess(false);
                                if (organization?.id) {
                                    try {
                                        const { setDoc } = await import('firebase/firestore');
                                        await setDoc(doc(db, 'organizations', organization.id), {
                                            settings: newSettings,
                                            trackerSettings: newSettings
                                        }, { merge: true });
                                    } catch (err) {
                                        console.error('Error auto-saving tracker settings:', err);
                                    }
                                }
                            }}
                        />
                    )}

                    {/* Navigation & Layout Tab */}
                    {activeTab === 'layout' && (
                        <NavigationLayoutSettings isEmbedded />
                    )}

                    {/* Error Message */}
                    {error && (
                        <div className="mt-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-start gap-2">
                            <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {/* Save Button */}
                    {(activeTab !== 'onboarding' && activeTab !== 'workflow' && activeTab !== 'billing' && activeTab !== 'vendors' && activeTab !== 'categories' && activeTab !== 'followup' && activeTab !== 'scheduling' && activeTab !== 'trackers' && activeTab !== 'services' && activeTab !== 'integrations' && activeTab !== 'sms' && activeTab !== 'voice' && activeTab !== 'layout') && (
                        <div className="flex items-center justify-end gap-3 pt-6 border-t">
                            {saveSuccess && (
                                <div className="flex items-center gap-2 text-green-600 text-sm">
                                    <CheckCircle className="w-5 h-5" />
                                    Settings saved successfully
                                </div>
                            )}
                            <button
                                onClick={handleSave}
                                disabled={isSaving}
                                className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isSaving ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    <>
                                        <Save className="w-5 h-5" />
                                        Save Changes
                                    </>
                                )}
                            </button>
                        </div>
                    )}
                </div>
            </div>{/* end bg-white shadow */}
            </div>{/* end flex-1 content area */}
            </div>{/* end flex gap-6 layout */}
        </div>
    );
};

// ═══════════════════════════════════════════════════════════════════════════
//  LEGAL & TERMS TAB — Rule-Set Management UI
// ═══════════════════════════════════════════════════════════════════════════

interface LegalTermsTabProps {
    settings: OrgSettings;
    setSettings: React.Dispatch<React.SetStateAction<OrgSettings>>;
    setSaveSuccess: (v: boolean) => void;
    organizationId?: string;
}

const LegalTermsTab: React.FC<LegalTermsTabProps> = ({ settings, setSettings, setSaveSuccess, organizationId }) => {
    const [selectedJurisdiction, setSelectedJurisdiction] = useState('');
    const [expandedSection, setExpandedSection] = useState<TermCategory | null>(null);
    const [regionViewMode, setRegionViewMode] = useState<'clauses' | 'qa' | 'versions' | 'preview'>('clauses');
    const [customLocationInput, setCustomLocationInput] = useState('');
    const [customCaveatsInput, setCustomCaveatsInput] = useState('');
    const [saveHistoryOnNewRegion, setSaveHistoryOnNewRegion] = useState(true);
    const [generatingTerms, setGeneratingTerms] = useState(false);
    const [updatingRegionTerms, setUpdatingRegionTerms] = useState(false);
    const [savingRegionDoc, setSavingRegionDoc] = useState(false);
    const [legalQuestionInput, setLegalQuestionInput] = useState('');
    const [queryingLegal, setQueryingLegal] = useState(false);
    const [versionNoteInput, setVersionNoteInput] = useState('');
    const [exportingFormat, setExportingFormat] = useState<'pdf' | 'docx' | null>(null);

    const tc = settings.termsConfig || {};
    const configuredRegions = getConfiguredRegions(tc);

    const getRegionDisplayName = (code: string): string => {
        if (!code) return '';
        const custom = (tc.customJurisdictions || []).find((j: any) => j.code === code);
        if (custom) return custom.name;
        const docMeta = tc.jurisdictionDocuments?.[code];
        if (docMeta?.name) return docMeta.name;
        return ALL_JURISDICTIONS.find(j => j.code === code)?.name || code;
    };

    const getRegionMeta = (code: string): JurisdictionDocumentMeta => {
        const existing = tc.jurisdictionDocuments?.[code];
        return {
            code,
            name: existing?.name || getRegionDisplayName(code),
            country: existing?.country || getCountryForJurisdiction(code, tc.customJurisdictions),
            caveats: existing?.caveats || '',
            reviewStatus: existing?.reviewStatus || 'pending_legal_review',
            disclaimerAcknowledged: existing?.disclaimerAcknowledged ?? false,
            saveVersionHistory: existing?.saveVersionHistory ?? false,
            versions: existing?.versions || [],
            source: existing?.source || 'manual',
            updatedAt: existing?.updatedAt,
            qaHistory: existing?.qaHistory || [],
        };
    };

    const buildRegionExportPayload = (
        code: string,
        overrideVersion?: LegalDocumentVersion
    ): LegalExportDocumentPayload => {
        const meta = getRegionMeta(code);
        const clauses = overrideVersion
            ? overrideVersion.clauses
            : getPreviewTerms(code);
        return {
            companyLegalName: tc.companyLegalName || settings.dbaName || settings.name || 'Service Provider',
            regionCode: code,
            regionName: overrideVersion?.regionName || meta.name,
            country: meta.country,
            reviewStatus: overrideVersion?.reviewStatus || meta.reviewStatus || 'pending_legal_review',
            versionNumber: overrideVersion?.versionNumber,
            savedAt: overrideVersion?.savedAt || meta.updatedAt || new Date().toISOString(),
            caveats: overrideVersion ? overrideVersion.caveats : meta.caveats,
            clauses: clauses.map((c) => ({ category: c.category, text: c.text })),
        };
    };

    const handleExportRegionPDF = async (code: string, version?: LegalDocumentVersion) => {
        setExportingFormat('pdf');
        try {
            const filename = await exportLegalDocumentPDF(buildRegionExportPayload(code, version));
            toast.success(`Downloaded PDF (${filename}) — non-editable & ready to email`);
        } catch (err: any) {
            console.error('Failed to export legal PDF:', err);
            toast.error(`PDF export failed: ${err?.message || 'Unexpected error'}`);
        } finally {
            setExportingFormat(null);
        }
    };

    const handleExportRegionWord = (code: string, version?: LegalDocumentVersion) => {
        setExportingFormat('docx');
        try {
            const filename = exportLegalDocumentWord(buildRegionExportPayload(code, version));
            toast.success(`Downloaded Word (${filename}) — editable & ready to email`);
        } catch (err: any) {
            console.error('Failed to export Word doc:', err);
            toast.error(`Word export failed: ${err?.message || 'Unexpected error'}`);
        } finally {
            setExportingFormat(null);
        }
    };

    const handleCopyRegionPlainText = async (code: string, version?: LegalDocumentVersion) => {
        const text = formatLegalDocumentPlainText(buildRegionExportPayload(code, version));
        const ok = await copyTextToClipboard(text);
        if (ok) {
            toast.success(`Copied ${getRegionDisplayName(code)} legal text — ready to paste into email`);
        } else {
            toast.error('Could not copy automatically — use Export PDF or Word (.docx).');
        }
    };

    const handleEmailRegionDocument = (code: string, version?: LegalDocumentVersion) => {
        const payload = buildRegionExportPayload(code, version);
        const mailtoUrl = buildLegalDocumentMailtoUrl(payload);
        window.location.href = mailtoUrl;
        toast.success('Opened email draft — attach the exported PDF or Word (.docx) file if needed');
    };

    const handleSaveRegionWithOptionalSnapshot = async (forceSnapshot = false, customNote?: string) => {
        if (!selectedJurisdiction) return;
        const meta = getRegionMeta(selectedJurisdiction);
        const shouldRecord = forceSnapshot || Boolean(meta.saveVersionHistory);
        const nowIso = new Date().toISOString();
        let nextVersions = meta.versions || [];
        let savedVersionNum: number | undefined;

        if (shouldRecord) {
            const resolvedClauses = getPreviewTerms(selectedJurisdiction);
            const snap = appendRegionVersionSnapshot(nextVersions, {
                regionCode: selectedJurisdiction,
                regionName: meta.name,
                caveats: meta.caveats,
                reviewStatus: meta.reviewStatus,
                source: meta.source || 'manual',
                note: (customNote ?? versionNoteInput).trim() || undefined,
                clauses: resolvedClauses,
                overridesSnapshot: tc.jurisdictionOverrides?.[selectedJurisdiction] as Record<string, TermSectionOverride> | undefined,
                savedAt: nowIso,
            });
            nextVersions = snap.versions;
            savedVersionNum = snap.version.versionNumber;
        }

        const nextConfig: OrgTermsConfig = {
            ...tc,
            jurisdictionDocuments: {
                ...(tc.jurisdictionDocuments || {}),
                [selectedJurisdiction]: {
                    ...meta,
                    updatedAt: nowIso,
                    versions: nextVersions,
                },
            },
        };

        if (forceSnapshot) setVersionNoteInput('');
        await persistTermsConfigImmediately(
            nextConfig,
            savedVersionNum
                ? `Saved ${meta.name} doc & recorded Version v${savedVersionNum} (${new Date(nowIso).toLocaleString()}).`
                : `Saved regional legal document for ${meta.name}.`
        );
    };

    const handleRestoreRegionVersion = async (ver: LegalDocumentVersion) => {
        if (!selectedJurisdiction) return;
        const meta = getRegionMeta(selectedJurisdiction);
        const nowIso = new Date().toISOString();
        const restoredOverrides = ver.overridesSnapshot
            ? JSON.parse(JSON.stringify(ver.overridesSnapshot))
            : buildOverrideFromClauses(ver.clauses);

        let nextVersions = meta.versions || [];
        if (meta.saveVersionHistory) {
            const snap = appendRegionVersionSnapshot(nextVersions, {
                regionCode: selectedJurisdiction,
                regionName: meta.name,
                caveats: ver.caveats || '',
                reviewStatus: ver.reviewStatus || 'pending_legal_review',
                source: 'restore',
                note: `Restored from v${ver.versionNumber}`,
                clauses: ver.clauses,
                overridesSnapshot: restoredOverrides,
                savedAt: nowIso,
            });
            nextVersions = snap.versions;
        }

        const nextConfig: OrgTermsConfig = {
            ...tc,
            jurisdictionOverrides: {
                ...(tc.jurisdictionOverrides || {}),
                [selectedJurisdiction]: restoredOverrides,
            },
            jurisdictionDocuments: {
                ...(tc.jurisdictionDocuments || {}),
                [selectedJurisdiction]: {
                    ...meta,
                    caveats: ver.caveats || '',
                    reviewStatus: ver.reviewStatus || 'pending_legal_review',
                    updatedAt: nowIso,
                    versions: nextVersions,
                },
            },
        };

        await persistTermsConfigImmediately(
            nextConfig,
            `Restored Version v${ver.versionNumber} (${new Date(ver.savedAt).toLocaleString()}) for ${meta.name}.`
        );
        setRegionViewMode('clauses');
    };

    const handleDeleteRegionVersion = async (versionId: string) => {
        if (!selectedJurisdiction) return;
        const meta = getRegionMeta(selectedJurisdiction);
        const nextVersions = (meta.versions || []).filter((v) => v.id !== versionId);
        await persistTermsConfigImmediately(
            {
                ...tc,
                jurisdictionDocuments: {
                    ...(tc.jurisdictionDocuments || {}),
                    [selectedJurisdiction]: {
                        ...meta,
                        versions: nextVersions,
                    },
                },
            },
            'Removed saved version snapshot.'
        );
    };

    const persistTermsConfigImmediately = async (nextConfig: OrgTermsConfig, toastMsg?: string) => {
        setSettings(prev => ({
            ...prev,
            termsConfig: nextConfig,
        }));
        setSaveSuccess(false);
        if (organizationId) {
            setSavingRegionDoc(true);
            try {
                await updateDoc(doc(db, 'organizations', organizationId), {
                    'settings.termsConfig': nextConfig,
                });
                if (toastMsg) toast.success(toastMsg);
            } catch (e) {
                console.warn('Could not immediately save termsConfig to Firestore (will apply on Save):', e);
                if (toastMsg) toast.success(`${toastMsg} (click Save Changes to persist)`);
            } finally {
                setSavingRegionDoc(false);
            }
        } else if (toastMsg) {
            toast.success(toastMsg);
        }
    };

    const updateTermsConfig = (update: Partial<OrgTermsConfig>) => {
        setSettings(prev => ({
            ...prev,
            termsConfig: { ...prev.termsConfig, ...update }
        }));
        setSaveSuccess(false);
    };

    const updateSelectedRegionMeta = (patch: Partial<JurisdictionDocumentMeta>, persistNow = false, toastMsg?: string) => {
        if (!selectedJurisdiction) return;
        const current = getRegionMeta(selectedJurisdiction);
        const updatedMeta: JurisdictionDocumentMeta = {
            ...current,
            ...patch,
            code: selectedJurisdiction,
            updatedAt: new Date().toISOString(),
        };
        const nextConfig: OrgTermsConfig = {
            ...tc,
            jurisdictionDocuments: {
                ...(tc.jurisdictionDocuments || {}),
                [selectedJurisdiction]: updatedMeta,
            },
        };
        if (persistNow) {
            void persistTermsConfigImmediately(nextConfig, toastMsg);
        } else {
            updateTermsConfig({ jurisdictionDocuments: nextConfig.jurisdictionDocuments });
        }
    };

    const buildOverrideFromClauses = (clauses: Array<{ category: string; text: string }>): Record<string, TermSectionOverride> => {
        const clausesByCategory: Record<string, string[]> = {
            payment: [],
            scope: [],
            warranty: [],
            liability: [],
            general: [],
            jurisdiction: [],
        };
        clauses.forEach((c: any) => {
            const cat = String(c?.category || 'general').toLowerCase();
            if (clausesByCategory[cat] && c?.text) {
                clausesByCategory[cat].push(String(c.text).trim());
            }
        });
        const newOverride: Record<string, TermSectionOverride> = {};
        Object.keys(clausesByCategory).forEach(cat => {
            newOverride[cat] = {
                enabled: true,
                customTerms: [],
                appendTerms: clausesByCategory[cat],
                removeTermIds: [],
            };
        });
        return newOverride;
    };

    const buildLocalLegalFallbackData = (rawLocation: string, caveats: string) => {
        const rawLoc = rawLocation.trim();
        const isFrance = /\b(france|fr|paris|lyon|marseille)\b/i.test(rawLoc);
        const countryCode = isFrance ? 'FR' : (rawLoc.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 2) || 'INTL');
        const countryName = isFrance ? 'France' : rawLoc.replace(/\b\w/g, c => c.toUpperCase());
        const caveatLine = caveats.trim()
            ? [`Custom Company Stipulation: ${caveats.trim()}`]
            : [];
        const clauses = isFrance
            ? [
                ...caveatLine.map(t => ({ category: 'general', text: t })),
                { category: 'payment', text: 'Le règlement est dû à l’achèvement de la prestation, sauf accord écrit différent. / Payment is due upon completion unless otherwise agreed.' },
                { category: 'scope', text: 'Le client assure un accès sécurisé à la zone d’intervention. Tout travail supplémentaire nécessite un accord écrit préalable. / Client guarantees safe access; out-of-scope work requires written approval.' },
                { category: 'warranty', text: 'Les travaux bénéficient des garanties légales françaises de conformité et de vices cachés. / Statutory French warranties apply to workmanship and parts.' },
                { category: 'liability', text: 'La responsabilité du prestataire est limitée au montant facturé pour la prestation concernée, hors dommages indirects. / Liability capped at amount paid to the extent allowed by French law.' },
                { category: 'general', text: 'Annulation au moins 24 h à l’avance. Données traitées conformément au RGPD. / 24h cancellation notice; EU GDPR compliant data handling.' },
                { category: 'jurisdiction', text: 'Droit de rétractation de 14 jours (art. L221-18 Code de la consommation, hors travaux urgents L221-28 8°) et médiation de la consommation applicables sous droit français. / Governed by French law with consumer withdrawal and mediation disclosures.' },
            ]
            : [
                ...caveatLine.map(t => ({ category: 'general', text: t })),
                { category: 'payment', text: `Payment is due upon completion in ${countryName} unless deposit or milestone terms apply on the quote.` },
                { category: 'scope', text: `Customer provides safe site access; additional work outside quote scope requires written approval.` },
                { category: 'warranty', text: `Standard workmanship warranty and manufacturer part warranties apply in ${countryName}.` },
                { category: 'liability', text: `Liability is limited to the price paid for the affected service to the extent permitted by local law.` },
                { category: 'general', text: `24-hour cancellation notice required; jobsite photo documentation authorized for quality and billing.` },
                { category: 'jurisdiction', text: `Governed by applicable local laws and mandatory consumer disclosures in ${countryName}.` },
            ];
        return {
            countryCode,
            countryName,
            regionName: '',
            clauses,
            source: 'fallback' as const,
        };
    };

    const handleGenerateCustomTerms = async () => {
        if (!customLocationInput.trim()) return;
        const requestedLocation = customLocationInput.trim();
        const requestedCaveats = customCaveatsInput.trim();
        setGeneratingTerms(true);
        try {
            let data: any;
            try {
                const generateLegalTermsWithAI = httpsCallable(functions, 'generateLegalTermsWithAI');
                const res = await generateLegalTermsWithAI({
                    location: requestedLocation,
                    caveats: requestedCaveats,
                    mode: 'create',
                    companyName: tc.companyLegalName || settings.name,
                });
                data = res.data as any;
            } catch (callableErr) {
                console.warn('Callable legal generator failed, using built-in jurisdiction template:', callableErr);
                data = { success: true, ...buildLocalLegalFallbackData(requestedLocation, requestedCaveats) };
            }

            if (data && data.success) {
                const sanitize = (str: string) => str.replace(/[^a-zA-Z0-9_]/g, '').toUpperCase();
                let code = `CUSTOM_${sanitize(data.countryCode)}`;
                if (data.regionName) {
                    code += `_${sanitize(data.regionName)}`;
                }

                // Ensure uniqueness for newly created region
                const originalCode = code;
                let suffix = 1;
                const existingCodes = (tc.customJurisdictions || []).map((j: any) => j.code);
                while (existingCodes.includes(code)) {
                    code = `${originalCode}_${suffix}`;
                    suffix++;
                }

                const name = data.regionName ? `${data.regionName}, ${data.countryName}` : data.countryName;
                const newJurisdiction = {
                    code,
                    name,
                    country: data.countryCode,
                    countryName: data.countryName,
                };

                const newOverride = buildOverrideFromClauses(data.clauses || []);
                const updatedCustomJurisdictions = [...(tc.customJurisdictions || []), newJurisdiction];
                const updatedOverrides = {
                    ...(tc.jurisdictionOverrides || {}),
                    [code]: newOverride,
                };
                const existingMeta = tc.jurisdictionDocuments?.[code];
                const nowIso = new Date().toISOString();
                const initialClauses: TermItem[] = Object.entries(newOverride).flatMap(([cat, ov]) =>
                    (ov.appendTerms || []).map((text, idx) => ({
                        id: `appended-${cat}-${idx}`,
                        category: cat as TermCategory,
                        text,
                    }))
                );
                let initialVersions = existingMeta?.versions || [];
                if (saveHistoryOnNewRegion) {
                    const snap = appendRegionVersionSnapshot(initialVersions, {
                        regionCode: code,
                        regionName: name,
                        caveats: requestedCaveats,
                        reviewStatus: 'pending_legal_review',
                        source: data.source === 'fallback' ? 'fallback' : 'ai',
                        note: 'Initial generation',
                        clauses: initialClauses,
                        overridesSnapshot: newOverride,
                        savedAt: nowIso,
                    });
                    initialVersions = snap.versions;
                }
                const nextConfig: OrgTermsConfig = {
                    ...tc,
                    customJurisdictions: updatedCustomJurisdictions,
                    jurisdictionOverrides: updatedOverrides,
                    jurisdictionDocuments: {
                        ...(tc.jurisdictionDocuments || {}),
                        [code]: {
                            code,
                            name,
                            country: data.countryCode,
                            caveats: requestedCaveats,
                            reviewStatus: 'pending_legal_review',
                            disclaimerAcknowledged: existingMeta?.disclaimerAcknowledged ?? false,
                            saveVersionHistory: saveHistoryOnNewRegion,
                            versions: initialVersions,
                            source: data.source === 'fallback' ? 'fallback' : 'ai',
                            updatedAt: nowIso,
                            qaHistory: existingMeta?.qaHistory || [],
                        },
                    },
                };

                await persistTermsConfigImmediately(
                    nextConfig,
                    data.source === 'fallback'
                        ? `Saved best-effort T&C template for ${name}. Have your legal team review for accuracy.`
                        : `Saved AI-drafted T&C document for ${name}. Have your legal team review for accuracy.`
                );

                setCustomLocationInput('');
                setCustomCaveatsInput('');
                setSelectedJurisdiction(code);
                setExpandedSection(null);
                setRegionViewMode('clauses');
            } else {
                toast.error('Could not generate custom terms. Please try again.');
            }
        } finally {
            setGeneratingTerms(false);
        }
    };

    const handleUpdateSelectedRegionWithCaveats = async () => {
        if (!selectedJurisdiction) return;
        const regionName = getRegionDisplayName(selectedJurisdiction);
        const regionMeta = getRegionMeta(selectedJurisdiction);
        const caveatsText = (regionMeta.caveats || '').trim();
        const currentClauses = getPreviewTerms(selectedJurisdiction).map((t) => ({
            category: t.category,
            text: t.text,
        }));

        setUpdatingRegionTerms(true);
        try {
            let data: any;
            try {
                const generateLegalTermsWithAI = httpsCallable(functions, 'generateLegalTermsWithAI');
                const res = await generateLegalTermsWithAI({
                    location: regionName,
                    caveats: caveatsText,
                    existingClauses: currentClauses,
                    mode: 'update',
                    jurisdictionCode: selectedJurisdiction,
                    companyName: tc.companyLegalName || settings.name,
                });
                data = res.data as any;
            } catch (err) {
                console.warn('Update region with AI failed, using built-in template:', err);
                data = { success: true, ...buildLocalLegalFallbackData(regionName, caveatsText) };
            }

            if (data && data.success && Array.isArray(data.clauses)) {
                const updatedSectionOverrides = buildOverrideFromClauses(data.clauses);
                const isCustomCode = selectedJurisdiction.startsWith('CUSTOM_');
                const existingOv = tc.jurisdictionOverrides?.[selectedJurisdiction] || {};
                const mergedRegionOverrides: Record<string, TermSectionOverride> = {};

                TERM_CATEGORIES.forEach((cat) => {
                    const nextCatClauses = updatedSectionOverrides[cat.key]?.appendTerms || [];
                    const prevCat = existingOv[cat.key as keyof typeof existingOv];
                    if (isCustomCode) {
                        mergedRegionOverrides[cat.key] = {
                            enabled: prevCat?.enabled ?? true,
                            customTerms: [],
                            appendTerms: nextCatClauses,
                            removeTermIds: [],
                        };
                    } else {
                        // Built-in jurisdictions retain checkable statutory defaults and replace customTerms/appendTerms cleanly
                        mergedRegionOverrides[cat.key] = {
                            enabled: prevCat?.enabled ?? true,
                            customTerms: nextCatClauses,
                            appendTerms: [],
                            removeTermIds: prevCat?.removeTermIds || [],
                        };
                    }
                });

                const nextOverridesMap = {
                    ...(tc.jurisdictionOverrides || {}),
                    [selectedJurisdiction]: mergedRegionOverrides,
                };
                const nowIso = new Date().toISOString();
                let nextVersions = regionMeta.versions || [];
                if (regionMeta.saveVersionHistory) {
                    const tempResolved = resolveQuoteTerms({
                        jurisdictionState: selectedJurisdiction,
                        country: regionMeta.country,
                        requiresDeposit: false,
                        total: 1000,
                        validDays: tc.defaultValidDays || 30,
                        warrantyDays: tc.defaultWarrantyDays || 90,
                        cancellationHours: tc.defaultCancellationHours || 24,
                        disputeResolutionDays: tc.defaultDisputeResolutionDays || 30,
                        companyName: tc.companyLegalName,
                        orgTermsConfig: { ...tc, jurisdictionOverrides: nextOverridesMap },
                    });
                    const snap = appendRegionVersionSnapshot(nextVersions, {
                        regionCode: selectedJurisdiction,
                        regionName,
                        caveats: caveatsText,
                        reviewStatus: 'pending_legal_review',
                        source: data.source === 'fallback' ? 'fallback' : 'ai',
                        note: caveatsText ? 'Updated clauses with caveats' : 'Updated clauses',
                        clauses: tempResolved,
                        overridesSnapshot: mergedRegionOverrides,
                        savedAt: nowIso,
                    });
                    nextVersions = snap.versions;
                }

                const nextConfig: OrgTermsConfig = {
                    ...tc,
                    jurisdictionOverrides: nextOverridesMap,
                    jurisdictionDocuments: {
                        ...(tc.jurisdictionDocuments || {}),
                        [selectedJurisdiction]: {
                            ...regionMeta,
                            caveats: caveatsText,
                            reviewStatus: 'pending_legal_review',
                            versions: nextVersions,
                            source: data.source === 'fallback' ? 'fallback' : 'ai',
                            updatedAt: nowIso,
                        },
                    },
                };

                await persistTermsConfigImmediately(
                    nextConfig,
                    regionMeta.saveVersionHistory
                        ? `Updated ${regionName} & saved dated version snapshot.`
                        : `Updated & saved ${regionName} document with your caveats.`
                );
                setRegionViewMode('preview');
            }
        } finally {
            setUpdatingRegionTerms(false);
        }
    };

    const handleDeleteSavedRegion = async (codeToDelete: string) => {
        const displayName = getRegionDisplayName(codeToDelete);
        const nextCustom = (tc.customJurisdictions || []).filter((j: any) => j.code !== codeToDelete);
        const nextOverrides = { ...(tc.jurisdictionOverrides || {}) };
        delete nextOverrides[codeToDelete];
        const nextDocs = { ...(tc.jurisdictionDocuments || {}) };
        delete nextDocs[codeToDelete];

        if (selectedJurisdiction === codeToDelete) {
            setSelectedJurisdiction('');
            setExpandedSection(null);
            setRegionViewMode('clauses');
        }

        await persistTermsConfigImmediately(
            {
                ...tc,
                customJurisdictions: nextCustom,
                jurisdictionOverrides: nextOverrides,
                jurisdictionDocuments: nextDocs,
            },
            `Removed saved region document for ${displayName}.`
        );
    };

    const handleQueryRegionDocument = async (questionOverride?: string) => {
        if (!selectedJurisdiction) return;
        const question = (questionOverride ?? legalQuestionInput).trim();
        if (!question) return;

        const meta = getRegionMeta(selectedJurisdiction);
        const clauses = getPreviewTerms(selectedJurisdiction).map((t) => ({
            category: t.category,
            text: t.text,
        }));

        setQueryingLegal(true);
        try {
            let answerData: any;
            try {
                const queryLegalTermsWithAI = httpsCallable(functions, 'queryLegalTermsWithAI');
                const res = await queryLegalTermsWithAI({
                    jurisdictionCode: selectedJurisdiction,
                    jurisdictionName: meta.name,
                    question,
                    caveats: meta.caveats || '',
                    clauses,
                    history: meta.qaHistory || [],
                });
                answerData = res.data as any;
            } catch (err) {
                console.warn('queryLegalTermsWithAI failed, returning client guidance summary:', err);
                answerData = {
                    success: true,
                    source: 'fallback',
                    answer: `Reviewing ${meta.name} (${clauses.length} active clauses):\n\n• Question: "${question}"\n• Document basis: Your saved clauses govern payment/deposits, scope boundaries, workmanship warranties, liability limits, and local ${meta.name} statutory notices.${meta.caveats ? `\n• Saved caveats noted: "${meta.caveats}"` : ''}\n• Counsel check: Have your legal team confirm enforceability of custom exclusions, deposit caps, and statutory cancellation/cooling-off language in ${meta.name}.`,
                };
            }

            const qaEntry: JurisdictionLegalQAItem = {
                id: `qa_${Date.now()}`,
                question,
                answer: answerData?.answer || 'No explanation generated.',
                createdAt: new Date().toISOString(),
                source: answerData?.source === 'fallback' ? 'fallback' : 'ai',
            };

            const nextHistory = [...(meta.qaHistory || []), qaEntry].slice(-12);
            const nextConfig: OrgTermsConfig = {
                ...tc,
                jurisdictionDocuments: {
                    ...(tc.jurisdictionDocuments || {}),
                    [selectedJurisdiction]: {
                        ...meta,
                        qaHistory: nextHistory,
                        updatedAt: meta.updatedAt || new Date().toISOString(),
                    },
                },
            };

            setLegalQuestionInput('');
            await persistTermsConfigImmediately(nextConfig);
        } finally {
            setQueryingLegal(false);
        }
    };

    const getOverride = (jurisdiction: string, category: TermCategory): TermSectionOverride | undefined => {
        return tc.jurisdictionOverrides?.[jurisdiction]?.[category as keyof typeof tc.jurisdictionOverrides[string]];
    };

    const setOverride = (jurisdiction: string, category: TermCategory, override: TermSectionOverride | undefined) => {
        const existing = tc.jurisdictionOverrides || {};
        const jurisdictionOverrides = { ...existing };
        if (!jurisdictionOverrides[jurisdiction]) {
            jurisdictionOverrides[jurisdiction] = {};
        }
        if (override) {
            (jurisdictionOverrides[jurisdiction] as any)[category] = override;
        } else {
            delete (jurisdictionOverrides[jurisdiction] as any)[category];
            if (Object.keys(jurisdictionOverrides[jurisdiction]!).length === 0) {
                delete jurisdictionOverrides[jurisdiction];
            }
        }
        updateTermsConfig({ jurisdictionOverrides });
    };

    const getDefaultTermsForJurisdiction = (code: string): TermItem[] => {
        if (!code) return [];
        return generateSystemDefaultTerms({
            jurisdictionState: code,
            country: getCountryForJurisdiction(code, tc.customJurisdictions),
            requiresDeposit: false,
            total: 1000,
            validDays: tc.defaultValidDays || 30,
            warrantyDays: tc.defaultWarrantyDays || 90,
            cancellationHours: tc.defaultCancellationHours || 24,
            disputeResolutionDays: tc.defaultDisputeResolutionDays || 30,
            companyName: tc.companyLegalName,
        });
    };

    const getPreviewTerms = (code: string): TermItem[] => {
        if (!code) return [];
        return resolveQuoteTerms({
            jurisdictionState: code,
            country: getCountryForJurisdiction(code, tc.customJurisdictions),
            requiresDeposit: false,
            total: 1000,
            validDays: tc.defaultValidDays || 30,
            warrantyDays: tc.defaultWarrantyDays || 90,
            cancellationHours: tc.defaultCancellationHours || 24,
            disputeResolutionDays: tc.defaultDisputeResolutionDays || 30,
            companyName: tc.companyLegalName,
            orgTermsConfig: tc,
        });
    };

    const hasAnyOverrides = (jurisdiction: string): boolean => {
        const overrides = tc.jurisdictionOverrides?.[jurisdiction];
        return !!overrides && Object.keys(overrides).length > 0;
    };

    const countOverrides = (): number => {
        return Object.keys(tc.jurisdictionOverrides || {}).length;
    };

    return (
        <div className="space-y-4">
            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-xs">
                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                <div>
                    <h4 className="font-semibold text-indigo-900 text-sm">Legal &amp; Quote Terms Configuration</h4>
                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                        Configure global legal defaults, mandatory quote agreement checkbox behavior, and per-region legal documents with custom caveats and AI implication Q&amp;A. Terms are automatically appended to quotes and portal bookings.
                    </p>
                </div>
            </div>

            <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex gap-3 shadow-xs">
                <Shield className="w-5 h-5 text-amber-700 mt-0.5 flex-shrink-0" />
                <div>
                    <h4 className="font-bold text-amber-950 text-sm">Best-Effort Draft Disclaimer — Legal Team Review Required</h4>
                    <p className="text-xs text-amber-900 mt-1 leading-relaxed">
                        Terms &amp; Conditions generated or customized here (including AI-drafted clauses, company caveats adjustments, and legal implication Q&amp;A answers) are <strong>best-effort informational drafts</strong> prepared for convenience and do <strong>not</strong> constitute formal legal advice. Requirements vary by jurisdiction and license type — <strong>please have your legal team or qualified local attorney review each regional document for accuracy and enforceability</strong> before relying on it with customers.
                    </p>
                </div>
            </div>

            {/* ── SECTION A: Global Defaults & Customer Quote Checkbox ── */}
            <SettingsSectionAccordion
                id="legal-section-defaults"
                title="1. Global Defaults & Quote Agreement Checkbox"
                subtitle="Standard warranty, quote validity, cancellation notice, and mandatory customer checkbox default."
                icon={<Package className="w-4 h-4" />}
                summary={`Warranty ${tc.defaultWarrantyDays || 90}d · Checkbox ${tc.requireTermsAgreement !== false ? 'Required' : 'Optional'}`}
                defaultOpen={true}
            >
                <div className="space-y-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Company Legal Name</label>
                            <input
                                type="text"
                                value={tc.companyLegalName || ''}
                                onChange={(e) => updateTermsConfig({ companyLegalName: e.target.value })}
                                placeholder="e.g., ACME HVAC Services LLC"
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            />
                            <p className="text-xs text-gray-400 mt-1">Used in liability clauses. Defaults to "Service Provider" if blank.</p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Arbitration Venue</label>
                            <input
                                type="text"
                                value={tc.arbitrationVenue || ''}
                                onChange={(e) => updateTermsConfig({ arbitrationVenue: e.target.value })}
                                placeholder="e.g., Honolulu, Hawaii"
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            />
                            <p className="text-xs text-gray-400 mt-1">Override dispute resolution venue. Defaults to the job's jurisdiction.</p>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Warranty Period (days)</label>
                            <input
                                type="number"
                                value={tc.defaultWarrantyDays || 90}
                                onChange={(e) => updateTermsConfig({ defaultWarrantyDays: parseInt(e.target.value) || 90 })}
                                min={0}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Quote Validity (days)</label>
                            <input
                                type="number"
                                value={tc.defaultValidDays || 30}
                                onChange={(e) => updateTermsConfig({ defaultValidDays: parseInt(e.target.value) || 30 })}
                                min={1}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Cancellation Notice (hours)</label>
                            <input
                                type="number"
                                value={tc.defaultCancellationHours || 24}
                                onChange={(e) => updateTermsConfig({ defaultCancellationHours: parseInt(e.target.value) || 24 })}
                                min={0}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Dispute Resolution Period (days)</label>
                            <input
                                type="number"
                                value={tc.defaultDisputeResolutionDays || 30}
                                onChange={(e) => updateTermsConfig({ defaultDisputeResolutionDays: parseInt(e.target.value) || 30 })}
                                min={0}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            />
                        </div>
                    </div>

                    {/* Customer Terms & Services Checkbox Dropdown */}
                    <div className="pt-4 border-t border-slate-200/80">
                        <SettingsBooleanSelect
                            id="legal-require-terms-checkbox"
                            label="Require Customer Terms & Services Agreement Checkbox on Quotes"
                            value={tc.requireTermsAgreement !== false}
                            onChange={(val) => updateTermsConfig({ requireTermsAgreement: val })}
                            trueLabel="Required — Customer must check agreement box before approving"
                            falseLabel="Optional — Allow quote approval without agreement checkbox"
                            trueDescription='Customers must check "I have read and agree to the terms and conditions" before signing/approving. Can still be overridden per quote.'
                            falseDescription="Hides the mandatory agreement checkbox on customer quotes by default (per-quote override still available)."
                        />
                    </div>
                </div>
            </SettingsSectionAccordion>

            {/* ── SECTION B: Jurisdiction Rule Sets ── */}
            <SettingsSectionAccordion
                id="legal-section-jurisdictions"
                title="2. Regional Legal Documents, Caveats & AI Q&A"
                subtitle="Save separate legal documents per region, tailor clauses with your caveats, and query how each document works."
                icon={<MapPin className="w-4 h-4" />}
                summary={configuredRegions.length > 0 ? `${configuredRegions.length} saved region${configuredRegions.length === 1 ? '' : 's'}` : 'Using system defaults'}
                defaultOpen={true}
            >
                <div className="border border-slate-200 rounded-xl -mx-1">
                    <div className="bg-slate-50 px-5 py-4 border-b border-slate-200 rounded-t-xl">
                        {/* Saved Regional Documents Switcher */}
                        {configuredRegions.length > 0 && (
                            <div className="mb-4 pb-3 border-b border-slate-200/80">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                                        Saved Regional Legal Documents ({configuredRegions.length})
                                    </span>
                                    <span className="text-[11px] text-slate-500">Click any region to edit caveats, query implications, or update clauses</span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {configuredRegions.map((code) => {
                                        const meta = getRegionMeta(code);
                                        const isActive = selectedJurisdiction === code;
                                        const isReviewed = meta.reviewStatus === 'counsel_reviewed';
                                        return (
                                            <div
                                                key={code}
                                                className={`inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-xl border text-xs transition-colors ${
                                                    isActive
                                                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                                                        : 'bg-white border-slate-300 text-slate-800 hover:border-indigo-400'
                                                }`}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedJurisdiction(code);
                                                        setExpandedSection(null);
                                                        setRegionViewMode('clauses');
                                                    }}
                                                    className="flex items-center gap-1.5 font-semibold"
                                                >
                                                    <span>{meta.name}</span>
                                                    <span className={`font-mono text-[10px] ${isActive ? 'text-indigo-200' : 'text-slate-400'}`}>({code})</span>
                                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                                        isReviewed
                                                            ? (isActive ? 'bg-emerald-500/30 text-white' : 'bg-emerald-50 text-emerald-700')
                                                            : (isActive ? 'bg-amber-400/30 text-amber-100' : 'bg-amber-50 text-amber-700')
                                                    }`}>
                                                        {isReviewed ? 'Reviewed' : 'Needs Legal Review'}
                                                    </span>
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={savingRegionDoc}
                                                    onClick={() => handleDeleteSavedRegion(code)}
                                                    className={`p-0.5 rounded-md transition-colors ${
                                                        isActive
                                                            ? 'text-indigo-200 hover:text-white hover:bg-indigo-500'
                                                            : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                                                    }`}
                                                    title={`Remove saved document for ${meta.name}`}
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Jurisdiction Selector & View Mode */}
                        <div className="space-y-4">
                            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                                <select
                                    value={selectedJurisdiction}
                                    onChange={(e) => { setSelectedJurisdiction(e.target.value); setExpandedSection(null); setRegionViewMode('clauses'); }}
                                    className="flex-1 max-w-md px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                                >
                                    <option value="">— Select Jurisdiction —</option>
                                    <optgroup label="United States">
                                        {ALL_JURISDICTIONS.filter(j => j.country === 'US' && !['PR','GU','VI'].includes(j.code)).map(j => (
                                            <option key={j.code} value={j.code}>
                                                {j.name} ({j.code}) {hasAnyOverrides(j.code) ? '⚙️' : ''}
                                            </option>
                                        ))}
                                    </optgroup>
                                    <optgroup label="US Territories">
                                        {ALL_JURISDICTIONS.filter(j => ['PR','GU','VI'].includes(j.code)).map(j => (
                                            <option key={j.code} value={j.code}>
                                                {j.name} ({j.code}) {hasAnyOverrides(j.code) ? '⚙️' : ''}
                                            </option>
                                        ))}
                                    </optgroup>
                                    <optgroup label="International">
                                        {ALL_JURISDICTIONS.filter(j => j.country !== 'US').map(j => (
                                            <option key={j.code} value={j.code}>
                                                {j.name} {hasAnyOverrides(j.code) ? '⚙️' : ''}
                                            </option>
                                        ))}
                                    </optgroup>
                                    {tc.customJurisdictions && tc.customJurisdictions.length > 0 && (
                                        <optgroup label="Custom / AI Generated">
                                            {tc.customJurisdictions.map((j: any) => (
                                                <option key={j.code} value={j.code}>
                                                    {j.name} ({j.code}) {hasAnyOverrides(j.code) ? '⚙️' : ''}
                                                </option>
                                            ))}
                                        </optgroup>
                                    )}
                                </select>

                                {selectedJurisdiction && (() => {
                                    const verCount = (getRegionMeta(selectedJurisdiction).versions || []).length;
                                    return (
                                        <div className="inline-flex flex-wrap rounded-lg border border-slate-300 bg-white p-0.5 self-start">
                                            <button
                                                type="button"
                                                onClick={() => setRegionViewMode('clauses')}
                                                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                                                    regionViewMode === 'clauses' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                                                }`}
                                            >
                                                Clauses &amp; Caveats
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setRegionViewMode('qa')}
                                                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1 ${
                                                    regionViewMode === 'qa' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                                                }`}
                                            >
                                                <MessageSquare className="w-3.5 h-3.5" /> Query Implications
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setRegionViewMode('versions')}
                                                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-1 ${
                                                    regionViewMode === 'versions' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                                                }`}
                                            >
                                                <History className="w-3.5 h-3.5" /> Versions ({verCount})
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setRegionViewMode('preview')}
                                                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                                                    regionViewMode === 'preview' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                                                }`}
                                            >
                                                Full Preview
                                            </button>
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* New Custom Country / Region Generator with Caveats */}
                            <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl space-y-2.5 max-w-3xl">
                                <label className="block text-xs font-bold text-indigo-700 uppercase tracking-wide flex items-center gap-1">
                                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                                    Generate &amp; Save New Country / Region Legal Document
                                </label>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                        type="text"
                                        placeholder="Country, state, or region (e.g., France, Ontario Canada, United Kingdom)"
                                        value={customLocationInput}
                                        onChange={(e) => setCustomLocationInput(e.target.value)}
                                        className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleGenerateCustomTerms}
                                        disabled={generatingTerms || !customLocationInput.trim()}
                                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
                                    >
                                        {generatingTerms ? (
                                            <>
                                                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                                                Generating...
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles className="w-4 h-4" />
                                                Generate &amp; Save Region
                                            </>
                                        )}
                                    </button>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-indigo-900 mb-1">
                                        Company Caveats &amp; Legalese Instructions for This Region (Optional)
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={customCaveatsInput}
                                        onChange={(e) => setCustomCaveatsInput(e.target.value)}
                                        placeholder="Type any rules you want reflected in the legalese (e.g., Require 50% deposit on special parts; 60-day workmanship warranty; exclude pre-existing mold or slab leaks; disputes resolved in Paris)..."
                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white resize-y"
                                    />
                                </div>
                                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={saveHistoryOnNewRegion}
                                        onChange={(e) => setSaveHistoryOnNewRegion(e.target.checked)}
                                        className="h-4 w-4 text-indigo-600 rounded border-gray-300"
                                    />
                                    <span>
                                        Save dated &amp; time-stamped <strong>Version History</strong> for this region when generating or updating
                                    </span>
                                </label>
                                <p className="text-[11px] text-slate-600">
                                    Saves as its own per-region document with Payment, Scope, Warranty, Liability, General, and Jurisdiction clauses. <strong>Best-effort draft only — have your legal team review for accuracy.</strong>
                                </p>
                            </div>
                        </div>
                    </div>

                {/* Selected Region Document Controls Bar */}
                {selectedJurisdiction && (() => {
                    const meta = getRegionMeta(selectedJurisdiction);
                    return (
                        <div className="bg-white px-5 py-4 border-b border-slate-200 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h5 className="text-sm font-bold text-slate-900">
                                            {meta.name} <span className="font-mono text-xs text-slate-400">({selectedJurisdiction})</span>
                                        </h5>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                            meta.reviewStatus === 'counsel_reviewed'
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : 'bg-amber-100 text-amber-800'
                                        }`}>
                                            {meta.reviewStatus === 'counsel_reviewed' ? 'Counsel Reviewed' : 'Best-Effort Draft — Legal Review Needed'}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        {meta.updatedAt ? `Last saved: ${new Date(meta.updatedAt).toLocaleString()}` : 'Not saved per-region yet — click Save Region Doc to store caveats & status'}
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={exportingFormat === 'docx'}
                                        onClick={() => handleExportRegionWord(selectedJurisdiction)}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold rounded-lg disabled:opacity-50"
                                        title="Download editable Microsoft Word (.docx) document"
                                    >
                                        <FileText className="w-3.5 h-3.5" />
                                        {exportingFormat === 'docx' ? 'Exporting...' : 'Export Word (.docx)'}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={exportingFormat === 'pdf'}
                                        onClick={() => handleExportRegionPDF(selectedJurisdiction)}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold rounded-lg disabled:opacity-50"
                                        title="Download non-editable Adobe PDF (.pdf) document"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        {exportingFormat === 'pdf' ? 'Exporting...' : 'Export PDF (Adobe)'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleCopyRegionPlainText(selectedJurisdiction)}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg"
                                        title="Copy full text to clipboard for email"
                                    >
                                        <Copy className="w-3.5 h-3.5" />
                                        Copy Text
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleEmailRegionDocument(selectedJurisdiction)}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold rounded-lg"
                                        title="Open email draft to share this region document"
                                    >
                                        <Mail className="w-3.5 h-3.5" />
                                        Email Draft
                                    </button>
                                    <button
                                        type="button"
                                        disabled={savingRegionDoc}
                                        onClick={() => handleSaveRegionWithOptionalSnapshot(false)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                                    >
                                        <Save className="w-3.5 h-3.5" />
                                        {savingRegionDoc ? 'Saving...' : 'Save Region Doc'}
                                    </button>
                                </div>
                            </div>

                            {regionViewMode === 'clauses' && (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <label className="text-xs font-bold text-slate-700">
                                                Custom Caveats &amp; Legalese Preferences ({meta.name})
                                            </label>
                                            <button
                                                type="button"
                                                disabled={updatingRegionTerms}
                                                onClick={handleUpdateSelectedRegionWithCaveats}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                                            >
                                                {updatingRegionTerms ? (
                                                    <>
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                        Updating...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Sparkles className="w-3.5 h-3.5" />
                                                        Update Clauses with Caveats
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                        <textarea
                                            rows={3}
                                            value={meta.caveats || ''}
                                            onChange={(e) => updateSelectedRegionMeta({ caveats: e.target.value })}
                                            placeholder={`Add specific rules for ${meta.name} (e.g., deposits, warranty limits, excluded conditions, dispute venue)...`}
                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-indigo-500 resize-y"
                                        />
                                        <p className="text-[11px] text-slate-500">
                                            Saved independently for {meta.name}. Click <strong>Update Clauses with Caveats</strong> to rewrite or add clauses for this region.
                                        </p>
                                    </div>

                                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                                        <SettingsSelectRow
                                            id="legal-region-review-status"
                                            label="Legal Counsel Review Status (This Region)"
                                            value={meta.reviewStatus || 'pending_legal_review'}
                                            onChange={(val) => updateSelectedRegionMeta({ reviewStatus: val as 'pending_legal_review' | 'counsel_reviewed' }, true)}
                                            options={[
                                                {
                                                    value: 'pending_legal_review',
                                                    label: 'Best-Effort Draft — Pending Legal Team Review',
                                                    description: 'Reminder that these clauses still need formal legal counsel sign-off for this region.',
                                                },
                                                {
                                                    value: 'counsel_reviewed',
                                                    label: 'Reviewed & Approved by Our Legal Counsel',
                                                    description: 'Mark this region once your legal team has verified accuracy and compliance.',
                                                },
                                            ]}
                                        />
                                        <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                                            <input
                                                type="checkbox"
                                                checked={Boolean(meta.disclaimerAcknowledged)}
                                                onChange={(e) => updateSelectedRegionMeta({ disclaimerAcknowledged: e.target.checked }, true)}
                                                className="mt-0.5 h-4 w-4 text-indigo-600 rounded border-gray-300"
                                            />
                                            <span>
                                                We acknowledge this document is a <strong>best-effort draft</strong> and should be reviewed by our legal team for accuracy in {meta.name}.
                                            </span>
                                        </label>

                                        <div className="pt-2 border-t border-slate-200/80 space-y-2">
                                            <SettingsBooleanSelect
                                                id="legal-region-save-version-history"
                                                label={`Save Version History (${meta.name})`}
                                                value={Boolean(meta.saveVersionHistory)}
                                                onChange={(val) => updateSelectedRegionMeta({ saveVersionHistory: val }, true, val ? `Version history enabled for ${meta.name} (saved by date & time).` : `Version history paused for ${meta.name}.`)}
                                                trueLabel="Enabled — Auto-save dated & time-stamped versions per region"
                                                falseLabel="Disabled — Save latest regional draft only"
                                                trueDescription="Records a date-and-time version snapshot whenever you update or save this region."
                                                falseDescription="Updates the active document directly without adding automatic snapshots."
                                            />
                                            <div className="flex items-center gap-2 pt-1">
                                                <input
                                                    type="text"
                                                    value={versionNoteInput}
                                                    onChange={(e) => setVersionNoteInput(e.target.value)}
                                                    placeholder="Optional version note (e.g., Pre-counsel draft)..."
                                                    className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:ring-2 focus:ring-indigo-500"
                                                />
                                                <button
                                                    type="button"
                                                    disabled={savingRegionDoc}
                                                    onClick={() => handleSaveRegionWithOptionalSnapshot(true)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap disabled:opacity-50"
                                                >
                                                    <History className="w-3.5 h-3.5" /> Save Dated Version
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* Section Accordion — shown when a jurisdiction is selected in clauses mode */}
                {selectedJurisdiction && regionViewMode === 'clauses' && (
                    <div className="divide-y divide-slate-200">
                        {TERM_CATEGORIES.map(cat => {
                            const isExpanded = expandedSection === cat.key;
                            const override = getOverride(selectedJurisdiction, cat.key);
                            const defaultTerms = getDefaultTermsForJurisdiction(selectedJurisdiction).filter(t => t.category === cat.key);
                            const isCustomized = !!override;
                            const isDisabled = override?.enabled === false;

                            return (
                                <div key={cat.key} className={`${isDisabled ? 'bg-red-50/30' : isCustomized ? 'bg-amber-50/30' : ''}`}>
                                    {/* Accordion Header */}
                                    <button
                                        onClick={() => setExpandedSection(isExpanded ? null : cat.key)}
                                        className="w-full flex items-center justify-between px-6 py-4 hover:bg-slate-50/50 transition-colors text-left"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className={`text-sm font-semibold ${isDisabled ? 'text-red-400 line-through' : 'text-slate-800'}`}>{cat.label}</span>
                                            <span className="text-xs text-slate-400">{defaultTerms.length} terms</span>
                                            {isCustomized && !isDisabled && <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-full uppercase">Customized</span>}
                                            {isDisabled && <span className="px-2 py-0.5 bg-red-100 text-red-600 text-[10px] font-bold rounded-full uppercase">Disabled</span>}
                                        </div>
                                        <svg className={`w-4 h-4 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                                    </button>

                                    {/* Expanded Panel */}
                                    {isExpanded && (
                                        <div className="px-6 pb-6 space-y-4">
                                            <SettingsSelectRow
                                                id={`legal-section-mode-${cat.key}`}
                                                label="Section Rule Behavior"
                                                value={isDisabled ? 'disabled' : isCustomized ? 'custom' : 'default'}
                                                onChange={(val) => {
                                                    if (val === 'disabled') {
                                                        setOverride(selectedJurisdiction, cat.key, { enabled: false });
                                                    } else if (val === 'default') {
                                                        setOverride(selectedJurisdiction, cat.key, undefined);
                                                    } else if (!isCustomized || isDisabled) {
                                                        setOverride(selectedJurisdiction, cat.key, { enabled: true, appendTerms: override?.appendTerms || [] });
                                                    }
                                                }}
                                                options={[
                                                    { value: 'default', label: 'Use System Defaults — Standard legal baseline clauses', description: 'Automatically applies legally researched default terms for this jurisdiction.' },
                                                    { value: 'custom', label: 'Customize Clauses — Uncheck defaults or append custom clauses', description: 'Choose which default clauses apply and append custom clauses below.' },
                                                    { value: 'disabled', label: 'Disabled — Omit this section from quotes', description: 'Hides this entire terms section when generating quotes in this jurisdiction.' },
                                                ]}
                                            />

                                            {!isDisabled && (
                                                <>

                                                    {/* Default Terms Display */}
                                                    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                                                        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200">
                                                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                                                                {isCustomized ? 'Default Terms (modifiable)' : 'System Default Terms'}
                                                            </span>
                                                        </div>
                                                        <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                                                            {defaultTerms.map((term, i) => {
                                                                const isRemoved = override?.removeTermIds?.includes(term.id);
                                                                return (
                                                                    <div key={term.id} className={`flex items-start gap-3 px-4 py-3 text-sm ${isRemoved ? 'bg-red-50/50 opacity-50' : ''}`}>
                                                                        {isCustomized && (
                                                                            <input
                                                                                type="checkbox"
                                                                                checked={!isRemoved}
                                                                                onChange={() => {
                                                                                    const current = override || { enabled: true };
                                                                                    const removeIds = [...(current.removeTermIds || [])];
                                                                                    if (isRemoved) {
                                                                                        const idx = removeIds.indexOf(term.id);
                                                                                        if (idx >= 0) removeIds.splice(idx, 1);
                                                                                    } else {
                                                                                        removeIds.push(term.id);
                                                                                    }
                                                                                    setOverride(selectedJurisdiction, cat.key, { ...current, removeTermIds: removeIds });
                                                                                }}
                                                                                className="mt-1 h-4 w-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 cursor-pointer"
                                                                            />
                                                                        )}
                                                                        <div>
                                                                            <span className="text-slate-500 font-mono text-xs mr-1">{i + 1}.</span>
                                                                            <span className={`text-slate-700 ${isRemoved ? 'line-through' : ''}`}>{term.text}</span>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>

                                                    {/* Append Custom Terms */}
                                                    {isCustomized && (
                                                        <div className="space-y-3">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-xs font-bold text-indigo-600 uppercase tracking-wide">Additional Custom Terms</span>
                                                                <button
                                                                    onClick={() => {
                                                                        const current = override || { enabled: true };
                                                                        const appendTerms = [...(current.appendTerms || []), ''];
                                                                        setOverride(selectedJurisdiction, cat.key, { ...current, appendTerms });
                                                                    }}
                                                                    className="flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-700 transition"
                                                                >
                                                                    <Plus className="w-3 h-3" /> Add Clause
                                                                </button>
                                                            </div>

                                                            {(override?.appendTerms || []).map((term, i) => (
                                                                <div key={i} className="flex gap-2">
                                                                    <textarea
                                                                        value={term}
                                                                        onChange={(e) => {
                                                                            const current = override || { enabled: true };
                                                                            const appendTerms = [...(current.appendTerms || [])];
                                                                            appendTerms[i] = e.target.value;
                                                                            setOverride(selectedJurisdiction, cat.key, { ...current, appendTerms });
                                                                        }}
                                                                        placeholder="Enter your custom term clause..."
                                                                        className="flex-1 px-3 py-2 border border-indigo-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent min-h-[60px] resize-y"
                                                                    />
                                                                    <button
                                                                        onClick={() => {
                                                                            const current = override || { enabled: true };
                                                                            const appendTerms = [...(current.appendTerms || [])];
                                                                            appendTerms.splice(i, 1);
                                                                            setOverride(selectedJurisdiction, cat.key, { ...current, appendTerms });
                                                                        }}
                                                                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition self-start"
                                                                        title="Remove clause"
                                                                    >
                                                                        <X className="w-4 h-4" />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* Reset Button */}
                                                    {isCustomized && (
                                                        <div className="flex justify-end pt-2">
                                                            <button
                                                                onClick={() => setOverride(selectedJurisdiction, cat.key, undefined)}
                                                                className="text-xs text-slate-500 hover:text-red-600 transition font-medium flex items-center gap-1"
                                                            >
                                                                <AlertCircle className="w-3 h-3" /> Reset to System Defaults
                                                            </button>
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Interactive Query & Legal Implications Mode */}
                {selectedJurisdiction && regionViewMode === 'qa' && (() => {
                    const meta = getRegionMeta(selectedJurisdiction);
                    const suggestedQuestions = [
                        `How are payment, deposits, and cancellation rules written for ${meta.name}?`,
                        `What are the practical implications of our liability & warranty clauses in ${meta.name}?`,
                        `Are there gaps or statutory rules in ${meta.name} our legal team should verify?`,
                        `How do our custom caveats affect customer obligations in ${meta.name}?`,
                    ];
                    return (
                        <div className="p-6 space-y-4 bg-white rounded-b-xl">
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900">
                                <strong>Best-Effort Guidance Only:</strong> Answers below explain how your saved <strong>{meta.name}</strong> clauses are currently written and common implications, but are <strong>not legal advice</strong>. Have your legal team verify any questions before enforcing them.
                            </div>

                            <div className="space-y-2">
                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                                    Ask About How {meta.name} Terms Are Written &amp; Implications
                                </label>
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <input
                                        type="text"
                                        value={legalQuestionInput}
                                        onChange={(e) => setLegalQuestionInput(e.target.value)}
                                        placeholder={`Ask any question about ${meta.name} terms, caveats, risks, or legal implications...`}
                                        className="flex-1 px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !queryingLegal && legalQuestionInput.trim()) {
                                                e.preventDefault();
                                                void handleQueryRegionDocument();
                                            }
                                        }}
                                    />
                                    <button
                                        type="button"
                                        disabled={queryingLegal || !legalQuestionInput.trim()}
                                        onClick={() => handleQueryRegionDocument()}
                                        className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap"
                                    >
                                        {queryingLegal ? (
                                            <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing...</>
                                        ) : (
                                            <><MessageSquare className="w-4 h-4" /> Ask AI</>
                                        )}
                                    </button>
                                </div>
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                    {suggestedQuestions.map((sq, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            disabled={queryingLegal}
                                            onClick={() => void handleQueryRegionDocument(sq)}
                                            className="px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[11px] font-medium text-indigo-800 transition-colors text-left"
                                        >
                                            {sq}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-3 pt-2">
                                {(meta.qaHistory || []).length === 0 ? (
                                    <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                                        Ask a question above or click a quick prompt to review how your <strong>{meta.name}</strong> legal document works and what to flag for legal review.
                                    </div>
                                ) : (
                                    [...(meta.qaHistory || [])].reverse().map((qa) => (
                                        <div key={qa.id} className="border border-slate-200 rounded-xl overflow-hidden">
                                            <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2">
                                                <p className="text-xs font-bold text-slate-800">Q: {qa.question}</p>
                                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 shrink-0">
                                                    {qa.source === 'fallback' ? 'Built-in Analysis' : 'AI Analysis'}
                                                </span>
                                            </div>
                                            <div className="p-4 text-xs text-slate-700 whitespace-pre-line leading-relaxed bg-white">
                                                {qa.answer}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    );
                })()}

                {/* Per-Region Version History Mode */}
                {selectedJurisdiction && regionViewMode === 'versions' && (() => {
                    const meta = getRegionMeta(selectedJurisdiction);
                    const versions = meta.versions || [];
                    return (
                        <div className="p-6 space-y-4 bg-white rounded-b-xl">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h6 className="text-sm font-bold text-slate-900">
                                        Saved Version History — {meta.name}
                                    </h6>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Versions are stored per region with exact date and time. Export any version as editable Word (.docx) or non-editable Adobe PDF (.pdf), or restore it anytime.
                                    </p>
                                </div>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={versionNoteInput}
                                        onChange={(e) => setVersionNoteInput(e.target.value)}
                                        placeholder="Optional note for snapshot..."
                                        className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500"
                                    />
                                    <button
                                        type="button"
                                        disabled={savingRegionDoc}
                                        onClick={() => handleSaveRegionWithOptionalSnapshot(true)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50"
                                    >
                                        <History className="w-3.5 h-3.5" /> Save Version Now
                                    </button>
                                </div>
                            </div>

                            {versions.length === 0 ? (
                                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl space-y-2">
                                    <History className="w-8 h-8 text-slate-300 mx-auto" />
                                    <p className="text-sm font-medium text-slate-700">No version snapshots saved for {meta.name} yet</p>
                                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                                        Enable <strong>Save Version History</strong> in Clauses &amp; Caveats or click <strong>Save Version Now</strong> above to store dated and time-stamped revisions.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {versions.map((ver) => (
                                        <div key={ver.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                                            <div className="space-y-1 min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 font-mono text-xs font-bold">
                                                        v{ver.versionNumber}
                                                    </span>
                                                    <span className="text-xs font-semibold text-slate-800">
                                                        {new Date(ver.savedAt).toLocaleString()}
                                                    </span>
                                                    <span className="text-[11px] text-slate-500">
                                                        • {ver.clauses.length} clauses ({ver.source || 'manual'})
                                                    </span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                                        ver.reviewStatus === 'counsel_reviewed'
                                                            ? 'bg-emerald-100 text-emerald-700'
                                                            : 'bg-amber-100 text-amber-700'
                                                    }`}>
                                                        {ver.reviewStatus === 'counsel_reviewed' ? 'Counsel Reviewed' : 'Pending Review'}
                                                    </span>
                                                </div>
                                                {ver.note && (
                                                    <p className="text-xs text-slate-700 font-medium">Note: {ver.note}</p>
                                                )}
                                                {ver.caveats && (
                                                    <p className="text-[11px] text-slate-500 truncate">Caveats: {ver.caveats}</p>
                                                )}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => handleExportRegionWord(selectedJurisdiction, ver)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-semibold rounded-lg"
                                                    title="Export this version as editable Word (.docx)"
                                                >
                                                    <FileText className="w-3 h-3" /> Word
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleExportRegionPDF(selectedJurisdiction, ver)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold rounded-lg"
                                                    title="Export this version as non-editable Adobe PDF"
                                                >
                                                    <Download className="w-3 h-3" /> PDF
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={savingRegionDoc}
                                                    onClick={() => handleRestoreRegionVersion(ver)}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold rounded-lg disabled:opacity-50"
                                                    title="Restore this version as active document"
                                                >
                                                    <RotateCcw className="w-3 h-3" /> Restore
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={savingRegionDoc}
                                                    onClick={() => handleDeleteRegionVersion(ver.id)}
                                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                                    title="Delete this version snapshot"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    );
                })()}

                {/* Live Preview */}
                {selectedJurisdiction && regionViewMode === 'preview' && (
                    <div className="p-6 rounded-b-xl">
                        <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                            <div className="flex items-center gap-2">
                                <Info className="w-4 h-4 text-indigo-600" />
                                <span className="text-sm font-bold text-slate-800">
                                    Preview: Terms for {getRegionDisplayName(selectedJurisdiction)}
                                </span>
                                {hasAnyOverrides(selectedJurisdiction) && (
                                    <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-full">CUSTOMIZED</span>
                                )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => handleExportRegionWord(selectedJurisdiction)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-semibold rounded-lg"
                                >
                                    <FileText className="w-3 h-3" /> Export Word (.docx)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleExportRegionPDF(selectedJurisdiction)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold rounded-lg"
                                >
                                    <Download className="w-3 h-3" /> Export PDF
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleEmailRegionDocument(selectedJurisdiction)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-semibold rounded-lg"
                                >
                                    <Mail className="w-3 h-3" /> Email Draft
                                </button>
                                <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                                    Best-effort draft — verify with your legal team
                                </span>
                            </div>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-lg max-h-[500px] overflow-y-auto">
                            {(() => {
                                const terms = getPreviewTerms(selectedJurisdiction);
                                const categories: { key: TermCategory; label: string }[] = TERM_CATEGORIES;
                                let idx = 0;
                                return categories.map(cat => {
                                    const items = terms.filter(t => t.category === cat.key);
                                    if (items.length === 0) return null;
                                    return (
                                        <div key={cat.key} className="px-5 py-3 border-b border-slate-100 last:border-b-0">
                                            <p className="font-bold text-slate-700 text-xs uppercase tracking-wide mb-2">{cat.label}</p>
                                            {items.map(item => {
                                                idx++;
                                                const isCustom = item.id.startsWith('appended-') || item.id.startsWith('custom-');
                                                return (
                                                    <p key={item.id} className={`text-sm text-slate-600 mb-1.5 ${isCustom ? 'bg-amber-50 border-l-2 border-amber-400 pl-2 py-0.5' : ''}`}>
                                                        <span className="text-slate-400 font-mono text-xs">{idx}.</span> {item.text}
                                                    </p>
                                                );
                                            })}
                                        </div>
                                    );
                                });
                            })()}
                        </div>
                    </div>
                )}

                {/* Empty state */}
                {!selectedJurisdiction && (
                    <div className="p-12 text-center text-slate-400">
                        <ClipboardList className="w-10 h-10 mx-auto mb-3 opacity-30" />
                        <p className="text-sm font-medium">Select a jurisdiction above to customize its terms</p>
                        <p className="text-xs mt-1">System defaults provide comprehensive legal coverage for all locations</p>
                    </div>
                )}
            </div>
            </SettingsSectionAccordion>

            {/* Info Banner */}
            <SettingsSectionAccordion
                id="legal-section-howto"
                title="3. How Jurisdiction Rule Sets Work"
                subtitle="Quick reference for overrides, custom clauses, and resetting defaults."
                icon={<Info className="w-4 h-4" />}
                defaultOpen={false}
            >
                <ul className="list-disc list-inside text-xs space-y-1 text-slate-700">
                    <li><strong>No overrides</strong> — system defaults apply (zero configuration needed)</li>
                    <li><strong>Uncheck a term</strong> — removes that specific clause from quotes in this jurisdiction</li>
                    <li><strong>Add custom clauses</strong> — your clauses appear after the system defaults</li>
                    <li><strong>Disable a section</strong> — hides the entire section (e.g., hide warranty)</li>
                    <li><strong>Reset</strong> — clears all overrides and reverts to system defaults</li>
                </ul>
            </SettingsSectionAccordion>
        </div>
    );
};
