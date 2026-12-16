/**
 * Generates an RSA-2048 signing keypair for Domain Connect Synchronous Flow
 * (used by Cloudflare & other Domain Connect providers to verify `sig` parameters).
 *
 * Usage:
 *   node scripts/generate-domain-connect-key.mjs
 */
import crypto from 'node:crypto';

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const pubBase64 = publicKey.toString('base64');
// Domain Connect spec (`_dcpubkeyv1.dispatch-box.com`) TXT record format
const txtValue = `p=${pubBase64}`;

console.log('=== 1. ADD THIS TXT RECORD IN CLOUDFLARE FOR dispatch-box.com ===');
console.log('Type:  TXT');
console.log('Name:  _dcpubkeyv1');
console.log(`Value: ${txtValue}`);
console.log('\n=== 2. SAVE THIS PRIVATE KEY IN FIREBASE FUNCTIONS ENV/SECRET (`DOMAIN_CONNECT_PRIVATE_KEY`) ===');
console.log(privateKey);
console.log('Tip: In .env or Cloud Functions secret, keep line breaks escaped or paste multi-line secret via:');
console.log('  firebase functions:secrets:set DOMAIN_CONNECT_PRIVATE_KEY -P staging');
