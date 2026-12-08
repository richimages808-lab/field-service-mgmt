/**
 * WorkflowSetup — "How do you run your jobs?"
 *
 * Organized into clean collapsible dropdown sections with select controls.
 * Saved to organizations/{id}.settings.workflow + separated automation modes.
 */
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Briefcase, DollarSign, PackageCheck, Save, Sparkles, Users } from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { useOrgWorkflow, saveWorkflow, defaultsForTeamType, WORKFLOW_LABELS } from '../../lib/workflowSettings';
import { AutomationModesPanel } from './AutomationModesPanel';
import { SettingsBooleanSelect, SettingsSectionAccordion, SettingsSelectRow } from './SettingsDropdownUI';
import type { OrgWorkflowSettings, TeamType, BillingMode, PartsRule } from '../../types';

export const WorkflowSetup: React.FC = () => {
    const { user } = useAuth() as any;
    const { workflow, org, loading } = useOrgWorkflow();
    const [wf, setWf] = useState<OrgWorkflowSettings>(workflow);
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!dirty) setWf(workflow);
    }, [loading, JSON.stringify(workflow)]); // eslint-disable-line react-hooks/exhaustive-deps

    const update = (patch: Partial<OrgWorkflowSettings>) => {
        setWf(w => ({ ...w, ...patch }));
        setDirty(true);
    };

    const pickTeam = (teamType: TeamType) => {
        setWf(w => ({
            ...w,
            ...defaultsForTeamType(teamType),
            teamType,
            schedulingMode: w.schedulingMode,
            defaultLaborRate: w.defaultLaborRate,
            defaultMaterialMarkup: w.defaultMaterialMarkup,
        }));
        setDirty(true);
    };

    const handleSave = async () => {
        if (!user?.org_id) return;
        setSaving(true);
        try {
            await saveWorkflow(user.org_id, wf, { syncSchedulingAutomation: false });
            setDirty(false);
            toast.success('Workflow settings saved');
        } catch (e: any) {
            console.error(e);
            toast.error('Could not save: ' + (e?.message || 'unknown error'));
        } finally {
            setSaving(false);
        }
    };

    const isSolo = wf.teamType === 'solo';

    const billingSummary =
        wf.billingMode === 'fixed'
            ? 'Fixed-price quotes'
            : `${WORKFLOW_LABELS.billingMode[wf.billingMode]} ($${wf.defaultLaborRate}/hr, ${wf.defaultMaterialMarkup}% markup)`;

    const partsSummary = `${WORKFLOW_LABELS.partsRule[wf.partsRule]} • ${wf.notifyCustomerOnSchedule ? 'Customer notices On' : 'Customer notices Off'}`;

    return (
        <div className="space-y-4" id="workflow-setup">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl p-5 text-white shadow-sm">
                <h2 className="text-lg font-bold">Workflow &amp; Automation Setup</h2>
                <p className="text-sm text-blue-100 mt-1">
                    Configure your team structure, billing style, parts gate, and independent automation levels for every stage of your business.
                </p>
                {!workflow.configured && (
                    <p className="mt-2 inline-block text-xs bg-white/20 rounded-full px-3 py-1">
                        Not set up yet — currently using defaults for {WORKFLOW_LABELS.teamType[workflow.teamType].toLowerCase()}.
                    </p>
                )}
            </div>

            {/* Section 1: Team & Field Operations */}
            <SettingsSectionAccordion
                id="wf-section-team"
                title="1. Team & Field Operations"
                subtitle="Choose who runs and fulfills jobs across your company"
                summary={WORKFLOW_LABELS.teamType[wf.teamType]}
                icon={<Users className="w-5 h-5" />}
                iconBgClassName="bg-blue-50 text-blue-600"
                defaultOpen={true}
            >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <SettingsSelectRow
                        id="wf-team-type"
                        label="Who does the work?"
                        value={wf.teamType}
                        onChange={(val) => pickTeam(val as TeamType)}
                        options={[
                            {
                                value: 'solo',
                                label: 'Just me (Solo operator)',
                                description: 'I quote, schedule, and complete the work myself. Selecting this updates recommended defaults below.',
                            },
                            {
                                value: 'small_team',
                                label: 'Small team (2–10 techs)',
                                description: 'Someone assigns jobs across a small crew of technicians.',
                            },
                            {
                                value: 'company',
                                label: 'Company (Office staff / dispatcher)',
                                description: 'Dedicated dispatcher or office team manages the board, job prep, and tech assignments.',
                            },
                        ]}
                    />

                    <SettingsBooleanSelect
                        id="wf-prep"
                        label="Pack parts & tools before departure (Job Prep)?"
                        value={wf.prepEnabled}
                        onChange={(v) => update({ prepEnabled: v })}
                        trueLabel="Yes — Enable Job Prep checklist"
                        falseLabel="No — Techs grab what they need"
                        trueDescription="Turns on pre-dispatch warehouse/parts kitting checklist."
                        falseDescription="Skips the Job Prep staging step before dispatch."
                    />

                    {!isSolo && (
                        <SettingsBooleanSelect
                            id="wf-dispatch-ack"
                            label="Require technician job acceptance?"
                            value={wf.requireDispatchAck}
                            onChange={(v) => update({ requireDispatchAck: v })}
                            trueLabel="Yes — Techs tap “Accept” on dispatched jobs"
                            falseLabel="No — Jobs dispatch without tap confirmation"
                            trueDescription="Highlights unconfirmed jobs on the Dispatcher Console until the tech accepts."
                            falseDescription="Dispatched jobs go straight to active without waiting on tech acknowledgement."
                        />
                    )}
                </div>

                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
                    <strong>Active workflow sequence:</strong>{' '}
                    {isSolo
                        ? 'Quote → Approved → Schedule → Start job → Complete → Invoice'
                        : `Quote → Approved → Schedule → Dispatch${wf.requireDispatchAck ? ' → Tech accepts' : ''} → En route → Complete → Invoice`}
                    {wf.prepEnabled ? ' (includes Job Prep before dispatch)' : ''}
                </div>
            </SettingsSectionAccordion>

            {/* Section 2: Billing & Pricing Defaults */}
            <SettingsSectionAccordion
                id="wf-section-billing"
                title="2. Pricing & Billing Model"
                subtitle="How quotes and completed jobs are billed by default"
                summary={billingSummary}
                icon={<DollarSign className="w-5 h-5" />}
                iconBgClassName="bg-emerald-50 text-emerald-600"
                defaultOpen={false}
            >
                <SettingsSelectRow
                    id="wf-billing"
                    label="How do you charge customers?"
                    value={wf.billingMode}
                    onChange={(v) => update({ billingMode: v as BillingMode })}
                    options={[
                        {
                            value: 'fixed',
                            label: 'Fixed-price quotes',
                            description: 'Customer approves one guaranteed upfront total.',
                        },
                        {
                            value: 'time_and_materials',
                            label: 'Time & materials',
                            description: 'Billed from actual hourly labor rate plus parts markup.',
                        },
                        {
                            value: 'per_job',
                            label: 'Choose on each job',
                            description: 'Pick Fixed Price or Time & Materials individually when creating a quote.',
                        },
                    ]}
                />

                {wf.billingMode !== 'fixed' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                        <label className="block text-xs font-semibold text-slate-700">
                            Default hourly labor rate ($)
                            <input
                                id="wf-labor-rate"
                                type="number"
                                min={0}
                                value={wf.defaultLaborRate}
                                onChange={e => update({ defaultLaborRate: Number(e.target.value) || 0 })}
                                className="mt-1.5 block w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-blue-500"
                            />
                        </label>
                        <label className="block text-xs font-semibold text-slate-700">
                            Default materials markup (%)
                            <input
                                id="wf-markup"
                                type="number"
                                min={0}
                                value={wf.defaultMaterialMarkup}
                                onChange={e => update({ defaultMaterialMarkup: Number(e.target.value) || 0 })}
                                className="mt-1.5 block w-full border border-slate-300 rounded-xl px-3 py-2 text-sm font-medium focus:ring-2 focus:ring-blue-500"
                            />
                        </label>
                    </div>
                )}
            </SettingsSectionAccordion>

            {/* Section 3: Parts Hold & Customer Booking Notifications */}
            <SettingsSectionAccordion
                id="wf-section-parts"
                title="3. Parts Gate & Booking Notifications"
                subtitle="Control backordered material checks and automated customer booking notices"
                summary={partsSummary}
                icon={<PackageCheck className="w-5 h-5" />}
                iconBgClassName="bg-amber-50 text-amber-600"
                defaultOpen={false}
            >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <SettingsSelectRow
                        id="wf-parts"
                        label="If parts aren't in stock yet, can the job be scheduled?"
                        value={wf.partsRule}
                        onChange={(v) => update({ partsRule: v as PartsRule })}
                        options={[
                            {
                                value: 'schedule_anyway',
                                label: 'Yes — Schedule anyway',
                                description: 'Offer all available time slots regardless of warehouse stock levels.',
                            },
                            {
                                value: 'warn',
                                label: 'Yes — Warn me & align to vendor delivery ETA',
                                description: 'Only offer slots after estimated parts arrival dates based on vendor lead times.',
                            },
                            {
                                value: 'block',
                                label: 'No — Hold scheduling until parts are in stock',
                                description: 'Block scheduling until required parts are physically received in inventory.',
                            },
                        ]}
                    />

                    <SettingsBooleanSelect
                        id="wf-notify"
                        label="Notify customer when appointment is booked?"
                        value={wf.notifyCustomerOnSchedule}
                        onChange={(v) => update({ notifyCustomerOnSchedule: v })}
                        trueLabel="Enabled — Send booking text/email confirmation"
                        falseLabel="Disabled — Notify customers manually"
                        trueDescription="Triggers your Appointment Confirmation delivery rules in Scheduling Rules."
                        falseDescription="No automatic SMS/email confirmation is sent when slots are booked."
                    />
                </div>
            </SettingsSectionAccordion>

            {/* Sticky / Inline Save Bar for Sections 1-3 */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-xl border border-slate-200 px-5 py-3">
                <p className="text-xs text-slate-600">
                    {dirty
                        ? 'You have unsaved changes in Sections 1–3 above.'
                        : workflow.configured
                            ? 'Workflow settings are saved.'
                            : 'Save Sections 1–3 to finish setting up your workflow.'}
                </p>
                <button
                    id="wf-save"
                    type="button"
                    onClick={handleSave}
                    disabled={saving || (!dirty && workflow.configured)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer transition-colors"
                >
                    <Save className="w-4 h-4" />
                    {saving ? 'Saving…' : workflow.configured ? 'Save Workflow Changes' : 'Save My Workflow'}
                </button>
            </div>

            {/* Section 4: Separated Pipeline Automation Controls */}
            {user?.org_id && org && (
                <SettingsSectionAccordion
                    id="wf-section-automation"
                    title="4. Automation Levels by Area (Auto-Saves)"
                    subtitle="Set Fully Manual, Partially Automated, or Fully Automated independently for Scheduling, Quotes, Jobs, and Follow-Ups"
                    icon={<Sparkles className="w-5 h-5" />}
                    iconBgClassName="bg-violet-50 text-violet-600"
                    defaultOpen={true}
                >
                    <AutomationModesPanel
                        orgId={user.org_id}
                        orgData={org}
                        sections={['scheduling', 'quotes', 'jobs', 'followUps']}
                    />
                </SettingsSectionAccordion>
            )}
        </div>
    );
};
