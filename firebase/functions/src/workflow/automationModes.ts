/**
 * automationModes.ts — Separated 3-mode automation resolver (server copy).
 *
 * Keep logic aligned with frontend/web/src/lib/workflowSettings.ts.
 * Four independent automation pillars, each supporting:
 *   - 'manual'  (Fully Manual)
 *   - 'partial' (Partially Automated — AI drafts/proposes, human confirms)
 *   - 'auto'    (Fully Automated — end-to-end without waiting for review)
 */

export type AutomationLevel = 'manual' | 'partial' | 'auto';
export type PartialSchedulingStyle = 'customer_picks' | 'ai_proposes';

export interface OrgAutomationSettings {
    quotes: AutomationLevel;
    jobs: AutomationLevel;
    scheduling: AutomationLevel;
    followUps: AutomationLevel;
    partialSchedulingStyle: PartialSchedulingStyle;
}

const VALID_LEVELS: ReadonlySet<string> = new Set(['manual', 'partial', 'auto']);

function asLevel(val: any): AutomationLevel | undefined {
    return typeof val === 'string' && VALID_LEVELS.has(val) ? (val as AutomationLevel) : undefined;
}

/**
 * Resolve Quotes Automation ('manual' | 'partial' | 'auto') with backward compatibility
 * for legacy `autoQuoteEnabled` / `autoApproveScheduling` flags.
 */
export function resolveQuoteAutomation(org?: any): AutomationLevel {
    const explicit = asLevel(org?.automation?.quotes);
    if (explicit) return explicit;
    if (org?.autoApproveScheduling === true && org?.autoQuoteEnabled !== false) return 'auto';
    if (org?.autoQuoteEnabled === true) return 'partial';
    return 'manual';
}

/**
 * Resolve Jobs Automation ('manual' | 'partial' | 'auto') for job intake analysis,
 * prep recommendations, and job-level auto-quoting.
 */
export function resolveJobAutomation(org?: any): AutomationLevel {
    const explicit = asLevel(org?.automation?.jobs);
    if (explicit) return explicit;
    if (org?.autoApproveScheduling === true) return 'auto';
    return 'partial';
}

/**
 * Resolve Scheduling Automation ('manual' | 'partial' | 'auto') and partial scheduling style
 * ('customer_picks' vs 'ai_proposes').
 */
export function resolveSchedulingAutomation(org?: any): {
    mode: AutomationLevel;
    partialStyle: PartialSchedulingStyle;
} {
    const explicitStyle: PartialSchedulingStyle | undefined =
        org?.automation?.partialSchedulingStyle === 'ai_proposes' || org?.automation?.partialSchedulingStyle === 'customer_picks'
            ? org.automation.partialSchedulingStyle
            : undefined;

    const savedWfMode = org?.settings?.workflow?.schedulingMode;
    const legacyCustomerPicks = savedWfMode === 'customer_picks' || org?.autoCallbackEnabled === true;
    const partialStyle: PartialSchedulingStyle = explicitStyle || (legacyCustomerPicks ? 'customer_picks' : 'ai_proposes');

    const explicit = asLevel(org?.automation?.scheduling);
    if (explicit) return { mode: explicit, partialStyle };

    if (savedWfMode === 'manual') return { mode: 'manual', partialStyle };
    if (legacyCustomerPicks) return { mode: 'partial', partialStyle: 'customer_picks' };
    if (savedWfMode === 'auto') {
        return { mode: org?.autoApproveScheduling === true ? 'auto' : 'partial', partialStyle: 'ai_proposes' };
    }
    if (org?.autoApproveScheduling === true) return { mode: 'auto', partialStyle };
    return { mode: 'manual', partialStyle };
}

/**
 * Resolve Follow-Ups & Reminders Automation ('manual' | 'partial' | 'auto').
 *   - 'manual'  → no automated reminders or follow-up rules run
 *   - 'partial' → appointment reminders run; sales follow-up sequences stay manual
 *   - 'auto'    → appointment reminders + enabled FollowUpEngine rules run automatically
 */
export function resolveFollowUpAutomation(org?: any): AutomationLevel {
    const explicit = asLevel(org?.automation?.followUps);
    if (explicit) return explicit;

    const hasActiveRules = Array.isArray(org?.settings?.followUpRules) && org.settings.followUpRules.some((r: any) => r?.enabled);
    if (hasActiveRules) return 'auto';
    if (org?.smsAutomation?.enabled === false) return 'manual';
    return 'partial';
}

export function resolveAutomationSettings(org?: any): OrgAutomationSettings {
    const sched = resolveSchedulingAutomation(org);
    return {
        quotes: resolveQuoteAutomation(org),
        jobs: resolveJobAutomation(org),
        scheduling: sched.mode,
        followUps: resolveFollowUpAutomation(org),
        partialSchedulingStyle: sched.partialStyle,
    };
}
