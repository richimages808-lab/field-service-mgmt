import * as admin from 'firebase-admin';
import * as functions from 'firebase-functions';
import { getFlashModel, getLatestFlashModelName } from './aiConfig';
import { logGeminiUsage } from '../billing';

function getDb() {
    if (!admin.apps.length) {
        admin.initializeApp();
    }
    return admin.firestore();
}

export interface ServiceItemOutput {
    id: string;
    name: string;
    description: string;
    category: 'repair' | 'installation' | 'maintenance' | 'diagnostic' | 'emergency' | 'inspection' | 'replacement';
    group?: string;
    unit_price: number;
    unit: 'flat_rate' | 'per_hour' | 'per_unit' | 'per_foot' | 'per_sqft' | 'diagnostic_fee';
    estimated_duration_minutes: number;
    tags: string[];
    isFlatFee?: boolean;
}

export type AutoFillFocus = 'all' | 'service' | 'material';

export interface AutoFillCatalogItem {
    id: string;
    type: 'service' | 'material';
    name: string;
    description: string;
    unit_price: number;
    unit: 'flat_rate' | 'per_hour' | 'diagnostic_fee' | 'per_unit' | 'per_foot';
    estimated_duration_minutes: number;
    category: 'repair' | 'installation' | 'maintenance' | 'diagnostic' | 'emergency' | 'inspection' | 'replacement';
    tags: string[];
}

export interface AutoFillRatesSuggestion {
    baseHourlyRate: number;
    materialMarkup: number;
    driveTimeCharge: number;
    rationale: string;
}

function roundCurrency(val: any, fallback: number): number {
    const parsed = typeof val === 'number' ? val : parseFloat(String(val ?? '').replace(/[^0-9.-]/g, ''));
    if (!Number.isFinite(parsed) || parsed < 0) return fallback;
    return Math.round(parsed * 100) / 100;
}

function slugifyItem(text: string, idx: number): string {
    const clean = text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
    return clean ? `ai_${clean}` : `ai_item_${Date.now()}_${idx}`;
}

/**
 * Deterministic fallback when the LLM is unavailable or returns empty output.
 * Ensures typical trade services & rates are always populated accurately for quick manual editing.
 */
export function buildAutoFillFallback(opts: {
    trade?: string;
    businessType?: string;
    location?: string;
    promptText?: string;
    focus?: AutoFillFocus;
    currentRates?: Partial<AutoFillRatesSuggestion>;
}): { items: AutoFillCatalogItem[]; rates: AutoFillRatesSuggestion } {
    const combined = `${opts.trade || ''} ${opts.businessType || ''} ${opts.promptText || ''}`.toLowerCase();
    const locLower = (opts.location || '').toLowerCase();
    const highCostRegion = /\b(hi|hawaii|honolulu|maui|kauai|ca|california|ny|new york|wa|seattle|ma|boston)\b/.test(locLower);
    const regionMultiplier = highCostRegion ? 1.15 : 1.0;

    let baseRate = 115;
    let markup = 30;
    let tripCharge = 49;
    let allItems: AutoFillCatalogItem[] = [];

    if (/plumb|drain|pipe|sewer|faucet|toilet|water heater/.test(combined)) {
        baseRate = Math.round(135 * regionMultiplier);
        markup = 35;
        tripCharge = Math.round(55 * regionMultiplier);
        allItems = [
            { id: 'plumb_diag', type: 'service', name: 'Standard Plumbing Diagnostic & Inspection', description: 'On-site pressure test, leak tracing, shutoff inspection, and upfront repair assessment.', unit_price: Math.round(89 * regionMultiplier), unit: 'diagnostic_fee', estimated_duration_minutes: 45, category: 'diagnostic', tags: ['diagnostic', 'service call', 'inspection'] },
            { id: 'plumb_drain_snake', type: 'service', name: 'Drain Line Snaking & Clearing (Up to 50ft)', description: 'Mechanical auger clearing of kitchen, tub, or lavatory branch drain clogs plus flow test.', unit_price: Math.round(175 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 60, category: 'repair', tags: ['drain', 'clog', 'snake'] },
            { id: 'plumb_main_sewer', type: 'service', name: 'Main Sewer Line Cleanout Clearing', description: 'Heavy-duty rooter clearing of main sewer trunk through cleanout access with camera check.', unit_price: Math.round(285 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 90, category: 'repair', tags: ['main line', 'sewer', 'rooter'] },
            { id: 'plumb_faucet_repair', type: 'service', name: 'Faucet Cartridge / Leak Repair', description: 'Shut off supply, disassemble faucet handle, replace worn cartridge/seals, and test.', unit_price: Math.round(165 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 60, category: 'repair', tags: ['faucet', 'leak', 'cartridge'] },
            { id: 'plumb_toilet_rebuild', type: 'service', name: 'Toilet Tank Internal Rebuild (Fill Valve & Flapper)', description: 'Replace fill valve, flapper/flush seal, braided supply line, and verify fill shutoff.', unit_price: Math.round(195 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 60, category: 'repair', tags: ['toilet', 'fill valve', 'flapper'] },
            { id: 'plumb_wh_flush', type: 'service', name: 'Water Heater Annual Flush & Anode Check', description: 'Drain sediment, inspect anode rod & T&P valve, and test burner/thermostat operation.', unit_price: Math.round(185 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 60, category: 'maintenance', tags: ['water heater', 'flush', 'maintenance'] },
            { id: 'plumb_wh_install', type: 'service', name: 'Standard Tank Water Heater Replacement (Labor)', description: 'Remove failed water heater, install replacement unit, update shutoff & flex lines, haul away old tank.', unit_price: Math.round(695 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 180, category: 'replacement', tags: ['water heater', 'replacement', 'install'] },
            { id: 'plumb_hourly', type: 'service', name: 'Additional Plumbing Labor (Per Hour)', description: 'Standard hourly technician labor for multi-point pipe repairs and custom fixture work.', unit_price: baseRate, unit: 'per_hour', estimated_duration_minutes: 60, category: 'repair', tags: ['labor', 'hourly'] },
            { id: 'plumb_mat_wax', type: 'material', name: 'Extra-Thick Wax Ring & Brass Closet Bolts Kit', description: 'Standard floor-mount toilet flange seal kit with corrosion-resistant hardware.', unit_price: 18, unit: 'per_unit', estimated_duration_minutes: 0, category: 'repair', tags: ['wax ring', 'toilet', 'material'] },
            { id: 'plumb_mat_supply', type: 'material', name: 'Braided Stainless Steel Supply Line (3/8" x 1/2")', description: 'Flexible burst-resistant fixture water connector line.', unit_price: 24, unit: 'per_unit', estimated_duration_minutes: 0, category: 'repair', tags: ['supply line', 'braided', 'material'] },
        ];
    } else if (/hvac|air condition|cooling|heating|furnace|heat pump/.test(combined)) {
        baseRate = Math.round(140 * regionMultiplier);
        markup = 35;
        tripCharge = Math.round(65 * regionMultiplier);
        allItems = [
            { id: 'hvac_diag', type: 'service', name: 'HVAC System Diagnostic & Performance Check', description: 'Full electrical, capacitor, refrigerant superheat/subcool, and airflow evaluation.', unit_price: Math.round(95 * regionMultiplier), unit: 'diagnostic_fee', estimated_duration_minutes: 60, category: 'diagnostic', tags: ['diagnostic', 'ac', 'troubleshooting'] },
            { id: 'hvac_tuneup', type: 'service', name: 'Seasonal AC / Heat Pump Precision Tune-Up', description: 'Clean condenser coils, clear condensate drain line, check refrigerant pressures & amp draws.', unit_price: Math.round(149 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 60, category: 'maintenance', tags: ['tune-up', 'maintenance', 'coil clean'] },
            { id: 'hvac_cap', type: 'service', name: 'Dual-Run Capacitor Replacement (Installed)', description: 'Replace failed outdoor condenser/compressor dual-run capacitor and verify startup amps.', unit_price: Math.round(245 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 45, category: 'repair', tags: ['capacitor', 'compressor', 'repair'] },
            { id: 'hvac_contactor', type: 'service', name: 'Single/Double-Pole Contactor Replacement', description: 'Disconnect power, replace pitted condenser contactor, and torque electrical lugs.', unit_price: Math.round(225 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 45, category: 'repair', tags: ['contactor', 'electrical', 'condenser'] },
            { id: 'hvac_condensate', type: 'service', name: 'Clogged Condensate Drain Line Flush & Pan Treatment', description: 'Nitrogen/vacuum clear backed-up condensate line, reset float switch, and treat pan.', unit_price: Math.round(165 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 45, category: 'repair', tags: ['condensate', 'drain', 'leak'] },
            { id: 'hvac_thermostat', type: 'service', name: 'Smart Thermostat Installation & Setup', description: 'Mount customer-approved thermostat, verify C-wire/relay controls, and test heating/cooling.', unit_price: Math.round(210 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 60, category: 'installation', tags: ['thermostat', 'smart', 'install'] },
            { id: 'hvac_hourly', type: 'service', name: 'HVAC Technician Labor (Per Hour)', description: 'Standard hourly field labor rate for extended diagnostics and mechanical repairs.', unit_price: baseRate, unit: 'per_hour', estimated_duration_minutes: 60, category: 'repair', tags: ['labor', 'hourly'] },
            { id: 'hvac_mat_filter', type: 'material', name: 'MERV 11 Pleated Air Filter (Standard Size)', description: 'High-efficiency pleated HVAC return filter replacement.', unit_price: 28, unit: 'per_unit', estimated_duration_minutes: 0, category: 'maintenance', tags: ['filter', 'merv', 'material'] },
        ];
    } else if (/electric|wiring|panel|breaker|outlet|lighting/.test(combined)) {
        baseRate = Math.round(135 * regionMultiplier);
        markup = 30;
        tripCharge = Math.round(59 * regionMultiplier);
        allItems = [
            { id: 'elec_diag', type: 'service', name: 'Electrical Circuit Diagnostic & Load Check', description: 'Troubleshoot tripped breakers, open neutrals, voltage drops, and panel terminations.', unit_price: Math.round(95 * regionMultiplier), unit: 'diagnostic_fee', estimated_duration_minutes: 60, category: 'diagnostic', tags: ['diagnostic', 'breaker', 'circuit'] },
            { id: 'elec_gfci', type: 'service', name: 'GFCI Tamper-Resistant Outlet Replacement', description: 'De-energize branch, install UL-listed 15A/20A GFCI receptacle, and trip-test ground protection.', unit_price: Math.round(165 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 45, category: 'repair', tags: ['gfci', 'outlet', 'receptacle'] },
            { id: 'elec_breaker', type: 'service', name: 'Standard Single-Pole Circuit Breaker Replacement', description: 'Inspect busbar and swap defective 15A/20A breaker in main load center.', unit_price: Math.round(195 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 45, category: 'repair', tags: ['breaker', 'panel', 'repair'] },
            { id: 'elec_fan', type: 'service', name: 'Ceiling Fan Assembly & Balanced Mounting', description: 'Install fan-rated support box if accessible, assemble, balance, and wire wall switch/remote.', unit_price: Math.round(240 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 90, category: 'installation', tags: ['ceiling fan', 'lighting', 'install'] },
            { id: 'elec_ev', type: 'service', name: 'Level 2 EV Charger Hardwired Installation (Adjacent to Panel)', description: 'Run 60A circuit/conduit up to 10ft from panel and commission EV wall connector.', unit_price: Math.round(595 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 150, category: 'installation', tags: ['ev charger', '60a', 'install'] },
            { id: 'elec_hourly', type: 'service', name: 'Licensed Electrician Labor (Per Hour)', description: 'Standard hourly rate for custom wiring, troubleshooting, and circuit upgrades.', unit_price: baseRate, unit: 'per_hour', estimated_duration_minutes: 60, category: 'repair', tags: ['labor', 'hourly'] },
            { id: 'elec_mat_gfci', type: 'material', name: '20A Commercial Grade GFCI Outlet & Wall Plate', description: 'Self-testing tamper-resistant GFCI outlet with matching plate.', unit_price: 36, unit: 'per_unit', estimated_duration_minutes: 0, category: 'repair', tags: ['gfci', 'outlet', 'material'] },
        ];
    } else if (/camera|low voltage|network|cat6|cat5|ethernet|cabling|security/.test(combined)) {
        baseRate = Math.round(125 * regionMultiplier);
        markup = 30;
        tripCharge = Math.round(49 * regionMultiplier);
        allItems = [
            { id: 'lv_survey', type: 'service', name: 'Site Survey & Cable Path Assessment', description: 'Evaluate wall/attic routing, PoE switch capacity, mounting angles, and drop counts.', unit_price: Math.round(85 * regionMultiplier), unit: 'diagnostic_fee', estimated_duration_minutes: 45, category: 'diagnostic', tags: ['survey', 'cabling', 'assessment'] },
            { id: 'lv_drop', type: 'service', name: 'Per Cat6 Ethernet Drop Installation (Single Run)', description: 'Pull plenum/riser Cat6 cable up to 100ft, terminate RJ45/keystone jack, label & certify.', unit_price: Math.round(185 * regionMultiplier), unit: 'per_unit', estimated_duration_minutes: 75, category: 'installation', tags: ['cat6', 'ethernet', 'drop'] },
            { id: 'lv_cam', type: 'service', name: 'IP PoE Security Camera Mount & NVR Adoption', description: 'Weatherproof mount outdoor/indoor PoE camera, terminate Cat6, aim, and configure NVR recording.', unit_price: Math.round(215 * regionMultiplier), unit: 'per_unit', estimated_duration_minutes: 60, category: 'installation', tags: ['camera', 'poe', 'nvr'] },
            { id: 'lv_patch', type: 'service', name: 'Small Network Patch Panel & Rack Termination', description: 'Mount compact 12/24-port patch panel, dress cables cleanly, punch down, and test.', unit_price: Math.round(265 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 90, category: 'installation', tags: ['patch panel', 'rack', 'termination'] },
            { id: 'lv_hourly', type: 'service', name: 'Low-Voltage Technician Labor (Per Hour)', description: 'Hourly rate for cable tracing, tone/probe diagnostics, and equipment troubleshooting.', unit_price: baseRate, unit: 'per_hour', estimated_duration_minutes: 60, category: 'repair', tags: ['labor', 'hourly'] },
            { id: 'lv_mat_keystone', type: 'material', name: 'Cat6 RJ45 Keystone Jack & Single-Gang Wall Plate', description: '568B punch-down Cat6 keystone module with flush wall plate.', unit_price: 16, unit: 'per_unit', estimated_duration_minutes: 0, category: 'installation', tags: ['keystone', 'cat6', 'material'] },
        ];
    } else {
        baseRate = Math.round(115 * regionMultiplier);
        markup = 30;
        tripCharge = Math.round(45 * regionMultiplier);
        allItems = [
            { id: 'gen_diag', type: 'service', name: 'Standard Service Call & Diagnostic Evaluation', description: 'On-site troubleshooting, root-cause inspection, and itemized estimate preparation.', unit_price: Math.round(85 * regionMultiplier), unit: 'diagnostic_fee', estimated_duration_minutes: 45, category: 'diagnostic', tags: ['diagnostic', 'service call'] },
            { id: 'gen_std_repair', type: 'service', name: 'Standard Repair Visit (First Hour Package)', description: 'Includes first hour of technician labor, safety test, and minor hardware fasteners.', unit_price: Math.round(145 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 60, category: 'repair', tags: ['repair', 'standard'] },
            { id: 'gen_maint', type: 'service', name: 'Preventive Maintenance & Safety Inspection', description: 'Routine multi-point operational check, cleaning, calibration, and wear report.', unit_price: Math.round(135 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 60, category: 'maintenance', tags: ['maintenance', 'inspection'] },
            { id: 'gen_install', type: 'service', name: 'Standard Equipment / Fixture Installation', description: 'Professional removal of existing hardware, installation of new unit, and functional test.', unit_price: Math.round(225 * regionMultiplier), unit: 'flat_rate', estimated_duration_minutes: 90, category: 'installation', tags: ['installation', 'fixture'] },
            { id: 'gen_hourly', type: 'service', name: 'Additional Technician Labor (Per Hour)', description: 'Standard hourly labor rate for ongoing repairs or multi-item scopes.', unit_price: baseRate, unit: 'per_hour', estimated_duration_minutes: 60, category: 'repair', tags: ['labor', 'hourly'] },
            { id: 'gen_mat_kit', type: 'material', name: 'Consumables & Mounting Hardware Kit', description: 'Standard anchors, sealants, fasteners, and shop supplies used on repair calls.', unit_price: 22, unit: 'per_unit', estimated_duration_minutes: 0, category: 'repair', tags: ['hardware', 'consumables', 'material'] },
        ];
    }

    const focus = opts.focus || 'all';
    const filtered = focus === 'all' ? allItems : allItems.filter(i => i.type === focus);

    return {
        items: filtered,
        rates: {
            baseHourlyRate: opts.currentRates?.baseHourlyRate && opts.currentRates.baseHourlyRate > 0 ? opts.currentRates.baseHourlyRate : baseRate,
            materialMarkup: opts.currentRates?.materialMarkup != null && opts.currentRates.materialMarkup >= 0 ? opts.currentRates.materialMarkup : markup,
            driveTimeCharge: opts.currentRates?.driveTimeCharge != null && opts.currentRates.driveTimeCharge >= 0 ? opts.currentRates.driveTimeCharge : tripCharge,
            rationale: `Standard ${opts.businessType || opts.trade || 'field service'} benchmark rates${opts.location ? ` calibrated for ${opts.location}` : ''}; edit any line price or rate before saving.`
        }
    };
}

/**
 * Sanitize and normalize AI auto-fill JSON payload.
 */
export function sanitizeAutoFillResponse(
    raw: any,
    opts: {
        focus?: AutoFillFocus;
        currentRates?: Partial<AutoFillRatesSuggestion>;
    }
): { items: AutoFillCatalogItem[]; rates: AutoFillRatesSuggestion } {
    const validCategories = new Set(['repair', 'installation', 'maintenance', 'diagnostic', 'emergency', 'inspection', 'replacement']);
    const validUnits = new Set(['flat_rate', 'per_hour', 'diagnostic_fee', 'per_unit', 'per_foot']);
    const focus = opts.focus || 'all';

    const seenNames = new Set<string>();
    const rawItems: any[] = Array.isArray(raw?.items) ? raw.items : (Array.isArray(raw?.services) ? raw.services : []);
    const items: AutoFillCatalogItem[] = [];

    for (let i = 0; i < rawItems.length; i++) {
        const entry = rawItems[i];
        if (!entry || !entry.name) continue;
        const cleanName = String(entry.name).trim();
        const key = cleanName.toLowerCase();
        if (!cleanName || seenNames.has(key)) continue;

        let type: 'service' | 'material' = entry.type === 'material' ? 'material' : 'service';
        if (focus === 'service') type = 'service';
        if (focus === 'material') type = 'material';

        const category = validCategories.has(entry.category) ? entry.category : (type === 'material' ? 'repair' : 'repair');
        const unit = validUnits.has(entry.unit) ? entry.unit : (type === 'material' ? 'per_unit' : 'flat_rate');
        const durationRaw = typeof entry.estimated_duration_minutes === 'number'
            ? entry.estimated_duration_minutes
            : parseInt(String(entry.estimated_duration_minutes ?? ''), 10);
        const estimated_duration_minutes = type === 'material'
            ? 0
            : (Number.isFinite(durationRaw) && durationRaw > 0 ? Math.min(600, durationRaw) : 60);

        seenNames.add(key);
        items.push({
            id: entry.id ? String(entry.id) : slugifyItem(cleanName, i),
            type,
            name: cleanName,
            description: String(entry.description || '').trim() || `Standard ${type === 'material' ? 'replacement material' : 'service item'}`,
            unit_price: roundCurrency(entry.unit_price, type === 'material' ? 25 : 125),
            unit,
            estimated_duration_minutes,
            category,
            tags: Array.isArray(entry.tags) ? entry.tags.map((t: any) => String(t).trim()).filter(Boolean).slice(0, 6) : [],
        });
    }

    const r = raw?.rates || {};
    const rates: AutoFillRatesSuggestion = {
        baseHourlyRate: roundCurrency(r.baseHourlyRate, opts.currentRates?.baseHourlyRate || 125),
        materialMarkup: Math.min(300, Math.round(roundCurrency(r.materialMarkup, opts.currentRates?.materialMarkup ?? 30))),
        driveTimeCharge: roundCurrency(r.driveTimeCharge, opts.currentRates?.driveTimeCharge ?? 49),
        rationale: String(r.rationale || 'Suggested based on your trade, location, and typical service mix. Edit any value freely.').trim(),
    };

    return { items, rates };
}

/**
 * Cloud Function: AI Quick Auto-Fill Services & Default Rates
 * Generates a starter or prompt-guided list of typical billable catalog services/materials
 * plus suggested company hourly/markup/trip rates so customers can review, edit, and save
 * them in one pass — powering faster manual quoting and better AI quoting in the future.
 */
export const autoFillServicesAndRatesWithAI = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }

    const orgId = typeof data?.orgId === 'string' && data.orgId.trim() ? data.orgId.trim() : '';
    const promptText = typeof data?.promptText === 'string' ? data.promptText.trim() : '';
    const serviceTypeFocus: AutoFillFocus =
        data?.serviceTypeFocus === 'service' || data?.serviceTypeFocus === 'material'
            ? data.serviceTypeFocus
            : 'all';

    let companyName = typeof data?.businessName === 'string' ? data.businessName.trim() : '';
    let industry = typeof data?.industry === 'string' ? data.industry.trim() : '';
    let businessType = typeof data?.businessType === 'string' ? data.businessType.trim() : '';
    let locationStr = typeof data?.location === 'string' ? data.location.trim() : '';
    let currentRates: Partial<AutoFillRatesSuggestion> = {
        baseHourlyRate: typeof data?.currentRates?.baseHourlyRate === 'number' ? data.currentRates.baseHourlyRate : undefined,
        materialMarkup: typeof data?.currentRates?.materialMarkup === 'number' ? data.currentRates.materialMarkup : undefined,
        driveTimeCharge: typeof data?.currentRates?.driveTimeCharge === 'number' ? data.currentRates.driveTimeCharge : undefined,
    };
    const existingNames = new Set<string>(
        Array.isArray(data?.existingItems)
            ? data.existingItems.map((i: any) => String(i?.name || '').toLowerCase().trim()).filter(Boolean)
            : []
    );

    if (orgId) {
        try {
            const db = getDb();
            const [orgSnap, catSnap] = await Promise.all([
                db.collection('organizations').doc(orgId).get(),
                db.collection('products_services').where('org_id', '==', orgId).limit(40).get().catch(() => null),
            ]);

            if (orgSnap.exists) {
                const d = orgSnap.data() || {};
                companyName = companyName || d.dbaName || d.businessName || d.name || '';
                industry = industry || d.settings?.industry || d.industry || '';
                businessType = businessType || d.settings?.businessType || d.businessType || '';
                const loc = d.settings?.primaryServiceLocation || d.primaryServiceLocation;
                if (!locationStr && loc) {
                    locationStr = [loc.city, loc.state].filter(Boolean).join(', ');
                }
                if (currentRates.baseHourlyRate == null) {
                    currentRates.baseHourlyRate = d.rateCard?.baseHourlyRate ?? d.settings?.defaultHourlyRate;
                }
                if (currentRates.materialMarkup == null) {
                    currentRates.materialMarkup = d.rateCard?.materialMarkup ?? d.settings?.materialMarkup;
                }
                if (currentRates.driveTimeCharge == null) {
                    currentRates.driveTimeCharge = d.rateCard?.driveTimeCharge ?? d.settings?.driveTimeCharge;
                }
            }
            if (catSnap && !catSnap.empty) {
                catSnap.docs.forEach(docSnap => {
                    const n = String(docSnap.data()?.name || '').toLowerCase().trim();
                    if (n) existingNames.add(n);
                });
            }
        } catch (err) {
            console.warn('[autoFillServicesAndRatesWithAI] Failed to load org context (continuing with client args):', err);
        }
    }

    const focusInstruction = serviceTypeFocus === 'service'
        ? 'Generate ONLY type="service" billable items (diagnostic fees, flat-rate repairs, installations, hourly labor).'
        : serviceTypeFocus === 'material'
            ? 'Generate ONLY type="material" common replacement parts and consumable kits used on typical jobs.'
            : 'Include a practical mix of type="service" (6 to 9 common billable jobs, diagnostic fees, flat rates, hourly rate) AND type="material" (2 to 4 frequently used parts/kits).';

    const existingListText = existingNames.size > 0
        ? `\nEXISTING CATALOG ITEMS (avoid repeating exact duplicates unless updating):\n${Array.from(existingNames).slice(0, 25).map(n => `- ${n}`).join('\n')}`
        : '';

    const prompt = `You are a field service estimating & pricing expert helping a service company quickly populate their Services & Rates Catalog.

COMPANY CONTEXT:
- Company Name: "${companyName || 'Field Service Company'}"
- Trade / Industry: "${industry || 'Field Services'}"
- Service Specialty / Type: "${businessType || industry || 'General Repair & Maintenance'}"
- Location / Market: "${locationStr || 'United States'}"
- Current Default Rates (if any): Hourly $${currentRates.baseHourlyRate || 'unset'}, Markup ${currentRates.materialMarkup ?? 'unset'}%, Trip Fee $${currentRates.driveTimeCharge ?? 'unset'}
- User's Custom Request / Typical Job Prompt: "${promptText || 'Typical jobs, diagnostics, common repairs, and standard installations for this company and service type.'}"
${existingListText}

INSTRUCTIONS:
1. Recommend realistic regional default pricing benchmarks in "rates":
   - "baseHourlyRate": standard hourly labor rate (USD)
   - "materialMarkup": standard % markup over wholesale parts cost (typically 25 to 45)
   - "driveTimeCharge": standard service call / trip fee (USD, typically 35 to 89)
   - "rationale": 1 concise sentence explaining the pricing baseline
2. Generate 8 to 12 practical, ready-to-quote catalog line items in "items".
   ${focusInstruction}
3. Make titles crystal clear for both customer quotes and future AI quote matching. Use realistic USD unit prices calibrated to the company's specialty and location.

RETURN ONLY A SINGLE VALID JSON OBJECT:
\`\`\`json
{
  "rates": {
    "baseHourlyRate": 135,
    "materialMarkup": 35,
    "driveTimeCharge": 55,
    "rationale": "Standard residential plumbing rates calibrated for typical home repair visits."
  },
  "items": [
    {
      "id": "std_diagnostic",
      "type": "service",
      "name": "Standard Diagnostic & Leak Inspection",
      "description": "On-site evaluation, shutoff check, pressure test, and upfront estimate.",
      "unit_price": 89,
      "unit": "diagnostic_fee",
      "estimated_duration_minutes": 45,
      "category": "diagnostic",
      "tags": ["diagnostic", "inspection"]
    }
  ]
}
\`\`\``;

    try {
        const model = await getFlashModel();
        const result = await model.generateContent(prompt);
        const response = await result.response;

        if (response.usageMetadata?.totalTokenCount) {
            await logGeminiUsage(
                response.usageMetadata.totalTokenCount,
                await getLatestFlashModelName(),
                'autoFillServicesAndRatesWithAI'
            );
        }

        const rawText = (response.text() || '').trim()
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/i, '')
            .replace(/\s*```$/i, '');

        const parsed = JSON.parse(rawText);
        const sanitized = sanitizeAutoFillResponse(parsed, {
            focus: serviceTypeFocus,
            currentRates,
        });

        if (sanitized.items.length === 0) {
            const fb = buildAutoFillFallback({
                trade: industry,
                businessType,
                location: locationStr,
                promptText,
                focus: serviceTypeFocus,
                currentRates,
            });
            return {
                success: true,
                ...fb,
                source: 'fallback' as const,
                contextUsed: { companyName, industry, businessType, location: locationStr },
            };
        }

        return {
            success: true,
            items: sanitized.items,
            rates: sanitized.rates,
            source: 'ai' as const,
            contextUsed: { companyName, industry, businessType, location: locationStr },
        };
    } catch (error: any) {
        console.warn('[autoFillServicesAndRatesWithAI] Falling back to deterministic trade template:', error?.message || error);
        const fb = buildAutoFillFallback({
            trade: industry,
            businessType,
            location: locationStr,
            promptText,
            focus: serviceTypeFocus,
            currentRates,
        });
        return {
            success: true,
            ...fb,
            source: 'fallback' as const,
            contextUsed: { companyName, industry, businessType, location: locationStr },
        };
    }
});

/**
 * Deterministic fallback for Trade Capabilities & Services Hierarchy when Gemini
 * is unavailable (e.g. quota/billing limit or network error).
 */
export function buildHierarchyServicesFallback(opts: {
    businessType?: string;
    industry?: string;
    refinementPrompt?: string;
    currentServices?: any[];
}): {
    services: ServiceItemOutput[];
    recommendedIndustry: string;
    recommendedSpecialty: string;
} {
    const bt = (opts.businessType || '').trim();
    const ind = (opts.industry || '').trim();
    const ref = (opts.refinementPrompt || '').trim();

    const toHierarchyItems = (fallbackItems: AutoFillCatalogItem[], groupDefault: string): ServiceItemOutput[] =>
        fallbackItems
            .filter(i => i.type === 'service')
            .map((i, idx) => ({
                id: i.id || slugifyItem(i.name, idx),
                name: i.name,
                description: i.description,
                category: i.category,
                group: groupDefault,
                unit_price: i.unit_price,
                unit: i.unit,
                estimated_duration_minutes: i.estimated_duration_minutes || 60,
                tags: i.tags || [],
                isFlatFee: i.unit === 'diagnostic_fee' || i.unit === 'flat_rate',
            }));

    // Prioritize businessType/refinement over stale sector name (e.g. "cabling" under "Plumbing")
    const primaryTradeSignal = `${bt} ${ref}`.toLowerCase().trim() || ind.toLowerCase();

    let recommendedIndustry = ind || 'General Field Services';
    let recommendedSpecialty = bt || ind || 'General Service';
    let groupDefault = 'Core Trade Scopes';

    if (/cabling|cat6|cat5|ethernet|network|low[ -]?voltage|camera|security|av|audio/.test(primaryTradeSignal)) {
        recommendedIndustry = 'Low Voltage, Security & Audio/Visual';
        recommendedSpecialty = bt || 'Low Voltage Cabling & Network Infrastructure';
        groupDefault = 'Structured Cabling & Networks';
    } else if (/plumb|drain|sewer|pipe|water heater|faucet|toilet/.test(primaryTradeSignal)) {
        recommendedIndustry = 'Plumbing & Pipe Fitting';
        recommendedSpecialty = bt || 'Residential Plumbing & Drain Service';
        groupDefault = 'Drain, Fixtures & Piping';
    } else if (/hvac|air condition|cooling|heating|furnace|heat pump/.test(primaryTradeSignal)) {
        recommendedIndustry = 'HVAC & Climate Control';
        recommendedSpecialty = bt || 'Residential & Light Commercial HVAC';
        groupDefault = 'Heating, Cooling & Air';
    } else if (/electric|wiring|breaker|panel|outlet|lighting/.test(primaryTradeSignal)) {
        recommendedIndustry = 'Electrical Contracting';
        recommendedSpecialty = bt || 'Residential & Commercial Electrical';
        groupDefault = 'Panels, Circuits & Lighting';
    }

    const existingList: ServiceItemOutput[] = Array.isArray(opts.currentServices)
        ? opts.currentServices
            .filter((s: any) => s && s.name)
            .map((s: any, idx: number) => ({
                id: String(s.id || slugifyItem(s.name, idx)),
                name: String(s.name),
                description: String(s.description || ''),
                category: (s.category || 'repair') as ServiceItemOutput['category'],
                group: s.group || groupDefault,
                unit_price: Number(s.unit_price) || 0,
                unit: (s.unit || 'flat_rate') as ServiceItemOutput['unit'],
                estimated_duration_minutes: Number(s.estimated_duration_minutes) || 60,
                tags: Array.isArray(s.tags) ? s.tags : [],
                isFlatFee: Boolean(s.isFlatFee),
            }))
        : [];

    // Refinement mode: apply add/remove prompt to existing services instead of replacing everything
    if (ref && existingList.length > 0) {
        let updated = [...existingList];
        const refLower = ref.toLowerCase();

        if (/exclude commercial|no commercial|residential only|remove commercial/.test(refLower)) {
            updated = updated.filter(s => !/commercial|grease|industrial/i.test(`${s.name} ${s.description}`));
        }
        if (/tankless/.test(refLower) && !updated.some(s => /tankless/i.test(s.name))) {
            updated.unshift({
                id: 'srv_tankless_flush',
                name: 'Tankless Water Heater Annual Descaling & Flush',
                description: 'Isolate service valves, circulate descaling solution, clean inlet filter screen, and test flow sensors.',
                category: 'maintenance',
                group: 'Water Heaters',
                unit_price: 215,
                unit: 'flat_rate',
                estimated_duration_minutes: 90,
                tags: ['tankless', 'descaling', 'flush'],
                isFlatFee: true,
            });
        }
        if (/camera|sewer.*scope|video.*inspect/.test(refLower) && !updated.some(s => /camera/i.test(s.name))) {
            updated.unshift({
                id: 'srv_camera_sewer_inspect',
                name: 'Color Video Sewer Camera Inspection & Locator',
                description: 'Feed fiber-optic sewer camera through main cleanout to locate blockages, roots, and pipe bellies.',
                category: 'inspection',
                group: 'Drain & Sewer',
                unit_price: 245,
                unit: 'flat_rate',
                estimated_duration_minutes: 60,
                tags: ['camera', 'sewer', 'inspection'],
                isFlatFee: true,
            });
        }
        if (/emergency|after[- ]?hours|24\/7/.test(refLower) && !updated.some(s => /emergency/i.test(s.name))) {
            updated.unshift({
                id: 'srv_emergency_dispatch',
                name: '24/7 Emergency After-Hours Dispatch & Containment',
                description: 'Priority emergency response for urgent shutdown, leak containment, or critical service restoration.',
                category: 'emergency',
                group: 'Emergency Dispatch',
                unit_price: 195,
                unit: 'diagnostic_fee',
                estimated_duration_minutes: 60,
                tags: ['emergency', '24/7', 'after hours'],
                isFlatFee: true,
            });
        }

        // If prompt asks to add/restrict something novel, also synthesize a clean entry from prompt if nothing else changed
        if (updated.length === existingList.length && /\b(add|include|support|specialize)\b/i.test(ref)) {
            const cleanTitle = ref.replace(/^(add|include|we also do|please add)\s+/i, '').trim().slice(0, 64);
            if (cleanTitle) {
                updated.unshift({
                    id: slugifyItem(cleanTitle, updated.length),
                    name: cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1),
                    description: `Custom trade capability added for ${recommendedSpecialty}: ${ref}`,
                    category: 'repair',
                    group: groupDefault,
                    unit_price: 150,
                    unit: 'flat_rate',
                    estimated_duration_minutes: 60,
                    tags: cleanTitle.toLowerCase().split(/\s+/).slice(0, 5),
                    isFlatFee: false,
                });
            }
        }

        return {
            services: updated,
            recommendedIndustry,
            recommendedSpecialty,
        };
    }

    const fb = buildAutoFillFallback({
        trade: `${bt} ${ref}`.trim() || recommendedIndustry,
        businessType: bt || recommendedSpecialty,
        promptText: ref || bt,
        focus: 'service',
    });

    const generated = toHierarchyItems(fb.items, groupDefault);
    // If custom niche was entered that didn't hit a specific built-in vertical, include bespoke starter scopes
    if (bt && groupDefault === 'Core Trade Scopes') {
        generated.unshift(
            {
                id: slugifyItem(`${bt}_diagnostic`, 1),
                name: `${bt} Assessment & Diagnostic Visit`,
                description: `On-site evaluation, inspection, and upfront scope estimation for ${bt}.`,
                category: 'diagnostic',
                group: bt,
                unit_price: 95,
                unit: 'diagnostic_fee',
                estimated_duration_minutes: 45,
                tags: [bt.toLowerCase(), 'diagnostic', 'assessment'],
                isFlatFee: true,
            },
            {
                id: slugifyItem(`${bt}_install_service`, 2),
                name: `${bt} Standard Service & Installation`,
                description: `Full technical service, installation, testing, and verification for ${bt} projects.`,
                category: 'installation',
                group: bt,
                unit_price: 225,
                unit: 'flat_rate',
                estimated_duration_minutes: 90,
                tags: [bt.toLowerCase(), 'service', 'installation'],
                isFlatFee: true,
            }
        );
    }

    return {
        services: generated,
        recommendedIndustry,
        recommendedSpecialty,
    };
}

/**
 * Cloud Function to generate or refine service catalog items using Gemini AI
 * based on the company's business type, trade sector, and conversational refinement instructions.
 */
export const generateCompanyServicesWithAI = functions.https.onCall(async (data, context) => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'User must be authenticated.');
    }

    const { businessType, industry, refinementPrompt, currentServices } = data;
    if (!businessType && !industry && !refinementPrompt) {
        throw new functions.https.HttpsError('invalid-argument', 'Either businessType, industry, or refinementPrompt must be provided.');
    }

    try {
        const model = await getFlashModel();

        const currentServicesSummary = Array.isArray(currentServices) && currentServices.length > 0
            ? `\nCURRENT SERVICES LISTED:\n${currentServices.map((s: any, idx: number) => `${idx + 1}. [${(s.category || 'General').toUpperCase()}${s.group ? ` / ${s.group}` : ''}] ${s.name} - ${s.description}`).join('\n')}`
            : '';

        const refinementInstruction = refinementPrompt
            ? `\n\nUSER REFINEMENT INSTRUCTIONS (Apply these adjustments precisely):\n"${refinementPrompt}"\nIf the user asks to remove, add, or alter categories/durations/scope/disciplines, follow their instructions faithfully.`
            : '';

        const prompt = `You are a master field service operations consultant and trade estimator.
Your task is to generate or refine a comprehensive, professional **Trade Capabilities & Services Hierarchy** for a licensed field service contractor.
This hierarchy is CRITICAL for positive AI grounding: it teaches the AI exactly what scope of work this company is authorized to perform for job analysis, estimates, quotes, and dispatching—strictly preventing the AI from assuming work outside this trade (e.g. guaranteeing a plumbing company is never assumed to do HVAC or roofing).

BUSINESS PROFILE:
- Trade Sector / Industry: "${industry || 'Field Services'}"
- Specific Business Type / Specialty: "${businessType || industry || 'General Contractor'}"
${currentServicesSummary}
${refinementInstruction}

REQUIREMENTS:
1. Provide between 16 and 24 comprehensive service offerings organized into a clear hierarchy across the core trade disciplines:
   - "diagnostic": Initial evaluations, leak tests, camera scoping, diagnostic dispatch fees
   - "repair": Component repairs, troubleshooting, part rebuilds (organized by sub-system)
   - "installation": New equipment supply, fresh line additions, and system upgrades
   - "replacement": Removal of failed units and retrofitting updated models
   - "maintenance": Preventive, routine, seasonal flushes, tune-ups, and cleanouts
   - "inspection": Code compliance, safety certifications, and real-estate audits
   - "emergency": Rapid after-hours response for catastrophic leaks, power outages, or hazardous failures
2. For each service, provide:
   - "id": A clean snake_case slug identifier
   - "name": Concise, professional trade service title (e.g. "Main Sewer Line Hydro-Jetting Scour", "Dual-Run AC Capacitor Replacement")
   - "description": 1-2 sentence detailed technical scope explaining diagnostic tasks, component disassembly, safety checks, or materials handled.
   - "category": One of "diagnostic", "repair", "installation", "replacement", "maintenance", "inspection", "emergency"
   - "group": The specific equipment area or subsystem within this trade (e.g. for Plumbing: "Drain & Sewer", "Fixtures & Valves", "Water Heaters", "Piping & Water Lines", "Water Treatment"; for HVAC: "Air Conditioning & Cooling", "Heating & Furnaces", "Thermostats & Controls", "Indoor Air Quality"; for Electrical: "Service Panels & Breakers", "Outlets & Switches", "Lighting & Fans", "EV & High Power"; for Landscaping: "Turf & Lawn Care", "Irrigation & Sprinklers", "Beds & Plantings").
   - "unit_price": Realistic standard market flat-rate / menu price in USD (integer)
   - "unit": One of "flat_rate", "diagnostic_fee", "per_hour", "per_unit", "per_foot"
   - "estimated_duration_minutes": Realistic time in minutes (30, 45, 60, 90, 120, 180, etc.)
   - "tags": Array of 3-5 technical search keywords and equipment terms
   - "isFlatFee": Boolean. Mark true ONLY for 2 to 4 standard common menu packages (e.g. diagnostic fee, seasonal tune-up, primary drain snaking); mark false for all other capability scopes so they remain in the unpriced scope hierarchy until promoted.
3. If refining existing services, preserve unchanged services, remove items the user asked to drop, and add or adjust items as requested.

RETURN FORMAT:
You MUST return ONLY a single valid JSON object formatted as follows:
\`\`\`json
{
  "services": [
    {
      "id": "main_sewer_snaking",
      "name": "Main Sewer Line Mechanical Auger Rooter Clearing",
      "description": "Heavy-duty power cable clearing through cleanout up to 75ft to clear roots and organic obstructions.",
      "category": "repair",
      "group": "Drain & Sewer",
      "unit_price": 189,
      "unit": "flat_rate",
      "estimated_duration_minutes": 60,
      "tags": ["drain", "snake", "rooter", "cleanout"],
      "isFlatFee": true
    }
  ],
  "recommendedIndustry": "Plumbing & Pipe Fitting",
  "recommendedSpecialty": "Residential Plumbing & Drain Service"
}
\`\`\``;

        const result = await model.generateContent(prompt);
        const response = await result.response;

        if (response.usageMetadata?.totalTokenCount) {
            await logGeminiUsage(
                response.usageMetadata.totalTokenCount,
                await getLatestFlashModelName(),
                'generateCompanyServicesWithAI'
            );
        }

        const text = response.text();
        let jsonText = text.trim();
        if (jsonText.startsWith('```json')) {
            jsonText = jsonText.replace(/^```json\n?/, '').replace(/\n?```$/, '');
        } else if (jsonText.startsWith('```')) {
            jsonText = jsonText.replace(/^```\n?/, '').replace(/\n?```$/, '');
        }

        const parsed = JSON.parse(jsonText);
        const services = Array.isArray(parsed?.services) ? parsed.services : [];

        if (services.length === 0) {
            const fb = buildHierarchyServicesFallback({
                businessType,
                industry,
                refinementPrompt,
                currentServices,
            });
            return {
                success: true,
                ...fb,
                source: 'fallback' as const,
            };
        }

        // Normalize ids and types
        const sanitizedServices = services.map((s: any, idx: number) => ({
            id: s.id || `srv_${Date.now()}_${idx}`,
            name: s.name || `Service ${idx + 1}`,
            description: s.description || '',
            category: s.category || 'repair',
            group: s.group || 'Core Trade Scopes',
            unit_price: typeof s.unit_price === 'number' ? s.unit_price : (parseInt(s.unit_price) || 120),
            unit: s.unit || 'flat_rate',
            estimated_duration_minutes: typeof s.estimated_duration_minutes === 'number' ? s.estimated_duration_minutes : (parseInt(s.estimated_duration_minutes) || 60),
            tags: Array.isArray(s.tags) ? s.tags : [],
            isFlatFee: typeof s.isFlatFee === 'boolean' ? s.isFlatFee : (s.category === 'diagnostic')
        }));

        return {
            success: true,
            services: sanitizedServices,
            recommendedIndustry: parsed?.recommendedIndustry || industry,
            recommendedSpecialty: parsed?.recommendedSpecialty || businessType,
            source: 'ai' as const,
        };
    } catch (error: any) {
        console.warn('[generateCompanyServicesWithAI] Using deterministic hierarchy fallback:', error?.message || error);
        const fb = buildHierarchyServicesFallback({
            businessType,
            industry,
            refinementPrompt,
            currentServices,
        });
        return {
            success: true,
            ...fb,
            source: 'fallback' as const,
        };
    }
});
