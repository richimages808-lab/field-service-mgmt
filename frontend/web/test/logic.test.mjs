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
const { getJobStage, isAwaitingSchedule } = load('jobStage');
const { isTermsAgreementRequired, isQuotePendingTechReview, formatCustomerScopeOfWork, getConfiguredRegions, appendRegionVersionSnapshot } = load('quoteTerms');
const { buildLegalDocxBytes, buildLegalDocumentFilename, sanitizePdfText, buildLegalDocumentMailtoUrl } = load('legalDocExport');
const { resolveAutomationSettings, buildAutomationUpdatePayload } = load('automationModes');
const { resolveOrgHourlyRate, resolveOrgMaterialMarkup, resolveOrgTravelFee, getTradeAutoFillPresets } = load('rateResolution');
const { formatServiceEmailAddress, extractAliasLabel, formatAliasEmailAddress, buildStoredAliasEntry } = load('emailAddressUtils');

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
