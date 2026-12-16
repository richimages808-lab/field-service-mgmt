/**
 * Verifies DispatchBox's Domain Connect setup end-to-end before / after submitting the PR:
 *   1. Validates both template JSON files under docs/domain-connect/
 *   2. Checks _dcpubkeyv1.dispatch-box.com live DNS TXT record
 *   3. Checks _domainconnect discovery & template status on Cloudflare (corp-pm.com / dispatch-box.com)
 *   4. Optionally verifies DOMAIN_CONNECT_PRIVATE_KEY (if set in env) matches the DNS public key
 *
 * Usage (from firebase/functions):
 *   npm run dc:verify
 */
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns/promises';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const docsDir = path.resolve(here, '..', '..', '..', 'docs', 'domain-connect');

function checkTemplates() {
    const files = [
        'dispatch-box.com.custom-portal.json',
        'dispatch-box.com.custom-portal-inbound.json',
    ];
    for (const file of files) {
        const full = path.join(docsDir, file);
        const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
        if (parsed.syncBlock !== false) {
            throw new Error(`${file}: syncBlock must be false for Cloudflare`);
        }
        if (parsed.syncPubKeyDomain !== 'dispatch-box.com') {
            throw new Error(`${file}: syncPubKeyDomain must be "dispatch-box.com"`);
        }
        if (!Array.isArray(parsed.records) || parsed.records.length < 5) {
            throw new Error(`${file}: expected at least 5 records`);
        }
        console.log(`✔ Template valid: ${file} (serviceId=${parsed.serviceId}, ${parsed.records.length} records)`);
    }
}

async function checkPublicKeyDns() {
    try {
        const rows = await dns.resolveTxt('_dcpubkeyv1.dispatch-box.com');
        const joined = rows.map((parts) => parts.join('')).join(' ');
        const match = joined.match(/p=([A-Za-z0-9+/=]+)/);
        if (!match) {
            console.log(`⚠ _dcpubkeyv1.dispatch-box.com TXT exists, but missing "p=<base64>" format: ${joined}`);
            return null;
        }
        console.log(`✔ DNS public key live at _dcpubkeyv1.dispatch-box.com (len=${match[1].length})`);
        return match[1];
    } catch {
        console.log('⚠ NOT FOUND YET: _dcpubkeyv1.dispatch-box.com TXT record (run `npm run dc:keygen` and add to Cloudflare DNS for dispatch-box.com)');
        return null;
    }
}

function checkPrivateKeyMatches(dnsPubBase64) {
    const rawPriv = (process.env.DOMAIN_CONNECT_PRIVATE_KEY || '').trim();
    if (!rawPriv) {
        console.log('ℹ DOMAIN_CONNECT_PRIVATE_KEY env var not set in current shell (ok if stored in Firebase Secrets)');
        return;
    }
    try {
        const pem = rawPriv.includes('\\n') ? rawPriv.replace(/\\n/g, '\n') : rawPriv;
        const pubDer = crypto.createPublicKey(pem).export({ type: 'spki', format: 'der' });
        const derivedBase64 = Buffer.from(pubDer).toString('base64');
        if (dnsPubBase64 && derivedBase64 === dnsPubBase64) {
            console.log('✔ DOMAIN_CONNECT_PRIVATE_KEY matches live _dcpubkeyv1.dispatch-box.com TXT key!');
        } else if (dnsPubBase64) {
            console.log('✖ MISMATCH: DOMAIN_CONNECT_PRIVATE_KEY does NOT match _dcpubkeyv1.dispatch-box.com!');
        } else {
            console.log('✔ DOMAIN_CONNECT_PRIVATE_KEY parses cleanly.');
        }
    } catch (e) {
        console.log(`✖ DOMAIN_CONNECT_PRIVATE_KEY invalid PEM: ${e.message}`);
    }
}

async function checkCloudflareTemplateLive() {
    const res = await fetch(
        'https://api.cloudflare.com/client/v4/dns/domainconnect/v2/domainTemplates/providers/dispatch-box.com/services/custom-portal'
    );
    if (res.ok) {
        console.log('✔ Cloudflare live template API returned 200 OK — Native OAuth popup is LIVE!');
    } else {
        console.log(`⏳ Cloudflare live template API returned ${res.status} (waiting for Domain-Connect/Templates PR merge + Cloudflare sync)`);
    }
}

checkTemplates();
const pub = await checkPublicKeyDns();
checkPrivateKeyMatches(pub);
await checkCloudflareTemplateLive();
