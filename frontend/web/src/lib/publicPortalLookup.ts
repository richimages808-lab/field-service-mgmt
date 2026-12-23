import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions } from '../firebase';

export interface PublicPortalOrgLookupResult {
    found: boolean;
    inactive?: boolean;
    organization: any | null;
}

/**
 * Resolve public branding & portal config for an organization safely whether the visitor
 * is an unauthenticated guest, a signed-in customer, or staff.
 */
export async function fetchPublicPortalOrg(params: {
    slug?: string | null;
    orgId?: string | null;
    requireActivePortal?: boolean;
}): Promise<PublicPortalOrgLookupResult> {
    const slug = typeof params.slug === 'string' ? params.slug.trim() : '';
    const orgId = typeof params.orgId === 'string' ? params.orgId.trim() : '';
    const requireActivePortal = Boolean(params.requireActivePortal);

    if (!slug && !orgId) {
        return { found: false, organization: null };
    }

    // Authenticated staff can read their own org directly via Firestore rules; guests and
    // customer accounts fall through cleanly to the public Cloud Function projection.
    if (auth.currentUser) {
        try {
            if (orgId) {
                const orgSnap = await getDoc(doc(db, 'organizations', orgId));
                if (orgSnap.exists()) {
                    const data = orgSnap.data() || {};
                    if (requireActivePortal && data?.portalConfig?.isActive === false) {
                        return { found: false, inactive: true, organization: null };
                    }
                    return { found: true, organization: { id: orgSnap.id, ...data } };
                }
            }

            if (slug) {
                let qSnap = await getDocs(
                    query(collection(db, 'organizations'), where('slug', '==', slug))
                );
                if (qSnap.empty) {
                    qSnap = await getDocs(
                        query(
                            collection(db, 'organizations'),
                            where('portalConfig.isActive', '==', true),
                            where('portalConfig.slug', '==', slug)
                        )
                    );
                }
                if (!qSnap.empty) {
                    const docSnap = qSnap.docs[0];
                    const data = docSnap.data() || {};
                    if (requireActivePortal && data?.portalConfig?.isActive === false) {
                        return { found: false, inactive: true, organization: null };
                    }
                    return { found: true, organization: { id: docSnap.id, ...data } };
                }
            }
        } catch {
            // Permission denied for customers or cross-org users -> use public callable below
        }
    }

    try {
        const getPublicPortalOrgFn = httpsCallable(functions, 'getPublicPortalOrg');
        const res = await getPublicPortalOrgFn({
            ...(slug ? { slug } : {}),
            ...(orgId ? { orgId } : {}),
            requireActivePortal,
        });
        const payload = (res.data || {}) as {
            found?: boolean;
            inactive?: boolean;
            organization?: any;
        };
        return {
            found: Boolean(payload.found && payload.organization),
            inactive: payload.inactive,
            organization: payload.organization || null,
        };
    } catch (err) {
        console.warn('[fetchPublicPortalOrg] Public lookup failed:', err);
        return { found: false, organization: null };
    }
}
