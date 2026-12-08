import React, { useState } from 'react';
import { X, Save, Clock, Coffee, Package } from 'lucide-react';

import { SchedulingSettings } from '../types';
import { SettingsSectionAccordion } from './settings/SettingsDropdownUI';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    settings: SchedulingSettings;
    onSave: (newSettings: SchedulingSettings) => void;
}

export const SchedulingSettingsModal: React.FC<Props> = ({ isOpen, onClose, settings, onSave }) => {
    const [localSettings, setLocalSettings] = useState<SchedulingSettings>(settings);

    if (!isOpen) return null;

    const handleSave = () => {
        onSave(localSettings);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md shadow-xl">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-bold text-gray-800">Scheduling Settings</h2>
                    <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
                        <X className="w-6 h-6" />
                    </button>
                </div>

                <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
                    {/* 1. Aging Thresholds */}
                    <SettingsSectionAccordion
                        id="sched-modal-aging"
                        title="1. Aging Priority Thresholds (Days)"
                        subtitle="Automatically escalate priority when jobs sit unscheduled."
                        icon={<Clock className="w-4 h-4" />}
                        summary={`${localSettings.agingThresholds.medium} / ${localSettings.agingThresholds.high} / ${localSettings.agingThresholds.critical}d`}
                        defaultOpen={true}
                    >
                        <div className="grid grid-cols-3 gap-3">
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Medium</label>
                                <input
                                    type="number"
                                    value={localSettings.agingThresholds.medium}
                                    onChange={e => setLocalSettings({
                                        ...localSettings,
                                        agingThresholds: { ...localSettings.agingThresholds, medium: parseInt(e.target.value) }
                                    })}
                                    className="w-full border rounded-lg p-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">High</label>
                                <input
                                    type="number"
                                    value={localSettings.agingThresholds.high}
                                    onChange={e => setLocalSettings({
                                        ...localSettings,
                                        agingThresholds: { ...localSettings.agingThresholds, high: parseInt(e.target.value) }
                                    })}
                                    className="w-full border rounded-lg p-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Critical</label>
                                <input
                                    type="number"
                                    value={localSettings.agingThresholds.critical}
                                    onChange={e => setLocalSettings({
                                        ...localSettings,
                                        agingThresholds: { ...localSettings.agingThresholds, critical: parseInt(e.target.value) }
                                    })}
                                    className="w-full border rounded-lg p-2 text-sm"
                                />
                            </div>
                        </div>
                    </SettingsSectionAccordion>

                    {/* 2. Lunch Break */}
                    <SettingsSectionAccordion
                        id="sched-modal-lunch"
                        title="2. Auto-Schedule Lunch Window"
                        subtitle="Default daily lunch window reserved when building routes."
                        icon={<Coffee className="w-4 h-4" />}
                        summary={`${localSettings.lunch.startHour}:00 · ${localSettings.lunch.durationMinutes}m`}
                        defaultOpen={false}
                    >
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Start Hour (24h)</label>
                                <input
                                    type="number"
                                    min="0" max="23"
                                    value={localSettings.lunch.startHour}
                                    onChange={e => setLocalSettings({
                                        ...localSettings,
                                        lunch: { ...localSettings.lunch, startHour: parseInt(e.target.value) }
                                    })}
                                    className="w-full border rounded-lg p-2 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs text-gray-500 mb-1">Duration (min)</label>
                                <input
                                    type="number"
                                    step="15"
                                    value={localSettings.lunch.durationMinutes}
                                    onChange={e => setLocalSettings({
                                        ...localSettings,
                                        lunch: { ...localSettings.lunch, durationMinutes: parseInt(e.target.value) }
                                    })}
                                    className="w-full border rounded-lg p-2 text-sm"
                                />
                            </div>
                        </div>
                    </SettingsSectionAccordion>

                    {/* 3. Parts Pickup */}
                    <SettingsSectionAccordion
                        id="sched-modal-parts"
                        title="3. Logistics & Parts Pickup Buffer"
                        subtitle="Extra time reserved when a job requires supply-house pickup."
                        icon={<Package className="w-4 h-4" />}
                        summary={`${localSettings.partsPickupMinutes} min`}
                        defaultOpen={false}
                    >
                        <div>
                            <label className="block text-xs text-gray-500 mb-1">Parts Pickup Buffer (min)</label>
                            <input
                                type="number"
                                step="15"
                                value={localSettings.partsPickupMinutes}
                                onChange={e => setLocalSettings({
                                    ...localSettings,
                                    partsPickupMinutes: parseInt(e.target.value)
                                })}
                                className="w-full border rounded-lg p-2 text-sm"
                            />
                            <p className="text-xs text-gray-400 mt-1">Added to job duration when "Parts Needed" is checked.</p>
                        </div>
                    </SettingsSectionAccordion>
                </div>

                <div className="mt-8 flex justify-end">
                    <button
                        onClick={handleSave}
                        className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 flex items-center"
                    >
                        <Save className="w-4 h-4 mr-2" />
                        Save Settings
                    </button>
                </div>
            </div>
        </div>
    );
};
