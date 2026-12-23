import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { doc, getDoc, updateDoc, serverTimestamp, addDoc, collection, onSnapshot } from 'firebase/firestore';
import { db, functions } from '../firebase';
import { httpsCallable } from 'firebase/functions';
import { Quote, QuotePresentationMode, QuoteMessageDetailMode } from '../types';
import { buildCustomerQuoteBreakdown, buildCustomerQuoteSubmissionEntries, formatCustomerLineItemDescription, formatCustomerScopeOfWork, generateQuoteTerms, getQuoteModificationSummary, getVisibleCustomerMessages, isInternalOnlyLineItem, isQuotePendingTechReview, isTermsAgreementRequired, OrgTermsConfig, resolveQuoteTerms } from '../lib/quoteTerms';
import { QuoteJobTimeline } from '../components/QuoteJobTimeline';
import { getCachedJurisdictionTerms, applyQuoteSpecificValues } from '../lib/quoteTermsCache';
import { InlineAIQuotePanel } from '../components/InlineAIQuotePanel';
import { ScopeReviewAccordion, ScopeVersionItem } from '../components/ScopeReviewAccordion';
import { ScopeReviewBanner } from '../components/ScopeReviewBanner';
import { approveQuote, declineQuote, getCustomerPortalBaseUrl, proposeQuoteChanges } from '../lib/quoteService';
import { formatSafeDateLabel } from '../lib/jobStage';
import { fetchPublicPortalOrg } from '../lib/publicPortalLookup';
import toast from 'react-hot-toast';
import {
    FileText,
    CheckCircle,
    XCircle,
    Clock,
    DollarSign,
    AlertTriangle,
    User,
    MapPin,
    Phone,
    Mail,
    Calendar,
    Percent,
    Info,
    Check,
    X,
    Loader2,
    Edit,
    Send,
    MessageSquare,
    PhoneCall,
    Eye,
    CreditCard,
    ChevronDown,
    ChevronUp,
    History,
    Pencil,
    Plus,
    Trash2,
    Bot,
    Shield,
    Sparkles,
    Copy,
    ExternalLink,
    Package,
    Truck
} from 'lucide-react';
import { SendQuoteDeliveryModal } from '../components/quotes/SendQuoteDeliveryModal';
import { QuoteDeliverySummaryBanner } from '../components/quotes/QuoteDeliverySummaryBanner';

interface SignaturePadProps {
    onSign: (dataUrl: string) => void;
    onClear: () => void;
}

const SignaturePad: React.FC<SignaturePadProps> = ({ onSign, onClear }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const isDrawingRef = useRef(false);
    const hasDrawnRef = useRef(false);
    const activePointerIdRef = useRef<number | null>(null);
    const [hasSignature, setHasSignature] = useState(false);

    const configureContext = useCallback((ctx: CanvasRenderingContext2D, dpr: number) => {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.strokeStyle = '#1e40af';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
    }, []);

    // Size/resize the backing bitmap whenever the canvas becomes visible (e.g., switching
    // to the mobile "Schedule & Sign" tab where it starts inside a `hidden` container) or resizes.
    const syncCanvasDimensions = useCallback((): boolean => {
        const canvas = canvasRef.current;
        if (!canvas) return false;

        const rect = canvas.getBoundingClientRect();
        const cssWidth = rect.width || canvas.offsetWidth;
        const cssHeight = rect.height || canvas.offsetHeight;
        if (cssWidth <= 0 || cssHeight <= 0) return false;

        const dpr = Math.max(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
        const targetWidth = Math.round(cssWidth * dpr);
        const targetHeight = Math.round(cssHeight * dpr);

        const ctx = canvas.getContext('2d');
        if (!ctx) return false;

        if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
            let snapshot: HTMLCanvasElement | null = null;
            if (hasDrawnRef.current && canvas.width > 0 && canvas.height > 0) {
                snapshot = document.createElement('canvas');
                snapshot.width = canvas.width;
                snapshot.height = canvas.height;
                snapshot.getContext('2d')?.drawImage(canvas, 0, 0);
            }

            canvas.width = targetWidth;
            canvas.height = targetHeight;
            configureContext(ctx, dpr);

            if (snapshot) {
                ctx.save();
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.drawImage(snapshot, 0, 0, targetWidth, targetHeight);
                ctx.restore();
            }
        } else {
            configureContext(ctx, dpr);
        }

        return true;
    }, [configureContext]);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        syncCanvasDimensions();

        // Prevent iOS Safari / Android Chrome from panning/scrolling while dragging a finger
        // (keep `touchstart` uncancelled so pointerdown and keyboard blur behave natively).
        const blockTouchScroll = (ev: TouchEvent) => {
            if (ev.cancelable) ev.preventDefault();
        };
        canvas.addEventListener('touchmove', blockTouchScroll, { passive: false });

        let observer: ResizeObserver | null = null;
        if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(() => {
                syncCanvasDimensions();
            });
            observer.observe(canvas);
        } else if (typeof window !== 'undefined') {
            window.addEventListener('resize', syncCanvasDimensions);
        }

        return () => {
            canvas.removeEventListener('touchmove', blockTouchScroll);
            if (observer) {
                observer.disconnect();
            } else if (typeof window !== 'undefined') {
                window.removeEventListener('resize', syncCanvasDimensions);
            }
        };
    }, [syncCanvasDimensions]);

    const getCoords = (clientX: number, clientY: number) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        return {
            x: clientX - rect.left,
            y: clientY - rect.top,
        };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (!syncCanvasDimensions()) return;

        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        try {
            canvas.setPointerCapture(e.pointerId);
            activePointerIdRef.current = e.pointerId;
        } catch {
            activePointerIdRef.current = null;
        }

        const { x, y } = getCoords(e.clientX, e.clientY);
        ctx.beginPath();
        ctx.moveTo(x, y);
        // Draw a minimal stroke immediately so quick taps/short marks still register visibly.
        ctx.lineTo(x + 0.01, y + 0.01);
        ctx.stroke();

        isDrawingRef.current = true;
        hasDrawnRef.current = true;
        setHasSignature(true);
        if (canvas.width > 0 && canvas.height > 0) {
            onSign(canvas.toDataURL('image/png'));
        }
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (!isDrawingRef.current) return;
        if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;
        e.preventDefault();

        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!ctx) return;

        const { x, y } = getCoords(e.clientX, e.clientY);
        ctx.lineTo(x, y);
        ctx.stroke();
        hasDrawnRef.current = true;
        if (!hasSignature) setHasSignature(true);
    };

    const finishStroke = (e?: React.PointerEvent<HTMLCanvasElement>) => {
        if (!isDrawingRef.current) return;
        if (e && activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;

        const canvas = canvasRef.current;
        if (canvas && activePointerIdRef.current !== null) {
            try {
                if (canvas.hasPointerCapture(activePointerIdRef.current)) {
                    canvas.releasePointerCapture(activePointerIdRef.current);
                }
            } catch {
                // Ignore if pointer capture was already released by the browser
            }
        }

        isDrawingRef.current = false;
        activePointerIdRef.current = null;

        if (hasDrawnRef.current && canvas && canvas.width > 0 && canvas.height > 0) {
            onSign(canvas.toDataURL('image/png'));
        }
    };

    const clear = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!ctx || !canvas) return;

        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();

        isDrawingRef.current = false;
        activePointerIdRef.current = null;
        hasDrawnRef.current = false;
        setHasSignature(false);
        onClear();
    };

    return (
        <div className="space-y-2">
            <div className="relative border-2 border-dashed border-gray-300 rounded-lg bg-white select-none">
                <canvas
                    ref={canvasRef}
                    style={{ touchAction: 'none' }}
                    className="block w-full h-32 cursor-crosshair touch-none select-none"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishStroke}
                    onPointerCancel={finishStroke}
                    onLostPointerCapture={finishStroke}
                />
                {!hasSignature && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <p className="text-gray-400">Sign here</p>
                    </div>
                )}
            </div>
            <button
                type="button"
                onClick={clear}
                className="text-sm text-gray-500 hover:text-gray-700"
            >
                Clear signature
            </button>
        </div>
    );
};

// ═══════════════════════════════════════════════════════════════════════════
//  QUOTE TIMELINE — Color-coded, expandable communications history
// ═══════════════════════════════════════════════════════════════════════════
// ── Imported Timeline components from QuoteJobTimeline ──

export const QuoteView: React.FC = () => {
    const { token: routeToken, quoteId, id, orgSlug: routeOrgSlug } = useParams<{ token?: string; quoteId?: string; id?: string; orgSlug?: string }>();
    const token = routeToken || quoteId || id;
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const isCustomerMode = searchParams.get('mode') === 'customer' || searchParams.get('view') === 'customer';
    const { user } = useAuth(); // If accessed by internal user
    const [quote, setQuote] = useState<Quote | null>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [converting, setConverting] = useState(false);
    const [orgSlug, setOrgSlug] = useState<string | null>(null);

    // Out-of-scope requests must be reviewed by a dispatcher before the quote goes out
    const needsScopeReview = quote?.scopeReview?.status === 'needs_review';
    const openSendModalGuarded = () => {
        if (needsScopeReview) {
            toast.error('This request was flagged as outside your services. Review it before sending.');
            document.getElementById('scope-review-banner')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        setIsSendModalOpen(true);
    };

    // New Note State
    const [noteInput, setNoteInput] = useState('');
    const [submittingNote, setSubmittingNote] = useState(false);

    const isInternal = !isCustomerMode && !!user && (
        user.role === 'technician' ||
        user.role === 'dispatcher' ||
        user.role === 'owner' ||
        user.site_admin === true ||
        user.email?.toLowerCase() === 'rich@richheaton.com'
    );

    // If an authenticated staff member navigates to the public /quote/:token URL,
    // redirect them to the internal /quotes/:quoteId URL so it loads inside ProtectedRoute Layout
    useEffect(() => {
        if (isInternal && routeToken && !quoteId) {
            const effectiveOrgSlug = routeOrgSlug || orgSlug;
            navigate(effectiveOrgSlug ? `/${effectiveOrgSlug}/quotes/${routeToken}` : `/quotes/${routeToken}`, { replace: true });
        }
    }, [isInternal, routeToken, quoteId, routeOrgSlug, orgSlug, navigate]);

    const cleanDescription = (desc: string): string => {
        if (!desc) return '';
        return desc
            .replace(/^\[Portal Quote Request\]\s*/i, '')
            .replace(/^\[Public Portal Request\]\s*/i, '')
            .replace(/^urgency:\s*[a-z0-9_-]+\s*/i, '')
            .trim();
    };


    const handleAddNote = async () => {
        if (!noteInput.trim() || !token || !quote) return;

        setSubmittingNote(true);
        try {
            const newNote = {
                text: noteInput.trim(),
                createdAt: new Date().toISOString(),
                author: isInternal ? 'tech' as const : 'customer' as const,
                type: 'message' as const
            };

            const updatedNotes = [...(quote.customerNotes || []), newNote];
            await updateDoc(doc(db, 'quotes', token), {
                customerNotes: updatedNotes,
                updatedAt: serverTimestamp()
            });

            setQuote({
                ...quote,
                customerNotes: updatedNotes
            });
            setNoteInput('');
            toast.success(isInternal ? 'Note added to quote.' : 'Note sent to your technician!');
        } catch (err) {
            console.error('Error adding note:', err);
            toast.error('Failed to add note. Please try again.');
        } finally {
            setSubmittingNote(false);
        }
    };

    // Tech reply state
    const [techReply, setTechReply] = useState('');
    const [sendingReply, setSendingReply] = useState(false);
    const [triggeringCallback, setTriggeringCallback] = useState(false);
    const [orgTermsConfig, setOrgTermsConfig] = useState<OrgTermsConfig | undefined>(undefined);
    const [cachedTerms, setCachedTerms] = useState<import('../lib/quoteTerms').TermItem[] | null>(null);

    const [showInlineEditor, setShowInlineEditor] = useState(false);

    const [isSendModalOpen, setIsSendModalOpen] = useState(false);
    const [internalViewTab, setInternalViewTab] = useState<'quote' | 'ai'>('quote');

    // Approval form state & layout navigation
    const [activeTab, setActiveTab] = useState<'details' | 'approve'>('details');
    const [showTermsExpanded, setShowTermsExpanded] = useState(false);
    const [signerName, setSignerName] = useState('');
    const [signatureDataUrl, setSignatureDataUrl] = useState('');
    const [agreedToOverrun, setAgreedToOverrun] = useState(false);
    const [agreedToTerms, setAgreedToTerms] = useState(false);
    const [datesError, setDatesError] = useState(false);
    const [declineReason, setDeclineReason] = useState('');
    const [showDeclineForm, setShowDeclineForm] = useState(false);
    const [showProposeForm, setShowProposeForm] = useState(false);
    const [proposeMessage, setProposeMessage] = useState('');

    const [linkedJob, setLinkedJob] = useState<any>(null);
    const [schedulingPref, setSchedulingPref] = useState<'email' | 'phone' | 'text'>('email');
    const verifiedCheckoutSessionsRef = useRef<Set<string>>(new Set());

    // Customer scheduling slots state
    const [slots, setSlots] = useState<{ date: string; timeWindow: 'morning' | 'afternoon' | 'evening' }[]>([
        { date: '', timeWindow: 'morning' },
        { date: '', timeWindow: 'morning' }
    ]);
    const [submittingSlots, setSubmittingSlots] = useState(false);
    const [checkingAvailability, setCheckingAvailability] = useState<Record<number, boolean>>({});
    const [availabilityStatus, setAvailabilityStatus] = useState<Record<number, { available: boolean; message: string; availableWindows?: string[] }>>({});

    useEffect(() => {
        if (!token) {
            setError('Invalid quote link');
            setLoading(false);
            return;
        }

        const unsubscribe = onSnapshot(doc(db, 'quotes', token), async (quoteDoc) => {
            if (!quoteDoc.exists()) {
                setError('Quote not found');
                setLoading(false);
                return;
            }

            const quoteData = { id: quoteDoc.id, ...quoteDoc.data() } as Quote;

            // Check if expired
            if (quoteData.validUntil) {
                const validUntil = quoteData.validUntil.toDate ? quoteData.validUntil.toDate() : new Date(quoteData.validUntil);
                if (new Date() > validUntil) {
                    setError('This quote has expired');
                    setLoading(false);
                    return;
                }
            }

            // Mark as viewed if not already - ONLY for external customers, NOT internal staff
            if (!isInternal && !quoteData.viewedAt && quoteData.status === 'sent') {
                try {
                    await updateDoc(doc(db, 'quotes', token), {
                        viewedAt: serverTimestamp(),
                        status: 'viewed'
                    });
                } catch (viewErr) {
                    console.warn('Failed to mark quote as viewed:', viewErr);
                }
            }

            // Set quote data and stop loading IMMEDIATELY so the UI renders
            // without waiting for auth-protected reads below.
            setQuote(quoteData);
            if (quoteData.agreement?.schedulingPreference) {
                setSchedulingPref(quoteData.agreement.schedulingPreference);
            }
            setLoading(false);

            // Reconcile pending Stripe Checkout deposit session in background if webhook was missed
            const pendingCheckoutSessionId = (quoteData.agreement as any)?.depositCheckoutSessionId;
            if (
                quoteData.agreement?.requiresDeposit &&
                !quoteData.agreement?.depositPaid &&
                pendingCheckoutSessionId &&
                !verifiedCheckoutSessionsRef.current.has(pendingCheckoutSessionId)
            ) {
                verifiedCheckoutSessionsRef.current.add(pendingCheckoutSessionId);
                httpsCallable(functions, 'verifyDepositCheckout')({
                    quoteId: quoteData.id,
                    sessionId: pendingCheckoutSessionId,
                }).catch((verifyErr) => {
                    console.warn('Background deposit checkout verification skipped/failed:', verifyErr);
                });
            }

            // Best-effort enrichment: load linked job and org details.
            // These reads hit auth-protected collections (jobs, organizations)
            // and can hang indefinitely for unauthenticated or cross-org users
            // because the Firestore SDK may not resolve the promise on
            // PERMISSION_DENIED in all browser configurations. We use a 5-second
            // timeout to prevent the callback from blocking forever.
            const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T | null> =>
                Promise.race([
                    promise,
                    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))
                ]);

            if (quoteData.job_id) {
                try {
                    const jobSnap = await withTimeout(getDoc(doc(db, 'jobs', quoteData.job_id)), 5000);
                    if (jobSnap && jobSnap.exists()) {
                        const jobData = { id: jobSnap.id, ...(jobSnap.data() as any) };
                        setLinkedJob(jobData);
                        if (jobData.schedulingPreference) {
                            setSchedulingPref(jobData.schedulingPreference);
                        }
                    }
                } catch (jobErr) {
                    console.warn('Failed to load linked job details:', jobErr);
                }
            }

            if (quoteData.org_id) {
                try {
                    const orgRes = await withTimeout(fetchPublicPortalOrg({ orgId: quoteData.org_id }), 5000);
                    const orgData = orgRes?.found ? orgRes.organization : null;
                    if (orgData) {
                        if (orgData?.slug) {
                            setOrgSlug(orgData.slug);
                        } else if (orgData?.portalConfig?.slug) {
                            setOrgSlug(orgData.portalConfig.slug);
                        }
                        if (orgData?.settings?.termsConfig) {
                            setOrgTermsConfig(orgData.settings.termsConfig as OrgTermsConfig);
                        }
                    }
                } catch (e) {
                    console.warn('Could not load org terms config:', e);
                }
            }
        }, (err) => {
            console.error('Error loading quote snapshot:', err);
            setError('Failed to load quote');
            setLoading(false);
        });

        return () => unsubscribe();
    }, [token]);

    // Load cached jurisdiction terms (shared across all orgs — avoids recomputation)
    useEffect(() => {
        if (!quote) return;
        const jurisdiction = quote.agreement?.jurisdictionState || 'HI';
        getCachedJurisdictionTerms(jurisdiction)
            .then(terms => setCachedTerms(terms))
            .catch(err => {
                console.warn('[QuoteView] Failed to load cached terms, falling back:', err);
                // cachedTerms stays null — fallback to generateQuoteTerms() in render
            });
    }, [quote?.agreement?.jurisdictionState]);

    // Customer's preferred dates → availability windows. Required at approval:
    // the office confirms one of these (or proposes another) and sends the actual date.
    const buildAvailabilityWindows = () => {
        const filled = slots.filter(s => s.date && s.timeWindow);
        const uniqueDays = new Set(filled.map(s => `${s.date}|${s.timeWindow}`));
        if (uniqueDays.size < 2) return null;
        return filled.map(s => ({
            day: s.date,
            startTime: s.timeWindow === 'morning' ? '08:00' : s.timeWindow === 'afternoon' ? '12:00' : '17:00',
            endTime: s.timeWindow === 'morning' ? '12:00' : s.timeWindow === 'afternoon' ? '17:00' : '20:00',
            preferredTime: s.timeWindow,
            submittedAt: new Date().toISOString()
        }));
    };

    const handleApprove = async () => {
        if (!quote || !token) return;

        if (!signerName.trim()) {
            alert('Please enter your name');
            return;
        }

        if (quote.agreement?.signatureRequired !== false && !signatureDataUrl) {
            alert('Please sign the quote');
            return;
        }

        const availabilityWindows = buildAvailabilityWindows();
        if (!availabilityWindows) {
            setDatesError(true);
            const elem = document.getElementById('preferred-dates');
            if (elem) elem.scrollIntoView({ behavior: 'smooth', block: 'center' });
            alert('Please pick at least 2 different dates/times that work for you. We will confirm the exact appointment with you.');
            return;
        }
        setDatesError(false);

        const termsCheckboxRequired = isTermsAgreementRequired(quote.agreement, orgTermsConfig);
        if (termsCheckboxRequired && !agreedToTerms) {
            alert('Please agree to the terms and conditions');
            return;
        }

        if (quote.overrunProtection?.enabled && !agreedToOverrun) {
            alert('Please agree to the overrun protection terms');
            return;
        }

        setSubmitting(true);
        try {
            await approveQuote({
                quoteId: token,
                signatureDataUrl,
                signerName,
                agreedToOverrun,
                ...(termsCheckboxRequired ? { agreedToTerms } : {}),
                ipAddress: '',
                schedulingPreference: schedulingPref,
                availabilityWindows,
                quoteData: quote
            });

            setQuote({
                ...quote,
                status: 'approved',
                agreement: {
                    ...quote.agreement,
                    schedulingPreference: schedulingPref
                }
            });
        } catch (err) {
            console.error('Error approving quote:', err);
            alert('Failed to approve quote. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleApproveAndPay = async () => {
        if (!quote || !token) return;

        if (!signerName.trim()) {
            alert('Please enter your name');
            return;
        }

        if (quote.agreement?.signatureRequired !== false && !signatureDataUrl) {
            alert('Please sign the quote');
            return;
        }

        const availabilityWindows = buildAvailabilityWindows();
        if (!availabilityWindows) {
            setDatesError(true);
            const elem = document.getElementById('preferred-dates');
            if (elem) elem.scrollIntoView({ behavior: 'smooth', block: 'center' });
            alert('Please pick at least 2 different dates/times that work for you. We will confirm the exact appointment with you.');
            return;
        }
        setDatesError(false);

        const termsCheckboxRequired = isTermsAgreementRequired(quote.agreement, orgTermsConfig);
        if (termsCheckboxRequired && !agreedToTerms) {
            alert('Please agree to the terms and conditions');
            return;
        }

        if (quote.overrunProtection?.enabled && !agreedToOverrun) {
            alert('Please agree to the overrun protection terms');
            return;
        }

        setSubmitting(true);
        try {
            // 1. Run approval (~150ms write)
            const approvePromise = approveQuote({
                quoteId: token,
                signatureDataUrl,
                signerName,
                agreedToOverrun,
                ...(termsCheckboxRequired ? { agreedToTerms } : {}),
                ipAddress: '',
                schedulingPreference: schedulingPref,
                availabilityWindows,
                quoteData: quote
            });

            // 2. Start Cloud Function checkout creation in parallel
            const createDepositCheckout = httpsCallable(functions, 'createDepositCheckout');
            const checkoutPromise = createDepositCheckout({ quoteId: token });

            // Run approval and checkout creation concurrently
            const [, checkoutResult] = await Promise.all([
                approvePromise,
                checkoutPromise.catch(err => {
                    console.error('Checkout creation failed in parallel:', err);
                    return null;
                })
            ]);

            const stripeUrl = (checkoutResult?.data as any)?.url;
            if (stripeUrl) {
                window.location.href = stripeUrl;
            } else {
                // Fallback to internal deposit payment page if direct Stripe URL couldn't be obtained
                navigate(`/pay/${token}?autoPay=true`);
            }
        } catch (err) {
            console.error('Error approving and paying:', err);
            try {
                const quoteSnap = await getDoc(doc(db, 'quotes', token));
                if (quoteSnap.exists() && quoteSnap.data()?.status === 'approved') {
                    navigate(`/pay/${token}?autoPay=true`);
                    return;
                }
            } catch (e) {
                // ignore
            }
            alert('Failed to approve quote. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDecline = async () => {
        if (!quote || !token) return;

        setSubmitting(true);
        try {
            await declineQuote({
                quoteId: token,
                reason: declineReason.trim() || 'No reason provided'
            });

            setQuote({
                ...quote,
                status: 'declined'
            });

        } catch (err) {
            console.error('Error declining quote:', err);
            alert('Failed to decline quote. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleRecordInternalApproval = async () => {
        if (!quote || !token) return;
        const confirmed = window.confirm(
            `Record phone / verbal customer approval for Quote #${quote.quoteNumber || token.slice(0, 6)} ($${quote.total.toFixed(2)})?`
        );
        if (!confirmed) return;

        setSubmitting(true);
        try {
            const customerName = quote.customer?.name || 'Customer';
            const staffName = (user as any)?.name || user?.displayName || user?.email || 'Dispatcher';
            const verbalSig = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="220" height="40"><text y="26" font-size="13" font-family="sans-serif" font-weight="bold" fill="%2316a34a">✓ Verbal Customer Approval</text></svg>';

            await approveQuote({
                quoteId: token,
                signatureDataUrl: verbalSig,
                signerName: `${customerName} (Phone/Verbal recorded by ${staffName})`,
                agreedToOverrun: true,
                schedulingPreference: 'phone',
                quoteData: quote
            });

            setQuote({
                ...quote,
                status: 'approved',
                agreement: {
                    ...quote.agreement,
                    schedulingPreference: 'phone',
                    customerSignature: {
                        dataUrl: verbalSig,
                        signedAt: new Date().toISOString(),
                        signerName: `${customerName} (Phone/Verbal recorded by ${staffName})`,
                        ipAddress: 'Internal Staff Entry'
                    }
                }
            });
            toast.success(`Quote #${quote.quoteNumber || token.slice(0, 6)} approved by customer!`);
        } catch (err: any) {
            console.error('Error approving quote internally:', err);
            toast.error(err.message || 'Failed to approve quote.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleApproveCustomerScope = async (
        _versionId: string,
        approvalData: {
            approvedBy: string;
            approvedVia: 'on_glass' | 'phone_verbal' | 'sms_approved' | 'email';
            signatureDataUrl?: string;
            notes?: string;
            agreedToTerms: boolean;
        }
    ) => {
        if (!token) return;
        setSubmitting(true);
        try {
            const updatePayload: any = {
                status: 'approved',
                approvedAt: new Date().toISOString(),
                'agreement.customerSignature': {
                    signerName: approvalData.approvedBy,
                    signedAt: new Date().toISOString(),
                    dataUrl: approvalData.signatureDataUrl || undefined,
                    channel: approvalData.approvedVia
                },
                'customerApproval.status': 'approved',
                'customerApproval.approvedBy': approvalData.approvedBy,
                'customerApproval.approvedAt': new Date().toISOString(),
                'customerApproval.approvedVia': approvalData.approvedVia,
                'customerApproval.signatureDataUrl': approvalData.signatureDataUrl,
                'customerApproval.notes': approvalData.notes,
                updatedAt: new Date().toISOString()
            };

            await updateDoc(doc(db, 'quotes', token), updatePayload);
            toast.success('Scope modification approved by customer!');
            setQuote(prev => prev ? ({
                ...prev,
                ...updatePayload,
                status: 'approved'
            }) : null);
        } catch (err) {
            console.error('Failed to approve scope modification:', err);
            toast.error('Failed to approve scope modification.');
        } finally {
            setSubmitting(false);
        }
    };

    const { originalScopeItem, modifiedScopeItems } = useMemo(() => {
        if (!quote) return { originalScopeItem: null, modifiedScopeItems: [] };
        const prevVersions: any[] = quote.previousVersions || [];

        const calcVersionTotals = (items: any[], subtotal?: number, taxAmount?: number, total?: number) => {
            const laborTotal = (items || []).filter((i: any) => i.type === 'labor').reduce((sum: number, i: any) => sum + (Number(i.total) || (Number(i.quantity) * Number(i.unitPrice)) || 0), 0);
            const materialTotal = (items || []).filter((i: any) => i.type === 'material').reduce((sum: number, i: any) => sum + (Number(i.total) || (Number(i.quantity) * Number(i.unitPrice)) || 0), 0);
            const equipmentTotal = (items || []).filter((i: any) => i.type === 'equipment').reduce((sum: number, i: any) => sum + (Number(i.total) || (Number(i.quantity) * Number(i.unitPrice)) || 0), 0);
            const travelTotal = (items || []).filter((i: any) => i.type === 'travel').reduce((sum: number, i: any) => sum + (Number(i.total) || (Number(i.quantity) * Number(i.unitPrice)) || 0), 0);
            const sub = typeof subtotal === 'number' ? subtotal : (laborTotal + materialTotal + equipmentTotal + travelTotal);
            const tot = typeof total === 'number' ? total : (sub + (taxAmount || 0));
            return {
                subtotal: sub,
                laborTotal,
                materialTotal,
                equipmentTotal,
                travelTotal,
                taxAmount: taxAmount || 0,
                total: tot
            };
        };

        const renderScopeText = (quoteLike: any, fallbackText: string): string => (
            isInternal
                ? (cleanDescription(quoteLike?.scopeOfWork || '') || fallbackText)
                : formatCustomerScopeOfWork(quoteLike, fallbackText)
        );

        if (prevVersions.length === 0) {
            const orig: ScopeVersionItem = {
                id: 'orig-quote',
                versionNumber: 1,
                label: 'Original Scope of Work',
                isOriginal: true,
                scopeDescription: renderScopeText(quote, 'Service and repair as requested.'),
                timestamp: quote.createdAt,
                status: quote.status,
                approval: {
                    approvedBy: quote.agreement?.customerSignature?.signerName || (quote.status === 'approved' ? (quote.customer?.name || 'Customer') : undefined),
                    approvedAt: quote.approvedAt,
                    approvedVia: quote.sentVia || 'email',
                    signatureDataUrl: quote.agreement?.customerSignature?.dataUrl,
                    techName: quote.createdBy
                },
                totals: calcVersionTotals(quote.lineItems, quote.subtotal, quote.taxAmount, quote.total),
                lineItems: quote.lineItems || [],
                isCurrentActive: true
            };
            return { originalScopeItem: orig, modifiedScopeItems: [] };
        }

        // prevVersions[0] is the Original Scope!
        const v0 = prevVersions[0];
        const orig: ScopeVersionItem = {
            id: 'v0-original',
            versionNumber: 1,
            label: 'Original Scope of Work',
            isOriginal: true,
            scopeDescription: renderScopeText(v0, 'Initial scope of work.'),
            timestamp: v0.createdAt || quote.createdAt,
            status: v0.status || 'approved',
            approval: {
                approvedBy: v0.agreement?.customerSignature?.signerName || v0.customer?.name || (v0.status === 'approved' ? (quote.customer?.name || 'Customer') : undefined),
                approvedAt: v0.approvedAt || v0.updatedAt,
                approvedVia: v0.sentVia || 'email',
                signatureDataUrl: v0.agreement?.customerSignature?.dataUrl,
                techName: v0.createdBy
            },
            totals: calcVersionTotals(v0.lineItems, v0.subtotal, v0.taxAmount, v0.total),
            lineItems: v0.lineItems || [],
            isCurrentActive: false
        };

        const modItems: ScopeVersionItem[] = [];
        for (let i = 1; i < prevVersions.length; i++) {
            const vi = prevVersions[i];
            modItems.push({
                id: `prev-ver-${i}`,
                versionNumber: i + 1,
                label: `Modified Scope ${modItems.length + 1}`,
                isOriginal: false,
                scopeDescription: renderScopeText(vi, 'Revised scope of work.'),
                changeReason: vi.changeReason || (vi.customerNotes?.find((n: any) => n.author === 'customer')?.text) || `Revision v${i + 1}`,
                timestamp: vi.updatedAt || vi.sentAt,
                status: vi.status || 'sent',
                approval: {
                    approvedBy: vi.agreement?.customerSignature?.signerName || vi.customer?.name,
                    approvedAt: vi.approvedAt,
                    approvedVia: vi.sentVia || 'email',
                    signatureDataUrl: vi.agreement?.customerSignature?.dataUrl,
                    techName: vi.createdBy
                },
                totals: calcVersionTotals(vi.lineItems, vi.subtotal, vi.taxAmount, vi.total),
                lineItems: vi.lineItems || [],
                isCurrentActive: false
            });
        }

        // Current active quote is latest modified scope
        modItems.push({
            id: 'current-active-scope',
            versionNumber: prevVersions.length + 1,
            label: `Modified Scope ${modItems.length + 1}`,
            isOriginal: false,
            scopeDescription: renderScopeText(quote, 'Current revised scope of work.'),
            changeReason: quote.customerNotes?.find((n: any) => n.author === 'customer')?.text || 'Active quote revision',
            timestamp: quote.updatedAt || quote.sentAt || new Date(),
            status: quote.status,
            approval: {
                approvedBy: quote.agreement?.customerSignature?.signerName || (quote.status === 'approved' ? (quote.customer?.name || 'Customer') : undefined),
                approvedAt: quote.approvedAt,
                approvedVia: quote.sentVia || 'email',
                signatureDataUrl: quote.agreement?.customerSignature?.dataUrl,
                techName: quote.createdBy
            },
            totals: calcVersionTotals(quote.lineItems, quote.subtotal, quote.taxAmount, quote.total),
            lineItems: quote.lineItems || [],
            isCurrentActive: true
        });

        return { originalScopeItem: orig, modifiedScopeItems: modItems };
    }, [quote]);

    const modificationSummary = useMemo(() => getQuoteModificationSummary(quote), [quote]);
    const quoteBreakdown = useMemo(() => buildCustomerQuoteBreakdown(quote, { isInternal }), [quote, isInternal]);

    const isUrgent = linkedJob?.priority === 'critical' || linkedJob?.priority === 'high' || quote?.priority === 'critical' || quote?.priority === 'high';

    const getMinDate = () => {
        const offset = isUrgent ? 1 : 3;
        const d = new Date();
        d.setDate(d.getDate() + offset);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const addSlot = () => {
        if (slots.length < 3) {
            setSlots([...slots, { date: '', timeWindow: 'morning' }]);
        }
    };

    const removeSlot = (index: number) => {
        setSlots(slots.filter((_, i) => i !== index));
    };

    const checkSlotAvailability = async (index: number, dateVal: string) => {
        if (!dateVal || !orgSlug) return;

        setCheckingAvailability(prev => ({ ...prev, [index]: true }));
        try {
            const checkPortalAvailabilityFn = httpsCallable(functions, 'checkPortalAvailability');
            const result = await checkPortalAvailabilityFn({ slug: orgSlug, date: dateVal });
            const data = result.data as any;

            const isAvailable = !data.dayOff && data.slots.some((s: any) => s.available);
            const availableWindows = data.slots.filter((s: any) => s.available).map((s: any) => s.id);

            setAvailabilityStatus(prev => ({
                ...prev,
                [index]: {
                    available: isAvailable,
                    message: data.message,
                    availableWindows
                }
            }));

            if (isAvailable) {
                const currentWindow = slots[index].timeWindow;
                if (!availableWindows.includes(currentWindow)) {
                    const copy = [...slots];
                    copy[index].timeWindow = availableWindows[0] || 'morning';
                    setSlots(copy);
                }
            } else {
                alert(`Selected date ${dateVal} is not available: ${data.message}`);
                const copy = [...slots];
                copy[index].date = '';
                setSlots(copy);
            }
        } catch (err) {
            console.error('Failed to check availability:', err);
        } finally {
            setCheckingAvailability(prev => ({ ...prev, [index]: false }));
        }
    };

    const updateSlotDate = (index: number, val: string) => {
        const copy = [...slots];
        copy[index].date = val;
        setSlots(copy);
        if (datesError) setDatesError(false);
        if (val) {
            checkSlotAvailability(index, val);
        }
    };

    const updateSlotWindow = (index: number, val: 'morning' | 'afternoon' | 'evening') => {
        const copy = [...slots];
        copy[index].timeWindow = val;
        setSlots(copy);
        if (datesError) setDatesError(false);
    };

    const handleSubmitSlots = async () => {
        if (slots.length < 2) {
            alert('Please choose at least 2 preferred dates and times.');
            return;
        }
        if (slots.some(s => !s.date)) {
            alert('Please select dates for all your preferred slots.');
            return;
        }
        if (slots.some((s, idx) => availabilityStatus[idx] && !availabilityStatus[idx].available)) {
            alert('One or more of your selected dates are not available. Please choose available dates.');
            return;
        }

        setSubmittingSlots(true);
        try {
            const windows = slots.map(s => ({
                day: s.date,
                startTime: s.timeWindow === 'morning' ? '08:00' : s.timeWindow === 'afternoon' ? '12:00' : '16:00',
                endTime: s.timeWindow === 'morning' ? '12:00' : s.timeWindow === 'afternoon' ? '16:00' : '20:00',
                preferredTime: s.timeWindow
            }));

            // Update quote
            await updateDoc(doc(db, 'quotes', token!), {
                'agreement.availabilityWindows': windows,
                updatedAt: serverTimestamp()
            });

            // Update linked job
            if (quote?.job_id) {
                await updateDoc(doc(db, 'jobs', quote.job_id), {
                    'request.availabilityWindows': windows,
                    updatedAt: serverTimestamp()
                });
            }

            // Refresh local quote state
            setQuote(prev => prev ? {
                ...prev,
                agreement: {
                    ...prev.agreement,
                    availabilityWindows: windows
                }
            } : null);

            alert('Scheduling preferences saved successfully!');
        } catch (err) {
            console.error('Error saving scheduling slots:', err);
            alert('Failed to save preferences. Please try again.');
        } finally {
            setSubmittingSlots(false);
        }
    };

    const handleProposeChanges = async () => {
        if (!quote || !token) return;
        const proposedText = proposeMessage.trim();
        const extraNoteText = noteInput.trim();
        if (!proposedText) {
            toast.error('Please enter your proposed changes');
            return;
        }

        setSubmitting(true);
        try {
            const { proposeQuoteChanges } = await import('../lib/quoteService');
            await proposeQuoteChanges({
                quoteId: token,
                customerNotes: proposedText,
                ...(extraNoteText ? { technicianNote: extraNoteText } : {}),
            });

            const submission = buildCustomerQuoteSubmissionEntries({
                existingNotes: quote.customerNotes,
                technicianNote: extraNoteText,
                proposedChange: proposedText,
            });

            setQuote({
                ...quote,
                status: 'tech_review',
                customerNotes: submission.nextNotes,
            });
            setShowProposeForm(false);
            setProposeMessage('');
            if (extraNoteText) {
                setNoteInput('');
                toast.success('Proposed changes and technician note sent! We will update your quote shortly.');
            } else {
                toast.success('Proposed changes sent! Our technician will review and send an updated quote.');
            }
        } catch (err) {
            console.error('Error proposing changes:', err);
            toast.error('Failed to submit proposed changes. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleConvertToInvoice = async () => {
        if (!quote || !user?.org_id) return;
        if (!window.confirm('Create a new Draft Invoice from this Quote?')) return;

        setConverting(true);
        try {
            const invoiceData = {
                org_id: user.org_id,
                customer_id: '',
                customer: quote.customer,
                items: quote.lineItems.map(item => ({
                    description: item.description,
                    quantity: item.quantity,
                    unit_price: item.unitPrice,
                    amount: item.total,
                    total: item.total
                })),
                subtotal: quote.subtotal,
                tax_amount: quote.taxAmount,
                total: quote.total,
                balance_due: quote.total,
                status: 'draft',
                createdAt: serverTimestamp(),
                payments_applied: 0,
                source_quote_id: quote.id,
                deposit_deducted: false,
                deposit_amount: 0,
                deposit_payment_id: ''
            };

            // Auto-deduct deposit if it was paid
            if (quote.agreement?.requiresDeposit && quote.agreement?.depositPaid && quote.agreement?.depositAmount) {
                const depositAmt = quote.agreement.depositAmount;
                invoiceData.balance_due = Math.max(0, quote.total - depositAmt);
                invoiceData.payments_applied = depositAmt;
                invoiceData.deposit_deducted = true;
                invoiceData.deposit_amount = depositAmt;
                invoiceData.deposit_payment_id = (quote.agreement as any)?.depositPaymentIntentId || '';
            }

            // If quote has customerId, use it
            if ((quote as any).customerId) {
                (invoiceData as any).customer_id = (quote as any).customerId;
            }

            const docRef = await addDoc(collection(db, 'invoices'), invoiceData);
            navigate(`/invoices/${docRef.id}`);

        } catch (err) {
            console.error('Error converting quote:', err);
            alert('Failed to create invoice');
        } finally {
            setConverting(false);
        }
    };

    if (loading) {
        const loadingContent = (
            <div className="min-h-screen bg-gray-100 flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="w-8 h-8 text-blue-600 animate-spin mx-auto" />
                    <p className="mt-2 text-gray-600">Loading quote...</p>
                </div>
            </div>
        );
        return loadingContent;
    }

    if (error) {
        const errorContent = (
            <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
                <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
                    <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                    <h1 className="text-xl font-semibold text-gray-900 mb-2">Quote Unavailable</h1>
                    <p className="text-gray-600">{error}</p>
                </div>
            </div>
        );
        return errorContent;
    }

    if (!quote) return null;

    const isPendingTechReview = isQuotePendingTechReview(quote, isInternal);

    const isApproved = quote.status === 'approved';
    const isDeclined = quote.status === 'declined';
    const isInTechReview = quote.status === 'tech_review';
    const canRespond = !isApproved && !isDeclined && !isInTechReview;

    const validUntilDate = quote.validUntil?.toDate ? quote.validUntil.toDate() : new Date(quote.validUntil);

    if (isPendingTechReview) {
        return (
            <div className="min-h-screen bg-gradient-to-b from-blue-50 to-gray-100 py-8 px-4">
                <div className="max-w-2xl mx-auto">
                    {/* Status Banner */}
                    <div className="mb-6 bg-blue-50 border border-blue-200 rounded-xl p-6 text-center shadow-sm">
                        <Clock className="w-12 h-12 text-blue-600 mx-auto mb-3 animate-pulse" />
                        <h2 className="font-semibold text-blue-900 text-lg">Under Technician Review</h2>
                        <p className="text-sm text-blue-700 mt-2 max-w-md mx-auto">
                            We have received your service request. Our technical team is preparing your official estimate and will notify you as soon as it is ready for your review.
                        </p>
                    </div>

                    {/* Quote Card */}
                    <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
                        {/* Header */}
                        <div className="bg-gradient-to-r from-blue-600 to-blue-600 p-6 text-white">
                            <div className="flex justify-between items-start">
                                <div>
                                    <div className="flex items-center gap-3 mb-2">
                                        <FileText className="w-6 h-6" />
                                        <span className="text-blue-100">Service Request</span>
                                    </div>
                                    <h1 className="text-2xl font-bold">{quote.quoteNumber}</h1>
                                    <div className="flex items-center gap-2 mt-2 text-blue-100">
                                        <Calendar className="w-4 h-4" />
                                        <span className="text-sm">
                                            {(() => {
                                                const submittedDate = formatSafeDateLabel(quote.createdAt || quote.updatedAt, '');
                                                return submittedDate ? `Submitted ${submittedDate}` : 'Submitted recently';
                                            })()}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Quote Activity Timeline */}
                        <div className="p-5 border-b">
                            <h2 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
                                <History className="w-4 h-4 text-gray-400" />
                                Activity History
                            </h2>
                            <QuoteJobTimeline quoteId={quote.id} isInternal={isInternal} initialQuote={quote} />
                        </div>

                        {/* Scope of Work */}
                        <div className="p-6 border-b">
                            <h2 className="font-semibold text-gray-900 mb-2">Scope of Request</h2>
                            <p className="text-gray-700 whitespace-pre-wrap">
                                {isInternal
                                    ? (cleanDescription(quote.scopeOfWork || '') || 'Service and repair as requested.')
                                    : formatCustomerScopeOfWork(quote, 'Service and repair as requested.')}
                            </p>
                        </div>


                        {/* Propose Changes Form */}
                        <div className="p-6 bg-slate-50/50">
                            <h3 className="font-semibold text-gray-900 flex items-center gap-2 mb-2">
                                <Edit className="w-4 h-4 text-blue-600" />
                                Need to request changes?
                            </h3>
                            <p className="text-xs text-gray-500 mb-4">
                                If you need to add details, upload photos, or adjust your service request before we finalize the estimate, write them below.
                            </p>
                            <textarea
                                value={proposeMessage}
                                onChange={(e) => setProposeMessage(e.target.value)}
                                rows={4}
                                className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white resize-none shadow-sm"
                                placeholder="E.g., Actually, I'd like to change the faucet to a brushed nickel finish instead..."
                            />
                            <button
                                onClick={handleProposeChanges}
                                disabled={submitting || !proposeMessage.trim()}
                                className="mt-3 w-full inline-flex items-center justify-center px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold disabled:opacity-50 transition-colors shadow-sm"
                            >
                                {submitting ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : (
                                    "Submit Request Update"
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="text-center mt-6 text-sm text-gray-500">
                        <p>Powered by DispatchBox</p>
                    </div>
                </div>
            </div>
        );
    }

    const rawDepositAmount = quote?.agreement?.depositAmount || 0;
    const effectiveDepositAmount = quote?.depositCondition === 'paid_estimate'
        ? rawDepositAmount
        : Math.min(rawDepositAmount, quote?.total || 0);
    const termsCheckboxRequired = isTermsAgreementRequired(quote?.agreement, orgTermsConfig);

    const quoteContent = (
        <div className={isInternal ? "py-4" : "min-h-screen bg-slate-50 py-8 px-4 sm:px-6"}>
            <div className="max-w-5xl mx-auto">
                {/* Staff Customer Preview Mode Notice */}
                {user && isCustomerMode && (
                    <div className="mb-4 bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 text-white p-3 px-4 rounded-2xl flex items-center justify-between shadow-sm">
                        <div className="flex items-center gap-2">
                            <span className="text-sm">👁️</span>
                            <div>
                                <span className="text-xs font-bold block sm:inline">Customer Preview Mode</span>
                                <span className="text-[11px] text-blue-200 ml-0 sm:ml-2">You are testing this quote as the customer.</span>
                            </div>
                        </div>
                        <button
                            onClick={() => {
                                const effectiveOrgSlug = routeOrgSlug || orgSlug;
                                navigate(effectiveOrgSlug ? `/${effectiveOrgSlug}/quotes/${token}` : `/quotes/${token}`);
                            }}
                            className="bg-white/20 hover:bg-white/30 text-white px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 shrink-0"
                        >
                            Switch to Staff View &rarr;
                        </button>
                    </div>
                )}

                {/* Header Summary Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <FileText className="w-5 h-5 text-blue-600" />
                                <span className="text-xs font-semibold uppercase tracking-wider text-blue-600">Service Quote</span>
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${isApproved ? 'bg-green-100 text-green-800' :
                                    isDeclined ? 'bg-red-100 text-red-800' :
                                        isInTechReview ? 'bg-amber-100 text-amber-800' :
                                            'bg-blue-100 text-blue-800'
                                    }`}>
                                    {quote.status.toUpperCase().replace('_', ' ')}
                                </span>
                            </div>
                            <h1 className="text-2xl font-bold text-slate-900">{quote.quoteNumber}</h1>
                            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                                <Calendar className="w-3.5 h-3.5" />
                                Valid until {validUntilDate.toLocaleDateString()}
                            </p>
                        </div>
                        <div className="text-left sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 flex justify-between sm:block">
                            <div>
                                <p className="text-xs text-slate-500 font-medium">{quote.billingType === 'time_and_materials' ? 'Estimated Total (Time & Materials)' : 'Total Amount'}</p>
                                <p className="text-3xl font-extrabold text-blue-600">${quote.total.toFixed(2)}</p>
                            </div>
                            {quote.agreement?.requiresDeposit && !quote.agreement?.depositPaid && (
                                <p className="text-xs font-semibold text-amber-600 mt-1">
                                    ${effectiveDepositAmount.toFixed(2)} Deposit Required
                                </p>
                            )}
                            {quote.agreement?.requiresDeposit && quote.agreement?.depositPaid && (
                                <p className="text-xs font-semibold text-emerald-600 mt-1">
                                    ✓ ${(quote.agreement.depositAmount ?? effectiveDepositAmount).toFixed(2)} Deposit Paid
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Step Tabs for Customer Mobile / Compact Navigation */}
                    {!isInternal && canRespond && (
                        <div className="mt-6 pt-4 border-t border-slate-100 flex gap-2">
                            <button
                                onClick={() => setActiveTab('details')}
                                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${activeTab === 'details'
                                    ? 'bg-blue-600 text-white shadow-sm'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                <FileText className="w-4 h-4" /> 1. Review Quote &amp; Details
                            </button>
                            <button
                                onClick={() => setActiveTab('approve')}
                                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2 ${activeTab === 'approve'
                                    ? 'bg-green-600 text-white shadow-sm'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                <CheckCircle className="w-4 h-4" /> 2. Schedule &amp; Sign
                            </button>
                        </div>
                    )}
                </div>

                {/* Status Banners */}
                {isApproved && (
                    <div className="mb-6 bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
                        <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
                        <div className="flex-1">
                            <p className="font-semibold text-green-900">Quote Approved</p>
                            <p className="text-sm text-green-700">Thank you! Your technician has been notified and will confirm your schedule shortly.</p>
                        </div>
                    </div>
                )}

                {!isInternal && isInTechReview && (
                    <div className="mb-6 bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3">
                        <Clock className="w-6 h-6 text-amber-600 flex-shrink-0" />
                        <div className="flex-1">
                            <p className="font-semibold text-amber-900">Change Request Submitted — Under Technician Review</p>
                            <p className="text-sm text-amber-800">We received your requested changes and will send back an updated quote shortly. You can still leave another note or question for the technician below.</p>
                        </div>
                    </div>
                )}

                {!isInternal && isDeclined && (
                    <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-center gap-3">
                        <XCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
                        <div className="flex-1">
                            <p className="font-semibold text-red-900">Quote Declined</p>
                            <p className="text-sm text-red-700">
                                {quote.declineReason ? `Reason: "${quote.declineReason}"` : 'You have declined this quote.'}
                            </p>
                        </div>
                    </div>
                )}

                {/* Deposit Payment Banner (When approved but deposit not paid) */}
                {isApproved && quote.agreement?.requiresDeposit && !quote.agreement?.depositPaid && (
                    <div className="mb-6 bg-amber-50 border-2 border-amber-300 rounded-2xl p-6 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-start gap-3">
                                <DollarSign className="w-7 h-7 text-amber-600 mt-0.5 flex-shrink-0" />
                                <div>
                                    <p className="font-bold text-amber-900 text-lg">
                                        {quote.depositCondition === 'paid_estimate' ? 'Paid Estimate Fee Required' : 'Deposit Payment Required'}
                                    </p>
                                    <p className="text-sm text-amber-800 mt-1 max-w-xl">
                                        {quote.depositCondition === 'paid_estimate'
                                            ? `A fee of $${effectiveDepositAmount.toFixed(2)} is required before we schedule your evaluation.`
                                            : `A deposit of $${effectiveDepositAmount.toFixed(2)} is required to start work.`
                                        }
                                    </p>
                                </div>
                            </div>
                            <a
                                href={`/pay/${quote.id}?autoPay=true`}
                                className="px-6 py-3 bg-amber-600 text-white rounded-xl font-bold hover:bg-amber-700 transition shadow flex items-center justify-center gap-2 whitespace-nowrap"
                            >
                                <CreditCard className="w-5 h-5" />
                                Pay ${effectiveDepositAmount.toFixed(2)} Now
                            </a>
                        </div>
                    </div>
                )}

                {/* Deposit Paid Banner */}
                {isApproved && quote.agreement?.requiresDeposit && quote.agreement?.depositPaid && (
                    <div className="mb-6 bg-green-50 border border-green-200 rounded-xl p-4 flex items-center gap-3">
                        <Check className="w-6 h-6 text-green-600 flex-shrink-0" />
                        <div>
                            <p className="font-semibold text-green-900">
                                {quote.depositCondition === 'paid_estimate' ? 'Paid Estimate Fee Received' : 'Deposit Paid'}
                            </p>
                            <p className="text-sm text-green-700">
                                ${(quote.agreement.depositAmount || 0).toFixed(2)} received — deducted from final invoice.
                            </p>
                        </div>
                    </div>
                )}

                {/* Internal User Scheduling Widget */}
                {isInternal && isApproved && (!quote.agreement?.requiresDeposit || quote.agreement?.depositPaid) && (
                    <div className="mb-6 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-5 text-white">
                            <div className="flex items-center gap-2">
                                <Calendar className="w-5 h-5" />
                                <h2 className="font-semibold text-lg">Select Preferred Schedule</h2>
                            </div>
                        </div>
                        <div className="p-6 space-y-4">
                            {quote.agreement?.availabilityWindows && quote.agreement.availabilityWindows.length > 0 ? (
                                <div className="space-y-3">
                                    <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-2">
                                        <Check className="w-4 h-4 text-green-600" />
                                        <span className="text-sm font-medium text-green-800">Preferred Times Submitted</span>
                                    </div>
                                    <div className="border rounded-xl divide-y text-sm">
                                        {quote.agreement.availabilityWindows.map((w: any, i: number) => (
                                            <div key={i} className="p-3 flex justify-between items-center bg-slate-50">
                                                <span>Option {i + 1}: {w.day}</span>
                                                <span className="capitalize px-2.5 py-1 bg-blue-50 text-blue-700 font-semibold rounded-full text-xs">
                                                    {w.preferredTime}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-slate-500">No availability windows submitted yet.</p>
                            )}
                        </div>
                    </div>
                )}

                {/* Short 1-2 line summary on top for modified quotes (customer view) */}
                {!isInternal && modificationSummary.isModified && (
                    <div className="mb-4 bg-blue-50/90 border border-blue-200 rounded-xl px-4 py-2.5 text-xs text-blue-900">
                        <span className="font-bold">Updated Quote:</span>{' '}
                        Original quote #{modificationSummary.originalQuoteNumber} (${modificationSummary.originalTotal.toFixed(2)}) updated to{' '}
                        <strong className="font-bold">${quote.total.toFixed(2)}</strong>.
                    </div>
                )}

                {/* Main Content Layout: Responsive 2 Columns */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left Column: Quote Details & Scope */}
                    <div className={`lg:col-span-7 space-y-6 ${activeTab === 'details' || !canRespond ? 'block' : 'hidden lg:block'}`}>
                        {/* Scope of Work (Internal staff see full version history accordion; customers see clean updated quote only) */}
                        {isInternal && originalScopeItem && modifiedScopeItems.length > 0 ? (
                            <ScopeReviewAccordion
                                originalScope={originalScopeItem}
                                modifiedScopes={modifiedScopeItems}
                                canEditCurrent={false}
                                customerName={quote.customer?.name}
                                customerPhone={quote.customer?.phone}
                                customerEmail={quote.customer?.email}
                                isInternal={isInternal}
                                onApproveCustomerScope={handleApproveCustomerScope}
                            />
                        ) : (
                            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                                <h2 className="text-lg font-bold text-slate-900 mb-3 flex items-center gap-2">
                                    <Info className="w-5 h-5 text-blue-600" />
                                    Scope of Work
                                </h2>
                                <p className="text-slate-700 text-sm leading-relaxed whitespace-pre-wrap">
                                    {isInternal
                                        ? (cleanDescription(quote.scopeOfWork) || 'Service and repair as requested.')
                                        : formatCustomerScopeOfWork(quote, 'Service and repair as requested.')}
                                </p>
                            </div>
                        )}

                        {/* Equipment & Material Fulfillment Schedule Banner for Customer */}
                        {(linkedJob?.expectedPartsArrivalDate || linkedJob?.parts_procurement_status === 'ordered') && (
                            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-5 mb-6 shadow-xs">
                                <div className="flex items-start gap-3">
                                    <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-xs shrink-0 mt-0.5">
                                        <Package className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="text-sm font-bold text-slate-900">
                                                Equipment & Materials Sourcing Update
                                            </h3>
                                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-300">
                                                {linkedJob.parts_procurement_status === 'ready' ? 'Ready for Job' : 'Order Placed & Scheduled'}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-700 mt-1">
                                            Specialized parts and equipment for this project have been ordered.
                                            {linkedJob.expectedPartsArrivalDate && (
                                                <span className="ml-1 font-semibold text-slate-900">
                                                    Estimated arrival: {new Date(linkedJob.expectedPartsArrivalDate?.toDate ? linkedJob.expectedPartsArrivalDate.toDate() : linkedJob.expectedPartsArrivalDate).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}.
                                                </span>
                                            )}
                                        </p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            Service will commence as soon as components arrive and quality inspection is completed.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Quote Details & Line Items */}
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                            <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                                <DollarSign className="w-5 h-5 text-blue-600" />
                                Quote Details
                            </h2>

                            {quote.presentationMode === 'single_price' ? (
                                <div className="py-3 border-b border-slate-100 mb-4">
                                    <div className="flex justify-between items-center">
                                        <p className="text-slate-800 font-semibold">Complete Service</p>
                                        <p className="font-bold text-slate-900">${quote.subtotal.toFixed(2)}</p>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">Includes all parts and labor as described in scope of work.</p>
                                </div>
                            ) : quote.presentationMode === 'labor_itemized_parts_total' ? (
                                <div className="space-y-4 mb-4">
                                    {quoteBreakdown.laborItems.length > 0 && (
                                        <div>
                                            <p className="text-xs font-bold uppercase tracking-wider text-blue-700 mb-2">
                                                Labor (Hours &amp; Cost)
                                            </p>
                                            <div className="space-y-2">
                                                {quoteBreakdown.laborItems.map(item => (
                                                    <div key={item.id} className="flex justify-between py-2 border-b border-slate-100 last:border-0 text-sm">
                                                        <div>
                                                            <p className="text-slate-800 font-medium">{item.description}</p>
                                                            <p className="text-xs text-slate-500">
                                                                {item.qtyUnitLabel} × ${item.unitPrice.toFixed(2)}
                                                            </p>
                                                        </div>
                                                        <p className="font-semibold text-slate-900">${item.total.toFixed(2)}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {quoteBreakdown.partItems.length > 0 && (
                                        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
                                            <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-200">
                                                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                                                    <Package className="w-3.5 h-3.5 text-emerald-600" />
                                                    Parts &amp; Materials Needed ({quoteBreakdown.partItems.length})
                                                </span>
                                                <span className="text-sm font-bold text-slate-900">
                                                    Parts Total: ${quoteBreakdown.partsTotal.toFixed(2)}
                                                </span>
                                            </div>
                                            <ul className="space-y-1.5 text-sm text-slate-700">
                                                {quoteBreakdown.partItems.map(part => (
                                                    <li key={part.id} className="flex items-center justify-between gap-2">
                                                        <span className="font-medium text-slate-800">{part.description}</span>
                                                        <span className="text-xs text-slate-500 shrink-0">{part.qtyUnitLabel}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {quoteBreakdown.otherItems.length > 0 && (
                                        <div className="space-y-2">
                                            {quoteBreakdown.otherItems.map(item => (
                                                <div key={item.id} className="flex justify-between py-2 border-b border-slate-100 last:border-0 text-sm">
                                                    <div>
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <p className="text-slate-800 font-medium">{item.description}</p>
                                                            {item.isCompanyFunded && (
                                                                <span className="text-[10px] font-bold px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded-full">
                                                                    Complimentary Equipment
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-slate-500">
                                                            {item.isCompanyFunded ? `${item.qtyUnitLabel} • Provided by contractor ($0.00)` : `${item.qtyUnitLabel} × $${item.unitPrice.toFixed(2)}`}
                                                        </p>
                                                    </div>
                                                    <p className={`font-semibold ${item.isCompanyFunded ? 'text-purple-700 font-bold' : 'text-slate-900'}`}>
                                                        {item.isCompanyFunded ? 'Included' : `$${Math.abs(item.total).toFixed(2)}`}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ) : quote.presentationMode === 'category_rollup' ? (
                                <div className="space-y-3 mb-4">
                                    {Object.entries(
                                        quote.lineItems
                                            .filter(i => i.type !== 'discount' && (isInternal || !isInternalOnlyLineItem(i)))
                                            .reduce((acc, item) => {
                                                const label = item.type.charAt(0).toUpperCase() + item.type.slice(1);
                                                acc[label] = (acc[label] || 0) + item.total;
                                                return acc;
                                            }, {} as Record<string, number>)
                                    ).map(([label, total]) => (
                                        <div key={label} className="flex justify-between py-2 border-b border-slate-100 text-sm">
                                            <span className="text-slate-700 font-medium">{label} Subtotal</span>
                                            <span className="font-semibold text-slate-900">${total.toFixed(2)}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="space-y-3 mb-4">
                                    {quote.lineItems
                                        .filter(item => isInternal || !isInternalOnlyLineItem(item))
                                        .map(item => {
                                        const isCompanyFunded = item.type === 'equipment' && (item.equipmentBillingType === 'company_expense' || item.unitPrice === 0);
                                        const displayDesc = isInternal ? item.description : formatCustomerLineItemDescription(item.description);
                                        return (
                                            <div key={item.id} className="flex justify-between py-2 border-b border-slate-100 last:border-0 text-sm">
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <p className="text-slate-800 font-medium">{displayDesc}</p>
                                                        {isCompanyFunded && (
                                                            <span className="text-[10px] font-bold px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded-full">
                                                                Complimentary Equipment
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-slate-500">
                                                        {isCompanyFunded ? `${item.quantity} ${item.unit} • Provided by contractor ($0.00)` : `${item.quantity} ${item.unit} × $${item.unitPrice.toFixed(2)}`}
                                                    </p>
                                                </div>
                                                <p className={`font-semibold ${item.type === 'discount' ? 'text-green-600' : isCompanyFunded ? 'text-purple-700 font-bold' : 'text-slate-900'}`}>
                                                    {isCompanyFunded ? 'Included' : `${item.type === 'discount' ? '-' : ''}$${Math.abs(item.total).toFixed(2)}`}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Totals */}
                            <div className="pt-4 border-t border-slate-200 space-y-2">
                                {quote.presentationMode !== 'single_price' && (
                                    <div className="flex justify-between text-sm text-slate-600">
                                        <span>Subtotal</span>
                                        <span className="font-medium">${quote.subtotal.toFixed(2)}</span>
                                    </div>
                                )}
                                {quote.displayTax !== false && quote.taxAmount > 0 && (
                                    <div className="flex justify-between text-sm text-slate-600">
                                        <span>Tax ({quote.taxRate}%)</span>
                                        <span className="font-medium">${quote.taxAmount.toFixed(2)}</span>
                                    </div>
                                )}
                                {quote.discount > 0 && (
                                    <div className="flex justify-between text-sm text-green-600 font-medium">
                                        <span>Discount {quote.discountReason ? `(${quote.discountReason})` : ''}</span>
                                        <span>-${quote.discount.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between text-xl font-bold pt-3 border-t border-slate-200 text-slate-900">
                                    <span>{quote.billingType === 'time_and_materials' ? 'Estimated Total' : 'Total'}</span>
                                    <span className="text-blue-600">${quote.total.toFixed(2)}</span>
                                </div>
                                {quote.billingType === 'time_and_materials' && quote.tmTerms && (
                                    <div id="tm-terms-customer" className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-slate-700 space-y-1">
                                        <p className="font-semibold text-slate-900">This job is billed by time &amp; materials</p>
                                        <p>Labor: <strong>${Number(quote.tmTerms.laborRate || 0).toFixed(2)}/hour</strong> for time on site</p>
                                        <p>Materials: <strong>Billed based on actual materials used</strong></p>
                                        {Number(quote.tmTerms.tripFee) > 0 && <p>Trip / service call fee: <strong>${Number(quote.tmTerms.tripFee).toFixed(2)}</strong></p>}
                                        {(Number(quote.tmTerms.estimateLow) > 0 || Number(quote.tmTerms.estimateHigh) > 0) && (
                                            <p>Expected range: <strong>${Number(quote.tmTerms.estimateLow || 0).toFixed(0)} – ${Number(quote.tmTerms.estimateHigh || quote.total).toFixed(0)}</strong></p>
                                        )}
                                        {Number(quote.tmTerms.notToExceed) > 0 && (
                                            <p>We will not go over <strong>${Number(quote.tmTerms.notToExceed).toFixed(2)}</strong> without your OK.</p>
                                        )}
                                        <p className="text-xs text-slate-500">Your final invoice is based on actual time and materials used.</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Short 1-2 line change request note below the updated quote (customer view) */}
                        {!isInternal && modificationSummary.isModified && modificationSummary.requestedChange && (
                            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-700">
                                <span className="font-bold text-slate-900">Requested change</span>
                                {modificationSummary.requestedChange.requestedAtLabel
                                    ? ` (${modificationSummary.requestedChange.requestedAtLabel})`
                                    : ''}
                                : &ldquo;{modificationSummary.requestedChange.text}&rdquo;
                            </div>
                        )}

                        {/* Collapsible Terms & Conditions Accordion */}
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                            <button
                                type="button"
                                onClick={() => setShowTermsExpanded(!showTermsExpanded)}
                                className="w-full p-5 text-left flex items-center justify-between bg-slate-50 hover:bg-slate-100 transition-colors"
                            >
                                <div className="flex items-center gap-2">
                                    <Shield className="w-5 h-5 text-slate-500" />
                                    <span className="font-bold text-slate-800 text-sm">Terms & Conditions</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs bg-slate-200 text-slate-700 px-2.5 py-1 rounded-full font-semibold">
                                        {showTermsExpanded ? 'Hide' : 'View Terms'}
                                    </span>
                                    {showTermsExpanded ? <ChevronUp className="w-5 h-5 text-slate-500" /> : <ChevronDown className="w-5 h-5 text-slate-500" />}
                                </div>
                            </button>

                            {showTermsExpanded && (
                                <div className="p-5 text-xs text-slate-600 space-y-3 max-h-96 overflow-y-auto border-t border-slate-200 bg-white">
                                    {(() => {
                                        let terms;
                                        if (cachedTerms && !orgTermsConfig) {
                                            terms = applyQuoteSpecificValues(cachedTerms, {
                                                requiresDeposit: quote.agreement?.requiresDeposit || false,
                                                depositAmount: quote.agreement?.depositAmount,
                                                total: quote.total,
                                                validDays: Math.max(1, Math.ceil((validUntilDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))),
                                                companyName: undefined,
                                            });
                                        } else {
                                            terms = generateQuoteTerms({
                                                jurisdictionState: quote.agreement?.jurisdictionState || 'HI',
                                                requiresDeposit: quote.agreement?.requiresDeposit || false,
                                                depositAmount: quote.agreement?.depositAmount,
                                                total: quote.total,
                                                validDays: Math.max(1, Math.ceil((validUntilDate.getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))),
                                                companyName: undefined,
                                                orgTermsConfig: orgTermsConfig
                                            });
                                        }
                                        const categories = [
                                            { key: 'payment', label: 'Payment' },
                                            { key: 'scope', label: 'Scope of Work' },
                                            { key: 'warranty', label: 'Warranty' },
                                            { key: 'liability', label: 'Liability & Indemnification' },
                                            { key: 'general', label: 'General Provisions' },
                                            { key: 'jurisdiction', label: 'Jurisdiction Notices' },
                                        ];
                                        let idx = 0;
                                        return categories.map(cat => {
                                            const items = terms.filter(t => t.category === cat.key);
                                            if (items.length === 0) return null;
                                            return (
                                                <div key={cat.key} className="mb-3">
                                                    <p className="font-semibold text-slate-800 uppercase tracking-wide text-[11px] mb-1">{cat.label}</p>
                                                    {items.map(item => {
                                                        idx++;
                                                        return (
                                                            <p key={item.id} className="leading-relaxed mb-1">
                                                                {idx}. {item.text}
                                                            </p>
                                                        );
                                                    })}
                                                </div>
                                            );
                                        });
                                    })()}
                                </div>
                            )}
                        </div>

                        {/* Customer Messages, Technician Notes & Quote Change Requests (Step 1) */}
                        {isInternal ? (
                            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
                                    <MessageSquare className="w-4 h-4 text-blue-600" />
                                    Add Message or Note for Technician
                                </h3>
                                <div className="flex gap-2">
                                    <textarea
                                        value={noteInput}
                                        onChange={(e) => setNoteInput(e.target.value)}
                                        placeholder="Add an internal or customer-visible quote note..."
                                        className="flex-1 border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 bg-slate-50 resize-none"
                                        rows={2}
                                    />
                                    <button
                                        onClick={handleAddNote}
                                        disabled={submittingNote || !noteInput.trim()}
                                        className="px-4 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-1 transition"
                                    >
                                        {submittingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                        <MessageSquare className="w-4 h-4 text-blue-600" />
                                        Notes &amp; Quote Adjustments
                                    </h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Send a message or question for your technician, request changes to this quote, or do both.
                                    </p>
                                </div>

                                {/* Recent customer/tech messages thread */}
                                {(() => {
                                    const visibleMsgs = getVisibleCustomerMessages(quote.customerNotes);
                                    if (visibleMsgs.length === 0) return null;
                                    return (
                                        <div className="space-y-2 bg-slate-50 border border-slate-200/80 rounded-xl p-3 max-h-48 overflow-y-auto">
                                            {visibleMsgs.map((msg, i) => (
                                                <div key={`${msg.createdAt}-${i}`} className="text-xs">
                                                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                                                        <span className={`font-bold ${msg.author === 'customer' ? 'text-blue-700' : 'text-emerald-700'}`}>
                                                            {msg.author === 'customer' ? 'You' : 'Technician'}
                                                        </span>
                                                        <span>{formatSafeDateLabel(msg.createdAt, '')}</span>
                                                    </div>
                                                    <p className="text-slate-700 mt-0.5 whitespace-pre-wrap">{msg.text}</p>
                                                </div>
                                            ))}
                                        </div>
                                    );
                                })()}

                                {/* Independent Note / Message for Technician */}
                                <div className="space-y-2">
                                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                                        Message or Note for Technician
                                    </label>
                                    <textarea
                                        value={noteInput}
                                        onChange={(e) => setNoteInput(e.target.value)}
                                        placeholder="Leave gate/access instructions, ask a question, or send a note to the technician..."
                                        className="w-full border border-slate-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 bg-slate-50 resize-none"
                                        rows={2}
                                    />
                                    <div className="flex justify-end">
                                        <button
                                            type="button"
                                            onClick={handleAddNote}
                                            disabled={submittingNote || !noteInput.trim()}
                                            className="px-4 py-2 bg-blue-600 text-white rounded-xl font-semibold text-xs hover:bg-blue-700 disabled:opacity-50 inline-flex items-center gap-1.5 transition shadow-xs"
                                        >
                                            {submittingNote ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                                            Send Note / Message
                                        </button>
                                    </div>
                                </div>

                                {/* Propose Changes & Decline moved to Step 1 (before Schedule & Sign) */}
                                {canRespond && (
                                    <div className="pt-4 border-t border-slate-200 space-y-3">
                                        {!showProposeForm && !showDeclineForm && (
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                <div className="text-xs text-slate-600">
                                                    <span className="font-semibold text-slate-800">Want adjustments before approving?</span>{' '}
                                                    Request scope or pricing changes without moving to signing.
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setShowDeclineForm(false);
                                                            setShowProposeForm(true);
                                                        }}
                                                        className="py-2 px-3.5 border border-blue-200 bg-blue-50/70 text-blue-700 rounded-xl text-xs font-bold hover:bg-blue-100 transition inline-flex items-center gap-1.5"
                                                    >
                                                        <Edit className="w-3.5 h-3.5" />
                                                        Propose Changes
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setShowProposeForm(false);
                                                            setShowDeclineForm(true);
                                                        }}
                                                        className="py-2 px-3 border border-red-200 text-red-600 rounded-xl text-xs font-semibold hover:bg-red-50 transition"
                                                    >
                                                        Decline
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {showProposeForm && (
                                            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-3">
                                                <div>
                                                    <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                                                        <Edit className="w-4 h-4 text-amber-600" />
                                                        Propose Changes to Quote
                                                    </h4>
                                                    <p className="text-xs text-slate-600 mt-0.5">
                                                        Describe what you would like adjusted (scope, materials, pricing, or timing). Submitting sends this back to your technician for an updated quote.
                                                    </p>
                                                </div>
                                                <textarea
                                                    value={proposeMessage}
                                                    onChange={(e) => setProposeMessage(e.target.value)}
                                                    rows={3}
                                                    className="w-full border border-amber-300 rounded-xl p-3 text-sm bg-white focus:ring-2 focus:ring-amber-500"
                                                    placeholder="e.g., Can we add another outlet, remove an item, or adjust the work described?"
                                                />
                                                {noteInput.trim().length > 0 && (
                                                    <p className="text-[11px] text-amber-800 font-medium">
                                                        Your note for the technician above will also be sent along with this request.
                                                    </p>
                                                )}
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowProposeForm(false)}
                                                        className="px-4 py-2 border border-slate-300 bg-white rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                                    >
                                                        Cancel
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleProposeChanges}
                                                        disabled={submitting || !proposeMessage.trim()}
                                                        className="flex-1 py-2 px-4 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                                                    >
                                                        {submitting ? (
                                                            <>
                                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                Submitting...
                                                            </>
                                                        ) : noteInput.trim().length > 0 ? (
                                                            'Submit Proposed Changes & Note'
                                                        ) : (
                                                            'Submit Proposed Changes'
                                                        )}
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        {showDeclineForm && (
                                            <div className="bg-red-50/70 border border-red-200 rounded-xl p-4 space-y-3">
                                                <div>
                                                    <h4 className="font-bold text-slate-900 text-sm">Decline Quote</h4>
                                                    <p className="text-xs text-slate-600 mt-0.5">Please provide a reason for declining (optional):</p>
                                                </div>
                                                <textarea
                                                    value={declineReason}
                                                    onChange={(e) => setDeclineReason(e.target.value)}
                                                    rows={3}
                                                    className="w-full border border-red-200 rounded-xl p-3 text-sm bg-white focus:ring-2 focus:ring-red-400"
                                                    placeholder="Reason for declining..."
                                                />
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowDeclineForm(false)}
                                                        className="px-4 py-2 border border-slate-300 bg-white rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                                    >
                                                        Back
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleDecline}
                                                        disabled={submitting}
                                                        className="flex-1 py-2 px-4 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 disabled:opacity-50"
                                                    >
                                                        {submitting ? 'Declining...' : 'Confirm Decline'}
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Mobile Step Switcher CTA */}
                        {!isInternal && canRespond && (
                            <div className="lg:hidden pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveTab('approve');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="w-full py-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-bold text-base shadow-lg hover:from-green-700 hover:to-emerald-700 transition flex items-center justify-center gap-2"
                                >
                                    Continue to Schedule &amp; Sign <CheckCircle className="w-5 h-5" />
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Right Column: Approval & Scheduling Form / Internal Summary */}
                    <div className={`lg:col-span-5 space-y-6 ${activeTab === 'approve' || !canRespond ? 'block' : 'hidden lg:block'}`}>
                        {isInternal ? (
                            <div className="space-y-6">
                                {/* Customer Contact Card */}
                                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
                                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                        <User className="w-4 h-4 text-blue-600" />
                                        Customer Contact & Property
                                    </h3>
                                    <div className="space-y-3 text-xs">
                                        <div>
                                            <span className="text-slate-400 font-medium">Customer Name:</span>
                                            <p className="font-bold text-slate-900 text-sm mt-0.5">{quote.customer?.name || 'Customer'}</p>
                                        </div>
                                        {quote.customer?.email && (
                                            <div>
                                                <span className="text-slate-400 font-medium">Email:</span>
                                                <p className="font-medium text-slate-700 flex items-center gap-1.5 mt-0.5">
                                                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                                                    <a href={`mailto:${quote.customer.email}`} className="text-blue-600 hover:underline">
                                                        {quote.customer.email}
                                                    </a>
                                                </p>
                                            </div>
                                        )}
                                        {quote.customer?.phone && (
                                            <div>
                                                <span className="text-slate-400 font-medium">Phone:</span>
                                                <p className="font-medium text-slate-700 flex items-center gap-1.5 mt-0.5">
                                                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                                                    <a href={`tel:${quote.customer.phone}`} className="text-blue-600 hover:underline">
                                                        {quote.customer.phone}
                                                    </a>
                                                </p>
                                            </div>
                                        )}
                                        {quote.customer?.address && (
                                            <div>
                                                <span className="text-slate-400 font-medium">Service Address:</span>
                                                <p className="font-medium text-slate-700 flex items-start gap-1.5 mt-0.5">
                                                    <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                                                    <span>{quote.customer.address}</span>
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Approval & Signature Status Card */}
                                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-3">
                                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                                        Customer Response Status
                                    </h3>
                                    {isApproved ? (
                                        <div className="space-y-3">
                                            <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-xs text-green-800">
                                                <p className="font-bold flex items-center gap-1.5">
                                                    <Check className="w-4 h-4 text-green-600" /> Quote Approved by Customer
                                                </p>
                                                {quote.agreement?.customerSignature?.signerName && (
                                                    <p className="mt-1">
                                                        Signed by: <strong className="font-semibold">{quote.agreement.customerSignature.signerName}</strong>
                                                    </p>
                                                )}
                                                {quote.agreement?.customerSignature?.signedAt && (
                                                    <p className="mt-0.5 text-[11px] text-green-700">
                                                        Signed on: {new Date(quote.agreement.customerSignature.signedAt).toLocaleString()}
                                                    </p>
                                                )}
                                            </div>
                                            {quote.agreement?.customerSignature?.dataUrl && (
                                                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                                        Digital Signature
                                                    </span>
                                                    <img
                                                        src={quote.agreement.customerSignature.dataUrl}
                                                        alt="Customer Signature"
                                                        className="max-h-20 border rounded bg-white p-1"
                                                    />
                                                </div>
                                            )}
                                            {/* Action to navigate to job or convert */}
                                            {quote.job_id ? (
                                                <button
                                                    onClick={() => {
                                                        const effectiveSlug = routeOrgSlug || orgSlug;
                                                        navigate(effectiveSlug ? `/${effectiveSlug}/jobs/${quote.job_id}` : `/jobs/${quote.job_id}`);
                                                    }}
                                                    className="w-full mt-2 py-2 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
                                                >
                                                    <CheckCircle className="w-3.5 h-3.5" />
                                                    View Linked Job
                                                </button>
                                            ) : (
                                                <button
                                                    onClick={() => {
                                                        const effectiveSlug = routeOrgSlug || orgSlug;
                                                        navigate(effectiveSlug ? `/${effectiveSlug}/jobs/new?quoteId=${quote.id}` : `/jobs/new?quoteId=${quote.id}`);
                                                    }}
                                                    className="w-full mt-2 py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
                                                >
                                                    <Calendar className="w-3.5 h-3.5" />
                                                    Convert / Book Job Now
                                                </button>
                                            )}
                                        </div>
                                    ) : isDeclined ? (
                                        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
                                            <p className="font-bold">Quote Declined by Customer</p>
                                            {quote.declineReason && (
                                                <p className="mt-1 italic">"{quote.declineReason}"</p>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="space-y-3">
                                            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 space-y-1">
                                                <p className="font-bold">Awaiting Customer Response</p>
                                                <p className="text-[11px] text-blue-700">
                                                    {quote.status === 'viewed'
                                                        ? 'Customer has viewed the quote online.'
                                                        : 'Quote delivered to customer. Waiting for review and signature.'}
                                                </p>
                                            </div>
                                            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
                                                <button
                                                    onClick={handleRecordInternalApproval}
                                                    disabled={submitting}
                                                    className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
                                                >
                                                    <Check className="w-3.5 h-3.5" />
                                                    Record Verbal Approval
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        const base = getCustomerPortalBaseUrl();
                                                        const url = quote.accessToken ? `${base}/t/${quote.accessToken}` : `${base}/quote/${quote.id}`;
                                                        navigator.clipboard.writeText(url);
                                                        toast.success('Customer quote link copied to clipboard!');
                                                    }}
                                                    className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition"
                                                >
                                                    <Copy className="w-3.5 h-3.5" />
                                                    Copy Customer Link
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : canRespond ? (
                            <div className="bg-white rounded-2xl shadow-lg border-2 border-blue-500/20 p-6 sticky top-6">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActiveTab('details');
                                        window.scrollTo({ top: 0, behavior: 'smooth' });
                                    }}
                                    className="lg:hidden mb-4 text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
                                >
                                    &larr; Back to 1. Review Quote &amp; Request Changes
                                </button>
                                <h2 className="text-xl font-bold text-slate-900 mb-1 flex items-center gap-2">
                                    <CheckCircle className="w-6 h-6 text-green-600" />
                                    Schedule &amp; Sign
                                </h2>
                                <p className="text-xs text-slate-500 mb-5">Provide your information below to confirm agreement.</p>

                                <div className="space-y-4">
                                        {/* Full Name */}
                                        <div>
                                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                                Your Full Name *
                                            </label>
                                            <input
                                                type="text"
                                                value={signerName}
                                                onChange={(e) => setSignerName(e.target.value)}
                                                className="w-full border border-slate-300 rounded-xl p-3 text-sm focus:ring-2 focus:ring-blue-500 font-medium bg-slate-50"
                                                placeholder="Enter full name"
                                            />
                                        </div>

                                        {/* Signature Pad */}
                                        {quote.agreement?.signatureRequired !== false && (
                                            <div>
                                                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                                                    Your Signature *
                                                </label>
                                                <SignaturePad
                                                    onSign={setSignatureDataUrl}
                                                    onClear={() => setSignatureDataUrl('')}
                                                />
                                            </div>
                                        )}

                                        {/* Preferred Appointment Times */}
                                        <div id="preferred-dates" className={`bg-blue-50/70 rounded-xl p-4 border space-y-3 ${datesError ? 'border-red-400 ring-2 ring-red-200' : 'border-blue-100'}`}>
                                            <label className="block text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                                                <Calendar className="w-4 h-4 text-blue-600" />
                                                Preferred Appointment Times *
                                            </label>
                                            <p className="text-xs text-slate-500">Pick 2 or 3 dates that work for you. These are requests — we'll confirm the actual appointment date and time with you.</p>
                                            {datesError && (
                                                <p id="preferred-dates-error" className="text-xs font-semibold text-red-600">Please pick at least 2 different dates before approving.</p>
                                            )}

                                            <div className="space-y-2">
                                                {slots.map((slot, index) => (
                                                    <div key={index} className="bg-white p-3 rounded-lg border border-slate-200 space-y-2">
                                                        <div className="flex justify-between items-center text-xs font-semibold text-slate-500">
                                                            <span>Option {index + 1}</span>
                                                            {slots.length > 2 && (
                                                                <button onClick={() => removeSlot(index)} className="text-red-400 hover:text-red-600">
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            )}
                                                        </div>
                                                        <div className="grid grid-cols-2 gap-2">
                                                            <input
                                                                type="date"
                                                                min={getMinDate()}
                                                                value={slot.date}
                                                                onChange={(e) => updateSlotDate(index, e.target.value)}
                                                                className="border border-slate-300 rounded-lg p-2 text-xs font-medium bg-slate-50"
                                                            />
                                                            <select
                                                                value={slot.timeWindow}
                                                                onChange={(e) => updateSlotWindow(index, e.target.value as any)}
                                                                disabled={!slot.date}
                                                                className="border border-slate-300 rounded-lg p-2 text-xs font-medium bg-slate-50 disabled:opacity-50"
                                                            >
                                                                <option value="morning">Morning (8am-12pm)</option>
                                                                <option value="afternoon">Afternoon (12pm-5pm)</option>
                                                            </select>
                                                        </div>
                                                    </div>
                                                ))}
                                                {slots.length < 3 && (
                                                    <button onClick={addSlot} className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1">
                                                        <Plus className="w-3.5 h-3.5" /> Add another option
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Contact Method */}
                                        <div>
                                            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                                                How should we confirm? *
                                            </label>
                                            <div className="grid grid-cols-3 gap-2">
                                                {(['email', 'phone', 'text'] as const).map((method) => (
                                                    <button
                                                        key={method}
                                                        type="button"
                                                        onClick={() => setSchedulingPref(method)}
                                                        className={`py-2 px-2.5 rounded-xl border text-xs font-semibold capitalize transition-all flex items-center justify-center gap-1 ${schedulingPref === method
                                                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                                            }`}
                                                    >
                                                        {method === 'email' && <Mail className="w-3.5 h-3.5" />}
                                                        {method === 'phone' && <Phone className="w-3.5 h-3.5" />}
                                                        {method === 'text' && <MessageSquare className="w-3.5 h-3.5" />}
                                                        {method}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Agreement Checkboxes */}
                                        <div className="space-y-2 pt-1">
                                            {quote.overrunProtection?.enabled && (
                                                <label className="flex items-start gap-2.5 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={agreedToOverrun}
                                                        onChange={(e) => setAgreedToOverrun(e.target.checked)}
                                                        className="mt-0.5 w-4 h-4 text-blue-600 rounded"
                                                    />
                                                    <span className="text-xs text-slate-600 leading-snug">
                                                        I agree to pay up to {quote.overrunProtection?.maxOverrunPercent || 15}% over the quote if extra work is needed.
                                                    </span>
                                                </label>
                                            )}
                                            {termsCheckboxRequired && (
                                                <label className="flex items-start gap-2.5 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={agreedToTerms}
                                                        onChange={(e) => setAgreedToTerms(e.target.checked)}
                                                        className="mt-0.5 w-4 h-4 text-blue-600 rounded"
                                                    />
                                                    <span className="text-xs text-slate-600 leading-snug">
                                                        I have read and agree to the terms and conditions.
                                                    </span>
                                                </label>
                                            )}
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="space-y-2 pt-3 border-t border-slate-100">
                                            {quote.agreement?.requiresDeposit && !quote.agreement?.depositPaid ? (
                                                <>
                                                    <button
                                                        onClick={handleApproveAndPay}
                                                        disabled={submitting}
                                                        className="w-full py-4 px-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-bold text-base shadow-lg hover:from-green-700 hover:to-emerald-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
                                                    >
                                                        {submitting ? (
                                                            <>
                                                                <Loader2 className="w-5 h-5 animate-spin" />
                                                                <span>Redirecting to payment...</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <CreditCard className="w-5 h-5" />
                                                                Approve & Pay ${effectiveDepositAmount.toFixed(2)} Deposit
                                                            </>
                                                        )}
                                                    </button>
                                                    <button
                                                        onClick={handleApprove}
                                                        disabled={submitting}
                                                        className="w-full py-2.5 px-4 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition flex items-center justify-center gap-1.5"
                                                    >
                                                        <Check className="w-4 h-4" />
                                                        Approve Only (Pay Later)
                                                    </button>
                                                </>
                                            ) : (
                                                <button
                                                    onClick={handleApprove}
                                                    disabled={submitting}
                                                    className="w-full py-4 px-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl font-bold text-base shadow-lg hover:from-green-700 hover:to-emerald-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
                                                >
                                                    {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Check className="w-5 h-5" />}
                                                    Approve Quote
                                                </button>
                                            )}
                                        </div>
                                    </div>
                            </div>
                        ) : null}
                    </div>
                </div>

                {/* Footer */}
                <div className="text-center mt-6 text-sm text-gray-500">
                    <p>Powered by DispatchBox</p>
                </div>
            </div>
        </div>
    );

    if (isInternal) {
        return (
            <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-6xl mx-auto space-y-6">
                {/* Header */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div>
                            <button
                                onClick={() => navigate('/quotes')}
                                className="text-sm font-medium text-slate-500 hover:text-blue-600 transition-colors flex items-center gap-1.5 mb-2"
                            >
                                &larr; Back to Quotes
                            </button>
                            <div className="flex items-center gap-3 flex-wrap">
                                <h1 className="text-2xl font-bold text-slate-900">
                                    Quote {quote.quoteNumber || quote.id}
                                </h1>
                                <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${quote.status === 'approved' ? 'bg-green-100 text-green-800' :
                                    quote.status === 'declined' ? 'bg-red-100 text-red-800' :
                                        quote.status === 'sent' ? 'bg-blue-100 text-blue-800' :
                                            quote.status === 'viewed' ? 'bg-purple-100 text-purple-800' :
                                                quote.status === 'tech_review' ? 'bg-amber-100 text-amber-800 animate-pulse' :
                                                    'bg-slate-100 text-slate-700'
                                    }`}>
                                    {quote.status === 'tech_review' ? 'Needs Review' : quote.status.toUpperCase().replace('_', ' ')}
                                </span>
                                {quote.customer?.name && (
                                    <span className="text-xs text-slate-500 font-medium flex items-center gap-1 bg-slate-100 px-2.5 py-1 rounded-lg">
                                        <User className="w-3.5 h-3.5 text-slate-400" />
                                        {quote.customer.name}
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                                Detailed quote review, line items, and multi-channel delivery tracking.
                            </p>
                        </div>

                        {/* Header Actions */}
                        <div className="flex items-center gap-2 flex-wrap">
                            {quote.job_id ? (
                                <button
                                    onClick={() => navigate(`/jobs/${quote.job_id}`)}
                                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                                >
                                    <CheckCircle className="w-4 h-4" />
                                    View Linked Job
                                </button>
                            ) : isApproved ? (
                                <button
                                    onClick={() => navigate(`/jobs/new?quoteId=${quote.id}`)}
                                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                                >
                                    <Calendar className="w-4 h-4" />
                                    Book / Convert to Job
                                </button>
                            ) : (
                                <button
                                    onClick={handleRecordInternalApproval}
                                    disabled={submitting}
                                    className="px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                                >
                                    <Check className="w-4 h-4 text-emerald-600" />
                                    Record Verbal Approval
                                </button>
                            )}

                            <button
                                id="quote-send-button"
                                onClick={openSendModalGuarded}
                                title={needsScopeReview ? 'Review the out-of-scope flag before sending' : undefined}
                                className={`px-4 py-2.5 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm transition ${needsScopeReview ? 'bg-slate-400 hover:bg-slate-500' : 'bg-blue-600 hover:bg-blue-700'}`}
                            >
                                <Send className="w-4 h-4" />
                                {quote.status === 'draft' ? 'Send Quote' : 'Resend / Delivery Options'}
                            </button>

                            <button
                                onClick={() => navigate(orgSlug ? `/${orgSlug}/quotes/${quote.id}/edit` : `/quotes/${quote.id}/edit`)}
                                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition"
                            >
                                <Edit className="w-4 h-4" />
                                Edit Quote
                            </button>

                            {/* Tab Toggle: Quote Document vs AI Insights */}
                            <div className="bg-slate-100 p-1 rounded-xl flex items-center">
                                <button
                                    onClick={() => setInternalViewTab('quote')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${internalViewTab === 'quote'
                                        ? 'bg-white text-blue-600 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                >
                                    <FileText className="w-3.5 h-3.5" />
                                    Quote View
                                </button>
                                <button
                                    onClick={() => setInternalViewTab('ai')}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${internalViewTab === 'ai'
                                        ? 'bg-white text-purple-600 shadow-sm'
                                        : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                >
                                    <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                                    AI Insights
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Out-of-scope request — held for dispatcher review */}
                <ScopeReviewBanner
                    scopeReview={quote.scopeReview}
                    jobId={quote.job_id}
                    quoteIds={[quote.id]}
                    onResolved={(review) => setQuote(prev => (prev ? { ...prev, scopeReview: review, needsScopeReview: false } : prev))}
                />

                {/* Customer Delivery & Dispatch Summary Banner */}
                <QuoteDeliverySummaryBanner
                    quote={quote}
                    onOpenSendModal={openSendModalGuarded}
                />

                {/* Main Content Area */}
                {internalViewTab === 'quote' ? (
                    quoteContent
                ) : (
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 space-y-4">
                        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-purple-600" />
                            AI Quote Recommendation & Technical Insights
                        </h2>
                        <InlineAIQuotePanel
                            job={{
                                ...linkedJob,
                                id: quote.job_id,
                                active_quote_id: quote.id
                            }}
                            onQuoteSent={() => { }}
                            onNavigateToQuote={(jobId, quoteId) => navigate(`/quotes/${quoteId}/edit`)}
                        />
                    </div>
                )}

                {/* Send / Resend Multi-Channel Delivery Modal */}
                <SendQuoteDeliveryModal
                    isOpen={isSendModalOpen}
                    onClose={() => setIsSendModalOpen(false)}
                    quoteId={quote.id}
                    quoteNumber={quote.quoteNumber || quote.id}
                    total={quote.total}
                    customerName={quote.customer?.name || ''}
                    initialEmail={quote.customer?.email}
                    initialPhone={quote.customer?.phone}
                    orgId={quote.org_id}
                    jobId={quote.job_id}
                    scopeOfWork={formatCustomerScopeOfWork(quote, 'Service and repair as requested.')}
                    initialTermsRequired={termsCheckboxRequired}
                    quote={quote}
                    initialPresentationMode={quote.presentationMode as QuotePresentationMode}
                    initialMessageDetailMode={quote.messageDetailMode as QuoteMessageDetailMode}
                    onSuccess={() => {
                        setIsSendModalOpen(false);
                    }}
                />
            </div>
        );
    }
    return quoteContent;
};
