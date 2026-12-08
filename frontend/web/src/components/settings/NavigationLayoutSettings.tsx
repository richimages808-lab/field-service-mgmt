import React, { useState, useEffect } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { db } from '../../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { useLayoutMode, LayoutMode, LAYOUT_PRESETS } from '../../context/LayoutModeContext';
import { useNavArchitecture, NavArchitecture, ARCHITECTURE_INFO } from '../../context/NavigationArchitectureContext';
import {
    LayoutGrid, Table2, Route, Save, RotateCcw, FileSpreadsheet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { SettingsSectionAccordion, SettingsSelectRow } from './SettingsDropdownUI';

export type CreateJobLayout = 'express' | 'stepper' | 'split';

export interface CreateJobLayoutInfo {
    id: CreateJobLayout;
    name: string;
    tagline: string;
    badge: string;
    description: string;
    highlights: string[];
}

export const CREATE_JOB_LAYOUTS: CreateJobLayoutInfo[] = [
    {
        id: 'express',
        name: 'Option 1: Express Mode',
        tagline: 'Progressive disclosure with 4-field core',
        badge: 'Recommended',
        description: 'Single-page fast intake with essential customer, scope, schedule & tech fields. Advanced AI copilot and inventory parts expand gracefully via accordions.',
        highlights: ['Fast 4-field core intake', 'Collapsible AI estimation & parts', 'Instant customer autocomplete', 'Fastest booking time for dispatchers'],
    },
    {
        id: 'stepper',
        name: 'Option 2: Guided Stepper (Wizard)',
        tagline: '4-step sequential intake with validation',
        badge: 'Staff Friendly',
        description: 'Structured 4-step wizard (1. Customer & Site → 2. Scope & AI Estimate → 3. Schedule & Tech → 4. Review & Confirm) with progress tracking.',
        highlights: ['Animated step progress indicators', 'Sequential field validation', 'Structured technician assignment', 'Ideal for call centers & onboarding'],
    },
    {
        id: 'split',
        name: 'Option 3: Split-Pane Workspace',
        tagline: 'Side-by-side editing with live WYSIWYG work order',
        badge: 'Power User',
        description: '12-column dual-pane layout featuring an active data-entry form on the left and a live-updating Digital Work Order document on the right with real-time totals.',
        highlights: ['Real-time digital work order preview', 'Live item & rate recalculation', 'Clean in-flow form controls', 'Best for desktop power users'],
    },
];

interface NavigationLayoutSettingsProps {
    isEmbedded?: boolean;
}

export const NavigationLayoutSettings: React.FC<NavigationLayoutSettingsProps> = () => {
    const { organization, user } = useAuth();
    const { layoutMode, setLayoutMode } = useLayoutMode();
    const { navArchitecture, setNavArchitecture, architectureInfo, pathMappings } = useNavArchitecture();

    const [saving, setSaving] = useState(false);

    const initialCreateJobLayout = (
        organization?.settings?.createJobLayout ||
        organization?.layoutSettings?.createJobLayout ||
        (localStorage.getItem('dispatchbox_create_job_layout') as CreateJobLayout) ||
        'express'
    );
    const [createJobLayout, setCreateJobLayout] = useState<CreateJobLayout>(initialCreateJobLayout);

    useEffect(() => {
        const orgLayout = organization?.settings?.createJobLayout || organization?.layoutSettings?.createJobLayout;
        if (orgLayout && ['express', 'stepper', 'split'].includes(orgLayout)) {
            setCreateJobLayout(orgLayout);
        }
    }, [organization?.settings?.createJobLayout, organization?.layoutSettings?.createJobLayout]);

    const handleSelectCreateJobLayout = (layout: CreateJobLayout) => {
        setCreateJobLayout(layout);
        localStorage.setItem('dispatchbox_create_job_layout', layout);
        const name = CREATE_JOB_LAYOUTS.find(l => l.id === layout)?.name || layout;
        toast.success(`Job creation view set to ${name}. Click "Save As Company Default" to apply team-wide.`);
    };

    const handleSaveOrganizationDefaults = async () => {
        const orgId = organization?.id || (user as any)?.org_id || user?.uid;
        if (!orgId) return;

        setSaving(true);
        try {
            await setDoc(doc(db, 'organizations', orgId), {
                settings: {
                    layoutMode,
                    navArchitecture,
                    createJobLayout,
                },
                layoutSettings: {
                    layoutMode,
                    navArchitecture,
                    createJobLayout,
                    updatedAt: new Date().toISOString(),
                },
            }, { merge: true });

            localStorage.setItem('dispatchbox_create_job_layout', createJobLayout);
            toast.success('Saved organization layout & navigation preferences!');
        } catch (error) {
            console.error('Failed to save layout preferences:', error);
            toast.error('Failed to save preferences to organization.');
        } finally {
            setSaving(false);
        }
    };

    const activeJobLayoutMeta = CREATE_JOB_LAYOUTS.find(l => l.id === createJobLayout) || CREATE_JOB_LAYOUTS[0];

    return (
        <div className="space-y-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-xs">
                        <LayoutGrid className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                            Navigation &amp; Workspace Layout
                        </h2>
                        <p className="text-xs text-slate-500">
                            Choose your sidebar style, job creation form layout, and menu hierarchy.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleSaveOrganizationDefaults}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all disabled:opacity-50 shrink-0"
                >
                    {saving ? <><RotateCcw className="w-3.5 h-3.5 animate-spin" /><span>Saving...</span></> : <><Save className="w-3.5 h-3.5" /><span>Save As Company Default</span></>}
                </button>
            </div>

            {/* 1. Workspace Layout Style */}
            <SettingsSectionAccordion
                id="layout-section-workspace"
                title="1. Workspace Layout Style"
                subtitle="Applies immediately to your application shell (sidebar vs top bar vs compact rail)"
                summary={LAYOUT_PRESETS[layoutMode].name}
                icon={<LayoutGrid className="w-5 h-5" />}
                iconBgClassName="bg-blue-50 text-blue-600"
                defaultOpen={true}
            >
                <SettingsSelectRow
                    id="layout-workspace-select"
                    label="Workspace Navigation Layout"
                    value={layoutMode}
                    onChange={(val) => {
                        const mode = val as LayoutMode;
                        setLayoutMode(mode);
                        toast.success(`Switched to ${LAYOUT_PRESETS[mode].name} layout!`);
                    }}
                    options={(['modern-hub', 'streamlined', 'compact-pro'] as LayoutMode[]).map(mode => ({
                        value: mode,
                        label: `${LAYOUT_PRESETS[mode].name} — ${LAYOUT_PRESETS[mode].tagline}`,
                        description: LAYOUT_PRESETS[mode].description,
                    }))}
                />
            </SettingsSectionAccordion>

            {/* 2. Job Creation Form Layout */}
            <SettingsSectionAccordion
                id="layout-section-create-job"
                title="2. Job Creation Form Layout (/jobs/new)"
                subtitle="Select the booking form experience shown when creating new service jobs"
                summary={activeJobLayoutMeta.name}
                icon={<FileSpreadsheet className="w-5 h-5" />}
                iconBgClassName="bg-indigo-50 text-indigo-600"
                defaultOpen={true}
            >
                <SettingsSelectRow
                    id="layout-create-job-select"
                    label="New Job Intake Experience"
                    value={createJobLayout}
                    onChange={(val) => handleSelectCreateJobLayout(val as CreateJobLayout)}
                    options={CREATE_JOB_LAYOUTS.map(layout => ({
                        value: layout.id,
                        label: `${layout.name} (${layout.badge})`,
                        description: `${layout.tagline} — ${layout.description}`,
                    }))}
                />

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-600 flex flex-wrap gap-2">
                    {activeJobLayoutMeta.highlights.map((h, i) => (
                        <span key={i} className="px-2.5 py-1 rounded-full bg-white border border-slate-200 font-medium text-slate-700">
                            {h}
                        </span>
                    ))}
                </div>
            </SettingsSectionAccordion>

            {/* 3. Menu Architecture */}
            <SettingsSectionAccordion
                id="layout-section-architecture"
                title="3. Menu Navigation Architecture"
                subtitle="Select how DispatchBox modules are categorized across navigation menus"
                summary={architectureInfo.name}
                icon={<Route className="w-5 h-5" />}
                iconBgClassName="bg-emerald-50 text-emerald-600"
                defaultOpen={false}
            >
                <SettingsSelectRow
                    id="layout-architecture-select"
                    label="Navigation Menu Grouping Style"
                    value={navArchitecture}
                    onChange={(val) => {
                        const arch = val as NavArchitecture;
                        setNavArchitecture(arch);
                        toast.success(`Switched to ${ARCHITECTURE_INFO[arch].name}!`);
                    }}
                    options={(['default', 'pipeline', 'domain-hubs', 'flat-shortcuts'] as NavArchitecture[]).map(arch => ({
                        value: arch,
                        label: `${ARCHITECTURE_INFO[arch].name} (${ARCHITECTURE_INFO[arch].navGroupCount} groups • ${ARCHITECTURE_INFO[arch].totalNavItems} items)`,
                        description: `${ARCHITECTURE_INFO[arch].description} Example: ${ARCHITECTURE_INFO[arch].pathExample}`,
                    }))}
                />
            </SettingsSectionAccordion>

            {/* 4. Path Comparison Table */}
            <SettingsSectionAccordion
                id="layout-section-audit"
                title="4. Route & Path Mapping Reference"
                subtitle={`Inspect how all ${pathMappings.length} modules map across navigation styles`}
                summary={`${pathMappings.length} mapped routes`}
                icon={<Table2 className="w-5 h-5" />}
                iconBgClassName="bg-slate-100 text-slate-700"
                defaultOpen={false}
            >
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 text-slate-600 text-[10px] uppercase font-bold tracking-wider border-b border-slate-200">
                            <tr>
                                <th className="py-2.5 px-4">Feature / Module</th>
                                <th className="py-2.5 px-4">Current Canonical</th>
                                <th className="py-2.5 px-4 text-emerald-700 bg-emerald-50/40">1. Pipeline Flow</th>
                                <th className="py-2.5 px-4 text-indigo-700 bg-indigo-50/40">2. Domain Hubs</th>
                                <th className="py-2.5 px-4 text-amber-700 bg-amber-50/40">3. Flat Shortcuts</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {pathMappings.map((row) => (
                                <tr key={row.canonical} className="hover:bg-slate-50 transition-colors">
                                    <td className="py-2 px-4 font-bold text-slate-800 whitespace-nowrap">{row.label}</td>
                                    <td className="py-2 px-4 font-mono text-slate-500">{row.canonical}</td>
                                    <td className="py-2 px-4 font-mono text-emerald-800 bg-emerald-50/20">{row.pipeline}</td>
                                    <td className="py-2 px-4 font-mono text-indigo-800 bg-indigo-50/20">{row.domainHubs}</td>
                                    <td className="py-2 px-4 font-mono text-amber-800 bg-amber-50/20">{row.flatShortcuts}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </SettingsSectionAccordion>
        </div>
    );
};
