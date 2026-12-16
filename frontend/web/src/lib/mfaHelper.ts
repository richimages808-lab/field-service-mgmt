/**
 * Pure MFA (Multi-Factor Authentication) helper utilities shared across
 * staff login, customer portal login, and profile 2FA enrollment UIs.
 */

export interface MfaHintLike {
    uid: string;
    factorId: string;
    displayName?: string | null;
    phoneNumber?: string;
    enrollmentTime?: string;
}

export interface MfaErrorSummary {
    title: string;
    userMessage: string;
    requiresReauth: boolean;
    requiresEmailVerification: boolean;
    codeInvalid: boolean;
}

/**
 * Strips non-digit characters and caps length (default 6 digits for TOTP/SMS OTP).
 */
export function normalizeTotpCode(input: string, maxLength = 6): string {
    return String(input || '')
        .replace(/\D+/g, '')
        .slice(0, maxLength);
}

/**
 * Returns true if the normalized OTP code has the required length (6 digits).
 */
export function isValidTotpCode(input: string, expectedLength = 6): boolean {
    return normalizeTotpCode(input, expectedLength).length === expectedLength;
}

/**
 * Normalizes a friendly device label for an enrolled MFA factor.
 */
export function normalizeMfaDisplayName(input: string, fallback = 'Authenticator App'): string {
    const cleaned = String(input || '').replace(/\s+/g, ' ').trim();
    if (!cleaned) return fallback;
    return cleaned.slice(0, 48);
}

/**
 * Normalizes a phone number input toward E.164 format (defaults 10-digit North American numbers to +1).
 */
export function normalizePhoneE164(input: string): string {
    const raw = String(input || '').trim();
    if (!raw) return '';
    const hasPlus = raw.startsWith('+');
    const digits = raw.replace(/\D+/g, '');
    if (!digits) return '';
    if (hasPlus) {
        return `+${digits}`;
    }
    if (digits.length === 10) {
        return `+1${digits}`;
    }
    if (digits.length === 11 && digits.startsWith('1')) {
        return `+${digits}`;
    }
    return `+${digits}`;
}

/**
 * Validates whether a phone input normalizes to a valid E.164 phone number (+[country][number]).
 */
export function isValidPhoneE164(input: string): boolean {
    return /^\+[1-9]\d{6,14}$/.test(normalizePhoneE164(input));
}

/**
 * Chooses the best default factor index from MultiFactorResolver hints, preferring TOTP Authenticator App.
 */
export function getPreferredMfaHintIndex(hints: ReadonlyArray<Pick<MfaHintLike, 'factorId'>>): number {
    if (!hints || hints.length === 0) return -1;
    const totpIdx = hints.findIndex((h) => h.factorId === 'totp');
    return totpIdx >= 0 ? totpIdx : 0;
}

/**
 * Formats an enrolled factor or resolver hint into a readable user label.
 */
export function formatMfaHintLabel(hint: Partial<MfaHintLike>): string {
    if (hint.factorId === 'totp') {
        return hint.displayName ? `${hint.displayName} (Authenticator App)` : 'Authenticator App';
    }
    if (hint.factorId === 'phone') {
        if (hint.phoneNumber) {
            return hint.displayName ? `${hint.displayName} (${hint.phoneNumber})` : `SMS (${hint.phoneNumber})`;
        }
        return hint.displayName || 'SMS Verification';
    }
    return hint.displayName || 'Two-Factor Verification';
}

/**
 * Converts Firebase Auth MFA / re-auth error codes into clear, actionable messages.
 */
export function formatMfaError(errorCode?: string | null, fallbackMessage?: string): MfaErrorSummary {
    switch (errorCode) {
        case 'auth/requires-recent-login':
            return {
                title: 'Confirm Your Identity',
                userMessage: 'For security, please confirm your password (or sign in again) before changing two-factor authentication settings.',
                requiresReauth: true,
                requiresEmailVerification: false,
                codeInvalid: false,
            };
        case 'auth/unverified-email':
            return {
                title: 'Verify Your Email First',
                userMessage: 'Firebase requires a verified email address before enabling two-factor authentication. Click "Send Verification Email" first.',
                requiresReauth: false,
                requiresEmailVerification: true,
                codeInvalid: false,
            };
        case 'auth/invalid-verification-code':
        case 'auth/code-expired':
            return {
                title: 'Invalid or Expired Code',
                userMessage: 'That 6-digit code was incorrect or expired. Wait for the next code in your authenticator app (or request a new SMS) and try again.',
                requiresReauth: false,
                requiresEmailVerification: false,
                codeInvalid: true,
            };
        case 'auth/missing-verification-code':
            return {
                title: 'Code Required',
                userMessage: 'Enter the 6-digit code from your authenticator app or text message.',
                requiresReauth: false,
                requiresEmailVerification: false,
                codeInvalid: true,
            };
        case 'auth/maximum-second-factor-count-exceeded':
            return {
                title: 'Factor Limit Reached',
                userMessage: 'You already have the maximum of 5 second-factor methods enrolled. Remove one before adding another.',
                requiresReauth: false,
                requiresEmailVerification: false,
                codeInvalid: false,
            };
        case 'auth/second-factor-already-in-use':
            return {
                title: 'Already Enrolled',
                userMessage: 'This two-factor authentication method is already linked to your account.',
                requiresReauth: false,
                requiresEmailVerification: false,
                codeInvalid: false,
            };
        case 'auth/invalid-phone-number':
            return {
                title: 'Invalid Phone Number',
                userMessage: 'Enter a valid phone number including country code (for example, +1 808 555 0123).',
                requiresReauth: false,
                requiresEmailVerification: false,
                codeInvalid: false,
            };
        case 'auth/sms-unsupported-country-code':
        case 'auth/quota-exceeded':
        case 'auth/captcha-check-failed':
            return {
                title: 'SMS Verification Unavailable',
                userMessage: 'SMS verification could not be sent right now (country policy, SMS quota, or reCAPTCHA issue). Use Authenticator App (TOTP) instead for reliable setup.',
                requiresReauth: false,
                requiresEmailVerification: false,
                codeInvalid: false,
            };
        case 'auth/unsupported-first-factor':
        case 'auth/operation-not-allowed':
            return {
                title: 'Two-Factor Not Enabled Yet',
                userMessage: 'Multi-factor authentication or this factor type is not enabled on the project yet.',
                requiresReauth: false,
                requiresEmailVerification: false,
                codeInvalid: false,
            };
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
            return {
                title: 'Incorrect Password',
                userMessage: 'The password you entered did not match. Please try again.',
                requiresReauth: false,
                requiresEmailVerification: false,
                codeInvalid: false,
            };
        case 'auth/too-many-requests':
            return {
                title: 'Too Many Attempts',
                userMessage: 'Too many verification attempts. Please wait a minute and try again.',
                requiresReauth: false,
                requiresEmailVerification: false,
                codeInvalid: false,
            };
        default:
            return {
                title: 'Verification Failed',
                userMessage: fallbackMessage || 'Could not complete two-factor verification. Please try again.',
                requiresReauth: false,
                requiresEmailVerification: false,
                codeInvalid: false,
            };
    }
}
