/**
 * Helpers for building, normalizing, displaying, and copying DispatchBox
 * service & alias email addresses as a single contiguous address string.
 */

export const DEFAULT_DISPATCH_EMAIL_DOMAIN = 'dispatch-box.com';

export function formatServiceEmailAddress(
    emailPrefix?: string | null,
    domain: string = DEFAULT_DISPATCH_EMAIL_DOMAIN
): string {
    const clean = (emailPrefix || '').trim().toLowerCase();
    if (!clean) return '';
    return clean.includes('@') ? clean : `${clean}@${domain}`;
}

export function extractAliasLabel(alias?: string | null, emailPrefix?: string | null): string {
    const cleanPrefix = (emailPrefix || '').trim().toLowerCase();
    const withoutDomain = (alias || '').trim().toLowerCase().replace(/@.*$/, '');
    if (!withoutDomain) return '';
    if (cleanPrefix && withoutDomain.endsWith(`.${cleanPrefix}`)) {
        return withoutDomain.slice(0, withoutDomain.length - cleanPrefix.length - 1);
    }
    return withoutDomain;
}

export function formatAliasEmailAddress(
    alias?: string | null,
    emailPrefix?: string | null,
    domain: string = DEFAULT_DISPATCH_EMAIL_DOMAIN
): string {
    const raw = (alias || '').trim().toLowerCase();
    if (!raw) return '';
    if (raw.includes('@')) return raw;

    const cleanPrefix = (emailPrefix || '').trim().toLowerCase();
    if (!cleanPrefix) return `${raw}@${domain}`;
    if (raw === cleanPrefix || raw.endsWith(`.${cleanPrefix}`)) {
        return `${raw}@${domain}`;
    }
    return `${raw}.${cleanPrefix}@${domain}`;
}

export interface NormalizedAliasEntry {
    label: string;
    storedAlias: string;
    fullAddress: string;
}

/**
 * Normalizes manual input or pasted emails (e.g., "Support", "billing.myco", or
 * "billing.myco@dispatch-box.com") into the stored prefix key and full address.
 */
export function buildStoredAliasEntry(
    rawInput: string,
    emailPrefix?: string | null,
    domain: string = DEFAULT_DISPATCH_EMAIL_DOMAIN
): NormalizedAliasEntry | null {
    const cleanPrefix = (emailPrefix || '').trim().toLowerCase();
    let candidate = (rawInput || '').trim().toLowerCase().replace(/@.*$/, '');
    if (cleanPrefix && candidate.endsWith(`.${cleanPrefix}`)) {
        candidate = candidate.slice(0, candidate.length - cleanPrefix.length - 1);
    }

    const label = candidate
        .replace(/[^a-z0-9-]/g, '')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');

    if (!label) return null;

    const storedAlias = cleanPrefix ? `${label}.${cleanPrefix}` : label;
    return {
        label,
        storedAlias,
        fullAddress: `${storedAlias}@${domain}`,
    };
}

/**
 * Copies text reliably using Clipboard API with a textarea fallback.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
    if (!text) return false;
    try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Fallback below when Clipboard API is blocked or unavailable.
    }

    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
        ok = document.execCommand('copy');
    } catch {
        ok = false;
    } finally {
        document.body.removeChild(textarea);
    }
    return ok;
}
