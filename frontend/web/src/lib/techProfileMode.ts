/**
 * Pure helpers to unify TechnicianProfile and profile menu behavior across
 * corporate/dispatcher views and solo technician accounts.
 *
 * Solo accounts render the exact same 8-tab layout and menu structure, with
 * team/employer-only controls visibly greyed out and duplicate org-level
 * settings filled directly from Organization Settings.
 */

export interface SoloTechDetectionInput {
    profileTechType?: string | null;
    userTechType?: string | null;
    orgPlan?: string | null;
    orgWorkflowMode?: string | null;
    maxTechs?: number | null;
    role?: string | null;
}

export interface TechProfileFeatureLocks {
    isSolo: boolean;
    badgeLabel: 'Solo Operator' | 'Contractor' | 'Employee';
    companyWarehouseTools: { disabled: boolean; reason: string };
    employerPaySchedule: { disabled: boolean; reason: string };
    employeeWageRates: { disabled: boolean; reason: string };
    contractorW9: { disabled: boolean; reason: string };
    dispatcherJobAssignments: { disabled: boolean; reason: string };
    archiveTechAction: { disabled: boolean; reason: string };
}

export interface OrgSyncedServiceAreaItem {
    id: string;
    city: string;
    state: string;
    zipCode: string;
    priority: 'primary' | 'secondary' | 'emergency_only';
    source: 'org';
}

export interface OrgSyncedSoloProfileValues {
    phone: string;
    homeAddress: string;
    skills: string[];
    calloutFee: number;
    standardHourlyRate: number;
    travelRate: number;
    maxTravelDistance: number;
    serviceAreas: OrgSyncedServiceAreaItem[];
    operatingHoursStart: number;
    operatingHoursEnd: number;
    operatingStartTime: string;
    operatingEndTime: string;
    timezone: string;
}

export function isSoloTechnicianAccount(input: SoloTechDetectionInput): boolean {
    const profileType = (input.profileTechType || '').toLowerCase();
    const userType = (input.userTechType || '').toLowerCase();
    if (profileType === 'solopreneur' || userType === 'solopreneur') {
        return true;
    }
    const orgPlan = (input.orgPlan || '').toLowerCase();
    const workflowMode = (input.orgWorkflowMode || '').toLowerCase();
    if (input.role === 'technician' && (orgPlan === 'individual' || workflowMode === 'solo' || input.maxTechs === 1)) {
        return true;
    }
    return false;
}

/**
 * Only owners, admins, dispatchers, and Solo Operators manage company-wide
 * Organization Settings and the Business Setup Checklist. Corporate employee
 * technicians see neither.
 */
export function canAccessOrgSetup(input: SoloTechDetectionInput): boolean {
    const role = (input.role || '').toLowerCase();
    if (role === 'admin' || role === 'dispatcher' || role === 'owner') {
        return true;
    }
    return isSoloTechnicianAccount(input);
}

export function getTechProfileFeatureLocks(
    input: SoloTechDetectionInput & { isSelf?: boolean }
): TechProfileFeatureLocks {
    const isSolo = isSoloTechnicianAccount(input);
    const isContractor = !isSolo && (input.profileTechType || '').toLowerCase() === 'solopreneur';

    return {
        isSolo,
        badgeLabel: isSolo ? 'Solo Operator' : isContractor ? 'Contractor' : 'Employee',
        companyWarehouseTools: {
            disabled: isSolo,
            reason: 'Corporate / Team Warehouse Only — Solo operators track tools under Owned Tools below.',
        },
        employerPaySchedule: {
            disabled: isSolo,
            reason: 'Corporate Payroll Only — Solo operators get paid directly from customer invoices.',
        },
        employeeWageRates: {
            disabled: isSolo,
            reason: 'Employee Payroll Rate Only — Customer billing rates are synced from Organization Settings below.',
        },
        contractorW9: {
            disabled: isSolo,
            reason: 'Team Contractor Only — Only needed when receiving 1099 payouts from another company.',
        },
        dispatcherJobAssignments: {
            disabled: isSolo,
            reason: 'Team / Dispatcher Only — Applies when a separate dispatcher assigns jobs to technicians.',
        },
        archiveTechAction: {
            disabled: isSolo || Boolean(input.isSelf),
            reason: isSolo
                ? 'Disabled for Solo Operator owner account.'
                : 'Cannot archive your own active account.',
        },
    };
}

function formatHourAsTimeInput(hour: number): string {
    const clamped = Math.max(0, Math.min(23, Math.floor(hour)));
    return `${String(clamped).padStart(2, '0')}:00`;
}

export function formatPrimaryLocationAddress(loc: any): string {
    if (!loc || typeof loc !== 'object') return '';
    const street = typeof loc.street === 'string' ? loc.street.trim() : '';
    const city = typeof loc.city === 'string' ? loc.city.trim() : '';
    const state = typeof loc.state === 'string' ? loc.state.trim() : '';
    const zip = typeof loc.zip === 'string' ? loc.zip.trim() : '';
    const stateZip = [state, zip].filter(Boolean).join(' ');
    const cityStateZip = [city, stateZip].filter(Boolean).join(', ');
    return [street, cityStateZip].filter(Boolean).join(', ');
}

/**
 * Derive single-source-of-truth values from `organizations/{orgId}` so Solo Technician
 * profiles stay automatically synced with Organization Settings instead of duplicating data.
 */
export function resolveSoloOrgSyncedProfile(
    orgData: any,
    fallback?: {
        phone?: string;
        homeAddress?: string;
        skills?: string[];
        calloutFee?: number;
        standardHourlyRate?: number;
        travelRate?: number;
        maxTravelDistance?: number;
    }
): OrgSyncedSoloProfileValues {
    const settings = orgData?.settings || {};
    const rateCard = orgData?.rateCard || {};
    const primaryLoc = settings.primaryServiceLocation || settings.address || {};

    const phone =
        (typeof settings.phone === 'string' && settings.phone.trim()) ||
        (typeof orgData?.phone === 'string' && orgData.phone.trim()) ||
        fallback?.phone ||
        '';

    const homeAddress =
        formatPrimaryLocationAddress(primaryLoc) ||
        (typeof orgData?.address === 'string' ? orgData.address.trim() : '') ||
        fallback?.homeAddress ||
        '';

    // Skills & Specialties map from Organization Trade Capabilities & Specialty
    const rawOffered = Array.isArray(settings.servicesOffered) ? settings.servicesOffered : [];
    const offeredNames: string[] = rawOffered
        .filter((s: any) => s && s.active !== false)
        .map((s: any) => (typeof s === 'string' ? s : s.name || s.title || ''))
        .map((s: string) => s.trim())
        .filter(Boolean);

    const tradeTags = [settings.businessType || orgData?.businessType, settings.industry || orgData?.industry]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim());

    const combinedSkills = Array.from(
        new Set(offeredNames.length > 0 ? offeredNames : [...tradeTags, ...(fallback?.skills || [])])
    );

    const driveChargeRaw =
        rateCard.driveTimeCharge ??
        rateCard.driveTimeCost ??
        settings.driveTimeCharge ??
        fallback?.calloutFee ??
        0;
    const driveCharge = Number(driveChargeRaw) || 0;

    const baseHourlyRaw =
        rateCard.baseHourlyRate ??
        rateCard.standardHourlyRate ??
        settings.baseHourlyRate ??
        fallback?.standardHourlyRate ??
        100;
    const standardHourlyRate = Number(baseHourlyRaw) || 0;

    const maxTravelDistance =
        Number(primaryLoc?.radiusMiles ?? settings.address?.radiusMiles ?? fallback?.maxTravelDistance ?? 35) || 35;

    const orgAreasRaw = Array.isArray(settings.serviceAreas) ? settings.serviceAreas : [];
    const mappedAreas: OrgSyncedServiceAreaItem[] = orgAreasRaw
        .map((entry: any, idx: number): OrgSyncedServiceAreaItem | null => {
            if (typeof entry === 'string') {
                const label = entry.trim();
                if (!label) return null;
                return {
                    id: `org-area-${idx}`,
                    city: label,
                    state: typeof primaryLoc.state === 'string' ? primaryLoc.state.trim() : '',
                    zipCode: '',
                    priority: 'primary',
                    source: 'org',
                };
            }
            if (entry && typeof entry === 'object') {
                return {
                    id: entry.id || `org-area-${idx}`,
                    city: entry.city || entry.name || '',
                    state: entry.state || '',
                    zipCode: entry.zipCode || entry.zip || '',
                    priority: entry.priority || 'primary',
                    source: 'org',
                };
            }
            return null;
        })
        .filter((a: OrgSyncedServiceAreaItem | null): a is OrgSyncedServiceAreaItem => Boolean(a && (a.city || a.zipCode || a.state)));

    // Fallback to settings.serviceLocations states if no serviceAreas strings were added yet
    const serviceLocationsRaw = Array.isArray(settings.serviceLocations) ? settings.serviceLocations : [];
    if (mappedAreas.length === 0 && serviceLocationsRaw.length > 0) {
        serviceLocationsRaw.forEach((loc: any, idx: number) => {
            if (loc?.state) {
                mappedAreas.push({
                    id: loc.id || `org-loc-${idx}`,
                    city: loc.state,
                    state: '',
                    zipCode: '',
                    priority: 'primary',
                    source: 'org',
                });
            }
        });
    }

    const opStart = typeof settings.operatingHoursStart === 'number' ? settings.operatingHoursStart : 8;
    const opEnd = typeof settings.operatingHoursEnd === 'number' ? settings.operatingHoursEnd : 17;

    return {
        phone,
        homeAddress,
        skills: combinedSkills,
        calloutFee: driveCharge,
        standardHourlyRate,
        travelRate: driveCharge,
        maxTravelDistance,
        serviceAreas: mappedAreas,
        operatingHoursStart: opStart,
        operatingHoursEnd: opEnd,
        operatingStartTime: formatHourAsTimeInput(opStart),
        operatingEndTime: formatHourAsTimeInput(opEnd),
        timezone: settings.timezone || '',
    };
}
