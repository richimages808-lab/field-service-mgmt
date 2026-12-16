/**
 * Unit tests for unified Twilio + Gemini 3.8 Flash voice configuration & guards.
 * Run: npm test (from firebase/functions)
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const {
    applyGreetingTemplate,
    buildDynamicSttHints,
    buildKnowledgeAndWorkflowPromptSection,
    buildQuoteSmsBody,
    buildStarterVoiceConfig,
    formatCustomerScopeOfWork,
    isAutoQuoteDraftEnabled,
    isFullQuoteAutomationEnabled,
    isLowConfidenceNoise,
    isTurn1LowConfidenceNoise,
    normalizeCustomerBaseUrl,
    normalizeRequiredFields,
    resolveOutboundSmsSender,
    resolveTwilioVoice,
    resolveVoiceAgentSettings,
    shouldAutoSendQuote,
    syncOrgDetailsToVoiceConfig,
} = require("../lib/twilio/voiceConfig");

test("voiceConfig: merges org_vapi_config + org industry & servicesOffered and includes trade STT hints", () => {
    const resolved = resolveVoiceAgentSettings({
        orgId: "demo-org",
        orgData: {
            name: "HiTopPlumbers",
            aiVoiceProfileId: "standard-intake",
            callbackMode: "with_quote",
            callForwardNumber: "+18085550199",
            settings: {
                industry: "Low Voltage, Security & Audio/Visual",
                businessType: "Low Voltage Cabling & Infrastructure Install",
                servicesOffered: [
                    { name: "Structured Cable Tone, Probe & Continuity Audit", description: "Trace cable runs", unit_price: 110, active: true },
                    { name: "Ethernet Cabling Drop", description: "Run Cat6 ethernet drops", unit_price: 175, active: true },
                ],
            },
        },
        voiceConfigData: {
            businessName: "Hitop Plumbers",
            businessDescription: "Low voltage & cabling specialists",
            greeting: "Thank you for calling HitopPlumbers. How can I help you today?",
            businessHours: "Mon-Fri 9:00 a.m. to 5:00 p.m.",
            serviceArea: "Honolulu, and Maui",
            voiceId: "shimmer",
            faqs: [{ question: "Are you licensed?", answer: "Yes" }],
            services: [
                { name: "Camera System Install", description: "IP CCTV & NVR setup", priceRange: "$500" },
                { name: "", description: "", priceRange: "" },
            ],
            workflows: [
                { id: "w1", intent: "Requesting quote", instructions: "Collect location, contact method, and recap." },
            ],
        },
        profileData: {
            behavior: { gatherTimeout: 15, maxTurns: 12 },
            collection: {
                enableFallbackCommunication: true,
                requireConfirmation: false,
                requiredFields: ["First and last name", "would you like a quote or to just schedule the service?"],
                steps: [{ id: "name", label: "Customer Name", prompt: "Can I get your name?", enabled: true, required: true }],
            },
            confirmation: {
                template: "Thank you so much. Goodbye",
                nextStepsQuote: "We'll get a quote over to you shortly.",
            },
        },
    });

    assert.equal(resolved.companyName, "Hitop Plumbers");
    assert.equal(resolved.industry, "Low Voltage, Security & Audio/Visual");
    assert.equal(resolved.businessType, "Low Voltage Cabling & Infrastructure Install");
    assert.equal(resolved.greeting, "Thank you for calling HitopPlumbers. How can I help you today?");
    assert.equal(resolved.voice, "Google.en-US-Neural2-F");
    assert.equal(resolved.gatherTimeout, 15);
    assert.equal(resolved.services.length, 3);
    assert.ok(resolved.services.some((s) => /Ethernet Cabling Drop/.test(s.name)));
    assert.match(resolved.dynamicHints, /ethernet/i);
    assert.match(resolved.dynamicHints, /cabling/i);
    assert.doesNotMatch(resolved.dynamicHints, /[&<>"]/);
    assert.match(resolved.dynamicHints, /Structured Cable Tone/);

    const promptSection = buildKnowledgeAndWorkflowPromptSection(resolved);
    assert.match(promptSection, /Industry & Specialty/);
    assert.match(promptSection, /Low Voltage, Security & Audio\/Visual/);
    assert.match(promptSection, /Configured Call Workflows/);
    assert.match(promptSection, /Active Voice Profile Collection Rules \(standard-intake\)/);
});

test("voiceConfig: falls back to profile greeting template and org catalog when org_vapi_config is empty", () => {
    const resolved = resolveVoiceAgentSettings({
        orgId: "new-org",
        orgData: {
            name: "Aloha Drain Co",
            settings: {
                businessName: "Aloha Drain Pros",
                industry: "Plumbing",
                serviceAreas: ["Kailua", "Kaneohe"],
                operatingHoursStart: 8,
                operatingHoursEnd: 17,
                servicesOffered: [
                    { name: "Drain Cleaning", description: "Hydrojet and snake", unit_price: 120, active: true },
                    { name: "Inactive Service", description: "Skip me", unit_price: 99, active: false },
                ],
            },
        },
        profileData: {
            greeting: { template: '"Hello, thank you for calling {{orgName}}. How can I help?"' },
            behavior: { gatherTimeout: 12 },
        },
    });

    assert.equal(resolved.companyName, "Aloha Drain Pros");
    assert.equal(resolved.greeting, "Hello, thank you for calling Aloha Drain Pros. How can I help?");
    assert.equal(resolved.serviceArea, "Kailua, Kaneohe");
    assert.equal(resolved.businessHours, "Mon-Fri 8:00 a.m. to 5:00 p.m.");
    assert.equal(resolved.services.length, 1);
    assert.equal(resolved.services[0].name, "Drain Cleaning");
    assert.equal(resolved.gatherTimeout, 12);
    assert.match(resolved.dynamicHints, /plumbing/i);
});

test("voiceConfig: noise guard filters Turn-1 noise and zero-confidence multi-turn garble while keeping real speech", () => {
    assert.equal(isTurn1LowConfidenceNoise(1, 0, "Me.", "0.19496396"), true);
    assert.equal(isLowConfidenceNoise(4, 3, "I don't  think they don't like,", "0.0"), true);
    assert.equal(isLowConfidenceNoise(1, 0, "quote", "0.05"), false);
    assert.equal(isLowConfidenceNoise(1, 0, "I need 3 ethernet cable lines run", "0.925"), false);
    assert.equal(isLowConfidenceNoise(1, 0, "Rich Heaton", undefined), false);
    assert.equal(isLowConfidenceNoise(2, 1, "Tester.", "0.64"), false);
});

test("voiceConfig: syncOrgDetailsToVoiceConfig auto-updates greeting, services, and description on industry/company change", async () => {
    let written = null;
    const mockDb = {
        collection: () => ({
            doc: () => ({
                get: async () => ({
                    exists: true,
                    data: () => ({
                        businessName: "Hitop Plumbers",
                        businessDescription: "Hawaiis top plumbers for 40 years",
                        greeting: "Thank you for calling Hitop Plumbers. How can I help you today?",
                        services: [{ name: "General Plumbing", description: "Plumbing", priceRange: "$125" }],
                    }),
                }),
                set: async (data) => {
                    written = data;
                },
            }),
        }),
    };

    const changed = await syncOrgDetailsToVoiceConfig(
        mockDb,
        "demo-org",
        {
            name: "Hitop Plumbers",
            settings: {
                businessName: "Hitop Plumbers",
                industry: "Plumbing",
                servicesOffered: [{ name: "General Plumbing", unit_price: 125, active: true }],
            },
        },
        {
            name: "Hitop Cabling",
            settings: {
                businessName: "Hitop Cabling",
                industry: "Low Voltage, Security & Audio/Visual",
                businessType: "Low Voltage Cabling & Infrastructure Install",
                serviceAreas: ["Honolulu", "Maui"],
                servicesOffered: [{ name: "Cat6 Ethernet Drop", description: "Run ethernet cable", unit_price: 150, active: true }],
            },
        }
    );

    assert.equal(changed, true);
    assert.equal(written.businessName, "Hitop Cabling");
    assert.equal(written.greeting, "Thank you for calling Hitop Cabling. How can I help you today?");
    assert.equal(written.serviceArea, "Honolulu, Maui");
    assert.equal(written.services.length, 1);
    assert.equal(written.services[0].name, "Cat6 Ethernet Drop");
    assert.match(written.businessDescription, /Low Voltage, Security & Audio\/Visual/);
});

test("voiceConfig: starter config and helpers work consistently", () => {
    const starter = buildStarterVoiceConfig({ businessName: "Pacific Network Co" });
    assert.equal(starter.businessName, "Pacific Network Co");
    assert.equal(starter.status, "active");
    assert.equal(starter.workflows.length, 4);
    assert.ok(starter.workflows.some((w) => /quote/i.test(w.intent)));
    assert.ok(starter.workflows.some((w) => /schedule/i.test(w.intent)));
    assert.equal(resolveTwilioVoice("onyx"), "Google.en-US-Neural2-J");
    assert.equal(applyGreetingTemplate("Hi from ((orgName))", "Test Co"), "Hi from Test Co");
    assert.deepEqual(normalizeRequiredFields(["First;Last;City"]), ["First", "Last", "City"]);
    assert.match(buildDynamicSttHints({ industry: "Low Voltage", services: [] }), /Cat6/);
    assert.equal(resolveOutboundSmsSender({ requestedFrom: "+18084352635", orgHasDedicatedApprovedSms: false }), "+18085567141");
    assert.equal(resolveOutboundSmsSender({ requestedFrom: "8084352635", orgHasDedicatedApprovedSms: true }), "+18084352635");
    assert.equal(normalizeCustomerBaseUrl("https://maintenancemanager-c5533.web.app", false), "https://dispatch-box.com");
    assert.equal(normalizeCustomerBaseUrl("https://maintenancemanager-c5533.firebaseapp.com/", false), "https://dispatch-box.com");
    assert.equal(normalizeCustomerBaseUrl("https://dispatch-box-sb.web.app/", true), "https://dispatch-box-sb.web.app");
    assert.equal(normalizeCustomerBaseUrl("http://localhost:5173/", false), "http://localhost:5173");
    const prevSandboxAppUrl = process.env.SANDBOX_APP_URL;
    process.env.SANDBOX_APP_URL = "https://sb.dispatch-box.com/";
    try {
        assert.equal(normalizeCustomerBaseUrl("https://dispatch-box-sb.web.app/", true), "https://sb.dispatch-box.com");
        assert.equal(normalizeCustomerBaseUrl(undefined, true), "https://sb.dispatch-box.com");
    } finally {
        if (prevSandboxAppUrl === undefined) delete process.env.SANDBOX_APP_URL;
        else process.env.SANDBOX_APP_URL = prevSandboxAppUrl;
    }
    assert.equal(
        buildQuoteSmsBody({ orgName: "HiTopPlumbers", quoteNumber: "Q-2026-9470", total: 737.96, quoteUrl: "https://dispatch-box.com/t/6XM7TESG", isRevision: true }),
        "HiTopPlumbers: Your updated quote Q-2026-9470 for $737.96 is ready for review! View and approve it here: https://dispatch-box.com/t/6XM7TESG Reply STOP to opt out."
    );
});

test("voiceConfig: initial quote requests hold for dispatcher/tech review unless full automation is enabled", () => {
    assert.equal(isFullQuoteAutomationEnabled(undefined), false);
    assert.equal(isFullQuoteAutomationEnabled({ autoApproveScheduling: false }), false);
    assert.equal(isFullQuoteAutomationEnabled({ autoApproveScheduling: true }), true);
    assert.equal(isAutoQuoteDraftEnabled({ automation: { quotes: "manual" } }), false);
    assert.equal(isFullQuoteAutomationEnabled({ automation: { quotes: "manual" }, autoApproveScheduling: true }), false);
    assert.equal(isAutoQuoteDraftEnabled({ automation: { quotes: "partial" } }), true);
    assert.equal(isFullQuoteAutomationEnabled({ automation: { quotes: "partial" } }), false);
    assert.equal(isFullQuoteAutomationEnabled({ automation: { quotes: "auto" }, autoApproveScheduling: false }), true);

    assert.equal(shouldAutoSendQuote({ fullAutoQuote: false, outOfScope: false }), false);
    assert.equal(shouldAutoSendQuote({ fullAutoQuote: true, outOfScope: true }), false);
    assert.equal(shouldAutoSendQuote({ fullAutoQuote: true, outOfScope: false }), true);

    const defaultVoice = resolveVoiceAgentSettings({ orgId: "org-1", orgData: { name: "Demo", autoQuoteEnabled: true } });
    assert.equal(defaultVoice.fullQuoteAutomation, false);

    const autoVoice = resolveVoiceAgentSettings({
        orgId: "org-1",
        orgData: { name: "Demo", autoQuoteEnabled: true, autoApproveScheduling: true },
    });
    assert.equal(autoVoice.fullQuoteAutomation, true);
});

test("voiceConfig: formatCustomerScopeOfWork hides step-by-step tech instructions from customers", () => {
    const detailedScope = [
        "[Refined AI Estimate Iteration v2]",
        "Category of Work: Low Voltage > Ethernet Drop",
        "Assessment: The customer is requesting the installation of 2 new dedicated Ethernet drops routed from their desired room locations back to an existing network closet, where they will be terminated directly onto the existing patch panel.",
        "",
        "Proposed Work:",
        "Step 1: Survey the cable path, Step 2: Cut drywall openings, Step 3: Run Cat6 cables and punch down.",
        "",
        "Customer Request: give me a quote for running 2 ethernet cables",
        "",
        "Safety Notes: Turn off nearby circuits if needed.",
    ].join("\n");

    const summary = formatCustomerScopeOfWork({ scopeOfWork: detailedScope });
    assert.doesNotMatch(summary, /Step 1|Survey the cable path|Cut drywall|Proposed Work|Safety Notes|Category of Work|Refined AI Estimate/i);
    assert.match(summary, /^Installation of 2 new dedicated Ethernet drops/);

    assert.equal(
        formatCustomerScopeOfWork({ customerScopeSummary: "Install two Cat6 Ethernet drops connected to your patch panel.", scopeOfWork: detailedScope }),
        "Install two Cat6 Ethernet drops connected to your patch panel."
    );
    assert.equal(
        formatCustomerScopeOfWork("Supply and install a 50-gallon water heater and verify operation."),
        "Supply and install a 50-gallon water heater and verify operation."
    );
    assert.equal(
        formatCustomerScopeOfWork("Proposed Work:\nStep 1: Pull toilet\nCustomer Request: Replace wax ring"),
        "Replace wax ring"
    );
});
