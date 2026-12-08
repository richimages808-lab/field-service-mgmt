import * as functions from 'firebase-functions';
import { getFlashModel, getLatestFlashModelName } from './aiConfig';
import { logGeminiUsage } from '../billing';

export type LegalClauseCategory = 'payment' | 'scope' | 'warranty' | 'liability' | 'general' | 'jurisdiction';

export interface LegalClause {
    category: LegalClauseCategory;
    text: string;
}

export interface LegalTermsResult {
    success: boolean;
    countryCode: string;
    countryName: string;
    regionName: string;
    clauses: LegalClause[];
    source?: 'ai' | 'fallback';
    disclaimer?: string;
}

export interface LegalQueryResult {
    success: boolean;
    answer: string;
    disclaimer: string;
    source: 'ai' | 'fallback';
}

export const LEGAL_DRAFT_DISCLAIMER =
    'Best-Effort Draft Disclaimer: This Terms & Conditions document and any AI explanations are best-effort informational drafts and do not constitute formal legal advice. Please have your legal counsel or licensed local attorney review all clauses for accuracy, enforceability, and statutory compliance before use with customers.';

const VALID_CATEGORIES = new Set<LegalClauseCategory>([
    'payment',
    'scope',
    'warranty',
    'liability',
    'general',
    'jurisdiction',
]);

/**
 * Extract and normalize JSON returned by Gemini even when wrapped in markdown fences or prose.
 */
export function parseLegalTermsResponse(rawText: string): {
    countryCode: string;
    countryName: string;
    regionName: string;
    clauses: LegalClause[];
} {
    let jsonText = (rawText || '').trim();
    const fenced = jsonText.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
        jsonText = fenced[1].trim();
    } else {
        const firstBrace = jsonText.indexOf('{');
        const lastBrace = jsonText.lastIndexOf('}');
        if (firstBrace !== -1 && lastBrace > firstBrace) {
            jsonText = jsonText.slice(firstBrace, lastBrace + 1);
        }
    }

    const parsed = JSON.parse(jsonText);
    if (!parsed || !parsed.countryCode || !parsed.countryName || !Array.isArray(parsed.clauses)) {
        throw new Error('AI response is missing required fields');
    }

    const clauses: LegalClause[] = parsed.clauses
        .filter((c: any) => c && typeof c.text === 'string' && c.text.trim())
        .map((c: any) => {
            const rawCat = String(c.category || 'general').trim().toLowerCase() as LegalClauseCategory;
            return {
                category: VALID_CATEGORIES.has(rawCat) ? rawCat : 'general',
                text: c.text.trim(),
            };
        });

    if (clauses.length === 0) {
        throw new Error('AI response contained zero valid clauses');
    }

    return {
        countryCode: String(parsed.countryCode).trim().toUpperCase().slice(0, 4),
        countryName: String(parsed.countryName).trim(),
        regionName: typeof parsed.regionName === 'string' ? parsed.regionName.trim() : '',
        clauses,
    };
}

function splitCaveatsToClauses(caveats: string): LegalClause[] {
    const clean = (caveats || '').trim();
    if (!clean) return [];

    // Split bullet points, newlines, or semicolons into targeted custom clauses
    const parts = clean
        .split(/\r?\n|;|•/)
        .map((s) => s.replace(/^[-*]\s*/, '').trim())
        .filter((s) => s.length >= 4);

    const targets = parts.length > 0 ? parts : [clean];
    return targets.map((line) => {
        const l = line.toLowerCase();
        let category: LegalClauseCategory = 'general';
        if (/deposit|pay|invoice|late|fee|percent|%|balance|billing/.test(l)) category = 'payment';
        else if (/scope|permit|access|change order|additional|material|customer-supplied/.test(l)) category = 'scope';
        else if (/warrant|guarantee|defect|parts|workmanship/.test(l)) category = 'warranty';
        else if (/liabil|indemn|damage|mold|pre-existing|cap|consequential|limit/.test(l)) category = 'liability';
        else if (/law|jurisdiction|arbitrat|court|venue|cancel|cool|statutory|govern/.test(l)) category = 'jurisdiction';
        return {
            category,
            text: `Custom Company Stipulation: ${line.charAt(0).toUpperCase() + line.slice(1)}${/[.!?]$/.test(line) ? '' : '.'}`,
        };
    });
}

/**
 * Deterministic jurisdiction-aware Terms & Conditions template builder.
 * Ensures legal setup for France and any country/region always succeeds without erroring,
 * integrating any company caveats passed by the user.
 */
export function buildLegalTermsFallback(location: string, caveats?: string): Omit<LegalTermsResult, 'success'> {
    const cleanLoc = (location || '').trim();
    const lower = cleanLoc.toLowerCase();
    const caveatClauses = splitCaveatsToClauses(caveats || '');

    // France & French regions
    if (/\b(france|fr|paris|lyon|marseille|toulouse|nice|nantes|bordeaux|lille|strasbourg)\b/i.test(lower)) {
        const isFrenchCityOnly = /\b(paris|lyon|marseille|toulouse|nice|nantes|bordeaux|lille|strasbourg)\b/i.test(lower)
            && !/\bfrance\b/i.test(lower);
        const regionName = isFrenchCityOnly
            ? cleanLoc.replace(/\b\w/g, (c) => c.toUpperCase())
            : '';
        const baseClauses: LegalClause[] = [
            {
                category: 'payment',
                text: 'Le règlement est exigible à réception de la facture ou à l’achèvement de l’intervention, sauf mention contraire sur le devis accepté. En cas de retard de paiement (professionnels), des pénalités égales à trois fois le taux d’intérêt légal ainsi qu’une indemnité forfaitaire de recouvrement de 40 € sont applicables (art. L441-10 du Code de commerce). / Payment is due upon completion or invoice receipt unless otherwise agreed; statutory late penalties apply for commercial clients.',
            },
            {
                category: 'payment',
                text: 'Tout acompte stipulé au devis doit être versé avant la commande de pièces spécifiques ou la planification de l’intervention. / Any deposit specified in the estimate must be paid prior to ordering special-order parts or scheduling work.',
            },
            {
                category: 'scope',
                text: 'Le client s’engage à fournir un accès sécurisé et dégagé à la zone d’intervention ainsi qu’aux alimentations en eau et électricité nécessaires. Toute prestation supplémentaire imprévue fera l’objet d’un devis complémentaire accepté par écrit avant exécution. / Client must ensure safe site access and utilities; unforeseen additional work requires written approval prior to execution.',
            },
            {
                category: 'scope',
                text: 'Le présent devis est valable 30 jours à compter de sa date d’émission, sauf mention particulière. / This quote remains valid for 30 days from the date of issue unless stated otherwise.',
            },
            {
                category: 'warranty',
                text: 'Les travaux bénéficient de la garantie légale de conformité et de la garantie contre les vices cachés (articles 1641 et suivants du Code civil), ainsi que, le cas échéant, des garanties légales du bâtiment (parfait achèvement, biennale, décennale selon nature des travaux). / Services carry statutory French conformity, hidden-defect, and applicable workmanship warranties; manufacturer warranties apply to supplied parts.',
            },
            {
                category: 'warranty',
                text: 'La garantie ne couvre pas les dommages résultant d’une mauvaise utilisation, d’un défaut d’entretien du client ou de l’intervention d’un tiers non autorisé. / Warranty excludes misuse, lack of client maintenance, or unauthorized third-party modifications.',
            },
            {
                category: 'liability',
                text: 'Le prestataire est assuré au titre de sa responsabilité civile professionnelle. Sa responsabilité ne saurait être engagée au titre de dommages indirects ou d’anomalies préexistantes non décelables lors du diagnostic initial. / Provider carries professional liability insurance and is not liable for pre-existing hidden defects or consequential damages to the fullest extent permitted by French law.',
            },
            {
                category: 'general',
                text: 'Les données personnelles collectées sont traitées conformément au RGPD et à la loi Informatique et Libertés aux seules fins d’exécution, de facturation et de suivi de la prestation. / Personal data is processed strictly for service delivery and billing in compliance with EU GDPR.',
            },
            {
                category: 'general',
                text: 'Toute annulation ou demande de report doit être notifiée au moins 24 heures avant le créneau convenu. / Cancellations or rescheduling requests must be made at least 24 hours before the scheduled appointment.',
            },
            {
                category: 'jurisdiction',
                text: 'Droit de rétractation (Code de la consommation, art. L221-18) : pour tout contrat conclu hors établissement ou à distance avec un consommateur, le client dispose d’un délai de 14 jours pour se rétracter sans motif, sauf demande expresse d’exécution immédiate avant l’expiration du délai (art. L221-25) ou travaux urgents d’entretien ou de réparation réalisés à domicile (art. L221-28 8°). / Consumer right of withdrawal (14 days) applies under French law except for urgent repairs or expressly requested immediate performance.',
            },
            {
                category: 'jurisdiction',
                text: 'Conformément aux articles L612-1 et suivants du Code de la consommation, en cas de litige non résolu après réclamation écrite préalable, le client consommateur peut recourir gratuitement à un médiateur de la consommation. Les présentes conditions sont régies par le droit français. / Consumer mediation is available in accordance with French law; governed by the laws of France.',
            },
        ];

        return {
            countryCode: 'FR',
            countryName: 'France',
            regionName,
            source: 'fallback',
            disclaimer: LEGAL_DRAFT_DISCLAIMER,
            clauses: [...caveatClauses, ...baseClauses],
        };
    }

    // Known international presets
    const COUNTRY_MATCHERS: Array<{ pattern: RegExp; code: string; name: string }> = [
        { pattern: /\b(uk|united kingdom|england|scotland|wales|london|britain)\b/i, code: 'GB', name: 'United Kingdom' },
        { pattern: /\b(germany|deutschland|berlin|munich|hamburg)\b/i, code: 'DE', name: 'Germany' },
        { pattern: /\b(spain|espa[nñ]a|madrid|barcelona)\b/i, code: 'ES', name: 'Spain' },
        { pattern: /\b(italy|italia|rome|milan)\b/i, code: 'IT', name: 'Italy' },
        { pattern: /\b(canada|ontario|quebec|british columbia|alberta|toronto|vancouver)\b/i, code: 'CA', name: 'Canada' },
        { pattern: /\b(australia|sydney|melbourne|brisbane|queensland|new south wales)\b/i, code: 'AU', name: 'Australia' },
        { pattern: /\b(mexico|m[eé]xico|cdmx|monterrey)\b/i, code: 'MX', name: 'Mexico' },
        { pattern: /\b(japan|tokyo|osaka)\b/i, code: 'JP', name: 'Japan' },
    ];

    const matched = COUNTRY_MATCHERS.find((m) => m.pattern.test(lower));
    const titleCaseLoc = cleanLoc.replace(/\b\w/g, (c) => c.toUpperCase());
    const countryCode = matched
        ? matched.code
        : (cleanLoc.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 2) || 'INTL');
    const countryName = matched ? matched.name : titleCaseLoc;
    const regionName = matched && lower !== matched.name.toLowerCase() && lower !== matched.code.toLowerCase()
        ? titleCaseLoc
        : '';
    const displayPlace = regionName ? `${regionName}, ${countryName}` : countryName;

    const baseClauses: LegalClause[] = [
        {
            category: 'payment',
            text: `Payment is due upon completion of the agreed services in ${displayPlace} unless alternative milestone or deposit terms are expressly stated on the accepted estimate. Late balances may accrue statutory interest as permitted under local law.`,
        },
        {
            category: 'payment',
            text: `Where a booking or special-order materials deposit is specified, scheduling and material procurement begin once the deposit clears.`,
        },
        {
            category: 'scope',
            text: `Customer agrees to provide safe, unobstructed access to the service area, necessary utilities, and required site permissions. Any additional or unforeseen work outside the written scope requires written authorization before performance.`,
        },
        {
            category: 'scope',
            text: `Estimates remain valid for 30 days from issue unless otherwise specified; material availability and third-party supplier pricing are subject to verification upon acceptance.`,
        },
        {
            category: 'warranty',
            text: `Service provider warrants workmanship for the period stated on the quote (minimum statutory period required in ${displayPlace}). Manufacturer warranties govern supplied equipment and replacement parts.`,
        },
        {
            category: 'warranty',
            text: `Workmanship warranty excludes normal wear and tear, customer misuse, pre-existing system defects, or alterations performed by third parties.`,
        },
        {
            category: 'liability',
            text: `To the maximum extent permitted by applicable law in ${displayPlace}, provider liability for non-personal-injury claims is limited to the amounts paid for the affected service, excluding indirect or consequential damages.`,
        },
        {
            category: 'general',
            text: `Appointment cancellations or rescheduling requests require at least 24 hours advance notice. Force majeure events outside either party's control suspend performance without penalty.`,
        },
        {
            category: 'general',
            text: `Customer authorizes before-and-after jobsite photo documentation for quality verification, warranty records, and billing support in compliance with local privacy regulations.`,
        },
        {
            category: 'jurisdiction',
            text: `These terms are governed by the applicable laws and mandatory consumer-protection statutes of ${displayPlace}, including any statutory cooling-off or written dispute resolution notices required for residential or commercial field services.`,
        },
    ];

    return {
        countryCode,
        countryName,
        regionName,
        source: 'fallback',
        disclaimer: LEGAL_DRAFT_DISCLAIMER,
        clauses: [...caveatClauses, ...baseClauses],
    };
}

/**
 * Deterministic legal document Q&A fallback analyzing the user's current clauses, caveats, and region.
 */
export function buildLegalQueryFallback(opts: {
    jurisdictionName: string;
    question: string;
    caveats?: string;
    clauses?: Array<{ category?: string; text?: string }>;
}): Omit<LegalQueryResult, 'success'> {
    const name = opts.jurisdictionName || 'this jurisdiction';
    const qLower = (opts.question || '').toLowerCase();
    const clauses = (opts.clauses || []).filter((c) => c && c.text);
    const caveats = (opts.caveats || '').trim();

    const byCat: Record<string, string[]> = {};
    for (const c of clauses) {
        const cat = String(c.category || 'general').toLowerCase();
        if (!byCat[cat]) byCat[cat] = [];
        byCat[cat].push(String(c.text));
    }

    const lines: string[] = [];
    lines.push(`Reviewing saved document for ${name} (${clauses.length} active clause${clauses.length === 1 ? '' : 's'}):`);

    if (/payment|deposit|fee|late|invoice|cancel|cool|retract|withdraw/.test(qLower)) {
        const paymentClauses = byCat.payment || [];
        const jurClauses = byCat.jurisdiction || [];
        lines.push(`• How payment & cancellation are written: ${paymentClauses[0] || 'Standard completion/deposit payment timing applies.'}`);
        if (jurClauses.length > 0) {
            lines.push(`• Statutory cooling-off / regional rules: ${jurClauses[0]}`);
        }
        lines.push('• Practical implication: Unambiguous deposit rules reduce non-payment exposure, but in consumer contracts (especially France/EU or US home-improvement states), statutory cooling-off rights or urgent-repair waivers cannot be contracted away merely by a generic clause.');
    } else if (/liabil|warrant|risk|gap|protect|indemn|damage/.test(qLower)) {
        const wClauses = byCat.warranty || [];
        const lClauses = byCat.liability || [];
        lines.push(`• Warranty scope: ${wClauses[0] || 'Covers workmanship with exclusions for misuse or third-party work.'}`);
        lines.push(`• Liability posture: ${lClauses[0] || 'Caps damages and excludes pre-existing conditions where permitted by law.'}`);
        lines.push('• Practical implication: Liability caps protect against consequential claims, though consumer protection statutes often void blanket waivers for gross negligence, personal injury, or mandatory statutory guarantees.');
    } else {
        const sample = clauses.slice(0, 3).map((c) => `[${(c.category || 'general').toUpperCase()}] ${String(c.text).slice(0, 140)}...`);
        lines.push(`• Active document summary (${Object.keys(byCat).join(', ') || 'standard sections'}): ${sample.join(' ')}`);
        lines.push(`• Legal & operational implications for ${name}: Clauses protect your payment schedule, out-of-scope change orders, workmanship warranty boundaries, and pre-existing defect exclusions while incorporating local statutory consumer notices.`);
    }

    if (caveats) {
        lines.push(`• Custom company caveats noted: "${caveats}" — confirm with local counsel that none of your custom stipulations conflict with non-waivable statutory consumer rules in ${name}.`);
    }

    lines.push(`• Counsel checklist: Confirm local contractor license/insurance wording, mandatory rescission/mediation disclosures, and whether B2B vs residential customers require separate language in ${name}.`);

    return {
        answer: lines.join('\n\n'),
        disclaimer: LEGAL_DRAFT_DISCLAIMER,
        source: 'fallback',
    };
}

export const generateLegalTermsWithAI = functions.https.onCall(async (data, context): Promise<LegalTermsResult> => {
    // 1. Authenticate Request
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be logged in');
    }

    const { location, caveats, existingClauses, mode, companyName } = data || {};
    if (!location || typeof location !== 'string' || !location.trim()) {
        throw new functions.https.HttpsError('invalid-argument', 'Location is required');
    }

    const cleanLocation = location.trim();
    const cleanCaveats = typeof caveats === 'string' ? caveats.trim() : '';
    const existingList = Array.isArray(existingClauses)
        ? existingClauses
            .filter((c: any) => c && typeof c.text === 'string' && c.text.trim())
            .slice(0, 30)
            .map((c: any) => ({ category: c.category || 'general', text: c.text.trim() }))
        : [];

    try {
        const model = await getFlashModel();
        const prompt = `You are a legal drafting assistant specializing in field service contracting and consumer protection compliance across countries and states.
Your task is to draft or update a comprehensive, legally protective, and compliant set of Terms & Conditions (T&C) for a field service company${companyName ? ` named "${String(companyName).trim()}"` : ''} operating in: "${cleanLocation}".
${mode === 'update' ? '\nOperation mode: UPDATE EXISTING REGIONAL DOCUMENT. Preserve valid existing statutory protections below while updating clauses to reflect the company caveats and instructions.\n' : ''}
${cleanCaveats ? `\nCUSTOM COMPANY CAVEATS & LEGALESE PREFERENCES (MUST BE INCORPORATED CLEANLY INTO APPROPRIATE CLAUSES):\n"""\n${cleanCaveats}\n"""\n` : ''}
${existingList.length > 0 ? `\nCURRENT CLAUSES IN THIS REGION'S SAVED DOCUMENT:\n${JSON.stringify(existingList, null, 2)}\n` : ''}

Please generate protective terms appropriate for "${cleanLocation}" across these categories:
- payment (e.g. payment due on completion, deposits, late payment fees, card fees where allowed)
- scope (e.g. access to property, out-of-scope work requires written approval, quote validity)
- warranty (e.g. workmanship warranty duration, manufacturer parts warranty pass-through, misuse/customer-supplied exclusions)
- liability (e.g. limitation of liability capped at price paid where lawful, waiver of consequential damages, pre-existing condition exclusions)
- general (e.g. cancellation policy, force majeure, photo/video documentation consent, data/privacy notice, dispute resolution)
- jurisdiction (e.g. governing law, local consumer protection disclosures, cooling-off/right-to-cancel notices, mediation or contractor license disclosures mandatory in "${cleanLocation}")

Write the terms in the primary official language of "${cleanLocation}" (e.g., German for Germany, French for France, English for UK/Canada/USA). If the primary language is not English, provide clear bilingual clauses (local language / English).

You MUST return the output ONLY as a valid JSON object matching this exact structure:
{
  "countryCode": "Two-letter ISO country code, e.g. US, CA, GB, AU, DE, FR",
  "countryName": "English name of the country, e.g. France",
  "regionName": "Name of the state, province, or region if applicable, otherwise empty string",
  "clauses": [
    {
      "category": "payment | scope | warranty | liability | general | jurisdiction",
      "text": "Clause text..."
    }
  ]
}
Ensure there are 2 to 4 strong, practical clauses per category reflecting both local law and any custom company caveats provided.`;

        const result = await model.generateContent(prompt);
        const response = await result.response;

        if (response.usageMetadata?.totalTokenCount) {
            await logGeminiUsage(response.usageMetadata.totalTokenCount, await getLatestFlashModelName(), 'generateLegalTermsWithAI').catch(() => {});
        }

        const parsed = parseLegalTermsResponse(response.text());

        return {
            success: true,
            countryCode: parsed.countryCode,
            countryName: parsed.countryName,
            regionName: parsed.regionName,
            clauses: parsed.clauses,
            source: 'ai',
            disclaimer: LEGAL_DRAFT_DISCLAIMER,
        };
    } catch (error: any) {
        console.warn('[generateLegalTermsWithAI] Falling back to compliant jurisdiction template:', error?.message || error);
        const fallback = buildLegalTermsFallback(cleanLocation, cleanCaveats);
        return {
            success: true,
            ...fallback,
            source: 'fallback',
            disclaimer: LEGAL_DRAFT_DISCLAIMER,
        };
    }
});

/**
 * Interactive per-region legal document analyst: explains how saved clauses are written,
 * legal/business implications, caveat interactions, and counsel review items.
 */
export const queryLegalTermsWithAI = functions.https.onCall(async (data, context): Promise<LegalQueryResult> => {
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Must be logged in');
    }

    const { jurisdictionCode, jurisdictionName, question, caveats, clauses, history } = data || {};
    if (!question || typeof question !== 'string' || !question.trim()) {
        throw new functions.https.HttpsError('invalid-argument', 'Question is required');
    }

    const cleanQuestion = question.trim();
    const cleanRegionName = String(jurisdictionName || jurisdictionCode || 'Selected Region').trim();
    const cleanCaveats = typeof caveats === 'string' ? caveats.trim() : '';
    const clauseList = Array.isArray(clauses)
        ? clauses
            .filter((c: any) => c && typeof c.text === 'string' && c.text.trim())
            .slice(0, 40)
            .map((c: any) => ({ category: String(c.category || 'general'), text: String(c.text).trim() }))
        : [];
    const priorHistory = Array.isArray(history)
        ? history.slice(-6).map((h: any) => ({
            question: String(h?.question || ''),
            answer: String(h?.answer || ''),
        }))
        : [];

    try {
        const model = await getFlashModel();
        const prompt = `You are a legal operations assistant helping a field service business understand the Terms & Conditions currently configured for a specific operating region.
You are NOT giving formal legal representation — you are providing a best-effort plain-English explanation of how the document is written and its practical/legal implications so the business knows what to verify with their legal team.

REGION: ${cleanRegionName}${jurisdictionCode ? ` (Code: ${jurisdictionCode})` : ''}
COMPANY CUSTOM CAVEATS / INSTRUCTIONS FOR THIS REGION:
${cleanCaveats || '(None entered yet)'}

CURRENTLY CONFIGURED CLAUSES FOR THIS REGION:
${clauseList.length > 0 ? JSON.stringify(clauseList, null, 2) : '(System default clauses apply)'}

${priorHistory.length > 0 ? `RECENT Q&A CONTEXT:\n${JSON.stringify(priorHistory, null, 2)}\n` : ''}

USER QUESTION:
"${cleanQuestion}"

Respond clearly and concisely in structured plain text with short bullet sections:
1. How Your Document Is Written (reference the specific clauses/categories in this region's document)
2. Practical & Legal Implications (enforceability, payment/deposit flow, cooling-off/cancellation rights, liability & warranty exposure in ${cleanRegionName})
3. Items for Your Legal Counsel to Verify (exact questions or edge cases an attorney in ${cleanRegionName} should sign off on)

Keep it actionable, accurate, and grounded strictly in the configured clauses and local legal norms for ${cleanRegionName}.`;

        const result = await model.generateContent(prompt);
        const response = await result.response;

        if (response.usageMetadata?.totalTokenCount) {
            await logGeminiUsage(response.usageMetadata.totalTokenCount, await getLatestFlashModelName(), 'queryLegalTermsWithAI').catch(() => {});
        }

        const answer = (response.text() || '').trim();
        if (!answer) {
            throw new Error('Empty AI response');
        }

        return {
            success: true,
            answer,
            disclaimer: LEGAL_DRAFT_DISCLAIMER,
            source: 'ai',
        };
    } catch (error: any) {
        console.warn('[queryLegalTermsWithAI] Returning deterministic legal analysis fallback:', error?.message || error);
        const fallback = buildLegalQueryFallback({
            jurisdictionName: cleanRegionName,
            question: cleanQuestion,
            caveats: cleanCaveats,
            clauses: clauseList,
        });
        return {
            success: true,
            ...fallback,
        };
    }
});
