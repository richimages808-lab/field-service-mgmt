/**
 * CustomerPortalLogin - Login page for customer portal
 * Supports magic links, email/password, and adapts to org branding
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    sendPasswordResetEmail,
    isSignInWithEmailLink,
    signInWithEmailLink,
    sendSignInLinkToEmail,
    getMultiFactorResolver,
    MultiFactorResolver
} from 'firebase/auth';
import { MfaChallengeModal } from '../../components/auth/MfaChallengeModal';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions } from '../../firebase';
import { Organization } from '../../types';
import {
    formatPortalAuthError,
    isPlatformHost,
    resolveCustomDomainTenant,
    resolvePortalLoginButtonText
} from '../../lib/customDomainHelper';
import toast from 'react-hot-toast';
import { Globe, Facebook, Instagram } from 'lucide-react';

interface Props {
    previewOverride?: any;
    overrideSlug?: string;
}

export const CustomerPortalLogin: React.FC<Props> = ({ previewOverride, overrideSlug }) => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const orgSlug = searchParams.get('org') || overrideSlug || null;
    const [resolvedSlug, setResolvedSlug] = useState<string | null>(orgSlug);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [fullName, setFullName] = useState('');
    const [loading, setLoading] = useState(false);
    const [organization, setOrganization] = useState<Organization | null>(null);
    const [showPasswordField, setShowPasswordField] = useState(false);
    const [isSignUpMode, setIsSignUpMode] = useState(false);
    const [authNotice, setAuthNotice] = useState<string | null>(null);
    const [signInLinkSent, setSignInLinkSent] = useState(false);
    const [mfaResolver, setMfaResolver] = useState<MultiFactorResolver | null>(null);
    const [pendingEmailLinkFinish, setPendingEmailLinkFinish] = useState(false);

    const ensurePortalSession = async (nameOverride?: string) => {
        try {
            const ensureFn = httpsCallable<any, any>(functions, 'ensureCustomerPortalSession');
            await ensureFn({
                orgId: organization?.id || null,
                slug: resolvedSlug || orgSlug || null,
                name: nameOverride || undefined,
            });
            await auth.currentUser?.getIdToken(true);
        } catch (err) {
            console.warn('[CustomerPortalLogin] Session link check:', err);
        }
    };

    // Handle email sign-in link completion
    useEffect(() => {
        if (isSignInWithEmailLink(auth, window.location.href)) {
            let storedEmail = window.localStorage.getItem('portalSignInEmail');

            if (!storedEmail) {
                storedEmail = window.prompt('Please enter your email address to confirm sign-in');
            }

            if (storedEmail) {
                setLoading(true);
                signInWithEmailLink(auth, storedEmail, window.location.href)
                    .then(async () => {
                        window.localStorage.removeItem('portalSignInEmail');
                        await ensurePortalSession();
                        toast.success('Successfully signed in!');
                        navigate('/portal');
                    })
                    .catch((error) => {
                        if (error?.code === 'auth/multi-factor-auth-required') {
                            try {
                                setPendingEmailLinkFinish(true);
                                setMfaResolver(getMultiFactorResolver(auth, error));
                                return;
                            } catch (resolverErr) {
                                console.error('[CustomerPortalLogin] MFA resolver error:', resolverErr);
                            }
                        }
                        const summary = formatPortalAuthError(error?.code, error?.message);
                        setAuthNotice(summary.userMessage);
                        toast.error(summary.userMessage);
                        console.error(error);
                    })
                    .finally(() => setLoading(false));
            }
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [navigate]);

    // Load organization branding via ?org=slug OR custom domain hostname
    useEffect(() => {
        const loadOrg = async () => {
            try {
                let effectiveSlug = orgSlug;
                let fallbackTenant: Awaited<ReturnType<typeof resolveCustomDomainTenant>> = null;

                if (!effectiveSlug && !isPlatformHost()) {
                    fallbackTenant = await resolveCustomDomainTenant(db);
                    effectiveSlug = fallbackTenant?.slug || null;
                }

                if (effectiveSlug) {
                    setResolvedSlug(effectiveSlug);
                }

                if (effectiveSlug) {
                    const { collection, query, where, getDocs } = await import('firebase/firestore');
                    const orgsRef = collection(db, 'organizations');
                    const q = query(orgsRef, where('slug', '==', effectiveSlug));
                    const snapshot = await getDocs(q);

                    if (!snapshot.empty) {
                        const orgDoc = snapshot.docs[0];
                        setOrganization({ id: orgDoc.id, ...orgDoc.data() } as Organization);
                        return;
                    }
                }

                if (fallbackTenant) {
                    setOrganization({
                        id: fallbackTenant.orgId,
                        name: fallbackTenant.name,
                        slug: fallbackTenant.slug,
                        branding: fallbackTenant.branding,
                    } as Organization);
                }
            } catch (error) {
                console.error('Error loading organization for portal login:', error);
            }
        };

        void loadOrg();
    }, [orgSlug]);

    const displayOrg = previewOverride || organization;

    // Dynamically inject the chosen Google Font
    useEffect(() => {
        const font = displayOrg?.branding?.fontFamily;
        if (font && font !== 'Inter') {
            const link = document.createElement('link');
            link.href = `https://fonts.googleapis.com/css2?family=${font.replace(' ', '+')}:wght@400;500;600;700&display=swap`;
            link.rel = 'stylesheet';
            document.head.appendChild(link);
            return () => { document.head.removeChild(link); };
        }
    }, [displayOrg?.branding?.fontFamily]);

    const handleSignInLinkRequest = async (e: React.FormEvent) => {
        e.preventDefault();
        setAuthNotice(null);

        if (!email) {
            toast.error('Please enter your email address');
            return;
        }

        setLoading(true);

        try {
            const targetSlug = resolvedSlug || orgSlug;
            const actionCodeSettings = {
                url: `${window.location.origin}/portal/login${targetSlug ? `?org=${targetSlug}` : ''}`,
                handleCodeInApp: true
            };

            await sendSignInLinkToEmail(auth, email, actionCodeSettings);
            window.localStorage.setItem('portalSignInEmail', email);
            setSignInLinkSent(true);
            toast.success('Check your email for your sign-in link!');
        } catch (error: any) {
            const summary = formatPortalAuthError(error?.code, error?.message);
            setAuthNotice(summary.userMessage);
            if (summary.shouldSwitchToPassword) {
                setShowPasswordField(true);
                setIsSignUpMode(true);
            }
            toast.error(summary.userMessage);
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordAuth = async (e: React.FormEvent) => {
        e.preventDefault();
        setAuthNotice(null);

        if (!email || !password) {
            toast.error('Please enter your email and password');
            return;
        }

        setLoading(true);

        try {
            if (isSignUpMode) {
                await createUserWithEmailAndPassword(auth, email, password);
                await ensurePortalSession(fullName.trim() || undefined);
                toast.success('Portal account created and signed in!');
            } else {
                await signInWithEmailAndPassword(auth, email, password);
                await ensurePortalSession();
                toast.success('Successfully signed in!');
            }
            navigate('/portal');
        } catch (error: any) {
            if (error?.code === 'auth/multi-factor-auth-required') {
                try {
                    setPendingEmailLinkFinish(false);
                    setMfaResolver(getMultiFactorResolver(auth, error));
                    return;
                } catch (resolverErr) {
                    console.error('[CustomerPortalLogin] Password MFA resolver error:', resolverErr);
                }
            }
            const summary = formatPortalAuthError(error?.code, error?.message);
            setAuthNotice(summary.userMessage);
            toast.error(summary.userMessage);
        } finally {
            setLoading(false);
        }
    };

    const handlePasswordReset = async () => {
        if (!email) {
            toast.error('Enter your email address first so we can send a password reset link');
            return;
        }
        setLoading(true);
        try {
            await sendPasswordResetEmail(auth, email);
            toast.success(`Password reset email sent to ${email}`);
        } catch (error: any) {
            const summary = formatPortalAuthError(error?.code, error?.message);
            toast.error(summary.userMessage);
        } finally {
            setLoading(false);
        }
    };

    const primaryColor = displayOrg?.branding?.primaryColor || '#3B82F6';
    const secondaryColor = displayOrg?.branding?.secondaryColor || '#ffffff';
    const heroImage = displayOrg?.branding?.heroImageUrl;
    const fontFamily = displayOrg?.branding?.fontFamily || 'Inter';
    const welcomeMessage = displayOrg?.branding?.welcomeMessage || 'Sign in to view your service history, invoices, and more.';
    const socialLinks = displayOrg?.branding?.socialLinks;
    const buttonStyle = displayOrg?.branding?.buttonStyle || 'rounded';
    const buttonText = resolvePortalLoginButtonText(displayOrg?.branding?.buttonText);
    const headerSubtitle = displayOrg?.branding?.headerSubtitle || 'Service History & Account';
    const tagline = displayOrg?.branding?.tagline || '';
    const buttonRadius = buttonStyle === 'pill' ? '999px' : buttonStyle === 'square' ? '0px' : '8px';
    const guestSlug = resolvedSlug || orgSlug || displayOrg?.slug || null;

    return (
        <div style={{ fontFamily }} className={`min-h-screen ${!heroImage ? 'bg-gradient-to-br from-blue-50 via-white to-blue-50' : 'bg-gray-900'} relative flex`}>
            {/* Split Screen Image Background */}
            {heroImage && (
                <div className="absolute inset-0 z-0">
                    <img src={heroImage} alt="Cover" className="w-full h-full object-cover opacity-60" />
                    <div className="absolute inset-0 bg-gradient-to-t from-gray-900 via-transparent to-transparent opacity-80" />
                </div>
            )}

            <div className={`flex-1 flex flex-col z-10 w-full relative ${heroImage ? 'lg:flex-row' : ''}`}>
                {/* Header (If side-by-side, it sits on top, otherwise integrated) */}
                <header className={`p-6 ${heroImage ? 'absolute top-0 left-0 w-full' : ''}`}>
                    <div className="max-w-md mx-auto lg:mx-12 flex items-center gap-3 bg-white/10 backdrop-blur-md p-3 rounded-2xl w-max">
                        {displayOrg?.branding?.logoUrl ? (
                            <img
                                src={displayOrg.branding.logoUrl}
                                alt={displayOrg.name}
                                className="h-10 w-auto bg-white rounded-lg p-1 shadow-sm"
                            />
                        ) : (
                            <div
                                className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-xl shadow-lg"
                                style={{ backgroundColor: primaryColor }}
                            >
                                {displayOrg?.name?.charAt(0) || 'P'}
                            </div>
                        )}
                        <div>
                            <h1 className={`text-xl font-bold ${heroImage ? 'text-white' : 'text-gray-900'}`}>
                                {displayOrg?.branding?.companyName || displayOrg?.name || 'Customer Portal'}
                            </h1>
                            <p className={`text-sm ${heroImage ? 'text-gray-200' : 'text-gray-500'}`}>{headerSubtitle}</p>
                        </div>
                    </div>
                </header>

            {/* Main Content */}
            <main className={`flex-1 flex items-center justify-center p-6 ${heroImage ? 'lg:justify-end lg:pr-24 lg:pt-24' : ''}`}>
                <div className="w-full max-w-md backdrop-blur-sm">
                    <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl overflow-hidden border border-white/20">
                        <div
                            className="h-3"
                            style={{ backgroundColor: primaryColor }}
                        />

                        <div className="p-8">
                            {signInLinkSent ? (
                                <div className="text-center">
                                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 19v-8.93a2 2 0 01.89-1.664l7-4.666a2 2 0 012.22 0l7 4.666A2 2 0 0121 10.07V19M3 19a2 2 0 002 2h14a2 2 0 002-2M3 19l6.75-4.5M21 19l-6.75-4.5M3 10l6.75 4.5M21 10l-6.75 4.5m0 0l-1.14.76a2 2 0 01-2.22 0l-1.14-.76" />
                                        </svg>
                                    </div>
                                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Check Your Email</h2>
                                    <p className="text-gray-600 mb-6">
                                        We sent a one-click sign-in link to <strong>{email}</strong>
                                    </p>
                                    <button
                                        onClick={() => setSignInLinkSent(false)}
                                        className="text-blue-600 hover:text-blue-800 font-medium"
                                        style={{ color: primaryColor }}
                                    >
                                        Use a different email
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <h2 className="text-2xl font-bold text-gray-900 mb-2">Welcome</h2>
                                    {tagline && (
                                        <p className="text-sm font-medium mb-2" style={{ color: primaryColor }}>{tagline}</p>
                                    )}
                                    <p className="text-gray-600 mb-6 leading-relaxed whitespace-pre-wrap">
                                        {welcomeMessage}
                                    </p>

                                    {authNotice && (
                                        <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                                            {authNotice}
                                        </div>
                                    )}

                                    <form onSubmit={showPasswordField ? handlePasswordAuth : handleSignInLinkRequest}>
                                        <div className="space-y-4">
                                            {showPasswordField && isSignUpMode && (
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        Full Name
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={fullName}
                                                        onChange={(e) => setFullName(e.target.value)}
                                                        placeholder="Jane Smith"
                                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                                                    />
                                                </div>
                                            )}

                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    Email Address
                                                </label>
                                                <input
                                                    type="email"
                                                    value={email}
                                                    onChange={(e) => setEmail(e.target.value)}
                                                    placeholder="you@example.com"
                                                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                                                    required
                                                />
                                            </div>

                                            {showPasswordField && (
                                                <div>
                                                    <div className="flex items-center justify-between mb-1">
                                                        <label className="block text-sm font-medium text-gray-700">
                                                            Password
                                                        </label>
                                                        {!isSignUpMode && (
                                                            <button
                                                                type="button"
                                                                onClick={handlePasswordReset}
                                                                className="text-xs font-medium text-blue-600 hover:underline"
                                                                style={{ color: primaryColor }}
                                                            >
                                                                Forgot password?
                                                            </button>
                                                        )}
                                                    </div>
                                                    <input
                                                        type="password"
                                                        value={password}
                                                        onChange={(e) => setPassword(e.target.value)}
                                                        placeholder="••••••••"
                                                        minLength={6}
                                                        className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition"
                                                        required
                                                    />
                                                </div>
                                            )}

                                            <button
                                                type="submit"
                                                disabled={loading}
                                                className="w-full py-3 px-4 text-white font-semibold transition disabled:opacity-50"
                                                style={{ backgroundColor: primaryColor, borderRadius: buttonRadius }}
                                            >
                                                {loading ? (
                                                    <span className="flex items-center justify-center gap-2">
                                                        <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                                        </svg>
                                                        {isSignUpMode && showPasswordField ? 'Creating account...' : 'Signing in...'}
                                                    </span>
                                                ) : showPasswordField ? (
                                                    isSignUpMode ? 'Create Account & Sign In' : 'Sign In'
                                                ) : (
                                                    buttonText
                                                )}
                                            </button>
                                        </div>
                                    </form>

                                    <div className="mt-5 flex flex-col items-center gap-2 text-center">
                                        {showPasswordField ? (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setAuthNotice(null);
                                                        setIsSignUpMode(!isSignUpMode);
                                                    }}
                                                    className="text-sm font-medium hover:underline"
                                                    style={{ color: primaryColor }}
                                                >
                                                    {isSignUpMode
                                                        ? 'Already have an account? Sign in'
                                                        : 'First time here? Create a portal account'}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setAuthNotice(null);
                                                        setShowPasswordField(false);
                                                        setIsSignUpMode(false);
                                                    }}
                                                    className="text-xs text-gray-500 hover:text-gray-700"
                                                >
                                                    ← Email me a sign-in link instead
                                                </button>
                                            </>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setAuthNotice(null);
                                                    setShowPasswordField(true);
                                                    setIsSignUpMode(false);
                                                }}
                                                className="text-sm text-gray-600 hover:text-gray-800 font-medium"
                                            >
                                                Sign in with password or create an account
                                            </button>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {/* Guest Request Option */}
                    {guestSlug && (
                        <div className={`mt-5 p-4 rounded-xl text-center ${heroImage ? 'bg-white/15 backdrop-blur-md border border-white/25' : 'bg-white/90 border border-gray-200 shadow-sm'}`}>
                            <p className={`text-sm font-semibold mb-1 ${heroImage ? 'text-white' : 'text-gray-800'}`}>
                                New customer or want to continue as a guest?
                            </p>
                            <p className={`text-xs mb-3 ${heroImage ? 'text-white/80' : 'text-gray-500'}`}>
                                No account required — submit a service request or request a quote right away.
                            </p>
                            <a
                                href={`/p/${guestSlug}`}
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-white font-semibold text-sm transition-all hover:shadow-lg hover:-translate-y-0.5"
                                style={{ backgroundColor: primaryColor }}
                            >
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                                Submit a Request Without Signing In
                            </a>
                        </div>
                    )}
                </div>
            </main>

            {/* Footer */}
            <footer className={`p-6 w-full ${heroImage ? 'absolute bottom-0 text-white drop-shadow-md' : 'text-gray-400 mt-auto'}`}>
                <div className="max-w-md mx-auto flex flex-col items-center justify-center gap-3">
                    {socialLinks && (socialLinks.facebook || socialLinks.instagram || socialLinks.website) && (
                        <div className="flex items-center gap-4 text-sm opacity-80 mt-2">
                            {socialLinks.website && (
                                <a href={socialLinks.website} target="_blank" rel="noopener noreferrer" className="hover:opacity-100 flex items-center gap-2 transition"><Globe className="w-4 h-4"/> Website</a>
                            )}
                            {socialLinks.facebook && (
                                <a href={socialLinks.facebook} target="_blank" rel="noopener noreferrer" className="hover:opacity-100 flex items-center gap-2 transition"><Facebook className="w-4 h-4"/> Facebook</a>
                            )}
                            {socialLinks.instagram && (
                                <a href={socialLinks.instagram} target="_blank" rel="noopener noreferrer" className="hover:opacity-100 flex items-center gap-2 transition"><Instagram className="w-4 h-4"/> Instagram</a>
                            )}
                        </div>
                    )}
            <p className="text-xs opacity-50 mt-2">Powered securely by DispatchBox</p>
                </div>
            </footer>
            </div>
            {mfaResolver && (
                <MfaChallengeModal
                    resolver={mfaResolver}
                    accentColor={primaryColor}
                    onSuccess={async () => {
                        if (pendingEmailLinkFinish) {
                            window.localStorage.removeItem('portalSignInEmail');
                        }
                        await ensurePortalSession();
                        setMfaResolver(null);
                        setPendingEmailLinkFinish(false);
                        toast.success('Successfully signed in!');
                        navigate('/portal');
                    }}
                    onCancel={() => {
                        setMfaResolver(null);
                        setPendingEmailLinkFinish(false);
                    }}
                />
            )}
        </div>
    );
};
