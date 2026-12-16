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

/**
 * Format carrier-compliant quote notification SMS containing company name, branded URL, and STOP opt-out.
 */
export function buildQuoteSmsBody(params: {
    orgName?: string | null;
    quoteNumber?: string | null;
    total?: number | null;
    quoteUrl: string;
    isRevision?: boolean;
}): string {
    const brand = (params.orgName || 'DispatchBox').trim();
    const actionLabel = params.isRevision ? 'updated quote' : 'quote';
    const quoteRef = params.quoteNumber ? ` ${String(params.quoteNumber).trim()}` : '';
    const amountSuffix =
        typeof params.total === 'number' && Number.isFinite(params.total)
            ? ` for $${params.total.toFixed(2)}`
            : '';
    return `${brand}: Your ${actionLabel}${quoteRef}${amountSuffix} is ready for review! View and approve it here: ${params.quoteUrl} Reply STOP to opt out.`;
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
        .replace(/^\[(?:Refined AI Estimate Iteration v\d+|Portal Quote Request|Public Portal Request)\]\s*/gim, '')
        .replace(/^Category of Work:.*$/gim, '')
        .replace(/^Urgency:\s*[a-z0-9_-]+\s*/gim, '')
        .replace(/\n*Safety Notes:[\s\S]*$/i, '')
        .trim();

    const stripStepDetails = (text: string): string => text
        .replace(/\n*Proposed Work:[\s\S]*?(?=\n*Customer Request:|$)/gi, '')
        .replace(/\bStep\s*1\s*[:\.-][\s\S]*?(?=\n*Customer Request:|$)/gi, '')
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
        const explicit = polishLeadIn(stripStepDetails(cleanTags(quoteOrScope.customerScopeSummary)));
        if (explicit) return explicit;
    }

    const rawScope = typeof quoteOrScope === 'string'
        ? quoteOrScope
        : (quoteOrScope.scopeOfWork || quoteOrScope.customerDescription || '');
    const normalized = cleanTags(rawScope);
    if (!normalized) return fallback;

    const assessmentMatch = normalized.match(/Assessment:\s*([\s\S]*?)(?=\n*Proposed Work:|\n*Customer Request:|\bStep\s*1\s*[:\.-]|$)/i);
    if (assessmentMatch && assessmentMatch[1]?.trim()) {
        const summary = polishLeadIn(stripStepDetails(assessmentMatch[1]));
        if (summary) return summary;
    }

    const withoutSteps = stripStepDetails(normalized);
    const strippedRequestOnly = withoutSteps.replace(/^Customer Request:\s*/im, '').trim();
    if (strippedRequestOnly) {
        return polishLeadIn(strippedRequestOnly) || fallback;
    }

    const requestMatch = normalized.match(/Customer Request:\s*([\s\S]*?)$/i);
    if (requestMatch && requestMatch[1]?.trim()) {
        return polishLeadIn(requestMatch[1]) || fallback;
    }

    return fallback;
}
