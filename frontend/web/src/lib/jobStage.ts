/**
 * jobStage.ts — ONE place that turns a job's raw data into what people see:
 * a stage label, a color, why it's waiting, and exactly one "next action".
 *
 * Pipeline:
 *   New → Quoted → Approved (waiting) → Ready to schedule → Scheduled →
 *   Dispatched → On the way → On site → Completed → Invoiced → Paid
 *
 * Use getJobStage() everywhere (job list, job detail, dispatcher, tech app)
 * so wording is identical across the product.
 */

import type { Job, OrgWorkflowSettings } from '../types';

export type StageKey =
    | 'new' | 'quoted' | 'waiting' | 'ready' | 'scheduled' | 'dispatched'
    | 'en_route' | 'on_site' | 'completed' | 'invoiced' | 'paid' | 'cancelled';

export type NextActionId =
    | 'create_quote' | 'view_quote' | 'collect_deposit' | 'order_parts' | 'schedule'
    | 'dispatch' | 'await_ack' | 'accept' | 'start_driving' | 'check_in' | 'complete'
    | 'create_invoice' | 'send_invoice' | 'record_payment' | 'none';

export interface JobStage {
    key: StageKey;
    label: string;
    /** Tailwind classes for a pill badge */
    badgeClass: string;
    /** Short explanation shown under the label, e.g. "Waiting on deposit" */
    detail?: string;
    nextAction: { id: NextActionId; label: string };
    /** Ordered index for progress bars (0-based) */
    step: number;
}

export const PIPELINE_STEPS: Array<{ key: StageKey; label: string }> = [
    { key: 'new', label: 'New' },
    { key: 'quoted', label: 'Quoted' },
    { key: 'ready', label: 'Approved' },
    { key: 'scheduled', label: 'Scheduled' },
    { key: 'dispatched', label: 'Dispatched' },
    { key: 'en_route', label: 'On the way' },
    { key: 'on_site', label: 'On site' },
    { key: 'completed', label: 'Completed' },
    { key: 'invoiced', label: 'Invoiced' },
];

const BADGE: Record<StageKey, string> = {
    new: 'bg-slate-100 text-slate-700 border-slate-200',
    quoted: 'bg-violet-50 text-violet-700 border-violet-200',
    waiting: 'bg-amber-50 text-amber-800 border-amber-200',
    ready: 'bg-sky-50 text-sky-700 border-sky-200',
    scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
    dispatched: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    en_route: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    on_site: 'bg-orange-50 text-orange-700 border-orange-200',
    completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    invoiced: 'bg-teal-50 text-teal-700 border-teal-200',
    paid: 'bg-green-100 text-green-800 border-green-300',
    cancelled: 'bg-gray-100 text-gray-500 border-gray-200',
};

const STEP_INDEX: Record<StageKey, number> = {
    new: 0, quoted: 1, waiting: 2, ready: 2, scheduled: 3, dispatched: 4,
    en_route: 5, on_site: 6, completed: 7, invoiced: 8, paid: 8, cancelled: 0,
};

function make(key: StageKey, label: string, nextAction: JobStage['nextAction'], detail?: string): JobStage {
    return { key, label, badgeClass: BADGE[key], detail, nextAction, step: STEP_INDEX[key] };
}

/** True when a job is awaiting intake review or quote approval/send before scheduling. */
export function isPendingIntakeOrQuoteJob(job: Partial<Job>): boolean {
    if (job.archived) return false;
    return job.status === 'pending' || job.status === 'quote_pending';
}

/** Formats Firestore Timestamp, seconds object, ISO string, or Date cleanly; returns fallback on `{}` / invalid dates. */
export function formatSafeDateLabel(raw: any, fallback = ''): string {
    if (!raw) return fallback;
    try {
        let d: Date;
        if (typeof raw?.toDate === 'function') {
            d = raw.toDate();
        } else if (typeof raw === 'object' && typeof raw.seconds === 'number') {
            d = new Date(raw.seconds * 1000);
        } else if (raw instanceof Date) {
            d = raw;
        } else if (typeof raw === 'string' || typeof raw === 'number') {
            d = new Date(raw);
        } else {
            return fallback;
        }
        return d instanceof Date && !isNaN(d.getTime()) ? d.toLocaleDateString() : fallback;
    } catch {
        return fallback;
    }
}

/** True when an approved job is waiting to be put on the calendar. */
export function isAwaitingSchedule(job: Partial<Job>): boolean {
    if (job.status === 'unscheduled') return true;
    // Legacy: approved jobs used to be left in 'pending'
    return job.status === 'pending' && (job as any).quoteStatus === 'approved';
}

export interface StageContext {
    workflow?: Pick<OrgWorkflowSettings, 'teamType' | 'requireDispatchAck'> & Partial<Pick<OrgWorkflowSettings, 'schedulingMode'>>;
    /** Linked invoice status if known: draft | sent | paid | partial | overdue | void */
    invoiceStatus?: string;
    /** Viewing as the assigned tech (changes the next action wording) */
    viewerIsTech?: boolean;
}

export function getJobStage(job: Partial<Job>, ctx: StageContext = {}): JobStage {
    const solo = ctx.workflow?.teamType === 'solo';
    const status = job.status;

    if (status === 'cancelled') return make('cancelled', 'Cancelled', { id: 'none', label: '' });

    if (status === 'completed') {
        const inv = ctx.invoiceStatus;
        if (inv === 'paid') return make('paid', 'Paid', { id: 'none', label: '' });
        if (inv && ['sent', 'partial', 'overdue'].includes(inv)) {
            return make('invoiced', 'Invoiced', { id: 'record_payment', label: 'Record payment' },
                inv === 'overdue' ? 'Payment overdue' : inv === 'partial' ? 'Partially paid' : 'Waiting for payment');
        }
        if (job.invoice_id || inv === 'draft') {
            return make('completed', 'Completed', { id: 'send_invoice', label: 'Review & send invoice' }, 'Draft invoice ready');
        }
        return make('completed', 'Completed', { id: 'create_invoice', label: 'Create invoice' });
    }

    if (status === 'in_progress') return make('on_site', 'On site', { id: 'complete', label: 'Complete job' });
    if (status === 'en_route') return make('en_route', 'On the way', { id: 'check_in', label: 'Check in on site' });

    if (status === 'dispatched') {
        const acked = !!job.dispatch_acknowledged_at;
        const needsAck = !!ctx.workflow?.requireDispatchAck && !solo;
        if (ctx.viewerIsTech) {
            return needsAck && !acked
                ? make('dispatched', 'Dispatched', { id: 'accept', label: 'Accept job' }, 'Please confirm you got this job')
                : make('dispatched', 'Dispatched', { id: 'start_driving', label: 'Start driving' });
        }
        return needsAck && !acked
            ? make('dispatched', 'Dispatched', { id: 'await_ack', label: 'Waiting for tech to accept' }, 'Tech has not confirmed yet')
            : make('dispatched', 'Dispatched', { id: 'none', label: '' }, acked ? 'Tech confirmed' : undefined);
    }

    if (status === 'scheduled') {
        // Solo businesses skip the dispatch step — they just start driving.
        if (solo || ctx.viewerIsTech) return make('scheduled', 'Scheduled', { id: 'start_driving', label: 'Start driving' });
        return make('scheduled', 'Scheduled', { id: 'dispatch', label: 'Dispatch to tech' });
    }

    if (isAwaitingSchedule(job)) {
        const blockers = job.blockers || [];
        if (blockers.includes('deposit')) {
            return make('waiting', 'Approved — waiting', { id: 'collect_deposit', label: 'Collect deposit' }, 'Waiting on deposit');
        }
        if (blockers.includes('parts')) {
            return make('waiting', 'Approved — waiting', { id: 'order_parts', label: 'Check parts orders' }, 'Waiting on parts');
        }
        const warn = (job.scheduling_warnings || [])[0];
        const autoFailed = (job as any).autoScheduleFailed ? 'Auto-booking could not find a slot' : undefined;
        return make('ready', 'Ready to schedule', { id: 'schedule', label: 'Schedule' }, warn || autoFailed);
    }

    if (status === 'quote_pending') return make('quoted', 'Quoted', { id: 'view_quote', label: 'View quote' }, 'Waiting for customer');

    // 'pending' (and anything unknown) = new request
    return make('new', 'New request', { id: 'create_quote', label: 'Create quote' });
}


// ── Approved Quote Deposit & Next-Step Progress ────────────────────────────

export interface QuoteProgressInput {
    id?: string;
    status?: string;
    jobId?: string;
    job_id?: string;
    approvedAt?: unknown;
    depositCondition?: string;
    lineItems?: Array<{
        type?: string;
        isOptional?: boolean;
        queuedForProcurement?: boolean;
        equipmentBillingType?: string;
    }>;
    agreement?: {
        requiresDeposit?: boolean;
        depositAmount?: number;
        depositPercent?: number;
        depositPaid?: boolean;
        depositPaidAt?: unknown;
        depositPaymentMethod?: string;
    } | null;
}

export interface QuoteDepositState {
    required: boolean;
    paid: boolean;
    pending: boolean;
    amount: number;
    paidAt: Date | null;
    paymentMethod?: string;
    isPaidEstimate: boolean;
}

export interface QuotePartsState {
    required: boolean;
    ordered: boolean;
    ready: boolean;
    pendingOrder: boolean;
    itemCount: number;
}

export type QuoteProgressTone = 'emerald' | 'amber' | 'blue' | 'slate';
export type QuoteProgressDestination = 'calendar' | 'purchase_orders' | 'job' | 'quote';

export interface QuoteNextStepAction {
    id: 'order_parts' | 'view_po' | 'schedule' | 'view_schedule' | 'open_job' | 'view_quote';
    label: string;
    destination: QuoteProgressDestination;
    tooltip: string;
    tone: QuoteProgressTone;
}

export interface ApprovedQuoteProgress {
    deposit: QuoteDepositState;
    parts: QuotePartsState;
    lastAction: string;
    nextStep: string;
    buttonLabel: string;
    tooltip: string;
    tone: QuoteProgressTone;
    destination: QuoteProgressDestination;
    actions: QuoteNextStepAction[];
    stageKey?: StageKey;
}

function parseTimestampSafe(raw: unknown): Date | null {
    if (!raw) return null;
    if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
    if (typeof raw === 'object' && raw !== null) {
        const obj = raw as { toDate?: () => Date; seconds?: number };
        if (typeof obj.toDate === 'function') {
            const d = obj.toDate();
            return d instanceof Date && !Number.isNaN(d.getTime()) ? d : null;
        }
        if (typeof obj.seconds === 'number') {
            const d = new Date(obj.seconds * 1000);
            return Number.isNaN(d.getTime()) ? null : d;
        }
    }
    if (typeof raw === 'string' || typeof raw === 'number') {
        const d = new Date(raw);
        return Number.isNaN(d.getTime()) ? null : d;
    }
    return null;
}

function formatMonthDay(raw: unknown): string {
    const d = parseTimestampSafe(raw);
    if (!d) return '';
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(d);
}

function formatCurrencyAmount(amount: number): string {
    return `$${amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Derive unified deposit status across a quote and its linked job so stale blockers never hide collected deposits.
 */
export function getQuoteDepositState(
    quote?: QuoteProgressInput | null,
    job?: Partial<Job> | null
): QuoteDepositState {
    const jobAny = job as (Partial<Job> & {
        deposit_required?: boolean;
        deposit_paid?: boolean;
        deposit_paid_at?: unknown;
        deposit_amount?: number;
    }) | null | undefined;
    const paid = Boolean(quote?.agreement?.depositPaid || jobAny?.deposit_paid);
    const rawAmount = Number(quote?.agreement?.depositAmount ?? jobAny?.deposit_amount ?? 0);
    const amount = Number.isFinite(rawAmount) && rawAmount > 0 ? Math.round(rawAmount * 100) / 100 : 0;
    const required = Boolean(
        quote?.agreement?.requiresDeposit ||
        jobAny?.deposit_required ||
        paid ||
        amount > 0
    );
    const pending = required && !paid;
    const paidAt = parseTimestampSafe(quote?.agreement?.depositPaidAt ?? jobAny?.deposit_paid_at);
    return {
        required,
        paid,
        pending,
        amount,
        paidAt,
        paymentMethod: quote?.agreement?.depositPaymentMethod,
        isPaidEstimate: quote?.depositCondition === 'paid_estimate',
    };
}

/**
 * Derive unified parts/materials procurement status across quote line items and linked job.
 */
export function getQuotePartsState(
    quote?: QuoteProgressInput | null,
    job?: Partial<Job> | null
): QuotePartsState {
    const jobAny = job as (Partial<Job> & {
        parts_needed?: boolean;
        parts_ready?: boolean;
        parts_procurement_status?: string;
        materials_needed?: Array<{ received?: boolean }>;
        has_pending_po?: boolean;
        active_po_id?: string;
        expectedPartsArrivalDate?: unknown;
    }) | null | undefined;
    const lineItems = Array.isArray(quote?.lineItems) ? quote.lineItems : [];
    const quotePartItems = lineItems.filter(
        (li) => !li?.isOptional && (li?.type === 'material' || li?.type === 'equipment')
    );
    const materialsNeeded = Array.isArray(jobAny?.materials_needed) ? jobAny.materials_needed : [];
    const procurementStatus = String(jobAny?.parts_procurement_status || '').toLowerCase();

    const ready = Boolean(
        jobAny?.parts_ready ||
        procurementStatus === 'ready' ||
        procurementStatus === 'resolved' ||
        (materialsNeeded.length > 0 && materialsNeeded.every((m) => m?.received === true))
    );
    const ordered = !ready && Boolean(
        procurementStatus === 'ordered' ||
        procurementStatus === 'partially_received' ||
        jobAny?.has_pending_po ||
        jobAny?.active_po_id ||
        jobAny?.expectedPartsArrivalDate
    );
    const required = Boolean(
        jobAny?.parts_needed ||
        materialsNeeded.length > 0 ||
        quotePartItems.length > 0 ||
        job?.blockers?.includes('parts') ||
        procurementStatus === 'needed' ||
        ordered
    );
    const pendingOrder = required && !ready && !ordered;
    const itemCount = Math.max(quotePartItems.length, materialsNeeded.length);

    return { required, ordered, ready, pendingOrder, itemCount };
}

function buildProgressResult(
    deposit: QuoteDepositState,
    parts: QuotePartsState,
    lastAction: string,
    nextStep: string,
    tone: QuoteProgressTone,
    actions: QuoteNextStepAction[],
    stageKey?: StageKey
): ApprovedQuoteProgress {
    const primary = actions[actions.length - 1];
    return {
        deposit,
        parts,
        lastAction,
        nextStep,
        buttonLabel: primary.label,
        tooltip: primary.tooltip,
        tone,
        destination: primary.destination,
        actions,
        stageKey,
    };
}

/**
 * Compute accurate LAST action, NEXT step, 1- or 2-part CTA buttons, and tone for an approved quote.
 */
export function getApprovedQuoteProgress(
    quote: QuoteProgressInput,
    job?: Partial<Job> | null,
    ctx: StageContext = {}
): ApprovedQuoteProgress {
    const deposit = getQuoteDepositState(quote, job);
    const parts = getQuotePartsState(quote, job);
    const linkedJobId = job?.id || quote.job_id || quote.jobId;
    const destination: QuoteProgressDestination = linkedJobId ? 'job' : 'quote';
    const approvedDateLabel = formatMonthDay(quote.approvedAt);
    const depositDateLabel = formatMonthDay(deposit.paidAt);

    let lastAction: string;
    if (deposit.paid) {
        const feeNoun = deposit.isPaidEstimate ? 'estimate fee' : 'deposit';
        const paidLabel = deposit.amount > 0
            ? `${formatCurrencyAmount(deposit.amount)} ${feeNoun} paid`
            : `${deposit.isPaidEstimate ? 'Estimate fee' : 'Deposit'} paid`;
        if (depositDateLabel && approvedDateLabel && depositDateLabel !== approvedDateLabel) {
            lastAction = `Approved ${approvedDateLabel} • ${paidLabel} (${depositDateLabel})`;
        } else {
            const onDate = depositDateLabel || approvedDateLabel;
            lastAction = onDate
                ? `Approved & ${paidLabel} on ${onDate}`
                : `Approved & ${paidLabel}`;
        }
    } else {
        lastAction = approvedDateLabel
            ? `Customer approved on ${approvedDateLabel}`
            : 'Customer approved proposal';
    }

    const partsAction: QuoteNextStepAction | null = linkedJobId && parts.required && !parts.ready
        ? (parts.pendingOrder
            ? {
                id: 'order_parts',
                label: 'Order Parts',
                destination: 'purchase_orders',
                tooltip: 'Open Purchase Orders focused on parts required for this order',
                tone: 'amber',
            }
            : {
                id: 'view_po',
                label: 'View PO',
                destination: 'purchase_orders',
                tooltip: 'Open active Purchase Orders for this order',
                tone: 'blue',
            })
        : null;

    if (!job) {
        if (deposit.pending) {
            const feeNoun = deposit.isPaidEstimate ? 'estimate fee' : 'deposit';
            return buildProgressResult(
                deposit,
                parts,
                lastAction,
                deposit.amount > 0
                    ? `Awaiting ${formatCurrencyAmount(deposit.amount)} ${feeNoun} before scheduling`
                    : `Awaiting customer ${feeNoun} before scheduling`,
                'amber',
                [{
                    id: linkedJobId ? 'open_job' : 'view_quote',
                    label: linkedJobId ? 'Open Job' : 'View Quote',
                    destination,
                    tooltip: 'Deposit must be collected before scheduling technician',
                    tone: 'amber',
                }]
            );
        }
        if (linkedJobId) {
            const schedAction: QuoteNextStepAction = {
                id: 'schedule',
                label: 'Schedule Job',
                destination: 'calendar',
                tooltip: 'Open Calendar scheduler focused on this job',
                tone: 'emerald',
            };
            const actions = partsAction ? [partsAction, schedAction] : [schedAction];
            const nextStep = partsAction
                ? (deposit.paid ? 'Deposit collected — order parts or schedule on calendar' : 'Order required parts or schedule on calendar')
                : (deposit.paid ? 'Deposit collected — schedule job on calendar' : 'Open Calendar to schedule job');
            return buildProgressResult(deposit, parts, lastAction, nextStep, 'emerald', actions);
        }
        return buildProgressResult(
            deposit,
            parts,
            lastAction,
            deposit.paid ? 'Deposit collected — create job to schedule' : 'Create job to schedule technician',
            'emerald',
            [{
                id: 'view_quote',
                label: 'View Quote',
                destination: 'quote',
                tooltip: 'View approved quote',
                tone: 'emerald',
            }]
        );
    }

    const normalizedJob: Partial<Job> & { deposit_paid?: boolean } = {
        ...job,
        deposit_paid: deposit.paid || Boolean((job as any).deposit_paid),
        blockers: deposit.paid && Array.isArray(job.blockers)
            ? job.blockers.filter((b) => b !== 'deposit')
            : job.blockers,
    };
    const stage = getJobStage(normalizedJob, ctx);
    const feeNoun = deposit.isPaidEstimate ? 'estimate fee' : 'deposit';

    if (deposit.pending || stage.nextAction.id === 'collect_deposit') {
        const depositSuffix = deposit.amount > 0 ? `${formatCurrencyAmount(deposit.amount)} ${feeNoun}` : feeNoun;
        const alreadyActive = ['scheduled', 'dispatched', 'en_route', 'on_site', 'completed', 'invoiced', 'paid'].includes(stage.key);
        return buildProgressResult(
            deposit,
            parts,
            lastAction,
            alreadyActive
                ? `${stage.label} — collect pending ${depositSuffix}`
                : `Awaiting ${depositSuffix} before scheduling`,
            'amber',
            [{
                id: linkedJobId ? 'open_job' : 'view_quote',
                label: linkedJobId ? 'Open Job' : 'View Quote',
                destination,
                tooltip: 'Open linked job to collect or record customer deposit',
                tone: 'amber',
            }],
            stage.key
        );
    }

    const jobAny = job as any;
    const schedStartLabel = formatMonthDay(jobAny.scheduled_start || jobAny.scheduled_at);
    const scheduleAction: QuoteNextStepAction = {
        id: 'schedule',
        label: 'Schedule Job',
        destination: linkedJobId ? 'calendar' : 'quote',
        tooltip: 'Open Calendar scheduler focused on this job',
        tone: 'emerald',
    };

    switch (stage.key) {
        case 'waiting': {
            const waitingParts = stage.nextAction.id === 'order_parts' || job.blockers?.includes('parts') || jobAny.status === 'pending_parts';
            if (waitingParts && partsAction) {
                const countLabel = parts.itemCount > 0 ? ` (${parts.itemCount})` : '';
                return buildProgressResult(
                    deposit,
                    parts,
                    lastAction,
                    parts.pendingOrder
                        ? (deposit.paid
                            ? `Deposit paid — waiting on required parts${countLabel}`
                            : `Order required parts${countLabel} or schedule`)
                        : 'Parts on order — awaiting delivery or schedule manually',
                    'amber',
                    [partsAction, scheduleAction],
                    stage.key
                );
            }
            return buildProgressResult(
                deposit,
                parts,
                lastAction,
                waitingParts
                    ? (deposit.paid ? 'Deposit collected — waiting on required parts' : 'Order / receive required parts before scheduling')
                    : (stage.detail ? `Waiting: ${stage.detail}` : 'Resolve job blockers before scheduling'),
                'amber',
                [{
                    id: 'open_job',
                    label: 'Open Job',
                    destination,
                    tooltip: 'Open linked job to resolve scheduling blockers',
                    tone: 'amber',
                }],
                stage.key
            );
        }
        case 'new':
        case 'quoted':
        case 'ready': {
            let nextStep: string;
            if (partsAction) {
                const countLabel = parts.itemCount > 0 ? ` (${parts.itemCount})` : '';
                if (parts.pendingOrder) {
                    nextStep = jobAny.autoScheduleFailed
                        ? (deposit.paid
                            ? `Deposit paid — order parts${countLabel} or schedule manually`
                            : `Order parts${countLabel} or schedule manually`)
                        : (deposit.paid
                            ? `Deposit collected — order parts${countLabel} or schedule`
                            : `Order required parts${countLabel} or schedule`);
                } else {
                    nextStep = jobAny.autoScheduleFailed
                        ? 'Parts on order — auto-schedule found no slot; schedule manually'
                        : 'Parts on order — ready to schedule on calendar';
                }
            } else if (jobAny.autoScheduleFailed) {
                nextStep = deposit.paid
                    ? 'Deposit collected — auto-schedule found no slot; schedule manually'
                    : 'Auto-schedule found no slot — schedule technician manually';
            } else if (ctx.workflow?.schedulingMode === 'customer_picks') {
                nextStep = deposit.paid
                    ? 'Deposit collected — awaiting time selection or manual schedule'
                    : 'Awaiting customer time selection or manual schedule';
            } else {
                nextStep = deposit.paid
                    ? 'Deposit collected — ready to schedule on calendar'
                    : 'Ready to schedule technician on calendar';
            }
            const actions = partsAction ? [partsAction, scheduleAction] : [scheduleAction];
            return buildProgressResult(deposit, parts, lastAction, nextStep, 'emerald', actions, stage.key);
        }
        case 'scheduled': {
            const techName = job.assigned_tech_name;
            let nextStep: string;
            if (stage.nextAction.id === 'start_driving') {
                nextStep = schedStartLabel
                    ? `Scheduled (${schedStartLabel}) — start driving when ready`
                    : 'Scheduled on calendar — start driving when ready';
            } else if (techName) {
                nextStep = schedStartLabel
                    ? `Scheduled for ${techName} (${schedStartLabel}) — dispatch when ready`
                    : `Scheduled for ${techName} — dispatch when ready`;
            } else {
                nextStep = schedStartLabel
                    ? `Scheduled (${schedStartLabel}) — assign & dispatch tech`
                    : 'Job scheduled on timeline — dispatch when ready';
            }
            const actions: QuoteNextStepAction[] = partsAction
                ? [
                    partsAction,
                    {
                        id: 'view_schedule',
                        label: 'View Schedule',
                        destination: 'calendar',
                        tooltip: 'View scheduled job on Calendar',
                        tone: 'emerald',
                    },
                ]
                : [{
                    id: 'open_job',
                    label: 'Open Job',
                    destination,
                    tooltip: 'Open scheduled job on dispatch timeline',
                    tone: 'emerald',
                }];
            return buildProgressResult(deposit, parts, lastAction, nextStep, 'emerald', actions, stage.key);
        }
        case 'dispatched':
            return buildProgressResult(
                deposit,
                parts,
                lastAction,
                stage.nextAction.id === 'await_ack'
                    ? 'Dispatched — awaiting technician confirmation'
                    : 'Dispatched — technician ready to start driving',
                'blue',
                [{
                    id: 'open_job',
                    label: 'Open Job',
                    destination,
                    tooltip: 'Open dispatched job status',
                    tone: 'blue',
                }],
                stage.key
            );
        case 'en_route':
            return buildProgressResult(
                deposit,
                parts,
                lastAction,
                job.assigned_tech_name
                    ? `${job.assigned_tech_name} is en route to site`
                    : 'Technician en route to customer site',
                'blue',
                [{
                    id: 'open_job',
                    label: 'Open Job',
                    destination,
                    tooltip: 'View active job progress',
                    tone: 'blue',
                }],
                stage.key
            );
        case 'on_site':
            return buildProgressResult(
                deposit,
                parts,
                lastAction,
                'Work in progress on site — complete & invoice',
                'blue',
                [{
                    id: 'open_job',
                    label: 'Open Job',
                    destination,
                    tooltip: 'View active job progress',
                    tone: 'blue',
                }],
                stage.key
            );
        case 'completed':
            return buildProgressResult(
                deposit,
                parts,
                lastAction,
                stage.nextAction.id === 'send_invoice'
                    ? 'Work completed — review & send final invoice'
                    : 'Work completed — create final invoice',
                'emerald',
                [{
                    id: 'open_job',
                    label: 'Open Job',
                    destination,
                    tooltip: 'Open job to finalize invoice',
                    tone: 'emerald',
                }],
                stage.key
            );
        case 'invoiced':
            return buildProgressResult(
                deposit,
                parts,
                lastAction,
                'Final invoice sent — awaiting customer payment',
                'blue',
                [{
                    id: 'open_job',
                    label: 'Open Job',
                    destination,
                    tooltip: 'View invoice payment status',
                    tone: 'blue',
                }],
                stage.key
            );
        case 'paid':
            return buildProgressResult(
                deposit,
                parts,
                lastAction,
                'Job completed & paid in full',
                'slate',
                [{
                    id: 'open_job',
                    label: 'Open Job',
                    destination,
                    tooltip: 'View completed job archive',
                    tone: 'slate',
                }],
                stage.key
            );
        case 'cancelled':
        default:
            return buildProgressResult(
                deposit,
                parts,
                lastAction,
                'Linked job was cancelled',
                'slate',
                [{
                    id: 'open_job',
                    label: 'Open Job',
                    destination,
                    tooltip: 'View cancelled job details',
                    tone: 'slate',
                }],
                stage.key
            );
    }
}


/**
 * Convert a structured availability window (`day` as YYYY-MM-DD or weekday name, `startTime`)
 * into a datetime-local value (`YYYY-MM-DDTHH:mm`).
 */
export function resolveAvailabilityWindowDatetime(
    window?: { day?: string; startTime?: string; preferredTime?: string } | null,
    now: Date = new Date()
): string | null {
    if (!window) return null;
    const rawTime = (window.startTime || '').trim();
    let hhmm = '09:00';
    const timeMatch = rawTime.match(/^(\d{1,2}):(\d{2})$/);
    if (timeMatch) {
        hhmm = `${timeMatch[1].padStart(2, '0')}:${timeMatch[2]}`;
    } else if (window.preferredTime === 'afternoon') {
        hhmm = '13:00';
    } else if (window.preferredTime === 'evening') {
        hhmm = '17:00';
    }

    const rawDay = (window.day || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawDay)) {
        return `${rawDay}T${hhmm}`;
    }

    const dayLower = rawDay.toLowerCase();
    const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const targetDayIdx = weekdays.findIndex((wd) => wd === dayLower || (dayLower.length >= 3 && wd.startsWith(dayLower)));
    if (targetDayIdx >= 0) {
        const diff = (targetDayIdx - now.getDay() + 7) % 7;
        const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diff);
        const yyyy = target.getFullYear();
        const mm = String(target.getMonth() + 1).padStart(2, '0');
        const dd = String(target.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}T${hhmm}`;
    }

    return null;
}

/**
 * Determine which calendar date to focus for a job: scheduled date first, else earliest preferred window.
 */
export function getPreferredScheduleFocusDate(
    job?: Partial<Job> | null,
    now: Date = new Date()
): Date | null {
    if (!job) return null;
    const jobAny = job as any;
    const scheduled = parseTimestampSafe(jobAny.scheduled_at || jobAny.scheduled_start);
    if (scheduled) return scheduled;

    const windows: Array<{ day?: string; startTime?: string; preferredTime?: string }> =
        job.request?.availabilityWindows || jobAny.agreement?.availabilityWindows || [];
    const candidateDates = windows
        .map((w) => resolveAvailabilityWindowDatetime(w, now))
        .filter((s): s is string => Boolean(s))
        .map((s) => new Date(s))
        .filter((d) => !Number.isNaN(d.getTime()))
        .sort((a, b) => a.getTime() - b.getTime());

    return candidateDates[0] || null;
}


// ── Calendar Drag-and-Drop Availability Matching Helpers ───────────────────

export interface AvailabilityWindowInput {
    day?: string;
    startTime?: string;
    endTime?: string;
    preferredTime?: string;
}

function parseHourMinutePair(raw?: string): { hour: number; minute: number } | null {
    if (!raw || typeof raw !== 'string') return null;
    const match = raw.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return null;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
    return { hour, minute };
}

function resolveWindowTimeRangeMinutes(window: AvailabilityWindowInput): { startMin: number; endMin: number } | null {
    const startParsed = parseHourMinutePair(window.startTime);
    const endParsed = parseHourMinutePair(window.endTime);
    if (startParsed && endParsed) {
        return {
            startMin: startParsed.hour * 60 + startParsed.minute,
            endMin: endParsed.hour * 60 + endParsed.minute,
        };
    }
    const pref = (window.preferredTime || '').toLowerCase();
    if (pref === 'morning') return { startMin: 8 * 60, endMin: 12 * 60 };
    if (pref === 'afternoon') return { startMin: 12 * 60, endMin: 17 * 60 };
    if (pref === 'evening') return { startMin: 17 * 60, endMin: 20 * 60 };
    if (pref === 'anytime') return { startMin: 8 * 60, endMin: 18 * 60 };
    return null;
}

function formatHourShort(hour: number): string {
    const normalized = ((hour % 24) + 24) % 24;
    if (normalized === 0) return '12AM';
    if (normalized === 12) return '12PM';
    return normalized > 12 ? `${normalized - 12}PM` : `${normalized}AM`;
}

export function formatLocalDateKey(date: Date): string {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

/**
 * Extract structured availability windows from a job's request or signed quote agreement.
 */
export function getJobAvailabilityWindows(job?: Partial<Job> | null): AvailabilityWindowInput[] {
    if (!job) return [];
    const jobAny = job as any;
    if (Array.isArray(job.request?.availabilityWindows) && job.request!.availabilityWindows.length > 0) {
        return job.request!.availabilityWindows;
    }
    if (Array.isArray(jobAny.agreement?.availabilityWindows) && jobAny.agreement.availabilityWindows.length > 0) {
        return jobAny.agreement.availabilityWindows;
    }
    if (Array.isArray(jobAny.request?.availability) && jobAny.request.availability.length > 0) {
        const derived: AvailabilityWindowInput[] = [];
        for (const item of jobAny.request.availability) {
            const parsed = parseTimestampSafe(item);
            if (!parsed) continue;
            const startH = parsed.getHours();
            const endH = Math.min(20, startH + 2);
            derived.push({
                day: formatLocalDateKey(parsed),
                startTime: `${String(startH).padStart(2, '0')}:00`,
                endTime: `${String(endH).padStart(2, '0')}:00`,
            });
        }
        return derived;
    }
    return [];
}

/**
 * Check whether an availability window matches a specific calendar day and 1-hour slot starting at `slotHour`.
 */
export function isAvailabilityMatchForHour(
    window: AvailabilityWindowInput | null | undefined,
    slotDate: Date,
    slotHour: number,
    now: Date = new Date()
): boolean {
    if (!window) return false;
    const range = resolveWindowTimeRangeMinutes(window);
    if (!range) return false;

    const slotEnd = new Date(
        slotDate.getFullYear(),
        slotDate.getMonth(),
        slotDate.getDate(),
        slotHour + 1,
        0,
        0,
        0
    );
    if (slotEnd.getTime() <= now.getTime()) return false;

    const windowDay = (window.day || '').trim().toLowerCase();
    if (!windowDay) return false;

    const dateStr = formatLocalDateKey(slotDate);
    const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const slotDayName = weekdays[slotDate.getDay()];

    let isDateMatch = false;
    if (windowDay === dateStr) {
        isDateMatch = true;
    } else if (windowDay === slotDayName || (windowDay.length >= 3 && slotDayName.startsWith(windowDay))) {
        const slotMidnight = new Date(slotDate.getFullYear(), slotDate.getMonth(), slotDate.getDate());
        const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const daysDiff = Math.round((slotMidnight.getTime() - nowMidnight.getTime()) / (24 * 60 * 60 * 1000));
        if (daysDiff >= 0 && daysDiff <= 14) {
            isDateMatch = true;
        }
    }

    if (!isDateMatch) return false;

    const slotStartMin = slotHour * 60;
    const slotEndMin = (slotHour + 1) * 60;
    return slotStartMin < range.endMin && slotEndMin > range.startMin;
}

/**
 * Summarize all requested hours for a job on a given calendar day (works uniformly for Day, Week, and Month views).
 */
export function getMatchingAvailabilitySummaryForDate(
    job: Partial<Job> | null | undefined,
    date: Date,
    hoursRange: { start: number; end: number } = { start: 6, end: 20 },
    now: Date = new Date()
): { matched: boolean; hours: number[]; firstHour: number | null; rangeLabel: string } {
    const windows = getJobAvailabilityWindows(job);
    if (windows.length === 0) {
        return { matched: false, hours: [], firstHour: null, rangeLabel: '' };
    }

    const hours: number[] = [];
    for (let h = hoursRange.start; h < hoursRange.end; h++) {
        if (windows.some((w) => isAvailabilityMatchForHour(w, date, h, now))) {
            hours.push(h);
        }
    }

    if (hours.length === 0) {
        return { matched: false, hours: [], firstHour: null, rangeLabel: '' };
    }

    const firstHour = hours[0];
    const lastHour = hours[hours.length - 1];
    return {
        matched: true,
        hours,
        firstHour,
        rangeLabel: `${formatHourShort(firstHour)}–${formatHourShort(lastHour + 1)}`,
    };
}

/**
 * Resolve the best drop Date/Time when dropping a job onto a full-day cell (Month or Week view).
 */
export function getPreferredDropDateTime(
    job: Partial<Job> | null | undefined,
    day: Date,
    fallbackHour: number = 9,
    now: Date = new Date()
): Date {
    const summary = getMatchingAvailabilitySummaryForDate(job, day, { start: 6, end: 20 }, now);
    const targetHour = summary.firstHour !== null ? summary.firstHour : fallbackHour;
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), targetHour, 0, 0, 0);
}

/**
 * Format compact customer preferred day/time labels for drag hint banners.
 */
export function getJobAvailabilityBadgeList(job: Partial<Job> | null | undefined): string[] {
    const windows = getJobAvailabilityWindows(job);
    return windows.map((w) => {
        const range = resolveWindowTimeRangeMinutes(w);
        const timeStr = range
            ? `${formatHourShort(Math.floor(range.startMin / 60))}–${formatHourShort(Math.ceil(range.endMin / 60))}`
            : (w.preferredTime || '');
        const rawDay = (w.day || '').trim();
        let dayLabel = rawDay;
        if (/^\d{4}-\d{2}-\d{2}$/.test(rawDay)) {
            const [y, m, d] = rawDay.split('-').map(Number);
            dayLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(y, m - 1, d));
        } else if (rawDay.length > 0) {
            dayLabel = rawDay.charAt(0).toUpperCase() + rawDay.slice(1, 3);
        }
        return timeStr ? `${dayLabel} (${timeStr})` : dayLabel;
    }).filter(Boolean);
}
