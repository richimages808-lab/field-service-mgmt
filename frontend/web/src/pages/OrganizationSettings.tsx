import React, { useState, useEffect } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { usePlanFeatures } from '../hooks/usePlanFeatures';
import { doc, updateDoc, collection, query, where, onSnapshot, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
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
    LayoutGrid,
    Boxes,
    Warehouse,
    ClipboardCheck
} from 'lucide-react';
import { NavigationLayoutSettings } from '../components/settings/NavigationLayoutSettings';
import { WorkflowSetup } from '../components/settings/WorkflowSetup';
import { Workflow } from 'lucide-react';
import { ManageVendorsModal } from '../components/inventory/ManageVendorsModal';
import { InventoryCategoriesManager } from '../components/settings/InventoryCategoriesManager';
import { getDefaultInventorySettings } from '../utils/defaultInventoryCategories';
import { WebsiteBuilder } from '../components/settings/WebsiteBuilder';
import { EmailSignatureBuilder } from '../components/settings/EmailSignatureBuilder';
import { FollowUpEngineSettings } from '../components';
import { SchedulingRules } from './admin/SchedulingRules';
import { AssetTrackerDeviceManager } from '../components/settings/AssetTrackerDeviceManager';
import { ServicesCatalog } from './admin/ServicesCatalog';
import { AdminIntegrations } from './admin/AdminIntegrations';
import { AIPhoneAgent } from './admin/AIPhoneAgent';
import { TextingSettings } from '../components/settings/TextingSettings';
import { TrackerAccountLogin } from '../types';
import {
    ALL_JURISDICTIONS,
    TERM_CATEGORIES,
    generateSystemDefaultTerms,
    resolveQuoteTerms,
    type OrgTermsConfig,
    type TermSectionOverride,
    type TermCategory,
    type TermItem,
    getCountryForJurisdiction
} from '../lib/quoteTerms';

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
        buttonText: 'Send Magic Link',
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
            equipmentPolicy: 'financial',
            equipmentQuotePolicy: 'financial',
            baseHourlyRate: 'financial',
            materialMarkup: 'financial',
            operatingHours: 'financial',
            defaultTaxRate: 'financial',
            serviceLocations: 'financial',
            upfrontPayment: 'financial',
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
                    industry: d.settings?.industry || d.industry || (d.businessProfile ? d.businessProfile.charAt(0).toUpperCase() + d.businessProfile.slice(1) : ''),
                    businessType: d.settings?.businessType || d.businessType || '',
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
                    buttonText: d.branding?.buttonText || 'Send Magic Link',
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
                businessProfile: (settings.industry || 'general').toLowerCase().replace(/[^a-z0-9]/g, '_'),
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
                'settings.operatingHoursStart': settings.operatingHoursStart,
                'settings.operatingHoursEnd': settings.operatingHoursEnd,
                'settings.timezone': settings.timezone,
                'settings.defaultSourcingStrategy': settings.defaultSourcingStrategy || 'optimal',
                'settings.defaultVendorId': settings.defaultVendorId || '',
                'settings.situationRules': settings.situationRules || {},
                'settings.dispatchMode': settings.dispatchMode || 'assign_and_schedule',
                'settings.deleteJobRoles': settings.deleteJobRoles || ['admin', 'owner', 'dispatcher'],
                'settings.deleteQuoteRoles': settings.deleteQuoteRoles || ['admin', 'owner', 'dispatcher'],
                'settings.jobScheduledNotification': {
                    enabled: settings.jobNotifEnabled ?? true,
                    timing: settings.jobNotifTiming || 'delayed',
                    delayMinutes: Number(settings.jobNotifDelayMinutes) || 30,
                    defaultChannel: settings.jobNotifDefaultChannel || 'customer_preference',
                    resetTimerOnReschedule: settings.jobNotifResetOnReschedule ?? true,
                    includeTrackingLink: true
                },
                'rateCard.baseHourlyRate': settings.baseHourlyRate,
                'rateCard.materialMarkup': settings.materialMarkup,
                'settings.equipmentQuotePolicy': settings.equipmentQuotePolicy || 'one_time_only',
                'settings.autoQueueEquipmentPO': settings.autoQueueEquipmentPO ?? true,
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
            return;
        }

        // If custom or no preconfigured services, call AI generator
        await generateServicesWithAI(specialtyName, sectorName);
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

                toast.success(`AI populated ${newServices.length} hierarchical trade capabilities & categories!`, { id: toastId });
            } else {
                throw new Error('AI returned no services');
            }
        } catch (err: any) {
            console.warn('[AI Services] Fallback to local catalog:', err);
            // Search built-in catalog for matching sector or specialty
            const fallbackSector = BUILTIN_INDUSTRY_CATALOG.find(s =>
                s.name.toLowerCase().includes((industry || '').toLowerCase()) ||
                s.specialties.some(sp => sp.name.toLowerCase().includes((businessType || '').toLowerCase()))
            ) || BUILTIN_INDUSTRY_CATALOG[0];

            const fallbackServices = fallbackSector.specialties[0]?.standardServices || [];
            if (fallbackServices.length > 0) {
                const mappedFallback: CatalogServiceItem[] = fallbackServices.map(s => ({
                    ...s,
                    active: true,
                    isFlatFee: Boolean(s.isFlatFee ?? (s.category === 'diagnostic' || s.category === 'maintenance' || (s.unit_price && s.unit_price > 0)))
                }));
                const defaultInv = getDefaultInventorySettings(fallbackSector.name);

                setSettings(prev => ({
                    ...prev,
                    servicesOffered: mappedFallback
                }));

                if (organization?.id) {
                    try {
                        const orgRef = doc(db, 'organizations', organization.id);
                        await updateDoc(orgRef, {
                            'settings.servicesOffered': mappedFallback,
                            'inventorySettings.workCategories': defaultInv.workCategories,
                            'inventorySettings.toolCategories': defaultInv.toolCategories,
                            'inventorySettings.materialCategories': defaultInv.materialCategories,
                        });
                    } catch (e) {
                        console.error('Failed to sync fallback defaults to organization doc', e);
                    }
                }

                toast.success(`Loaded standard trade capabilities for ${fallbackSector.name}`, { id: toastId });
            } else {
                toast.error(`Unable to auto-generate services for this trade. You can add them manually.`, { id: toastId });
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
                { id: 'workflow', label: 'Workflow Setup', icon: Workflow },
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
                { id: 'trackers', label: 'Asset Trackers & Alerts', icon: Radio },
                { id: 'categories', label: 'Categories', icon: Tags },
            ]
        },
        {
            label: 'Financial',
            tabs: [
                { id: 'billing', label: 'Plan & Billing', icon: CreditCard },
                { id: 'financial', label: 'Rates & Taxes', icon: DollarSign },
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
                <p className="text-gray-500 mt-1">Manage your organization profile and preferences</p>
            </div>

            {/* Settings layout: vertical sidebar + content */}
            <div className="flex gap-6">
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

                {/* Mobile: horizontal tab scroller (fallback for small screens) */}
                <div className="md:hidden w-full mb-4">
                    <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-x-auto">
                        <div className="flex px-2 py-1 gap-1">
                            {tabs.map((tab) => {
                                const Icon = tab.icon;
                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${activeTab === tab.id
                                            ? 'bg-blue-50 text-blue-700'
                                            : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                                            }`}
                                    >
                                        <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Right content area */}
                <div className="flex-1 min-w-0">
                    <div className="bg-white rounded-lg shadow-sm overflow-hidden">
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
                        <div className="space-y-8">
                            {/* Highlight Banner if linked from Setup Checklist */}
                            {highlightParam === 'companyInfo' && (
                                <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 flex items-start justify-between gap-3 shadow-sm animate-in fade-in duration-200">
                                    <div className="flex items-start gap-3">
                                        <Sparkles className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
                                        <div>
                                            <h4 className="font-bold text-amber-900 text-sm flex items-center gap-2">
                                                Setup Checklist: Company Profile, Service Locations & Services Catalog
                                                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">
                                                    Action Needed
                                                </span>
                                            </h4>
                                            <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                                                Define your business name, pick your service trade, configure service areas, and let AI automatically draft your standard services catalog below.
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

                            {/* Section 1: Business Identity & Branding */}
                            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
                                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                                    <div className="flex items-center gap-2.5">
                                        <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                                            <Building2 className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h2 className="text-base font-bold text-slate-900">Company Identification & Brand</h2>
                                            <p className="text-xs text-slate-500">Core legal name, customer-facing brand, and primary contact details</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {getPlanBadge()}
                                    </div>
                                </div>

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
                            </div>

                            {/* Section 2: Industry Trade & Business Specialty (AI-Powered) */}
                            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                                    <div className="flex items-center gap-2.5">
                                        <div className="p-2 rounded-xl bg-purple-50 text-purple-600">
                                            <Briefcase className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h2 className="text-base font-bold text-slate-900">Industry Trade & Business Specialty</h2>
                                            <p className="text-xs text-slate-500">
                                                Search or type your trade to automatically configure relevant services and market rates
                                            </p>
                                        </div>
                                    </div>
                                    {settings.businessType && (
                                        <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-purple-100 text-purple-800 flex items-center gap-1">
                                            <Sparkles className="w-3 h-3" />
                                            {settings.businessType}
                                        </span>
                                    )}
                                </div>

                                <div className="space-y-3">
                                    <label className="block text-xs font-semibold text-slate-700">
                                        Select Trade Sector & Business Specialty (Searchable Dropdown)
                                    </label>
                                    <IndustrySearchDropdown
                                        selectedSectorName={settings.industry}
                                        selectedSpecialtyName={settings.businessType}
                                        onSelect={handleSelectIndustry}
                                        orgId={organization?.id}
                                    />
                                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                                        <span>
                                            💡 You can type any trade (e.g. "Residential Plumbing", "HVAC", "Pool Cleaning", "Luxury Landscaping") or type a custom niche.
                                        </span>
                                        {settings.businessType && (
                                            <button
                                                type="button"
                                                onClick={() => generateServicesWithAI(settings.businessType, settings.industry)}
                                                disabled={isGeneratingServices}
                                                className="text-indigo-600 hover:text-indigo-800 font-medium inline-flex items-center gap-1"
                                            >
                                                <Sparkles className="w-3.5 h-3.5" />
                                                Regenerate Services with AI
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Section 3: Service Locations & Dispatch Coverage */}
                            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                                    <div className="flex items-center gap-2.5">
                                        <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                                            <MapPin className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h2 className="text-base font-bold text-slate-900">Service Locations & Dispatch Radius</h2>
                                            <p className="text-xs text-slate-500">
                                                Define headquarters base address, covered cities/neighborhoods, and dispatch radius
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <ServiceLocationsManager
                                    primaryLocation={settings.primaryServiceLocation || {}}
                                    onPrimaryLocationChange={(loc) => handleInputChange('primaryServiceLocation', loc)}
                                    serviceAreas={settings.serviceAreas || []}
                                    onServiceAreasChange={(areas) => handleInputChange('serviceAreas', areas)}
                                />
                            </div>

                            {/* Section 4: Trade Capabilities & Services Hierarchy (AI Scope Grounding) */}
                            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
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
                            </div>


                            {/* Floating / Sticky Save Bar */}
                            <div className="sticky bottom-6 z-20 bg-white/95 backdrop-blur-md border border-slate-300 rounded-2xl p-4 shadow-xl flex items-center justify-between gap-4">
                                <div className="flex items-center gap-2">
                                    <CheckCircle className={`w-5 h-5 ${saveSuccess ? 'text-emerald-600' : 'text-slate-400'}`} />
                                    <div>
                                        <div className="text-xs font-semibold text-slate-900">
                                            {saveSuccess ? 'All changes saved to cloud!' : 'Ready to save profile & sync services'}
                                        </div>
                                        <div className="text-[11px] text-slate-500">
                                            Active services will sync directly into your billable catalog for New Job, Quotes, and Customer Portal.
                                        </div>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleSave}
                                    disabled={isSaving}
                                    className="px-6 py-2.5 text-sm font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-md transition-all flex items-center gap-2 disabled:opacity-50 flex-shrink-0"
                                >
                                    {isSaving ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            Saving & Syncing...
                                        </>
                                    ) : (
                                        <>
                                            <Save className="w-4 h-4" />
                                            Save Profile & Sync Catalog
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Email Settings Tab */}
                    {activeTab === 'email' && (
                        <div className="space-y-6">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Email Routing & Automation</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Configure your service inbox. Your custom prefix creates your inbound email address (<span className="font-mono">prefix@dispatch-box.com</span>). Aliases let you route department emails. Forwarding forwards emails to your personal inbox, and Reply-As Proxy allows you to respond dynamically through our servers, shielding your personal address.
                                    </p>
                                </div>
                            </div>
                            <div>
                                <h2 className="text-lg font-semibold text-gray-900 mb-4">Email Configuration</h2>

                                <div className="space-y-4">
                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                        <div className="flex items-start gap-3">
                                            <Mail className="w-5 h-5 text-blue-600 mt-0.5" />
                                            <div>
                                                <h3 className="font-medium text-blue-900">Service Email Address</h3>
                                                <p className="text-sm text-blue-700 mt-1">
                                                    {settings.emailPrefix ? (
                                                        <>Your service email: <span className="font-mono font-semibold">{settings.emailPrefix}@dispatch-box.com</span></>
                                                    ) : (
                                                        'No email prefix configured. Contact support to set up your service email.'
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            From Name (Outbound Emails)
                                        </label>
                                        <input
                                            type="text"
                                            value={settings.fromName}
                                            onChange={(e) => handleInputChange('fromName', e.target.value)}
                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                            placeholder="ACME HVAC Support"
                                        />
                                        <p className="text-xs text-gray-400 mt-1">This name will appear in emails sent to customers</p>
                                    </div>

                                    {/* Email Aliases Management */}
                                    <div className="border-t pt-4">
                                        <div className="flex items-center gap-2 mb-3">
                                            <AtSign className="w-4 h-4 text-indigo-600" />
                                            <div>
                                                <label className="text-sm font-medium text-gray-700">
                                                    Email Aliases
                                                </label>
                                                <p className="text-xs text-gray-500">
                                                    Create department addresses that route to your organization. Just type the prefix — <span className="font-mono font-semibold">.{settings.emailPrefix || 'yourcompany'}@dispatch-box.com</span> is added automatically.
                                                </p>
                                            </div>
                                        </div>

                                        {/* Existing aliases — show as tag chips */}
                                        {settings.emailAliases.length > 0 && (
                                            <div className="flex flex-wrap gap-2 mb-3">
                                                {settings.emailAliases.map((alias, i) => {
                                                    // Derive display label: "support.hitopplumbers" → "support"
                                                    const prefix = settings.emailPrefix || '';
                                                    const label = prefix && alias.endsWith(`.${prefix}`)
                                                        ? alias.replace(`.${prefix}`, '')
                                                        : alias;
                                                    return (
                                                        <span
                                                            key={i}
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 text-sm text-indigo-800 font-medium"
                                                            title={`${alias}@dispatch-box.com`}
                                                        >
                                                            <Mail className="w-3.5 h-3.5 text-indigo-500" />
                                                            <span className="font-semibold">{label}</span>
                                                            <span className="text-indigo-400 font-normal">.{prefix}@dispatch-box.com</span>
                                                            <button
                                                                onClick={() => {
                                                                    handleInputChange('emailAliases',
                                                                        settings.emailAliases.filter((_: string, idx: number) => idx !== i)
                                                                    );
                                                                }}
                                                                className="ml-1 p-0.5 rounded-full hover:bg-indigo-200 transition-colors"
                                                                title="Remove alias"
                                                            >
                                                                <X className="w-3 h-3 text-indigo-600" />
                                                            </button>
                                                        </span>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {/* Add new alias — user types only the label, company suffix is fixed */}
                                        <div className="flex items-center gap-2">
                                            <div className="relative flex-1 max-w-md">
                                                <input
                                                    type="text"
                                                    id="new-alias-input"
                                                    placeholder="e.g., support"
                                                    className="w-full px-4 py-2 pr-56 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm font-mono"
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            const input = e.target as HTMLInputElement;
                                                            const label = input.value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
                                                            const fullAlias = label ? `${label}.${settings.emailPrefix}` : '';
                                                            if (fullAlias && !settings.emailAliases.includes(fullAlias)) {
                                                                handleInputChange('emailAliases', [...settings.emailAliases, fullAlias]);
                                                                input.value = '';
                                                            }
                                                        }
                                                    }}
                                                />
                                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400 pointer-events-none font-mono">
                                                    .{settings.emailPrefix || 'yourcompany'}@dispatch-box.com
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const input = document.getElementById('new-alias-input') as HTMLInputElement;
                                                    if (!input) return;
                                                    const label = input.value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '');
                                                    const fullAlias = label ? `${label}.${settings.emailPrefix}` : '';
                                                    if (fullAlias && !settings.emailAliases.includes(fullAlias)) {
                                                        handleInputChange('emailAliases', [...settings.emailAliases, fullAlias]);
                                                        input.value = '';
                                                    }
                                                }}
                                                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors"
                                            >
                                                <Plus className="w-4 h-4" />
                                                Add
                                            </button>
                                        </div>

                                        {settings.emailAliases.length === 0 && (
                                            <div className="mt-3 bg-gray-50 border border-gray-200 rounded-lg p-3">
                                                <p className="text-xs text-gray-500">
                                                    💡 <strong>Tip:</strong> Type a department name like <span className="font-mono font-semibold">support</span>, <span className="font-mono font-semibold">billing</span>, or <span className="font-mono font-semibold">emergency</span> and it becomes <span className="font-mono">support.{settings.emailPrefix || 'yourcompany'}@dispatch-box.com</span>. Each alias routes to your org and tags the ticket for department filtering.
                                                </p>
                                            </div>
                                        )}
                                    </div>


                                    <div className="border-t pt-4">
                                        <div className="flex items-center justify-between mb-3">
                                            <div>
                                                <label className="text-sm font-medium text-gray-700">
                                                    Forward Inbound Emails
                                                </label>
                                                <p className="text-xs text-gray-500">Forward a copy of every non-spam inbound email to your personal inbox</p>
                                            </div>
                                            <button
                                                onClick={() => handleInputChange('forwardingEnabled', !settings.forwardingEnabled)}
                                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${settings.forwardingEnabled ? 'bg-blue-600' : 'bg-gray-200'
                                                    }`}
                                            >
                                                <span
                                                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${settings.forwardingEnabled ? 'translate-x-6' : 'translate-x-1'
                                                        }`}
                                                />
                                            </button>
                                        </div>

                                        {settings.forwardingEnabled && (
                                            <div className="space-y-4 ml-1 pl-4 border-l-2 border-blue-100">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        Forward To
                                                    </label>
                                                    <input
                                                        type="email"
                                                        value={settings.forwardTo}
                                                        onChange={(e) => handleInputChange('forwardTo', e.target.value)}
                                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                        placeholder="owner@acmeplumbing.com"
                                                    />
                                                    <p className="text-xs text-gray-400 mt-1">Your real email address where forwarded emails will arrive</p>
                                                </div>

                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <label className="text-sm font-medium text-gray-700">
                                                            Reply-As Proxy
                                                        </label>
                                                        <p className="text-xs text-gray-500">When you reply to forwarded emails, your reply will be sent from your {settings.emailPrefix || 'service'}@dispatch-box.com address instead of your personal email</p>
                                                    </div>
                                                    <button
                                                        onClick={() => handleInputChange('replyAsProxy', !settings.replyAsProxy)}
                                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors flex-shrink-0 ml-4 ${settings.replyAsProxy ? 'bg-indigo-600' : 'bg-gray-200'
                                                            }`}
                                                    >
                                                        <span
                                                            className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${settings.replyAsProxy ? 'translate-x-6' : 'translate-x-1'
                                                                }`}
                                                        />
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="border-t pt-4">
                                        <div className="flex items-center justify-between mb-3">
                                            <div>
                                                <label className="text-sm font-medium text-gray-700">
                                                    Auto-Reply
                                                </label>
                                                <p className="text-xs text-gray-500">Send automatic confirmation when customers email you</p>
                                            </div>
                                            <button
                                                onClick={() => handleInputChange('autoReplyEnabled', !settings.autoReplyEnabled)}
                                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${settings.autoReplyEnabled ? 'bg-blue-600' : 'bg-gray-200'
                                                    }`}
                                            >
                                                <span
                                                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${settings.autoReplyEnabled ? 'translate-x-6' : 'translate-x-1'
                                                        }`}
                                                />
                                            </button>
                                        </div>

                                        {settings.autoReplyEnabled && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    Auto-Reply Template
                                                </label>
                                                <textarea
                                                    value={settings.autoReplyTemplate}
                                                    onChange={(e) => handleInputChange('autoReplyTemplate', e.target.value)}
                                                    rows={4}
                                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    placeholder="Thank you for contacting us..."
                                                />
                                            </div>
                                        )}
                                    </div>

                                    <div className="border-t pt-4">
                                        <div className="flex items-center justify-between mb-3">
                                            <div>
                                                <label className="text-sm font-medium text-gray-700">
                                                    Email Signature
                                                </label>
                                                <p className="text-xs text-gray-500">Automatically append a signature to outgoing emails</p>
                                            </div>
                                            <button
                                                onClick={() => handleInputChange('emailSignatureEnabled', !settings.emailSignatureEnabled)}
                                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${settings.emailSignatureEnabled ? 'bg-blue-600' : 'bg-gray-200'
                                                    }`}
                                            >
                                                <span
                                                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${settings.emailSignatureEnabled ? 'translate-x-6' : 'translate-x-1'
                                                        }`}
                                                />
                                            </button>
                                        </div>

                                        {settings.emailSignatureEnabled && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Signature Builder
                                                </label>
                                                <EmailSignatureBuilder
                                                    value={settings.emailSignature || ''}
                                                    onChange={(val) => handleInputChange('emailSignature', val)}
                                                    orgPrimaryColor={settings.primaryColor || '#4F46E5'}
                                                    orgLogoUrl={settings.logoUrl || ''}
                                                    orgName={settings.name || ''}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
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

                    {/* Financial Settings Tab */}
                    {activeTab === 'financial' && (
                        <div className="space-y-6">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Financial Rates, Taxes & Procurement</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Configure your pricing parameters. Your Hourly Rate, Markup, and Travel Fees are used by the AI to compute quote recommendations. Location-Based Tax rates automatically apply sales taxes based on job locations. Upfront Payment policies require deposits prior to job booking.
                                    </p>
                                </div>
                            </div>
                            <div>
                                <h2 className="text-lg font-semibold text-gray-900 mb-4">Financial Settings</h2>
                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div
                                            id="setting-field-baseHourlyRate"
                                            className={`p-3 rounded-xl transition-all duration-500 ${highlightParam === 'baseHourlyRate' ? 'bg-amber-50 ring-4 ring-amber-400 shadow-lg' : ''}`}
                                        >
                                            <div className="flex items-center justify-between mb-1">
                                                <label className="block text-sm font-medium text-gray-700">
                                                    Base Hourly Rate ($/hr)
                                                </label>
                                                {highlightParam === 'baseHourlyRate' && (
                                                    <span className="text-[10px] font-bold text-amber-800 bg-amber-200 px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                                                        Required
                                                    </span>
                                                )}
                                            </div>
                                            <div className="relative max-w-xs">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                                                <input
                                                    type="number"
                                                    value={settings.baseHourlyRate}
                                                    onChange={(e) => handleInputChange('baseHourlyRate', parseFloat(e.target.value) || 0)}
                                                    min="0"
                                                    className={`w-full px-4 py-2 pl-7 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${highlightParam === 'baseHourlyRate' ? 'border-amber-400 bg-white font-semibold text-gray-900 ring-2 ring-amber-300' : 'border-gray-300'}`}
                                                />
                                            </div>
                                            <p className="text-xs text-gray-500 mt-1">Default hourly labor rate used by AI to generate quote estimates.</p>
                                        </div>
                                        <div
                                            id="setting-field-materialMarkup"
                                            className={`p-3 rounded-xl transition-all duration-500 ${highlightParam === 'materialMarkup' ? 'bg-amber-50 ring-4 ring-amber-400 shadow-lg' : ''}`}
                                        >
                                            <div className="flex items-center justify-between mb-1">
                                                <label className="block text-sm font-medium text-gray-700">
                                                    Default Material Markup (%)
                                                </label>
                                                {highlightParam === 'materialMarkup' && (
                                                    <span className="text-[10px] font-bold text-amber-800 bg-amber-200 px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                                                        Required
                                                    </span>
                                                )}
                                            </div>
                                            <div className="relative max-w-xs">
                                                <input
                                                    type="number"
                                                    value={settings.materialMarkup}
                                                    onChange={(e) => handleInputChange('materialMarkup', parseFloat(e.target.value) || 0)}
                                                    min="0"
                                                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${highlightParam === 'materialMarkup' ? 'border-amber-400 bg-white font-semibold text-gray-900 ring-2 ring-amber-300' : 'border-gray-300'}`}
                                                />
                                                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                                    <span className="text-gray-500">%</span>
                                                </div>
                                            </div>
                                            <p className="text-xs text-gray-500 mt-1">Default markup added to materials inventory prices on quotes.</p>
                                        </div>
                                    </div>

                                    {/* Drive Time & Travel Settings (Separated Duration and Fee) */}
                                    <div
                                        id="setting-field-driveTimeCharge"
                                        className={`p-4 rounded-xl border transition-all duration-500 ${
                                            highlightParam === 'driveTimeCharge' || highlightParam === 'defaultDriveTime' || highlightParam === 'driveTime'
                                                ? 'bg-amber-50/80 border-amber-400 ring-4 ring-amber-300/80 shadow-md'
                                                : 'bg-gray-50/70 border-gray-200'
                                        }`}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                            <div className="flex items-center gap-2">
                                                <Car className="w-4 h-4 text-blue-600" />
                                                <h4 className="text-sm font-semibold text-gray-900">
                                                    Drive Time & Travel Settings
                                                </h4>
                                                <span className="text-[11px] font-medium bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full border border-gray-200">
                                                    Optional
                                                </span>
                                            </div>
                                            {(highlightParam === 'driveTimeCharge' || highlightParam === 'defaultDriveTime' || highlightParam === 'driveTime') && (
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] font-bold text-amber-800 bg-amber-200 px-2.5 py-1 rounded-full uppercase tracking-wider animate-pulse">
                                                        Action Requested
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={handleSave}
                                                        disabled={isSaving}
                                                        className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-medium px-3 py-1 rounded-lg flex items-center gap-1 shadow-sm transition"
                                                    >
                                                        <Save className="w-3 h-3" />
                                                        Save Changes
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                        <p className="text-xs text-gray-500 mb-4 leading-relaxed">
                                            Configure your optional default drive time duration and travel fee separately. You may specify transit duration without a fee, charge a fee without a default duration, configure both, or leave both disabled.
                                        </p>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {/* Field 1: Optional Default Drive Time (Duration) */}
                                            <div className="bg-white p-3.5 rounded-lg border border-gray-200 shadow-sm flex flex-col justify-between">
                                                <div>
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <label className="block text-xs font-semibold text-gray-800 flex items-center gap-1.5">
                                                            <Clock className="w-3.5 h-3.5 text-orange-500" />
                                                            Default Drive Time (Duration)
                                                        </label>
                                                        <span className="text-[10px] text-gray-400 uppercase font-medium">Optional</span>
                                                    </div>
                                                    <div className="relative">
                                                        <input
                                                            type="number"
                                                            value={settings.defaultDriveTimeMinutes || ''}
                                                            onChange={(e) => handleInputChange('defaultDriveTimeMinutes', Math.max(0, parseInt(e.target.value) || 0))}
                                                            placeholder="0 (None / Disabled)"
                                                            min="0"
                                                            step="5"
                                                            className="w-full px-3 py-2 pr-14 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-gray-400"
                                                        />
                                                        <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-xs text-gray-500 font-medium">
                                                            mins
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 mt-2 text-[11px] text-gray-500">
                                                        <span>Presets:</span>
                                                        {[15, 30, 45, 60].map((mins) => (
                                                            <button
                                                                key={mins}
                                                                type="button"
                                                                onClick={() => handleInputChange('defaultDriveTimeMinutes', mins)}
                                                                className={`px-1.5 py-0.5 rounded border text-[10px] transition ${
                                                                    settings.defaultDriveTimeMinutes === mins
                                                                        ? 'bg-blue-50 border-blue-400 text-blue-700 font-bold'
                                                                        : 'bg-gray-50 border-gray-200 hover:bg-gray-100 text-gray-600'
                                                                }`}
                                                            >
                                                                {mins}m
                                                            </button>
                                                        ))}
                                                        {settings.defaultDriveTimeMinutes ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleInputChange('defaultDriveTimeMinutes', 0)}
                                                                className="text-[10px] text-red-500 hover:underline ml-auto"
                                                            >
                                                                Clear
                                                            </button>
                                                        ) : null}
                                                    </div>
                                                </div>
                                                <p className="text-[11px] text-gray-500 mt-3 leading-relaxed border-t pt-2">
                                                    Estimated transit buffer in minutes between jobs. Used by the Solopreneur Calendar and Dispatcher to prevent overlapping appointments.
                                                </p>
                                            </div>

                                            {/* Field 2: Optional Drive Time Cost (Fee) */}
                                            <div className="bg-white p-3.5 rounded-lg border border-gray-200 shadow-sm flex flex-col justify-between">
                                                <div>
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <label className="block text-xs font-semibold text-gray-800 flex items-center gap-1.5">
                                                            <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                                                            Drive Time Cost / Travel Fee ($)
                                                        </label>
                                                        <span className="text-[10px] text-gray-400 uppercase font-medium">Optional</span>
                                                    </div>
                                                    <div className="relative">
                                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium">$</span>
                                                        <input
                                                            type="number"
                                                            value={settings.driveTimeCharge || ''}
                                                            onChange={(e) => handleInputChange('driveTimeCharge', Math.max(0, parseFloat(e.target.value) || 0))}
                                                            placeholder="0.00 (No fee)"
                                                            min="0"
                                                            step="5"
                                                            className="w-full px-3 py-2 pl-7 pr-12 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-blue-500 focus:border-transparent placeholder-gray-400"
                                                        />
                                                        <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-xs text-gray-500 font-medium">
                                                            flat fee
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 mt-2 text-[11px] text-gray-500">
                                                        <span>Presets:</span>
                                                        {[25, 35, 50, 75].map((amt) => (
                                                            <button
                                                                key={amt}
                                                                type="button"
                                                                onClick={() => handleInputChange('driveTimeCharge', amt)}
                                                                className={`px-1.5 py-0.5 rounded border text-[10px] transition ${
                                                                    settings.driveTimeCharge === amt
                                                                        ? 'bg-emerald-50 border-emerald-400 text-emerald-700 font-bold'
                                                                        : 'bg-gray-50 border-gray-200 hover:bg-gray-100 text-gray-600'
                                                                }`}
                                                            >
                                                                ${amt}
                                                            </button>
                                                        ))}
                                                        {settings.driveTimeCharge ? (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleInputChange('driveTimeCharge', 0)}
                                                                className="text-[10px] text-red-500 hover:underline ml-auto"
                                                            >
                                                                Clear ($0)
                                                            </button>
                                                        ) : null}
                                                    </div>
                                                </div>
                                                <p className="text-[11px] text-gray-500 mt-3 leading-relaxed border-t pt-2">
                                                    Flat travel charge or dispatch fee added to job estimates and customer quotes to recover fuel, mileage, and transit expenses.
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Equipment Quoting & Tool Procurement Policy */}
                                    <div
                                        id="setting-field-equipmentPolicy"
                                        className={`border-t pt-5 mt-5 p-4 rounded-xl border border-slate-200 bg-white transition-all duration-500 ${
                                            highlightParam === 'equipmentPolicy' || highlightParam === 'equipmentQuotePolicy'
                                                ? 'bg-amber-50/80 border-amber-400 ring-4 ring-amber-300/80 shadow-md'
                                                : 'bg-slate-50/50'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 mb-2">
                                            <Wrench className="w-5 h-5 text-indigo-600" />
                                            <div>
                                                <h4 className="text-sm font-bold text-gray-900">
                                                    Equipment Quoting & Tool Procurement Policy
                                                </h4>
                                                <p className="text-xs text-gray-500">
                                                    Control how AI and estimators handle tools and equipment on customer quotes vs internal procurement.
                                                </p>
                                            </div>
                                        </div>

                                        <div className="space-y-4 mt-4">
                                            <div>
                                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">
                                                    Default Equipment Quoting Behavior
                                                </label>
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                    {[
                                                        {
                                                            id: 'one_time_only',
                                                            title: 'One-Time / Rentals Only',
                                                            badge: 'Recommended',
                                                            badgeColor: 'bg-emerald-100 text-emerald-800',
                                                            desc: 'Charge customers only for job-specific or disposable equipment. Reusable shop tools (e.g., wrenches, snakes) are absorbed by the company ($0.00) and queued for purchase.'
                                                        },
                                                        {
                                                            id: 'all',
                                                            title: 'Bill All Equipment',
                                                            badge: 'Full Pass-Through',
                                                            badgeColor: 'bg-blue-100 text-blue-800',
                                                            desc: 'Every equipment item identified by AI or added by estimators is marked up and billed to the customer by default.'
                                                        },
                                                        {
                                                            id: 'internal_only',
                                                            title: 'Internal Only ($0.00)',
                                                            badge: 'Company Absorbed',
                                                            badgeColor: 'bg-purple-100 text-purple-800',
                                                            desc: 'Equipment is never billed directly to the customer. All equipment needs are routed to the procurement purchase order queue.'
                                                        }
                                                    ].map((opt) => {
                                                        const isSelected = (settings.equipmentQuotePolicy || 'one_time_only') === opt.id;
                                                        return (
                                                            <div
                                                                key={opt.id}
                                                                onClick={() => handleInputChange('equipmentQuotePolicy', opt.id)}
                                                                className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                                                                    isSelected
                                                                        ? 'border-indigo-600 bg-indigo-50/70 shadow-xs ring-1 ring-indigo-500'
                                                                        : 'border-slate-200 hover:border-slate-300 bg-white'
                                                                }`}
                                                            >
                                                                <div className="flex items-center justify-between gap-1 mb-1">
                                                                    <span className="font-bold text-xs text-slate-900">{opt.title}</span>
                                                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${opt.badgeColor}`}>
                                                                        {opt.badge}
                                                                    </span>
                                                                </div>
                                                                <p className="text-[11px] text-slate-500 leading-relaxed">
                                                                    {opt.desc}
                                                                </p>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div className="pt-2">
                                                <label className="flex items-start gap-2.5 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={settings.autoQueueEquipmentPO ?? true}
                                                        onChange={(e) => handleInputChange('autoQueueEquipmentPO', e.target.checked)}
                                                        className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500 mt-0.5"
                                                    />
                                                    <div className="text-xs">
                                                        <span className="font-semibold text-gray-800">
                                                            Automatically Queue Equipment in Procurement Backlog
                                                        </span>
                                                        <p className="text-gray-500 mt-0.5">
                                                            When equipment items are added to quotes (especially company-funded tools), automatically surface them in <strong>Purchase Orders &gt; Backlog</strong> so purchasing managers can issue POs.
                                                        </p>
                                                    </div>
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Operating Hours & Timezone */}
                                    <div
                                        id="setting-field-operatingHours"
                                        className={`border-t pt-5 mt-5 p-3 rounded-xl transition-all duration-500 ${highlightParam === 'operatingHours' ? 'bg-amber-50 ring-4 ring-amber-400 shadow-lg' : ''}`}
                                    >
                                        <h3 className="text-sm font-semibold text-gray-900 mb-1 flex items-center gap-2">
                                            <Clock className="w-4 h-4 text-blue-600" />
                                            Operating Hours & Time Zone
                                        </h3>
                                        <p className="text-xs text-gray-500 mb-3">Set your company's time zone and working hours. The Schedule Appointment picker will only show time slots during these hours, adjusted for your time zone.</p>
                                        
                                        {/* Timezone */}
                                        <div className="mb-4 max-w-md">
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Company Time Zone</label>
                                            <select
                                                value={settings.timezone}
                                                onChange={(e) => handleInputChange('timezone', e.target.value)}
                                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                            >
                                                <optgroup label="US Time Zones">
                                                    <option value="America/New_York">Eastern Time (ET) — New York</option>
                                                    <option value="America/Chicago">Central Time (CT) — Chicago</option>
                                                    <option value="America/Denver">Mountain Time (MT) — Denver</option>
                                                    <option value="America/Phoenix">Mountain Time (no DST) — Phoenix</option>
                                                    <option value="America/Los_Angeles">Pacific Time (PT) — Los Angeles</option>
                                                    <option value="America/Anchorage">Alaska Time (AKT) — Anchorage</option>
                                                    <option value="Pacific/Honolulu">Hawaii Time (HST) — Honolulu</option>
                                                </optgroup>
                                                <optgroup label="Other">
                                                    <option value="America/Toronto">Eastern — Toronto</option>
                                                    <option value="America/Vancouver">Pacific — Vancouver</option>
                                                    <option value="Europe/London">GMT — London</option>
                                                    <option value="Europe/Berlin">CET — Berlin</option>
                                                    <option value="Asia/Tokyo">JST — Tokyo</option>
                                                    <option value="Australia/Sydney">AEST — Sydney</option>
                                                </optgroup>
                                            </select>
                                            <p className="text-[10px] text-gray-400 mt-1">
                                                Your browser detected: {Intl.DateTimeFormat().resolvedOptions().timeZone}
                                            </p>
                                        </div>

                                        {/* Start/End Hours */}
                                        <div className="grid grid-cols-2 gap-4 max-w-md">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                                                <select
                                                    value={settings.operatingHoursStart}
                                                    onChange={(e) => handleInputChange('operatingHoursStart', parseInt(e.target.value))}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                >
                                                    {Array.from({ length: 18 }, (_, i) => i + 5).map(h => (
                                                        <option key={h} value={h}>
                                                            {h === 0 ? '12:00 AM' : h < 12 ? `${h}:00 AM` : h === 12 ? '12:00 PM' : `${h - 12}:00 PM`}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                                                <select
                                                    value={settings.operatingHoursEnd}
                                                    onChange={(e) => handleInputChange('operatingHoursEnd', parseInt(e.target.value))}
                                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                >
                                                    {Array.from({ length: 18 }, (_, i) => i + 5).map(h => (
                                                        <option key={h} value={h} disabled={h <= settings.operatingHoursStart}>
                                                            {h === 0 ? '12:00 AM' : h < 12 ? `${h}:00 AM` : h === 12 ? '12:00 PM' : `${h - 12}:00 PM`}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>
                                        <p className="text-[10px] text-gray-400 mt-2">
                                            Schedule available {settings.operatingHoursStart < 12 ? `${settings.operatingHoursStart}:00 AM` : settings.operatingHoursStart === 12 ? '12:00 PM' : `${settings.operatingHoursStart - 12}:00 PM`}
                                            {' – '}
                                            {settings.operatingHoursEnd < 12 ? `${settings.operatingHoursEnd}:00 AM` : settings.operatingHoursEnd === 12 ? '12:00 PM' : `${settings.operatingHoursEnd - 12}:00 PM`}
                                            {' '}({settings.timezone.replace(/_/g, ' ').split('/').pop()})
                                        </p>
                                    </div>


                                    {user?.site_admin && (
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Default Platform Fee (%)
                                        </label>
                                        <div className="relative max-w-xs">
                                            <input
                                                type="number"
                                                value={settings.defaultPlatformFeePercent || 0}
                                                onChange={(e) => handleInputChange('defaultPlatformFeePercent', parseFloat(e.target.value) || 0)}
                                                step="0.01"
                                                min="0"
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                            />
                                            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                                <span className="text-gray-500">%</span>
                                            </div>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-1">
                                            This is the percentage of payments you keep (e.g., 4.4%). It should cover Stripe's 2.9% fee plus your desired profit.
                                        </p>
                                    </div>
                                    )}
                                </div>
                            </div>

                            {/* Location-Based Tax Rates Card */}
                            <div className="border-t pt-6">
                                <div className="flex items-center gap-3 mb-4">
                                    <MapPin className="w-5 h-5 text-indigo-600" />
                                    <div>
                                        <h3 className="text-lg font-semibold text-gray-900">Location-Based Tax Rates</h3>
                                        <p className="text-sm text-gray-500">Configure custom tax rates by state or region. Correct rates will auto-resolve on quotes based on the job's address.</p>
                                    </div>
                                </div>

                                <div className="space-y-4 max-w-4xl">
                                    {/* Configured Service Areas List */}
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
                                                                        <label className="block text-[10px] text-slate-500 mb-0.5">State/Area (e.g. HI, CA)</label>
                                                                        <input
                                                                            type="text"
                                                                            value={editingLocState}
                                                                            onChange={(e) => setEditingLocState(e.target.value)}
                                                                            className="w-full text-sm px-3 py-1.5 border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                                                            placeholder="e.g. HI"
                                                                        />
                                                                    </div>
                                                                    <div className="flex-1 min-w-[140px]">
                                                                        <label className="block text-[10px] text-slate-500 mb-0.5">Tax Name (e.g. GET, Sales Tax)</label>
                                                                        <input
                                                                            type="text"
                                                                            value={editingLocTaxName}
                                                                            onChange={(e) => setEditingLocTaxName(e.target.value)}
                                                                            className="w-full text-sm px-3 py-1.5 border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                                                            placeholder="e.g. GET"
                                                                        />
                                                                    </div>
                                                                    <div className="w-[100px]">
                                                                        <label className="block text-[10px] text-slate-500 mb-0.5">Tax Rate (%)</label>
                                                                        <input
                                                                            type="number"
                                                                            value={editingLocTaxRate}
                                                                            onChange={(e) => setEditingLocTaxRate(parseFloat(e.target.value) || 0)}
                                                                            step="0.001"
                                                                            min="0"
                                                                            className="w-full text-sm px-3 py-1.5 border border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-right"
                                                                            placeholder="0.00"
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

                                                            <div className="flex items-center gap-2 self-end md:self-auto border-t md:border-t-0 pt-2 md:pt-0">
                                                                {isEditing ? (
                                                                    <>
                                                                        <button
                                                                            onClick={handleSaveEditLocation}
                                                                            className="flex items-center gap-1 px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 transition"
                                                                        >
                                                                            <CheckCircle className="w-3.5 h-3.5" /> Save
                                                                        </button>
                                                                        <button
                                                                            onClick={() => setEditingLocId(null)}
                                                                            className="px-3 py-1.5 bg-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-300 transition"
                                                                        >
                                                                            Cancel
                                                                        </button>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <button
                                                                            onClick={() => handleStartEditLocation(loc)}
                                                                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                                                                            title="Edit Location"
                                                                        >
                                                                            <Tags className="w-4 h-4" />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleDeleteLocation(loc.id)}
                                                                            className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition"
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

                                    {/* Add New Area Form */}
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
                                                    className="w-full text-sm px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-sans"
                                                    placeholder="e.g. Hawaii, California, HI, CA, United Kingdom, Canada, BC"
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
                                                className="w-full sm:w-auto px-5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-bold rounded-lg text-sm hover:from-indigo-700 hover:to-purple-700 transition shadow-sm disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2 h-[38px] flex-shrink-0 font-sans"
                                            >
                                                {loadingAI ? (
                                                    <>
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                        Analyzing...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Plus className="w-4 h-4" />
                                                        Add Location
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                        <p className="text-[11px] text-slate-400 mt-2 font-sans">
                                            💡 Enter a state, area, or country. AI will automatically research local tax laws for your trade and pre-fill the correct rates. You can edit them anytime in the list below.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Upfront Payment Policy */}
                            <div
                                id="setting-field-upfrontPayment"
                                className={`border-t pt-6 p-3 rounded-xl transition-all duration-500 ${highlightParam === 'upfrontPayment' ? 'bg-amber-50 ring-4 ring-amber-400 shadow-lg' : ''}`}
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <Shield className="w-5 h-5 text-blue-600" />
                                        <div>
                                            <h3 className="text-lg font-semibold text-gray-900">Upfront Payment Policy</h3>
                                            <p className="text-sm text-gray-500">Require customers to pay a deposit before service begins</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleInputChange('upfrontPaymentEnabled', !settings.upfrontPaymentEnabled)}
                                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${settings.upfrontPaymentEnabled ? 'bg-blue-600' : 'bg-gray-200'}`}
                                    >
                                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${settings.upfrontPaymentEnabled ? 'translate-x-6' : 'translate-x-1'}`} />
                                    </button>
                                </div>

                                {settings.upfrontPaymentEnabled && (
                                    <div className="ml-1 pl-4 border-l-2 border-blue-100 space-y-4">
                                        {/* Getting-started guidance */}
                                        {(settings.upfrontPaymentRules || []).length === 0 && (
                                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
                                                <Sparkles className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                                                <p className="text-sm text-amber-800">
                                                    <strong>New to deposits?</strong> Start with <em>"New Customers Only"</em> at 50%. This protects you from no-shows while keeping the experience smooth for returning clients. The AI voice agent will automatically mention the deposit and send a secure payment link after scheduling.
                                                </p>
                                            </div>
                                        )}

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">Default Deposit Rules</label>
                                            <div className="space-y-2 max-w-lg">
                                                {[
                                                    { id: 'always', label: 'Always Require Deposit', tip: 'Best for businesses under $50K/yr revenue. Eliminates payment risk but may reduce conversion for price-sensitive customers.' },
                                                    { id: 'new_customers_only', label: 'New Customers Only', tip: 'Most popular choice. Protects against no-shows from unproven customers while keeping the experience frictionless for repeat clients.' },
                                                    { id: 'over_threshold', label: 'Quotes Over $ Threshold', tip: 'Industry standard: require 50% deposit for jobs over $500. Covers material costs and commitment without nickel-and-diming small jobs.' },
                                                    { id: 'materials_only', label: '100% of Materials/Parts Cost', tip: 'Most accepted deposit type — customers understand paying for materials upfront. Ensures you\'re never out-of-pocket on parts.' },
                                                    { id: 'paid_estimate', label: 'Paid Estimate (flat fee for on-site evaluation)', tip: 'Charge $50–$150 for on-site evaluations. Filters out tire-kickers and compensates your tech\'s time. Deducted from the final invoice if work proceeds.' },
                                                ].map((rule) => {
                                                    const isChecked = (settings.upfrontPaymentRules || []).includes(rule.id);
                                                    return (
                                                        <div key={rule.id} className={`rounded-lg transition ${isChecked ? 'bg-blue-50 border border-blue-200' : 'hover:bg-gray-50'}`}>
                                                            <label className="flex items-start gap-3 cursor-pointer p-2.5">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={isChecked}
                                                                    onChange={() => {
                                                                        const currentRules = settings.upfrontPaymentRules || [];
                                                                        const newRules = isChecked
                                                                            ? currentRules.filter((r) => r !== rule.id)
                                                                            : [...currentRules, rule.id];
                                                                        handleInputChange('upfrontPaymentRules', newRules);
                                                                    }}
                                                                    className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500 mt-0.5"
                                                                />
                                                                <div className="flex-1 min-w-0">
                                                                    <span className="text-sm font-medium text-gray-800">{rule.label}</span>
                                                                    <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{rule.tip}</p>
                                                                </div>
                                                            </label>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                            <p className="text-xs text-gray-500 mt-2">
                                                Select all rules that apply. If multiple rules match a quote, the rule yielding the <strong>highest deposit amount</strong> will automatically be applied.
                                            </p>
                                        </div>

                                        {(settings.upfrontPaymentRules || []).includes('over_threshold') && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Threshold Amount</label>
                                                <div className="relative max-w-xs">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                                                    <input
                                                        type="number"
                                                        value={settings.upfrontOverThreshold}
                                                        onChange={(e) => handleInputChange('upfrontOverThreshold', parseFloat(e.target.value) || 0)}
                                                        min="0"
                                                        step="50"
                                                        className="w-full px-4 py-2 pl-7 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    />
                                                </div>
                                                <p className="text-xs text-gray-500 mt-1">Deposit required for quotes exceeding this amount</p>
                                            </div>
                                        )}

                                        {(settings.upfrontPaymentRules || []).includes('paid_estimate') && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Paid Estimate Fee</label>
                                                <div className="relative max-w-xs">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                                                    <input
                                                        type="number"
                                                        value={settings.upfrontPaidEstimateAmount}
                                                        onChange={(e) => handleInputChange('upfrontPaidEstimateAmount', parseFloat(e.target.value) || 0)}
                                                        min="0"
                                                        step="5"
                                                        className="w-full px-4 py-2 pl-7 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    />
                                                </div>
                                                <p className="text-xs text-gray-500 mt-1">Flat fee charged upfront for an on-site evaluation. Deducted from the final invoice if work proceeds.</p>
                                            </div>
                                        )}

                                        {(settings.upfrontPaymentRules || []).some(r => ['always', 'new_customers_only', 'over_threshold'].includes(r)) && (
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Default Deposit Percentage</label>
                                                <div className="relative max-w-xs">
                                                    <input
                                                        type="number"
                                                        value={settings.upfrontDepositPercent}
                                                        onChange={(e) => handleInputChange('upfrontDepositPercent', parseFloat(e.target.value) || 0)}
                                                        min="1"
                                                        max="100"
                                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                                    />
                                                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                                        <span className="text-gray-500">%</span>
                                                    </div>
                                                </div>
                                                <p className="text-xs text-gray-500 mt-1">Percentage of the quote total to collect upfront</p>
                                            </div>
                                        )}

                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Disclaimer</label>
                                            <textarea
                                                value={settings.upfrontDisclaimerText}
                                                onChange={(e) => handleInputChange('upfrontDisclaimerText', e.target.value)}
                                                rows={3}
                                                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                                                placeholder="This deposit is non-refundable..."
                                            />
                                            <p className="text-xs text-gray-500 mt-1">Shown to customers on the payment form. Include refund policy and terms.</p>
                                        </div>

                                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-start gap-2">
                                            <Info className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                                            <div className="text-sm text-blue-800">
                                                <p className="mb-1">When a deposit is required, the <strong>AI voice agent</strong> will automatically tell the customer about the deposit after scheduling and let them know to expect a payment link.</p>
                                                <p>A secure <strong>Stripe payment link</strong> is sent via text and email. Payment is processed securely — card details never touch your servers — and automatically deducted from the final invoice.</p>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Scope Change & Modification Approval Policy */}
                            <div
                                id="setting-field-scopeApprovalPolicy"
                                className="border-t pt-6 p-4 rounded-2xl bg-white border border-slate-200 shadow-xs"
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-sm">
                                            <Shield className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-lg font-bold text-gray-900 font-sans">Scope Change Approval Policy</h3>
                                                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                                                    Change Orders
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 font-sans">Configure when field scope modifications require re-approval and from whom</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4 max-w-2xl">
                                    {/* Trigger Rule */}
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">
                                            When does a scope change require approval?
                                        </label>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            {[
                                                { id: 'threshold', label: 'Over Cost / Percentage Threshold', desc: 'Approval required if cost increases by more than threshold' },
                                                { id: 'always', label: 'Always Require Approval', desc: 'Any addition or modification to scope requires signoff' },
                                                { id: 'materials_only', label: 'When Materials Added', desc: 'Labor modifications allowed; new parts require signoff' },
                                                { id: 'never', label: 'Pre-Authorized On-Site', desc: 'Technicians empowered to amend on-site without prior approval' }
                                            ].map((rule) => {
                                                const isSelected = settings.scopeApprovalPolicy.requireApproval === rule.id;
                                                return (
                                                    <div
                                                        key={rule.id}
                                                        onClick={() => setSettings(prev => ({
                                                            ...prev,
                                                            scopeApprovalPolicy: {
                                                                ...prev.scopeApprovalPolicy,
                                                                requireApproval: rule.id as any
                                                            }
                                                        }))}
                                                        className={`p-3 rounded-xl border cursor-pointer transition-all ${
                                                            isSelected
                                                                ? 'border-indigo-600 bg-indigo-50/70 shadow-xs'
                                                                : 'border-slate-200 hover:border-slate-300 bg-white'
                                                        }`}
                                                    >
                                                        <div className="font-semibold text-xs text-slate-900">{rule.label}</div>
                                                        <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{rule.desc}</div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Default Approver */}
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2">
                                            Who must approve scope changes by default?
                                        </label>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                            {[
                                                { id: 'both', label: 'Customer & Dispatcher', sub: 'Two-tier signoff' },
                                                { id: 'customer', label: 'Customer Only', sub: 'Via SMS, Email, or Glass' },
                                                { id: 'dispatcher', label: 'Dispatcher Only', sub: 'Internal review' },
                                                { id: 'none', label: 'No Approval', sub: 'Auto-authorized' }
                                            ].map((appr) => {
                                                const isSelected = settings.scopeApprovalPolicy.defaultApprover === appr.id;
                                                return (
                                                    <button
                                                        key={appr.id}
                                                        type="button"
                                                        onClick={() => setSettings(prev => ({
                                                            ...prev,
                                                            scopeApprovalPolicy: {
                                                                ...prev.scopeApprovalPolicy,
                                                                defaultApprover: appr.id as any
                                                            }
                                                        }))}
                                                        className={`p-2.5 rounded-xl border text-center transition-all ${
                                                            isSelected
                                                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                                        }`}
                                                    >
                                                        <div className="text-xs font-bold">{appr.label}</div>
                                                        <div className={`text-[10px] ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>{appr.sub}</div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Threshold Details if threshold-based */}
                                    {settings.scopeApprovalPolicy.requireApproval === 'threshold' && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                                                    Cost Threshold ($)
                                                </label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-sans text-xs">$</span>
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        step="25"
                                                        value={settings.scopeApprovalPolicy.costThreshold}
                                                        onChange={e => setSettings(prev => ({
                                                            ...prev,
                                                            scopeApprovalPolicy: {
                                                                ...prev.scopeApprovalPolicy,
                                                                costThreshold: parseFloat(e.target.value) || 0
                                                            }
                                                        }))}
                                                        className="w-full pl-7 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                                                    />
                                                </div>
                                                <p className="text-[10px] text-slate-400 mt-1 font-sans">
                                                    Changes exceeding this dollar amount require re-approval
                                                </p>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1 font-sans">
                                                    Percentage Increase (%)
                                                </label>
                                                <div className="relative">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="100"
                                                        value={settings.scopeApprovalPolicy.percentageThreshold}
                                                        onChange={e => setSettings(prev => ({
                                                            ...prev,
                                                            scopeApprovalPolicy: {
                                                                ...prev.scopeApprovalPolicy,
                                                                percentageThreshold: parseFloat(e.target.value) || 0
                                                            }
                                                        }))}
                                                        className="w-full pl-3 pr-7 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                                                    />
                                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 font-sans text-xs">%</span>
                                                </div>
                                                <p className="text-[10px] text-slate-400 mt-1 font-sans">
                                                    Changes increasing the quote by more than this % require re-approval
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Deletion & Audit Permissions Section */}
                            <div className="pt-6 border-t border-gray-200 mt-6">
                                            <div className="flex items-center gap-2 mb-4">
                                                <Trash2 className="w-5 h-5 text-red-600" />
                                                <div>
                                                    <h3 className="text-base font-bold text-gray-900 font-sans">Deletion & Audit Permissions</h3>
                                                    <p className="text-xs text-gray-500 font-sans">Configure which user roles are authorized to delete jobs and quotes. All deletions record audit logs.</p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 rounded-xl p-4 border border-slate-200 font-sans">
                                                {/* Job Deletion Permissions */}
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2 font-sans">Job Deletion Permission</label>
                                                    <div className="space-y-2">
                                                        {[
                                                            { role: 'admin', label: 'Admins & Owners', locked: true },
                                                            { role: 'dispatcher', label: 'Dispatchers', locked: false },
                                                            { role: 'technician', label: 'Technicians', locked: false }
                                                        ].map(({ role, label, locked }) => {
                                                            const isChecked = locked || (settings.deleteJobRoles || []).includes(role);
                                                            return (
                                                                <label key={role} className="flex items-center gap-2.5 text-xs text-gray-800 font-medium cursor-pointer">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isChecked}
                                                                        disabled={locked}
                                                                        onChange={(e) => {
                                                                            const current = settings.deleteJobRoles || ['admin', 'owner'];
                                                                            const updated = e.target.checked
                                                                                ? [...current, role]
                                                                                : current.filter(r => r !== role);
                                                                            handleInputChange('deleteJobRoles', Array.from(new Set(updated)));
                                                                        }}
                                                                        className="rounded text-red-600 focus:ring-red-500 w-4 h-4"
                                                                    />
                                                                    <span>{label}</span>
                                                                    {locked && <span className="text-[10px] text-gray-400 font-normal">(Always Authorized)</span>}
                                                                </label>
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                {/* Quote Deletion Permissions */}
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wide mb-2 font-sans">Quote Deletion Permission</label>
                                                    <div className="space-y-2">
                                                        {[
                                                            { role: 'admin', label: 'Admins & Owners', locked: true },
                                                            { role: 'dispatcher', label: 'Dispatchers', locked: false },
                                                            { role: 'technician', label: 'Technicians', locked: false }
                                                        ].map(({ role, label, locked }) => {
                                                            const isChecked = locked || (settings.deleteQuoteRoles || []).includes(role);
                                                            return (
                                                                <label key={role} className="flex items-center gap-2.5 text-xs text-gray-800 font-medium cursor-pointer">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isChecked}
                                                                        disabled={locked}
                                                                        onChange={(e) => {
                                                                            const current = settings.deleteQuoteRoles || ['admin', 'owner'];
                                                                            const updated = e.target.checked
                                                                                ? [...current, role]
                                                                                : current.filter(r => r !== role);
                                                                            handleInputChange('deleteQuoteRoles', Array.from(new Set(updated)));
                                                                        }}
                                                                        className="rounded text-red-600 focus:ring-red-500 w-4 h-4"
                                                                    />
                                                                    <span>{label}</span>
                                                                    {locked && <span className="text-[10px] text-gray-400 font-normal">(Always Authorized)</span>}
                                                                </label>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                        </div>
                    )}

                    {/* Legal & Terms Tab */}
                    {activeTab === 'legal' && (
                        <LegalTermsTab settings={settings} setSettings={setSettings} setSaveSuccess={setSaveSuccess} />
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
                        <div className="space-y-6">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Active Modules Toggle</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Turn features on or off to match your workflow. Disabling modules hides their navigation items and disables background automation. For example, disabling the Inventory module hides the materials/tools tab, while toggling SMS shuts down automated texting.
                                    </p>
                                </div>
                            </div>
                            <div>
                                <h2 className="text-lg font-semibold text-gray-900 mb-2">Manage Active Modules</h2>
                                <p className="text-sm text-gray-500 mb-6">Select which operational modules and specific features you would like to enable in the application. Background systems continue to sync data regardless of visibility, ensuring everything stays completely up-to-date.</p>

                                <div className="space-y-6 max-w-3xl">
                                    {/* MODULE 1: Comms Hub */}
                                    <div className={`p-5 border-2 rounded-xl transition-all duration-300 ${settings.moduleComms ? 'border-blue-500 bg-blue-50/5' : 'border-gray-200 bg-white'}`}>
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-4">
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm transition-all duration-300 ${settings.moduleComms ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                                                    <Mail size={24} />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                                                        💬 Communications Hub
                                                        <span className="text-[10px] font-semibold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">Email, SMS & AI Phone</span>
                                                    </h3>
                                                    <p className="text-xs text-gray-650 mt-1">Unified inbox workspace, outbound carbon-copy (CC) targets, real-time texting log, and AI receptionist voice summaries.</p>
                                                </div>
                                            </div>
                                            <div className="relative pt-1 flex items-center">
                                                <input 
                                                    type="checkbox" 
                                                    checked={settings.moduleComms} 
                                                    onChange={(e) => handleModuleToggle('moduleComms', e.target.checked)} 
                                                    className="sr-only" 
                                                    id="settings-toggle-comms"
                                                />
                                                <label htmlFor="settings-toggle-comms" className="cursor-pointer block">
                                                    <div className={`w-12 h-6 rounded-full transition-colors ${settings.moduleComms ? 'bg-blue-600' : 'bg-gray-300'}`}>
                                                        <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform absolute top-0.5 left-0.5 ${settings.moduleComms ? 'translate-x-6' : ''}`} />
                                                    </div>
                                                </label>
                                            </div>
                                        </div>

                                        {settings.moduleComms && (
                                            <div className="mt-4 pl-16 space-y-3 border-t pt-3 border-blue-100/50">
                                                {/* Sub-feature: Email */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <Mail className="w-4 h-4 text-blue-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">Email Client</span>
                                                            <p className="text-[11px] text-gray-500">Unified double-pane email client</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('moduleEmail', !settings.moduleEmail)}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.moduleEmail ? 'bg-blue-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.moduleEmail ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                                {/* Sub-feature: SMS */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <MessageSquare className="w-4 h-4 text-blue-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">Texting & SMS Log</span>
                                                            <p className="text-[11px] text-gray-500">Real-time SMS notifications and conversation history</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('moduleSms', !settings.moduleSms)}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.moduleSms ? 'bg-blue-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.moduleSms ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                                {/* Sub-feature: AI Phone Agent */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <Bot className="w-4 h-4 text-blue-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">AI Voice Receptionist</span>
                                                            <p className="text-[11px] text-gray-500">AI phone agent reception summaries and transcripts</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('moduleVoiceAgent', !settings.moduleVoiceAgent)}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.moduleVoiceAgent ? 'bg-blue-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.moduleVoiceAgent ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                                {/* Sub-feature: Automated Follow-up Engine */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <Clock className="w-4 h-4 text-blue-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">Automated Follow-up Engine</span>
                                                            <p className="text-[11px] text-gray-500">Post-job review requests, quote approval cadences, and re-engagement</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('moduleFollowup', !(settings.moduleFollowup ?? true))}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${(settings.moduleFollowup ?? true) ? 'bg-blue-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${(settings.moduleFollowup ?? true) ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* MODULE 2: Financial */}
                                    <div className={`p-5 border-2 rounded-xl transition-all duration-300 ${settings.moduleFinancial ? 'border-indigo-500 bg-indigo-50/5' : 'border-gray-200 bg-white'}`}>
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-4">
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm transition-all duration-300 ${settings.moduleFinancial ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                                                    <DollarSign size={24} />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                                                        💳 Invoicing & Estimates
                                                        <span className="text-[10px] font-semibold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">Billing & Quotes</span>
                                                    </h3>
                                                    <p className="text-xs text-gray-650 mt-1">Draft job estimates with tax and discount overlays, request secure client approvals, and issue card-collectable invoices.</p>
                                                </div>
                                            </div>
                                            <div className="relative pt-1 flex items-center">
                                                <input 
                                                    type="checkbox" 
                                                    checked={settings.moduleFinancial} 
                                                    onChange={(e) => handleModuleToggle('moduleFinancial', e.target.checked)} 
                                                    className="sr-only" 
                                                    id="settings-toggle-financial"
                                                />
                                                <label htmlFor="settings-toggle-financial" className="cursor-pointer block">
                                                    <div className={`w-12 h-6 rounded-full transition-colors ${settings.moduleFinancial ? 'bg-indigo-600' : 'bg-gray-300'}`}>
                                                        <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform absolute top-0.5 left-0.5 ${settings.moduleFinancial ? 'translate-x-6' : ''}`} />
                                                    </div>
                                                </label>
                                            </div>
                                        </div>

                                        {settings.moduleFinancial && (
                                            <div className="mt-4 pl-16 space-y-3 border-t pt-3 border-indigo-100/50">
                                                {/* Sub-feature: Quotes */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <ClipboardList className="w-4 h-4 text-indigo-505 text-indigo-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">Proposals & Estimates</span>
                                                            <p className="text-[11px] text-gray-500">Draft proposals and request client digital signoffs</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('moduleQuotes', !settings.moduleQuotes)}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.moduleQuotes ? 'bg-indigo-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.moduleQuotes ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                                {/* Sub-feature: Invoices */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <CreditCard className="w-4 h-4 text-indigo-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">Digital Invoicing</span>
                                                            <p className="text-[11px] text-gray-500">Generate checkout links and process credit cards</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('moduleInvoices', !settings.moduleInvoices)}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.moduleInvoices ? 'bg-indigo-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.moduleInvoices ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* MODULE 3: Inventory */}
                                    <div className={`p-5 border-2 rounded-xl transition-all duration-300 ${settings.moduleInventory ? 'border-teal-500 bg-teal-50/5' : 'border-gray-200 bg-white'}`}>
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-4">
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm transition-all duration-300 ${settings.moduleInventory ? 'bg-teal-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                                                    <Box size={24} />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                                                        📦 Inventory Tracking
                                                        <span className="text-[10px] font-semibold bg-teal-100 text-teal-700 px-2 py-0.5 rounded-full">Materials, Tools & Warehousing</span>
                                                    </h3>
                                                    <p className="text-xs text-gray-655 mt-1">Log parts, track stock levels with reorder thresholds, audit technician tools, and manage pre-dispatch staging docks.</p>
                                                </div>
                                            </div>
                                            <div className="relative pt-1 flex items-center">
                                                <input 
                                                    type="checkbox" 
                                                    checked={settings.moduleInventory} 
                                                    onChange={(e) => handleModuleToggle('moduleInventory', e.target.checked)} 
                                                    className="sr-only" 
                                                    id="settings-toggle-inventory"
                                                />
                                                <label htmlFor="settings-toggle-inventory" className="cursor-pointer block">
                                                    <div className={`w-12 h-6 rounded-full transition-colors ${settings.moduleInventory ? 'bg-teal-600' : 'bg-gray-300'}`}>
                                                        <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform absolute top-0.5 left-0.5 ${settings.moduleInventory ? 'translate-x-6' : ''}`} />
                                                    </div>
                                                </label>
                                            </div>
                                        </div>

                                        {settings.moduleInventory && (
                                            <div className="mt-4 pl-16 space-y-3 border-t pt-3 border-teal-100/50">
                                                {/* Sub-feature: Materials */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <Package className="w-4 h-4 text-teal-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">Materials & Parts Catalog</span>
                                                            <p className="text-[11px] text-gray-500">Real-time stock counts and low-level reorder alerts</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('moduleMaterials', !settings.moduleMaterials)}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.moduleMaterials ? 'bg-teal-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.moduleMaterials ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                                {/* Sub-feature: Tools */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <Wrench className="w-4 h-4 text-teal-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">Tool Fleet Audit</span>
                                                            <p className="text-[11px] text-gray-500">Track company tool locations, assignments, and replacement conditions</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('moduleTools', !settings.moduleTools)}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.moduleTools ? 'bg-teal-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.moduleTools ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                                {/* Sub-feature: Parts & Prep Hub */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <Boxes className="w-4 h-4 text-teal-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">Parts & Prep Hub</span>
                                                            <p className="text-[11px] text-gray-500">Pre-dispatch parts staging dock and technician job kitting</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('modulePartsPrep', !(settings.modulePartsPrep ?? true))}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${(settings.modulePartsPrep ?? true) ? 'bg-teal-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${(settings.modulePartsPrep ?? true) ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                                {/* Sub-feature: Receiving & PO Inspection */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <ClipboardCheck className="w-4 h-4 text-teal-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">Receiving & PO Inspection</span>
                                                            <p className="text-[11px] text-gray-500">Check in delivered shipments, barcode scanning, and PO audits</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('moduleReceiving', !(settings.moduleReceiving ?? true))}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${(settings.moduleReceiving ?? true) ? 'bg-teal-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${(settings.moduleReceiving ?? true) ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                                {/* Sub-feature: Warehousing & Bins */}
                                                <div className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <Warehouse className="w-4 h-4 text-teal-500" />
                                                        <div>
                                                            <span className="font-semibold text-gray-800">Warehousing & Bin Locations</span>
                                                            <p className="text-[11px] text-gray-500">Aisle, rack, and shelf inventory bin organization</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleModuleToggle('moduleWarehousing', !(settings.moduleWarehousing ?? true))}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${(settings.moduleWarehousing ?? true) ? 'bg-teal-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${(settings.moduleWarehousing ?? true) ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* MODULE: Asset Trackers & Alerts */}
                                    <div className={`p-5 border-2 rounded-xl transition-all duration-300 ${(settings.moduleTrackers !== false) ? 'border-emerald-500 bg-emerald-50/5' : 'border-gray-200 bg-white'}`}>
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-4">
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm transition-all duration-300 ${(settings.moduleTrackers !== false) ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                                                    <Radio size={24} />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                                                        📡 Asset Trackers & Telemetry
                                                        <span className="text-[10px] font-semibold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">IoT & BLE Hardware</span>
                                                    </h3>
                                                    <p className="text-xs text-gray-650 mt-1">Live tracking for BLE beacons (Minew, Pebblebee), Samsung SmartTags, Apple AirTags, and 4G GPS units with left-behind tool alerts and fleet telemetry.</p>
                                                </div>
                                            </div>
                                            <div className="relative pt-1 flex items-center">
                                                <input 
                                                    type="checkbox" 
                                                    checked={settings.moduleTrackers !== false} 
                                                    onChange={(e) => handleInputChange('moduleTrackers', e.target.checked)} 
                                                    className="sr-only" 
                                                    id="settings-toggle-trackers"
                                                />
                                                <label htmlFor="settings-toggle-trackers" className="cursor-pointer block">
                                                    <div className={`w-12 h-6 rounded-full transition-colors ${(settings.moduleTrackers !== false) ? 'bg-emerald-600' : 'bg-gray-300'}`}>
                                                        <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform absolute top-0.5 left-0.5 ${(settings.moduleTrackers !== false) ? 'translate-x-6' : ''}`} />
                                                    </div>
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    {/* MODULE 4: Purchase Orders */}
                                    <div className={`p-5 border-2 rounded-xl transition-all duration-300 ${settings.modulePurchaseOrders ? 'border-amber-500 bg-amber-50/5' : 'border-gray-200 bg-white'}`}>
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-4">
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm transition-all duration-300 ${settings.modulePurchaseOrders ? 'bg-amber-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                                                    <Crown size={24} />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                                                        🛒 Purchase Orders & Procurement
                                                        <span className="text-[10px] font-semibold bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Sourcing Cockpit</span>
                                                    </h3>
                                                    <p className="text-xs text-gray-650 mt-1">Auto-source parts split POs based on job deficits, copy credentials, and track supplier placement audit logs.</p>
                                                </div>
                                            </div>
                                            <div className="relative pt-1 flex items-center">
                                                <input 
                                                    type="checkbox" 
                                                    checked={settings.modulePurchaseOrders} 
                                                    onChange={(e) => handleModuleToggle('modulePurchaseOrders', e.target.checked)} 
                                                    className="sr-only" 
                                                    id="settings-toggle-po"
                                                />
                                                <label htmlFor="settings-toggle-po" className="cursor-pointer block">
                                                    <div className={`w-12 h-6 rounded-full transition-colors ${settings.modulePurchaseOrders ? 'bg-amber-600' : 'bg-gray-300'}`}>
                                                        <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform absolute top-0.5 left-0.5 ${settings.modulePurchaseOrders ? 'translate-x-6' : ''}`} />
                                                    </div>
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    {/* MODULE 5: Work Operations */}
                                    <div className="p-5 border-2 rounded-xl transition-all duration-300 border-indigo-500 bg-indigo-50/5">
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-start gap-4">
                                                <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm bg-indigo-650 bg-indigo-600 text-white">
                                                    <Kanban size={24} />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                                                        🛠️ Operations & Dispatch
                                                        <span className="text-[10px] font-semibold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">Work Tools</span>
                                                    </h3>
                                                    <p className="text-xs text-gray-650 mt-1">Configure layout options for scheduling jobs, mapping coordinates, and organizing job status pipelines.</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mt-4 pl-16 space-y-3 border-t pt-3 border-indigo-100/50">
                                            {/* Sub-feature: Kanban */}
                                            <div className="flex items-center justify-between text-sm">
                                                <div className="flex items-center gap-2">
                                                    <Kanban className="w-4 h-4 text-indigo-500" />
                                                    <div>
                                                        <span className="font-semibold text-gray-800">Kanban Board</span>
                                                        <p className="text-[11px] text-gray-500">Visual drag-and-drop jobs backlog dashboard</p>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => handleModuleToggle('moduleKanban', !settings.moduleKanban)}
                                                    className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.moduleKanban ? 'bg-indigo-600' : 'bg-gray-200'}`}
                                                >
                                                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.moduleKanban ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                </button>
                                            </div>
                                            {/* Sub-feature: Calendar */}
                                            <div className="flex items-center justify-between text-sm">
                                                <div className="flex items-center gap-2">
                                                    <Calendar className="w-4 h-4 text-indigo-500" />
                                                    <div>
                                                        <span className="font-semibold text-gray-800">Interactive Calendar</span>
                                                        <p className="text-[11px] text-gray-500">Full multi-view scheduler to dispatch team members</p>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => handleModuleToggle('moduleCalendar', !settings.moduleCalendar)}
                                                    className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.moduleCalendar ? 'bg-indigo-600' : 'bg-gray-200'}`}
                                                >
                                                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.moduleCalendar ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                </button>
                                            </div>
                                            {/* Sub-feature: Dispatch Map */}
                                            <div className="flex items-center justify-between text-sm">
                                                <div className="flex items-center gap-2">
                                                    <MapPin className="w-4 h-4 text-indigo-500" />
                                                    <div>
                                                        <span className="font-semibold text-gray-800">Dispatcher Map & GPS</span>
                                                        <p className="text-[11px] text-gray-500">Real-time street map showing job pins and route lines</p>
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => handleModuleToggle('moduleDispatch', !settings.moduleDispatch)}
                                                    className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.moduleDispatch ? 'bg-indigo-600' : 'bg-gray-200'}`}
                                                >
                                                    <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.moduleDispatch ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                </button>
                                            </div>

                                            {/* Dispatch Mode Setting */}
                                            <div className="mt-4 pt-4 border-t border-indigo-100/50">
                                                <div className="flex items-center gap-2 mb-3">
                                                    <Settings className="w-4 h-4 text-indigo-500" />
                                                    <span className="font-semibold text-gray-800 text-sm">Dispatch Mode</span>
                                                </div>
                                                <p className="text-[11px] text-gray-500 mb-3 ml-6">Control how jobs are assigned and who manages the schedule.</p>
                                                <div className="ml-6 space-y-2">
                                                    <label className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                                                        settings.dispatchMode === 'assign_and_schedule' 
                                                            ? 'border-indigo-500 bg-indigo-50' 
                                                            : 'border-gray-200 bg-white hover:border-gray-300'
                                                    }`}>
                                                        <input
                                                            type="radio"
                                                            name="dispatchMode"
                                                            value="assign_and_schedule"
                                                            checked={settings.dispatchMode === 'assign_and_schedule'}
                                                            onChange={() => handleInputChange('dispatchMode', 'assign_and_schedule')}
                                                            className="mt-0.5 accent-indigo-600"
                                                        />
                                                        <div>
                                                            <span className="font-semibold text-gray-800 text-sm">Assign & Schedule</span>
                                                            <p className="text-[11px] text-gray-500 mt-0.5">Dispatcher assigns techs AND sets the scheduled time. Technicians see their schedule as read-only and can only <strong>request</strong> reschedules — the dispatcher must approve.</p>
                                                        </div>
                                                    </label>
                                                    <label className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${
                                                        settings.dispatchMode === 'assign_only' 
                                                            ? 'border-indigo-500 bg-indigo-50' 
                                                            : 'border-gray-200 bg-white hover:border-gray-300'
                                                    }`}>
                                                        <input
                                                            type="radio"
                                                            name="dispatchMode"
                                                            value="assign_only"
                                                            checked={settings.dispatchMode === 'assign_only'}
                                                            onChange={() => handleInputChange('dispatchMode', 'assign_only')}
                                                            className="mt-0.5 accent-indigo-600"
                                                        />
                                                        <div>
                                                            <span className="font-semibold text-gray-800 text-sm">Assign Only</span>
                                                            <p className="text-[11px] text-gray-500 mt-0.5">Dispatcher assigns a tech but does <strong>not</strong> set a time. The technician receives the job and schedules it themselves from their dashboard.</p>
                                                        </div>
                                                    </label>
                                                </div>
                                            </div>

                                            {/* Customer Appointment Confirmation & Dispatch Notifications */}
                                            <div className="mt-6 pt-5 border-t border-indigo-100/50">
                                                <div className="flex items-center justify-between mb-2">
                                                    <div className="flex items-center gap-2">
                                                        <Bell className="w-4 h-4 text-indigo-500" />
                                                        <span className="font-semibold text-gray-800 text-sm">Customer Appointment Confirmations</span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleInputChange('jobNotifEnabled', !settings.jobNotifEnabled)}
                                                        className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${settings.jobNotifEnabled ? 'bg-indigo-600' : 'bg-gray-200'}`}
                                                    >
                                                        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${settings.jobNotifEnabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
                                                    </button>
                                                </div>
                                                <p className="text-[11px] text-gray-500 mb-4 ml-6">
                                                    Automatically notify customers when their job is scheduled and assigned to a technician.
                                                </p>

                                                {settings.jobNotifEnabled && (
                                                    <div className="ml-6 space-y-4 bg-gray-50/70 p-4 rounded-xl border border-gray-200/70">
                                                        {/* Timing Selection */}
                                                        <div>
                                                            <label className="block text-xs font-semibold text-gray-700 mb-2">
                                                                Notification Timing
                                                            </label>
                                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                                                <label className={`flex flex-col p-3 rounded-lg border-2 cursor-pointer transition-all ${
                                                                    settings.jobNotifTiming === 'delayed'
                                                                        ? 'border-indigo-500 bg-indigo-50/80 shadow-sm'
                                                                        : 'border-gray-200 bg-white hover:border-gray-300'
                                                                }`}>
                                                                    <div className="flex items-center gap-2">
                                                                        <input
                                                                            type="radio"
                                                                            name="jobNotifTiming"
                                                                            value="delayed"
                                                                            checked={settings.jobNotifTiming === 'delayed'}
                                                                            onChange={() => handleInputChange('jobNotifTiming', 'delayed')}
                                                                            className="accent-indigo-600"
                                                                        />
                                                                        <span className="text-xs font-bold text-gray-800 flex items-center gap-1">
                                                                            ⏱️ Delayed Buffer
                                                                        </span>
                                                                    </div>
                                                                    <span className="text-[10px] text-gray-500 mt-1 pl-5">
                                                                        Waits {settings.jobNotifDelayMinutes || 30} min before sending to allow dispatch adjustments.
                                                                    </span>
                                                                </label>

                                                                <label className={`flex flex-col p-3 rounded-lg border-2 cursor-pointer transition-all ${
                                                                    settings.jobNotifTiming === 'instant'
                                                                        ? 'border-indigo-500 bg-indigo-50/80 shadow-sm'
                                                                        : 'border-gray-200 bg-white hover:border-gray-300'
                                                                }`}>
                                                                    <div className="flex items-center gap-2">
                                                                        <input
                                                                            type="radio"
                                                                            name="jobNotifTiming"
                                                                            value="instant"
                                                                            checked={settings.jobNotifTiming === 'instant'}
                                                                            onChange={() => handleInputChange('jobNotifTiming', 'instant')}
                                                                            className="accent-indigo-600"
                                                                        />
                                                                        <span className="text-xs font-bold text-gray-800 flex items-center gap-1">
                                                                            ⚡ Instant
                                                                        </span>
                                                                    </div>
                                                                    <span className="text-[10px] text-gray-500 mt-1 pl-5">
                                                                        Sends immediately as soon as a job is dropped or scheduled.
                                                                    </span>
                                                                </label>

                                                                <label className={`flex flex-col p-3 rounded-lg border-2 cursor-pointer transition-all ${
                                                                    settings.jobNotifTiming === 'manual'
                                                                        ? 'border-indigo-500 bg-indigo-50/80 shadow-sm'
                                                                        : 'border-gray-200 bg-white hover:border-gray-300'
                                                                }`}>
                                                                    <div className="flex items-center gap-2">
                                                                        <input
                                                                            type="radio"
                                                                            name="jobNotifTiming"
                                                                            value="manual"
                                                                            checked={settings.jobNotifTiming === 'manual'}
                                                                            onChange={() => handleInputChange('jobNotifTiming', 'manual')}
                                                                            className="accent-indigo-600"
                                                                        />
                                                                        <span className="text-xs font-bold text-gray-800 flex items-center gap-1">
                                                                            ✋ Manual
                                                                        </span>
                                                                    </div>
                                                                    <span className="text-[10px] text-gray-500 mt-1 pl-5">
                                                                        Auto-send disabled; dispatcher triggers notice on demand.
                                                                    </span>
                                                                </label>
                                                            </div>
                                                        </div>

                                                        {/* Delay Duration Options */}
                                                        {settings.jobNotifTiming === 'delayed' && (
                                                            <div className="flex flex-wrap items-center gap-3 pt-2">
                                                                <label className="text-xs font-medium text-gray-700">
                                                                    Schedule Grace Period:
                                                                </label>
                                                                <select
                                                                    value={settings.jobNotifDelayMinutes || 30}
                                                                    onChange={(e) => handleInputChange('jobNotifDelayMinutes', Number(e.target.value))}
                                                                    className="text-xs rounded-lg border-gray-300 bg-white shadow-sm focus:border-indigo-500 focus:ring-indigo-500 py-1.5 px-3 font-semibold text-gray-800"
                                                                >
                                                                    <option value={15}>15 Minutes</option>
                                                                    <option value={30}>30 Minutes (Recommended)</option>
                                                                    <option value={45}>45 Minutes</option>
                                                                    <option value={60}>1 Hour (60 min)</option>
                                                                    <option value={120}>2 Hours (120 min)</option>
                                                                </select>
                                                                <span className="text-[11px] text-indigo-600 font-medium">
                                                                    🛡️ Gives dispatchers time to tweak routes before notifying the client
                                                                </span>
                                                            </div>
                                                        )}

                                                        {/* Delivery Channel Selection */}
                                                        <div className="pt-2">
                                                            <label className="block text-xs font-semibold text-gray-700 mb-2">
                                                                Default Delivery Channel
                                                            </label>
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                                                <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                                                                    settings.jobNotifDefaultChannel === 'customer_preference'
                                                                        ? 'border-indigo-500 bg-indigo-50/70 text-indigo-900 font-semibold'
                                                                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                                                                }`}>
                                                                    <input
                                                                        type="radio"
                                                                        name="jobNotifDefaultChannel"
                                                                        value="customer_preference"
                                                                        checked={settings.jobNotifDefaultChannel === 'customer_preference'}
                                                                        onChange={() => handleInputChange('jobNotifDefaultChannel', 'customer_preference')}
                                                                        className="mt-0.5 accent-indigo-600"
                                                                    />
                                                                    <div className="text-xs">
                                                                        <div>🎯 Customer Preference</div>
                                                                        <span className="text-[10px] text-gray-500 font-normal">Follows customer's request preference</span>
                                                                    </div>
                                                                </label>

                                                                <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                                                                    settings.jobNotifDefaultChannel === 'sms'
                                                                        ? 'border-indigo-500 bg-indigo-50/70 text-indigo-900 font-semibold'
                                                                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                                                                }`}>
                                                                    <input
                                                                        type="radio"
                                                                        name="jobNotifDefaultChannel"
                                                                        value="sms"
                                                                        checked={settings.jobNotifDefaultChannel === 'sms'}
                                                                        onChange={() => handleInputChange('jobNotifDefaultChannel', 'sms')}
                                                                        className="mt-0.5 accent-indigo-600"
                                                                    />
                                                                    <div className="text-xs">
                                                                        <div>💬 SMS Text Message</div>
                                                                        <span className="text-[10px] text-gray-500 font-normal">Send text appointment notice</span>
                                                                    </div>
                                                                </label>

                                                                <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                                                                    settings.jobNotifDefaultChannel === 'email'
                                                                        ? 'border-indigo-500 bg-indigo-50/70 text-indigo-900 font-semibold'
                                                                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                                                                }`}>
                                                                    <input
                                                                        type="radio"
                                                                        name="jobNotifDefaultChannel"
                                                                        value="email"
                                                                        checked={settings.jobNotifDefaultChannel === 'email'}
                                                                        onChange={() => handleInputChange('jobNotifDefaultChannel', 'email')}
                                                                        className="mt-0.5 accent-indigo-600"
                                                                    />
                                                                    <div className="text-xs">
                                                                        <div>✉️ Email Confirmation</div>
                                                                        <span className="text-[10px] text-gray-500 font-normal">Send branded email notice</span>
                                                                    </div>
                                                                </label>

                                                                <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                                                                    settings.jobNotifDefaultChannel === 'phone_call'
                                                                        ? 'border-indigo-500 bg-indigo-50/70 text-indigo-900 font-semibold'
                                                                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                                                                }`}>
                                                                    <input
                                                                        type="radio"
                                                                        name="jobNotifDefaultChannel"
                                                                        value="phone_call"
                                                                        checked={settings.jobNotifDefaultChannel === 'phone_call'}
                                                                        onChange={() => handleInputChange('jobNotifDefaultChannel', 'phone_call')}
                                                                        className="mt-0.5 accent-indigo-600"
                                                                    />
                                                                    <div className="text-xs">
                                                                        <div>📞 AI Phone Call</div>
                                                                        <span className="text-[10px] text-gray-500 font-normal">Automated voice confirmation</span>
                                                                    </div>
                                                                </label>

                                                                <label className={`flex items-start gap-2.5 p-2.5 rounded-lg border cursor-pointer transition-all ${
                                                                    settings.jobNotifDefaultChannel === 'all'
                                                                        ? 'border-indigo-500 bg-indigo-50/70 text-indigo-900 font-semibold'
                                                                        : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                                                                }`}>
                                                                    <input
                                                                        type="radio"
                                                                        name="jobNotifDefaultChannel"
                                                                        value="all"
                                                                        checked={settings.jobNotifDefaultChannel === 'all'}
                                                                        onChange={() => handleInputChange('jobNotifDefaultChannel', 'all')}
                                                                        className="mt-0.5 accent-indigo-600"
                                                                    />
                                                                    <div className="text-xs">
                                                                        <div>📢 Omni-Channel (SMS + Email)</div>
                                                                        <span className="text-[10px] text-gray-500 font-normal">Send both SMS and Email notices</span>
                                                                    </div>
                                                                </label>
                                                            </div>
                                                        </div>

                                                        {/* Reset Timer On Reschedule */}
                                                        {settings.jobNotifTiming === 'delayed' && (
                                                            <div className="pt-2 border-t border-gray-200">
                                                                <label className="flex items-center gap-2 cursor-pointer">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={settings.jobNotifResetOnReschedule ?? true}
                                                                        onChange={(e) => handleInputChange('jobNotifResetOnReschedule', e.target.checked)}
                                                                        className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                                                                    />
                                                                    <span className="text-xs text-gray-700 font-medium">
                                                                        Reset grace period timer if schedule or assigned technician is changed during the delay window
                                                                    </span>
                                                                </label>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Vendors Tab */}
                    {activeTab === 'vendors' && (
                        <div className="space-y-6">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Vendors & Sourcing Strategy Center</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Configure vendor accounts and set intelligent materials sourcing priorities tailored to different job situations (e.g. Emergency Callouts vs Standard Visits vs Bulk Restocking).
                                    </p>
                                </div>
                            </div>

                            {/* Situation-Based Procurement Matrix Card */}
                            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-6">
                                <div className="flex items-center justify-between border-b pb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2.5 bg-indigo-100 text-indigo-700 rounded-xl">
                                            <Package className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold text-gray-900">Procurement & Situation Sourcing Matrix</h3>
                                            <p className="text-xs text-gray-500 mt-0.5">Automatically select the optimal vendor & location depending on the job situation.</p>
                                        </div>
                                    </div>
                                    <span className="text-xs font-semibold px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">
                                        ✨ Situation-Aware Sourcing Active
                                    </span>
                                </div>

                                {/* Situation Rules Matrix Grid */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* 1. Emergency Callouts */}
                                    <div className="bg-red-50/50 border border-red-200/80 rounded-xl p-4 space-y-2">
                                        <div className="flex items-center gap-2">
                                            <span className="text-base">🚨</span>
                                            <h4 className="font-semibold text-red-950 text-sm">Emergency & Urgent Callouts</h4>
                                        </div>
                                        <p className="text-xs text-red-700 leading-relaxed">High priority dispatch where technician downtime costs more than parts.</p>
                                        <select
                                            value={settings.situationRules?.emergency || 'urgent_local_availability'}
                                            onChange={(e) => {
                                                const updated = { ...settings.situationRules, emergency: e.target.value };
                                                handleInputChange('situationRules', updated);
                                            }}
                                            className="w-full border border-red-300 rounded-lg p-2 text-xs bg-white text-gray-800 font-medium focus:ring-2 focus:ring-red-500"
                                        >
                                            <option value="urgent_local_availability">🚨 Urgent Issue / Emergency Local Stock (Instant Pickup)</option>
                                            <option value="local_availability">📍 Local Counter Availability</option>
                                            <option value="fastest_shipping">⚡ Fastest Shipping</option>
                                            <option value="total_visit_cost">🏷️ Total Visit Cost</option>
                                        </select>
                                    </div>

                                    {/* 2. Standard Service Visits */}
                                    <div className="bg-indigo-50/50 border border-indigo-200/80 rounded-xl p-4 space-y-2">
                                        <div className="flex items-center gap-2">
                                            <span className="text-base">🛠️</span>
                                            <h4 className="font-semibold text-indigo-950 text-sm">Standard Service Visits</h4>
                                        </div>
                                        <p className="text-xs text-indigo-700 leading-relaxed">Routine repair or maintenance jobs scheduled in advance.</p>
                                        <select
                                            value={settings.situationRules?.standard || 'total_visit_cost'}
                                            onChange={(e) => {
                                                const updated = { ...settings.situationRules, standard: e.target.value };
                                                handleInputChange('situationRules', updated);
                                            }}
                                            className="w-full border border-indigo-300 rounded-lg p-2 text-xs bg-white text-gray-800 font-medium focus:ring-2 focus:ring-indigo-500"
                                        >
                                            <option value="total_visit_cost">🏷️ Total Visit Cost (Bundled Single Supplier)</option>
                                            <option value="optimal">⭐ Optimal Balanced Pick</option>
                                            <option value="lowest_cost">💲 Lowest Unit Price</option>
                                            <option value="preferred_vendor">🤝 Preferred Vendor First</option>
                                        </select>
                                    </div>

                                    {/* 3. Bulk & Restock Replenishment */}
                                    <div className="bg-emerald-50/50 border border-emerald-200/80 rounded-xl p-4 space-y-2">
                                        <div className="flex items-center gap-2">
                                            <span className="text-base">📦</span>
                                            <h4 className="font-semibold text-emerald-950 text-sm">Bulk Stock Replenishment</h4>
                                        </div>
                                        <p className="text-xs text-emerald-700 leading-relaxed">Restocking truck or warehouse inventory in advance.</p>
                                        <select
                                            value={settings.situationRules?.bulk_restock || 'lowest_cost'}
                                            onChange={(e) => {
                                                const updated = { ...settings.situationRules, bulk_restock: e.target.value };
                                                handleInputChange('situationRules', updated);
                                            }}
                                            className="w-full border border-emerald-300 rounded-lg p-2 text-xs bg-white text-gray-800 font-medium focus:ring-2 focus:ring-emerald-500"
                                        >
                                            <option value="lowest_cost">💲 Lowest Unit Price (Commodity Sourcing)</option>
                                            <option value="best_value">📊 Best Value (Lowest Cost Per Unit)</option>
                                            <option value="preferred_vendor">🤝 Preferred Vendor Only</option>
                                        </select>
                                    </div>

                                    {/* 4. High-Quality & Warranty Jobs */}
                                    <div className="bg-amber-50/50 border border-amber-200/80 rounded-xl p-4 space-y-2">
                                        <div className="flex items-center gap-2">
                                            <span className="text-base">🏆</span>
                                            <h4 className="font-semibold text-amber-950 text-sm">High-Quality / Warranty Work</h4>
                                        </div>
                                        <p className="text-xs text-amber-700 leading-relaxed">Critical installations where preventing warranty callbacks is key.</p>
                                        <select
                                            value={settings.situationRules?.high_quality || 'highest_quality'}
                                            onChange={(e) => {
                                                const updated = { ...settings.situationRules, high_quality: e.target.value };
                                                handleInputChange('situationRules', updated);
                                            }}
                                            className="w-full border border-amber-300 rounded-lg p-2 text-xs bg-white text-gray-800 font-medium focus:ring-2 focus:ring-amber-500"
                                        >
                                            <option value="highest_quality">🛡️ Highest Quality / Longest Lasting</option>
                                            <option value="preferred_vendor">🤝 Preferred Vendor Only</option>
                                            <option value="optimal">⭐ Optimal Balanced Pick</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Default Sourcing Strategy & Fallback Vendor */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-800 uppercase tracking-wide mb-1">
                                            Global Default Strategy
                                        </label>
                                        <select
                                            value={settings.defaultSourcingStrategy || 'total_visit_cost'}
                                            onChange={(e) => handleInputChange('defaultSourcingStrategy', e.target.value)}
                                            className="w-full border border-gray-300 rounded-lg p-2.5 text-xs focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-gray-50"
                                        >
                                            <option value="optimal">Optimal (Balanced Pick)</option>
                                            <option value="total_visit_cost">Total Visit Cost Optimization</option>
                                            <option value="local_availability">Local Parts Availability</option>
                                            <option value="urgent_local_availability">Urgent Issue / Emergency Stock</option>
                                            <option value="lowest_cost">Lowest Cost</option>
                                            <option value="fastest_shipping">Fastest Shipping</option>
                                            <option value="highest_quality">Highest Quality / Durability</option>
                                            <option value="preferred_vendor">Preferred Vendor Only</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-gray-800 uppercase tracking-wide mb-1">
                                            Default Fallback Vendor
                                        </label>
                                        <select
                                            value={settings.defaultVendorId || ''}
                                            onChange={(e) => handleInputChange('defaultVendorId', e.target.value)}
                                            className="w-full border border-gray-300 rounded-lg p-2.5 text-xs focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-gray-50"
                                        >
                                            <option value="">— No default fallback vendor —</option>
                                            {orgVendors.filter(v => v.active !== false).map(v => (
                                                <option key={v.id} value={v.id}>{v.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div className="h-[600px]">
                                <ManageVendorsModal isEmbedded />
                            </div>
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
                        <div className="space-y-6">
                            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm">
                                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <h4 className="font-semibold text-indigo-900 text-sm">Customer Follow-up Automation</h4>
                                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                                        Keep customers engaged after appointments. Define automated email or SMS follow-up sequences to ask for reviews, offer maintenance plans, or request quote feedback, boosting customer retention without manual outreach.
                                    </p>
                                </div>
                            </div>
                            <FollowUpEngineSettings />
                        </div>
                    )}

                    {/* Workflow Setup Tab */}
                    {activeTab === 'workflow' && <WorkflowSetup />}

                    {/* Scheduling Rules Tab */}
                    {activeTab === 'scheduling' && (
                        <SchedulingRules isEmbedded />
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
                    {(activeTab !== 'onboarding' && activeTab !== 'billing' && activeTab !== 'vendors' && activeTab !== 'categories' && activeTab !== 'followup' && activeTab !== 'scheduling' && activeTab !== 'trackers' && activeTab !== 'services' && activeTab !== 'integrations' && activeTab !== 'sms' && activeTab !== 'voice' && activeTab !== 'layout') && (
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
}

const LegalTermsTab: React.FC<LegalTermsTabProps> = ({ settings, setSettings, setSaveSuccess }) => {
    const [selectedJurisdiction, setSelectedJurisdiction] = useState('');
    const [expandedSection, setExpandedSection] = useState<TermCategory | null>(null);
    const [showPreview, setShowPreview] = useState(false);
    const [customLocationInput, setCustomLocationInput] = useState('');
    const [generatingTerms, setGeneratingTerms] = useState(false);

    const tc = settings.termsConfig || {};

    const updateTermsConfig = (update: Partial<OrgTermsConfig>) => {
        setSettings(prev => ({
            ...prev,
            termsConfig: { ...prev.termsConfig, ...update }
        }));
        setSaveSuccess(false);
    };

    const handleGenerateCustomTerms = async () => {
        if (!customLocationInput.trim()) return;
        setGeneratingTerms(true);
        try {
            const { httpsCallable } = await import('firebase/functions');
            const { functions } = await import('../firebase');
            const generateLegalTermsWithAI = httpsCallable(functions, 'generateLegalTermsWithAI');
            const res = await generateLegalTermsWithAI({ location: customLocationInput });
            const data = res.data as any;

            if (data && data.success) {
                const sanitize = (str: string) => str.replace(/[^a-zA-Z0-9_]/g, '').toUpperCase();
                let code = `CUSTOM_${sanitize(data.countryCode)}`;
                if (data.regionName) {
                    code += `_${sanitize(data.regionName)}`;
                }

                // Ensure uniqueness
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
                    countryName: data.countryName
                };

                const clausesByCategory: Record<string, string[]> = {
                    payment: [],
                    scope: [],
                    warranty: [],
                    liability: [],
                    general: [],
                    jurisdiction: []
                };

                data.clauses.forEach((c: any) => {
                    const cat = c.category;
                    if (clausesByCategory[cat]) {
                        clausesByCategory[cat].push(c.text);
                    }
                });

                const newOverride: Record<string, any> = {};
                Object.keys(clausesByCategory).forEach(cat => {
                    newOverride[cat] = {
                        enabled: true,
                        customTerms: [],
                        appendTerms: clausesByCategory[cat],
                        removeTermIds: []
                    };
                });

                const updatedCustomJurisdictions = [...(tc.customJurisdictions || []), newJurisdiction];
                const updatedOverrides = {
                    ...(tc.jurisdictionOverrides || {}),
                    [code]: newOverride
                };

                updateTermsConfig({
                    customJurisdictions: updatedCustomJurisdictions,
                    jurisdictionOverrides: updatedOverrides
                });

                setCustomLocationInput('');
                setSelectedJurisdiction(code);
                setExpandedSection(null);
                setShowPreview(false);
                toast.success(`Generated T&C for ${name} successfully! Click save to persist.`);
            } else {
                toast.error('AI did not return a valid response. Please try again.');
            }
        } catch (err: any) {
            console.error('Failed to generate terms with AI:', err);
            toast.error(`Error: ${err.message || 'Failed to call Gemini.'}`);
        } finally {
            setGeneratingTerms(false);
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
            country: getCountryForJurisdiction(code),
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
            country: getCountryForJurisdiction(code),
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
        <div className="space-y-8">
            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-sm">
                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                <div>
                    <h4 className="font-semibold text-indigo-900 text-sm">Legal & Quote Terms</h4>
                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                        Establish contractual protections. Configure legal disclosures, terms of service, and payment conditions. These terms are automatically appended to customer quotes and portal booking pages to ensure compliance.
                    </p>
                </div>
            </div>
            {/* Header */}
            <div>
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Shield className="w-5 h-5 text-indigo-600" />
                    Legal & Terms Configuration
                </h2>
                <p className="text-sm text-gray-500 mt-1">
                    Configure Terms & Conditions rule sets for each jurisdiction. System defaults provide comprehensive legal coverage — customize section-by-section as needed.
                </p>
            </div>

            {/* ── SECTION A: Global Defaults ── */}
            <div className="bg-gradient-to-br from-slate-50 to-indigo-50/30 border border-slate-200 rounded-xl p-6">
                <h3 className="text-md font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <Package className="w-4 h-4 text-indigo-600" />
                    Global Defaults
                </h3>
                <p className="text-xs text-slate-500 mb-5">These values are used in every quote's terms unless overridden at the jurisdiction level.</p>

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
            </div>

            {/* ── SECTION B: Jurisdiction Rule Sets ── */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-6 py-4 border-b border-slate-200">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-md font-bold text-slate-800 flex items-center gap-2">
                                <MapPin className="w-4 h-4 text-indigo-600" />
                                Jurisdiction Rule Sets
                            </h3>
                            <p className="text-xs text-slate-500 mt-1">
                                Select a jurisdiction to customize its T&C sections. {countOverrides() > 0 && <span className="text-indigo-600 font-semibold">{countOverrides()} customized</span>}
                            </p>
                        </div>
                    </div>

                    {/* Jurisdiction Selector & AI generator */}
                    <div className="mt-4 space-y-4">
                        <div className="flex flex-col sm:flex-row gap-3">
                            <select
                                value={selectedJurisdiction}
                                onChange={(e) => { setSelectedJurisdiction(e.target.value); setExpandedSection(null); setShowPreview(false); }}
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

                            {selectedJurisdiction && (
                                <button
                                    onClick={() => setShowPreview(!showPreview)}
                                    className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${showPreview ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'}`}
                                >
                                    {showPreview ? '✕ Close Preview' : '👁 Preview Terms'}
                                </button>
                            )}
                        </div>

                        {/* AI Generator Control */}
                        <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-lg max-w-2xl">
                            <label className="block text-xs font-bold text-indigo-700 uppercase tracking-wide mb-1 flex items-center gap-1">
                                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                                Generate T&C for custom country or region with AI
                            </label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    placeholder="e.g. Ontario, Canada or United Kingdom"
                                    value={customLocationInput}
                                    onChange={(e) => setCustomLocationInput(e.target.value)}
                                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-white"
                                />
                                <button
                                    onClick={handleGenerateCustomTerms}
                                    disabled={generatingTerms || !customLocationInput.trim()}
                                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
                                >
                                    {generatingTerms ? (
                                        <>
                                            <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                                            Generating...
                                        </>
                                    ) : (
                                        <>
                                            <Sparkles className="w-4 h-4" />
                                            Generate
                                        </>
                                    )}
                                </button>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-1">
                                Gemini AI will write custom local clauses for Payment, Scope, Warranty, Liability, General, and local Jurisdiction-Specific notices.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Section Accordion — shown when a jurisdiction is selected */}
                {selectedJurisdiction && !showPreview && (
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
                                            {/* Enable/Disable Toggle */}
                                            <div className="flex items-center justify-between p-3 bg-slate-100 rounded-lg">
                                                <span className="text-sm font-medium text-slate-700">Include this section in quotes</span>
                                                <button
                                                    onClick={() => {
                                                        if (isDisabled) {
                                                            // Re-enable: remove the override or set enabled=true
                                                            setOverride(selectedJurisdiction, cat.key, undefined);
                                                        } else {
                                                            setOverride(selectedJurisdiction, cat.key, { enabled: false });
                                                        }
                                                    }}
                                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${!isDisabled ? 'bg-emerald-500' : 'bg-gray-300'}`}
                                                >
                                                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${!isDisabled ? 'translate-x-6' : 'translate-x-1'}`} />
                                                </button>
                                            </div>

                                            {!isDisabled && (
                                                <>
                                                    {/* Mode Selection */}
                                                    <div className="flex gap-3">
                                                        <button
                                                            onClick={() => setOverride(selectedJurisdiction, cat.key, undefined)}
                                                            className={`flex-1 p-3 rounded-lg border-2 text-sm font-medium transition-all ${!isCustomized ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
                                                        >
                                                            <div className="font-bold">📋 Use System Defaults</div>
                                                            <div className="text-xs mt-1 opacity-70">Legally-researched baseline terms</div>
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                if (!isCustomized) {
                                                                    setOverride(selectedJurisdiction, cat.key, { enabled: true, appendTerms: [] });
                                                                }
                                                            }}
                                                            className={`flex-1 p-3 rounded-lg border-2 text-sm font-medium transition-all ${isCustomized && !isDisabled ? 'border-amber-500 bg-amber-50 text-amber-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
                                                        >
                                                            <div className="font-bold">✏️ Customize</div>
                                                            <div className="text-xs mt-1 opacity-70">Modify, append, or replace terms</div>
                                                        </button>
                                                    </div>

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

                {/* Live Preview */}
                {selectedJurisdiction && showPreview && (
                    <div className="p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <Info className="w-4 h-4 text-indigo-600" />
                            <span className="text-sm font-bold text-slate-800">
                                Preview: Terms for {ALL_JURISDICTIONS.find(j => j.code === selectedJurisdiction)?.name || selectedJurisdiction}
                            </span>
                            {hasAnyOverrides(selectedJurisdiction) && (
                                <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-[10px] font-bold rounded-full">CUSTOMIZED</span>
                            )}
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

            {/* Info Banner */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
                <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-blue-800">
                    <p className="font-semibold mb-1">How Rule Sets Work</p>
                    <ul className="list-disc list-inside text-xs space-y-0.5 text-blue-700">
                        <li><strong>No overrides</strong> — system defaults apply (zero configuration needed)</li>
                        <li><strong>Uncheck a term</strong> — removes that specific clause from quotes in this jurisdiction</li>
                        <li><strong>Add custom clauses</strong> — your clauses appear after the system defaults</li>
                        <li><strong>Disable a section</strong> — hides the entire section (e.g., hide warranty)</li>
                        <li><strong>Reset</strong> — clears all overrides and reverts to system defaults</li>
                    </ul>
                </div>
            </div>
        </div>
    );
};
