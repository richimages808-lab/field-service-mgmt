const test = require("node:test");
const assert = require("node:assert/strict");

const {
    mergeRefinedLineItems,
    computeLaborDurationMinutes,
    isTechnicianToolName,
} = require("../lib/ai/quoteRefinement");

test("quoteRefinement: scaling 1-outlet tech-edited quote to 2 outlets doubles tech labor & matching materials cleanly", () => {
    const existingLineItems = [
        {
            id: "vxe6zq9j4vcvs95oe0pxxf",
            type: "labor",
            description: "Installation — Labor",
            quantity: 2,
            unit: "hours",
            unitPrice: 125, // Tech-customized hourly rate
            total: 250,
            taxable: false,
            isOptional: false,
        },
        {
            id: "cavdtq8wzhn370c1g8i9xo",
            type: "material",
            description: "Standard 15-Amp Duplex Outlet (White)",
            quantity: 1,
            unit: "each",
            baseCost: 2.5,
            markupPercentage: 30,
            unitPrice: 3.25,
            vendorName: "Home Depot",
            total: 3.25,
            taxable: true,
            isOptional: false,
        },
        {
            id: "hsf3roj5aenzb9tkjfianj",
            type: "material",
            description: "1-Gang Standard Duplex Wall Plate (White Nylon)",
            quantity: 1,
            unit: "each",
            baseCost: 1.2,
            markupPercentage: 30,
            unitPrice: 1.56,
            total: 1.56,
            taxable: true,
            isOptional: false,
        },
        {
            id: "dxtp416awpbt4lb839y0p",
            type: "material",
            description: "Vinyl Electrical Tape Roll",
            quantity: 1,
            unit: "each",
            baseCost: 2.5,
            markupPercentage: 30,
            unitPrice: 3.25,
            total: 3.25,
            taxable: true,
            isOptional: false,
        },
        {
            id: "custom-fee-1",
            type: "fee",
            description: "Parking / Dispatch Fee",
            quantity: 1,
            unit: "flat",
            unitPrice: 25,
            total: 25,
            taxable: false,
            isOptional: false,
        },
    ];

    const aiItems = [
        {
            existingId: "vxe6zq9j4vcvs95oe0pxxf",
            action: "update",
            type: "labor",
            description: "Standard Labor", // AI tried to rename & lower price; should keep tech description & $125/hr!
            descriptionChanged: false,
            quantity: 4,
            unitPrice: 100,
            unitPriceChanged: false,
        },
        {
            existingId: "cavdtq8wzhn370c1g8i9xo",
            action: "update",
            type: "material",
            description: "15A Tamper-Resistant Duplex Receptacle",
            descriptionChanged: false,
            quantity: 2,
            unitPrice: 5.85,
            unitPriceChanged: false,
        },
        {
            existingId: "hsf3roj5aenzb9tkjfianj",
            action: "update",
            type: "material",
            description: "1-Gang Standard Duplex Wall Plate (White Nylon)",
            descriptionChanged: false,
            quantity: 2,
            unitPrice: 1.56,
            unitPriceChanged: false,
        },
        {
            existingId: "dxtp416awpbt4lb839y0p",
            action: "keep",
            type: "material",
            description: "Vinyl Electrical Tape Roll",
            quantity: 1,
        },
    ];

    const result = mergeRefinedLineItems({
        existingLineItems,
        aiItems,
        defaultHourlyRate: 100,
        defaultMarkup: 30,
        isAdditive: true,
    });

    assert.equal(result.lineItems.length, 5);
    assert.equal(result.updatedDurationMinutes, 240);

    const labor = result.lineItems.find((i) => i.id === "vxe6zq9j4vcvs95oe0pxxf");
    assert.equal(labor.description, "Installation — Labor");
    assert.equal(labor.quantity, 4);
    assert.equal(labor.unitPrice, 125);
    assert.equal(labor.total, 500);

    const outlet = result.lineItems.find((i) => i.id === "cavdtq8wzhn370c1g8i9xo");
    assert.equal(outlet.description, "Standard 15-Amp Duplex Outlet (White)");
    assert.equal(outlet.vendorName, "Home Depot");
    assert.equal(outlet.quantity, 2);
    assert.equal(outlet.unitPrice, 3.25);
    assert.equal(outlet.total, 6.5);

    const plate = result.lineItems.find((i) => i.id === "hsf3roj5aenzb9tkjfianj");
    assert.equal(plate.quantity, 2);
    assert.equal(plate.total, 3.12);

    // Custom fee omitted by AI is automatically preserved
    const fee = result.lineItems.find((i) => i.id === "custom-fee-1");
    assert.ok(fee);
    assert.equal(fee.total, 25);
});

test("quoteRefinement: respects explicit remove action, skips tools, and strips LOTO vs keeping electrical tape", () => {
    const existingLineItems = [
        { id: "lab-1", type: "labor", description: "Labor", quantity: 3, unit: "hours", unitPrice: 100, total: 300, taxable: false },
        { id: "mat-old", type: "material", description: "Old Thermostat", quantity: 1, unit: "each", unitPrice: 90, total: 90, taxable: true },
    ];

    const result = mergeRefinedLineItems({
        existingLineItems,
        aiItems: [
            { existingId: "lab-1", action: "update", type: "labor", quantity: 1.5 },
            { existingId: "mat-old", action: "remove" },
            { action: "add", type: "material", description: "Smart Thermostat", quantity: 1, estimatedCost: 150 },
            { action: "add", type: "material", description: "True RMS Multimeter", quantity: 1, estimatedCost: 85 },
        ],
        defaultHourlyRate: 100,
        defaultMarkup: 30,
        isAdditive: false,
    });

    assert.deepEqual(result.removedIds, ["mat-old"]);
    assert.equal(result.updatedDurationMinutes, 90);
    assert.equal(result.lineItems.some((i) => i.description === "True RMS Multimeter"), false);
    const smartStat = result.lineItems.find((i) => i.description === "Smart Thermostat");
    assert.ok(smartStat);
    assert.equal(smartStat.unitPrice, 195); // 150 * 1.30 markup
    assert.equal(isTechnicianToolName("Vinyl Electrical Tape Roll"), false);
    assert.equal(isTechnicianToolName("Lockout / Tagout (LOTO) Kit"), true);
    assert.equal(computeLaborDurationMinutes([{ type: "labor", quantity: 1.5 }]), 90);
});
