import React, { useState, useEffect, useMemo } from 'react';
import { db, functions } from '../../firebase';
import {
    collection,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    query,
    where,
    serverTimestamp,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { ProductService } from '../../types';
import { useAuth } from '../../auth/AuthProvider';
import { Link } from 'react-router-dom';
import {
    ArrowLeft,
    Plus,
    Search,
    Edit2,
    Trash2,
    Package,
    Wrench,
    Loader2,
    Save,
    X,
    Sparkles,
    Check,
    Clock,
    DollarSign,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import {
    SettingsSectionAccordion,
    SettingsSelectRow,
    SettingsBooleanSelect,
} from '../../components/settings/SettingsDropdownUI';
import {
    resolveOrgHourlyRate,
    resolveOrgMaterialMarkup,
    resolveOrgTravelFee,
    getTradeAutoFillPresets,
} from '../../lib/rateResolution';

interface ServicesCatalogProps {
    isEmbedded?: boolean;
}

interface DraftCatalogItem {
    draftId: string;
    type: 'service' | 'material';
    name: string;
    description: string;
    unit_price: number;
    unit: 'flat_rate' | 'per_hour' | 'diagnostic_fee' | 'per_unit' | 'per_foot';
    estimated_duration_minutes: number;
    category: string;
    tags: string[];
}

interface DraftRates {
    baseHourlyRate: number;
    materialMarkup: number;
    driveTimeCharge: number;
    rationale: string;
}

const UNIT_OPTIONS = [
    { value: 'flat_rate', label: 'Flat Rate' },
    { value: 'per_hour', label: 'Per Hour (/hr)' },
    { value: 'diagnostic_fee', label: 'Diagnostic / Service Call' },
    { value: 'per_unit', label: 'Per Unit / Each' },
    { value: 'per_foot', label: 'Per Foot (/ft)' },
];

const formatUnitBadge = (unit?: string) => {
    switch (unit) {
        case 'per_hour': return '/hr';
        case 'diagnostic_fee': return 'Diagnostic';
        case 'per_unit': return '/ea';
        case 'per_foot': return '/ft';
        case 'flat_rate': return 'Flat Rate';
        default: return '';
    }
};

export const ServicesCatalog: React.FC<ServicesCatalogProps> = ({ isEmbedded }) => {
    const { user, organization } = useAuth();
    const orgId = organization?.id || (user as any)?.org_id || '';
    const orgAny = organization as any;

    const companyName = orgAny?.dbaName || orgAny?.businessName || organization?.name || '';
    const industry = orgAny?.settings?.industry || orgAny?.industry || '';
    const businessType = orgAny?.settings?.businessType || orgAny?.businessType || '';
    const primaryLoc = orgAny?.settings?.primaryServiceLocation || orgAny?.primaryServiceLocation;
    const locationStr = primaryLoc ? [primaryLoc.city, primaryLoc.state].filter(Boolean).join(', ') : '';

    const currentHourlyRate = resolveOrgHourlyRate(orgAny?.rateCard, orgAny, 100);
    const currentMarkup = resolveOrgMaterialMarkup(orgAny?.rateCard, orgAny, 30);
    const currentTravelFee = resolveOrgTravelFee(orgAny?.rateCard, orgAny);

    const [items, setItems] = useState<ProductService[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilter, setTypeFilter] = useState<'all' | 'service' | 'material'>('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<ProductService | null>(null);

    // Manual Item Form State
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [unitPrice, setUnitPrice] = useState(0);
    const [unit, setUnit] = useState<string>('flat_rate');
    const [estimatedDuration, setEstimatedDuration] = useState<number>(60);
    const [type, setType] = useState<'service' | 'material'>('service');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // AI Quick Auto-Fill State
    const [aiPrompt, setAiPrompt] = useState('');
    const [aiFocus, setAiFocus] = useState<'all' | 'service' | 'material'>('all');
    const [isGeneratingAi, setIsGeneratingAi] = useState(false);
    const [aiDraftItems, setAiDraftItems] = useState<DraftCatalogItem[]>([]);
    const [aiDraftRates, setAiDraftRates] = useState<DraftRates | null>(null);
    const [applyRatesToCompany, setApplyRatesToCompany] = useState(true);
    const [isSavingDraft, setIsSavingDraft] = useState(false);

    const presets = useMemo(
        () => getTradeAutoFillPresets(industry, businessType),
        [industry, businessType]
    );

    const fetchItems = async () => {
        if (!orgId) {
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const q = query(collection(db, 'products_services'), where('org_id', '==', orgId));
            const snap = await getDocs(q);
            const data = snap.docs
                .map(d => ({ id: d.id, ...d.data() })) as ProductService[];
            data.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'service' ? -1 : 1));
            setItems(data);
        } catch (error) {
            console.error(error);
            toast.error('Failed to load catalog');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchItems();
    }, [orgId]);

    const handleOpenModal = (item?: ProductService) => {
        if (item) {
            setEditingItem(item);
            setName(item.name);
            setDescription(item.description || '');
            setUnitPrice(item.unit_price);
            setUnit(item.unit || (item.type === 'material' ? 'per_unit' : 'flat_rate'));
            setEstimatedDuration(item.estimatedDuration || 60);
            setType(item.type);
        } else {
            setEditingItem(null);
            setName('');
            setDescription('');
            setUnitPrice(0);
            setUnit('flat_rate');
            setEstimatedDuration(60);
            setType('service');
        }
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!user || !orgId) {
            toast.error('Organization context is not loaded yet.');
            return;
        }
        setIsSubmitting(true);

        try {
            const itemData: Record<string, any> = {
                name: name.trim(),
                description: description.trim(),
                unit_price: Number(unitPrice) || 0,
                unit,
                type,
                org_id: orgId,
                updatedAt: serverTimestamp(),
            };
            if (type === 'service') {
                itemData.estimatedDuration = Number(estimatedDuration) || 60;
            }

            if (editingItem) {
                await updateDoc(doc(db, 'products_services', editingItem.id), itemData);
                toast.success('Item updated');
            } else {
                await addDoc(collection(db, 'products_services'), {
                    ...itemData,
                    createdAt: serverTimestamp(),
                });
                toast.success('Item created');
            }
            setIsModalOpen(false);
            fetchItems();
        } catch (error) {
            console.error(error);
            toast.error('Failed to save item');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this item?')) return;
        try {
            await deleteDoc(doc(db, 'products_services', id));
            toast.success('Item deleted');
            fetchItems();
        } catch (error) {
            console.error(error);
            toast.error('Failed to delete item');
        }
    };

    const handleRunAiAutoFill = async (overridePrompt?: string) => {
        if (!orgId) {
            toast.error('Organization not found. Please wait for your profile to finish loading.');
            return;
        }
        const promptToUse = (overridePrompt !== undefined ? overridePrompt : aiPrompt).trim();
        if (overridePrompt !== undefined) {
            setAiPrompt(overridePrompt);
        }

        setIsGeneratingAi(true);
        const toastId = toast.loading('AI is drafting typical services & rates for your company...');

        try {
            const autoFillFn = httpsCallable(functions, 'autoFillServicesAndRatesWithAI');
            const res = await autoFillFn({
                orgId,
                promptText: promptToUse,
                serviceTypeFocus: aiFocus,
                businessName: companyName,
                industry,
                businessType,
                location: locationStr,
                existingItems: items.map(i => ({ name: i.name, type: i.type, unit_price: i.unit_price })),
                currentRates: {
                    baseHourlyRate: currentHourlyRate,
                    materialMarkup: currentMarkup,
                    driveTimeCharge: currentTravelFee,
                },
            });

            const data = res.data as any;
            const rawItems = Array.isArray(data?.items) ? data.items : [];
            if (rawItems.length === 0) {
                toast.error('AI could not suggest items for that prompt. Try describing your service focus.', { id: toastId });
                return;
            }

            setAiDraftItems(
                rawItems.map((item: any, idx: number) => ({
                    draftId: `${item.id || 'draft'}_${Date.now()}_${idx}`,
                    type: item.type === 'material' ? 'material' : 'service',
                    name: String(item.name || ''),
                    description: String(item.description || ''),
                    unit_price: Number(item.unit_price) || 0,
                    unit: item.unit || (item.type === 'material' ? 'per_unit' : 'flat_rate'),
                    estimated_duration_minutes: Number(item.estimated_duration_minutes) || 60,
                    category: String(item.category || 'repair'),
                    tags: Array.isArray(item.tags) ? item.tags : [],
                }))
            );

            if (data?.rates) {
                setAiDraftRates({
                    baseHourlyRate: Number(data.rates.baseHourlyRate) || currentHourlyRate,
                    materialMarkup: Number(data.rates.materialMarkup ?? currentMarkup),
                    driveTimeCharge: Number(data.rates.driveTimeCharge ?? currentTravelFee),
                    rationale: String(data.rates.rationale || ''),
                });
            }

            toast.success(
                `Prepared ${rawItems.length} editable services & rates — review or tweak anything below before saving.`,
                { id: toastId }
            );
        } catch (error: any) {
            console.error('[ServicesCatalog] AI Auto-Fill error:', error);
            toast.error(error?.message || 'Failed to generate AI suggestions.', { id: toastId });
        } finally {
            setIsGeneratingAi(false);
        }
    };

    const handleUpdateDraftItem = (draftId: string, patch: Partial<DraftCatalogItem>) => {
        setAiDraftItems(prev => prev.map(item => (item.draftId === draftId ? { ...item, ...patch } : item)));
    };

    const handleRemoveDraftItem = (draftId: string) => {
        setAiDraftItems(prev => prev.filter(item => item.draftId !== draftId));
    };

    const handleSaveDraftToCatalog = async () => {
        if (!orgId || aiDraftItems.length === 0) return;

        const validItems = aiDraftItems.filter(i => i.name.trim().length > 0);
        if (validItems.length === 0) {
            toast.error('Please keep at least one item with a valid name.');
            return;
        }

        setIsSavingDraft(true);
        const toastId = toast.loading(`Saving ${validItems.length} catalog items...`);

        try {
            const existingByKey = new Map<string, string>();
            items.forEach(existing => {
                const key = existing.name.toLowerCase().trim();
                if (key) existingByKey.set(key, existing.id);
            });

            let createdCount = 0;
            let updatedCount = 0;

            for (const draft of validItems) {
                const key = draft.name.toLowerCase().trim();
                const payload: Record<string, any> = {
                    name: draft.name.trim(),
                    description: draft.description.trim(),
                    unit_price: Number(draft.unit_price) || 0,
                    unit: draft.unit,
                    type: draft.type,
                    category: draft.category || 'repair',
                    org_id: orgId,
                    updatedAt: serverTimestamp(),
                };
                if (draft.type === 'service') {
                    payload.estimatedDuration = Number(draft.estimated_duration_minutes) || 60;
                }

                const existingId = existingByKey.get(key);
                if (existingId) {
                    await updateDoc(doc(db, 'products_services', existingId), payload);
                    updatedCount++;
                } else {
                    await addDoc(collection(db, 'products_services'), {
                        ...payload,
                        createdAt: serverTimestamp(),
                    });
                    createdCount++;
                }
            }

            if (applyRatesToCompany && aiDraftRates) {
                await updateDoc(doc(db, 'organizations', orgId), {
                    'rateCard.baseHourlyRate': Number(aiDraftRates.baseHourlyRate) || 100,
                    'rateCard.materialMarkup': Number(aiDraftRates.materialMarkup) || 0,
                    'rateCard.driveTimeCharge': Number(aiDraftRates.driveTimeCharge) || 0,
                    'rateCard.driveTimeCost': Number(aiDraftRates.driveTimeCharge) || 0,
                    'settings.defaultHourlyRate': Number(aiDraftRates.baseHourlyRate) || 100,
                    'settings.materialMarkup': Number(aiDraftRates.materialMarkup) || 0,
                    'settings.driveTimeCharge': Number(aiDraftRates.driveTimeCharge) || 0,
                    updatedAt: serverTimestamp(),
                });
            }

            setAiDraftItems([]);
            setAiDraftRates(null);
            await fetchItems();

            const rateNote = applyRatesToCompany && aiDraftRates ? ' & updated company default rates' : '';
            toast.success(
                `Saved ${createdCount} new item${createdCount === 1 ? '' : 's'}${updatedCount > 0 ? ` (${updatedCount} updated)` : ''}${rateNote}!`,
                { id: toastId }
            );
        } catch (error: any) {
            console.error('[ServicesCatalog] Save AI draft error:', error);
            toast.error('Failed to save auto-filled items.', { id: toastId });
        } finally {
            setIsSavingDraft(false);
        }
    };

    const filteredItems = items.filter(item => {
        if (typeFilter !== 'all' && item.type !== typeFilter) return false;
        const q = searchTerm.toLowerCase();
        if (!q) return true;
        return (
            item.name.toLowerCase().includes(q) ||
            (item.description || '').toLowerCase().includes(q)
        );
    });

    if (loading) {
        return <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-blue-600" /></div>;
    }

    return (
        <div className={isEmbedded ? 'space-y-5' : 'min-h-screen bg-gray-50 p-8 space-y-6'}>
            {!isEmbedded ? (
                <header className="mb-6 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
                    <div className="flex items-center gap-4">
                        <Link to="/settings" className="text-gray-500 hover:text-gray-700">
                            <ArrowLeft className="w-6 h-6" />
                        </Link>
                        <div>
                            <h1 className="text-3xl font-bold text-gray-800">Services Catalog</h1>
                            <p className="text-gray-600">Manage your standard products, flat-rate services, and default rates.</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleOpenModal()}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 text-sm font-medium shrink-0"
                    >
                        <Plus className="w-4 h-4" /> Add Item
                    </button>
                </header>
            ) : (
                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 pb-1">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900">Services &amp; Products Directory</h2>
                        <p className="text-xs text-gray-500">
                            Configure standard billable labor rates, travel fees, and materials for manual &amp; AI quoting.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleOpenModal()}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2 text-sm font-medium shadow-sm shrink-0"
                    >
                        <Plus className="w-4 h-4" /> Add Service / Product
                    </button>
                </div>
            )}

            {/* Quick AI Auto-Fill Section */}
            <SettingsSectionAccordion
                id="services-catalog-ai-autofill"
                title="AI Quick Auto-Fill Services & Rates"
                subtitle="Auto-populate typical billable services, common parts, and default company rates for your trade — then review or edit anything manually."
                icon={<Sparkles className="w-4 h-4" />}
                iconBgClassName="bg-indigo-50 text-indigo-600"
                badge="Time Saver"
                summary={
                    aiDraftItems.length > 0
                        ? `${aiDraftItems.length} draft items ready to save`
                        : `${businessType || industry || 'Company'} · $${currentHourlyRate}/hr`
                }
                defaultOpen={items.length === 0 || aiDraftItems.length > 0}
                forceOpen={aiDraftItems.length > 0}
            >
                <div className="space-y-4">
                    {/* Context Strip */}
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        <span className="font-semibold text-slate-700">Using profile:</span>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-medium text-slate-800">
                            {companyName || 'Your Company'}
                        </span>
                        {(businessType || industry) && (
                            <span className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 font-medium">
                                {businessType || industry}
                            </span>
                        )}
                        {locationStr && (
                            <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                                {locationStr}
                            </span>
                        )}
                        <span className="ml-auto font-medium text-slate-600">
                            Current defaults: <strong className="text-slate-900">${currentHourlyRate}/hr</strong> ·{' '}
                            <strong className="text-slate-900">{currentMarkup}%</strong> markup ·{' '}
                            <strong className="text-slate-900">${currentTravelFee}</strong> trip
                        </span>
                    </div>

                    {/* Small Prompt Input + Focus Selector + Action Button */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                        <div className="md:col-span-6">
                            <label htmlFor="ai-autofill-prompt" className="block text-xs font-semibold text-slate-700 mb-1">
                                Typical Job / Service Prompt <span className="font-normal text-slate-400">(optional)</span>
                            </label>
                            <input
                                id="ai-autofill-prompt"
                                type="text"
                                value={aiPrompt}
                                onChange={(e) => setAiPrompt(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleRunAiAutoFill();
                                    }
                                }}
                                placeholder={`e.g. "Typical ${businessType || industry || 'service'} repairs, diagnostics & flat-rate packages"`}
                                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                            />
                        </div>

                        <div className="md:col-span-3">
                            <SettingsSelectRow
                                id="ai-autofill-focus"
                                label="Include in Auto-Fill"
                                value={aiFocus}
                                onChange={(val) => setAiFocus(val as 'all' | 'service' | 'material')}
                                options={[
                                    { value: 'all', label: 'Services & Common Parts' },
                                    { value: 'service', label: 'Services & Rates Only' },
                                    { value: 'material', label: 'Materials & Parts Only' },
                                ]}
                            />
                        </div>

                        <div className="md:col-span-3">
                            <button
                                type="button"
                                onClick={() => handleRunAiAutoFill()}
                                disabled={isGeneratingAi}
                                className="w-full px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white text-sm font-semibold rounded-lg shadow-sm flex items-center justify-center gap-2 transition-all disabled:opacity-60"
                            >
                                {isGeneratingAi ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Auto-Filling...
                                    </>
                                ) : (
                                    <>
                                        <Sparkles className="w-4 h-4" />
                                        Auto-Fill with AI
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Quick Starter Chips */}
                    <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mr-1">Quick fill:</span>
                        {presets.map((preset) => (
                            <button
                                key={preset.label}
                                type="button"
                                disabled={isGeneratingAi}
                                onClick={() => handleRunAiAutoFill(preset.prompt)}
                                className="px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-colors disabled:opacity-50"
                            >
                                + {preset.label}
                            </button>
                        ))}
                    </div>

                    {/* Editable AI Draft Review Area */}
                    {aiDraftItems.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-slate-200 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <h4 className="text-sm font-bold text-slate-900">
                                        Review &amp; Edit AI Suggestions ({aiDraftItems.length} item{aiDraftItems.length === 1 ? '' : 's'})
                                    </h4>
                                    <p className="text-xs text-slate-500">
                                        Adjust any price, rate, unit, or description before saving — future AI quotes will reference these exact items &amp; rates.
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setAiDraftItems([]);
                                            setAiDraftRates(null);
                                        }}
                                        disabled={isSavingDraft}
                                        className="px-3 py-1.5 border border-slate-300 text-slate-600 text-xs font-semibold rounded-lg hover:bg-slate-50"
                                    >
                                        Discard Draft
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSaveDraftToCatalog}
                                        disabled={isSavingDraft}
                                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 disabled:opacity-60"
                                    >
                                        {isSavingDraft ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                                        Save {aiDraftItems.length} Item{aiDraftItems.length === 1 ? '' : 's'} to Catalog
                                    </button>
                                </div>
                            </div>

                            {/* Editable Suggested Company Rates */}
                            {aiDraftRates && (
                                <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-3">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <DollarSign className="w-4 h-4 text-emerald-700" />
                                            <span className="text-xs font-bold text-emerald-950 uppercase tracking-wide">
                                                Suggested Default Company Rates (Editable)
                                            </span>
                                        </div>
                                        {aiDraftRates.rationale && (
                                            <span className="text-[11px] text-emerald-800">{aiDraftRates.rationale}</span>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                                Base Hourly Rate ($/hr)
                                            </label>
                                            <input
                                                type="number"
                                                min={0}
                                                step="1"
                                                value={aiDraftRates.baseHourlyRate}
                                                onChange={(e) => setAiDraftRates(prev => prev ? ({ ...prev, baseHourlyRate: parseFloat(e.target.value) || 0 }) : prev)}
                                                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-semibold text-slate-900"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                                Default Material Markup (%)
                                            </label>
                                            <input
                                                type="number"
                                                min={0}
                                                step="1"
                                                value={aiDraftRates.materialMarkup}
                                                onChange={(e) => setAiDraftRates(prev => prev ? ({ ...prev, materialMarkup: parseFloat(e.target.value) || 0 }) : prev)}
                                                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-semibold text-slate-900"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                                                Service Call / Trip Fee ($)
                                            </label>
                                            <input
                                                type="number"
                                                min={0}
                                                step="1"
                                                value={aiDraftRates.driveTimeCharge}
                                                onChange={(e) => setAiDraftRates(prev => prev ? ({ ...prev, driveTimeCharge: parseFloat(e.target.value) || 0 }) : prev)}
                                                className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm font-semibold text-slate-900"
                                            />
                                        </div>
                                    </div>

                                    <SettingsBooleanSelect
                                        id="ai-autofill-apply-rates"
                                        label="Apply These Default Rates to Company Settings When Saving"
                                        value={applyRatesToCompany}
                                        onChange={setApplyRatesToCompany}
                                        trueLabel="Yes — Save Hourly Rate, Markup & Trip Fee to Company Profile"
                                        falseLabel="No — Keep my existing Company Profile rates unchanged"
                                    />
                                </div>
                            )}

                            {/* Editable Items List */}
                            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                                {aiDraftItems.map((draft) => (
                                    <div
                                        key={draft.draftId}
                                        className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2.5"
                                    >
                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                                            <div className="md:col-span-2">
                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Type</label>
                                                <select
                                                    value={draft.type}
                                                    onChange={(e) => handleUpdateDraftItem(draft.draftId, { type: e.target.value as 'service' | 'material' })}
                                                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium"
                                                >
                                                    <option value="service">Service</option>
                                                    <option value="material">Material</option>
                                                </select>
                                            </div>
                                            <div className="md:col-span-4">
                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Service / Item Name</label>
                                                <input
                                                    type="text"
                                                    value={draft.name}
                                                    onChange={(e) => handleUpdateDraftItem(draft.draftId, { name: e.target.value })}
                                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900"
                                                />
                                            </div>
                                            <div className="md:col-span-2">
                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Price ($)</label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    step="0.01"
                                                    value={draft.unit_price}
                                                    onChange={(e) => handleUpdateDraftItem(draft.draftId, { unit_price: parseFloat(e.target.value) || 0 })}
                                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900"
                                                />
                                            </div>
                                            <div className="md:col-span-2">
                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Pricing Unit</label>
                                                <select
                                                    value={draft.unit}
                                                    onChange={(e) => handleUpdateDraftItem(draft.draftId, { unit: e.target.value as DraftCatalogItem['unit'] })}
                                                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium"
                                                >
                                                    {UNIT_OPTIONS.map(u => (
                                                        <option key={u.value} value={u.value}>{u.label}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div className="md:col-span-1">
                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Mins</label>
                                                <input
                                                    type="number"
                                                    min={0}
                                                    step={5}
                                                    disabled={draft.type === 'material'}
                                                    value={draft.type === 'material' ? 0 : draft.estimated_duration_minutes}
                                                    onChange={(e) => handleUpdateDraftItem(draft.draftId, { estimated_duration_minutes: parseInt(e.target.value, 10) || 0 })}
                                                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs disabled:bg-slate-100 disabled:text-slate-400"
                                                />
                                            </div>
                                            <div className="md:col-span-1 flex justify-end pt-3">
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveDraftItem(draft.draftId)}
                                                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                                                    title="Remove suggestion"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                        <div>
                                            <input
                                                type="text"
                                                value={draft.description}
                                                onChange={(e) => handleUpdateDraftItem(draft.draftId, { description: e.target.value })}
                                                placeholder="Short description used for customer quotes & AI estimation..."
                                                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-600"
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </SettingsSectionAccordion>

            {/* Directory Table Card */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-gray-200 flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <input
                            type="text"
                            placeholder="Search catalog items or descriptions..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                    </div>
                    <div className="sm:w-52">
                        <select
                            aria-label="Filter catalog item type"
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'service' | 'material')}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white text-gray-700 font-medium focus:ring-2 focus:ring-blue-500 outline-none"
                        >
                            <option value="all">All Types ({items.length})</option>
                            <option value="service">Services Only ({items.filter(i => i.type === 'service').length})</option>
                            <option value="material">Materials Only ({items.filter(i => i.type === 'material').length})</option>
                        </select>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-gray-50 text-gray-600 text-xs font-semibold uppercase tracking-wide border-b">
                            <tr>
                                <th className="p-4">Type</th>
                                <th className="p-4">Name</th>
                                <th className="p-4">Description</th>
                                <th className="p-4 text-right">Unit Price</th>
                                <th className="p-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredItems.map(item => (
                                <tr key={item.id} className="border-b last:border-0 hover:bg-gray-50">
                                    <td className="p-4 whitespace-nowrap">
                                        {item.type === 'service' ? (
                                            <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 px-2 py-1 rounded text-xs font-semibold">
                                                <Wrench className="w-3 h-3" /> Service
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 px-2 py-1 rounded text-xs font-semibold">
                                                <Package className="w-3 h-3" /> Material
                                            </span>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        <div className="font-medium text-gray-900">{item.name}</div>
                                        {(item.unit || (item.type === 'service' && item.estimatedDuration)) && (
                                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-gray-500">
                                                {formatUnitBadge(item.unit) && (
                                                    <span className="bg-gray-100 px-1.5 py-0.5 rounded font-medium">
                                                        {formatUnitBadge(item.unit)}
                                                    </span>
                                                )}
                                                {item.type === 'service' && item.estimatedDuration && item.estimatedDuration > 0 && (
                                                    <span className="inline-flex items-center gap-0.5">
                                                        <Clock className="w-3 h-3" /> {item.estimatedDuration} min
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </td>
                                    <td className="p-4 text-gray-500 text-sm max-w-md truncate">{item.description}</td>
                                    <td className="p-4 text-right font-semibold text-gray-900 whitespace-nowrap">
                                        ${Number(item.unit_price || 0).toFixed(2)}
                                    </td>
                                    <td className="p-4 text-right whitespace-nowrap">
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                onClick={() => handleOpenModal(item)}
                                                className="p-1.5 text-gray-400 hover:text-blue-600 rounded hover:bg-blue-50 transition-colors"
                                                title="Edit item"
                                            >
                                                <Edit2 className="w-4 h-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item.id)}
                                                className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-red-50 transition-colors"
                                                title="Delete item"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {filteredItems.length === 0 && (
                    <div className="p-8 text-center text-gray-500 space-y-2">
                        <p className="text-sm font-medium text-gray-700">
                            {items.length === 0
                                ? 'No catalog services or products saved yet.'
                                : 'No catalog items match your search filter.'}
                        </p>
                        {items.length === 0 && (
                            <p className="text-xs text-gray-500">
                                Use <strong>AI Quick Auto-Fill Services &amp; Rates</strong> above for a 1-click starter catalog, or click <strong>+ Add Service / Product</strong>.
                            </p>
                        )}
                    </div>
                )}
            </div>

            {/* Add / Edit Item Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
                    <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
                        <div className="p-4 border-b flex justify-between items-center bg-gray-50">
                            <h2 className="text-lg font-bold text-gray-800">
                                {editingItem ? 'Edit Catalog Item' : 'New Catalog Item'}
                            </h2>
                            <button type="button" onClick={() => setIsModalOpen(false)}>
                                <X className="w-5 h-5 text-gray-500" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            <SettingsSelectRow
                                id="catalog-item-type"
                                label="Catalog Item Type"
                                value={type}
                                onChange={(val) => {
                                    const next = val as 'service' | 'material';
                                    setType(next);
                                    if (next === 'material' && unit === 'flat_rate') setUnit('per_unit');
                                    if (next === 'service' && unit === 'per_unit') setUnit('flat_rate');
                                }}
                                options={[
                                    { value: 'service', label: 'Service (Labor, Diagnostic, Flat Fees)' },
                                    { value: 'material', label: 'Material (Parts, Hardware, Equipment)' },
                                ]}
                            />

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                                <input
                                    type="text"
                                    required
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                                    placeholder="e.g. Standard Service Call"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Unit Price ($)</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        required
                                        value={unitPrice}
                                        onChange={(e) => setUnitPrice(Number(e.target.value))}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Pricing Unit</label>
                                    <select
                                        value={unit}
                                        onChange={(e) => setUnit(e.target.value)}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm bg-white"
                                    >
                                        {UNIT_OPTIONS.map(opt => (
                                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {type === 'service' && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Estimated Duration (minutes)</label>
                                    <input
                                        type="number"
                                        min="15"
                                        step="15"
                                        value={estimatedDuration}
                                        onChange={(e) => setEstimatedDuration(parseInt(e.target.value, 10) || 60)}
                                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                                    />
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Description (Optional)</label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                                    rows={3}
                                />
                            </div>

                            <div className="pt-4 flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 px-4 py-2 border text-gray-600 rounded-lg hover:bg-gray-50 text-sm font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2 disabled:opacity-50 text-sm font-semibold"
                                >
                                    {isSubmitting ? <Loader2 className="animate-spin w-4 h-4" /> : <Save className="w-4 h-4" />}
                                    Save Item
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
