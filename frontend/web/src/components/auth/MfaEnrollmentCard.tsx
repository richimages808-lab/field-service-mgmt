import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    EmailAuthProvider,
    multiFactor,
    MultiFactorInfo,
    PhoneAuthProvider,
    PhoneMultiFactorGenerator,
    RecaptchaVerifier,
    reauthenticateWithCredential,
    sendEmailVerification,
    TotpMultiFactorGenerator,
    TotpSecret,
} from 'firebase/auth';
import QRCode from 'qrcode';
import { auth } from '../../firebase';
import {
    formatMfaError,
    formatMfaHintLabel,
    isValidPhoneE164,
    isValidTotpCode,
    normalizeMfaDisplayName,
    normalizePhoneE164,
    normalizeTotpCode,
} from '../../lib/mfaHelper';
import toast from 'react-hot-toast';
import {
    AlertTriangle,
    Check,
    Copy,
    KeyRound,
    Loader2,
    Lock,
    MailCheck,
    ShieldAlert,
    ShieldCheck,
    Smartphone,
    Trash2,
} from 'lucide-react';

interface MfaEnrollmentCardProps {
    title?: string;
    subtitle?: string;
}

type PendingAction =
    | { type: 'start-totp' }
    | { type: 'send-sms'; phone: string }
    | { type: 'unenroll'; factor: MultiFactorInfo };

export const MfaEnrollmentCard: React.FC<MfaEnrollmentCardProps> = ({
    title = 'Two-Factor Authentication (2FA)',
    subtitle = 'Require a 6-digit code from an authenticator app or SMS whenever you sign in.',
}) => {
    const [factors, setFactors] = useState<MultiFactorInfo[]>([]);
    const [loadingFactors, setLoadingFactors] = useState(true);
    const [emailVerified, setEmailVerified] = useState<boolean>(Boolean(auth.currentUser?.emailVerified));

    // Active setup mode
    const [setupMode, setSetupMode] = useState<'none' | 'totp' | 'sms'>('none');

    // TOTP state
    const [totpSecret, setTotpSecret] = useState<TotpSecret | null>(null);
    const [qrDataUrl, setQrDataUrl] = useState<string>('');
    const [deviceLabel, setDeviceLabel] = useState('Authenticator App');
    const [verifyCode, setVerifyCode] = useState('');
    const [copiedSecret, setCopiedSecret] = useState(false);

    // SMS state
    const [phoneInput, setPhoneInput] = useState('');
    const [smsVerificationId, setSmsVerificationId] = useState<string | null>(null);
    const [smsCode, setSmsCode] = useState('');
    const [smsLabel, setSmsLabel] = useState('Mobile Phone');
    const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
    const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

    // Confirm remove / busy / reauth
    const [confirmUnenrollUid, setConfirmUnenrollUid] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [errorBanner, setErrorBanner] = useState<string | null>(null);
    const [needsEmailVerifyBanner, setNeedsEmailVerifyBanner] = useState(false);

    // Re-authentication prompt state (for auth/requires-recent-login)
    const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
    const [reauthPassword, setReauthPassword] = useState('');
    const [reauthing, setReauthing] = useState(false);

    const refreshFactors = useCallback(async () => {
        const currentUser = auth.currentUser;
        if (!currentUser) {
            setFactors([]);
            setEmailVerified(false);
            setLoadingFactors(false);
            return;
        }
        try {
            setEmailVerified(Boolean(currentUser.emailVerified));
            setFactors([...multiFactor(currentUser).enrolledFactors]);
        } finally {
            setLoadingFactors(false);
        }
    }, []);

    useEffect(() => {
        refreshFactors();
        const unsub = auth.onAuthStateChanged(() => {
            refreshFactors();
        });
        return () => {
            unsub();
            try {
                recaptchaVerifierRef.current?.clear();
            } catch {
                // ignore
            }
        };
    }, [refreshFactors]);

    const resetSetup = () => {
        setSetupMode('none');
        setTotpSecret(null);
        setQrDataUrl('');
        setVerifyCode('');
        setSmsVerificationId(null);
        setSmsCode('');
        setErrorBanner(null);
        setNeedsEmailVerifyBanner(false);
    };

    const hasPasswordProvider = Boolean(
        auth.currentUser?.providerData?.some((p) => p.providerId === 'password')
    );

    const startTotpSetup = async () => {
        const user = auth.currentUser;
        if (!user) return;

        setErrorBanner(null);
        setNeedsEmailVerifyBanner(false);

        if (!user.emailVerified) {
            await user.reload().catch(() => {});
            setEmailVerified(Boolean(user.emailVerified));
            if (!user.emailVerified) {
                setNeedsEmailVerifyBanner(true);
                return;
            }
        }

        setBusy(true);
        try {
            const session = await multiFactor(user).getSession();
            const secret = await TotpMultiFactorGenerator.generateSecret(session);
            const otpauthUri = secret.generateQrCodeUrl(user.email || user.displayName || 'DispatchBox', 'DispatchBox');
            // Render QR strictly locally in browser so secrets never leave the client
            const dataUrl = await QRCode.toDataURL(otpauthUri, { width: 208, margin: 1 });
            setTotpSecret(secret);
            setQrDataUrl(dataUrl);
            setDeviceLabel('Authenticator App');
            setVerifyCode('');
            setSetupMode('totp');
        } catch (err: any) {
            const summary = formatMfaError(err?.code, err?.message);
            if (summary.requiresReauth) {
                setPendingAction({ type: 'start-totp' });
            } else if (summary.requiresEmailVerification) {
                setNeedsEmailVerifyBanner(true);
            } else {
                setErrorBanner(summary.userMessage);
            }
        } finally {
            setBusy(false);
        }
    };

    const finishTotpSetup = async () => {
        const user = auth.currentUser;
        if (!user || !totpSecret) return;

        const cleanCode = normalizeTotpCode(verifyCode);
        if (!isValidTotpCode(cleanCode)) {
            setErrorBanner('Enter the 6-digit code shown in your authenticator app.');
            return;
        }

        setBusy(true);
        setErrorBanner(null);
        try {
            const assertion = TotpMultiFactorGenerator.assertionForEnrollment(totpSecret, cleanCode);
            await multiFactor(user).enroll(assertion, normalizeMfaDisplayName(deviceLabel, 'Authenticator App'));
            await user.reload().catch(() => {});
            await refreshFactors();
            resetSetup();
            toast.success('Authenticator App 2FA enabled!');
        } catch (err: any) {
            const summary = formatMfaError(err?.code, err?.message);
            setErrorBanner(summary.userMessage);
        } finally {
            setBusy(false);
        }
    };

    const startSmsCodeSend = async (overridePhone?: string) => {
        const user = auth.currentUser;
        if (!user) return;

        const targetPhone = normalizePhoneE164(overridePhone ?? phoneInput);
        if (!isValidPhoneE164(targetPhone)) {
            setErrorBanner('Enter a valid mobile number with country code (e.g., +1 808 555 0123).');
            return;
        }

        if (!user.emailVerified) {
            await user.reload().catch(() => {});
            setEmailVerified(Boolean(user.emailVerified));
            if (!user.emailVerified) {
                setNeedsEmailVerifyBanner(true);
                return;
            }
        }

        setBusy(true);
        setErrorBanner(null);
        try {
            const session = await multiFactor(user).getSession();
            if (!recaptchaContainerRef.current) {
                throw new Error('Verification container not ready');
            }
            if (recaptchaVerifierRef.current) {
                try {
                    recaptchaVerifierRef.current.clear();
                } catch {
                    // ignore
                }
            }
            const verifier = new RecaptchaVerifier(auth, recaptchaContainerRef.current, { size: 'invisible' });
            recaptchaVerifierRef.current = verifier;
            const phoneProvider = new PhoneAuthProvider(auth);
            const verificationId = await phoneProvider.verifyPhoneNumber(
                { phoneNumber: targetPhone, session },
                verifier
            );
            setSmsVerificationId(verificationId);
            setSmsCode('');
            toast.success(`Verification code sent to ${targetPhone}`);
        } catch (err: any) {
            const summary = formatMfaError(err?.code, err?.message);
            if (summary.requiresReauth) {
                setPendingAction({ type: 'send-sms', phone: targetPhone });
            } else if (summary.requiresEmailVerification) {
                setNeedsEmailVerifyBanner(true);
            } else {
                setErrorBanner(summary.userMessage);
            }
        } finally {
            setBusy(false);
        }
    };

    const finishSmsSetup = async () => {
        const user = auth.currentUser;
        if (!user || !smsVerificationId) return;

        const cleanCode = normalizeTotpCode(smsCode);
        if (!isValidTotpCode(cleanCode)) {
            setErrorBanner('Enter the 6-digit SMS verification code.');
            return;
        }

        setBusy(true);
        setErrorBanner(null);
        try {
            const cred = PhoneAuthProvider.credential(smsVerificationId, cleanCode);
            const assertion = PhoneMultiFactorGenerator.assertion(cred);
            await multiFactor(user).enroll(assertion, normalizeMfaDisplayName(smsLabel, 'Mobile Phone'));
            await user.reload().catch(() => {});
            await refreshFactors();
            resetSetup();
            toast.success('SMS Two-Factor Authentication enabled!');
        } catch (err: any) {
            const summary = formatMfaError(err?.code, err?.message);
            setErrorBanner(summary.userMessage);
        } finally {
            setBusy(false);
        }
    };

    const handleUnenroll = async (factor: MultiFactorInfo) => {
        const user = auth.currentUser;
        if (!user) return;
        setBusy(true);
        setErrorBanner(null);
        try {
            await multiFactor(user).unenroll(factor);
            await user.reload().catch(() => {});
            await refreshFactors();
            setConfirmUnenrollUid(null);
            toast.success('Two-factor authentication method removed.');
        } catch (err: any) {
            const summary = formatMfaError(err?.code, err?.message);
            if (summary.requiresReauth) {
                setPendingAction({ type: 'unenroll', factor });
            } else {
                setErrorBanner(summary.userMessage);
            }
        } finally {
            setBusy(false);
        }
    };

    const handleReauthenticate = async () => {
        const user = auth.currentUser;
        if (!user || !user.email || !reauthPassword) return;
        setReauthing(true);
        setErrorBanner(null);
        try {
            const cred = EmailAuthProvider.credential(user.email, reauthPassword);
            await reauthenticateWithCredential(user, cred);
            const nextAction = pendingAction;
            setPendingAction(null);
            setReauthPassword('');
            if (nextAction?.type === 'start-totp') {
                await startTotpSetup();
            } else if (nextAction?.type === 'send-sms') {
                await startSmsCodeSend(nextAction.phone);
            } else if (nextAction?.type === 'unenroll') {
                await handleUnenroll(nextAction.factor);
            }
        } catch (err: any) {
            const summary = formatMfaError(err?.code, err?.message);
            setErrorBanner(summary.userMessage);
        } finally {
            setReauthing(false);
        }
    };

    const handleSendEmailVerification = async () => {
        const user = auth.currentUser;
        if (!user) return;
        setBusy(true);
        try {
            await sendEmailVerification(user);
            toast.success(`Verification email sent to ${user.email}. Click the link in your email, then click "Recheck Verification".`);
        } catch (err: any) {
            const summary = formatMfaError(err?.code, err?.message);
            setErrorBanner(summary.userMessage);
        } finally {
            setBusy(false);
        }
    };

    const handleRecheckVerification = async () => {
        const user = auth.currentUser;
        if (!user) return;
        setBusy(true);
        try {
            await user.reload();
            const verified = Boolean(auth.currentUser?.emailVerified);
            setEmailVerified(verified);
            if (verified) {
                setNeedsEmailVerifyBanner(false);
                toast.success('Email verified! Starting 2FA setup...');
                await startTotpSetup();
            } else {
                toast('Email is not verified yet — check your inbox (and spam) and click the link.', { icon: '⏳' });
            }
        } finally {
            setBusy(false);
        }
    };

    const handleCopySecret = async () => {
        if (!totpSecret?.secretKey) return;
        try {
            await navigator.clipboard.writeText(totpSecret.secretKey);
            setCopiedSecret(true);
            setTimeout(() => setCopiedSecret(false), 2000);
        } catch {
            toast.error('Copy failed — please select and copy the key manually.');
        }
    };

    if (!auth.currentUser) {
        return null;
    }

    const isEnabled = factors.length > 0;

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 bg-gray-50 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                    <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            isEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                        }`}
                    >
                        {isEnabled ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-gray-900">{title}</h3>
                            <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                                    isEnabled
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-amber-100 text-amber-800'
                                }`}
                            >
                                {isEnabled ? `Enabled (${factors.length})` : 'Not Enabled'}
                            </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>
                    </div>
                </div>

                {setupMode === 'none' && !pendingAction && (
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={startTotpSetup}
                            disabled={busy}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition shadow-sm"
                        >
                            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <KeyRound className="w-3.5 h-3.5" />}
                            Set Up Authenticator App
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setErrorBanner(null);
                                setNeedsEmailVerifyBanner(false);
                                setSetupMode('sms');
                            }}
                            disabled={busy}
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-gray-300 bg-white text-gray-700 text-xs font-medium rounded-lg hover:bg-gray-50 disabled:opacity-50 transition"
                        >
                            <Smartphone className="w-3.5 h-3.5" />
                            Add SMS Backup
                        </button>
                    </div>
                )}
            </div>

            <div className="p-5 space-y-4">
                <div ref={recaptchaContainerRef} />

                {errorBanner && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{errorBanner}</span>
                    </div>
                )}

                {needsEmailVerifyBanner && !emailVerified && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-2.5 text-xs text-amber-900">
                        <div className="flex items-start gap-2">
                            <MailCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold">Email Verification Required Before Enabling 2FA</p>
                                <p className="mt-0.5 text-amber-800">
                                    Verify <strong>{auth.currentUser.email}</strong> first so you can recover access safely.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-wrap gap-2 pl-6">
                            <button
                                type="button"
                                onClick={handleSendEmailVerification}
                                disabled={busy}
                                className="px-3 py-1.5 bg-amber-600 text-white rounded-md font-semibold hover:bg-amber-700 disabled:opacity-50"
                            >
                                Send Verification Email
                            </button>
                            <button
                                type="button"
                                onClick={handleRecheckVerification}
                                disabled={busy}
                                className="px-3 py-1.5 border border-amber-300 bg-white text-amber-900 rounded-md font-medium hover:bg-amber-100 disabled:opacity-50"
                            >
                                Recheck Verification
                            </button>
                        </div>
                    </div>
                )}

                {pendingAction && (
                    <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 space-y-3">
                        <div className="flex items-start gap-2.5">
                            <Lock className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                            <div>
                                <p className="text-sm font-semibold text-indigo-950">Confirm Your Password</p>
                                <p className="text-xs text-indigo-800 mt-0.5">
                                    {hasPasswordProvider
                                        ? 'Your session needs a quick security check before changing two-factor settings.'
                                        : 'Please sign out and sign back in with a fresh link to change two-factor settings.'}
                                </p>
                            </div>
                        </div>

                        {hasPasswordProvider ? (
                            <div
                                className="flex flex-col sm:flex-row gap-2 pl-6"
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleReauthenticate();
                                    }
                                }}
                            >
                                <input
                                    type="password"
                                    value={reauthPassword}
                                    onChange={(e) => setReauthPassword(e.target.value)}
                                    placeholder="Current account password"
                                    className="flex-1 px-3 py-2 text-sm border border-indigo-300 rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                                />
                                <button
                                    type="button"
                                    onClick={handleReauthenticate}
                                    disabled={reauthing || !reauthPassword}
                                    className="px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                                >
                                    {reauthing ? 'Confirming...' : 'Confirm & Continue'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPendingAction(null);
                                        setReauthPassword('');
                                    }}
                                    className="px-3 py-2 border border-indigo-200 bg-white text-indigo-700 text-xs font-medium rounded-lg hover:bg-indigo-100"
                                >
                                    Cancel
                                </button>
                            </div>
                        ) : (
                            <div className="pl-6">
                                <button
                                    type="button"
                                    onClick={() => setPendingAction(null)}
                                    className="px-3 py-1.5 border border-indigo-200 bg-white text-indigo-700 text-xs font-medium rounded-lg"
                                >
                                    Dismiss
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* TOTP Enrollment Wizard */}
                {setupMode === 'totp' && totpSecret && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 sm:p-5 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-bold text-slate-900">Link an Authenticator App</h4>
                            <button
                                type="button"
                                onClick={resetSetup}
                                className="text-xs text-slate-500 hover:text-slate-800 font-medium"
                            >
                                Cancel
                            </button>
                        </div>

                        <div className="grid md:grid-cols-[auto_1fr] gap-5 items-start">
                            {qrDataUrl && (
                                <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm inline-block mx-auto md:mx-0">
                                    <img
                                        src={qrDataUrl}
                                        alt="Authenticator App QR Code"
                                        className="w-44 h-44 object-contain"
                                    />
                                </div>
                            )}

                            <div className="space-y-3 text-xs text-slate-700">
                                <p>
                                    <strong>1. Scan QR Code:</strong> Open <strong>Google Authenticator</strong>,{' '}
                                    <strong>Apple Passwords</strong>, <strong>Authy</strong>, or{' '}
                                    <strong>1Password</strong> and scan this code.
                                </p>

                                <div className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-1">
                                    <span className="text-[11px] font-medium text-slate-500 block">
                                        Or enter setup key manually:
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <code className="flex-1 text-xs font-mono text-slate-900 break-all select-all">
                                            {totpSecret.secretKey}
                                        </code>
                                        <button
                                            type="button"
                                            onClick={handleCopySecret}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium shrink-0"
                                        >
                                            {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                                            {copiedSecret ? 'Copied' : 'Copy'}
                                        </button>
                                    </div>
                                </div>

                                <div className="grid sm:grid-cols-2 gap-3 pt-1">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                            Device Label
                                        </label>
                                        <input
                                            type="text"
                                            value={deviceLabel}
                                            onChange={(e) => setDeviceLabel(e.target.value)}
                                            placeholder="e.g., iPhone Google Auth"
                                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                            2. Enter 6-Digit Code to Confirm
                                        </label>
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            autoComplete="one-time-code"
                                            maxLength={6}
                                            value={verifyCode}
                                            onChange={(e) => setVerifyCode(normalizeTotpCode(e.target.value))}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    finishTotpSetup();
                                                }
                                            }}
                                            placeholder="123456"
                                            className="w-full px-3 py-2 text-sm font-mono tracking-widest border border-slate-300 rounded-lg bg-white"
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={resetSetup}
                                        className="px-3.5 py-2 border border-slate-300 bg-white text-slate-700 rounded-lg text-xs font-medium hover:bg-slate-50"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={finishTotpSetup}
                                        disabled={busy || !isValidTotpCode(verifyCode)}
                                        className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5"
                                    >
                                        {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                        Verify &amp; Enable 2FA
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* SMS Enrollment Wizard */}
                {setupMode === 'sms' && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                            <h4 className="text-sm font-bold text-slate-900">Add SMS Text Verification</h4>
                            <button
                                type="button"
                                onClick={resetSetup}
                                className="text-xs text-slate-500 hover:text-slate-800 font-medium"
                            >
                                Cancel
                            </button>
                        </div>
                        <p className="text-slate-600">
                            Tip: Authenticator apps are free and work without cell signal; SMS is a convenient backup when supported in your region.
                        </p>

                        {!smsVerificationId ? (
                            <div className="grid sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                        Mobile Number (with country code)
                                    </label>
                                    <input
                                        type="tel"
                                        value={phoneInput}
                                        onChange={(e) => setPhoneInput(e.target.value)}
                                        placeholder="+1 808 555 0123"
                                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                        Phone Label
                                    </label>
                                    <input
                                        type="text"
                                        value={smsLabel}
                                        onChange={(e) => setSmsLabel(e.target.value)}
                                        placeholder="Work Cell"
                                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                    />
                                </div>
                                <div className="sm:col-span-2 flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={resetSetup}
                                        className="px-3.5 py-2 border border-slate-300 bg-white text-slate-700 rounded-lg font-medium"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => startSmsCodeSend()}
                                        disabled={busy || !isValidPhoneE164(phoneInput)}
                                        className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-1.5"
                                    >
                                        {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                        Send Verification Code
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col sm:flex-row gap-2 items-end">
                                <div className="flex-1 w-full">
                                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                        Enter 6-Digit SMS Code
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={6}
                                        value={smsCode}
                                        onChange={(e) => setSmsCode(normalizeTotpCode(e.target.value))}
                                        placeholder="123456"
                                        className="w-full px-3 py-2 text-sm font-mono tracking-widest border border-slate-300 rounded-lg bg-white"
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={finishSmsSetup}
                                    disabled={busy || !isValidTotpCode(smsCode)}
                                    className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50"
                                >
                                    {busy ? 'Enabling...' : 'Verify & Enable'}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Enrolled Methods List */}
                {loadingFactors ? (
                    <p className="text-xs text-gray-500">Checking security methods...</p>
                ) : factors.length > 0 ? (
                    <div className="space-y-2">
                        <p className="text-xs font-semibold text-gray-600 uppercase tracking-wide">
                            Active Verification Methods
                        </p>
                        <div className="divide-y divide-gray-200 border border-gray-200 rounded-lg">
                            {factors.map((factor) => {
                                const isConfirming = confirmUnenrollUid === factor.uid;
                                return (
                                    <div key={factor.uid} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
                                                {factor.factorId === 'totp' ? (
                                                    <KeyRound className="w-4 h-4" />
                                                ) : (
                                                    <Smartphone className="w-4 h-4" />
                                                )}
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium text-gray-900">
                                                    {formatMfaHintLabel(factor as any)}
                                                </p>
                                                {factor.enrollmentTime && (
                                                    <p className="text-xs text-gray-500">
                                                        Added {new Date(factor.enrollmentTime).toLocaleDateString()}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        {isConfirming ? (
                                            <div className="flex items-center gap-2">
                                                <span className="text-xs text-red-700 font-medium">Remove 2FA method?</span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleUnenroll(factor)}
                                                    disabled={busy}
                                                    className="px-2.5 py-1 bg-red-600 text-white text-xs font-semibold rounded hover:bg-red-700 disabled:opacity-50"
                                                >
                                                    Confirm
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmUnenrollUid(null)}
                                                    className="px-2.5 py-1 border border-gray-300 text-gray-700 text-xs rounded hover:bg-gray-50"
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => setConfirmUnenrollUid(factor.uid)}
                                                className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 px-2.5 py-1 rounded hover:bg-red-50 transition"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                                Remove
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    setupMode === 'none' && (
                        <p className="text-xs text-gray-500">
                            No second-factor methods added yet. Set up an Authenticator App above for strongest account protection.
                        </p>
                    )
                )}
            </div>
        </div>
    );
};
