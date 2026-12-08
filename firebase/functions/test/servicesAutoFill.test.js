/**
 * Unit tests for AI Services & Rates Auto-Fill helpers and AI quote prompt grounding.
 * Run: npm test (from firebase/functions)
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const {
    buildAutoFillFallback,
    sanitizeAutoFillResponse,
    buildHierarchyServicesFallback,
} = require("../lib/ai/companyServicesGenerator");
const {
    resolveVertexFlashModel,
    normalizeSystemInstruction,
    DEFAULT_FLASH_MODEL,
} = require("../lib/ai/aiConfig");
const {
    buildLegalTermsFallback,
    parseLegalTermsResponse,
    buildLegalQueryFallback,
    LEGAL_DRAFT_DISCLAIMER,
} = require("../lib/ai/legalGenerator");
const { formatOrgRatesAndCatalogPrompt } = require("../lib/ai/jobAnalysis");

test("servicesAutoFill: fallback respects plumbing trade, region multiplier, and focus filter", () => {
    const plumbing = buildAutoFillFallback({
        trade: "Plumbing & Pipe Fitting",
        businessType: "Residential Plumbing & Drain Service",
        location: "Honolulu, HI",
        focus: "all",
    });
    assert.ok(plumbing.items.some((i) => i.type === "service"));
    assert.ok(plumbing.items.some((i) => i.type === "material"));
    assert.ok(plumbing.rates.baseHourlyRate > 135); // Hawaii multiplier applied
    assert.match(plumbing.rates.rationale, /Honolulu, HI/);

    const servicesOnly = buildAutoFillFallback({
        trade: "Plumbing",
        focus: "service",
    });
    assert.ok(servicesOnly.items.length > 0);
    assert.ok(servicesOnly.items.every((i) => i.type === "service"));
});

test("servicesAutoFill: sanitizeAutoFillResponse normalizes prices, deduplicates, and honors focus", () => {
    const clean = sanitizeAutoFillResponse(
        {
            rates: { baseHourlyRate: "$140.50", materialMarkup: 35, driveTimeCharge: "49" },
            items: [
                { type: "service", name: "Drain Snaking", unit_price: "$185", estimated_duration_minutes: 60 },
                { type: "service", name: "drain snaking", unit_price: 999 }, // duplicate name
                { type: "material", name: "Wax Ring Kit", unit_price: 18, estimated_duration_minutes: 45 },
            ],
        },
        { focus: "service" }
    );

    assert.equal(clean.items.length, 2); // duplicate dropped
    assert.ok(clean.items.every((i) => i.type === "service")); // forced by service focus
    assert.equal(clean.items[0].unit_price, 185);
    assert.equal(clean.rates.baseHourlyRate, 140.5);
    assert.equal(clean.rates.materialMarkup, 35);
    assert.equal(clean.rates.driveTimeCharge, 49);
});

test("jobAnalysis: formatOrgRatesAndCatalogPrompt includes default rates and priced catalog items", () => {
    const promptSection = formatOrgRatesAndCatalogPrompt({
        rateCard: { baseHourlyRate: 145, materialMarkup: 35, driveTimeCharge: 55 },
        catalogItems: [
            {
                name: "Main Sewer Line Cleanout Clearing",
                type: "service",
                unit_price: 285,
                unit: "flat_rate",
                estimatedDuration: 90,
                description: "Heavy-duty rooter clearing",
            },
        ],
    });

    assert.match(promptSection, /Hourly Labor Rate: \$145\/hr/);
    assert.match(promptSection, /Material Markup: 35%/);
    assert.match(promptSection, /Trip Fee: \$55/);
    assert.match(promptSection, /Main Sewer Line Cleanout Clearing — \$285\.00/);
});

test("companyServicesGenerator: buildHierarchyServicesFallback prioritizes businessType over stale industry and respects refinement filters", () => {
    const cabling = buildHierarchyServicesFallback({
        businessType: "cabling",
        industry: "Plumbing & Pipe Fitting",
    });

    assert.equal(cabling.recommendedIndustry, "Low Voltage, Security & Audio/Visual");
    assert.ok(cabling.services.length > 0);
    assert.ok(
        cabling.services.some((s) => /cabl|network|wire|low voltage|cat6|ethernet/i.test(`${s.name} ${s.description || ""} ${s.category || ""}`))
    );

    const refined = buildHierarchyServicesFallback({
        businessType: "cabling",
        industry: "Low Voltage, Security & Audio/Visual",
        refinementPrompt: "exclude commercial",
        currentServices: [
            { id: "svc-1", name: "Residential Cat6 Drop", category: "Structured Cabling", description: "Home Ethernet jack installation", enabled: true },
            { id: "svc-2", name: "Commercial Server Rack Build", category: "Commercial", description: "Office MDF rack buildout", enabled: true },
        ],
    });

    assert.equal(refined.services.length, 1);
    assert.equal(refined.services[0].name, "Residential Cat6 Drop");
});

test("aiConfig: resolves throttled/unprovisioned model aliases cleanly and normalizes systemInstruction", () => {
    assert.equal(DEFAULT_FLASH_MODEL, "gemini-3.5-flash");
    assert.equal(resolveVertexFlashModel("gemini-3.8-flash"), "gemini-3.5-flash");
    assert.equal(resolveVertexFlashModel("gemini-2.5-flash"), "gemini-3.5-flash");
    assert.equal(resolveVertexFlashModel("gemini-3-flash-preview"), "gemini-3-flash-preview");

    assert.deepEqual(normalizeSystemInstruction("Be helpful"), {
        parts: [{ text: "Be helpful" }],
    });
    assert.equal(normalizeSystemInstruction(undefined), undefined);
});

test("legalGenerator: builds compliant France fallback clauses and extracts fenced AI JSON", () => {
    const fr = buildLegalTermsFallback("france");
    assert.equal(fr.countryCode, "FR");
    assert.equal(fr.countryName, "France");
    assert.equal(fr.source, "fallback");
    assert.ok(fr.clauses.length >= 10);
    assert.ok(fr.clauses.some((c) => c.category === "jurisdiction" && /L221-18|rétractation/i.test(c.text)));

    const parsed = parseLegalTermsResponse(
        'Here are your clauses:\n```json\n{"countryCode":"fr","countryName":"France","regionName":"","clauses":[{"category":"Payment","text":"Pay on completion"},{"category":"unknown","text":"General notice"}]}\n```'
    );
    assert.equal(parsed.countryCode, "FR");
    assert.equal(parsed.clauses[0].category, "payment");
    assert.equal(parsed.clauses[1].category, "general");

    const frWithCaveats = buildLegalTermsFallback(
        "france",
        "Require 50% deposit on special-order parts; No liability for pre-existing hidden mold"
    );
    assert.ok(frWithCaveats.clauses.some((c) => c.category === "payment" && /50% deposit/i.test(c.text)));
    assert.ok(frWithCaveats.clauses.some((c) => c.category === "liability" && /hidden mold/i.test(c.text)));
    assert.match(frWithCaveats.disclaimer, /legal counsel|attorney/i);

    const qa = buildLegalQueryFallback({
        jurisdictionName: "France",
        question: "What are the payment and cancellation implications?",
        caveats: "50% deposit on special parts",
        clauses: frWithCaveats.clauses,
    });
    assert.equal(qa.source, "fallback");
    assert.match(qa.answer, /France/i);
    assert.match(qa.answer, /50% deposit/i);
    assert.equal(qa.disclaimer, LEGAL_DRAFT_DISCLAIMER);
});
