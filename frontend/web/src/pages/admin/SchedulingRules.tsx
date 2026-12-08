import React, { useState, useEffect } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { db } from '../../firebase';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import {
    ArrowLeft, Bell, Clock, Info, Loader2, Navigation, Package,
    Settings, Sliders, Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SchedulingMetricId } from '../../types';
import { MetricPriorityRanker, DEFAULT_METRIC_PRIORITIES } from '../../components/scheduling/MetricPriorityRanker';
import { AutomationModesPanel } from '../../components/settings/AutomationModesPanel';
import {
    SettingsBooleanSelect,
    SettingsSectionAccordion,
    SettingsSelectRow,
} from '../../components/settings/SettingsDropdownUI';
import { useOrgWorkflow } from '../../lib/workflowSettings';

type MaterialSchedulingMode = 'allow_all' | 'estimated_availability' | 'in_stock_only';
type DefaultSchedulingChannel = 'phone' | 'text' | 'email';
type DispatchMode = 'assign_and_schedule' | 'assign_only';
type JobNotifTiming = 'delayed' | 'instant' | 'manual';
type JobNotifChannel = 'customer_preference' | 'sms' | 'email' | 'phone_call' | 'all';

interface SchedulingRulesProps {
    isEmbedded?: boolean;
    highlightParam?: string | null;
}

const US_TIMEZONES = [
    { value: 'America/New_York', label: 'Eastern Time (ET) — New York' },
    { value: 'America/Chicago', label: 'Central Time (CT) — Chicago' },
    { value: 'America/Denver', label: 'Mountain Time (MT) — Denver' },
    { value: 'America/Phoenix', label: 'Mountain Time (no DST) — Phoenix' },
    { value: 'America/Los_Angeles', label: 'Pacific Time (PT) — Los Angeles' },
    { value: 'America/Anchorage', label: 'Alaska Time (AKT) — Anchorage' },
    { value: 'Pacific/Honolulu', label: 'Hawaii Time (HST) — Honolulu' },
];

const OTHER_TIMEZONES = [
    { value: 'America/Toronto', label: 'Eastern — Toronto' },
    { value: 'America/Vancouver', label: 'Pacific — Vancouver' },
    { value: 'Europe/London', label: 'GMT — London' },
    { value: 'Europe/Berlin', label: 'CET — Berlin' },
    { value: 'Asia/Tokyo', label: 'JST — Tokyo' },
    { value: 'Australia/Sydney', label: 'AEST — Sydney' },
];

const formatHour = (h: number) =>
    h === 0 ? '12:00 AM' : h < 12 ? `${h}:00 AM` : h === 12 ? '12:00 PM' : `${h - 12}:00 PM`;

const MATERIAL_LABELS: Record<MaterialSchedulingMode, string> = {
    allow_all: 'Schedule Anytime',
    estimated_availability: 'Wait for Materials',
    in_stock_only: 'In-Stock Only',
};

const PARTS_RULE_MAP: Record<MaterialSchedulingMode, 'schedule_anyway' | 'warn' | 'block'> = {
    allow_all: 'schedule_anyway',
    estimated_availability: 'warn',
    in_stock_only: 'block',
};

const CHANNEL_LABELS: Record<DefaultSchedulingChannel, string> = {
    email: 'Email',
    text: 'SMS / Text',
    phone: 'AI Phone Call',
};

export const SchedulingRules: React.FC<SchedulingRulesProps> = ({ isEmbedded, highlightParam }) => {
    const { user } = useAuth();
    const { org: liveOrg } = useOrgWorkflow();
    const orgId = user?.org_id;
    const [loading, setLoading] = useState(true);
    const [savingField, setSavingField] = useState<string | null>(null);

    // Core scheduling settings
    const [metricPriorities, setMetricPriorities] = useState<SchedulingMetricId[]>(DEFAULT_METRIC_PRIORITIES);
    const [materialSchedulingMode, setMaterialSchedulingMode] = useState<MaterialSchedulingMode>('allow_all');
    const [materialBufferDays, setMaterialBufferDays] = useState<number>(0);
    const [defaultChannel, setDefaultChannel] = useState<DefaultSchedulingChannel>('email');

    // Moved here from Rates & Taxes and Active Modules
    const [dispatchMode, setDispatchMode] = useState<DispatchMode>('assign_and_schedule');
    const [timezone, setTimezone] = useState<string>(Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York');
    const [operatingHoursStart, setOperatingHoursStart] = useState<number>(8);
    const [operatingHoursEnd, setOperatingHoursEnd] = useState<number>(17);

    // Customer Appointment Confirmations
    const [jobNotifEnabled, setJobNotifEnabled] = useState<boolean>(true);
    const [jobNotifTiming, setJobNotifTiming] = useState<JobNotifTiming>('delayed');
    const [jobNotifDelayMinutes, setJobNotifDelayMinutes] = useState<number>(30);
    const [jobNotifDefaultChannel, setJobNotifDefaultChannel] = useState<JobNotifChannel>('customer_preference');
    const [jobNotifResetOnReschedule, setJobNotifResetOnReschedule] = useState<boolean>(true);

    useEffect(() => {
        const load = async () => {
            if (!orgId) {
                setLoading(false);
                return;
            }
            try {
                const orgDoc = await getDoc(doc(db, 'organizations', orgId));
                if (orgDoc.exists()) {
                    const data = orgDoc.data();
                    setMaterialSchedulingMode(data.materialSchedulingMode || 'allow_all');
                    setDefaultChannel(data.defaultSchedulingChannel || 'email');
                    setMaterialBufferDays(data.materialBufferDays != null ? Number(data.materialBufferDays) : 0);
                    if (data.metricPriorities && Array.isArray(data.metricPriorities)) {
                        setMetricPriorities(data.metricPriorities);
                    }
                    setDispatchMode(data.settings?.dispatchMode || 'assign_and_schedule');
                    setTimezone(data.settings?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York');
                    setOperatingHoursStart(data.settings?.operatingHoursStart ?? 8);
                    setOperatingHoursEnd(data.settings?.operatingHoursEnd ?? 17);

                    const jsn = data.settings?.jobScheduledNotification;
                    setJobNotifEnabled(jsn?.enabled ?? true);
                    setJobNotifTiming(jsn?.timing || 'delayed');
                    setJobNotifDelayMinutes(jsn?.delayMinutes ?? 30);
                    setJobNotifDefaultChannel(jsn?.defaultChannel || 'customer_preference');
                    setJobNotifResetOnReschedule(jsn?.resetTimerOnReschedule ?? true);
                }
            } catch (err) {
                console.error('[SchedulingRules] Failed to load settings:', err);
                toast.error('Failed to load scheduling settings');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [orgId]);

    const patchOrg = async (fieldKey: string, payload: Record<string, any>, toastMsg: string) => {
        if (!orgId) return;
        setSavingField(fieldKey);
        try {
            await updateDoc(doc(db, 'organizations', orgId), payload);
            toast.success(toastMsg);
        } catch (err) {
            console.error(`[SchedulingRules] Failed saving ${fieldKey}:`, err);
            toast.error('Failed to save scheduling rule');
        } finally {
            setSavingField(null);
        }
    };

    const saveMetricPriorities = async (newPriorities: SchedulingMetricId[]) => {
        setMetricPriorities(newPriorities);
        await patchOrg('metricPriorities', { metricPriorities: newPriorities }, 'Scheduling metric priorities updated');
    };

    const saveMaterialMode = async (mode: MaterialSchedulingMode) => {
        setMaterialSchedulingMode(mode);
        await patchOrg(
            'materialMode',
            {
                materialSchedulingMode: mode,
                'settings.workflow.partsRule': PARTS_RULE_MAP[mode],
            },
            `Material scheduling: ${MATERIAL_LABELS[mode]}`
        );
    };

    const saveMaterialBufferDays = async (days: number) => {
        setMaterialBufferDays(days);
        await patchOrg('bufferDays', { materialBufferDays: days }, `Material buffer set to ${days} business day(s)`);
    };

    const saveChannel = async (channel: DefaultSchedulingChannel) => {
        setDefaultChannel(channel);
        await patchOrg('defaultChannel', { defaultSchedulingChannel: channel }, `Default scheduling channel: ${CHANNEL_LABELS[channel]}`);
    };

    const bufferPresets = [0, 1, 2, 3, 4, 5, 7, 10, 14];
    const bufferOptions = bufferPresets.includes(materialBufferDays)
        ? bufferPresets
        : [...bufferPresets, materialBufferDays].sort((a, b) => a - b);

    const isKnownTz = [...US_TIMEZONES, ...OTHER_TIMEZONES].some(t => t.value === timezone);

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
            </div>
        );
    }

    return (
        <div className={isEmbedded ? 'space-y-4' : 'max-w-4xl mx-auto p-6 space-y-5'}>
            {!isEmbedded && (
                <div className="flex items-center gap-4">
                    <Link
                        to="/admin/communications"
                        className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
                    >
                        <ArrowLeft className="w-5 h-5 text-gray-500" />
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
                            <div className="p-2.5 bg-gradient-to-br from-violet-100 to-indigo-100 rounded-xl">
                                <Settings className="w-6 h-6 text-violet-600" />
                            </div>
                            Scheduling Rules &amp; Hours
                        </h1>
                        <p className="text-sm text-gray-500 mt-1 ml-14">
                            Configure scheduling automation, dispatch mode, operating hours, appointment confirmations, and material rules.
                        </p>
                    </div>
                </div>
            )}

            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex gap-3 shadow-xs">
                <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                <div>
                    <h4 className="font-semibold text-indigo-900 text-sm">Scheduling Rules Hub</h4>
                    <p className="text-xs text-indigo-700 mt-1 leading-relaxed">
                        Every scheduling setting is organized into dropdown sections below and auto-saves immediately. Looking for Quotes, Jobs, or Follow-Ups automation? Visit{' '}
                        <strong>Getting Started → Workflow &amp; Automation</strong> or <strong>Operations → Job &amp; Quote Policies</strong>.
                    </p>
                </div>
            </div>

            {/* 1. Scheduling Automation */}
            <SettingsSectionAccordion
                id="sched-section-automation"
                title="1. Scheduling Automation Level"
                subtitle="Choose Fully Manual, Partially Automated, or Fully Automated for calendar booking"
                icon={<Sparkles className="w-5 h-5" />}
                iconBgClassName="bg-violet-100 text-violet-600"
                defaultOpen={true}
            >
                {orgId && (
                    <AutomationModesPanel
                        orgId={orgId}
                        orgData={liveOrg}
                        sections={['scheduling']}
                    />
                )}
            </SettingsSectionAccordion>

            {/* 2. Dispatch Mode, Working Hours & Time Zone */}
            <SettingsSectionAccordion
                id="setting-field-operatingHours"
                title="2. Dispatch Mode, Working Hours & Time Zone"
                subtitle="Set whether dispatchers or techs set visit times, plus company working shift and timezone"
                summary={`${dispatchMode === 'assign_only' ? 'Assign Only' : 'Assign & Schedule'} • ${formatHour(operatingHoursStart)}–${formatHour(operatingHoursEnd)}`}
                icon={<Clock className="w-5 h-5" />}
                iconBgClassName="bg-blue-50 text-blue-600"
                forceOpen={highlightParam === 'operatingHours' || highlightParam === 'dispatchMode'}
                highlighted={highlightParam === 'operatingHours' || highlightParam === 'dispatchMode'}
                defaultOpen={false}
            >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <SettingsSelectRow
                        id="sched-dispatch-mode"
                        label="Dispatch & Scheduling Mode"
                        value={dispatchMode}
                        disabled={savingField === 'dispatchMode'}
                        onChange={(val) => {
                            const next = val as DispatchMode;
                            setDispatchMode(next);
                            patchOrg('dispatchMode', { 'settings.dispatchMode': next }, `Dispatch mode: ${next === 'assign_only' ? 'Assign Only' : 'Assign & Schedule'}`);
                        }}
                        options={[
                            {
                                value: 'assign_and_schedule',
                                label: 'Assign & Schedule (Dispatcher sets appointment time)',
                                description: 'Dispatcher assigns techs AND sets the scheduled time. Techs see their schedule as read-only and request reschedules.',
                            },
                            {
                                value: 'assign_only',
                                label: 'Assign Only (Technician schedules own time)',
                                description: 'Dispatcher assigns a technician without locking a time. The technician schedules the visit from their dashboard.',
                            },
                        ]}
                    />

                    <SettingsSelectRow
                        id="sched-timezone"
                        label="Company Time Zone"
                        value={timezone}
                        disabled={savingField === 'timezone'}
                        onChange={(val) => {
                            setTimezone(val);
                            patchOrg('timezone', { 'settings.timezone': val }, `Time zone updated to ${val}`);
                        }}
                        help={`Browser detected: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`}
                        groups={[
                            { label: 'US Time Zones', options: US_TIMEZONES },
                            { label: 'International', options: OTHER_TIMEZONES },
                            ...(!isKnownTz ? [{ label: 'Current', options: [{ value: timezone, label: timezone }] }] : []),
                        ]}
                    />

                    <SettingsSelectRow
                        id="sched-hours-start"
                        label="Workday Start Time"
                        value={String(operatingHoursStart)}
                        disabled={savingField === 'operatingHoursStart'}
                        onChange={(val) => {
                            const hr = parseInt(val, 10);
                            setOperatingHoursStart(hr);
                            const payload: Record<string, any> = { 'settings.operatingHoursStart': hr };
                            if (operatingHoursEnd <= hr) {
                                const nextEnd = Math.min(22, hr + 1);
                                setOperatingHoursEnd(nextEnd);
                                payload['settings.operatingHoursEnd'] = nextEnd;
                            }
                            patchOrg('operatingHoursStart', payload, `Opening hour set to ${formatHour(hr)}`);
                        }}
                        options={Array.from({ length: 18 }, (_, i) => i + 5).map(h => ({
                            value: String(h),
                            label: formatHour(h),
                        }))}
                    />

                    <SettingsSelectRow
                        id="sched-hours-end"
                        label="Workday End Time"
                        value={String(operatingHoursEnd)}
                        disabled={savingField === 'operatingHoursEnd'}
                        onChange={(val) => {
                            const hr = parseInt(val, 10);
                            setOperatingHoursEnd(hr);
                            patchOrg('operatingHoursEnd', { 'settings.operatingHoursEnd': hr }, `Closing hour set to ${formatHour(hr)}`);
                        }}
                        options={Array.from({ length: 18 }, (_, i) => i + 5).map(h => ({
                            value: String(h),
                            label: formatHour(h),
                            disabled: h <= operatingHoursStart,
                        }))}
                    />
                </div>
            </SettingsSectionAccordion>

            {/* 3. Outreach Channel & Customer Appointment Confirmations */}
            <SettingsSectionAccordion
                id="setting-field-notifications"
                title="3. Scheduling Channel & Appointment Confirmations"
                subtitle="Configure how customers are invited to pick a slot and confirmed once booked"
                summary={`Invite: ${CHANNEL_LABELS[defaultChannel]} • Confirmations: ${jobNotifEnabled ? `${jobNotifTiming}${jobNotifTiming === 'delayed' ? ` (${jobNotifDelayMinutes}m)` : ''}` : 'Off'}`}
                icon={<Bell className="w-5 h-5" />}
                iconBgClassName="bg-emerald-50 text-emerald-600"
                forceOpen={highlightParam === 'jobNotifEnabled' || highlightParam === 'sms'}
                highlighted={highlightParam === 'jobNotifEnabled'}
                defaultOpen={false}
            >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <SettingsSelectRow
                        id="sched-default-channel"
                        label="Post-Quote Scheduling Invitation Channel"
                        value={defaultChannel}
                        disabled={savingField === 'defaultChannel'}
                        onChange={(val) => saveChannel(val as DefaultSchedulingChannel)}
                        options={[
                            {
                                value: 'email',
                                label: 'Email — Send scheduling link via email',
                                description: 'Used when a customer needs to choose or confirm a slot after approving a quote.',
                            },
                            {
                                value: 'text',
                                label: 'SMS / Text — Send scheduling options via text',
                                description: 'Sends two-way SMS scheduling prompts straight to the customer’s mobile phone.',
                            },
                            {
                                value: 'phone',
                                label: 'AI Phone Call — AI calls customer to schedule',
                                description: 'Outbound AI receptionist calls the customer to agree on an appointment window.',
                            },
                        ]}
                    />

                    <SettingsBooleanSelect
                        id="sched-job-notif-enabled"
                        label="Customer Appointment Confirmations"
                        value={jobNotifEnabled}
                        disabled={savingField === 'jobNotifEnabled'}
                        onChange={(next) => {
                            setJobNotifEnabled(next);
                            patchOrg(
                                'jobNotifEnabled',
                                {
                                    'settings.jobScheduledNotification.enabled': next,
                                    'settings.workflow.notifyCustomerOnSchedule': next,
                                },
                                `Appointment confirmations ${next ? 'enabled' : 'disabled'}`
                            );
                        }}
                        trueLabel="Enabled — Notify customer when job is scheduled"
                        falseLabel="Disabled — Do not auto-notify on booking"
                        trueDescription="Automatically notifies the customer once the job is scheduled and assigned to a tech."
                        falseDescription="No automated appointment confirmation message is sent when dropping jobs onto the calendar."
                    />
                </div>

                {jobNotifEnabled && (
                    <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4">
                        <SettingsSelectRow
                            id="sched-notif-timing"
                            label="Confirmation Timing"
                            value={jobNotifTiming}
                            disabled={savingField === 'jobNotifTiming'}
                            onChange={(val) => {
                                const next = val as JobNotifTiming;
                                setJobNotifTiming(next);
                                patchOrg('jobNotifTiming', { 'settings.jobScheduledNotification.timing': next }, `Notification timing: ${next}`);
                            }}
                            options={[
                                {
                                    value: 'delayed',
                                    label: 'Delayed Buffer (Allows dispatch adjustments)',
                                    description: `Waits ${jobNotifDelayMinutes} minutes before sending so dispatchers can adjust tech/time.`,
                                },
                                {
                                    value: 'instant',
                                    label: 'Instant (Send immediately on schedule)',
                                    description: 'Dispatches confirmation as soon as the job is scheduled.',
                                },
                                {
                                    value: 'manual',
                                    label: 'Manual (Dispatcher sends on demand)',
                                    description: 'Holds auto-send until staff triggers confirmation manually.',
                                },
                            ]}
                        />

                        {jobNotifTiming === 'delayed' && (
                            <SettingsSelectRow
                                id="sched-notif-delay"
                                label="Schedule Grace Period"
                                value={String(jobNotifDelayMinutes)}
                                disabled={savingField === 'jobNotifDelayMinutes'}
                                onChange={(val) => {
                                    const mins = Number(val);
                                    setJobNotifDelayMinutes(mins);
                                    patchOrg('jobNotifDelayMinutes', { 'settings.jobScheduledNotification.delayMinutes': mins }, `Grace period set to ${mins} minutes`);
                                }}
                                options={[
                                    { value: '15', label: '15 Minutes', description: 'Short buffer before notifying the customer.' },
                                    { value: '30', label: '30 Minutes (Recommended)', description: 'Gives dispatchers time to adjust routes before notifying the client.' },
                                    { value: '45', label: '45 Minutes' },
                                    { value: '60', label: '1 Hour (60 Minutes)' },
                                    { value: '120', label: '2 Hours (120 Minutes)' },
                                ]}
                            />
                        )}

                        <SettingsSelectRow
                            id="sched-notif-channel"
                            label="Confirmation Delivery Channel"
                            value={jobNotifDefaultChannel}
                            disabled={savingField === 'jobNotifDefaultChannel'}
                            onChange={(val) => {
                                const next = val as JobNotifChannel;
                                setJobNotifDefaultChannel(next);
                                patchOrg('jobNotifDefaultChannel', { 'settings.jobScheduledNotification.defaultChannel': next }, `Confirmation channel updated`);
                            }}
                            options={[
                                { value: 'customer_preference', label: 'Customer Preference (Recommended)', description: "Follows the customer's stated contact preference." },
                                { value: 'sms', label: 'SMS Text Message', description: 'Send confirmation via text message.' },
                                { value: 'email', label: 'Email Confirmation', description: 'Send branded email confirmation.' },
                                { value: 'phone_call', label: 'AI Phone Call', description: 'Automated voice call confirmation.' },
                                { value: 'all', label: 'Omni-Channel (SMS + Email)', description: 'Send both SMS and email notices.' },
                            ]}
                        />

                        {jobNotifTiming === 'delayed' && (
                            <SettingsBooleanSelect
                                id="sched-notif-reset"
                                label="Reset Grace Timer on Reschedule"
                                value={jobNotifResetOnReschedule}
                                disabled={savingField === 'jobNotifResetOnReschedule'}
                                onChange={(next) => {
                                    setJobNotifResetOnReschedule(next);
                                    patchOrg('jobNotifResetOnReschedule', { 'settings.jobScheduledNotification.resetTimerOnReschedule': next }, `Reset grace timer ${next ? 'enabled' : 'disabled'}`);
                                }}
                                trueLabel="Yes — Restart grace countdown on changes"
                                falseLabel="No — Keep original send countdown"
                                trueDescription="Resets the buffer if time or assigned technician changes during the delay window."
                                falseDescription="Original confirmation countdown runs even if updated."
                            />
                        )}
                    </div>
                )}
            </SettingsSectionAccordion>

            {/* 4. Material-Aware Scheduling & Lead Buffer */}
            <SettingsSectionAccordion
                id="sched-section-materials"
                title="4. Material-Aware Scheduling & Lead Time Buffer"
                subtitle="Control whether scheduling waits for inventory stock and vendor delivery lead times"
                summary={`${MATERIAL_LABELS[materialSchedulingMode]} • ${materialBufferDays}d buffer`}
                icon={<Package className="w-5 h-5" />}
                iconBgClassName="bg-amber-50 text-amber-600"
                defaultOpen={false}
            >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <SettingsSelectRow
                        id="sched-material-mode"
                        label="Material Availability Rule"
                        value={materialSchedulingMode}
                        disabled={savingField === 'materialMode'}
                        onChange={(val) => saveMaterialMode(val as MaterialSchedulingMode)}
                        options={[
                            {
                                value: 'allow_all',
                                label: 'Schedule Anytime (Ignore parts stock)',
                                description: 'Offer all available time slots regardless of material inventory levels.',
                            },
                            {
                                value: 'estimated_availability',
                                label: 'Wait for Materials (Use vendor delivery ETA)',
                                description: 'Only offer slots after parts are estimated to arrive based on vendor lead times.',
                            },
                            {
                                value: 'in_stock_only',
                                label: 'In-Stock Only (Hold until physically received)',
                                description: 'Block scheduling until all required materials are physically in stock.',
                            },
                        ]}
                    />

                    <SettingsSelectRow
                        id="sched-material-buffer"
                        label="Additional Receiving / Prep Buffer"
                        value={String(materialBufferDays)}
                        disabled={savingField === 'bufferDays'}
                        onChange={(val) => saveMaterialBufferDays(parseInt(val, 10) || 0)}
                        options={bufferOptions.map(days => ({
                            value: String(days),
                            label: days === 0 ? '0 Business Days (No extra buffer)' : `${days} Business Day${days === 1 ? '' : 's'} Buffer`,
                            description: 'Added onto vendor estimated delivery dates for receiving, inspection, and staging.',
                        }))}
                    />
                </div>

                <div className="bg-blue-50 rounded-xl border border-blue-100 p-3.5 text-xs text-blue-800 space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-blue-600" />
                        How Material-Aware Scheduling Works
                    </div>
                    <p>
                        When a quote is approved, inventory stock and vendor lead times are checked automatically. In <strong>Wait for Materials</strong> mode, earliest open slots start after estimated delivery plus your safety buffer. Technicians can override per job from Job Details.
                    </p>
                </div>
            </SettingsSectionAccordion>

            {/* 5. AI Scheduling Metric Priorities */}
            <SettingsSectionAccordion
                id="sched-section-priorities"
                title="5. AI Scheduling Metric Priorities"
                subtitle="Define the ranking order used by the AI scheduler to score routes and technician slots"
                summary={`#1 Priority: ${metricPriorities[0]?.replace(/_/g, ' ') || 'Shortest Drive'}`}
                icon={<Sliders className="w-5 h-5" />}
                iconBgClassName="bg-indigo-50 text-indigo-600"
                defaultOpen={false}
            >
                <MetricPriorityRanker
                    priorities={metricPriorities}
                    onChange={saveMetricPriorities}
                    compact={false}
                    showPresets={true}
                />

                <div className="flex items-start gap-2 p-3 bg-blue-50 rounded-lg border border-blue-100">
                    <Navigation className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <div className="text-xs text-blue-800 leading-relaxed">
                        <strong>Shortest Driving Route:</strong> By default, the system routes technicians to the next closest site to minimize windshield time and crisscrossing.
                    </div>
                </div>
            </SettingsSectionAccordion>
        </div>
    );
};
