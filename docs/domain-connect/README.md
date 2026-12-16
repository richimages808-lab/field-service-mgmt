# DispatchBox Native Domain Connect Setup (GitHub PR + Cloudflare Sign-Off)

DispatchBox includes built-in **Domain Connect** discovery, URL signing, and consent redirect handling (`checkDomainConnectAvailability` in `firebase/functions/src/customDomainManager.ts`) plus both official template definitions in this directory:

- `dispatch-box.com.custom-portal.json` (`serviceId: custom-portal`)
- `dispatch-box.com.custom-portal-inbound.json` (`serviceId: custom-portal-inbound`)

## What Happens Today vs. After Cloudflare/GitHub Sign-Off
1. **Today (Zero Approval Needed):**
   - Customers see all **4 DNS setup options** in Branding & Website → Custom Website Domain & Branded Email:
     1. **Cloudflare Scoped Token Auto-Apply** (pushes CNAME/TXT/MX immediately with `proxied: false`, token discarded immediately)
     2. **One-Click DNS Import File (`.txt`)** (Cloudflare `Import`, Route 53, DigitalOcean)
     3. **One-Click Host Login (`Domain Connect`)** — detects `_domainconnect.<domain>` automatically and reports whether the template is live on that provider yet
     4. **Manual Copy-Paste** (GoDaddy, Namecheap, Wix, Squarespace, etc.)
2. **To Enable Native OAuth Consent Screen on Cloudflare (`dash.cloudflare.com/domainconnect`):**
   - **Step 1 — Generate & publish your RSA signing key on `dispatch-box.com`:**
     Run from `firebase/functions`:
     ```bash
     node scripts/generate-domain-connect-key.mjs
     ```
     Add the printed `_dcpubkeyv1` TXT record to `dispatch-box.com` DNS, and set `DOMAIN_CONNECT_PRIVATE_KEY` in Firebase Functions env/secrets for Sandbox and Production.
   - **Step 2 — Submit the GitHub PR to `Domain-Connect/Templates`:**
     Fork `https://github.com/Domain-Connect/Templates`, place `dispatch-box.com.custom-portal.json` and `dispatch-box.com.custom-portal-inbound.json` under `/Templates/`, and open a Pull Request.
   - **Step 3 — Cloudflare Sign-Off (Your Action Required):**
     Once the GitHub PR merges, Cloudflare requires the domain owner (`dispatch-box.com`) to enable/approve the templates for Cloudflare Domain Connect sync (verify `syncBlock: false`, `syncPubKeyDomain: dispatch-box.com`, and `_dcpubkeyv1.dispatch-box.com` live DNS). Once enabled by Cloudflare, **Connect Automatically via Cloudflare** turns active in DispatchBox with no extra code changes.
