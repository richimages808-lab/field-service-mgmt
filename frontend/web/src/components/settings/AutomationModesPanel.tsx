import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import {
    AlertTriangle, Bell, Briefcase, CalendarCheck, FileText, Loader2, Shield, Wrench, Zap,
} from 'lucide-react';
import { db } from '../../firebase';
import {
    AutomationLevel,
    OrgAutomationSettings,
    PartialSchedulingStyle,
    buildAutomationUpdatePayload,
    resolveAutomationSettings,
} from '../../lib/automationModes';
import { SettingsSelectRow } from './SettingsDropdownUI';

export type AutomationPillarId = 'scheduling' | 'quotes' | 'jobs' | 'followUps';

interface AutomationModesPanelProps {
    orgId: string;
    orgData: any;
    sections?: AutomationPillarId[];
    onUpdated?: (next: OrgAutomationSettings) => void;
}

interface PillarOptionMeta {
    level: AutomationLevel;
    label: string;
    shortBadge: string;
    detail: string;
}

interface PillarMeta {
    id: AutomationPillarId;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accentBg: string;
    accentText: string;
    autoWarning: string;
    options: PillarOptionMeta[];
}

const PILLARS: Record<AutomationPillarId, PillarMeta> = {
    scheduling: {
        id: 'scheduling',
        title: 'Scheduling Automation',
        subtitle: 'Controls how approved jobs are placed on the calendar and confirmed with customers.',
        icon: CalendarCheck,
        accentBg: 'bg-violet-100',
        accentText: 'text-violet-600',
        autoWarning: 'Scheduling runs automatically: approved jobs assign the top-ranked technician, confirm the earliest slot, and notify the customer immediately without dispatcher confirmation.',
        options: [
            {
                level: 'manual',
                label: 'Fully Manual — Dispatcher books tech & time',
                shortBadge: 'Fully Manual',
                detail: 'Approved jobs wait in the Unscheduled queue. Staff choose the technician and time slot on the Calendar or Dispatcher Console.',
            },
            {
                level: 'partial',
                label: 'Partially Automated — Assisted / staff or customer picks',
                shortBadge: 'Partially Automated',
                detail: 'Either customers choose from offered openings, or AI proposes the best technician & time slot and waits for staff approval.',
            },
            {
                level: 'auto',
                label: 'Fully Automated — Auto-assign, book & confirm',
                shortBadge: 'Fully Automated',
                detail: 'System assigns the best skilled technician, locks the earliest open slot, and sends customer confirmation automatically.',
            },
        ],
    },
    quotes: {
        id: 'quotes',
        title: 'Quotes Automation',
        subtitle: 'Controls AI quote generation and customer delivery across Portal, AI Voice, SMS, and Email.',
        icon: FileText,
        accentBg: 'bg-purple-100',
        accentText: 'text-purple-600',
        autoWarning: 'Quotes skip dispatcher/technician review: newly generated in-scope quotes mark themselves Sent and go straight to customers (out-of-scope requests still hold).',
        options: [
            {
                level: 'manual',
                label: 'Fully Manual — Staff write and send every quote',
                shortBadge: 'Fully Manual',
                detail: 'Incoming requests create tickets only. Dispatchers or techs build, price, and send all quotes manually.',
            },
            {
                level: 'partial',
                label: 'Partially Automated — AI drafts, team reviews & sends',
                shortBadge: 'Partially Automated',
                detail: 'AI generates a Draft quote in the background and holds customer viewing ("Under Technician Review") until staff review and send.',
            },
            {
                level: 'auto',
                label: 'Fully Automated — AI builds & sends quote immediately',
                shortBadge: 'Fully Automated',
                detail: 'AI builds the quote, marks it Sent, and delivers it straight to the customer without waiting for team approval.',
            },
        ],
    },
    jobs: {
        id: 'jobs',
        title: 'Jobs Automation',
        subtitle: 'Controls AI job intake analysis, parts/duration prep, and automatic job-level quoting.',
        icon: Briefcase,
        accentBg: 'bg-blue-100',
        accentText: 'text-blue-600',
        autoWarning: 'New non-quote jobs skip manual job review: AI automatically analyzes the job, creates an approved estimate, and marks it ready for dispatch.',
        options: [
            {
                level: 'manual',
                label: 'Fully Manual — Standard manual triage (no AI job prep)',
                shortBadge: 'Fully Manual',
                detail: 'New jobs stay plain work orders without background AI analysis, parts suggestions, or job-level auto-quoting.',
            },
            {
                level: 'partial',
                label: 'Partially Automated — AI preps parts/duration, team approves',
                shortBadge: 'Partially Automated',
                detail: 'AI analyzes new jobs (parts, tools, duration, trade scope check) to assist dispatchers, while quote approval & dispatch stay manual.',
            },
            {
                level: 'auto',
                label: 'Fully Automated — AI analyzes & approves job quote',
                shortBadge: 'Fully Automated',
                detail: 'AI analyzes new jobs and automatically generates/approves in-scope job estimates ready for immediate scheduling.',
            },
        ],
    },
    followUps: {
        id: 'followUps',
        title: 'Follow-Ups & Reminders Automation',
        subtitle: 'Controls appointment reminders, unanswered quote nudges, and unpaid invoice outreach.',
        icon: Bell,
        accentBg: 'bg-emerald-100',
        accentText: 'text-emerald-600',
        autoWarning: 'All enabled Follow-Up Engine rules (unanswered quotes, unpaid invoices, review asks) and appointment reminders run automatically on schedule.',
        options: [
            {
                level: 'manual',
                label: 'Fully Manual — Staff trigger all reminders & follow-ups',
                shortBadge: 'Fully Manual',
                detail: 'Automated appointment reminders and Follow-Up Engine sequences are paused; staff contact customers manually.',
            },
            {
                level: 'partial',
                label: 'Partially Automated — Appointment reminders auto, follow-ups manual',
                shortBadge: 'Partially Automated',
                detail: 'Scheduled appointment reminders send automatically, while unanswered-quote and overdue-invoice follow-ups remain manual.',
            },
            {
                level: 'auto',
                label: 'Fully Automated — Reminders + Follow-Up Engine rules active',
                shortBadge: 'Fully Automated',
                detail: 'Both appointment reminders and enabled Follow-Up Engine campaigns send automatically.',
            },
        ],
    },
};

export const AutomationModesPanel: React.FC<AutomationModesPanelProps> = ({
    orgId,
    orgData,
    sections = ['scheduling', 'quotes', 'jobs', 'followUps'],
    onUpdated,
}) => {
    const [savingKey, setSavingKey] = useState<string | null>(null);
    const resolved = resolveAutomationSettings(orgData);

    const applyUpdate = async (patch: Partial<OrgAutomationSettings>, key: string, toastMsg: string) => {
        if (!orgId) return;
        setSavingKey(key);
        try {
            const payload = buildAutomationUpdatePayload(patch, orgData);
            await updateDoc(doc(db, 'organizations', orgId), payload);
            onUpdated?.(payload.automation as OrgAutomationSettings);
            toast.success(toastMsg);
        } catch (err) {
            console.error('[AutomationModesPanel] Failed to update:', err);
            toast.error('Failed to update automation mode');
        } finally {
            setSavingKey(null);
        }
    };

    const badgeStyle = (level: AutomationLevel) => {
        if (level === 'manual') return 'bg-slate-100 text-slate-700 border-slate-200';
        if (level === 'partial') return 'bg-blue-50 text-blue-700 border-blue-200';
        return 'bg-amber-50 text-amber-800 border-amber-200';
    };

    const levelIcon = (level: AutomationLevel) => {
        if (level === 'manual') return <Wrench className="w-3 h-3 text-slate-600" />;
        if (level === 'partial') return <Shield className="w-3 h-3 text-blue-600" />;
        return <Zap className="w-3 h-3 text-amber-600" />;
    };

    return (
        <div className="space-y-4">
            {sections.map((sectionId) => {
                const meta = PILLARS[sectionId];
                const Icon = meta.icon;
                const activeMode = resolved[sectionId];
                const activeMeta = meta.options.find(o => o.level === activeMode) || meta.options[0];
                const isSavingSection = savingKey?.startsWith(sectionId);

                return (
                    <div key={sectionId} className="bg-slate-50/60 rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3">
                                <div className={`p-2.5 rounded-xl shrink-0 ${meta.accentBg}`}>
                                    <Icon className={`w-5 h-5 ${meta.accentText}`} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h3 className="text-sm font-bold text-slate-900">{meta.title}</h3>
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-full border ${badgeStyle(activeMode)}`}>
                                            {levelIcon(activeMode)}
                                            {activeMeta.shortBadge}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-0.5">{meta.subtitle}</p>
                                </div>
                            </div>
                            {isSavingSection && <Loader2 className="w-4 h-4 animate-spin text-slate-400 shrink-0 mt-1" />}
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                            <SettingsSelectRow
                                id={`automation-select-${sectionId}`}
                                label="Automation Level"
                                value={activeMode}
                                disabled={!!savingKey}
                                onChange={(val) => {
                                    const nextLevel = val as AutomationLevel;
                                    const picked = meta.options.find(o => o.level === nextLevel);
                                    applyUpdate(
                                        { [sectionId]: nextLevel } as Partial<OrgAutomationSettings>,
                                        `${sectionId}-${nextLevel}`,
                                        `${meta.title}: ${picked?.shortBadge || nextLevel}`
                                    );
                                }}
                                options={meta.options.map(opt => ({
                                    value: opt.level,
                                    label: opt.label,
                                    description: opt.detail,
                                }))}
                            />

                            {sectionId === 'scheduling' && activeMode === 'partial' && (
                                <SettingsSelectRow
                                    id="automation-select-partialSchedulingStyle"
                                    label="Partially Automated Behavior"
                                    value={resolved.partialSchedulingStyle}
                                    disabled={!!savingKey}
                                    onChange={(val) => {
                                        const style = val as PartialSchedulingStyle;
                                        applyUpdate(
                                            { scheduling: 'partial', partialSchedulingStyle: style },
                                            `scheduling-style-${style}`,
                                            style === 'customer_picks'
                                                ? 'Partial scheduling: Customer Picks Preferred Time'
                                                : 'Partial scheduling: AI Proposes Slot for Staff Approval'
                                        );
                                    }}
                                    options={[
                                        {
                                            value: 'customer_picks',
                                            label: 'Customer Picks Preferred Time (Text / Email / Voice)',
                                            description: 'Reaches out via your Default Scheduling Channel (Email, SMS, or AI Voice) so the customer picks an available window.',
                                        },
                                        {
                                            value: 'ai_proposes',
                                            label: 'AI Proposes Best Tech & Slot for Staff Approval',
                                            description: 'Assigns a tentative technician and time window on the calendar and holds customer confirmation until staff confirms.',
                                        },
                                    ]}
                                />
                            )}
                        </div>

                        {activeMode === 'auto' && (
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2.5 text-xs text-amber-900">
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <p className="leading-relaxed">
                                    <strong>Fully Automated Active:</strong> {meta.autoWarning}
                                </p>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
};
