import { resolveQuoteAutomation } from '../workflow/automationModes';

export interface VoiceServiceItem {
    name: string;
    description: string;
    priceRange?: string;
}

export interface VoiceFaqItem {
    question: string;
    answer: string;
}

export interface CallWorkflow {
    id: string;
    intent: string;
    instructions: string;
}

export interface OrgVoiceConfig {
    businessName?: string;
    businessDescription?: string;
    greeting?: string;
    services?: VoiceServiceItem[];
    faqs?: VoiceFaqItem[];
    businessHours?: string;
    serviceArea?: string;
    specialInstructions?: string;
    voiceId?: string;
    workflows?: CallWorkflow[];
    forwardingPhoneNumber?: string;
    autoFollowUp?: 'none' | 'preferred' | 'sms' | 'email';
    callbackMode?: string;
    status?: string;
    vapiAssistantId?: string;
    [key: string]: any;
}

export interface ResolvedCollectionStep {
    id: string;
    label: string;
    prompt: string;
    required: boolean;
}

export interface ResolvedVoiceSettings {
    orgId: string;
    companyName: string;
    aiVoiceProfileId: string;
    greeting: string;
    voice: string;
    gatherTimeout: number;
    maxTurns: number;
    callForwardNumber?: string;
    callbackMode: string;
    fullQuoteAutomation: boolean;
    enableFallbackCommunication: boolean;
    requireConfirmation: boolean;
    confirmationTemplate?: string;
    nextStepsQuote?: string;
    nextStepsService?: string;
    collectionSteps: ResolvedCollectionStep[];
    requiredFields: string[];
    businessDescription: string;
    businessHours: string;
    serviceArea: string;
    industry: string;
    businessType: string;
    dynamicHints: string;
    services: VoiceServiceItem[];
    faqs: VoiceFaqItem[];
    specialInstructions: string;
    workflows: CallWorkflow[];
    hasCustomTraining: boolean;
}

export const DEFAULT_TWILIO_VOICE = 'Google.en-US-Neural2-F';

export const STARTER_VOICE_WORKFLOWS: CallWorkflow[] = [
    {
        id: 'default-request-quote',
        intent: 'Requesting quote',
        instructions: 'Ask for caller name (if unknown), specific work or service issue needed, full service address, and preferred contact method (call, text, or email). Do NOT ask for appointment availability dates on quote calls. Recap the request clearly and let them know someone will follow up with the quote shortly.'
    },
    {
        id: 'default-schedule-service',
        intent: 'Schedule a service',
        instructions: 'Ask for caller name, specific problem or service needed, full service address, preferred contact method (call, text, or email), and best days/times for service. Recap all details and let them know the team will reach out shortly to confirm scheduling.'
    },
    {
        id: 'default-ask-question',
        intent: 'Asking a question',
        instructions: 'Answer directly using the business FAQs, hours, service area, and service catalog. If the question cannot be answered from business info, take their name and contact info, promise a callback, and ask if there is anything else.'
    },
    {
        id: 'default-reschedule',
        intent: 'Rescheduling an appointment',
        instructions: 'Ask for the caller name to check their existing appointment, ask for alternative days/times that work for them, note those preferences for the dispatcher to confirm, and recap before closing.'
    }
];

const VOICE_MAP: Record<string, string> = {
    shimmer: 'Google.en-US-Neural2-F',
    nova: 'Google.en-US-Neural2-H',
    alloy: 'Google.en-US-Neural2-C',
    echo: 'Google.en-US-Neural2-D',
    onyx: 'Google.en-US-Neural2-J',
    fable: 'Google.en-GB-Neural2-B',
    elliot: 'Google.en-US-Neural2-D',
};

/**
 * Resolve the Twilio <Say> voice name from org config and/or voice profile.
 */
export function resolveTwilioVoice(voiceId?: string, profileVoice?: string): string {
    const normalizedId = (voiceId || '').trim().toLowerCase();
    if (normalizedId && VOICE_MAP[normalizedId]) {
        return VOICE_MAP[normalizedId];
    }
    if (voiceId && (voiceId.startsWith('Google.') || voiceId.startsWith('Polly.'))) {
        return voiceId;
    }
    if (profileVoice && (profileVoice.startsWith('Google.') || profileVoice.startsWith('Polly.'))) {
        return profileVoice;
    }
    return DEFAULT_TWILIO_VOICE;
}

/**
 * Format operating hours from organization settings when explicit AI text hours are absent.
 */
export function formatOrgOperatingHours(settings?: Record<string, any> | null): string {
    if (!settings) return '';
    if (typeof settings.businessHours === 'string' && settings.businessHours.trim()) {
        return settings.businessHours.trim();
    }
    const start = settings.operatingHoursStart;
    const end = settings.operatingHoursEnd;
    if (typeof start === 'number' && typeof end === 'number') {
        const fmt = (h: number) => {
            const hour12 = h % 12 === 0 ? 12 : h % 12;
            const suffix = h >= 12 ? 'p.m.' : 'a.m.';
            return `${hour12}:00 ${suffix}`;
        };
        return `Mon-Fri ${fmt(start)} to ${fmt(end)}`;
    }
    return '';
}

/**
 * Normalize catalog services from either org_vapi_config.services or organizations.settings.servicesOffered.
 */
export function normalizeServicesList(
    vapiServices?: any[],
    orgCatalogServices?: any[]
): VoiceServiceItem[] {
    const cleanVapi = (Array.isArray(vapiServices) ? vapiServices : [])
        .filter((s) => s && typeof s.name === 'string' && s.name.trim().length > 0)
        .map((s) => ({
            name: String(s.name).trim(),
            description: String(s.description || s.name).trim(),
            priceRange: s.priceRange ? String(s.priceRange).trim() : '',
        }));

    const cleanOrg = (Array.isArray(orgCatalogServices) ? orgCatalogServices : [])
        .filter((s) => s && s.active !== false && typeof s.name === 'string' && s.name.trim().length > 0)
        .map((s) => ({
            name: String(s.name).trim(),
            description: String(s.description || s.name).trim(),
            priceRange: s.unit_price ? `$${s.unit_price}` : '',
        }));

    if (cleanOrg.length === 0) return cleanVapi;
    if (cleanVapi.length === 0) return cleanOrg;

    // Merge org catalog services alongside custom voice services (deduplicated by lowercase name)
    const seen = new Set(cleanVapi.map((s) => s.name.toLowerCase()));
    const merged = [...cleanVapi];
    for (const svc of cleanOrg) {
        if (!seen.has(svc.name.toLowerCase())) {
            seen.add(svc.name.toLowerCase());
            merged.push(svc);
        }
    }
    return merged.slice(0, 20);
}

const BASE_STT_HINTS = [
    'quote', 'estimate', 'service', 'repair', 'fix', 'install', 'installation',
    'schedule', 'appointment', 'reschedule', 'cancel', 'talk to someone', 'voicemail'
];

const TRADE_HINT_MAP: [RegExp, string[]][] = [
    [/low.?voltage|cabl|network|security|audio|visual|camera|cctv|access/i, ['cabling', 'ethernet', 'Cat6', 'Cat5e', 'fiber', 'network', 'cable drop', 'camera', 'security', 'access control', 'audio visual', 'speaker', 'patch panel', 'intercom']],
    [/plumb|drain|pipe|water/i, ['plumbing', 'water heater', 'toilet', 'faucet', 'drain', 'leak', 'shower', 'pipe', 'sewer', 'unclog']],
    [/hvac|cool|heat|air/i, ['HVAC', 'air conditioning', 'AC', 'furnace', 'heat pump', 'thermostat', 'duct', 'mini split', 'refrigerant']],
    [/electr/i, ['electrical', 'panel', 'breaker', 'outlet', 'lighting', 'wiring', 'EV charger', 'generator']],
];

/**
 * Build dynamic Twilio <Gather hints="..."> tailored to the org's industry and active services.
 */
export function buildDynamicSttHints(params: {
    industry?: string;
    businessType?: string;
    services?: VoiceServiceItem[];
}): string {
    const terms = new Set<string>(BASE_STT_HINTS);
    const tradeContext = `${params.industry || ''} ${params.businessType || ''}`;
    for (const [pattern, tradeWords] of TRADE_HINT_MAP) {
        if (pattern.test(tradeContext)) {
            tradeWords.forEach((w) => terms.add(w));
        }
    }
    for (const svc of params.services || []) {
        if (!svc.name) continue;
        // Split on XML-unsafe / multi-phrase punctuation so Twilio hints stay clean & speakable
        const fragments = svc.name
            .replace(/[&\/|()<>'"]+/g, ', ')
            .split(',')
            .map((part) => part.trim())
            .filter((part) => part.length >= 3 && part.length <= 40);
        for (const fragment of fragments) {
            terms.add(fragment);
            if (terms.size >= 30) break;
        }
        if (terms.size >= 30) break;
    }

    // Build up to 480 chars on whole-term boundaries (never truncating mid-word)
    let out = '';
    for (const term of terms) {
        const next = out ? `${out}, ${term}` : term;
        if (next.length > 480) break;
        out = next;
    }
    return out;
}

/**
 * Substitute template placeholders like {{orgName}}, ((orgName)), {company} in greeting/closing strings.
 */
export function applyGreetingTemplate(template: string, companyName: string): string {
    const trimmed = template
        .trim()
        .replace(/^["']+/, '')
        .replace(/["']+$/, '')
        .trim();

    return trimmed
        .replace(/\{\{\s*orgName\s*\}\}/gi, companyName)
        .replace(/\(\(\s*orgName\s*\)\)/gi, companyName)
        .replace(/\{\{\s*company\s*\}\}/gi, companyName)
        .replace(/\{\s*company\s*\}/gi, companyName)
        .replace(/\{\s*businessName\s*\}/gi, companyName);
}

/**
 * Parse collection.requiredFields cleanly (supports array entries as well as semicolon-separated strings).
 */
export function normalizeRequiredFields(rawFields: any): string[] {
    if (!Array.isArray(rawFields)) return [];
    const out: string[] = [];
    for (const item of rawFields) {
        if (typeof item !== 'string') continue;
        for (const part of item.split(';')) {
            const clean = part.trim();
            if (clean) out.push(clean);
        }
    }
    return out;
}

/**
 * Build a starter org_vapi_config document so newly created organizations work out of the box.
 */
export function buildStarterVoiceConfig(params: {
    businessName: string;
    businessDescription?: string;
    businessHours?: string;
    serviceArea?: string;
    services?: VoiceServiceItem[];
    forwardingPhoneNumber?: string;
    createdBy?: string;
}): OrgVoiceConfig {
    const cleanName = (params.businessName || 'our company').trim();
    const cleanDesc = (params.businessDescription || '').trim();
    const nowIso = new Date().toISOString();
    return {
        businessName: cleanName,
        businessDescription: cleanDesc,
        greeting: `Thank you for calling ${cleanName}. How can I help you today? For example, I can schedule a service, get you a quote, change an appointment, or answer a question.`,
        services: params.services || [],
        faqs: [],
        businessHours: (params.businessHours || 'Mon-Fri 8:00 a.m. to 5:00 p.m.').trim(),
        serviceArea: (params.serviceArea || '').trim(),
        specialInstructions: '',
        voiceId: 'shimmer',
        workflows: STARTER_VOICE_WORKFLOWS.map((wf) => ({ ...wf })),
        forwardingPhoneNumber: (params.forwardingPhoneNumber || '').trim(),
        autoFollowUp: 'none',
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
        ...(params.createdBy ? { createdBy: params.createdBy } : {}),
    };
}

/**
 * Merge organizations/{orgId}, org_vapi_config/{orgId}, legacy ai_agent_config/{orgId}, and ai_voice_profiles/{id}
 * into one deterministic settings object used by both handleInboundCall and handleVoiceGather.
 */
export function resolveVoiceAgentSettings(params: {
    orgId: string;
    orgData?: Record<string, any> | null;
    voiceConfigData?: OrgVoiceConfig | null;
    legacyAgentData?: Record<string, any> | null;
    profileData?: Record<string, any> | null;
}): ResolvedVoiceSettings {
    const orgData = params.orgData || {};
    const voiceConfig = params.voiceConfigData || {};
    const legacy = params.legacyAgentData || {};
    const profile = params.profileData || {};

    const companyName = String(
        voiceConfig.businessName ||
        orgData.settings?.businessName ||
        orgData.businessName ||
        orgData.branding?.companyName ||
        orgData.name ||
        'DispatchBox'
    ).trim();

    const aiVoiceProfileId = String(orgData.aiVoiceProfileId || 'standard-intake').trim();

    const rawGreeting =
        (typeof voiceConfig.greeting === 'string' && voiceConfig.greeting.trim()) ||
        (typeof profile.greeting?.template === 'string' && profile.greeting.template.trim()) ||
        (typeof profile.greeting?.text === 'string' && profile.greeting.text.trim()) ||
        `Hi, this is Amy with ${companyName}, how can I help you? For example, I can schedule a service, get you a quote, change an appointment, or answer a question.`;

    const greeting = applyGreetingTemplate(rawGreeting, companyName);

    const rawTimeout = Number(profile.behavior?.gatherTimeout);
    const gatherTimeout = Number.isFinite(rawTimeout) && rawTimeout > 0
        ? Math.min(Math.max(Math.round(rawTimeout), 6), 15)
        : 10;

    const rawMaxTurns = Number(profile.behavior?.maxTurns);
    const maxTurns = Number.isFinite(rawMaxTurns) && rawMaxTurns > 0
        ? Math.min(Math.max(Math.round(rawMaxTurns), 6), 20)
        : 12;

    const voice = resolveTwilioVoice(voiceConfig.voiceId, profile.behavior?.voice);

    const services = normalizeServicesList(
        voiceConfig.services || legacy.services,
        orgData.settings?.servicesOffered
    );

    const industry = String(
        orgData.settings?.industry ||
        orgData.industry ||
        (orgData.businessProfile ? String(orgData.businessProfile).replace(/__+/g, ', ').replace(/_/g, ' ').trim() : '')
    ).trim();

    const businessType = String(
        orgData.settings?.businessType ||
        orgData.businessType ||
        ''
    ).trim();

    const dynamicHints = buildDynamicSttHints({ industry, businessType, services });

    const faqs = ((Array.isArray(voiceConfig.faqs) && voiceConfig.faqs.length > 0 ? voiceConfig.faqs : legacy.faqs) || [])
        .filter((f: any) => f && typeof f.question === 'string' && f.question.trim() && typeof f.answer === 'string' && f.answer.trim())
        .map((f: any) => ({
            question: String(f.question).trim(),
            answer: String(f.answer).trim(),
        }));

    const workflows = (Array.isArray(voiceConfig.workflows) ? voiceConfig.workflows : [])
        .filter((w: any) => w && typeof w.intent === 'string' && w.intent.trim() && typeof w.instructions === 'string' && w.instructions.trim())
        .map((w: any, idx: number) => ({
            id: String(w.id || `wf-${idx + 1}`),
            intent: String(w.intent).trim(),
            instructions: String(w.instructions).trim(),
        }));

    const orgServiceAreas = Array.isArray(orgData.settings?.serviceAreas)
        ? orgData.settings.serviceAreas.filter((a: any) => typeof a === 'string' && a.trim()).join(', ')
        : '';

    const businessHours = String(
        voiceConfig.businessHours ||
        legacy.businessHours ||
        formatOrgOperatingHours(orgData.settings) ||
        ''
    ).trim();

    const serviceArea = String(
        voiceConfig.serviceArea ||
        legacy.serviceArea ||
        orgServiceAreas ||
        (orgData.businessDetails?.city ? `${orgData.businessDetails.city}${orgData.businessDetails.state ? `, ${orgData.businessDetails.state}` : ''}` : '')
    ).trim();

    const businessDescription = String(
        voiceConfig.businessDescription ||
        orgData.settings?.description ||
        (industry ? `${companyName} provides ${industry}${businessType ? ` (${businessType})` : ''} services.` : '')
    ).trim();

    const specialInstructions = String(
        voiceConfig.specialInstructions ||
        legacy.specialInstructions ||
        ''
    ).trim();

    const collectionSteps: ResolvedCollectionStep[] = (Array.isArray(profile.collection?.steps) ? profile.collection.steps : [])
        .filter((s: any) => s && s.enabled !== false)
        .map((s: any) => ({
            id: String(s.id || ''),
            label: String(s.label || s.id || ''),
            prompt: String(s.prompt || ''),
            required: s.required !== false,
        }));

    const requiredFields = normalizeRequiredFields(profile.collection?.requiredFields);

    const callForwardNumber = String(
        voiceConfig.forwardingPhoneNumber ||
        orgData.callForwardNumber ||
        profile.behavior?.transferNumber ||
        ''
    ).trim() || undefined;

    const confirmationTemplate = typeof profile.confirmation?.template === 'string' && profile.confirmation.template.trim()
        ? applyGreetingTemplate(profile.confirmation.template, companyName)
        : undefined;

    const hasCustomTraining =
        workflows.length > 0 ||
        Boolean(specialInstructions) ||
        collectionSteps.length > 0 ||
        requiredFields.length > 0 ||
        faqs.length > 0;

    return {
        orgId: params.orgId,
        companyName,
        aiVoiceProfileId,
        greeting,
        voice,
        gatherTimeout,
        maxTurns,
        callForwardNumber,
        callbackMode: String(orgData.callbackMode || voiceConfig.callbackMode || 'with_quote'),
        fullQuoteAutomation: isFullQuoteAutomationEnabled(orgData),
        enableFallbackCommunication: profile.collection?.enableFallbackCommunication !== false,
        requireConfirmation: profile.collection?.requireConfirmation === true,
        confirmationTemplate,
        nextStepsQuote: profile.confirmation?.nextStepsQuote,
        nextStepsService: profile.confirmation?.nextStepsService,
        collectionSteps,
        requiredFields,
        businessDescription,
        businessHours,
        serviceArea,
        industry,
        businessType,
        dynamicHints,
        services,
        faqs,
        specialInstructions,
        workflows,
        hasCustomTraining,
    };
}

/**
 * Build the prompt section describing business training, workflows, and active voice profile steps.
 */
export function buildKnowledgeAndWorkflowPromptSection(resolved: ResolvedVoiceSettings): string {
    let section = '';

    if (resolved.industry || resolved.businessType) {
        section += `\n## Industry & Specialty\n${resolved.industry || ''}${resolved.businessType ? ` (${resolved.businessType})` : ''}\n`;
    }

    if (resolved.businessDescription) {
        section += `\n## About ${resolved.companyName}\n${resolved.businessDescription}\n`;
    }

    if (resolved.faqs.length > 0) {
        section += `\n## Business Q&A Knowledge Base\nUse these answers when a caller asks a related question:\n`;
        for (const faq of resolved.faqs) {
            section += `Q: ${faq.question}\nA: ${faq.answer}\n\n`;
        }
    }

    if (resolved.services.length > 0) {
        section += `\n## Our Services\n`;
        for (const svc of resolved.services) {
            section += `- ${svc.name}: ${svc.description}`;
            if (svc.priceRange) section += ` (${svc.priceRange})`;
            section += '\n';
        }
    }

    if (resolved.businessHours) {
        section += `\n## Business Hours\n${resolved.businessHours}\n`;
    }

    if (resolved.serviceArea) {
        section += `\n## Service Area\n${resolved.serviceArea}\n`;
    }

    if (resolved.specialInstructions) {
        section += `\n## Special Instructions (FOLLOW STRICTLY)\n${resolved.specialInstructions}\n`;
    }

    if (resolved.workflows.length > 0) {
        section += `\n## Configured Call Workflows\nFollow the matching workflow instructions based on what the caller wants (while keeping the JSON schema fields aligned):\n`;
        for (const wf of resolved.workflows) {
            section += `- When caller intent is "${wf.intent}": ${wf.instructions}\n`;
        }
    }

    if (resolved.collectionSteps.length > 0 || resolved.requiredFields.length > 0) {
        section += `\n## Active Voice Profile Collection Rules (${resolved.aiVoiceProfileId})\n`;
        if (resolved.collectionSteps.length > 0) {
            section += 'Collect the following steps cleanly (one question at a time, skipping scheduling availability when the caller only wants a quote unless configured otherwise):\n';
            for (const step of resolved.collectionSteps) {
                section += `- ${step.label} (${step.id}${step.required ? ', required' : ', optional'}): ${step.prompt}\n`;
            }
        }
        if (resolved.requiredFields.length > 0) {
            section += `Required fields to gather before concluding: ${resolved.requiredFields.join(', ')}.\n`;
        }
    }

    if (resolved.nextStepsQuote || resolved.nextStepsService || resolved.confirmationTemplate) {
        section += `\n## Preferred Closing Guidance\n`;
        if (resolved.nextStepsQuote) section += `- Quote next steps: ${resolved.nextStepsQuote}\n`;
        if (resolved.nextStepsService) section += `- Service next steps: ${resolved.nextStepsService}\n`;
        if (resolved.confirmationTemplate) section += `- Closing tone/template: ${resolved.confirmationTemplate}\n`;
    }

    return section;
}

const NOISE_ONLY_WORDS = /^(me|i|my|you|we|us|hi|hey|hello|uh|um|hm|hmm|mm|ah|oh|er|the|a|an)$/i;
const CLEAR_INTENT_OR_AFFIRM_WORDS = /\b(quote|estimate|service|repair|fix|install|schedule|appointment|reschedule|cancel|question|status|update|voicemail|human|person|talk|speak|cabl|ethernet|network|camera|security|plumb|drain|toilet|faucet|water|leak|hvac|cool|heat|yes|yeah|yep|no|nope|call|text|email)\b/i;

/**
 * Guard against Twilio <Gather> low-confidence/zero-confidence STT noise:
 * - Any turn with explicit confidence <= 0.1 and no clear intent/affirmation words
 * - Turn 1 with explicit confidence < 0.35 and tiny filler text (e.g. "Me." at 0.195)
 */
export function isLowConfidenceNoise(
    turn: number,
    transcriptLength: number,
    speechResult: string,
    confidenceRaw?: string | number | null
): boolean {
    if (confidenceRaw === undefined || confidenceRaw === null || confidenceRaw === '') return false;
    const confidence = typeof confidenceRaw === 'number' ? confidenceRaw : parseFloat(String(confidenceRaw));
    if (!Number.isFinite(confidence)) return false;

    const clean = (speechResult || '').trim().replace(/[.,!?]+$/g, '').trim();
    if (!clean) return true;

    // On any turn, confidence === 0 (or <= 0.1) without clear intent/yes/no is Twilio garble/background noise
    if (confidence <= 0.1 && !CLEAR_INTENT_OR_AFFIRM_WORDS.test(clean)) {
        return true;
    }

    if (turn === 1 && transcriptLength === 0 && confidence < 0.35 && !CLEAR_INTENT_OR_AFFIRM_WORDS.test(clean)) {
        const words = clean.split(/\s+/);
        if (words.length <= 2 && NOISE_ONLY_WORDS.test(words[0])) {
            return true;
        }
        return words.length <= 1 && clean.length <= 4;
    }

    return false;
}

export const isTurn1LowConfidenceNoise = isLowConfidenceNoise;

/**
 * Deactivate any duplicate active `org_texting_subscriptions` docs owned by a different org
 * with the same 10-digit phone number so phone-to-org routing remains unambiguous.
 */
export async function deactivateDuplicatePhoneSubscriptions(
    db: any,
    phoneNumber: string,
    activeOrgId: string
): Promise<void> {
    const digits = String(phoneNumber || '').replace(/\D/g, '');
    if (digits.length < 10) return;
    const last10 = digits.slice(-10);

    const activeSubs = await db.collection('org_texting_subscriptions')
        .where('status', '==', 'active')
        .get();

    for (const subDoc of activeSubs.docs) {
        if (subDoc.id === activeOrgId) continue;
        const subDigits = String(subDoc.data()?.phoneNumber || '').replace(/\D/g, '');
        if (subDigits && subDigits.slice(-10) === last10) {
            await subDoc.ref.update({
                status: 'reassigned',
                reassignedToOrgId: activeOrgId,
                updatedAt: new Date().toISOString(),
            });
        }
    }
}

/**
 * Ensure `org_vapi_config/{orgId}` and `organizations/{orgId}.aiVoiceProfileId` exist with starter
 * company details & workflows without clobbering any custom training the org already saved.
 */
export async function ensureStarterOrgVoiceConfig(
    db: any,
    orgId: string,
    orgData?: Record<string, any> | null,
    createdBy?: string
): Promise<void> {
    const [orgSnap, vapiSnap] = await Promise.all([
        orgData ? Promise.resolve(null) : db.collection('organizations').doc(orgId).get(),
        db.collection('org_vapi_config').doc(orgId).get(),
    ]);
    const resolvedOrgData = orgData || (orgSnap?.exists ? orgSnap.data() : {}) || {};

    const businessName = String(
        resolvedOrgData.settings?.businessName ||
        resolvedOrgData.businessName ||
        resolvedOrgData.branding?.companyName ||
        resolvedOrgData.name ||
        'our company'
    ).trim();

    const serviceArea = Array.isArray(resolvedOrgData.settings?.serviceAreas)
        ? resolvedOrgData.settings.serviceAreas.filter((a: any) => typeof a === 'string' && a.trim()).join(', ')
        : (resolvedOrgData.businessDetails?.city
            ? `${resolvedOrgData.businessDetails.city}${resolvedOrgData.businessDetails.state ? `, ${resolvedOrgData.businessDetails.state}` : ''}`
            : '');

    const starter = buildStarterVoiceConfig({
        businessName,
        businessDescription: resolvedOrgData.settings?.description || '',
        businessHours: formatOrgOperatingHours(resolvedOrgData.settings) || undefined,
        serviceArea,
        services: normalizeServicesList(undefined, resolvedOrgData.settings?.servicesOffered),
        createdBy,
    });

    if (!vapiSnap.exists) {
        await db.collection('org_vapi_config').doc(orgId).set(starter);
    } else {
        const existing = vapiSnap.data() || {};
        const updates: Record<string, any> = {};
        if (!existing.businessName && starter.businessName) updates.businessName = starter.businessName;
        if (!existing.greeting && starter.greeting) updates.greeting = starter.greeting;
        if (!existing.serviceArea && starter.serviceArea) updates.serviceArea = starter.serviceArea;
        if (!existing.businessHours && starter.businessHours) updates.businessHours = starter.businessHours;
        if ((!Array.isArray(existing.services) || existing.services.length === 0) && starter.services?.length) {
            updates.services = starter.services;
        }
        if (!Array.isArray(existing.workflows) || existing.workflows.length === 0) {
            updates.workflows = starter.workflows;
        }
        if (!existing.status) updates.status = 'active';
        if (Object.keys(updates).length > 0) {
            updates.updatedAt = new Date().toISOString();
            await db.collection('org_vapi_config').doc(orgId).set(updates, { merge: true });
        }
    }

    if (!resolvedOrgData.aiVoiceProfileId) {
        await db.collection('organizations').doc(orgId).set({
            aiVoiceProfileId: 'standard-intake',
            callbackMode: resolvedOrgData.callbackMode || 'with_quote',
        }, { merge: true });
    }
}

/**
 * Automatically propagate changes in `organizations/{orgId}` (company name, industry, services catalog,
 * service areas, operating hours, forwarding number) into `org_vapi_config/{orgId}` so the AI voice agent
 * never serves stale company details after setup changes.
 */
export async function syncOrgDetailsToVoiceConfig(
    db: any,
    orgId: string,
    beforeOrgData?: Record<string, any> | null,
    afterOrgData?: Record<string, any> | null
): Promise<boolean> {
    if (!afterOrgData) return false;

    const vapiRef = db.collection('org_vapi_config').doc(orgId);
    const vapiSnap = await vapiRef.get();

    const extractOrgSummary = (d?: Record<string, any> | null) => {
        if (!d) return { name: '', industry: '', businessType: '', areas: '', hours: '', services: [] as VoiceServiceItem[], forward: '' };
        const name = String(d.settings?.businessName || d.businessName || d.branding?.companyName || d.name || '').trim();
        const industry = String(d.settings?.industry || d.industry || d.businessProfile || '').trim();
        const businessType = String(d.settings?.businessType || d.businessType || '').trim();
        const areas = Array.isArray(d.settings?.serviceAreas)
            ? d.settings.serviceAreas.filter((a: any) => typeof a === 'string' && a.trim()).join(', ')
            : '';
        const hours = formatOrgOperatingHours(d.settings);
        const services = normalizeServicesList(undefined, d.settings?.servicesOffered);
        const forward = String(d.callForwardNumber || '').trim();
        return { name, industry, businessType, areas, hours, services, forward };
    };

    const prev = extractOrgSummary(beforeOrgData);
    const next = extractOrgSummary(afterOrgData);

    if (!vapiSnap.exists) {
        await ensureStarterOrgVoiceConfig(db, orgId, afterOrgData);
        return true;
    }

    const existing = vapiSnap.data() || {};
    const updates: Record<string, any> = {};

    const nameChanged = prev.name && next.name && prev.name.toLowerCase() !== next.name.toLowerCase();
    const existingNameLower = String(existing.businessName || '').trim().toLowerCase();
    if (next.name && (!existingNameLower || nameChanged || existingNameLower === prev.name.toLowerCase())) {
        updates.businessName = next.name;
        if (nameChanged && typeof existing.greeting === 'string' && existing.greeting.toLowerCase().includes(prev.name.toLowerCase())) {
            const escapedOld = prev.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            updates.greeting = existing.greeting.replace(new RegExp(escapedOld, 'gi'), next.name);
        }
    }

    const industryChanged = Boolean(next.industry && prev.industry && prev.industry.toLowerCase() !== next.industry.toLowerCase()) ||
        Boolean(next.businessType && prev.businessType && prev.businessType.toLowerCase() !== next.businessType.toLowerCase());
    const catalogChanged = JSON.stringify(prev.services) !== JSON.stringify(next.services);

    if (industryChanged || catalogChanged) {
        if (next.services.length > 0) {
            updates.services = next.services;
        }
    }

    if (industryChanged) {
        const tradeDesc = `${next.name || existing.businessName || 'Our team'} provides ${next.industry}${next.businessType ? ` (${next.businessType})` : ''} services.`;
        if (!existing.businessDescription || (prev.industry && !String(existing.businessDescription).toLowerCase().includes(next.industry.toLowerCase()))) {
            updates.businessDescription = tradeDesc;
        }
    }

    if (next.areas && (next.areas !== prev.areas || !existing.serviceArea)) {
        updates.serviceArea = next.areas;
    }

    if (next.hours && (next.hours !== prev.hours || !existing.businessHours)) {
        updates.businessHours = next.hours;
    }

    if (next.forward && next.forward !== prev.forward && !existing.forwardingPhoneNumber) {
        updates.forwardingPhoneNumber = next.forward;
    }

    if (Object.keys(updates).length === 0) {
        return false;
    }

    updates.updatedAt = new Date().toISOString();
    await vapiRef.set(updates, { merge: true });
    return true;
}

/**
 * Fallback A2P-verified 10DLC sender used until multi-tenant orgs complete dedicated A2P campaigns.
 */
export function getApprovedA2pSmsNumber(): string {
    const raw = process.env.TWILIO_A2P_SMS_NUMBER || '+18085567141';
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 10) return `+1${digits}`;
    if (digits.length >= 11) return `+${digits}`;
    return raw;
}

/**
 * Resolve the outbound SMS `From` number: use the org's own number ONLY if dedicated A2P approval
 * is active, otherwise route through the shared A2P-verified sender to avoid carrier 30034 drops.
 */
export function resolveOutboundSmsSender(params: {
    requestedFrom?: string | null;
    orgHasDedicatedApprovedSms?: boolean;
}): string {
    const requested = (params.requestedFrom || '').trim();
    if (params.orgHasDedicatedApprovedSms && requested) {
        const digits = requested.replace(/\D/g, '');
        if (digits.length === 10) return `+1${digits}`;
        if (digits.length >= 11) return `+${digits}`;
        return requested;
    }
    return getApprovedA2pSmsNumber();
}

const CANONICAL_PROD_APP_URL = 'https://dispatch-box.com';
const SANDBOX_APP_URL = 'https://dispatch-box-sb.web.app';
const PROD_FIREBASE_HOST_RE = /^https:\/\/maintenancemanager-c5533\.(web\.app|firebaseapp\.com)\/?$/i;
const SANDBOX_FIREBASE_HOST_RE = /^https:\/\/dispatch-box-sb\.(web\.app|firebaseapp\.com)\/?$/i;

/**
 * Resolve customer-facing base URL, normalizing production Firebase Hosting origins
 * (.web.app / .firebaseapp.com) to dispatch-box.com (and sandbox hosting origins to
 * SANDBOX_APP_URL when configured) so SMS & email links match a carrier-trusted brand domain.
 */
export function normalizeCustomerBaseUrl(overrideUrl?: string, isSandbox: boolean = false): string {
    const sandboxBase = (process.env.SANDBOX_APP_URL || SANDBOX_APP_URL).replace(/\/+$/, '');
    if (overrideUrl && typeof overrideUrl === 'string' && overrideUrl.startsWith('http')) {
        const clean = overrideUrl.replace(/\/+$/, '');
        if (!isSandbox && PROD_FIREBASE_HOST_RE.test(clean)) {
            return CANONICAL_PROD_APP_URL;
        }
        if (isSandbox && process.env.SANDBOX_APP_URL && SANDBOX_FIREBASE_HOST_RE.test(clean)) {
            return sandboxBase;
        }
        return clean;
    }
    return isSandbox ? sandboxBase : CANONICAL_PROD_APP_URL;
}

export type QuotePresentationModeValue =
    | 'detailed'
    | 'labor_itemized_parts_total'
    | 'category_rollup'
    | 'single_price';

export type QuoteMessageDetailModeValue =
    | 'link_only'
    | 'email_only'
    | 'sms_only'
    | 'email_and_sms';

export interface BreakdownLineItem {
    id: string;
    type: string;
    description: string;
    quantity: number;
    unit: string;
    qtyUnitLabel: string;
    unitPrice: number;
    total: number;
    isCompanyFunded: boolean;
}

export interface BreakdownPartItem {
    id: string;
    description: string;
    quantity: number;
    unit: string;
    qtyUnitLabel: string;
}

export interface CustomerQuoteBreakdown {
    presentationMode: QuotePresentationModeValue;
    messageDetailMode: QuoteMessageDetailModeValue;
    hidePartPrices: boolean;
    laborItems: BreakdownLineItem[];
    partItems: BreakdownPartItem[];
    otherItems: BreakdownLineItem[];
    discountItems: BreakdownLineItem[];
    categoryTotals: Array<{ type: string; label: string; total: number; count: number }>;
    laborTotal: number;
    partsTotal: number;
    otherTotal: number;
    subtotal: number;
    taxRate: number;
    taxAmount: number;
    displayTax: boolean;
    discount: number;
    discountReason: string;
    total: number;
    billingType: 'fixed' | 'time_and_materials';
}

export function normalizeQuotePresentationMode(raw?: string | null): QuotePresentationModeValue {
    const clean = String(raw || '').trim();
    if (
        clean === 'labor_itemized_parts_total' ||
        clean === 'category_rollup' ||
        clean === 'single_price' ||
        clean === 'detailed'
    ) {
        return clean;
    }
    return 'detailed';
}

export function normalizeQuoteMessageDetailMode(raw?: string | null): QuoteMessageDetailModeValue {
    const clean = String(raw || '').trim();
    if (
        clean === 'email_only' ||
        clean === 'sms_only' ||
        clean === 'email_and_sms' ||
        clean === 'link_only'
    ) {
        return clean;
    }
    return 'link_only';
}

function isInternalOnlyQuoteLineItem(item: any): boolean {
    if (!item) return false;
    return item.type === 'equipment' && (item.equipmentBillingType === 'company_expense' || (item.unitPrice ?? 0) === 0);
}

export function formatCustomerLineItemDescription(
    description?: string | null,
    fallback: string = 'Service Item'
): string {
    const raw = String(description || '').trim();
    if (!raw) return fallback;
    const cleaned = raw
        .replace(/\b(?:Diagnosis|Technical Diagnosis|Recommended Solution|Proposed Work|Safety Notes?)\s*:[\s\S]*$/i, '')
        .replace(/(?:^|[\s—–-])\bStep\s*\d+\s*[:\.-][\s\S]*$/i, '')
        .replace(/\s*\((?:Home Depot|Lowe'?s|Amazon Business|Ferguson(?: Plumbing Supply)?|Grainger(?: Industrial Supply)?|Johnstone Supply|SupplyHouse(?:\.com)?|Ace Hardware)\)\s*$/i, '')
        .replace(/\s*[-–—:,]\s*$/, '')
        .trim();
    return cleaned || fallback;
}

function roundQuoteCurrency(val: number): number {
    return Math.round((Number.isFinite(val) ? val : 0) * 100) / 100;
}

function formatQtyUnitDisplay(quantity: number, unit?: string): string {
    const qtyStr = Number.isInteger(quantity) ? String(quantity) : String(roundQuoteCurrency(quantity));
    const cleanUnit = String(unit || '').trim();
    if (!cleanUnit) return qtyStr;
    if (/^hours?$/i.test(cleanUnit)) {
        return `${qtyStr} ${quantity === 1 ? 'hr' : 'hrs'}`;
    }
    return `${qtyStr} ${cleanUnit}`;
}

function formatCategoryDisplayLabel(type: string): string {
    const lower = String(type || '').toLowerCase();
    if (lower === 'material') return 'Parts & Materials';
    if (lower === 'labor') return 'Labor';
    if (lower === 'equipment') return 'Equipment';
    if (lower === 'travel') return 'Travel';
    if (lower === 'fee') return 'Fees';
    if (lower === 'adjustment') return 'Adjustments';
    if (!lower) return 'Other';
    return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/**
 * Compute a unified, customer-safe quote breakdown for Email, SMS, Voice, and Portal views.
 * Strictly omits per-part prices when `presentationMode === 'labor_itemized_parts_total'`,
 * exposing only required part descriptions/quantities and a single combined `partsTotal`.
 */
export function buildCustomerQuoteBreakdown(
    quote: any,
    options?: { isInternal?: boolean }
): CustomerQuoteBreakdown {
    const isInternal = Boolean(options?.isInternal);
    const presentationMode = normalizeQuotePresentationMode(quote?.presentationMode);
    const messageDetailMode = normalizeQuoteMessageDetailMode(quote?.messageDetailMode);
    const rawItems: any[] = Array.isArray(quote?.lineItems) ? quote.lineItems : [];

    const visibleRaw = rawItems.filter((item) => item && (isInternal || !isInternalOnlyQuoteLineItem(item)));

    const toLineItem = (item: any, idx: number): BreakdownLineItem => {
        const type = String(item?.type || 'other').toLowerCase();
        const quantity = Number(item?.quantity ?? 1);
        const unit = String(item?.unit || (type === 'labor' ? 'hours' : 'each')).trim();
        const unitPrice = Number(item?.unitPrice ?? 0);
        const total = Number(item?.total ?? roundQuoteCurrency(quantity * unitPrice));
        const isCompanyFunded = type === 'equipment' && (item?.equipmentBillingType === 'company_expense' || unitPrice === 0);
        const description = isInternal
            ? String(item?.description || 'Service Item').trim()
            : formatCustomerLineItemDescription(item?.description);
        return {
            id: String(item?.id || `item-${idx}`),
            type,
            description,
            quantity,
            unit,
            qtyUnitLabel: formatQtyUnitDisplay(quantity, unit),
            unitPrice: roundQuoteCurrency(unitPrice),
            total: roundQuoteCurrency(total),
            isCompanyFunded,
        };
    };

    const laborItems: BreakdownLineItem[] = [];
    const partItems: BreakdownPartItem[] = [];
    const partAmounts: number[] = [];
    const otherItems: BreakdownLineItem[] = [];
    const discountItems: BreakdownLineItem[] = [];
    const catMap = new Map<string, { label: string; total: number; count: number }>();

    visibleRaw.forEach((raw, idx) => {
        const mapped = toLineItem(raw, idx);
        if (mapped.type === 'discount') {
            discountItems.push(mapped);
            return;
        }
        if (mapped.type === 'labor') {
            laborItems.push(mapped);
        } else if (mapped.type === 'material') {
            partItems.push({
                id: mapped.id,
                description: mapped.description,
                quantity: mapped.quantity,
                unit: mapped.unit,
                qtyUnitLabel: mapped.qtyUnitLabel,
            });
            partAmounts.push(mapped.total);
        } else {
            otherItems.push(mapped);
        }

        const catKey = mapped.type || 'other';
        const prev = catMap.get(catKey) || {
            label: formatCategoryDisplayLabel(catKey),
            total: 0,
            count: 0,
        };
        prev.total = roundQuoteCurrency(prev.total + mapped.total);
        prev.count += 1;
        catMap.set(catKey, prev);
    });

    const laborTotal = roundQuoteCurrency(laborItems.reduce((s, i) => s + i.total, 0));
    const partsTotal = roundQuoteCurrency(partAmounts.reduce((s, amt) => s + amt, 0));
    const otherTotal = roundQuoteCurrency(otherItems.reduce((s, i) => s + i.total, 0));
    const computedSubtotal = roundQuoteCurrency(laborTotal + partsTotal + otherTotal);
    const subtotal = quote?.subtotal !== undefined && quote?.subtotal !== null ? roundQuoteCurrency(Number(quote.subtotal)) : computedSubtotal;
    const taxRate = Number(quote?.taxRate ?? 0);
    const taxAmount = roundQuoteCurrency(Number(quote?.taxAmount ?? 0));
    const displayTax = quote?.displayTax !== false && taxAmount > 0;
    const discount = quote?.discount !== undefined && quote?.discount !== null
        ? roundQuoteCurrency(Number(quote.discount))
        : roundQuoteCurrency(Math.abs(discountItems.reduce((s, d) => s + d.total, 0)));
    const total = quote?.total !== undefined && quote?.total !== null
        ? roundQuoteCurrency(Number(quote.total))
        : roundQuoteCurrency(Math.max(0, subtotal - discount) + (quote?.displayTax !== false ? taxAmount : 0));

    const preferredOrder = ['labor', 'material', 'equipment', 'travel', 'fee', 'adjustment'];
    const categoryTotals = Array.from(catMap.entries())
        .sort(([a], [b]) => {
            const ia = preferredOrder.indexOf(a);
            const ib = preferredOrder.indexOf(b);
            return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        })
        .map(([type, data]) => ({ type, ...data }));

    return {
        presentationMode,
        messageDetailMode,
        hidePartPrices: presentationMode === 'labor_itemized_parts_total',
        laborItems,
        partItems,
        otherItems,
        discountItems,
        categoryTotals,
        laborTotal,
        partsTotal,
        otherTotal,
        subtotal,
        taxRate,
        taxAmount,
        displayTax,
        discount,
        discountReason: String(quote?.discountReason || ''),
        total,
        billingType: quote?.billingType === 'time_and_materials' ? 'time_and_materials' : 'fixed',
    };
}

function appendSmsLinesWithBudget(
    header: string,
    bodyLines: string[],
    footer: string,
    maxLength: number
): string {
    const baseWithoutBody = `${header}\n${footer}`;
    if (baseWithoutBody.length >= maxLength) {
        return `${header} ${footer}`.slice(0, maxLength);
    }
    const kept: string[] = [];
    let currentLen = header.length + 1 + footer.length;
    for (let i = 0; i < bodyLines.length; i++) {
        const line = bodyLines[i];
        const needed = line.length + 1;
        if (currentLen + needed <= maxLength - 32) {
            kept.push(line);
            currentLen += needed;
        } else {
            const omitted = bodyLines.length - i;
            const summaryLine = `• +${omitted} more item${omitted === 1 ? '' : 's'} (view link)`;
            if (currentLen + summaryLine.length + 1 <= maxLength) {
                kept.push(summaryLine);
            }
            break;
        }
    }
    if (kept.length === 0) return `${header} ${footer}`;
    return `${header}\n${kept.join('\n')}\n${footer}`;
}

export function buildQuoteSmsBody(params: {
    orgName?: string | null;
    quoteNumber?: string | null;
    total?: number | null;
    quoteUrl: string;
    isRevision?: boolean;
    quote?: any;
    presentationMode?: string | null;
    messageDetailMode?: string | null;
    maxLength?: number;
}): string {
    const brand = (params.orgName || 'DispatchBox').trim();
    const actionLabel = params.isRevision ? 'updated quote' : 'quote';
    const quoteRef = params.quoteNumber ? ` ${String(params.quoteNumber).trim()}` : '';
    const resolvedTotal = typeof params.total === 'number' && Number.isFinite(params.total)
        ? params.total
        : (typeof params.quote?.total === 'number' && Number.isFinite(params.quote.total) ? params.quote.total : null);
    const amountSuffix = resolvedTotal !== null ? ` for $${resolvedTotal.toFixed(2)}` : '';

    const mode = normalizeQuotePresentationMode(params.presentationMode ?? params.quote?.presentationMode);
    const detailMode = normalizeQuoteMessageDetailMode(params.messageDetailMode ?? params.quote?.messageDetailMode);
    const includeSmsDetails = (detailMode === 'sms_only' || detailMode === 'email_and_sms') && mode !== 'single_price';

    if (!includeSmsDetails || !params.quote || !Array.isArray(params.quote?.lineItems) || params.quote.lineItems.length === 0) {
        return `${brand}: Your ${actionLabel}${quoteRef}${amountSuffix} is ready for review! View and approve it here: ${params.quoteUrl} Reply STOP to opt out.`;
    }

    const breakdown = buildCustomerQuoteBreakdown(
        { ...params.quote, presentationMode: mode, messageDetailMode: detailMode },
        { isInternal: false }
    );
    const header = `${brand}: ${params.isRevision ? 'Updated Quote' : 'Quote'}${quoteRef}${resolvedTotal !== null ? ` (Total: $${resolvedTotal.toFixed(2)})` : ''}`;
    const footer = `Review & approve: ${params.quoteUrl} Reply STOP to opt out.`;
    const maxLength = Math.max(480, params.maxLength ?? 1400);

    const lines: string[] = [];

    if (mode === 'category_rollup') {
        breakdown.categoryTotals.forEach((cat) => {
            lines.push(`• ${cat.label}: $${cat.total.toFixed(2)}`);
        });
    } else if (mode === 'labor_itemized_parts_total') {
        if (breakdown.laborItems.length > 0) {
            lines.push('Labor:');
            breakdown.laborItems.forEach((item) => {
                const rateInfo = item.unitPrice > 0 ? ` @ $${item.unitPrice.toFixed(2)}` : '';
                lines.push(`• ${item.description} (${item.qtyUnitLabel}${rateInfo}): $${item.total.toFixed(2)}`);
            });
        }
        if (breakdown.partItems.length > 0) {
            lines.push(`Parts Needed (Parts Total: $${breakdown.partsTotal.toFixed(2)}):`);
            breakdown.partItems.forEach((part) => {
                const qtySuffix = part.quantity !== 1 || !/^each$/i.test(part.unit) ? ` (${part.qtyUnitLabel})` : '';
                lines.push(`• ${part.description}${qtySuffix}`);
            });
        }
        breakdown.otherItems.forEach((item) => {
            lines.push(`• ${item.description}${item.isCompanyFunded ? ' (Included)' : `: $${item.total.toFixed(2)}`}`);
        });
    } else {
        if (breakdown.laborItems.length > 0) {
            lines.push('Labor:');
            breakdown.laborItems.forEach((item) => {
                const rateInfo = item.unitPrice > 0 ? ` @ $${item.unitPrice.toFixed(2)}` : '';
                lines.push(`• ${item.description} (${item.qtyUnitLabel}${rateInfo}): $${item.total.toFixed(2)}`);
            });
        }
        if (breakdown.partItems.length > 0) {
            lines.push('Parts & Materials:');
            const rawMaterials = (Array.isArray(params.quote.lineItems) ? params.quote.lineItems : [])
                .filter((i: any) => i && i.type === 'material');
            breakdown.partItems.forEach((part, i) => {
                const rawMat = rawMaterials.find((m: any, mIdx: number) => (m?.id && String(m.id) === part.id) || mIdx === i);
                const partTotal = Number(rawMat?.total ?? (Number(rawMat?.quantity ?? 1) * Number(rawMat?.unitPrice ?? 0)));
                lines.push(`• ${part.description} (${part.qtyUnitLabel}): $${partTotal.toFixed(2)}`);
            });
        }
        breakdown.otherItems.forEach((item) => {
            lines.push(`• ${item.description}${item.isCompanyFunded ? ' (Included)' : `: $${item.total.toFixed(2)}`}`);
        });
    }

    const summaryExtras: string[] = [];
    if (breakdown.discount > 0) summaryExtras.push(`Discount: -$${breakdown.discount.toFixed(2)}`);
    if (breakdown.displayTax && breakdown.taxAmount > 0) summaryExtras.push(`Tax: $${breakdown.taxAmount.toFixed(2)}`);
    if (summaryExtras.length > 0) lines.push(summaryExtras.join(' | '));

    return appendSmsLinesWithBudget(header, lines, footer, maxLength);
}

/**
 * Whether AI draft/auto quotes should be generated on intake (`quotes !== 'manual'`).
 */
export function isAutoQuoteDraftEnabled(orgData?: any): boolean {
    return resolveQuoteAutomation(orgData) !== 'manual';
}

/**
 * Whether the organization has enabled Full Quote Automation (`quotes === 'auto'`),
 * auto-approving & sending newly generated quotes without waiting for dispatcher or technician review.
 */
export function isFullQuoteAutomationEnabled(orgData?: any): boolean {
    return resolveQuoteAutomation(orgData) === 'auto';
}

/**
 * Determine whether an AI-generated quote should be marked sent and dispatched directly to
 * the customer, or held in draft awaiting dispatcher/tech review.
 */
export function shouldAutoSendQuote(params: {
    fullAutoQuote?: boolean;
    outOfScope?: boolean;
}): boolean {
    return params.fullAutoQuote === true && !params.outOfScope;
}

/**
 * Extract a concise, high-level customer-facing summary from a quote or scope string.
 * Removes internal technician step-by-step procedures (`Proposed Work: Step 1...`), metadata tags,
 * and third-person boilerplate while keeping full technical details intact internally for staff.
 */
export function formatCustomerScopeOfWork(
    quoteOrScope?: string | { customerScopeSummary?: string; scopeOfWork?: string; customerDescription?: string } | null,
    fallback: string = 'Service and repair as requested.'
): string {
    if (!quoteOrScope) return fallback;

    const cleanTags = (text: string): string => text
        .replace(/^\[(?:Refined AI Estimate Iteration v\d+|Portal Quote Request|Public Portal Request|Modification Request:[^\]]*|Adjustment:[^\]]*)\]\s*/gim, '')
        .replace(/^Category of Work:.*$/gim, '')
        .replace(/^Urgency:\s*[a-z0-9_-]+\s*/gim, '')
        .replace(/\n*Safety Notes?\s*:[\s\S]*?(?=\n*Customer Request:|$)/gi, '')
        .trim();

    const stripStepDetails = (text: string): string => text
        .replace(/\n*(?:Recommended Solution|Proposed Work|Technician Steps?|Step-by-Step(?: Procedure)?|Repair Steps?|Work Instructions?)\s*:[\s\S]*?(?=\n*Customer Request:|$)/gi, '')
        .replace(/\bStep\s*1\s*[:\.-][\s\S]*?(?=\n*Customer Request:|$)/gi, '')
        .replace(/(?:^|\n)\s*1\s*[.)]\s+[^\n]*(?:\n\s*\d+\s*[.)]\s+[^\n]*)+(?=\n*Customer Request:|$)/gi, '')
        .trim();

    const stripInternalDiagnosis = (text: string): string =>
        stripStepDetails(text)
            .replace(/\n*(?:Technical\s+)?Diagnosis\s*:[\s\S]*?(?=\n*Customer Request:|$)/gi, '')
            .trim();

    const polishLeadIn = (text: string): string => {
        const cleaned = text
            .replace(/^(?:Assessment|Summary|Overview)\s*:\s*/i, '')
            .replace(/^(?:The\s+)?customer\s+(?:is\s+requesting|needs|wants|would\s+like)\s+(?:to\s+have\s+|the\s+|a\s+)?/i, '')
            .trim();
        if (!cleaned) return '';
        return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
    };

    if (typeof quoteOrScope === 'object' && quoteOrScope.customerScopeSummary?.trim()) {
        const explicit = polishLeadIn(stripInternalDiagnosis(cleanTags(quoteOrScope.customerScopeSummary)));
        if (explicit) return explicit;
    }

    const rawScope = typeof quoteOrScope === 'string'
        ? quoteOrScope
        : (quoteOrScope.scopeOfWork || quoteOrScope.customerDescription || '');
    const normalized = cleanTags(rawScope);
    if (!normalized) return fallback;

    const assessmentMatch = normalized.match(/Assessment:\s*([\s\S]*?)(?=\n*(?:Proposed Work|Recommended Solution|Customer Request)|(?:\bStep\s*1\s*[:\.-])|$)/i);
    if (assessmentMatch && assessmentMatch[1]?.trim()) {
        const summary = polishLeadIn(stripInternalDiagnosis(assessmentMatch[1]));
        if (summary) return summary;
    }

    const withoutInternalDetails = stripInternalDiagnosis(normalized);
    const strippedRequestOnly = withoutInternalDetails.replace(/^Customer Request:\s*/im, '').trim();
    if (strippedRequestOnly) {
        return polishLeadIn(strippedRequestOnly) || fallback;
    }

    const requestMatch = normalized.match(/Customer Request:\s*([\s\S]*?)$/i);
    if (requestMatch && requestMatch[1]?.trim()) {
        return polishLeadIn(stripInternalDiagnosis(requestMatch[1])) || fallback;
    }

    if (typeof quoteOrScope === 'object' && quoteOrScope.customerDescription?.trim()) {
        const descFallback = polishLeadIn(stripInternalDiagnosis(cleanTags(quoteOrScope.customerDescription)));
        if (descFallback) return descFallback;
    }

    return fallback;
}

export interface QuoteModificationSummary {
    isModified: boolean;
    originalQuoteNumber: string;
    originalTotal: number;
    previousTotal: number;
    requestedChange: {
        text: string;
        requestedAtIso?: string;
        requestedAtLabel: string;
    } | null;
}

function parseFlexibleQuoteTimestamp(raw: any): Date | null {
    if (!raw) return null;
    try {
        if (typeof raw?.toDate === 'function') {
            const d = raw.toDate();
            return d instanceof Date && !isNaN(d.getTime()) ? d : null;
        }
        const sec = raw?._seconds ?? raw?.seconds;
        if (typeof sec === 'number') {
            const d = new Date(sec * 1000);
            return !isNaN(d.getTime()) ? d : null;
        }
        const d = raw instanceof Date ? raw : new Date(raw);
        return !isNaN(d.getTime()) ? d : null;
    } catch {
        return null;
    }
}

function formatModificationTimestamp(raw: any, timeZone?: string): { iso?: string; label: string } {
    const d = parseFlexibleQuoteTimestamp(raw);
    if (!d) return { label: '' };
    try {
        const opts: Intl.DateTimeFormatOptions = {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            ...(timeZone ? { timeZone } : {}),
        };
        return {
            iso: d.toISOString(),
            label: d.toLocaleString('en-US', opts),
        };
    } catch {
        return { iso: d.toISOString(), label: d.toLocaleString() };
    }
}

/**
 * Extract a concise customer-facing modification summary for revised quotes:
 * - Original quote number and original total (shown above the updated quote)
 * - Most recent customer change request and when it was requested (shown below the updated quote)
 */
export function getQuoteModificationSummary(quote: any, timeZone?: string): QuoteModificationSummary {
    const prevVersions: any[] = Array.isArray(quote?.previousVersions) ? quote.previousVersions : [];
    const currentTotal = Number(quote?.total ?? 0);
    const currentQuoteNum = String(quote?.quoteNumber || quote?.id || '').trim();

    if (prevVersions.length === 0) {
        return {
            isModified: false,
            originalQuoteNumber: currentQuoteNum,
            originalTotal: currentTotal,
            previousTotal: currentTotal,
            requestedChange: null,
        };
    }

    const originalVersion = prevVersions[0];
    const latestPrevVersion = prevVersions[prevVersions.length - 1];
    const originalQuoteNumber = String(originalVersion?.quoteNumber || currentQuoteNum || 'Original Quote').trim();
    const originalTotal = Number(originalVersion?.total ?? 0);
    const previousTotal = Number(latestPrevVersion?.total ?? originalTotal);

    const customerNotes: any[] = Array.isArray(quote?.customerNotes) ? quote.customerNotes : [];
    const latestCustomerMsg = [...customerNotes]
        .reverse()
        .find((n: any) => n?.author === 'customer' && typeof n?.text === 'string' && n.text.trim().length > 0);

    let requestedText = '';
    let requestedRawTime: any = null;

    if (latestCustomerMsg) {
        requestedText = latestCustomerMsg.text.trim();
        requestedRawTime = latestCustomerMsg.createdAt;
    } else if (typeof quote?.changeReason === 'string' && quote.changeReason.trim()) {
        requestedText = quote.changeReason.trim();
        requestedRawTime = quote.updatedAt || latestPrevVersion?.updatedAt;
    } else if (typeof latestPrevVersion?.changeReason === 'string' && latestPrevVersion.changeReason.trim()) {
        requestedText = latestPrevVersion.changeReason.trim();
        requestedRawTime = latestPrevVersion.updatedAt || quote?.updatedAt;
    } else {
        const latestTechMsg = [...customerNotes]
            .reverse()
            .find((n: any) => n?.author === 'tech' && n?.type !== 'status_change' && typeof n?.text === 'string' && n.text.trim().length > 0);
        if (latestTechMsg) {
            requestedText = latestTechMsg.text.trim();
            requestedRawTime = latestTechMsg.createdAt;
        }
    }

    if (!requestedText) {
        requestedText = 'Updated quote scope and pricing';
        requestedRawTime = latestPrevVersion?.updatedAt || quote?.updatedAt || quote?.sentAt;
    }

    const formattedTime = formatModificationTimestamp(requestedRawTime, timeZone);

    return {
        isModified: true,
        originalQuoteNumber,
        originalTotal,
        previousTotal,
        requestedChange: {
            text: requestedText,
            requestedAtIso: formattedTime.iso,
            requestedAtLabel: formattedTime.label,
        },
    };
}
