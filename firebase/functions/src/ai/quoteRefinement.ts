/**
 * Pure helper utilities for refining an existing quote with AI while preserving
 * technician edits (custom pricing, vendors, line-item descriptions, fees, and labor rates)
 * and scaling existing unit quantities and labor hours cleanly.
 */

export interface QuoteRefinementLineItem {
    id: string;
    existingId?: string | null;
    action?: 'keep' | 'update' | 'add' | 'remove';
    type: 'labor' | 'material' | 'equipment' | 'travel' | 'fee' | 'discount';
    description: string;
    descriptionChanged?: boolean;
    quantity: number;
    unit: string;
    unitPrice: number;
    unitPriceChanged?: boolean;
    estimatedCost?: number;
    baseCost?: number;
    markupPercentage?: number;
    total: number;
    taxable: boolean;
    isOptional?: boolean;
    priceSource?: string;
    vendorName?: string;
    vendorProductUrl?: string;
    vendorProductTitle?: string;
    stockQuantity?: number;
    alternateVendors?: any[];
    materialId?: string;
    equipmentUsageType?: string;
    equipmentBillingType?: string;
    queuedForProcurement?: boolean;
    notes?: string;
}

export interface AIProposedLineItem {
    existingId?: string | null;
    id?: string | null;
    action?: 'keep' | 'update' | 'add' | 'remove' | string;
    type?: string;
    description?: string;
    descriptionChanged?: boolean;
    quantity?: number;
    unit?: string;
    unitPrice?: number;
    unitPriceChanged?: boolean;
    estimatedCost?: number;
    taxable?: boolean;
    isOptional?: boolean;
    notes?: string;
}

function normalizeDescriptionKey(desc?: string | null): string {
    return String(desc || '')
        .toLowerCase()
        .replace(/\([^)]*\)/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

const TOOL_KEYWORDS = [
    'tape measure', 'measuring tape', 'wrench', 'screwdriver', 'drill',
    'pliers', 'level', 'hammer', 'saw', 'multimeter', 'voltmeter',
    'pipe cutter', 'tubing cutter', 'torch', 'soldering iron',
    'wire stripper', 'crimper', 'inspection camera', 'flashlight',
    'utility knife', 'box cutter', 'pry bar', 'crowbar', 'chisel',
    'channel locks', 'basin wrench', 'socket set', 'ratchet',
    'allen wrench', 'hex key', 'stud finder', 'fish tape',
    'snake', 'auger', 'plunger', 'shop vac', 'vacuum',
    'ladder', 'step ladder', 'extension cord', 'work light',
    'safety glasses', 'gloves', 'knee pads', 'dust mask',
    'drop cloth', 'tarp', 'bucket', 'lockout', 'loto'
];

export function isTechnicianToolName(name?: string | null): boolean {
    const lower = String(name || '').toLowerCase();
    if (!lower) return false;
    // "Vinyl Electrical Tape Roll" is a consumable, not "tape measure"
    return TOOL_KEYWORDS.some(kw => lower.includes(kw));
}

export function computeLaborDurationMinutes(items: Array<{ type?: string; quantity?: number }>): number {
    const totalHours = (items || [])
        .filter(i => i?.type === 'labor')
        .reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
    return totalHours > 0 ? Math.round(totalHours * 60) : 0;
}

/**
 * Merges AI-proposed line-item revisions back onto the technician's baseline quote items.
 * - Matches by `existingId` (or `id`), then fallback by normalized description+type.
 * - Preserves technician-edited unit prices, base costs, markups, vendors, material IDs, and custom fees.
 * - Keeps unmentioned baseline items unless explicitly marked `action: 'remove'`.
 */
export function mergeRefinedLineItems(params: {
    existingLineItems: QuoteRefinementLineItem[];
    aiItems: AIProposedLineItem[];
    defaultHourlyRate?: number;
    defaultMarkup?: number;
    isAdditive?: boolean;
}): {
    lineItems: QuoteRefinementLineItem[];
    removedIds: string[];
    updatedDurationMinutes: number;
} {
    const {
        existingLineItems = [],
        aiItems = [],
        defaultHourlyRate = 100,
        defaultMarkup = 30,
        isAdditive = true,
    } = params;

    const existingById = new Map<string, QuoteRefinementLineItem>();
    for (const item of existingLineItems) {
        if (item?.id) existingById.set(item.id, item);
    }

    const findMatchingExisting = (aiItem: AIProposedLineItem, consumedIds: Set<string>): QuoteRefinementLineItem | undefined => {
        const refId = aiItem.existingId || aiItem.id;
        if (refId && existingById.has(refId)) {
            return existingById.get(refId);
        }
        const aiNorm = normalizeDescriptionKey(aiItem.description);
        if (!aiNorm) return undefined;
        return existingLineItems.find(ex => {
            if (consumedIds.has(ex.id)) return false;
            if (aiItem.type && ex.type && aiItem.type !== ex.type) return false;
            const exNorm = normalizeDescriptionKey(ex.description);
            return exNorm === aiNorm || (exNorm.length > 5 && aiNorm.includes(exNorm)) || (aiNorm.length > 5 && exNorm.includes(aiNorm));
        });
    };

    const consumedIds = new Set<string>();
    const removedIds: string[] = [];
    const merged: QuoteRefinementLineItem[] = [];

    for (let idx = 0; idx < aiItems.length; idx++) {
        const raw = aiItems[idx];
        if (!raw) continue;

        const action = String(raw.action || '').toLowerCase().trim();
        const existing = findMatchingExisting(raw, consumedIds);

        if (action === 'remove') {
            if (existing?.id) {
                consumedIds.add(existing.id);
                removedIds.push(existing.id);
            } else if (raw.existingId) {
                removedIds.push(raw.existingId);
            }
            continue;
        }

        if (existing) {
            consumedIds.add(existing.id);

            const qty = typeof raw.quantity === 'number' && raw.quantity > 0
                ? raw.quantity
                : (Number(existing.quantity) || 1);

            const useNewPrice = raw.unitPriceChanged === true && typeof raw.unitPrice === 'number' && raw.unitPrice >= 0;
            const unitPrice = useNewPrice
                ? raw.unitPrice!
                : (typeof existing.unitPrice === 'number' && existing.unitPrice > 0
                    ? existing.unitPrice
                    : (typeof raw.unitPrice === 'number' && raw.unitPrice > 0 ? raw.unitPrice : (existing.type === 'labor' ? defaultHourlyRate : 0)));

            const useNewDesc = raw.descriptionChanged === true && Boolean(raw.description?.trim());
            const description = useNewDesc ? raw.description!.trim() : existing.description;

            const signedTotal = existing.type === 'discount'
                ? -Math.abs(Math.round(qty * unitPrice * 100) / 100)
                : Math.round(qty * unitPrice * 100) / 100;

            merged.push({
                ...existing,
                description,
                quantity: qty,
                unitPrice,
                total: signedTotal,
                ...(raw.notes ? { notes: raw.notes } : {}),
            });
            continue;
        }

        // Brand-new item added by AI
        const itemType = (raw.type || 'material') as QuoteRefinementLineItem['type'];
        const desc = String(raw.description || '').trim();
        if (!desc) continue;
        if ((itemType === 'material' || itemType === 'equipment') && isTechnicianToolName(desc)) {
            continue;
        }

        const qty = typeof raw.quantity === 'number' && raw.quantity > 0 ? raw.quantity : 1;
        let baseCost: number | undefined = typeof raw.estimatedCost === 'number' && raw.estimatedCost > 0
            ? raw.estimatedCost
            : undefined;
        let unitPrice = typeof raw.unitPrice === 'number' && raw.unitPrice >= 0 ? raw.unitPrice : 0;

        if (unitPrice <= 0 && itemType === 'labor') {
            unitPrice = defaultHourlyRate;
        } else if (unitPrice <= 0 && baseCost && baseCost > 0) {
            unitPrice = Math.round(baseCost * (1 + defaultMarkup / 100) * 100) / 100;
        } else if (!baseCost && itemType === 'material' && unitPrice > 0) {
            baseCost = Math.round((unitPrice / (1 + defaultMarkup / 100)) * 100) / 100;
        }

        const signedTotal = itemType === 'discount'
            ? -Math.abs(Math.round(qty * unitPrice * 100) / 100)
            : Math.round(qty * unitPrice * 100) / 100;

        merged.push({
            id: `ai-rev-${Date.now()}-${idx}`,
            type: itemType,
            description: desc,
            quantity: qty,
            unit: raw.unit || (itemType === 'labor' ? 'hours' : 'each'),
            unitPrice,
            ...(baseCost !== undefined ? { baseCost, markupPercentage: defaultMarkup } : {}),
            total: signedTotal,
            taxable: raw.taxable !== undefined ? raw.taxable : (itemType === 'material' || itemType === 'equipment'),
            isOptional: raw.isOptional ?? false,
            priceSource: 'ai_estimate',
            ...(raw.notes ? { notes: raw.notes } : {}),
        });
    }

    // Preserve any unmentioned existing items that weren't explicitly marked `remove`
    // (always preserve fees/travel/discounts; preserve all items when additive)
    for (const existing of existingLineItems) {
        if (consumedIds.has(existing.id) || removedIds.includes(existing.id)) continue;
        if (isAdditive || existing.type === 'travel' || existing.type === 'fee' || existing.type === 'discount') {
            merged.push(existing);
        } else {
            removedIds.push(existing.id);
        }
    }

    const updatedDurationMinutes = computeLaborDurationMinutes(merged);
    return {
        lineItems: merged,
        removedIds,
        updatedDurationMinutes,
    };
}
