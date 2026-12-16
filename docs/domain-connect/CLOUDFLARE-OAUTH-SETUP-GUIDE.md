# Cloudflare Native OAuth (Domain Connect) — Step-by-Step Setup Playbook

Follow these 4 steps whenever you want Cloudflare (and GoDaddy / IONOS) users to see a **one-click "Log in to Cloudflare & Apply Automatically"** consent popup instead of pasting tokens or importing files.

*(Customers can already connect immediately using **Auto-Apply Token** or **1-Click Import File (.txt)** in Settings while you set this up.)*

---

## Step 1: Generate Your DispatchBox Signing Key (2 minutes)

Open PowerShell in `firebase/functions` and run:

```powershell
npm run dc:keygen
```

It prints **two things**:
1. **A DNS TXT record** (`_dcpubkeyv1` with `Value: p=MIIBIjANBg...`)
2. **A Private Key** (`-----BEGIN PRIVATE KEY----- ... -----END PRIVATE KEY-----`)

---

## Step 2: Add Both Keys (2 minutes)

### A. Publish the Public Key on `dispatch-box.com` DNS (in Cloudflare)
1. Log into Cloudflare → select **`dispatch-box.com`** → **DNS → Records → Add record**.
2. Enter:
   - **Type:** `TXT`
   - **Name:** `_dcpubkeyv1`
   - **Content:** paste the exact `p=...` string printed by `npm run dc:keygen`
3. Click **Save**.

### B. Store the Private Key in Firebase Functions
Run from `firebase`:

```powershell
npx firebase-tools functions:secrets:set DOMAIN_CONNECT_PRIVATE_KEY -P staging
npx firebase-tools functions:secrets:set DOMAIN_CONNECT_PRIVATE_KEY -P production
```

*(Or add `DOMAIN_CONNECT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"` into `.env` before deploying `checkDomainConnectAvailability`.)*

---

## Step 3: Submit the Two Template Files to GitHub (`Domain-Connect/Templates`)

Cloudflare reads approved templates from the public Domain Connect repository on GitHub.

1. Sign into **GitHub** and open:
   https://github.com/Domain-Connect/Templates
2. Click **Fork** (top right) → create a fork under your GitHub account.
3. In your fork, open the **`Templates/`** folder → click **Add file → Upload files**.
4. Upload BOTH files from your project's `docs/domain-connect/` directory:
   - `docs/domain-connect/dispatch-box.com.custom-portal.json`
   - `docs/domain-connect/dispatch-box.com.custom-portal-inbound.json`
5. Commit to a new branch, click **Contribute → Open pull request**, and paste the text from `docs/domain-connect/GITHUB-PR-TEMPLATE.md`.

---

## Step 4: Verify Everything Turned Green

Wait for the `Domain-Connect/Templates` maintainers to review and merge your Pull Request (typically a few business days).

Run this one-line verification check anytime from `firebase/functions`:

```powershell
npm run dc:verify
```

As soon as Cloudflare syncs the merged template (`200 OK`), **Host Login (OAuth)** inside DispatchBox switches automatically to **Log In to Cloudflare & Apply Automatically** — no extra code deploy required.
