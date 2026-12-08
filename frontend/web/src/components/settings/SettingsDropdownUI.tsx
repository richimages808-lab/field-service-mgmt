import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOptionItem {
    value: string;
    label: string;
    description?: string;
    disabled?: boolean;
}

export interface SelectOptionGroup {
    label: string;
    options: SelectOptionItem[];
}

interface SettingsSectionAccordionProps {
    id?: string;
    title: string;
    subtitle?: string;
    summary?: string;
    badge?: React.ReactNode;
    icon?: React.ReactNode;
    iconBgClassName?: string;
    defaultOpen?: boolean;
    forceOpen?: boolean;
    headerRight?: React.ReactNode;
    children: React.ReactNode;
    highlighted?: boolean;
}

/**
 * Collapsible dropdown panel used across setup and settings screens so users
 * see concise summaries at a glance and expand only the sections they need.
 */
export const SettingsSectionAccordion: React.FC<SettingsSectionAccordionProps> = ({
    id,
    title,
    subtitle,
    summary,
    badge,
    icon,
    iconBgClassName = 'bg-slate-100 text-slate-600',
    defaultOpen = false,
    forceOpen = false,
    headerRight,
    children,
    highlighted = false,
}) => {
    const [isOpen, setIsOpen] = useState<boolean>(defaultOpen || forceOpen);

    useEffect(() => {
        if (forceOpen) setIsOpen(true);
    }, [forceOpen]);

    return (
        <section
            id={id}
            className={`relative bg-white rounded-xl border transition-all duration-300 shadow-xs ${
                isOpen ? 'z-20' : 'z-0'
            } ${
                highlighted
                    ? 'border-amber-400 ring-4 ring-amber-300/70 shadow-md'
                    : isOpen
                        ? 'border-slate-200 shadow-sm'
                        : 'border-slate-200/90 hover:border-slate-300'
            }`}
        >
            <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setIsOpen(prev => !prev)}
                className={`w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/70 transition-colors cursor-pointer ${
                    isOpen ? 'rounded-t-xl' : 'rounded-xl'
                }`}
            >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    {icon && (
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${iconBgClassName}`}>
                            {icon}
                        </div>
                    )}
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm sm:text-base font-bold text-slate-900">{title}</h3>
                            {badge}
                            {summary && !isOpen && (
                                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 truncate max-w-xs sm:max-w-md">
                                    {summary}
                                </span>
                            )}
                        </div>
                        {subtitle && (
                            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{subtitle}</p>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                    {headerRight && (
                        <div onClick={(e) => e.stopPropagation()}>
                            {headerRight}
                        </div>
                    )}
                    <div className={`p-1.5 rounded-lg border transition-colors ${
                        isOpen ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-slate-50 border-slate-200 text-slate-500'
                    }`}>
                        <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                    </div>
                </div>
            </button>

            {isOpen && (
                <div className="px-5 py-5 border-t border-slate-100 bg-white rounded-b-xl space-y-4">
                    {children}
                </div>
            )}
        </section>
    );
};

interface SettingsSelectRowProps {
    id?: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    options?: SelectOptionItem[];
    groups?: SelectOptionGroup[];
    help?: string;
    badge?: React.ReactNode;
    disabled?: boolean;
    rightAction?: React.ReactNode;
    children?: React.ReactNode;
}

/**
 * Standard labeled dropdown control that automatically renders the active
 * option's plain-language description underneath the `<select>`.
 */
export const SettingsSelectRow: React.FC<SettingsSelectRowProps> = ({
    id,
    label,
    value,
    onChange,
    options,
    groups,
    help,
    badge,
    disabled = false,
    rightAction,
    children,
}) => {
    const flatOptions: SelectOptionItem[] = groups
        ? groups.flatMap(g => g.options)
        : (options || []);
    const activeOption = flatOptions.find(opt => opt.value === value);

    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <label htmlFor={id} className="text-xs sm:text-sm font-semibold text-slate-800 flex items-center gap-2">
                    <span>{label}</span>
                    {badge}
                </label>
                {rightAction}
            </div>

            <div className="relative">
                <select
                    id={id}
                    value={value}
                    disabled={disabled}
                    onChange={(e) => onChange(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm font-medium text-slate-900 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-slate-100 disabled:text-slate-400 cursor-pointer"
                >
                    {groups
                        ? groups.map((group) => (
                            <optgroup key={group.label} label={group.label}>
                                {group.options.map((opt) => (
                                    <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                                        {opt.label}
                                    </option>
                                ))}
                            </optgroup>
                        ))
                        : flatOptions.map((opt) => (
                            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                                {opt.label}
                            </option>
                        ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>

            {(activeOption?.description || help) && (
                <p className="text-xs text-slate-500 leading-relaxed">
                    {activeOption?.description || help}
                </p>
            )}
            {children}
        </div>
    );
};

interface SettingsBooleanSelectProps {
    id?: string;
    label: string;
    value: boolean;
    onChange: (next: boolean) => void;
    trueLabel?: string;
    falseLabel?: string;
    trueDescription?: string;
    falseDescription?: string;
    help?: string;
    disabled?: boolean;
}

/**
 * Boolean On/Off dropdown replacement for toggles/checkboxes so all setup
 * controls share a uniform dropdown interaction model.
 */
export const SettingsBooleanSelect: React.FC<SettingsBooleanSelectProps> = ({
    id,
    label,
    value,
    onChange,
    trueLabel = 'Enabled',
    falseLabel = 'Disabled',
    trueDescription,
    falseDescription,
    help,
    disabled = false,
}) => (
    <SettingsSelectRow
        id={id}
        label={label}
        value={value ? 'true' : 'false'}
        onChange={(next) => onChange(next === 'true')}
        disabled={disabled}
        help={help}
        options={[
            { value: 'true', label: trueLabel, description: trueDescription },
            { value: 'false', label: falseLabel, description: falseDescription },
        ]}
    />
);
