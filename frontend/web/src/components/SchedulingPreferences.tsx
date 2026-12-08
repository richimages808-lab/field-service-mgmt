import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../auth/AuthProvider';
import { SchedulingPreferences as PrefsType } from '../types';
import { Settings, Clock, Coffee, Package, MapPin, Zap, Users, Save, RotateCcw, Sliders, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { MetricPriorityRanker, DEFAULT_METRIC_PRIORITIES, METRIC_DEFINITIONS } from './scheduling/MetricPriorityRanker';
import {
    SettingsSectionAccordion,
    SettingsSelectRow,
    SettingsBooleanSelect,
} from './settings/SettingsDropdownUI';

const DEFAULT_PREFERENCES: PrefsType = {
    workStartTime: '08:00',
    workEndTime: '17:00',
    maxDailyHours: 8,
    maxDailyDriveTime: 180,
    workDays: [1, 2, 3, 4, 5], // Monday-Friday

    lunchBreak: {
        enabled: true,
        startTime: '12:00',
        duration: 30,
        flexible: true,
    },
    morningBreak: {
        enabled: true,
        preferredTime: '10:00',
        duration: 15,
    },
    afternoonBreak: {
        enabled: true,
        preferredTime: '15:00',
        duration: 15,
    },

    partsPickup: {
        enabled: true,
        strategy: 'enroute',
        maxDetourMinutes: 15,
    },

    routePreferences: {
        minimizeDriving: true,
        clusterJobs: true,
        avoidRushHour: true,
        preferredStartLocation: 'home',
    },

    jobPreferences: {
        bufferBetweenJobs: 10,
        preferComplexJobsEarly: true,
        maxJobsPerDay: 6,
        allowBackToBack: false,
    },

    customerPreferences: {
        respectTimeWindows: true,
        callAheadBuffer: 15,
        allowEarlyArrivals: false,
    },

    metricPriorities: DEFAULT_METRIC_PRIORITIES,

    advanced: {
        considerTraffic: true,
        weatherAware: false,
        priorityWeighting: 70,
    },
};

export const SchedulingPreferencesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const { user } = useAuth();
    const [prefs, setPrefs] = useState<PrefsType>(DEFAULT_PREFERENCES);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        loadPreferences();
    }, [user]);

    const loadPreferences = async () => {
        if (!user?.uid) return;

        try {
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (userDoc.exists() && userDoc.data().schedulingPreferences) {
                setPrefs({ ...DEFAULT_PREFERENCES, ...userDoc.data().schedulingPreferences });
            }
        } catch (error) {
            console.error('Failed to load preferences:', error);
            toast.error('Failed to load preferences');
        } finally {
            setLoading(false);
        }
    };

    const savePreferences = async () => {
        if (!user?.uid) return;

        setSaving(true);
        try {
            await setDoc(
                doc(db, 'users', user.uid),
                { schedulingPreferences: prefs },
                { merge: true }
            );
            toast.success('Preferences saved successfully!');
        } catch (error) {
            console.error('Failed to save preferences:', error);
            toast.error('Failed to save preferences');
        } finally {
            setSaving(false);
        }
    };

    const resetToDefaults = () => {
        if (confirm('Reset all preferences to defaults?')) {
            setPrefs(DEFAULT_PREFERENCES);
            toast.success('Reset to defaults');
        }
    };

    const updatePrefs = (path: string[], value: any) => {
        setPrefs(current => {
            const newPrefs = { ...current };
            let obj: any = newPrefs;
            for (let i = 0; i < path.length - 1; i++) {
                obj = obj[path[i]];
            }
            obj[path[path.length - 1]] = value;
            return newPrefs;
        });
    };

    if (loading) {
        return (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg p-8">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-violet-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600">Loading preferences...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="p-6 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <Settings className="text-violet-600" size={28} />
                            <div>
                                <h2 className="text-2xl font-bold text-gray-900">Scheduling Preferences</h2>
                                <p className="text-sm text-gray-600 mt-1">
                                    Customize how the AI optimizer schedules your jobs
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-gray-400 hover:text-gray-600 text-2xl"
                        >
                            ×
                        </button>
                    </div>

                    {/* Header Note */}
                    <p className="text-xs text-gray-500 mt-3">
                        Expand any section dropdown below to configure work hours, breaks, parts logistics, route behavior, and AI priorities.
                    </p>
                </div>

                {/* Content — Collapsible Dropdown Sections */}
                <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-gray-50/40">
                    {/* 1. Work Schedule */}
                    <SettingsSectionAccordion
                        id="pref-section-schedule"
                        title="1. Work Schedule & Hours"
                        subtitle="Daily start/end times, max work/drive hours, and active work days."
                        icon={<Clock className="w-4 h-4" />}
                        summary={`${prefs.workStartTime}–${prefs.workEndTime} · ${prefs.workDays.length} days`}
                        defaultOpen={true}
                    >
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <InputGroup
                                    label="Work Start Time"
                                    type="time"
                                    value={prefs.workStartTime}
                                    onChange={(e) => updatePrefs(['workStartTime'], e.target.value)}
                                    help="When does your workday typically start?"
                                />

                                <InputGroup
                                    label="Work End Time"
                                    type="time"
                                    value={prefs.workEndTime}
                                    onChange={(e) => updatePrefs(['workEndTime'], e.target.value)}
                                    help="When does your workday typically end?"
                                />

                                <InputGroup
                                    label="Max Daily Work Hours"
                                    type="number"
                                    min={4}
                                    max={12}
                                    value={prefs.maxDailyHours}
                                    onChange={(e) => updatePrefs(['maxDailyHours'], parseInt(e.target.value))}
                                    help="Maximum hours you want to work per day (including breaks)"
                                />

                                <InputGroup
                                    label="Max Daily Drive Time (minutes)"
                                    type="number"
                                    min={60}
                                    max={360}
                                    step={30}
                                    value={prefs.maxDailyDriveTime}
                                    onChange={(e) => updatePrefs(['maxDailyDriveTime'], parseInt(e.target.value))}
                                    help="Maximum time spent driving per day"
                                />
                            </div>

                            {/* Work Days Selector */}
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-gray-700">Work Days</label>
                                <div className="flex flex-wrap gap-2">
                                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day, index) => (
                                        <button
                                            key={index}
                                            type="button"
                                            onClick={() => {
                                                const newWorkDays = prefs.workDays.includes(index)
                                                    ? prefs.workDays.filter(d => d !== index)
                                                    : [...prefs.workDays, index].sort();
                                                updatePrefs(['workDays'], newWorkDays);
                                            }}
                                            className={`flex-1 min-w-[44px] py-2 px-3 rounded-lg font-medium text-sm transition-colors ${prefs.workDays.includes(index)
                                                    ? 'bg-blue-600 text-white hover:bg-blue-700'
                                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                                }`}
                                        >
                                            {day}
                                        </button>
                                    ))}
                                </div>
                                <p className="text-xs text-gray-500">Select which days you want to work (calendar will show only these days).</p>
                            </div>
                        </div>
                    </SettingsSectionAccordion>

                    {/* 2. AI Metric Priorities */}
                    <SettingsSectionAccordion
                        id="pref-section-priorities"
                        title="2. AI Scheduling Metric Priorities"
                        subtitle="Rank which optimization factors the auto-scheduler prioritizes first."
                        icon={<Sliders className="w-4 h-4" />}
                        summary={`${METRIC_DEFINITIONS[(prefs.metricPriorities || DEFAULT_METRIC_PRIORITIES)[0]]?.shortTitle || 'Shortest Route'} #1`}
                        defaultOpen={false}
                    >
                        <div className="space-y-4">
                            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                                <div className="flex gap-3">
                                    <Sparkles className="text-blue-600 flex-shrink-0 mt-0.5" size={20} />
                                    <div className="text-xs text-blue-900 leading-relaxed">
                                        <div className="font-bold text-sm mb-1 text-blue-950">Drag & Drop Scheduling Priorities</div>
                                        Rank which factors the auto-scheduler should prioritize when constructing your route. By default, <strong>Shortest Driving Route</strong> is ranked #1 to route you to the next closest site and minimize windshield time.
                                    </div>
                                </div>
                            </div>

                            <MetricPriorityRanker
                                priorities={prefs.metricPriorities || DEFAULT_METRIC_PRIORITIES}
                                onChange={(newPriorities) => updatePrefs(['metricPriorities'], newPriorities)}
                                showPresets={true}
                            />
                        </div>
                    </SettingsSectionAccordion>

                    {/* 3. Break Preferences */}
                    <SettingsSectionAccordion
                        id="pref-section-breaks"
                        title="3. Break Preferences"
                        subtitle="Configure daily lunch, morning, and afternoon breaks."
                        icon={<Coffee className="w-4 h-4" />}
                        summary={[
                            prefs.lunchBreak.enabled ? `Lunch ${prefs.lunchBreak.duration}m` : 'No Lunch',
                            prefs.morningBreak.enabled ? 'AM' : '',
                            prefs.afternoonBreak.enabled ? 'PM' : '',
                        ].filter(Boolean).join(' · ')}
                        defaultOpen={false}
                    >
                        <div className="space-y-4">
                            {/* Lunch Break */}
                            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-3">
                                <SettingsBooleanSelect
                                    id="pref-lunch-enabled"
                                    label="Lunch Break"
                                    value={prefs.lunchBreak.enabled}
                                    onChange={(val) => updatePrefs(['lunchBreak', 'enabled'], val)}
                                    trueLabel="Enabled — Auto-schedule daily lunch break"
                                    falseLabel="Disabled — Do not reserve lunch block"
                                />

                                {prefs.lunchBreak.enabled && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                                        <InputGroup
                                            label="Preferred Start Time"
                                            type="time"
                                            value={prefs.lunchBreak.startTime}
                                            onChange={(e) => updatePrefs(['lunchBreak', 'startTime'], e.target.value)}
                                        />

                                        <InputGroup
                                            label="Duration (minutes)"
                                            type="number"
                                            min={15}
                                            max={90}
                                            step={15}
                                            value={prefs.lunchBreak.duration}
                                            onChange={(e) => updatePrefs(['lunchBreak', 'duration'], parseInt(e.target.value))}
                                        />

                                        <div className="sm:col-span-2">
                                            <SettingsBooleanSelect
                                                id="pref-lunch-flexible"
                                                label="Lunch Timing Flexibility"
                                                value={prefs.lunchBreak.flexible}
                                                onChange={(val) => updatePrefs(['lunchBreak', 'flexible'], val)}
                                                trueLabel="Flexible — AI can shift lunch slightly for cleaner routing"
                                                falseLabel="Fixed — Keep lunch at exact preferred start time"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Morning Break */}
                            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-3">
                                <SettingsBooleanSelect
                                    id="pref-morning-break-enabled"
                                    label="Morning Break"
                                    value={prefs.morningBreak.enabled}
                                    onChange={(val) => updatePrefs(['morningBreak', 'enabled'], val)}
                                    trueLabel="Enabled — Schedule a morning coffee break"
                                    falseLabel="Disabled — No morning break"
                                />

                                {prefs.morningBreak.enabled && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                                        <InputGroup
                                            label="Preferred Time"
                                            type="time"
                                            value={prefs.morningBreak.preferredTime}
                                            onChange={(e) => updatePrefs(['morningBreak', 'preferredTime'], e.target.value)}
                                        />

                                        <InputGroup
                                            label="Duration (minutes)"
                                            type="number"
                                            min={5}
                                            max={30}
                                            step={5}
                                            value={prefs.morningBreak.duration}
                                            onChange={(e) => updatePrefs(['morningBreak', 'duration'], parseInt(e.target.value))}
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Afternoon Break */}
                            <div className="bg-gray-50 rounded-xl p-4 border border-gray-200 space-y-3">
                                <SettingsBooleanSelect
                                    id="pref-afternoon-break-enabled"
                                    label="Afternoon Break"
                                    value={prefs.afternoonBreak.enabled}
                                    onChange={(val) => updatePrefs(['afternoonBreak', 'enabled'], val)}
                                    trueLabel="Enabled — Schedule an afternoon break"
                                    falseLabel="Disabled — No afternoon break"
                                />

                                {prefs.afternoonBreak.enabled && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                                        <InputGroup
                                            label="Preferred Time"
                                            type="time"
                                            value={prefs.afternoonBreak.preferredTime}
                                            onChange={(e) => updatePrefs(['afternoonBreak', 'preferredTime'], e.target.value)}
                                        />

                                        <InputGroup
                                            label="Duration (minutes)"
                                            type="number"
                                            min={5}
                                            max={30}
                                            step={5}
                                            value={prefs.afternoonBreak.duration}
                                            onChange={(e) => updatePrefs(['afternoonBreak', 'duration'], parseInt(e.target.value))}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    </SettingsSectionAccordion>

                    {/* 4. Parts Pickup Strategy */}
                    <SettingsSectionAccordion
                        id="pref-section-parts"
                        title="4. Parts Pickup Strategy"
                        subtitle="Control automatic supply house stops and detour limits."
                        icon={<Package className="w-4 h-4" />}
                        summary={prefs.partsPickup.enabled ? `Strategy: ${prefs.partsPickup.strategy}` : 'Disabled'}
                        defaultOpen={false}
                    >
                        <div className="space-y-4">
                            <SettingsBooleanSelect
                                id="pref-parts-pickup-enabled"
                                label="Auto-Schedule Parts Pickup"
                                value={prefs.partsPickup.enabled}
                                onChange={(val) => updatePrefs(['partsPickup', 'enabled'], val)}
                                trueLabel="Enabled — Automatically add parts store stops when jobs need parts"
                                falseLabel="Disabled — Manage parts pickups manually"
                            />

                            {prefs.partsPickup.enabled && (
                                <>
                                    <SettingsSelectRow
                                        id="pref-parts-strategy"
                                        label="Pickup Strategy"
                                        value={prefs.partsPickup.strategy}
                                        onChange={(val) => updatePrefs(['partsPickup', 'strategy'], val)}
                                        options={[
                                            { value: 'morning', label: 'First Thing in Morning', description: 'Pick up all parts before starting jobs (one trip)' },
                                            { value: 'enroute', label: 'En Route (Minimal Detour)', description: 'Pick up parts on the way to jobs that need them' },
                                            { value: 'asneeded', label: 'As Needed (Just-in-Time)', description: 'Pick up parts right before jobs that require them' },
                                            { value: 'endofday', label: 'End of Day (Prep Tomorrow)', description: 'Pick up parts for tomorrow at end of today' },
                                        ]}
                                    />

                                    {prefs.partsPickup.strategy === 'enroute' && (
                                        <InputGroup
                                            label="Max Detour Time (minutes)"
                                            type="number"
                                            min={5}
                                            max={30}
                                            step={5}
                                            value={prefs.partsPickup.maxDetourMinutes}
                                            onChange={(e) => updatePrefs(['partsPickup', 'maxDetourMinutes'], parseInt(e.target.value))}
                                            help="Maximum extra drive time allowed for en-route pickup"
                                        />
                                    )}
                                </>
                            )}
                        </div>
                    </SettingsSectionAccordion>

                    {/* 5. Route Optimization */}
                    <SettingsSectionAccordion
                        id="pref-section-route"
                        title="5. Route Optimization & Starting Location"
                        subtitle="Minimize windshield time, cluster nearby stops, and set your starting base."
                        icon={<MapPin className="w-4 h-4" />}
                        summary={`Start: ${prefs.routePreferences.preferredStartLocation}`}
                        defaultOpen={false}
                    >
                        <div className="space-y-4">
                            <SettingsBooleanSelect
                                id="pref-route-minimize"
                                label="Minimize Driving Time"
                                value={prefs.routePreferences.minimizeDriving}
                                onChange={(val) => updatePrefs(['routePreferences', 'minimizeDriving'], val)}
                                trueLabel="Enabled — Prioritize routes with less driving"
                                falseLabel="Disabled — Standard ordering"
                            />

                            <SettingsBooleanSelect
                                id="pref-route-cluster"
                                label="Cluster Nearby Jobs"
                                value={prefs.routePreferences.clusterJobs}
                                onChange={(val) => updatePrefs(['routePreferences', 'clusterJobs'], val)}
                                trueLabel="Enabled — Group jobs in the same neighborhood"
                                falseLabel="Disabled — Do not cluster strictly by geography"
                            />

                            <SettingsBooleanSelect
                                id="pref-route-rush"
                                label="Avoid Rush Hour"
                                value={prefs.routePreferences.avoidRushHour}
                                onChange={(val) => updatePrefs(['routePreferences', 'avoidRushHour'], val)}
                                trueLabel="Enabled — Schedule around peak traffic (7–9am, 4–6pm)"
                                falseLabel="Disabled — Ignore rush hour timing"
                            />

                            <SettingsSelectRow
                                id="pref-route-start-location"
                                label="Preferred Start Location"
                                value={prefs.routePreferences.preferredStartLocation}
                                onChange={(val) => updatePrefs(['routePreferences', 'preferredStartLocation'], val)}
                                options={[
                                    { value: 'home', label: 'Home Address', description: 'Start from your home location' },
                                    { value: 'office', label: 'Office / Shop', description: 'Start from company office' },
                                    { value: 'custom', label: 'Custom Location', description: 'Set a custom starting point below' },
                                ]}
                            />

                            <InputGroup
                                label="Starting Address / Home Base Address"
                                type="text"
                                value={prefs.routePreferences.startAddress || ''}
                                onChange={(e) => updatePrefs(['routePreferences', 'startAddress'], e.target.value)}
                                help="Specify the starting address for your technician's routes."
                            />
                        </div>
                    </SettingsSectionAccordion>

                    {/* 6. Job Scheduling */}
                    <SettingsSectionAccordion
                        id="pref-section-jobs"
                        title="6. Job Scheduling & Daily Limits"
                        subtitle="Buffers between jobs, daily job cap, and complexity timing."
                        icon={<Zap className="w-4 h-4" />}
                        summary={`Max ${prefs.jobPreferences.maxJobsPerDay}/day · ${prefs.jobPreferences.bufferBetweenJobs}m buffer`}
                        defaultOpen={false}
                    >
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <InputGroup
                                    label="Buffer Between Jobs (minutes)"
                                    type="number"
                                    min={0}
                                    max={60}
                                    step={5}
                                    value={prefs.jobPreferences.bufferBetweenJobs}
                                    onChange={(e) => updatePrefs(['jobPreferences', 'bufferBetweenJobs'], parseInt(e.target.value))}
                                    help="Extra time added between jobs for delays"
                                />

                                <InputGroup
                                    label="Max Jobs Per Day"
                                    type="number"
                                    min={1}
                                    max={15}
                                    value={prefs.jobPreferences.maxJobsPerDay}
                                    onChange={(e) => updatePrefs(['jobPreferences', 'maxJobsPerDay'], parseInt(e.target.value))}
                                    help="Maximum number of jobs scheduled in one day"
                                />
                            </div>

                            <SettingsBooleanSelect
                                id="pref-jobs-complex-early"
                                label="Prefer Complex Jobs Early"
                                value={prefs.jobPreferences.preferComplexJobsEarly}
                                onChange={(val) => updatePrefs(['jobPreferences', 'preferComplexJobsEarly'], val)}
                                trueLabel="Enabled — Schedule complex jobs in the morning"
                                falseLabel="Disabled — Schedule complex jobs anytime"
                            />

                            <SettingsBooleanSelect
                                id="pref-jobs-backtoback"
                                label="Allow Back-to-Back Jobs"
                                value={prefs.jobPreferences.allowBackToBack}
                                onChange={(val) => updatePrefs(['jobPreferences', 'allowBackToBack'], val)}
                                trueLabel="Allowed — Book jobs with zero gap if nearby"
                                falseLabel="Prevented — Always enforce buffer time (Recommended)"
                            />
                        </div>
                    </SettingsSectionAccordion>

                    {/* 7. Customer Preferences */}
                    <SettingsSectionAccordion
                        id="pref-section-customer"
                        title="7. Customer Arrival & Time Window Preferences"
                        subtitle="Arrival windows, early arrivals, and call-ahead reminders."
                        icon={<Users className="w-4 h-4" />}
                        summary={`Call ahead: ${prefs.customerPreferences.callAheadBuffer}m`}
                        defaultOpen={false}
                    >
                        <div className="space-y-4">
                            <SettingsBooleanSelect
                                id="pref-cust-windows"
                                label="Strictly Respect Customer Time Windows"
                                value={prefs.customerPreferences.respectTimeWindows}
                                onChange={(val) => updatePrefs(['customerPreferences', 'respectTimeWindows'], val)}
                                trueLabel="Strict — Only schedule inside customer's requested window"
                                falseLabel="Flexible — Allow best-fit slots outside window when needed"
                            />

                            <SettingsBooleanSelect
                                id="pref-cust-early"
                                label="Allow Early Arrivals"
                                value={prefs.customerPreferences.allowEarlyArrivals}
                                onChange={(val) => updatePrefs(['customerPreferences', 'allowEarlyArrivals'], val)}
                                trueLabel="Allowed — Can arrive slightly early if route is faster"
                                falseLabel="Wait Until Window — Do not schedule early arrivals"
                            />

                            <InputGroup
                                label="Call-Ahead Buffer (minutes)"
                                type="number"
                                min={0}
                                max={60}
                                step={5}
                                value={prefs.customerPreferences.callAheadBuffer}
                                onChange={(e) => updatePrefs(['customerPreferences', 'callAheadBuffer'], parseInt(e.target.value))}
                                help="Time before arrival to call customer (set to 0 to disable)"
                            />
                        </div>
                    </SettingsSectionAccordion>

                    {/* 8. Advanced Settings */}
                    <SettingsSectionAccordion
                        id="pref-section-advanced"
                        title="8. Advanced Optimizer Settings"
                        subtitle="Traffic modeling, weather awareness, and urgency weighting balance."
                        icon={<Settings className="w-4 h-4" />}
                        summary={`Weighting: ${prefs.advanced.priorityWeighting}% Priority`}
                        defaultOpen={false}
                    >
                        <div className="space-y-4">
                            <SettingsBooleanSelect
                                id="pref-adv-traffic"
                                label="Consider Traffic Patterns"
                                value={prefs.advanced.considerTraffic}
                                onChange={(val) => updatePrefs(['advanced', 'considerTraffic'], val)}
                                trueLabel="Enabled — Apply 1.5x drive time multiplier during rush hour"
                                falseLabel="Disabled — Use baseline travel time"
                            />

                            <SettingsBooleanSelect
                                id="pref-adv-weather"
                                label="Weather Aware Scheduling (Preview)"
                                value={prefs.advanced.weatherAware}
                                onChange={(val) => updatePrefs(['advanced', 'weatherAware'], val)}
                                trueLabel="Enabled — Factor weather conditions for outdoor jobs"
                                falseLabel="Disabled — Standard weather assumptions"
                            />

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Priority vs Efficiency Balance
                                </label>
                                <div className="flex items-center gap-4">
                                    <span className="text-xs text-gray-600">Efficiency</span>
                                    <input
                                        type="range"
                                        min={0}
                                        max={100}
                                        value={prefs.advanced.priorityWeighting}
                                        onChange={(e) => updatePrefs(['advanced', 'priorityWeighting'], parseInt(e.target.value))}
                                        className="flex-1"
                                    />
                                    <span className="text-xs text-gray-600">Priority</span>
                                </div>
                                <div className="text-xs text-gray-600 mt-1">
                                    Current: {prefs.advanced.priorityWeighting}% priority weighting
                                </div>
                                <p className="text-xs text-gray-500 mt-2">
                                    Higher values prioritize urgent jobs over route efficiency.
                                </p>
                            </div>
                        </div>
                    </SettingsSectionAccordion>
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
                    <button
                        onClick={resetToDefaults}
                        className="px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-lg flex items-center gap-2 transition-colors"
                    >
                        <RotateCcw size={16} />
                        Reset to Defaults
                    </button>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={onClose}
                            className="px-6 py-2 text-gray-700 hover:bg-gray-200 rounded-lg transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={savePreferences}
                            disabled={saving}
                            className="px-6 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-lg flex items-center gap-2 disabled:opacity-50 transition-colors"
                        >
                            <Save size={16} />
                            {saving ? 'Saving...' : 'Save Preferences'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Helper Components
const InputGroup: React.FC<{
    label: string;
    type?: string;
    value: string | number;
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    help?: string;
    min?: number;
    max?: number;
    step?: number;
}> = ({ label, type = 'text', value, onChange, help, min, max, step }) => (
    <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
        <input
            type={type}
            value={value}
            onChange={onChange}
            min={min}
            max={max}
            step={step}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-violet-600 focus:border-transparent bg-white text-sm"
        />
        {help && <p className="text-xs text-gray-500 mt-1">{help}</p>}
    </div>
);
