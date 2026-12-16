import React, { useEffect, useRef, useState } from 'react';
import {
    MultiFactorResolver,
    PhoneAuthProvider,
    PhoneMultiFactorGenerator,
    PhoneMultiFactorInfo,
    RecaptchaVerifier,
    TotpMultiFactorGenerator,
} from 'firebase/auth';
import { auth } from '../../firebase';
import {
    formatMfaError,
    formatMfaHintLabel,
    getPreferredMfaHintIndex,
    isValidTotpCode,
    normalizeTotpCode,
} from '../../lib/mfaHelper';
import { ArrowLeft, KeyRound, Loader2, ShieldCheck, Smartphone } from 'lucide-react';

interface MfaChallengeModalProps {
    resolver: MultiFactorResolver;
    onSuccess: () => Promise<void> | void;
    onCancel: () => void;
    accentColor?: string;
    inline?: boolean;
}

export const MfaChallengeModal: React.FC<MfaChallengeModalProps> = ({
    resolver,
    onSuccess,
    onCancel,
    accentColor,
    inline = false,
}) => {
    const hints = resolver.hints || [];
    const [selectedIdx, setSelectedIdx] = useState<number>(() => Math.max(0, getPreferredMfaHintIndex(hints)));
    const [code, setCode] = useState('');
    const [smsVerificationId, setSmsVerificationId] = useState<string | null>(null);
    const [sendingSms, setSendingSms] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
    const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
    const activeHint = hints[selectedIdx] || hints[0];
    const isTotp = activeHint?.factorId === TotpMultiFactorGenerator.FACTOR_ID;
    const isPhone = activeHint?.factorId === PhoneMultiFactorGenerator.FACTOR_ID;

    useEffect(() => {
        return () => {
            try {
                recaptchaVerifierRef.current?.clear();
            } catch {
                // Ignore cleanup errors on unmount
            }
            recaptchaVerifierRef.current = null;
        };
    }, []);

    const handleSelectHint = (idx: number) => {
        setSelectedIdx(idx);
        setCode('');
        setSmsVerificationId(null);
        setError(null);
    };

    const handleSendSmsCode = async () => {
        if (!activeHint || !isPhone || !recaptchaContainerRef.current) return;
        setSendingSms(true);
        setError(null);
        try {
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
                {
                    multiFactorHint: activeHint as PhoneMultiFactorInfo,
                    session: resolver.session,
                },
                verifier
            );
            setSmsVerificationId(verificationId);
        } catch (err: any) {
            const summary = formatMfaError(err?.code, err?.message);
            setError(summary.userMessage);
        } finally {
            setSendingSms(false);
        }
    };

    const handleVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeHint) return;

        const cleanCode = normalizeTotpCode(code);
        if (!isValidTotpCode(cleanCode)) {
            setError('Enter the 6-digit verification code.');
            return;
        }

        setVerifying(true);
        setError(null);

        try {
            if (isTotp) {
                const assertion = TotpMultiFactorGenerator.assertionForSignIn(activeHint.uid, cleanCode);
                await resolver.resolveSignIn(assertion);
            } else if (isPhone) {
                if (!smsVerificationId) {
                    setError('Click "Send SMS Code" first to receive your verification text.');
                    setVerifying(false);
                    return;
                }
                const cred = PhoneAuthProvider.credential(smsVerificationId, cleanCode);
                const assertion = PhoneMultiFactorGenerator.assertion(cred);
                await resolver.resolveSignIn(assertion);
            } else {
                setError('Unsupported second-factor method.');
                setVerifying(false);
                return;
            }
            await onSuccess();
        } catch (err: any) {
            const summary = formatMfaError(err?.code, err?.message);
            setError(summary.userMessage);
        } finally {
            setVerifying(false);
        }
    };

    const card = (
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 sm:p-8 w-full max-w-md space-y-5">
            <div className="flex items-start gap-3">
                <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm"
                    style={{ backgroundColor: accentColor || '#2563EB' }}
                >
                    <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                    <h2 className="text-lg font-bold text-slate-900">Two-Factor Authentication</h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                        Enter the 6-digit code from your enrolled device to complete sign-in.
                    </p>
                </div>
            </div>

            {hints.length > 1 && (
                <div className="space-y-1.5">
                    <p className="text-xs font-medium text-slate-600">Choose verification method</p>
                    <div className="grid gap-2">
                        {hints.map((hint, idx) => {
                            const selected = idx === selectedIdx;
                            return (
                                <button
                                    key={hint.uid || idx}
                                    type="button"
                                    onClick={() => handleSelectHint(idx)}
                                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left text-xs font-medium transition ${
                                        selected
                                            ? 'border-blue-500 bg-blue-50 text-blue-900'
                                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                                    }`}
                                >
                                    {hint.factorId === 'totp' ? (
                                        <KeyRound className="w-4 h-4 shrink-0" />
                                    ) : (
                                        <Smartphone className="w-4 h-4 shrink-0" />
                                    )}
                                    <span>{formatMfaHintLabel(hint)}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {activeHint && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700 flex items-center gap-2">
                    {isTotp ? <KeyRound className="w-4 h-4 text-blue-600 shrink-0" /> : <Smartphone className="w-4 h-4 text-blue-600 shrink-0" />}
                    <span>
                        Method: <strong>{formatMfaHintLabel(activeHint)}</strong>
                    </span>
                </div>
            )}

            <div ref={recaptchaContainerRef} />

            {isPhone && !smsVerificationId && (
                <button
                    type="button"
                    onClick={handleSendSmsCode}
                    disabled={sendingSms}
                    className="w-full py-2.5 px-4 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 font-semibold text-sm hover:bg-blue-100 disabled:opacity-50 flex items-center justify-center gap-2 transition"
                >
                    {sendingSms && <Loader2 className="w-4 h-4 animate-spin" />}
                    {sendingSms ? 'Sending SMS Code...' : 'Send 6-Digit SMS Code'}
                </button>
            )}

            {isPhone && smsVerificationId && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs text-emerald-800 flex items-center justify-between gap-2">
                    <span>Verification code sent via SMS.</span>
                    <button
                        type="button"
                        onClick={handleSendSmsCode}
                        disabled={sendingSms}
                        className="font-semibold text-emerald-700 hover:underline disabled:opacity-50"
                    >
                        Resend
                    </button>
                </div>
            )}

            {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                    {error}
                </div>
            )}

            <form onSubmit={handleVerify} className="space-y-4">
                <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wide mb-1.5">
                        6-Digit Verification Code
                    </label>
                    <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        autoFocus
                        value={code}
                        onChange={(e) => setCode(normalizeTotpCode(e.target.value))}
                        placeholder="000000"
                        className="w-full px-4 py-3 text-center text-2xl tracking-[0.45em] font-mono border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    />
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={verifying}
                        className="sm:w-1/3 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 flex items-center justify-center gap-1.5 transition"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        Back
                    </button>
                    <button
                        type="submit"
                        disabled={verifying || !isValidTotpCode(code) || (isPhone && !smsVerificationId)}
                        style={{ backgroundColor: accentColor || '#2563EB' }}
                        className="sm:flex-1 py-2.5 px-4 rounded-xl text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2 transition shadow-sm"
                    >
                        {verifying && <Loader2 className="w-4 h-4 animate-spin" />}
                        {verifying ? 'Verifying...' : 'Verify & Sign In'}
                    </button>
                </div>
            </form>
        </div>
    );

    if (inline) {
        return card;
    }

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            {card}
        </div>
    );
};
