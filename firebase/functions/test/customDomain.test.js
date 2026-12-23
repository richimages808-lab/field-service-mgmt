/**
 * Unit tests for unified Custom Domain normalization, DNS generation, and mailer sender helpers.
 * Run: npm test (from firebase/functions)
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const {
    normalizeCustomHostname,
    isValidHostname,
    extractApexDomain,
    isSubdomainHostname,
    toRelativeDnsHost,
    extractCustomDomainString,
    resolveEmailRoutingMode,
    normalizeInboundSubdomain,
    resolveOrgFromEmail,
    resolveOrgReplyToEmail,
    resolveOrgCustomerBaseUrl,
    buildCustomerDnsRecords,
    buildDomainConnectVariables,
    buildDomainConnectApplyQuery,
    pickPublicPortalOrgFields,
} = require("../lib/customDomainHelper");

test("customDomainHelper: normalizes URLs, validates hostnames, and extracts apex/relative hosts", () => {
    assert.equal(normalizeCustomHostname("HTTPS://Portal.AcmeHVAC.com/login?foo=1#bar"), "portal.acmehvac.com");
    assert.equal(normalizeCustomHostname("portal.acme.co.uk:8443."), "portal.acme.co.uk");

    assert.equal(isValidHostname("portal.acmehvac.com"), true);
    assert.equal(isValidHostname("acmehvac.com"), true);
    assert.equal(isValidHostname("192.168.1.1"), false);
    assert.equal(isValidHostname("localhost"), false);

    assert.equal(extractApexDomain("portal.acmehvac.com"), "acmehvac.com");
    assert.equal(extractApexDomain("portal.acme.co.uk"), "acme.co.uk");
    assert.equal(isSubdomainHostname("portal.acmehvac.com"), true);
    assert.equal(isSubdomainHostname("acmehvac.com"), false);

    assert.equal(toRelativeDnsHost("portal.acmehvac.com", "acmehvac.com"), "portal");
    assert.equal(toRelativeDnsHost("s1._domainkey.acmehvac.com", "acmehvac.com"), "s1._domainkey");
    assert.equal(toRelativeDnsHost("acmehvac.com", "acmehvac.com"), "@");
});

test("customDomainHelper: unifies legacy object vs string customDomain schema", () => {
    assert.equal(extractCustomDomainString("https://Portal.Acme.com/"), "portal.acme.com");
    assert.equal(extractCustomDomainString({ domain: "portal.acme.com", status: "pending" }), "portal.acme.com");
    assert.equal(extractCustomDomainString(null), null);
});

test("customDomainHelper: resolves sender email safely before and after SendGrid verification", () => {
    // Before SendGrid DKIM verifies, keep dispatch-box.com prefix so SendGrid does not bounce with 403
    assert.equal(
        resolveOrgFromEmail({
            emailPrefix: "acmehvac",
            outboundEmail: { fromEmail: "service@acmehvac.com", customDomainVerified: false },
            verifiedDomain: "acmehvac.com",
            defaultFromEmail: "service@dispatch-box.com",
        }),
        "acmehvac@dispatch-box.com"
    );

    // After SendGrid verifies domain, use verified custom domain From while keeping Reply-To at dispatch-box
    assert.equal(
        resolveOrgFromEmail({
            emailPrefix: "acmehvac",
            outboundEmail: { fromEmail: "service@acmehvac.com", customDomainVerified: true },
            customDomainConfig: { apexDomain: "acmehvac.com", emailVerified: true },
            defaultFromEmail: "service@dispatch-box.com",
        }),
        "service@acmehvac.com"
    );

    // Opt-out respects toggle even when domain verified
    assert.equal(
        resolveOrgFromEmail({
            emailPrefix: "acmehvac",
            outboundEmail: {
                fromEmail: "service@acmehvac.com",
                customDomainVerified: true,
                useCustomDomainFrom: false,
            },
            verifiedDomain: "acmehvac.com",
            defaultFromEmail: "service@dispatch-box.com",
        }),
        "acmehvac@dispatch-box.com"
    );

    assert.equal(
        resolveOrgReplyToEmail({ emailPrefix: "acmehvac", quoteId: "Q123" }),
        "acmehvac+Q-Q123@service.dispatch-box.com"
    );
});

test("customDomainHelper: uses verified custom domain base URL only when websiteVerified on matching project", () => {
    const orgVerified = {
        customDomain: "portal.acmehvac.com",
        customDomainConfig: {
            hostname: "portal.acmehvac.com",
            websiteVerified: true,
            projectId: "maintenancemanager-c5533",
        },
    };
    assert.equal(
        resolveOrgCustomerBaseUrl(orgVerified, "https://dispatch-box.com", "maintenancemanager-c5533"),
        "https://portal.acmehvac.com"
    );
    // Do not cross-link prod-verified domain into sandbox environment
    assert.equal(
        resolveOrgCustomerBaseUrl(orgVerified, "https://dispatch-box-sb.web.app", "dispatch-box-sb"),
        "https://dispatch-box-sb.web.app"
    );
});

test("customDomainHelper: keep_existing_email never outputs root MX records", () => {
    const records = buildCustomerDnsRecords({
        hostname: "portal.acmehvac.com",
        orgId: "org_123",
        hostingTarget: "cloudflare_saas",
        hostingCnameTarget: "customers.dispatch-box.com",
        emailMode: resolveEmailRoutingMode("keep_existing_email"),
        sendgridRecords: [
            { host: "s1._domainkey.acmehvac.com", type: "CNAME", value: "s1.domainkey.u123.wl.sendgrid.net" },
        ],
    });

    const mxRecords = records.filter((r) => r.type === "MX");
    assert.equal(mxRecords.length, 0);

    const portalCname = records.find((r) => r.category === "website");
    assert.equal(portalCname.type, "CNAME");
    assert.equal(portalCname.shortHost, "portal");
    assert.equal(portalCname.value, "customers.dispatch-box.com");

    const dkimCname = records.find((r) => r.category === "outbound_email");
    assert.equal(dkimCname.shortHost, "s1._domainkey");
});

test("customDomainHelper: inbound_subdomain puts MX on subdomain only, leaving root inbox intact", () => {
    assert.equal(normalizeInboundSubdomain("inbound.acmehvac.com", "acmehvac.com"), "inbound");
    const records = buildCustomerDnsRecords({
        hostname: "portal.acmehvac.com",
        orgId: "org_123",
        hostingTarget: "firebase_hosting",
        hostingCnameTarget: "dispatch-box-sb.web.app",
        emailMode: "inbound_subdomain",
        inboundSubdomain: "dispatch",
    });

    const mxRecords = records.filter((r) => r.type === "MX");
    assert.equal(mxRecords.length, 1);
    assert.equal(mxRecords[0].host, "dispatch.acmehvac.com");
    assert.equal(mxRecords[0].shortHost, "dispatch");
    assert.equal(mxRecords[0].value, "mx.sendgrid.net");
});

test("customDomainHelper: builds Domain Connect template variables and apply query string", () => {
    const records = buildCustomerDnsRecords({
        hostname: "portal.corp-pm.com",
        orgId: "org_abc",
        hostingTarget: "firebase_hosting",
        hostingCnameTarget: "dispatch-box-sb.web.app",
        emailMode: "inbound_subdomain",
        inboundSubdomain: "reply",
        sendgridRecords: [
            { host: "em2442.corp-pm.com", type: "CNAME", value: "u57601182.wl183.sendgrid.net" },
            { host: "s1._domainkey.corp-pm.com", type: "CNAME", value: "s1.domainkey.u57601182.wl183.sendgrid.net" },
            { host: "s2._domainkey.corp-pm.com", type: "CNAME", value: "s2.domainkey.u57601182.wl183.sendgrid.net" },
        ],
    });
    const vars = buildDomainConnectVariables({
        hostname: "portal.corp-pm.com",
        apexDomain: "corp-pm.com",
        hostingCnameTarget: "dispatch-box-sb.web.app",
        verificationToken: "dispatchbox-verify=org_abc",
        dnsRecords: records,
        inboundSubdomain: "reply",
    });
    assert.equal(vars.portalHost, "portal");
    assert.equal(vars.portalTarget, "dispatch-box-sb.web.app");
    assert.equal(vars.sgEmHost, "em2442");
    assert.equal(vars.sgDkim1Target, "s1.domainkey.u57601182.wl183.sendgrid.net");
    assert.equal(vars.inboundHost, "reply");

    const qs = buildDomainConnectApplyQuery({
        domain: "corp-pm.com",
        variables: vars,
        redirectUri: "https://dispatch-box-sb.web.app/settings?tab=branding",
        state: "org_abc",
    });
    assert.match(qs, /domain=corp-pm\.com/);
    assert.match(qs, /portalHost=portal/);
    assert.match(qs, /sgEmHost=em2442/);

    // Instant rollback (paused: true) forces email & portal base URL back to DispatchBox defaults
    assert.equal(
        resolveOrgFromEmail({
            emailPrefix: "acmehvac",
            outboundEmail: { fromEmail: "service@acmehvac.com", customDomainVerified: true },
            customDomainConfig: { apexDomain: "acmehvac.com", emailVerified: true, paused: true },
            defaultFromEmail: "service@dispatch-box.com",
        }),
        "acmehvac@dispatch-box.com"
    );
    assert.equal(
        resolveOrgCustomerBaseUrl(
            {
                customDomain: "portal.acmehvac.com",
                customDomainConfig: { hostname: "portal.acmehvac.com", websiteVerified: true, paused: true },
            },
            "https://dispatch-box.com"
        ),
        "https://dispatch-box.com"
    );
});

test("customDomainHelper: pickPublicPortalOrgFields returns safe public branding and strips private org fields", () => {
    const out = pickPublicPortalOrgFields("org_123", {
        name: "TechWire Solutions",
        slug: "techwire-solutions",
        stripeAccountId: "acct_secret",
        stripeChargesEnabled: true,
        twilioPhoneNumber: "+18084684677",
        branding: { companyName: "TechWire Solutions", primaryColor: "#2563eb" },
        portalConfig: { isActive: true, slug: "techwire-solutions" },
        address: { street: "123 Private St", city: "Honolulu", state: "HI" },
        settings: {
            stripeEnabled: true,
            termsConfig: { defaultRegion: "HI" },
            upfrontPaymentPolicy: { disclaimerText: "24h notice" },
        },
        automation: { quotes: "partial" },
    });

    assert.equal(out.id, "org_123");
    assert.equal(out.slug, "techwire-solutions");
    assert.equal(out.branding.primaryColor, "#2563eb");
    assert.equal(out.portalConfig.isActive, true);
    assert.equal(out.communicationChannels.contactPhone, "+18084684677");
    assert.deepEqual(out.address, { city: "Honolulu", state: "HI" });
    assert.deepEqual(out.settings.termsConfig, { defaultRegion: "HI" });
    assert.equal(out.settings.upfrontPaymentPolicy.disclaimerText, "24h notice");
    assert.equal("stripeAccountId" in out, false);
    assert.equal("automation" in out, false);
    assert.equal("stripeEnabled" in out.settings, false);
});
