export interface InventoryCategory {
    id: string;
    name: string;
    subcategories: string[];
}

export interface Organization {
    id: string;
    name: string;
    slug: string; // URL-friendly identifier (e.g., "acme-hvac")
    businessProfile?: string; // e.g. 'hvac', 'plumbing', 'electrical', 'general'

    // Inventory & Work Customization
    inventorySettings?: {
        workCategories?: InventoryCategory[];
        toolCategories: InventoryCategory[];
        materialCategories: InventoryCategory[];
    };

    // Inbound Email Configuration
    inboundEmail: {
        // Email prefix for @dispatch-box.com (e.g., "acme" → acme@dispatch-box.com)
        prefix?: string;
        // Additional prefix aliases that also route to this org
        // e.g., ["support.hitopplumbers", "billing.hitopplumbers"] → support.hitopplumbers@dispatch-box.com
        aliases?: string[];
        // Custom domains that route to this org (e.g., ["support@acme-hvac.com"])
        customDomains?: string[];
        // Auto-reply settings
        autoReplyEnabled: boolean;
        autoReplyTemplate?: string;
    };

    // Outbound Email Configuration
    outboundEmail: {
        fromName: string; // e.g., "ACME HVAC Support"
        fromEmail: string; // e.g., "support@acme-hvac.com" or uses dispatch-box.com
        replyTo?: string;
    };

    // Branding & Website Options
    branding?: {
        logoUrl?: string;
        primaryColor?: string;
        secondaryColor?: string;
        companyName?: string;
        heroImageUrl?: string;
        fontFamily?: string;
        welcomeMessage?: string;
        socialLinks?: {
            facebook?: string;
            instagram?: string;
            yelp?: string;
            website?: string;
        };
    };

    // Billing
    plan?: 'trial' | 'individual' | 'small_business' | 'enterprise';
    trialEndsAt?: any;
    maxTechs?: number;
    createdAt?: any;
    updatedAt?: any;

    // Settings
    settings?: {
        defaultTaxRate?: number;
        defaultPlatformFeePercent?: number; // e.g. 4.4 for 4.4%
        stripeFeeOverridePercent?: number; // Total processing fee taking into account base + margin
        processingMarginPercent?: number; // Explicit profit margin we are holding onto on top of Stripe Base
        monthlySubscriptionOverride?: number; // Custom SaaS subscription point
        dispatchMode?: 'assign_only' | 'assign_and_schedule';
        jobScheduledNotification?: JobScheduledNotificationSettings;
        techAlertSettings?: TechAlertSettings;
        scopeApprovalPolicy?: {
            requireApproval?: 'always' | 'threshold' | 'materials_only' | 'never';
            defaultApprover?: 'customer' | 'dispatcher' | 'both' | 'none';
            costThreshold?: number;
            percentageThreshold?: number;
        };
        equipmentQuotePolicy?: 'one_time_only' | 'all' | 'internal_only';
        autoQueueEquipmentPO?: boolean;
        defaultQuotePresentationMode?: QuotePresentationMode;
        defaultQuoteMessageDetailMode?: QuoteMessageDetailMode;
        createJobLayout?: 'express' | 'stepper' | 'split';
        layoutMode?: 'modern-hub' | 'streamlined' | 'compact-pro';
        navArchitecture?: 'default' | 'pipeline' | 'domain-hubs' | 'flat-shortcuts';
        /** Answers from Settings → Workflow Setup. See lib/workflowSettings.ts */
        workflow?: Partial<OrgWorkflowSettings>;
    };

    // Layout & UX Settings
    layoutSettings?: {
        layoutMode?: string;
        navArchitecture?: string;
        createJobLayout?: 'express' | 'stepper' | 'split';
        updatedAt?: string;
    };

    // Communication Services (Twilio, SendGrid, Vapi)
    communicationServices?: {
        enabled: boolean;
        plan: string;
        provisionedAt: any;
        a2pStatus?: string;
    };

    // Add-ons & Integrations
    customDomain?: string;
    twilioPhoneNumber?: string;
    vapiAssistantId?: string;
    emailEnabled?: boolean;
    smsEnabled?: boolean;
    aiPhoneEnabled?: boolean;

    // Material-Aware Scheduling
    // Controls whether the scheduling system considers material/tool availability
    // before offering time slots to customers.
    //   'allow_all'              — Schedule freely regardless of stock (default)
    //   'estimated_availability' — Only offer slots after materials are estimated to arrive
    //   'in_stock_only'          — Only allow scheduling when all materials are currently in stock
    materialSchedulingMode?: 'allow_all' | 'estimated_availability' | 'in_stock_only';

    // Separated per-pillar automation modes ('manual' | 'partial' | 'auto')
    automation?: OrgAutomationSettings;

    // Warehouse Cycle Count Configuration
    cycleCountConfig?: {
        enabled: boolean;
        classificationMethod: 'unit_cost' | 'monthly_usage' | 'manual';
        aFrequencyDays: number;
        bFrequencyDays: number;
        cFrequencyDays: number;
        scheduleDay?: number; // 0=Sunday through 6=Saturday
        varianceThreshold: number; // % variance that triggers recount
    };
}

// =============================================================================
// WORKFLOW SETUP — how each business chooses to run Quote → Complete
// (mirrored server-side in firebase/functions/src/workflow/orgWorkflow.ts)
// =============================================================================
export type TeamType = 'solo' | 'small_team' | 'company';
export type BillingMode = 'fixed' | 'time_and_materials' | 'per_job';
export type PartsRule = 'schedule_anyway' | 'warn' | 'block';
export type SchedulingMode = 'manual' | 'auto' | 'customer_picks';
export type BillingType = 'fixed' | 'time_and_materials';

export type AutomationLevel = 'manual' | 'partial' | 'auto';
export type PartialSchedulingStyle = 'customer_picks' | 'ai_proposes';

export interface OrgAutomationSettings {
    quotes: AutomationLevel;
    jobs: AutomationLevel;
    scheduling: AutomationLevel;
    followUps: AutomationLevel;
    partialSchedulingStyle: PartialSchedulingStyle;
}

export interface OrgWorkflowSettings {
    teamType: TeamType;
    billingMode: BillingMode;
    partsRule: PartsRule;
    schedulingMode: SchedulingMode;
    prepEnabled: boolean;
    requireDispatchAck: boolean;
    notifyCustomerOnSchedule: boolean;
    defaultLaborRate: number;
    defaultMaterialMarkup: number;
    configured: boolean;
}

export interface TimeAndMaterialsTerms {
    laborRate: number;          // $/hr
    materialMarkup: number;     // %
    tripFee?: number;           // flat
    estimateLow?: number;
    estimateHigh?: number;
    notToExceed?: number;       // optional cap the customer agreed to
}
export type SchedulingMetricId =
    | 'route_proximity'      // Shortest Drive Route / Next Closest Site (Minimize mileage & drive time)
    | 'customer_windows'     // Customer Time Windows & Preferred Slots
    | 'job_priority'         // Job Urgency & Priority Rating (Critical/High/Medium/Low)
    | 'material_readiness'   // Material Readiness & Inventory Stock
    | 'tool_availability'    // Specialty Tools & Equipment Matching
    | 'skill_match'          // Technician Skills, Trades & Certification Fit
    | 'traffic_avoidance';   // Traffic & Congestion Rush-Hour Avoidance

export interface MetricPriorityConfig {
    id: SchedulingMetricId;
    label: string;
    description: string;
    enabled: boolean;
    category: 'route' | 'customer' | 'job' | 'inventory' | 'skills' | 'traffic';
}

export interface SchedulingPreferences {
    // Work Schedule
    workStartTime: string; // "08:00"
    workEndTime: string; // "17:00"
    maxDailyHours: number; // 8
    maxDailyDriveTime: number; // 180 minutes
    workDays: number[]; // 0=Sunday, 1=Monday, etc. Default: [1,2,3,4,5] (Mon-Fri)

    // Breaks
    lunchBreak: {
        enabled: boolean;
        startTime: string; // "12:00"
        duration: number; // 30 minutes
        flexible: boolean; // Allow AI to adjust lunch time
    };
    morningBreak: {
        enabled: boolean;
        preferredTime: string; // "10:00"
        duration: number; // 15 minutes
    };
    afternoonBreak: {
        enabled: boolean;
        preferredTime: string; // "15:00"
        duration: number; // 15 minutes
    };

    // Parts Pickup Strategy
    partsPickup: {
        enabled: boolean;
        strategy: 'morning' | 'enroute' | 'asneeded' | 'endofday';
        preferredStore?: string;
        maxDetourMinutes: number; // 15 minutes max detour for en-route
    };

    // Route Optimization
    routePreferences: {
        minimizeDriving: boolean; // Prioritize reducing drive time
        clusterJobs: boolean; // Group nearby jobs together
        avoidRushHour: boolean; // Try to schedule around 7-9am and 4-6pm
        preferredStartLocation: 'home' | 'office' | 'custom';
        customStartLocation?: { lat: number; lng: number; address: string };
        startAddress?: string;
    };

    // Job Preferences
    jobPreferences: {
        bufferBetweenJobs: number; // 10 minutes default
        preferComplexJobsEarly: boolean; // Schedule complex jobs in morning
        maxJobsPerDay: number; // 6 default
        allowBackToBack: boolean; // Allow jobs with no buffer
    };

    // Customer Preferences
    customerPreferences: {
        respectTimeWindows: boolean; // Strictly respect customer availability
        callAheadBuffer: number; // 15 min buffer before arrival to call
        allowEarlyArrivals: boolean; // Can arrive before scheduled time
    };

    // Metric Priorities (Ordered array from 1st priority to lowest priority)
    metricPriorities?: SchedulingMetricId[];

    // Advanced
    advanced: {
        considerTraffic: boolean; // Use rush hour multiplier
        weatherAware: boolean; // Future: Consider weather
        priorityWeighting: number; // 0-100, how much to weight priority vs efficiency
    };
}

// =============================================================================
// JOB SCHEDULED CUSTOMER NOTIFICATION SETTINGS
// =============================================================================
export interface JobScheduledNotificationSettings {
    enabled: boolean; // default true
    timing: 'instant' | 'delayed' | 'manual'; // default 'delayed'
    delayMinutes: number; // default 30 (e.g. 15, 30, 45, 60, 120)
    defaultChannel: 'customer_preference' | 'sms' | 'email' | 'phone_call' | 'all'; // default 'customer_preference'
    resetTimerOnReschedule: boolean; // default true (resets buffer if schedule edited before send)
    includeTrackingLink: boolean; // default true
}

export interface ScheduledJobNotification {
    id: string;
    orgId: string;
    jobId: string;
    customerName: string;
    customerPhone?: string;
    customerEmail?: string;
    scheduledAt: any;
    scheduledTimeString: string;
    channel: 'sms' | 'email' | 'phone_call' | 'all';
    status: 'pending' | 'sent' | 'cancelled' | 'failed';
    executeAt: any; // Timestamp when notification should be dispatched
    createdAt: any;
    updatedAt: any;
    error?: string;
}

// =============================================================================
// TECHNICIAN ALERT & PRE-JOB SETTINGS
// =============================================================================
export interface TechAlertSettings {
    enabled: boolean; // default true
    sendSmsOnAssign: boolean; // default true
    requireAcknowledgment: boolean; // default true
    sendMorningDigest: boolean; // default false
    morningDigestTime?: string; // default "07:00"
    prepChecklistRequired?: boolean; // default false
    customTemplate?: string;
}

export interface TechAlertStatus {
    sent: boolean;
    sentAt?: any;
    channel?: 'sms' | 'in_app' | 'email' | 'all';
    deliveredPhone?: string;
    acknowledged: boolean;
    acknowledgedAt?: any;
    acknowledgedBy?: string;
    error?: string;
}

export interface JobPrepChecklistItem {
    id: string;
    label: string;
    category: 'tool' | 'material' | 'safety' | 'access' | 'other';
    checked: boolean;
    checkedAt?: any;
    checkedBy?: string;
    notes?: string;
}

// =============================================================================
// TECHNICIAN PROFILE - Extended data for comprehensive tech management
// =============================================================================

export interface Certification {
    id: string;
    name: string;
    issuer: string;
    dateObtained: any; // Timestamp
    expiryDate?: any; // Timestamp
    certificateNumber?: string;
    documentUrl?: string; // Firebase Storage URL
    verified: boolean;
}

export interface ToolUnitAssignment {
    unitIndex: number;
    serialNumber?: string;
    assetTag?: string;
    techId?: string | null;
    techName?: string | null;
    location?: string;
    condition?: 'excellent' | 'good' | 'fair' | 'needs_replacement';
    status?: 'available' | 'in_use' | 'missing' | 'maintenance';
}

export interface ToolItem {
    id: string;
    name: string;
    category: string; // Matches a category ID or name from Organization.inventorySettings
    subcategory?: string;
    imageUrl?: string; // Firebase Storage URL
    suggestedUsage?: string;
    condition: 'excellent' | 'good' | 'fair' | 'needs_replacement';
    quantity?: number;
    unitAssignments?: ToolUnitAssignment[];
    location?: string;
    notes?: string;
    purchaseDate?: any; // Timestamp
    lastServicedDate?: any; // Timestamp
    replacementCost?: number;
    make?: string; // Brand/Manufacturer e.g. Milwaukee, DeWalt, RIDGID, Klein
    model?: string; // Model number e.g. M18 Fuel 2804-20
    size?: string; // Size/spec e.g. 10 inch, 1/2" drive, 25 ft
    serialNumber?: string; // Serial number for single tool
    serialNumbers?: string[]; // Multiple serial numbers for quantity > 1
    assetTag?: string; // Internal Asset QR/Barcode ID e.g. ASSET-9942
    trackerType?: 'airtag' | 'tile' | 'ble_beacon' | 'gps' | 'android_find' | 'tool_brand' | 'none';
    trackerModelId?: string; // e.g. apple_airtag, milwaukee_tick, minew_ble_tag, samsara_ag52, samsung_smarttag2
    trackerUrl?: string; // Direct Apple Find My, Tile or Fleet portal web share link
    trackerSerial?: string; // Tool brand serial / tag ID e.g. MK-48-21-2000-88492
    trackerMac?: string; // BLE Beacon MAC address e.g. AC:23:3F:88:99:A1 or UUID
    trackerImei?: string; // Cellular GPS IMEI e.g. 869204049201948
    trackerMajorMinor?: string; // BLE Beacon Major / Minor ID e.g. 1001 / 5002
    assetCategory?: 'tool' | 'vehicle' | 'material' | 'safety_equipment' | 'other';
    trackerBatteryInstalledDate?: any;
    reportedBatteryLevel?: number;
    batteryAlertFrequency?: 'daily' | 'every_12h' | 'every_2d' | 'weekly';
    batteryAlertStopCondition?: 'on_tech_confirm' | 'after_3_alerts';
    batteryAlertLastSentAt?: any;
    batteryConfirmedChangedAt?: any;
    leftBehindAlertEnabled?: boolean;
    leftBehindRecipients?: Array<'tech' | 'dispatcher' | 'fleet_manager'>;
    leftBehindAutoOff?: 'on_return' | 'on_ack' | '24h_timeout';
    lat?: number;
    lng?: number;
    nextCalibrationDate?: any; // Maintenance / Calibration due date
    assignedTechId?: string | null;
    assignedTechName?: string | null;
    businessContextExplanation?: string; // AI generated explanation of how tool is used in business context
    lastJobId?: string;
    lastJobName?: string;
    lastJobDate?: any; // Timestamp
    status?: 'available' | 'in_use' | 'missing' | 'maintenance';
    vendors?: VendorAssignment[];

    // Global Vendor Evaluation
    globalVendorPreference?: 'lowest_price' | 'best_value' | 'total_visit_cost' | 'local_availability' | 'urgent_local_availability' | 'fastest_shipping' | 'closest_location' | 'preferred' | 'longest_lasting';
    preferredVendorId?: string; // The selected winner vendor
    preferredVendorReason?: string; // e.g. "Selected based on longest_lasting: High durability reviews compared to competitors."
    priceLastUpdated?: any; // Timestamp


    // AI Identification Metadata
    aiMetadata?: {
        identifiedFromPhoto: boolean;
        photoUrl?: string; // Firebase Storage URL
        confidence?: number; // 0-100
        originalAIName?: string; // What AI first suggested
        manuallyEdited?: boolean;
        identifiedAt?: any; // Timestamp
    };

    // Associated Saved Tracker Login Profile (Optional override)
    trackerLoginId?: string;
}

export interface TrackerAccountLogin {
    id: string;
    trackerModelId: string; // e.g. 'samsung_smarttag2' | 'apple_airtag' | 'tile_pro' | 'milwaukee_tick' | 'all'
    trackerType?: 'airtag' | 'tile' | 'ble_beacon' | 'gps' | 'android_find' | 'tool_brand' | 'all';
    accountName: string; // e.g. 'Primary Company SmartThings' or 'Honolulu Van 1'
    username: string; // e.g. 'fleet@hitopplumbers.com'
    password?: string;
    portalUrl?: string; // e.g. 'https://smartthingsfind.samsung.com/'
    notes?: string; // 2FA or device instructions
    updatedAt?: string;
}

// AI Identification Result Types
export interface AIIdentifiedMaterial {
    id: string; // Temporary ID
    name: string;
    quantity: number;
    unit: string;
    category: string;
    confidence: number; // 0-100
    photoUrl: string;
    suggestedSKU?: string;
    suggestedUnitCost?: number;
    suggestedUnitPrice?: number;
    notes?: string;
}

export interface AIIdentifiedTool {
    id: string; // Temporary ID
    name: string;
    category: 'hand_tool' | 'power_tool' | 'diagnostic' | 'safety' | 'specialized' | 'other';
    condition: 'new' | 'excellent' | 'good' | 'fair' | 'needs_replacement';
    notes?: string;
    imageUrl?: string;
    suggestedUsage?: string;
    quantity?: number;
    location?: string;
    confidence: number; // 0-100
    photoUrl: string;
    suggestedReplacementCost?: number;
    replacementCost?: number;
    status?: 'available' | 'in_use' | 'missing' | 'maintenance';
}

export interface ServiceArea {
    id: string;
    zipCode: string;
    city: string;
    state: string;
    maxDistanceMiles?: number;
    priority: 'primary' | 'secondary' | 'emergency_only';
}

export interface TechnicianPaymentInfo {
    paymentMethod: 'direct_deposit' | 'check' | 'paypal' | 'venmo' | 'zelle';
    // Bank info (masked for display, secure storage)
    bankName?: string;
    accountLast4?: string;
    routingLast4?: string;
    // Digital payments
    paypalEmail?: string;
    venmoHandle?: string;
    zellePhone?: string;
    // Tax & rates
    w9OnFile: boolean;
    w9UploadedAt?: any; // Timestamp
    hourlyRate?: number;
    overtimeRate?: number;
    calloutFee?: number;
    preferredPaySchedule: 'weekly' | 'biweekly' | 'monthly';
    providesQuotes?: boolean;
    doesInspections?: boolean;
    inspectionCharge?: number;
    stripeAccountId?: string;
    stripeChargesEnabled?: boolean;
}

export interface RateCondition {
    amount: number;
    type: 'hourly' | 'flat' | 'percentage';
    // Restrictions
    daysOfWeek?: number[]; // [0=Sun, 6=Sat]
    timeStart?: string; // "17:00"
    timeEnd?: string; // "08:00"
    dateStart?: any; // Timestamp for promotions
    dateEnd?: any; // Timestamp
    isActive: boolean;
}

export interface RateCardMatrix {
    standardHourlyRate: number;
    afterHours?: RateCondition;
    travel?: RateCondition; // Rate applied to travel miles
    customRates?: Array<{ id: string; name: string; condition: RateCondition }>; // Custom named rate tiers
    discounts?: Array<{ id: string; name: string; condition: RateCondition }>;
    promotions?: Array<{ id: string; name: string; condition: RateCondition }>;
}

export interface TechCommunicationPrefs {
    preferredMethod: 'sms' | 'email' | 'push' | 'call';
    // Notification toggles
    jobAssignments: boolean;
    scheduleChanges: boolean;
    customerMessages: boolean;
    emergencyAlerts: boolean;
    dailySummary: boolean;
    weeklyReport: boolean;
    // Quiet hours
    quietHoursEnabled: boolean;
    quietHoursStart?: string; // "22:00"
    quietHoursEnd?: string; // "07:00"
}

export interface DayAvailability {
    available: boolean;
    startTime?: string; // "08:00"
    endTime?: string; // "17:00"
    note?: string; // e.g., "Dental appointment 2-3pm"
}

export interface WeeklyAvailability {
    sunday: DayAvailability;
    monday: DayAvailability;
    tuesday: DayAvailability;
    wednesday: DayAvailability;
    thursday: DayAvailability;
    friday: DayAvailability;
    saturday: DayAvailability;
    effectiveFrom?: any; // Timestamp - for recurring overrides
    effectiveUntil?: any; // Timestamp
}

export interface TechPermissions {
    canAddCustomers: boolean;
    canAddLocations: boolean;
    canAddVendors: boolean;
    canPurchaseMaterials: boolean;
    canPurchaseTools: boolean;
    canEditJobs?: boolean;
}

export interface UserProfile {
    id: string;
    email: string;
    role: 'admin' | 'dispatcher' | 'technician';
    techType?: 'corporate' | 'solopreneur';
    name: string;
    org_id: string;
    preferences?: {
        working_hours?: { start: string; end: string };
        preferred_days?: number[];
        dashboardView?: 'mission_briefing' | 'route_planner' | 'smart_priority' | 'job_dossier' | 'week_glance';
        autoOpenNav?: boolean; // When true, automatically launches navigation when starting transit
        preferredMapApp?: 'google_maps' | 'apple_maps' | 'waze';
    };
    schedulingPreferences?: SchedulingPreferences;
    specialties?: string[];
    tools?: string[]; // Legacy text-based tools list
    phone?: string;
    address?: string;
    homeLocation?: {
        address: string;
        lat?: number;
        lng?: number;
    };
    timezone?: string; // IANA timezone (e.g., 'Pacific/Honolulu'), auto-resolved from home address
    status?: 'active' | 'pending_verification' | 'new' | 'inactive' | 'archived';
    archived?: boolean;
    archivedAt?: any;
    archivedReason?: string;
    emailVerified?: boolean;
    stripeAccountId?: string;
    stripeChargesEnabled?: boolean;

    // Extended Profile Fields
    profilePhoto?: string; // Firebase Storage URL
    resumeUrl?: string; // Link to uploaded resume
    resumeName?: string; // Original filename of the resume
    bio?: string; // Short professional bio
    yearsExperience?: number;

    // Certifications & Compliance
    certifications?: Certification[];
    licenseNumber?: string;
    licenseState?: string;
    licenseExpiry?: any; // Timestamp
    insuranceProvider?: string;
    insuranceExpiry?: any; // Timestamp
    backgroundCheckStatus?: 'not_submitted' | 'pending' | 'verified' | 'expired' | 'failed';
    backgroundCheckDate?: any; // Timestamp

    // Tools & Equipment (with images)
    toolInventory?: ToolItem[];

    // Service Coverage
    serviceAreas?: ServiceArea[];
    maxTravelDistance?: number; // miles

    // Payment Information
    paymentInfo?: TechnicianPaymentInfo;
    rateCard?: RateCardMatrix;

    // Communication Preferences
    communicationPrefs?: TechCommunicationPrefs;

    // Permissions (managed by admins/dispatchers)
    permissions?: TechPermissions;

    // Availability
    weeklyAvailability?: WeeklyAvailability;
    vacationDates?: Array<{ start: any; end: any; note?: string }>;

    // Emergency Contact
    emergencyContact?: {
        name: string;
        phone: string;
        relationship: string;
    };

    // Vehicle Information
    vehicleInfo?: {
        make: string;
        model: string;
        year: string;
        color?: string;
        licensePlate: string;
        insuranceExpiry?: any;
    };

    // Metadata
    createdAt?: any;
    updatedAt?: any;
    lastActiveAt?: any;
}

// AI-powered job recommendations for intake review
export interface AIJobRecommendation {
    priority: 'low' | 'medium' | 'high' | 'critical';
    priorityReason: string;
    diagnosis?: string;
    solution?: string;
    estimatedDuration: number; // minutes
    complexity: 'simple' | 'medium' | 'complex';
    requiredTools: Array<{
        name: string;
        owned: boolean; // Does tech report having this tool?
        essential: boolean; // Is it required or optional?
    }>;
    recommendedMaterials: Array<{
        name: string;
        quantity?: string;
        estimatedCost?: number;
    }>;
    skillsRequired: string[];
    fixInstructions?: {
        videoUrl?: string;
        stepByStepUrl?: string;
        summary: string;
    };
    safetyConsiderations?: string[];
    customerAvailability?: string[]; // Extracted days/times from the request
    matchedWorkCategory?: string;
    matchedSubcategory?: string;
    generatedAt: any;
}

// Job intake review status and workflow
export interface JobIntakeReview {
    status: 'new' | 'in_review' | 'needs_info' | 'approved' | 'rejected';
    reviewedBy?: string; // Tech user ID who reviewed
    reviewedAt?: any;
    techNotes?: string; // Internal notes added by tech during review
    questionsForCustomer?: Array<{
        question: string;
        askedAt: any;
        askedBy: string;
        answer?: string;
        answeredAt?: any;
    }>;
    aiRecommendation?: AIJobRecommendation;
    overrides?: {
        priority?: 'low' | 'medium' | 'high' | 'critical';
        estimatedDuration?: number;
        additionalTools?: string[];
        additionalMaterials?: string[];
    };
    approvalNotes?: string; // Why approved/rejected
}

/**
 * Service-scope check result written by the AI quote/analysis pipeline.
 * 'needs_review' = request looks outside the company's listed services; a dispatcher must review
 * before a quote goes to the customer. Dispatchers set 'reviewed' to clear the flag.
 */
export interface ScopeReview {
    status: 'needs_review' | 'in_scope' | 'reviewed';
    outOfScope: boolean;
    reason: string;
    requestTrades?: string[];
    companyTrades?: string[];
    source?: 'rules' | 'ai' | 'rules+ai' | 'none';
    assessedAt?: string;
    reviewedAt?: string;
    reviewedBy?: string;
    reviewedByName?: string;
}

export interface Job {
    id: string;
    org_id: string;
    customer_id?: string; // Reference to customers collection
    scopeReview?: ScopeReview; // Out-of-scope flag from AI analysis
    assetId?: string; // Reference to a specific CustomerAsset for repair history
    site_name?: string;
    status: 'pending' | 'unscheduled' | 'quote_pending' | 'scheduled' | 'dispatched' | 'en_route' | 'in_progress' | 'completed' | 'cancelled';
    // ── Workflow pipeline (see lib/jobStage.ts) ──
    /** Why an approved job can't be scheduled yet (server-maintained). */
    blockers?: Array<'deposit' | 'parts'>;
    scheduling_warnings?: string[];
    ready_to_schedule?: boolean;
    billingType?: BillingType;
    dispatched_at?: any;
    dispatched_by?: string;
    dispatch_acknowledged_at?: any;
    inventory_deducted?: boolean;
    createdFromQuoteId?: string;
    priority: 'low' | 'medium' | 'high' | 'critical';
    customer: {
        name: string;
        address: string;
        phone: string;
        email: string;
    };
    request: {
        description: string;
        photos: string[];
        videos?: string[]; // Customer-uploaded videos
        availability: string[]; // Legacy text availability
        availabilityWindows?: Array<{
            day: string; // 'monday', 'tuesday', etc. or specific date 'YYYY-MM-DD'
            startTime: string; // '09:00'
            endTime: string; // '17:00'
            preferredTime?: string; // 'morning', 'afternoon', 'evening'
        }>;
        type?: string;
        source?: 'web' | 'email' | 'phone' | 'sms' | 'manual'; // How was this job created?
        communicationPreference?: 'phone' | 'text' | 'email'; // How customer wants to be contacted
    };
    intakeReview?: JobIntakeReview; // New intake review workflow
    aiRecommendation?: AIJobRecommendation;
    assigned_tech_id?: string;
    assigned_tech_name?: string;
    assigned_tech_email?: string;
    scheduled_at?: any;
    transit_started_at?: any; // When tech began driving
    transit_eta_minutes?: number; // Estimated drive time in minutes
    transit_duration_minutes?: number; // Actual driving time from transit start to arrival
    arrived_at?: any; // When tech checked in on-site
    checkin_location?: {
        latitude: number;
        longitude: number;
        accuracy?: number;
        timestamp?: any;
    };
    customer_arrival_notified?: boolean;
    customer_arrival_notified_at?: any;
    customer_arrival_delivered_phone?: string;
    finished_at?: any;
    createdAt?: any;
    estimated_duration?: number;
    parts_needed?: boolean;
    parts_description?: string;
    complexity?: 'simple' | 'medium' | 'complex';
    difficulty?: string;
    location?: {
        lat: number;
        lng: number;
    };
    notes?: {
        public?: string;
        internal?: string;
    };
    estimates?: {
        duration_minutes: number;
        materials_cost: number;
        discount_amount: number;
        total: number;
        createdAt: any;
    };
    type?: string;
    // New fields for enhanced features
    category?: 'repair' | 'maintenance' | 'installation' | 'inspection' | 'consultation' | 'emergency' | 'warranty' | 'other';
    recurring_schedule_id?: string; // If generated from recurring schedule
    checklist_id?: string;
    checklist_completed?: boolean;
    photos?: {
        before: string[];
        after: string[];
        during: string[];
    };
    signature?: {
        dataUrl: string;
        signerName: string;
        signedAt: any;
        signerRole?: string;
        consentText?: string;
    };
    actual_duration?: number; // Actual time spent (minutes)
    actual_start?: any;
    actual_end?: any;
    mileage?: number;
    costs?: {
        labor: number | { estimatedMinutes?: number; actualMinutes: number; hourlyRate: number; total: number };
        parts: number | { estimated: number; actual: number; items: any[] };
        mileage: number | { miles: number; ratePerMile: number; total: number };
        other: number | { description: string; amount: number }[];
        total: number;
    };
    customer_rating?: number; // 1-5
    customer_feedback?: string;

    // Quote and Payment Accountability
    active_quote_id?: string; // Current valid quote for this job
    invoice_id?: string; // Linked invoice
    deposit_required?: boolean;
    deposit_amount?: number;
    deposit_paid?: boolean;
    deposit_paid_at?: any;
    deposit_payment_id?: string; // Stripe payment intent ID
    deposit_checkout_url?: string; // URL for customer to pay
    timezone?: string; // IANA timezone (e.g., 'America/Los_Angeles'), auto-resolved from work address
    archived?: boolean;

    // Material-Aware Scheduling (per-job override)
    materialSchedulingOverride?: 'allow_all' | 'estimated_availability' | 'in_stock_only';
    materialSchedulingBlocked?: boolean;
    materialBlockedAt?: any;
    materialBlockedReason?: string;

    // Auto-Scheduling from Quote Approval
    autoScheduleFailed?: boolean;   // true if auto-scheduling couldn't find a tech/slot
    autoScheduleReason?: string;    // e.g., "No technician available with required skills"
    autoScheduledAt?: any;          // Timestamp when auto-scheduling was performed
    autoScheduledBy?: string;       // 'system_quote_approval'
    quoteStatus?: string;           // 'approved' | 'declined' etc.

    // Technician Alerts & Pre-Job Checklist
    tech_alert_status?: TechAlertStatus;
    prep_checklist?: JobPrepChecklistItem[];

    title?: string;
    field_quote_requested?: boolean;
    field_quote_details?: FieldQuoteRequest;
    parts_procurement_status?: 'pending_office_order' | 'ordered' | 'ready_for_pickup' | 'delivered_to_site' | 'ready' | 'partially_received' | 'resolved' | 'needed' | 'not_needed' | string;
    parts_ready?: boolean;
    equipment_ready?: boolean;
    materials_needed?: Array<{ name: string; quantity?: number; unitPrice?: number; received?: boolean }>;
    equipment_needed?: Array<{ name: string; quantity?: number; equipmentUsageType?: string; isCompanyExpense?: boolean; received?: boolean }>;
    expectedPartsArrivalDate?: any;
    partsCarrier?: string;
    partsTrackingNumber?: string;
    active_po_id?: string;
    parts_request?: PartsRequisitionRequest;
    has_pending_po?: boolean;
    pending_scope_approval?: boolean;
    has_scope_amendment?: boolean;
    scope_amendments?: Array<{
        id: string;
        items: Array<{
            id: string;
            description: string;
            type: 'material' | 'labor' | 'equipment' | 'other';
            quantity: number;
            unitPrice: number;
        }>;
        totalAmount: number;
        reason: string;
        approvedVia: 'on_glass' | 'sms_pending' | 'sms_approved' | 'phone_verbal';
        signerName?: string;
        signatureDataUrl?: string;
        approvedAt?: string | null;
        techName?: string;
    }>;
}

export interface FieldQuoteRequest {
    requestedAt: any;
    requestedBy: string;
    techName?: string;
    scopeDescription: string;
    estimatedAmount?: number;
    urgency: 'standard' | 'high' | 'emergency';
    customerPreference?: 'waiting_on_site' | 'send_email_quote' | 'phone_follow_up';
    lineItems?: Array<{
        id?: string;
        description: string;
        type?: 'labor' | 'material' | 'equipment' | 'other';
        quantity: number;
        unitPrice?: number;
    }>;
    notes?: string;
    status: 'pending' | 'quote_created' | 'resolved' | 'dismissed';
    createdQuoteId?: string;
}

export interface PartsRequisitionItem {
    id?: string;
    name: string;
    sku?: string;
    quantity: number;
    preferredSupplier?: string;
    cantPickupReason?: string; // e.g. "Special Order OEM", "Distributor Freight Only", "Local Supply House Out of Stock"
    unitCostEstimate?: number;
}

export interface PartsRequisitionRequest {
    requestedAt: any;
    requestedBy: string;
    techName?: string;
    items: PartsRequisitionItem[];
    urgency: 'standard' | 'high' | 'emergency';
    procurementStatus: 'pending_office_order' | 'ordered' | 'ready_for_pickup' | 'delivered_to_site' | 'resolved';
    notes?: string;
    poId?: string;
    trackingOrVendorNotes?: string;
    estimatedArrivalDate?: any;
}

export type FieldActionItemType = 'field_quote' | 'parts_procurement' | 'scope_approval' | 'reschedule_request';

export interface FieldActionItem {
    id: string;
    type: FieldActionItemType;
    jobId: string;
    customerName: string;
    customerPhone?: string;
    customerEmail?: string;
    address?: string;
    techId?: string;
    techName: string;
    urgency: 'standard' | 'high' | 'emergency' | 'critical';
    title: string;
    description: string;
    createdAt: Date;
    quoteDetails?: FieldQuoteRequest;
    partsRequest?: PartsRequisitionRequest;
    scopeAmendment?: any;
    jobRef: Job;
    status: 'pending' | 'in_progress' | 'resolved';
}

export interface CustomerBillingSettings {
    payment_terms: 'net30' | 'net60' | 'net90' | 'due_on_receipt';
    discount_percent: number;
    preferred_invoice_method: 'email' | 'mail';
}

// Financial & Accounting
export interface Payment {
    id: string;
    invoice_id: string;
    amount: number;
    method: 'check' | 'cash' | 'card' | 'transfer' | 'other';
    reference_number?: string; // Check # or Stripe ID
    date: any; // Timestamp
    notes?: string;
    recorded_by: string; // User ID
}

export interface ProductService {
    id: string;
    name: string;
    description?: string;
    unit_price: number;
    unit?: 'flat_rate' | 'per_hour' | 'diagnostic_fee' | 'per_unit' | 'per_foot' | string;
    category?: string;
    estimatedDuration?: number;
    tax_rate?: number; // percentage, e.g., 0.08
    gl_code?: string; // General Ledger code for accounting
    type: 'service' | 'material';
    org_id: string;
}

export interface Invoice {
    id: string;
    org_id: string;
    customer_id?: string;
    customer: {
        name: string;
        address: string;
        email?: string;
    };
    items: {
        description: string;
        amount?: number;
        quantity?: number;
        unit_price?: number;
        total?: number;
        service_id?: string; // Link to ProductService
    }[];
    total: number;
    subtotal?: number;
    tax_amount?: number;
    tax_rate?: number; // decimal, e.g. 0.04712
    payments_applied?: number;
    balance_due?: number;
    status: 'draft' | 'sent' | 'paid' | 'overdue' | 'void' | 'partial' | 'archived';
    is_locked?: boolean; // True if sent/finalized
    createdAt: any;
    dueDate?: any;
    amount?: number; // legacy?
    customer_name?: string; // legacy?
    job_id?: string;
    quote_id?: string;
    deposit_applied?: number;
    attachments?: {
        name: string;
        url: string;
        type: 'quote_pdf' | 'signature' | 'other';
    }[];
}

export interface SchedulingSettings {
    agingThresholds: {
        medium: number;
        high: number;
        critical: number;
    };
    lunch: {
        startHour: number;
        durationMinutes: number;
    };
    partsPickupMinutes: number;
}

export const DEFAULT_SETTINGS: SchedulingSettings = {
    agingThresholds: {
        medium: 3,
        high: 7,
        critical: 14
    },
    lunch: {
        startHour: 12,
        durationMinutes: 60
    },
    partsPickupMinutes: 30
};

// Job Type/Category
export type JobCategory =
    | 'repair'
    | 'maintenance'
    | 'installation'
    | 'inspection'
    | 'consultation'
    | 'emergency'
    | 'warranty'
    | 'other';

export const JOB_CATEGORIES: { value: JobCategory; label: string; icon?: string }[] = [
    { value: 'repair', label: 'Repair' },
    { value: 'maintenance', label: 'Maintenance' },
    { value: 'installation', label: 'Installation' },
    { value: 'inspection', label: 'Inspection' },
    { value: 'consultation', label: 'Consultation' },
    { value: 'emergency', label: 'Emergency' },
    { value: 'warranty', label: 'Warranty Work' },
    { value: 'other', label: 'Other' }
];

// Recurring Job Configuration
export interface RecurringSchedule {
    id: string;
    org_id: string;
    customer_id?: string;
    frequency: 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';
    dayOfWeek?: number; // 0-6 for weekly
    dayOfMonth?: number; // 1-31 for monthly
    preferredTime?: string; // '09:00'
    jobTemplate: Partial<Job>;
    startDate: any;
    endDate?: any;
    lastGenerated?: any;
    nextDue?: any;
    isActive: boolean;
    createdAt: any;
    createdBy: string;
}

// Customer Notes (persistent across jobs)
export interface CustomerNote {
    id: string;
    customer_id: string;
    org_id: string;
    note: string;
    category: 'general' | 'access' | 'billing' | 'preferences' | 'warning';
    isPinned: boolean;
    createdAt: any;
    createdBy: string;
    updatedAt?: any;
}

// Service Area/Zone
export interface ServiceZone {
    id: string;
    org_id: string;
    name: string;
    color: string;
    zipCodes?: string[];
    radius?: {
        centerLat: number;
        centerLng: number;
        miles: number;
    };
    travelTimeBuffer: number; // minutes to add between jobs in this zone
    isActive: boolean;
    createdAt: any;
}

// Quote Template
export interface QuoteTemplate {
    id: string;
    org_id: string;
    name: string;
    jobCategory: JobCategory;
    description: string;
    lineItems: {
        description: string;
        unitPrice: number;
        quantity: number;
        isOptional: boolean;
    }[];
    estimatedDuration: number;
    requiredTools: string[];
    requiredMaterials: string[];
    notes?: string;
    isActive: boolean;
    createdAt: any;
    updatedAt?: any;
}

// Parts Inventory
export interface InventoryItem {
    id: string;
    org_id: string;
    tech_id?: string; // if null, it's warehouse inventory
    name: string;
    sku?: string;
    description?: string;
    category: string;
    quantity: number;
    minQuantity: number; // alert when below this
    unitCost: number;
    unitPrice: number; // what to charge customer
    location?: string; // 'truck', 'warehouse', 'bin-A1'
    lastRestocked?: any;
    imageUrl?: string;
    suggestedUsage?: string;
    aiMetadata?: any;
    createdAt: any;
    updatedAt?: any;
}

export interface InventoryTransaction {
    id: string;
    org_id: string;
    item_id: string;
    type: 'restock' | 'job_usage' | 'correction' | 'return' | 'initial';
    quantity_change: number; // +10 or -5
    quantity_after: number; // Snapshot of balance
    reference_id?: string; // Job ID or PO Number
    notes?: string;
    performed_by: string; // User ID
    createdAt: any;
}

export interface InventoryUsage {
    id: string;
    org_id: string;
    job_id: string;
    item_id: string;
    quantity: number;
    unitPrice: number;
    total: number;
    usedAt: any;
    usedBy: string;
}

// Mileage Tracking
export interface MileageEntry {
    id: string;
    org_id: string;
    tech_id: string;
    job_id?: string;
    date: any;
    startLocation: string;
    endLocation: string;
    distance: number; // miles
    purpose: 'job' | 'parts_run' | 'personal' | 'other';
    isDeductible: boolean;
    notes?: string;
    createdAt: any;
}

// Job Checklist
export interface ChecklistTemplate {
    id: string;
    org_id: string;
    name: string;
    jobCategory?: JobCategory;
    items: {
        id: string;
        text: string;
        isRequired: boolean;
        order: number;
    }[];
    isActive: boolean;
    createdAt: any;
}

export interface JobChecklist {
    id: string;
    job_id: string;
    template_id?: string;
    items: {
        id: string;
        text: string;
        isRequired: boolean;
        isCompleted: boolean;
        completedAt?: any;
        completedBy?: string;
        notes?: string;
        photoUrl?: string;
    }[];
    completedAt?: any;
}

export interface CustomDomain {
    id: string;
    orgId: string;
    domain: string; // e.g., portal.mycompany.com
    status: 'pending' | 'active' | 'failed';
    sslStatus: 'pending' | 'active' | 'failed';
    createdAt: any;
    updatedAt: any;
    verificationRecords?: {
        type: string;
        name: string;
        value: string;
    }[];
}

export interface CatalogItem {
    name: string;
    normalizedName: string;
    type: 'material' | 'tool';
    suggestedUsage: string;
    estimatedCost: number;
    imageUrl?: string;
    lastPricedAt: any;
    updatedAt: any;
}

// Job Photos (Before/After)
export interface JobPhoto {
    id: string;
    job_id: string;
    org_id: string;
    type: 'before' | 'after' | 'during' | 'issue' | 'parts' | 'customer';
    url: string;
    thumbnailUrl?: string;
    caption?: string;
    takenAt: any;
    takenBy: string;
    uploadedBy?: string;
    source?: string;
    ticket_id?: string;
    location?: {
        lat: number;
        lng: number;
    };
}

// Customer Signature
export interface JobSignature {
    id: string;
    job_id: string;
    org_id: string;
    signatureDataUrl: string; // base64 PNG
    signerName: string;
    signerRole: 'customer' | 'property_manager' | 'tenant' | 'other';
    signedAt: any;
    ipAddress?: string;
    deviceInfo?: string;
    consentText?: string;
}

// Appointment Reminder
export interface AppointmentReminder {
    id: string;
    job_id: string;
    org_id: string;
    type: 'sms' | 'email';
    scheduledFor: any;
    sentAt?: any;
    status: 'pending' | 'sent' | 'failed' | 'cancelled';
    recipientPhone?: string;
    recipientEmail?: string;
    message: string;
    errorMessage?: string;
}

// Job Cost Tracking
export interface JobCost {
    job_id: string;
    org_id: string;
    labor: {
        estimatedMinutes: number;
        actualMinutes: number;
        hourlyRate: number;
        total: number;
    };
    parts: {
        estimated: number;
        actual: number;
        items: {
            name: string;
            quantity: number;
            unitCost: number;
            total: number;
            source?: 'stock' | 'purchased';
        }[];
    };
    mileage: {
        miles: number;
        ratePerMile: number;
        total: number;
    };
    other: {
        description: string;
        amount: number;
    }[];
    totalEstimated: number;
    totalActual: number;
    profit: number;
    profitMargin: number;
}

// Dashboard Analytics
export interface AnalyticsPeriod {
    startDate: any;
    endDate: any;
    jobsCompleted: number;
    jobsCancelled: number;
    totalRevenue: number;
    totalCosts: number;
    profit: number;
    avgJobDuration: number;
    avgJobValue: number;
    jobsByCategory: Record<JobCategory, number>;
    jobsByStatus: Record<string, number>;
    topCustomers: {
        customerId: string;
        customerName: string;
        jobCount: number;
        revenue: number;
    }[];
    techPerformance?: {
        techId: string;
        techName: string;
        jobsCompleted: number;
        avgRating?: number;
        revenue: number;
    }[];
}

// =============================================================================
// CUSTOMER MANAGEMENT - Proper customer entity with GDPR support
// =============================================================================

export interface CustomerAsset {
    id: string;
    customerId: string;
    locationId?: string;
    name: string;
    type: string;
    make?: string;
    model?: string;
    serialNumber?: string;
    installDate?: any; // Timestamp
    notes?: string;
    status: 'active' | 'inactive' | 'replaced';
}

export interface ScheduledMessage {
    id: string;
    org_id: string;
    customerId: string;
    jobId?: string;
    contactId?: string;
    type: 'email' | 'sms' | 'call';
    category: 'survey' | 'reminder' | 'invoice_reminder' | 'marketing' | 'system';
    status: 'scheduled' | 'sent' | 'failed' | 'cancelled';
    scheduledFor: any; // Timestamp
    sentAt?: any; // Timestamp
    recipientName: string;
    recipientAddress: string; // email or phone
    content: {
        subject?: string;
        body: string;
        templateId?: string;
    };
    metadata?: Record<string, any>;
}

export interface CustomerContact {
    id: string;
    name: string;
    type: 'primary' | 'billing' | 'technical' | 'other';
    email?: string;
    phone?: string;
    notes?: string;
    isDefault: boolean;
}

export interface CustomerAddress {
    id: string;
    type: 'primary' | 'billing' | 'service';
    label?: string; // "Main Office", "Warehouse", etc.
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string; // ISO 3166-1 alpha-2 (e.g., "US", "DE", "FR")
    location?: {
        lat: number;
        lng: number;
    };
    accessNotes?: string; // Gate code, parking, etc.
    isDefault: boolean;
}

export interface CustomerPreferences {
    contactMethod: 'phone' | 'email' | 'sms';
    language: 'en' | 'es' | 'fr' | 'de' | 'it' | 'pt'; // Support EU languages
    timezone?: string; // IANA timezone (e.g., "Europe/Berlin")
    preferredTechId?: string;
    doNotContact: boolean; // GDPR: Marketing opt-out
    reminderPreferences?: {
        enabled: boolean;
        advanceHours: number; // How many hours before appointment
        method: 'email' | 'sms' | 'both';
    };
}

export interface CustomerBilling {
    terms: 'due_on_receipt' | 'net15' | 'net30' | 'net60' | 'net90';
    discountPercent: number;
    defaultRateTierId?: string; // e.g. ID of a customRate from the Tech's RateCard
    customRateOverride?: RateCondition; // A one-off special flat/hourly rate for this customer
    invoiceMethod: 'email' | 'mail' | 'both';
    taxExempt: boolean;
    taxId?: string; // VAT number for EU
    paymentMethods?: {
        type: 'card' | 'ach' | 'check';
        isDefault: boolean;
        lastFour?: string;
        expiryMonth?: number;
        expiryYear?: number;
    }[];
    billingEmail?: string; // If different from main contact
    billingAddress?: CustomerAddress;
}

export interface GDPRConsent {
    consentGiven: boolean;
    consentDate?: any; // Timestamp
    consentVersion: string; // Version of terms/privacy policy
    marketingOptIn: boolean;
    dataProcessingAgreed: boolean;
    privacyPolicyAccepted?: any; // Timestamp
    termsAccepted?: any; // Timestamp
    ipAddress?: string; // For audit
    userAgent?: string; // For audit
}

export interface Customer {
    id: string;
    org_id: string;

    // Identity
    name: string;
    companyName?: string; // For B2B customers
    email?: string;
    phone?: string;
    alternatePhone?: string;
    address?: string;
    contacts?: CustomerContact[];

    // Portal Access (Customer self-service)
    portalAccess?: {
        enabled: boolean;
        userId?: string; // Firebase Auth UID for customer login
        lastLogin?: any; // Timestamp
        invitedAt?: any; // Timestamp
        invitedBy?: string; // User ID who sent invite
    };

    // Addresses
    addresses: CustomerAddress[];
    primaryAddressId?: string;

    // Preferences
    preferences: CustomerPreferences;

    // Billing
    billing: CustomerBilling;

    // Tags & Categorization
    tags: string[]; // "VIP", "commercial", "residential", etc.
    source?: 'website' | 'referral' | 'advertising' | 'phone' | 'email' | 'other';
    referredBy?: string; // Customer ID if referral

    // Billing Override
    customPlatformFeePercent?: number; // Overrides the global default platform fee in Organization.settings

    // GDPR Consent Tracking
    gdpr: GDPRConsent;

    // Statistics (denormalized for performance)
    stats: {
        totalJobs: number;
        completedJobs: number;
        cancelledJobs: number;
        totalSpent: number;
        outstandingBalance: number;
        lastJobDate?: any; // Timestamp
        firstJobDate?: any; // Timestamp
        avgRating?: number;
        lifetimeValue: number;
    };

    // Lifecycle
    status: 'active' | 'inactive' | 'archived' | 'pending_deletion';

    // GDPR: Deletion tracking
    deletionRequest?: {
        requestedAt: any; // Timestamp
        requestedBy: string; // User ID or 'customer'
        scheduledDeletionDate: any; // Timestamp (30 days grace)
        reason?: string;
    };

    // Metadata
    createdAt: any; // Timestamp
    updatedAt: any; // Timestamp
    createdBy: string;
    lastModifiedBy?: string;

    // Notes (internal, not shown to customer)
    internalNotes?: string;
}

// =============================================================================
// COMMUNICATIONS - All customer interactions (email, SMS, voicemail, etc.)
// =============================================================================

export type CommunicationType = 'email' | 'sms' | 'voicemail' | 'call' | 'note' | 'system';
export type CommunicationDirection = 'inbound' | 'outbound' | 'internal';
export type CommunicationStatus = 'pending' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'bounced';

export interface Communication {
    id: string;
    org_id: string;
    customer_id: string;
    job_id?: string; // Optional link to specific job
    invoice_id?: string; // Optional link to specific invoice
    quote_id?: string; // Optional link to specific quote

    // Threading
    thread_id?: string; // Group related messages
    parent_id?: string; // For replies
    subject?: string;

    // Type & Direction
    type: CommunicationType;
    direction: CommunicationDirection;
    status: CommunicationStatus;

    // Content
    content: string; // Plain text
    contentHtml?: string; // Rich HTML for emails

    // Participants
    from: string; // Email/phone/user name
    to: string | string[];
    cc?: string[];
    bcc?: string[];

    // Attachments (references to attachments collection)
    attachmentIds?: string[];
    attachmentCount?: number;

    // Voicemail specific
    voicemail?: {
        duration: number; // seconds
        audioPath: string; // Firebase Storage path
        transcription?: string;
        transcriptionConfidence?: number;
        transcriptionStatus: 'pending' | 'processing' | 'completed' | 'failed';
    };

    // Call specific
    call?: {
        duration: number; // seconds
        outcome: 'answered' | 'voicemail' | 'no_answer' | 'busy' | 'failed';
        recordingPath?: string;
    };

    // Automation
    isAutomated: boolean;
    templateId?: string;
    triggerEvent?: 'job_scheduled' | 'job_reminder' | 'job_started' | 'job_completed' |
    'invoice_sent' | 'invoice_reminder' | 'payment_received' | 'feedback_request';

    // Tracking
    sentAt?: any; // Timestamp
    deliveredAt?: any; // Timestamp
    readAt?: any; // Timestamp
    openCount?: number;
    clickCount?: number;
    failureReason?: string;

    // Archival
    isArchived: boolean;
    archivedAt?: any; // Timestamp
    archivePath?: string; // GCS path for archived content

    // GDPR
    containsPII: boolean; // For data export identification

    // Metadata
    createdAt: any; // Timestamp
    createdBy?: string; // User ID (null for automated/inbound)
}

// =============================================================================
// ATTACHMENTS - Files linked to customers, jobs, communications
// =============================================================================

export type AttachmentCategory = 'photo' | 'document' | 'invoice' | 'signature' | 'audio' | 'video' | 'other';

export interface Attachment {
    id: string;
    org_id: string;

    // Parent references (at least one should be set)
    customer_id?: string;
    job_id?: string;
    invoice_id?: string;
    communication_id?: string;

    // File info
    name: string; // Display name
    originalName: string; // Original upload filename
    mimeType: string;
    size: number; // bytes
    extension: string; // File extension

    // Storage
    storagePath: string; // Firebase Storage path
    downloadUrl?: string; // Cached signed URL (expires)
    urlExpiresAt?: any; // Timestamp
    thumbnailPath?: string;
    thumbnailUrl?: string;

    // Categorization
    category: AttachmentCategory;
    tags?: string[];

    // Photo-specific metadata
    photoMeta?: {
        type: 'before' | 'after' | 'during' | 'issue' | 'parts' | 'general';
        location?: { lat: number; lng: number };
        capturedAt?: any; // Timestamp from EXIF
        deviceInfo?: string;
        width?: number;
        height?: number;
    };

    // Document-specific
    documentMeta?: {
        pageCount?: number;
        isSignable?: boolean;
        signedAt?: any;
        signedBy?: string;
    };

    // Archival
    isArchived: boolean;
    archivedAt?: any; // Timestamp
    archivePath?: string; // GCS archive bucket path

    // GDPR
    containsPII: boolean;

    // Metadata
    createdAt: any; // Timestamp
    createdBy: string;
    lastAccessedAt?: any; // Timestamp
}

// =============================================================================
// GDPR & COMPLIANCE - Consent records and audit logs
// =============================================================================

export interface ConsentRecord {
    id: string;
    org_id: string;
    customer_id: string;

    // Consent type
    type: 'terms_of_service' | 'privacy_policy' | 'marketing' | 'data_processing' | 'cookies';
    version: string; // Version of document they agreed to

    // Status
    given: boolean;
    givenAt?: any; // Timestamp
    withdrawnAt?: any; // Timestamp

    // Audit trail
    ipAddress?: string;
    userAgent?: string;
    method: 'web_form' | 'email_link' | 'portal' | 'verbal' | 'paper';

    // Reference
    documentUrl: string; // Link to version of terms they accepted
}

export type AuditAction =
    | 'create'
    | 'read'
    | 'update'
    | 'delete'
    | 'export'
    | 'login'
    | 'logout'
    | 'invite'
    | 'archive'
    | 'restore'
    | 'consent_given'
    | 'consent_withdrawn'
    | 'deletion_requested'
    | 'deletion_cancelled'
    | 'deletion_executed';

export interface AuditLog {
    id: string;
    org_id: string;

    // Who
    userId: string;
    userEmail: string;
    userRole: string;
    userType: 'staff' | 'customer' | 'system';

    // What
    action: AuditAction;
    resource: string; // Collection name (e.g., 'customers', 'jobs')
    resourceId: string;
    resourceName?: string; // Human-readable (e.g., customer name)

    // Details
    description?: string;
    changes?: {
        field: string;
        oldValue?: any;
        newValue?: any;
    }[];
    metadata?: Record<string, any>;

    // When/Where
    timestamp: any; // Timestamp
    ipAddress?: string;
    userAgent?: string;
    location?: {
        country?: string;
        region?: string;
        city?: string;
    };

    // GDPR specific
    isGDPRRelated: boolean;
    gdprRightExercised?: 'access' | 'rectification' | 'erasure' | 'restriction' | 'portability' | 'objection';
}

// =============================================================================
// DATA EXPORT - GDPR Right to Access / Portability
// =============================================================================

export interface DataExportRequest {
    id: string;
    org_id: string;
    customer_id: string;

    // Request details
    requestedAt: any; // Timestamp
    requestedBy: string; // 'customer' or staff user ID
    requestMethod: 'portal' | 'email' | 'phone' | 'letter';

    // Status
    status: 'pending' | 'processing' | 'ready' | 'downloaded' | 'expired' | 'failed';

    // Processing
    startedAt?: any; // Timestamp
    completedAt?: any; // Timestamp
    failureReason?: string;

    // Export file
    format: 'json' | 'pdf' | 'both';
    downloadUrl?: string;
    downloadUrlExpiresAt?: any; // Timestamp (48 hours)
    downloadedAt?: any; // Timestamp

    // What was included
    includedData: {
        profile: boolean;
        addresses: boolean;
        jobs: boolean;
        invoices: boolean;
        communications: boolean;
        attachments: boolean;
        consents: boolean;
    };

    // Statistics
    recordCounts?: {
        jobs: number;
        invoices: number;
        communications: number;
        attachments: number;
    };
}

// =============================================================================
// ARCHIVAL - For 2-year-old data moved to cold storage
// =============================================================================

export interface ArchivedRecord {
    id: string;
    org_id: string;
    customer_id?: string;

    // Original document info
    collection: string; // 'jobs', 'communications', etc.
    originalId: string;

    // Summary (kept for reporting even after archive)
    summary: Record<string, any>;

    // Archive info
    archivedAt: any; // Timestamp
    archivePath: string; // GCS path (e.g., gs://bucket/archives/org123/jobs/2024/job456.json.gz)
    archiveSize: number; // bytes (compressed)

    // Restoration
    isRestorable: boolean;
    lastRestoredAt?: any; // Timestamp
    restorationCount?: number;

    // Retention
    retentionPolicy: 'standard' | 'legal_hold' | 'permanent';
    expiresAt?: any; // Timestamp - when permanently deleted (null = never)
}

// =============================================================================
// MATERIALS INVENTORY - Robust parts and materials tracking
// =============================================================================

export interface VendorAssignment {
    vendorId: string;
    vendorName?: string;
    priorityLogic: 'lowest_price' | 'best_value' | 'total_visit_cost' | 'local_availability' | 'urgent_local_availability' | 'fastest_shipping' | 'closest_location' | 'preferred' | 'longest_lasting';
    unitCost?: number;
    estimatedDeliveryDays?: number;
    /** True when estimatedDeliveryDays was obtained via AI vendor call */
    estimatedDeliveryIsAIEstimate?: boolean;
    /** When the AI last called to check delivery time */
    estimatedDeliveryLastChecked?: any;
    partNumber?: string;
    vendorProductTitle?: string;
    vendorProductUrl?: string;
    vendorSku?: string;
}

export interface MaterialItem {
    id: string;
    org_id: string;
    tech_id?: string; // null = warehouse, set = truck stock

    // Identity
    name: string;
    sku?: string;
    upc?: string;
    description?: string;
    category: string;
    subcategory?: string;
    imageUrl?: string;
    suggestedUsage?: string;

    // Inventory
    quantity: number;
    minQuantity: number; // Alert threshold
    maxQuantity?: number; // Reorder cap
    unit: 'each' | 'box' | 'case' | 'ft' | 'lb' | 'gal' | 'other';

    // Pricing
    unitCost: number; // What tech pays
    unitPrice: number; // What customer pays
    markupPercent?: number; // Auto-calculate price from cost
    priceLastUpdated?: any; // The timestamp of the last price sync
    taxable: boolean;

    // Location & Tracking
    location: string;         // Top-level: "Truck", "Warehouse", etc. (from org inventoryLocations)
    binLocation?: string;     // Short code: "A-12-3" (composite or freeform)
    zone?: string;            // Warehouse zone: "Receiving", "Bulk Storage", "Pick Area"
    aisle?: string;           // Aisle identifier: "A", "B", "12"
    rack?: string;            // Rack/bay number: "R1", "Bay 3"
    shelf?: string;           // Shelf or level: "Top", "2", "3"
    level?: string;           // Level within shelf (if multi-level)
    assigned_tech_name?: string; // Technician truck allocation name
    truck_name?: string;         // e.g. "Truck 1 - Main Van"
    vendors?: VendorAssignment[];
    supplier?: string; // legacy fallback
    supplierPartNumber?: string;

    // Global Vendor Evaluation
    globalVendorPreference?: 'lowest_price' | 'best_value' | 'total_visit_cost' | 'local_availability' | 'urgent_local_availability' | 'fastest_shipping' | 'closest_location' | 'preferred' | 'longest_lasting';
    preferredVendorId?: string; // The selected winner vendor
    preferredVendorReason?: string; // e.g. "Selected based on longest_lasting: High durability reviews compared to competitors."

    // Lifecycle
    lastRestockedAt?: any;
    lastUsedAt?: any;
    averageMonthlyUsage?: number;
    createdAt: any;
    updatedAt?: any;

    // AI Identification Metadata
    aiMetadata?: {
        identifiedFromPhoto: boolean;
        photoUrl?: string; // Firebase Storage URL
        confidence?: number; // 0-100
        originalAIName?: string; // What AI first suggested
        manuallyEdited?: boolean;
        identifiedAt?: any; // Timestamp
    };

    // Warehouse / Cycle Count
    abcClass?: 'A' | 'B' | 'C';
    lastCountedAt?: any;
    lastCountVariance?: number;
}

export interface MaterialUsage {
    id: string;
    org_id: string;
    job_id: string;
    quote_id?: string; // Link to approved quote
    material_id: string;


    // What was used
    materialName: string; // Denormalized for history
    quantity: number;
    unit: string;

    // Pricing at time of use
    unitCost: number;
    unitPrice: number;
    total: number;

    // Context
    usedAt: any;
    usedBy: string; // Tech user ID
    notes?: string;
    wasQuoted: boolean; // Was this in the original quote?
}

// =============================================================================
// QUOTE SYSTEM - Customer-approved estimates with overrun protection
// =============================================================================

export type QuoteStatus =
    | 'draft'           // Being created
    | 'sent'            // Sent to customer, awaiting response
    | 'viewed'          // Customer opened the quote
    | 'tech_review'     // Customer requested changes, tech reviewing
    | 'approved'        // Customer signed/approved
    | 'declined'        // Customer rejected
    | 'expired'         // Past validity period
    | 'superseded'      // Replaced by new quote
    | 'completed';      // Work done, invoice generated

export interface QuoteLineItem {
    id: string;
    type: 'labor' | 'material' | 'equipment' | 'travel' | 'fee' | 'discount';
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number; // For materials with markup, this is the final price charged to customer
    baseCost?: number; // Original cost of material before markup
    markupPercentage?: number; // Markup percentage applied
    total: number;
    taxable: boolean;
    materialId?: string; // Link to inventory
    isOptional: boolean;
    notes?: string;
    // Equipment-specific quoting & procurement fields
    equipmentBillingType?: 'customer_billed' | 'company_expense'; // Whether equipment is charged to customer or absorbed as internal company expense
    isCompanyExpense?: boolean; // Convenience boolean flag for company expense
    equipmentUsageType?: 'one_time' | 'long_term'; // 'one_time' (job rental / disposable rig) vs 'long_term' (capital shop tool / equipment)
    queuedForProcurement?: boolean; // Flagged to be queued in Purchase Orders backlog
    // Price source tracking for AI quote transparency
    priceSource?: 'vendor' | 'inventory' | 'ai_estimate' | 'fallback';
    vendorName?: string; // Vendor/supplier name if sourced from vendor
    vendorProductUrl?: string; // Direct link to vendor product page
    stockQuantity?: number; // Current inventory stock level
    alternateVendors?: Array<{
        vendorId: string;
        vendorName: string;
        unitCost: number;
        vendorProductUrl?: string;
        vendorProductTitle?: string;
        estimatedDeliveryDays?: number;
        stockQuantity?: number;
        isLocalVendor?: boolean;
        localDistanceMiles?: number;
        localStoreName?: string;
        inStockLocal?: boolean;
    }>;
}

export type QuotePresentationMode = 'detailed' | 'labor_itemized_parts_total' | 'category_rollup' | 'single_price';
export type QuoteMessageDetailMode = 'link_only' | 'email_only' | 'sms_only' | 'email_and_sms';

export type AlternateVendor = NonNullable<QuoteLineItem['alternateVendors']>[number];

export interface Quote {
    id: string;
    org_id: string;
    job_id: string;
    customer_id: string;
    tech_id: string;
    scopeReview?: ScopeReview; // Out-of-scope flag — must be reviewed before sending
    needsScopeReview?: boolean;
    customer?: {
        name: string;
        email?: string;
        phone?: string;
        address?: string;
    };

    // Quote Details
    quoteNumber: string; // e.g., "Q-2026-0042"
    version: number; // For revisions
    previousVersions?: any[]; // Full copies of previous iterations

    // Scope of Work
    scopeOfWork: string; // Detailed description (internal/full steps)
    customerScopeSummary?: string; // High-level customer-facing overview
    workCategory?: string | null;
    workSubcategory?: string | null;
    lineItems: QuoteLineItem[];

    // Presentation Options
    // Billing type: customer approves a fixed price, or approves rates (Time & Materials)
    billingType?: BillingType;
    tmTerms?: TimeAndMaterialsTerms;

    presentationMode?: QuotePresentationMode;
    messageDetailMode?: QuoteMessageDetailMode;
    displayTax?: boolean;
    taxSourceInfo?: {
        source: string;
        justification?: string;
    } | null;

    // Pricing
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    discount: number;
    discountType?: 'percentage' | 'fixed';
    discountValue?: number; // The actual value entered (e.g. 10 for 10% or $10)
    discountReason?: string;
    total: number;

    // Overrun Protection
    overrunProtection: {
        enabled: boolean;
        maxOverrunPercent: number; // e.g., 15
        overrunApprovalRequired: boolean; // If > maxOverrunPercent
        customerAgreed: boolean;
        agreedAt?: any;
    };

    // Time Estimate
    estimatedDuration: number; // minutes
    estimatedStartDate?: any;
    validUntil: any; // Quote expiry

    priority?: 'low' | 'medium' | 'high' | 'critical';

    // Agreement
    agreement: {
        termsVersion: string;
        jurisdictionState: string; // e.g., "HI", "CA"
        requiresDeposit: boolean;
        depositAmount?: number;
        depositPercent?: number;
        depositPaid?: boolean;
        depositPaidAt?: any;
        depositPaymentIntentId?: string; // Stripe PI ID
        depositCheckoutSessionId?: string; // Stripe Checkout session
        depositPaymentUrl?: string; // Customer-facing payment URL
        depositPaymentMethod?: string; // 'card', 'ach', etc.
        signatureRequired: boolean;
        termsRequired?: boolean; // Dispatcher-configurable per quote (falls back to org termsConfig.requireTermsAgreement)
        termsOverridden?: boolean; // True when explicitly toggled on this quote vs org default
        termsAgreed?: boolean; // Recorded when customer checks the terms checkbox
        customerSignature?: {
            dataUrl: string;
            signedAt: any;
            signerName: string;
            ipAddress?: string;
        };
        agreementPdfUrl?: string; // Generated PDF
        schedulingPreference?: 'email' | 'phone' | 'text';
        availabilityWindows?: Array<{ day: string; startTime: string; endTime: string; preferredTime: 'morning' | 'afternoon' | 'evening' }>;
    };

    // Communication
    sentAt?: any;
    sentVia?: 'email' | 'sms' | 'link' | 'call' | 'both' | 'all' | string;
    accessToken?: string;
    deliveryMethods?: Array<'email' | 'sms' | 'call'>;
    deliveryLog?: Array<{
        channel: 'email' | 'sms' | 'call';
        target: string;
        sentAt: any;
        status: 'sent' | 'initiated' | 'failed' | 'delivered' | 'undelivered';
        details?: string;
        sid?: string;
        errorCode?: string | number;
        errorMessage?: string;
    }>;
    viewedAt?: any;
    approvedAt?: any;
    declinedAt?: any;
    declineReason?: string;
    customerNotes?: Array<{
        text: string;
        createdAt: any;
        author: 'customer' | 'tech' | 'system';
        type?: 'message' | 'status_change';
        waitingFor?: 'customer' | 'tech';
    }>;

    // Lifecycle
    status: QuoteStatus;
    createdAt: any;
    updatedAt: any;
    createdBy: string;
    expiresAt?: any;
    depositCondition?: string;
    aiMetadata?: any;
    aiRevisionProposal?: {
        customerRequest?: string;
        lineItems?: QuoteLineItem[];
        scopeOfWork?: string;
        total?: number;
        subtotal?: number;
        deltaCost?: number;
        reasoning?: string;
        generatedAt?: any;
    };
}

// Upfront Payment Policy (Organization-level)
export type UpfrontPaymentRuleType =
    | 'none'
    | 'always'
    | 'new_customers_only'
    | 'over_threshold'
    | 'materials_only'
    | 'paid_estimate';

export interface UpfrontPaymentPolicy {
    enabled: boolean;
    defaultRule: UpfrontPaymentRuleType;
    defaultRules?: UpfrontPaymentRuleType[];
    overThreshold: number; // e.g., 500 — require deposit for quotes over $X
    paidEstimateAmount: number; // flat fee for paid on-site estimate
    depositPercent: number; // default deposit % of total (e.g., 50)
    customDepositAmount?: number; // optional flat dollar amount override
    disclaimerText: string; // legal disclaimer shown on payment form
}

export interface OverrunRequest {
    id: string;
    org_id: string;
    job_id: string;
    quote_id: string;

    // What changed
    reason: string;
    additionalItems: QuoteLineItem[];
    additionalTotal: number;
    newTotal: number;
    percentOverOriginal: number;

    // Communication
    requestedAt: any;
    requestedBy: string; // Tech ID
    sentToCustomer: boolean;
    sentVia?: 'sms' | 'email' | 'phone';

    // Customer Response
    customerResponse?: 'approved' | 'declined' | 'pending';
    respondedAt?: any;
    customerNotes?: string;

    // Approval
    approvalMethod?: 'digital_signature' | 'verbal' | 'text_confirmation';
    signature?: {
        dataUrl: string;
        signedAt: any;
        signerName: string;
    };
    verbalApprovalNotes?: string;
    confirmationScreenshot?: string;

    status: 'pending' | 'approved' | 'declined' | 'expired';
}

// Default overrun protection settings
export const DEFAULT_OVERRUN_PROTECTION = {
    enabled: true,
    maxOverrunPercent: 15,
    overrunApprovalRequired: true,
    customerAgreed: false
};

// =============================================================================
// PORTAL TICKETS - Customer inquiries from the public website portal
// =============================================================================

export interface PortalTicket {
    id: string;
    organizationId: string;
    requestorName: string;
    requestorPhone?: string;
    requestorEmail?: string;
    address?: string;
    description: string;
    photoUrls?: string[]; // Customer-uploaded photos from portal submission
    source: 'WEBSITE_PORTAL' | 'PHONE' | 'EMAIL' | 'VOICE';
    status: 'PENDING' | 'ACKNOWLEDGED' | 'CONVERTED';
    customerRef?: any;
    customerName?: string;
    metadata?: {
        urgency: 'normal' | 'emergency';
    };
    convertedJobId?: string;
    convertedQuoteId?: string;
    acknowledgedAt?: any;
    acknowledgedBy?: string;
    createdAt: any;
    // Auto-generated AI quote fields
    autoJobId?: string;
    autoQuoteId?: string;
    autoQuoteTotal?: number;
    autoQuoteError?: boolean;
}

// =============================================================================
// JOB PREP MODULE — Prep packages for upcoming jobs
// =============================================================================

export interface PrepMaterialItem {
    materialId: string;
    name: string;
    sku?: string;
    quantityNeeded: number;
    quantityPulled: number;
    binLocation?: string;
    zone?: string;
    aisle?: string;
    rack?: string;
    shelf?: string;
    unitCost: number;
    picked: boolean;
}

export interface PrepToolItem {
    toolId: string;
    name: string;
    category: string;
    currentLocation?: string;
    binLocation?: string;
    condition?: string;
    picked: boolean;
}

export interface JobPrepPackage {
    id: string;
    org_id: string;
    job_id: string;
    quote_id?: string;

    // Denormalized job info
    customerName: string;
    customerAddress: string;
    customerPhone: string;
    scheduledAt?: any;
    jobDescription: string;
    assignedTechId?: string;
    assignedTechName?: string;
    jobCategory?: string;
    estimatedDuration?: number;

    // Prep items
    materials: PrepMaterialItem[];
    tools: PrepToolItem[];

    // Status tracking
    status: 'not_prepped' | 'prepping' | 'ready' | 'loaded' | 'dispatched';
    prepStartedAt?: any;
    prepCompletedAt?: any;
    preparedBy?: string;
    preparedByName?: string;
    verifiedBy?: string;
    verifiedByName?: string;

    // Notes
    specialInstructions?: string;
    internalNotes?: string;
    stagingLocation?: string;

    // Lifecycle
    createdAt: any;
    updatedAt: any;
    createdBy: string;
}

// =============================================================================
// WAREHOUSE MANAGEMENT — Inventory Counts
// =============================================================================

export interface InventoryCount {
    id: string;
    org_id: string;
    type: 'full' | 'cycle';
    name: string;
    status: 'draft' | 'in_progress' | 'review' | 'completed' | 'cancelled';
    scope: {
        location?: string;
        zone?: string;
    };
    blindCount: boolean;
    createdBy: string;
    createdByName?: string;
    createdAt: any;
    startedAt?: any;
    completedAt?: any;
    totalItems: number;
    countedItems: number;
    varianceItems: number;
    totalVarianceValue: number;
}

export interface InventoryCountLine {
    id?: string;
    materialId: string;
    materialName: string;
    sku?: string;
    binLocation: string;
    location: string;
    zone?: string;
    aisle?: string;
    rack?: string;
    shelf?: string;
    expectedQty: number;
    countedQty?: number;
    variance?: number;
    varianceValue?: number;
    status: 'pending' | 'counted' | 'recount' | 'approved';
    countedBy?: string;
    countedAt?: any;
    notes?: string;
    unitCost?: number;
}
