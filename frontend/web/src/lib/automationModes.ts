/**
 * automationModes.ts — Separated 3-mode automation resolver (frontend copy).
 *
 * Mirrors firebase/functions/src/workflow/automationModes.ts. Keep both in sync.
 * Pure TypeScript (no Firebase SDK imports) so UI components and logic tests can share it.
 */

import type {
    AutomationLevel,
    OrgAutomationSettings,
    PartialSchedulingStyle,
    SchedulingMode,
} from '../types';

export type { AutomationLevel, OrgAutomationSettings, PartialSchedulingStyle };

const VALID_LEVELS: ReadonlySet<string> = new Set(['manual', 'partial', 'auto']);

function asLevel(val: any): AutomationLevel | undefined {
    return typeof val === 'string' && VALID_LEVELS.has(val) ? (val as AutomationLevel) : undefined;
}

export function resolveQuoteAutomation(org?: any): AutomationLevel {
    const explicit = asLevel(org?.automation?.quotes);
    if (explicit) return explicit;
    if (org?.autoApproveScheduling === true && org?.autoQuoteEnabled !== false) return 'auto';
    if (org?.autoQuoteEnabled === true) return 'partial';
    return 'manual';
}

export function resolveJobAutomation(org?: any): AutomationLevel {
    const explicit = asLevel(org?.automation?.jobs);
    if (explicit) return explicit;
    if (org?.autoApproveScheduling === true) return 'auto';
    return 'partial';
}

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

/** Build the Firestore update payload when saving any separated automation pillar. */
export function buildAutomationUpdatePayload(
    patch: Partial<OrgAutomationSettings>,
    currentOrg?: any
): Record<string, any> {
    const current = resolveAutomationSettings(currentOrg);
    const next: OrgAutomationSettings = { ...current, ...patch };
    const wfSchedulingMode: SchedulingMode = next.scheduling === 'manual'
        ? 'manual'
        : (next.scheduling === 'auto' || next.partialSchedulingStyle === 'ai_proposes')
            ? 'auto'
            : 'customer_picks';

    return {
        automation: next,
        autoQuoteEnabled: next.quotes !== 'manual',
        autoCallbackEnabled: next.scheduling === 'partial' && next.partialSchedulingStyle === 'customer_picks',
        'settings.workflow.schedulingMode': wfSchedulingMode,
        // Clear legacy catch-all override once separated pillar modes are explicitly saved
        autoApproveScheduling: false,
    };
}
