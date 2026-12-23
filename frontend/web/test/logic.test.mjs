// Frontend pure-logic tests (no browser). Run: npm run test:logic
// Bundles the TS modules with esbuild, then exercises them with node:test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, '..', 'src', 'lib');
const out = mkdtempSync(join(tmpdir(), 'fsm-logic-'));

function load(name) {
    const file = join(out, `${name}.cjs`);
    const r = buildSync({ entryPoints: [join(src, `${name}.ts`)], bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'silent' });
    writeFileSync(file, r.outputFiles[0].text);
    return createRequire(import.meta.url)(file);
}

const { buildInvoice, normalizeTaxRate, actualLaborMinutes } = load('invoiceBuilder');
const { getJobStage, isAwaitingSchedule, isPendingIntakeOrQuoteJob, formatSafeDateLabel, getQuoteDepositState, getQuotePartsState, getApprovedQuoteProgress, resolveAvailabilityWindowDatetime, getPreferredScheduleFocusDate, getJobAvailabilityWindows, isAvailabilityMatchForHour, getMatchingAvailabilitySummaryForDate, getPreferredDropDateTime, getJobAvailabilityBadgeList } = load('jobStage');
const { isTermsAgreementRequired, isQuotePendingTechReview, formatCustomerScopeOfWork, formatCustomerLineItemDescription, isInternalOnlyLineItem, getQuoteModificationSummary, buildCustomerQuoteBreakdown, buildQuoteSmsBody, buildCustomerQuoteSubmissionEntries, getVisibleCustomerMessages, getConfiguredRegions, appendRegionVersionSnapshot } = load('quoteTerms');
const { buildLegalDocxBytes, buildLegalDocumentFilename, sanitizePdfText, buildLegalDocumentMailtoUrl } = load('legalDocExport');
const { resolveAutomationSettings, buildAutomationUpdatePayload } = load('automationModes');
const { resolveOrgHourlyRate, resolveOrgMaterialMarkup, resolveOrgTravelFee, getTradeAutoFillPresets } = load('rateResolution');
const { formatServiceEmailAddress, extractAliasLabel, formatAliasEmailAddress, buildStoredAliasEntry } = load('emailAddressUtils');
const { normalizeHostnameInput, extractApexDomain, isValidHostnameInput, extractCustomDomainString, isPlatformHost, buildPortalUrlFromOrg, REGISTRAR_TIPS, resolvePortalLoginButtonText, formatPortalAuthError, buildBindZoneFile } = load('customDomainHelper');
const { isSoloTechnicianAccount, canAccessOrgSetup, getTechProfileFeatureLocks, resolveSoloOrgSyncedProfile } = load('techProfileMode');
const { normalizeTotpCode, isValidTotpCode, normalizeMfaDisplayName, normalizePhoneE164, isValidPhoneE164, getPreferredMfaHintIndex, formatMfaHintLabel, formatMfaError } = load('mfaHelper');
const { generateAIScopeModification } = load('aiScopeModifier');

// ── invoiceBuilder ─────────────────────────────────────────
test('fixed: quote lines, skip unselected optional + company expense, discount, tax, deposit', () => {
    const quote = {
        billingType: 'fixed', taxRate: 4.712, discount: 50,
        lineItems: [
            { description: 'Install', quantity: 1, unitPrice: 1000 },
            { description: 'Optional upgrade', quantity: 1, unitPrice: 300, isOptional: true },
            { description: 'Truck rental', quantity: 1, unitPrice: 80, isCompanyExpense: true },
            { description: 'Part', quantity: 2, unitPrice: 25, taxable: true },
        ],
    };
    const job = { deposit_paid: true, deposit_amount: 200 };
    const inv = buildInvoice({ job, quote });
    assert.equal(inv.billingType, 'fixed');
    assert.equal(inv.items.length, 3); // install, part, discount
    assert.equal(inv.subtotal, 1000);   // 1000 + 50 - 50
    assert.equal(inv.tax_amount, Math.round(1050 * 0.04712 * 100) / 100); // discount line not taxable
    assert.equal(inv.deposit_applied, 200);
    assert.equal(inv.balance_due, Math.round((inv.total - 200) * 100) / 100);
});

test('fixed: approved amendments added, sms_pending ignored, overruns added', () => {
    const quote = { billingType: 'fixed', taxRate: 0, lineItems: [{ description: 'Base', quantity: 1, unitPrice: 500 }] };
    const job = {
        scope_amendments: [
            { approvedVia: 'signature', items: [{ description: 'Extra valve', quantity: 1, unitPrice: 120 }] },
            { approvedVia: 'sms_pending', items: [{ description: 'Not yet', quantity: 1, unitPrice: 999 }] },
        ],
    };
    const inv = buildInvoice({ job, quote, approvedOverruns: [{ reason: 'Rot', additionalTotal: 80 }] });
    assert.equal(inv.subtotal, 700);
    assert.ok(inv.items.some(i => i.kind === 'amendment'));
    assert.ok(!inv.items.some(i => i.description.includes('Not yet')));
});

test('T&M: labor hours x rate, materials x markup, trip fee, not-to-exceed flag', () => {
    const quote = { billingType: 'time_and_materials', taxRate: 0, tmTerms: { laborRate: 100, materialMarkup: 20, tripFee: 50, notToExceed: 300 } };
    const job = {
        costs: { labor: { actualMinutes: 150 }, parts: { items: [{ name: 'Pipe', quantity: 2, unitCost: 10 }] } },
    };
    const inv = buildInvoice({ job, quote });
    assert.equal(inv.billingType, 'time_and_materials');
    const labor = inv.items.find(i => i.kind === 'labor');
    assert.equal(labor.quantity, 2.5);
    assert.equal(labor.total, 250);
    assert.equal(inv.items.find(i => i.kind === 'material').total, 24);
    assert.equal(inv.subtotal, 324);
    assert.equal(inv.exceedsCap, true);
});

test('T&M without quote uses org defaults and actual start/end', () => {
    const job = { billingType: 'time_and_materials', actual_start: '2026-10-01T10:00:00Z', actual_end: '2026-10-01T11:30:00Z' };
    assert.equal(actualLaborMinutes(job), 90);
    const inv = buildInvoice({ job, quote: null, defaults: { laborRate: 80, materialMarkup: 0 } });
    assert.equal(inv.subtotal, 120);
});

test('tax rate accepts percent or decimal', () => {
    assert.equal(normalizeTaxRate(4.712), 0.04712);
    assert.equal(normalizeTaxRate(0.05), 0.05);
    assert.equal(normalizeTaxRate(undefined), 0);
});

// ── jobStage ───────────────────────────────────────────────
const team = { teamType: 'small_team', requireDispatchAck: true };
const solo = { teamType: 'solo', requireDispatchAck: false };

test('approved job waiting on deposit vs ready', () => {
    assert.equal(getJobStage({ status: 'unscheduled', blockers: ['deposit'] }, { workflow: team }).nextAction.id, 'collect_deposit');
    assert.equal(getJobStage({ status: 'unscheduled', blockers: ['parts'] }, { workflow: team }).detail, 'Waiting on parts');
    assert.equal(getJobStage({ status: 'unscheduled', blockers: [] }, { workflow: team }).key, 'ready');
    assert.equal(isAwaitingSchedule({ status: 'pending', quoteStatus: 'approved' }), true);
});

test('scheduled → dispatch for teams, start driving for solo', () => {
    assert.equal(getJobStage({ status: 'scheduled' }, { workflow: team }).nextAction.id, 'dispatch');
    assert.equal(getJobStage({ status: 'scheduled' }, { workflow: solo }).nextAction.id, 'start_driving');
});

test('dispatched: tech must accept when required', () => {
    assert.equal(getJobStage({ status: 'dispatched' }, { workflow: team, viewerIsTech: true }).nextAction.id, 'accept');
    assert.equal(getJobStage({ status: 'dispatched' }, { workflow: team }).nextAction.id, 'await_ack');
    assert.equal(getJobStage({ status: 'dispatched', dispatch_acknowledged_at: new Date() }, { workflow: team, viewerIsTech: true }).nextAction.id, 'start_driving');
    assert.equal(getJobStage({ status: 'dispatched' }, { workflow: { teamType: 'small_team', requireDispatchAck: false }, viewerIsTech: true }).nextAction.id, 'start_driving');
});

test('completed → invoice states', () => {
    assert.equal(getJobStage({ status: 'completed' }).nextAction.id, 'create_invoice');
    assert.equal(getJobStage({ status: 'completed', invoice_id: 'x' }).nextAction.id, 'send_invoice');
    assert.equal(getJobStage({ status: 'completed' }, { invoiceStatus: 'paid' }).key, 'paid');
});

test('approved quote progress reflects collected deposit vs unpaid deposit and linked job stage', () => {
    // 1. Test 8 scenario: deposit paid + unscheduled + autoScheduleFailed
    const test8Quote = {
        id: 'tmkKqmPTHFvEaGWbqySt',
        status: 'approved',
        job_id: 'fNoM4U6oDN0r89VYTyCa',
        approvedAt: '2026-12-22T23:55:27.366Z',
        agreement: {
            requiresDeposit: true,
            depositAmount: 10,
            depositPaid: true,
            depositPaidAt: '2026-12-22T23:55:57.196Z',
            depositPaymentMethod: 'card',
        },
    };
    const test8Job = {
        id: 'fNoM4U6oDN0r89VYTyCa',
        status: 'unscheduled',
        deposit_required: true,
        deposit_amount: 10,
        deposit_paid: true,
        blockers: [],
        ready_to_schedule: true,
        autoScheduleFailed: true,
    };
    const test8Progress = getApprovedQuoteProgress(test8Quote, test8Job, { workflow: solo });
    assert.equal(test8Progress.deposit.paid, true);
    assert.equal(test8Progress.deposit.pending, false);
    assert.equal(test8Progress.deposit.amount, 10);
    assert.match(test8Progress.lastAction, /\$10\.00 deposit paid/i);
    assert.doesNotMatch(test8Progress.nextStep, /collect deposit/i);
    assert.match(test8Progress.nextStep, /auto-schedule found no slot/i);
    assert.equal(test8Progress.buttonLabel, 'Schedule Job');
    assert.equal(test8Progress.destination, 'calendar');
    assert.equal(test8Progress.tone, 'emerald');

    // 1b. Test 8 with required parts -> 2-part next step buttons (Order Parts + Schedule Job)
    const test8WithPartsQuote = {
        ...test8Quote,
        lineItems: [
            { type: 'labor', description: 'Installation — Labor' },
            { type: 'material', description: '20-Amp 125V Duplex Receptacle' },
            { type: 'material', description: '12/2 Non-Metallic Sheathed Cable' },
        ],
    };
    const test8WithPartsJob = {
        ...test8Job,
        parts_procurement_status: 'needed',
        parts_ready: false,
        materials_needed: [{ name: '20-Amp 125V Duplex Receptacle', received: false }],
    };
    const dualProgress = getApprovedQuoteProgress(test8WithPartsQuote, test8WithPartsJob, { workflow: solo });
    assert.equal(dualProgress.parts.required, true);
    assert.equal(dualProgress.parts.pendingOrder, true);
    assert.equal(dualProgress.actions.length, 2);
    assert.equal(dualProgress.actions[0].id, 'order_parts');
    assert.equal(dualProgress.actions[0].label, 'Order Parts');
    assert.equal(dualProgress.actions[0].destination, 'purchase_orders');
    assert.equal(dualProgress.actions[1].id, 'schedule');
    assert.equal(dualProgress.actions[1].label, 'Schedule Job');
    assert.equal(dualProgress.actions[1].destination, 'calendar');
    assert.match(dualProgress.nextStep, /order parts/i);

    // 1c. PO already created -> View PO + Schedule Job; once parts_ready -> Schedule Job only
    const orderedPartsProgress = getApprovedQuoteProgress(test8WithPartsQuote, {
        ...test8WithPartsJob,
        parts_procurement_status: 'ordered',
        active_po_id: 'po-123',
    }, { workflow: solo });
    assert.equal(orderedPartsProgress.parts.ordered, true);
    assert.equal(orderedPartsProgress.actions.length, 2);
    assert.equal(orderedPartsProgress.actions[0].id, 'view_po');
    assert.equal(orderedPartsProgress.actions[0].label, 'View PO');
    assert.equal(orderedPartsProgress.actions[1].destination, 'calendar');

    const readyPartsProgress = getApprovedQuoteProgress(test8WithPartsQuote, {
        ...test8WithPartsJob,
        parts_procurement_status: 'ready',
        parts_ready: true,
    }, { workflow: solo });
    assert.equal(readyPartsProgress.parts.ready, true);
    assert.equal(readyPartsProgress.actions.length, 1);
    assert.equal(readyPartsProgress.actions[0].destination, 'calendar');

    // 1d. Availability window resolution & preferred calendar date focus
    assert.equal(
        resolveAvailabilityWindowDatetime({ day: '2026-12-28', startTime: '08:00', preferredTime: 'morning' }),
        '2026-12-28T08:00'
    );
    const preferredFocusDate = getPreferredScheduleFocusDate({
        request: {
            availabilityWindows: [
                { day: '2026-12-29', startTime: '12:00', endTime: '17:00' },
                { day: '2026-12-28', startTime: '08:00', endTime: '12:00' },
            ],
        },
    });
    assert.equal(preferredFocusDate?.getFullYear(), 2026);
    assert.equal(preferredFocusDate?.getMonth(), 11);
    assert.equal(preferredFocusDate?.getDate(), 28);
    assert.equal(getQuotePartsState({ lineItems: [{ type: 'labor' }] }, null).required, false);

    // 2. Stale 'deposit' blocker on job never hides verified quote.agreement.depositPaid
    const staleBlockerProgress = getApprovedQuoteProgress(test8Quote, {
        ...test8Job,
        deposit_paid: false,
        blockers: ['deposit'],
        autoScheduleFailed: false,
    }, { workflow: solo });
    assert.equal(staleBlockerProgress.deposit.paid, true);
    assert.equal(staleBlockerProgress.stageKey, 'ready');
    assert.equal(staleBlockerProgress.buttonLabel, 'Schedule Job');

    // 3. Unpaid deposit shows amber deposit-due next step
    const unpaidProgress = getApprovedQuoteProgress({
        id: 'q2',
        status: 'approved',
        job_id: 'j2',
        approvedAt: '2026-12-22T12:00:00.000Z',
        agreement: { requiresDeposit: true, depositAmount: 50, depositPaid: false },
    }, {
        id: 'j2',
        status: 'unscheduled',
        deposit_required: true,
        deposit_paid: false,
        blockers: ['deposit'],
    }, { workflow: team });
    assert.equal(unpaidProgress.deposit.pending, true);
    assert.equal(unpaidProgress.tone, 'amber');
    assert.match(unpaidProgress.nextStep, /Awaiting \$50\.00 deposit before scheduling/);
    assert.equal(unpaidProgress.buttonLabel, 'Open Job');

    // 4. Deposit paid + waiting on parts
    const partsProgress = getApprovedQuoteProgress(test8Quote, {
        id: 'j3',
        status: 'unscheduled',
        deposit_paid: true,
        blockers: ['parts'],
    }, { workflow: team });
    assert.equal(partsProgress.tone, 'amber');
    assert.match(partsProgress.nextStep, /waiting on required parts/i);

    // 5. Scheduled (team vs solo), in-progress, invoiced, paid, and no linked job
    const schedTeam = getApprovedQuoteProgress(test8Quote, {
        id: 'j4',
        status: 'scheduled',
        assigned_tech_name: 'Alex',
        scheduled_start: '2026-12-24T19:00:00.000Z',
    }, { workflow: team });
    assert.match(schedTeam.nextStep, /Scheduled for Alex/);
    assert.equal(schedTeam.buttonLabel, 'Open Job');

    const schedSolo = getApprovedQuoteProgress(test8Quote, {
        id: 'j5',
        status: 'scheduled',
    }, { workflow: solo });
    assert.match(schedSolo.nextStep, /start driving/i);

    const paidDone = getApprovedQuoteProgress(test8Quote, {
        id: 'j6',
        status: 'completed',
    }, { workflow: solo, invoiceStatus: 'paid' });
    assert.equal(paidDone.stageKey, 'paid');
    assert.equal(paidDone.tone, 'slate');
    assert.match(paidDone.nextStep, /paid in full/i);

    const noJob = getApprovedQuoteProgress({
        id: 'q-nojob',
        status: 'approved',
        agreement: { requiresDeposit: false },
    }, null, { workflow: solo });
    assert.equal(noJob.destination, 'quote');
    assert.equal(noJob.buttonLabel, 'View Quote');
    assert.equal(getQuoteDepositState({ agreement: { requiresDeposit: false } }, null).required, false);
});

test('jobStage: calendar drag-highlight availability matching across Day, Week, and Month', () => {
    const nowRef = new Date(2026, 11, 22, 14, 0, 0);
    const dec28 = new Date(2026, 11, 28);
    const dec29 = new Date(2026, 11, 29);
    const dec30 = new Date(2026, 11, 30);
    const availJob = {
        request: {
            availabilityWindows: [
                { day: '2026-12-28', startTime: '08:00', endTime: '12:00', preferredTime: 'morning' },
                { day: '2026-12-29', startTime: '12:00', endTime: '17:00', preferredTime: 'afternoon' },
            ],
        },
    };

    const dec28Summary = getMatchingAvailabilitySummaryForDate(availJob, dec28, { start: 6, end: 20 }, nowRef);
    assert.equal(dec28Summary.matched, true);
    assert.equal(dec28Summary.firstHour, 8);
    assert.equal(dec28Summary.rangeLabel, '8AM–12PM');

    const dec29Summary = getMatchingAvailabilitySummaryForDate(availJob, dec29, { start: 6, end: 20 }, nowRef);
    assert.equal(dec29Summary.matched, true);
    assert.equal(dec29Summary.firstHour, 12);
    assert.equal(dec29Summary.rangeLabel, '12PM–5PM');

    const dec30Summary = getMatchingAvailabilitySummaryForDate(availJob, dec30, { start: 6, end: 20 }, nowRef);
    assert.equal(dec30Summary.matched, false);

    // Fallback when only preferredTime or agreement.availabilityWindows is populated
    const fallbackJob = { agreement: { availabilityWindows: [{ day: '2026-12-29', preferredTime: 'afternoon' }] } };
    assert.equal(getJobAvailabilityWindows(fallbackJob).length, 1);
    assert.equal(isAvailabilityMatchForHour(getJobAvailabilityWindows(fallbackJob)[0], dec29, 13, nowRef), true);
    assert.equal(getPreferredDropDateTime(availJob, dec28, 9, nowRef).getHours(), 8);
    assert.equal(getPreferredDropDateTime(availJob, dec29, 9, nowRef).getHours(), 12);
    assert.equal(getPreferredDropDateTime(availJob, dec30, 9, nowRef).getHours(), 9);
    assert.deepEqual(getJobAvailabilityBadgeList(availJob), ['Dec 28 (8AM–12PM)', 'Dec 29 (12PM–5PM)']);
});

// ── quoteTerms ─────────────────────────────────────────────
test('isTermsAgreementRequired honors per-quote override and org default', () => {
    assert.equal(isTermsAgreementRequired(undefined, undefined), true);
    assert.equal(isTermsAgreementRequired({}, { requireTermsAgreement: false }), false);
    assert.equal(isTermsAgreementRequired({ termsRequired: true }, { requireTermsAgreement: false }), true);
    assert.equal(isTermsAgreementRequired({ termsRequired: false }, { requireTermsAgreement: true }), false);
});

test('isQuotePendingTechReview hides draft or unsent quotes from customers until sent or viewed internally', () => {
    assert.equal(isQuotePendingTechReview({ status: 'draft' }, false), true);
    assert.equal(isQuotePendingTechReview({ status: 'sent' }, false), true); // unsent timestamp still holds
    assert.equal(isQuotePendingTechReview({ status: 'draft', sentAt: new Date() }, false), true);
    assert.equal(isQuotePendingTechReview({ status: 'sent', sentAt: new Date() }, false), false);
    assert.equal(isQuotePendingTechReview({ status: 'draft' }, true), false); // internal team can review draft
});

test('formatCustomerScopeOfWork extracts high-level summary and strips detailed tech steps', () => {
    const scope = 'Assessment: The customer is requesting the installation of 2 new dedicated Ethernet drops.\n\nProposed Work:\nStep 1: Survey cable path, Step 2: Cut drywall openings.\n\nCustomer Request: run 2 ethernet cables';
    const customerText = formatCustomerScopeOfWork({ scopeOfWork: scope });
    assert.doesNotMatch(customerText, /Step 1|Proposed Work|Survey cable path/i);
    assert.equal(customerText, 'Installation of 2 new dedicated Ethernet drops.');
    assert.equal(formatCustomerScopeOfWork({ customerScopeSummary: 'Install 2 Ethernet drops to your network panel.', scopeOfWork: scope }), 'Install 2 Ethernet drops to your network panel.');

    // Strips Diagnosis + Recommended Solution LOTO steps even when polluted into customerScopeSummary
    const diagScope = 'Can you fix my outlet for the oven? It is shocking me\n\nDiagnosis: The customer reports receiving an electric shock...\n\nRecommended Solution: 1. Perform LOTO (Lockout/Tagout) and de-energize the breaker.\n2. Use a True RMS Multimeter to confirm zero voltage.';
    const cleanDiag = formatCustomerScopeOfWork({ customerScopeSummary: diagScope, scopeOfWork: diagScope });
    assert.doesNotMatch(cleanDiag, /Diagnosis|Recommended Solution|LOTO|Multimeter|Perform LOTO/i);
    assert.equal(cleanDiag, 'Can you fix my outlet for the oven? It is shocking me');

    assert.equal(isInternalOnlyLineItem({ type: 'equipment', equipmentBillingType: 'company_expense', unitPrice: 0 }), true);
    assert.equal(isInternalOnlyLineItem({ type: 'material', unitPrice: 24.05 }), false);
    assert.equal(
        formatCustomerLineItemDescription('Service & Repair — Labor — Step 1: Turn off main breaker'),
        'Service & Repair — Labor'
    );
    assert.equal(
        formatCustomerLineItemDescription('50-Amp Range Receptacle (Home Depot)'),
        '50-Amp Range Receptacle'
    );
});

// ── separated automation modes ──────────────────────────────
test('automation modes: quotes, jobs, scheduling, and followUps update independently', () => {
    const base = { autoQuoteEnabled: true, autoApproveScheduling: false };
    assert.deepEqual(resolveAutomationSettings(base), {
        quotes: 'partial',
        jobs: 'partial',
        scheduling: 'manual',
        followUps: 'partial',
        partialSchedulingStyle: 'ai_proposes',
    });

    const patch = buildAutomationUpdatePayload({ scheduling: 'auto' }, base);
    assert.equal(patch.automation.scheduling, 'auto');
    assert.equal(patch.automation.quotes, 'partial'); // quotes stays partial!
    assert.equal(patch.automation.jobs, 'partial');   // jobs stays partial!
    assert.equal(patch['settings.workflow.schedulingMode'], 'auto');
    assert.equal(patch.autoApproveScheduling, false);

    const quotesManual = buildAutomationUpdatePayload({ quotes: 'manual' }, { automation: patch.automation });
    assert.equal(quotesManual.autoQuoteEnabled, false);
    assert.equal(quotesManual.automation.scheduling, 'auto'); // scheduling stays auto!
});

// ── rateResolution ─────────────────────────────────────────
test('rateResolution: resolves hourly rate, markup, travel fee and trade presets cleanly', () => {
    const org = {
        rateCard: { baseHourlyRate: 145, materialMarkup: 35, driveTimeCharge: 55 },
        settings: { defaultHourlyRate: 120, materialMarkup: 25 },
    };
    assert.equal(resolveOrgHourlyRate(null, org, 100), 145);
    assert.equal(resolveOrgHourlyRate({ standardHourlyRate: 160 }, org, 100), 160);
    assert.equal(resolveOrgMaterialMarkup(null, org, 30), 35);
    assert.equal(resolveOrgTravelFee(null, org), 55);

    const presets = getTradeAutoFillPresets('Plumbing & Pipe Fitting', 'Residential Plumbing');
    assert.equal(presets.length, 4);
    assert.match(presets[0].label, /Plumbing/i);
});

// ── emailAddressUtils ──────────────────────────────────────
test('emailAddressUtils: formats service email and department aliases as single contiguous strings', () => {
    const prefix = 'island-flow-plumbing';
    assert.equal(formatServiceEmailAddress(prefix), 'island-flow-plumbing@dispatch-box.com');
    assert.equal(formatAliasEmailAddress('support.island-flow-plumbing', prefix), 'support.island-flow-plumbing@dispatch-box.com');
    assert.equal(formatAliasEmailAddress('billing', prefix), 'billing.island-flow-plumbing@dispatch-box.com');
    assert.equal(extractAliasLabel('support.island-flow-plumbing', prefix), 'support');

    const fromSimple = buildStoredAliasEntry('Billing & AR!', prefix);
    assert.deepEqual(fromSimple, {
        label: 'billingar',
        storedAlias: 'billingar.island-flow-plumbing',
        fullAddress: 'billingar.island-flow-plumbing@dispatch-box.com',
    });

    const fromPastedFull = buildStoredAliasEntry('dispatch.island-flow-plumbing@dispatch-box.com', prefix);
    assert.deepEqual(fromPastedFull, {
        label: 'dispatch',
        storedAlias: 'dispatch.island-flow-plumbing',
        fullAddress: 'dispatch.island-flow-plumbing@dispatch-box.com',
    });
});

// ── multi-region legal docs tracking ───────────────────────
test('quoteTerms: getConfiguredRegions merges custom regions, overrides, and per-region documents', () => {
    const regions = getConfiguredRegions({
        customJurisdictions: [{ code: 'CUSTOM_FR', name: 'France', country: 'FR' }],
        jurisdictionOverrides: {
            HI: { payment: { enabled: true, appendTerms: ['50% deposit'] } },
            CUSTOM_FR: { jurisdiction: { enabled: true, appendTerms: ['L221-18 notice'] } },
        },
        jurisdictionDocuments: {
            CA: { code: 'CA', name: 'California', country: 'US', caveats: 'CSLB notice required', reviewStatus: 'pending_legal_review' },
        },
    });
    assert.deepEqual(regions.sort(), ['CA', 'CUSTOM_FR', 'HI']);
});

// ── legalDocExport & region version snapshots ──────────────
test('legalDocExport & quoteTerms: exports valid .docx ZIP, sanitizes French PDF text, builds email draft, and timestamps versions', () => {
    const snap1 = appendRegionVersionSnapshot(undefined, {
        regionCode: 'CUSTOM_FR',
        regionName: 'France',
        caveats: '50% deposit on special parts',
        note: 'Initial counsel draft',
        clauses: [{ id: 'c1', category: 'payment', text: 'Acompte de 50 % à la commande — délai 30 jours.' }],
        savedAt: '2026-12-08T13:35:53.000Z',
    });
    assert.equal(snap1.version.versionNumber, 1);
    assert.equal(snap1.version.savedAt, '2026-12-08T13:35:53.000Z');
    assert.match(snap1.version.label, /v1/);

    const snap2 = appendRegionVersionSnapshot(snap1.versions, {
        regionCode: 'CUSTOM_FR',
        regionName: 'France',
        clauses: [{ id: 'c1', category: 'payment', text: 'Updated payment terms €500' }],
        savedAt: '2026-12-08T14:00:00.000Z',
    });
    assert.equal(snap2.versions.length, 2);
    assert.equal(snap2.versions[0].versionNumber, 2);

    const payload = {
        companyLegalName: 'Island Flow Plumbing',
        regionCode: 'CUSTOM_FR',
        regionName: 'France',
        versionNumber: 2,
        savedAt: '2026-12-08T14:00:00.000Z',
        caveats: '50% deposit on special parts',
        clauses: [{ category: 'payment', text: 'Pénalité 40 € — Droit de rétractation’s notice.' }],
    };

    const docxBytes = buildLegalDocxBytes(payload);
    assert.ok(docxBytes instanceof Uint8Array);
    assert.equal(docxBytes[0], 0x50); // 'P'
    assert.equal(docxBytes[1], 0x4b); // 'K'
    assert.equal(docxBytes[2], 0x03);
    assert.equal(docxBytes[3], 0x04);
    const decoded = Buffer.from(docxBytes).toString('utf8');
    assert.match(decoded, /word\/document\.xml/);
    assert.match(decoded, /\[Content_Types\]\.xml/);
    assert.match(decoded, /Island Flow Plumbing/);

    assert.equal(sanitizePdfText('Pénalité 40 € — Droit’s'), "Pénalité 40 EUR - Droit's");
    const filename = buildLegalDocumentFilename(payload, 'pdf');
    assert.match(filename, /^Island-Flow-Plumbing_Legal-Terms_France_v2_.*\.pdf$/);

    const mailto = buildLegalDocumentMailtoUrl(payload, 'counsel@example.com');
    assert.match(mailto, /^mailto:counsel%40example\.com\?subject=/);
});

// ── customDomainHelper ─────────────────────────────────────
test('customDomainHelper: distinguishes platform hosts vs customer portal domains and normalizes portal URLs', () => {
    assert.equal(normalizeHostnameInput('https://Portal.IslandFlow.com/'), 'portal.islandflow.com');
    assert.equal(extractApexDomain('portal.islandflow.com'), 'islandflow.com');
    assert.equal(isValidHostnameInput('portal.islandflow.com'), true);
    assert.equal(isValidHostnameInput('not-a-domain'), false);

    assert.equal(isPlatformHost('dispatch-box.com'), true);
    assert.equal(isPlatformHost('sb.dispatch-box.com'), true);
    assert.equal(isPlatformHost('dispatch-box-sb.web.app'), true);
    assert.equal(isPlatformHost('localhost'), true);
    assert.equal(isPlatformHost('portal.islandflow.com'), false);
    assert.equal(isPlatformHost('islandflow.com'), false);

    assert.equal(extractCustomDomainString({ domain: 'portal.islandflow.com' }), 'portal.islandflow.com');
    // Unverified or paused custom domain safely keeps default DispatchBox URL
    assert.equal(
        buildPortalUrlFromOrg({ customDomain: 'portal.islandflow.com', slug: 'island-flow' }, 'https://dispatch-box.com'),
        'https://dispatch-box.com/portal/login?org=island-flow'
    );
    assert.equal(
        buildPortalUrlFromOrg(
            { customDomain: 'portal.islandflow.com', customDomainConfig: { websiteVerified: true, paused: true }, slug: 'island-flow' },
            'https://dispatch-box.com'
        ),
        'https://dispatch-box.com/portal/login?org=island-flow'
    );
    assert.equal(
        buildPortalUrlFromOrg(
            { customDomain: 'portal.islandflow.com', customDomainConfig: { websiteVerified: true, paused: false }, slug: 'island-flow' },
            'https://dispatch-box.com'
        ),
        'https://portal.islandflow.com'
    );
    assert.ok(REGISTRAR_TIPS.some((r) => r.id === 'godaddy' && r.whereToClick.includes('DNS')));
    assert.ok(REGISTRAR_TIPS.some((r) => r.id === 'cloudflare' && /DNS only/i.test(r.note)));
    assert.ok(REGISTRAR_TIPS.some((r) => r.id === 'wix'));

    assert.equal(resolvePortalLoginButtonText(undefined), 'Email Me a Sign-In Link');
    assert.equal(resolvePortalLoginButtonText('Send Magic Link'), 'Email Me a Sign-In Link');
    assert.equal(resolvePortalLoginButtonText('Sign In With Email'), 'Sign In With Email');

    const opErr = formatPortalAuthError('auth/operation-not-allowed');
    assert.equal(opErr.shouldSwitchToPassword, true);
    assert.match(opErr.userMessage, /password account/i);

    const zoneText = buildBindZoneFile('corp-pm.com', [
        { type: 'CNAME', host: 'portal.corp-pm.com', shortHost: 'portal', value: 'dispatch-box-sb.web.app', purpose: 'Portal', category: 'website', required: true },
        { type: 'TXT', host: '_dispatchbox.corp-pm.com', shortHost: '_dispatchbox', value: 'dispatchbox-verify=123', purpose: 'Verify', category: 'verification', required: true },
        { type: 'MX', host: 'inbound.corp-pm.com', shortHost: 'inbound', value: 'mx.sendgrid.net', priority: 10, purpose: 'Inbound', category: 'inbound_email', required: false },
    ]);
    assert.match(zoneText, /^\$ORIGIN corp-pm\.com\./m);
    assert.match(zoneText, /portal\t300\tIN\tCNAME\tdispatch-box-sb\.web\.app\. ; cf_tags=cf-proxied:false/);
    assert.match(zoneText, /_dispatchbox\t300\tIN\tTXT\t"dispatchbox-verify=123"/);
    assert.match(zoneText, /inbound\t300\tIN\tMX\t10\tmx\.sendgrid\.net\./);
});

// ── techProfileMode ────────────────────────────────────────
test('techProfileMode: detects solo accounts and locks only team/employer features while keeping full layout', () => {
    assert.equal(
        isSoloTechnicianAccount({ userTechType: 'solopreneur', profileTechType: 'corporate', role: 'technician' }),
        true
    );
    assert.equal(
        isSoloTechnicianAccount({ orgPlan: 'individual', role: 'technician' }),
        true
    );
    assert.equal(
        isSoloTechnicianAccount({ profileTechType: 'corporate', orgPlan: 'small_business', role: 'technician' }),
        false
    );

    const soloLocks = getTechProfileFeatureLocks({
        userTechType: 'solopreneur',
        profileTechType: 'corporate',
        role: 'technician',
        isSelf: true,
    });
    assert.equal(soloLocks.isSolo, true);
    assert.equal(soloLocks.badgeLabel, 'Solo Operator');
    assert.equal(soloLocks.companyWarehouseTools.disabled, true);
    assert.equal(soloLocks.employerPaySchedule.disabled, true);
    assert.equal(soloLocks.employeeWageRates.disabled, true);
    assert.equal(soloLocks.contractorW9.disabled, true);
    assert.equal(soloLocks.dispatcherJobAssignments.disabled, true);
    assert.equal(soloLocks.archiveTechAction.disabled, true);

    const corpDispatcherView = getTechProfileFeatureLocks({
        profileTechType: 'corporate',
        orgPlan: 'small_business',
        role: 'technician',
        isSelf: false,
    });
    assert.equal(corpDispatcherView.isSolo, false);
    assert.equal(corpDispatcherView.badgeLabel, 'Employee');
    assert.equal(corpDispatcherView.companyWarehouseTools.disabled, false);
    assert.equal(corpDispatcherView.employerPaySchedule.disabled, false);
    assert.equal(corpDispatcherView.employeeWageRates.disabled, false);
    assert.equal(corpDispatcherView.contractorW9.disabled, false);
    assert.equal(corpDispatcherView.dispatcherJobAssignments.disabled, false);
    assert.equal(corpDispatcherView.archiveTechAction.disabled, false);

    assert.equal(canAccessOrgSetup({ role: 'admin', orgPlan: 'small_business' }), true);
    assert.equal(canAccessOrgSetup({ role: 'dispatcher', orgPlan: 'enterprise' }), true);
    assert.equal(canAccessOrgSetup({ role: 'technician', userTechType: 'solopreneur', orgPlan: 'individual' }), true);
    assert.equal(canAccessOrgSetup({ role: 'technician', userTechType: 'corporate', orgPlan: 'small_business' }), false);

    const synced = resolveSoloOrgSyncedProfile({
        settings: {
            phone: '(808) 555-9999',
            businessType: 'Electrical',
            servicesOffered: [
                { name: 'Panel Upgrade', active: true },
                { name: 'Old Disabled Item', active: false },
            ],
            primaryServiceLocation: {
                street: '500 Ala Moana Blvd',
                city: 'Honolulu',
                state: 'HI',
                zip: '96813',
                radiusMiles: 45,
            },
            serviceAreas: ['Honolulu', 'Kailua'],
            operatingHoursStart: 7,
            operatingHoursEnd: 18,
            timezone: 'Pacific/Honolulu',
        },
        rateCard: {
            baseHourlyRate: 145,
            driveTimeCharge: 55,
        },
    });
    assert.equal(synced.phone, '(808) 555-9999');
    assert.equal(synced.homeAddress, '500 Ala Moana Blvd, Honolulu, HI 96813');
    assert.deepEqual(synced.skills, ['Panel Upgrade']);
    assert.equal(synced.calloutFee, 55);
    assert.equal(synced.standardHourlyRate, 145);
    assert.equal(synced.travelRate, 55);
    assert.equal(synced.maxTravelDistance, 45);
    assert.equal(synced.serviceAreas.length, 2);
    assert.equal(synced.serviceAreas[0].city, 'Honolulu');
    assert.equal(synced.operatingStartTime, '07:00');
    assert.equal(synced.operatingEndTime, '18:00');
});

// ── mfaHelper ──────────────────────────────────────────────
test('mfaHelper: normalizes and validates 6-digit TOTP codes and labels', () => {
    assert.equal(normalizeTotpCode(' 123-456 '), '123456');
    assert.equal(normalizeTotpCode('98ab7654321'), '987654');
    assert.equal(isValidTotpCode('123 456'), true);
    assert.equal(isValidTotpCode('12345'), false);

    assert.equal(normalizeMfaDisplayName('   '), 'Authenticator App');
    assert.equal(normalizeMfaDisplayName('  Work   iPhone  '), 'Work iPhone');
});

test('mfaHelper: normalizes US and international E.164 phone numbers', () => {
    assert.equal(normalizePhoneE164('(808) 555-0123'), '+18085550123');
    assert.equal(normalizePhoneE164('1-808-555-0123'), '+18085550123');
    assert.equal(normalizePhoneE164('+44 20 7946 0958'), '+442079460958');
    assert.equal(isValidPhoneE164('(808) 555-0123'), true);
    assert.equal(isValidPhoneE164('12345'), false);
});

test('mfaHelper: prefers TOTP hint over SMS and formats hint labels + errors', () => {
    assert.equal(getPreferredMfaHintIndex([]), -1);
    assert.equal(
        getPreferredMfaHintIndex([
            { factorId: 'phone' },
            { factorId: 'totp' },
        ]),
        1
    );
    assert.equal(getPreferredMfaHintIndex([{ factorId: 'phone' }]), 0);

    assert.equal(
        formatMfaHintLabel({ factorId: 'totp', displayName: 'iPhone Passwords' }),
        'iPhone Passwords (Authenticator App)'
    );
    assert.equal(
        formatMfaHintLabel({ factorId: 'phone', phoneNumber: '+18085550123' }),
        'SMS (+18085550123)'
    );

    const reauthErr = formatMfaError('auth/requires-recent-login');
    assert.equal(reauthErr.requiresReauth, true);
    assert.equal(reauthErr.requiresEmailVerification, false);

    const verifyEmailErr = formatMfaError('auth/unverified-email');
    assert.equal(verifyEmailErr.requiresEmailVerification, true);
    assert.equal(verifyEmailErr.requiresReauth, false);

    const badOtpErr = formatMfaError('auth/invalid-verification-code');
    assert.equal(badOtpErr.codeInvalid, true);
});

test('jobStage: treats quote_pending as pending intake/quote request and formats invalid/empty date safely', () => {
    assert.equal(isPendingIntakeOrQuoteJob({ status: 'pending' }), true);
    assert.equal(isPendingIntakeOrQuoteJob({ status: 'quote_pending' }), true);
    assert.equal(isPendingIntakeOrQuoteJob({ status: 'quote_pending', archived: true }), false);
    assert.equal(isPendingIntakeOrQuoteJob({ status: 'scheduled' }), false);

    assert.equal(formatSafeDateLabel({}, ''), '');
    assert.equal(formatSafeDateLabel(undefined, 'Unknown'), 'Unknown');
    assert.equal(formatSafeDateLabel({ seconds: 1797457600 }, ''), new Date(1797457600 * 1000).toLocaleDateString());
});

test('aiScopeModifier: additive outlet scaling doubles matching tech labor & materials instead of fabricating breakers', async () => {
    const res = await generateAIScopeModification({
        originalScope: 'Install 1 duplex wall outlet and wall plate',
        changeDiscovery: 'Add 1 more outlet to a seperate room to the quote please',
        hourlyRate: 100,
        markup: 30,
        currentLineItems: [
            { id: 'lab-1', type: 'labor', description: 'Installation — Labor', quantity: 2, unit: 'hours', unitPrice: 100, total: 200, taxable: false, isOptional: false },
            { id: 'mat-outlet', type: 'material', description: 'Standard 15-Amp Duplex Outlet (White)', quantity: 1, unit: 'each', unitPrice: 3.25, total: 3.25, taxable: true, isOptional: false },
            { id: 'mat-plate', type: 'material', description: '1-Gang Standard Duplex Wall Plate (White Nylon)', quantity: 1, unit: 'each', unitPrice: 1.56, total: 1.56, taxable: true, isOptional: false },
            { id: 'mat-tape', type: 'material', description: 'Vinyl Electrical Tape Roll', quantity: 1, unit: 'each', unitPrice: 3.25, total: 3.25, taxable: true, isOptional: false },
        ],
    });

    assert.equal(res.combinedLineItems.length, 4);
    assert.equal(res.combinedLineItems.some(i => /circuit breaker|gfci/i.test(i.description)), false);
    assert.equal(res.combinedLineItems.find(i => i.id === 'lab-1')?.quantity, 4);
    assert.equal(res.combinedLineItems.find(i => i.id === 'lab-1')?.total, 400);
    assert.equal(res.combinedLineItems.find(i => i.id === 'mat-outlet')?.quantity, 2);
    assert.equal(res.combinedLineItems.find(i => i.id === 'mat-plate')?.quantity, 2);
    assert.equal(res.combinedLineItems.find(i => i.id === 'mat-tape')?.quantity, 1);
});

test('getQuoteModificationSummary builds concise original quote and requested-change summary', () => {
    const unmodified = getQuoteModificationSummary({ quoteNumber: 'Q-2026-1000', total: 250 });
    assert.equal(unmodified.isModified, false);

    const modified = getQuoteModificationSummary({
        quoteNumber: 'Q-2026-8197',
        total: 792.23,
        previousVersions: [
            { quoteNumber: 'Q-2026-8197', total: 556.47, version: 2 },
        ],
        customerNotes: [
            { author: 'customer', type: 'message', text: 'Lets also add a 120 volt 30 foot run', createdAt: '2026-12-22T22:10:46.975Z' },
            { author: 'system', type: 'status_change', text: 'Quote revised and resent', createdAt: '2026-12-22T22:27:13.798Z' },
        ],
    }, 'Pacific/Honolulu');

    assert.equal(modified.isModified, true);
    assert.equal(modified.originalQuoteNumber, 'Q-2026-8197');
    assert.equal(modified.originalTotal, 556.47);
    assert.ok(modified.requestedChange);
    assert.equal(modified.requestedChange.text, 'Lets also add a 120 volt 30 foot run');
    assert.match(modified.requestedChange.requestedAtLabel, /Dec 22, 2026.*12:10 PM/);
});

test('quoteTerms: labor_itemized_parts_total exposes labor hours/cost and parts grand total while hiding per-part prices', () => {
    const sampleQuote = {
        quoteNumber: 'Q-2026-9001',
        presentationMode: 'labor_itemized_parts_total',
        messageDetailMode: 'email_and_sms',
        subtotal: 776.83,
        taxRate: 4.712,
        taxAmount: 15.40,
        discount: 0,
        total: 792.23,
        lineItems: [
            { id: 'lab-1', type: 'labor', description: 'Diagnostic & Testing', quantity: 0.5, unit: 'hours', unitPrice: 100, total: 50 },
            { id: 'lab-2', type: 'labor', description: 'Circuit Installation — Labor', quantity: 3.75, unit: 'hours', unitPrice: 100, total: 375 },
            { id: 'mat-1', type: 'material', description: '30-Amp Double-Pole Circuit Breaker (Amazon Business)', quantity: 1, unit: 'each', unitPrice: 29.25, total: 29.25 },
            { id: 'mat-2', type: 'material', description: '10/3 Non-Metallic Sheathed Cable (50 ft Roll)', quantity: 2, unit: 'roll', unitPrice: 127.40, total: 254.80 },
            { id: 'eq-int', type: 'equipment', description: 'Multimeter (Shop Tool)', quantity: 1, unit: 'day', unitPrice: 0, total: 0, equipmentBillingType: 'company_expense' },
        ],
    };

    const breakdown = buildCustomerQuoteBreakdown(sampleQuote, { isInternal: false });
    assert.equal(breakdown.hidePartPrices, true);
    assert.equal(breakdown.laborItems.length, 2);
    assert.equal(breakdown.laborItems[0].qtyUnitLabel, '0.5 hrs');
    assert.equal(breakdown.laborItems[1].total, 375);
    assert.equal(breakdown.partItems.length, 2);
    assert.equal('unitPrice' in breakdown.partItems[0], false);
    assert.equal('total' in breakdown.partItems[0], false);
    assert.equal(breakdown.partsTotal, 284.05);
    assert.equal(breakdown.otherItems.length, 0); // internal $0 shop tool stripped

    const sms = buildQuoteSmsBody({
        orgName: 'Techwire Solutions',
        quoteNumber: 'Q-2026-9001',
        total: 792.23,
        quoteUrl: 'https://sb.dispatch-box.com/t/ABC123',
        quote: sampleQuote,
    });
    assert.match(sms, /Diagnostic & Testing \(0\.5 hrs @ \$100\.00\): \$50\.00/);
    assert.match(sms, /Circuit Installation — Labor \(3\.75 hrs @ \$100\.00\): \$375\.00/);
    assert.match(sms, /Parts Needed \(Parts Total: \$284\.05\):/);
    assert.match(sms, /30-Amp Double-Pole Circuit Breaker/);
    assert.match(sms, /10\/3 Non-Metallic Sheathed Cable \(50 ft Roll\) \(2 roll\)/);
    assert.doesNotMatch(sms, /\$29\.25|\$127\.40|\$254\.80|Amazon Business|Multimeter/);
    assert.match(sms, /https:\/\/sb\.dispatch-box\.com\/t\/ABC123/);
    assert.match(sms, /Reply STOP to opt out\./);
});

test('quoteTerms: customer submission helper supports note only, change request only, or both together', () => {
    const baseNotes = [
        { author: 'system', type: 'status_change', text: 'Quote sent', createdAt: '2026-12-22T20:00:00.000Z' },
    ];

    // 1. Note / message only (does NOT lock quote into tech_review)
    const noteOnly = buildCustomerQuoteSubmissionEntries({
        existingNotes: baseNotes,
        technicianNote: 'Gate code is #4421.',
        nowIso: '2026-12-22T21:00:00.000Z',
    });
    assert.equal(noteOnly.hasTechnicianNote, true);
    assert.equal(noteOnly.hasProposedChange, false);
    assert.equal(noteOnly.nextStatus, undefined);
    assert.equal(getVisibleCustomerMessages(noteOnly.nextNotes).length, 1);

    // 2. Propose changes only (moves quote to tech_review)
    const changeOnly = buildCustomerQuoteSubmissionEntries({
        existingNotes: baseNotes,
        proposedChange: 'Can we add a surge protector?',
        nowIso: '2026-12-22T21:05:00.000Z',
    });
    assert.equal(changeOnly.hasTechnicianNote, false);
    assert.equal(changeOnly.hasProposedChange, true);
    assert.equal(changeOnly.nextStatus, 'tech_review');
    assert.equal(getVisibleCustomerMessages(changeOnly.nextNotes).length, 1);

    // 3. Both technician note AND proposed change together
    const both = buildCustomerQuoteSubmissionEntries({
        existingNotes: baseNotes,
        technicianNote: 'Gate code is #4421.',
        proposedChange: 'Can we add a surge protector?',
        nowIso: '2026-12-22T21:10:00.000Z',
    });
    assert.equal(both.hasTechnicianNote, true);
    assert.equal(both.hasProposedChange, true);
    assert.equal(both.nextStatus, 'tech_review');
    const visibleBoth = getVisibleCustomerMessages(both.nextNotes);
    assert.equal(visibleBoth.length, 2);
    assert.equal(visibleBoth[0].text, 'Gate code is #4421.');
    assert.equal(visibleBoth[1].text, 'Can we add a surge protector?');
    // And modification summary picks the proposed change as latest customer message
    const summary = getQuoteModificationSummary({
        quoteNumber: 'Q-2026-8197',
        total: 850,
        previousVersions: [{ quoteNumber: 'Q-2026-8197', total: 792.23 }],
        customerNotes: both.nextNotes,
    }, 'Pacific/Honolulu');
    assert.equal(summary.requestedChange?.text, 'Can we add a surge protector?');
});
