# Copy-Paste GitHub Pull Request Text for `Domain-Connect/Templates`

Use this when opening your Pull Request against `https://github.com/Domain-Connect/Templates`.

**PR Title:**
```text
Add DispatchBox custom portal & branded email templates (dispatch-box.com)
```

**Files Placed Inside `/Templates/`:**
- `Templates/dispatch-box.com.custom-portal.json`
- `Templates/dispatch-box.com.custom-portal-inbound.json`

**PR Description (Copy & Paste):**
```markdown
## New Service Provider Templates: DispatchBox (`dispatch-box.com`)

Adds Domain Connect templates enabling field-service businesses to connect a branded customer portal subdomain (`portal.customerdomain.com`) and SendGrid domain authentication (`CNAME` DKIM/SPF) with zero manual DNS edits.

### Templates Included
1. `dispatch-box.com.custom-portal.json` (`serviceId: custom-portal`)
   - Customer portal `CNAME` (`%portalHost%` -> `%portalTarget%`)
   - Ownership verification `TXT` (`_dispatchbox`, `txtConflictMatchingMode: Prefix`, `dispatchbox-verify=`)
   - SendGrid domain auth `CNAME` rows (`%sgEmHost%`, `s1._domainkey`, `s2._domainkey`)
2. `dispatch-box.com.custom-portal-inbound.json` (`serviceId: custom-portal-inbound`)
   - Same records plus optional dedicated inbound subdomain `MX` (`%inboundHost%` -> `mx.sendgrid.net`, priority `10`)

### Security & Synchronous Signing Checklist
- [x] `syncBlock: false` set for Cloudflare synchronous flow compatibility
- [x] `syncPubKeyDomain: "dispatch-box.com"` configured
- [x] `_dcpubkeyv1.dispatch-box.com` TXT public key published in DNS
- [x] `syncRedirectDomain` restricted to DispatchBox application domains
- [x] No root `@` MX records or existing site root records are modified

### Test URL Example
`https://dash.cloudflare.com/domainconnect/v2/domainTemplates/providers/dispatch-box.com/services/custom-portal/apply?domain=corp-pm.com&portalHost=portal&portalTarget=dispatch-box-sb.web.app&verifyToken=dispatchbox-verify%3Ddemo&sgEmHost=em2442&sgEmTarget=u57601182.wl183.sendgrid.net&sgDkim1Target=s1.domainkey.u57601182.wl183.sendgrid.net&sgDkim2Target=s2.domainkey.u57601182.wl183.sendgrid.net` (signed with `key=_dcpubkeyv1&sig=...`)
```
