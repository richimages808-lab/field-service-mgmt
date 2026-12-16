import React, { createContext, useContext, useState, useEffect } from 'react';
import { signInWithCustomToken, signInAnonymously, User as FirebaseUser, signOut as firebaseSignOut } from 'firebase/auth';
import { auth } from '../firebase';
import axios from 'axios';

export interface User extends FirebaseUser {
    role?: string;
    techType?: string;
    org_id?: string;
    plan?: string;
    site_admin?: boolean;
    permissions?: any;
}

export interface Organization {
    id: string;
    name: string;
    slug?: string;
    plan: 'trial' | 'individual' | 'small_business' | 'enterprise';
    trialEndsAt?: Date;
    maxTechs?: number;
    customDomain?: string;
    customDomainConfig?: {
        hostname?: string;
        status?: string;
        websiteVerified?: boolean;
        emailVerified?: boolean;
        paused?: boolean;
        projectId?: string;
    };
    inboundEmail?: {
        prefix?: string;
        customDomains?: string[];
        autoReplyEnabled?: boolean;
        autoReplyTemplate?: string;
    };
    outboundEmail?: {
        fromName?: string;
        fromEmail?: string;
        replyTo?: string;
    };
    communicationServices?: {
        enabled: boolean;
        plan: string;
        provisionedAt: any;
        a2pStatus?: string;
    };
    settings?: any;
    layoutSettings?: any;
    rateCard?: {
        baseHourlyRate?: number;
        materialMarkup?: number;
        driveTimeCharge?: number;
        driveTimeCost?: number;
        defaultDriveTimeMinutes?: number;
        equipmentDayRate?: number;
        tiers?: Record<string, { hourlyRate: number }>;
    };
}

interface AuthContextType {
    user: User | null;
    organization: Organization | null;
    djangoToken: string | null;
    login: (email: string, pass: string) => Promise<void>;
    completeFirebaseSession: () => void;
    logout: () => Promise<void>;
    loading: boolean;
    impersonatingOrgId: string | null;
    impersonatingOrgName: string | null;
    impersonate: (orgId: string, orgName: string) => void;
    stopImpersonating: () => void;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [originalUser, setOriginalUser] = useState<User | null>(null);
    const [organization, setOrganization] = useState<Organization | null>(null);
    const [djangoToken, setDjangoToken] = useState<string | null>(localStorage.getItem('djangoToken'));
    const [loading, setLoading] = useState(true);
    
    // Impersonation State
    const [impersonatingOrgId, setImpersonatingOrgId] = useState<string | null>(localStorage.getItem('impersonateOrgId'));
    const [impersonatingOrgName, setImpersonatingOrgName] = useState<string | null>(localStorage.getItem('impersonateOrgName'));

    // Handle impersonation overriding
    useEffect(() => {
        if (originalUser && impersonatingOrgId) {
            // Override the user's org_id
            setUser({
                ...originalUser,
                org_id: impersonatingOrgId
            });
        } else if (originalUser) {
            setUser(originalUser);
        }
    }, [impersonatingOrgId, originalUser]);

    const impersonate = (orgId: string, orgName: string) => {
        if (originalUser?.site_admin || originalUser?.email?.toLowerCase() === 'rich@richheaton.com') {
            localStorage.setItem('impersonateOrgId', orgId);
            localStorage.setItem('impersonateOrgName', orgName);
            setImpersonatingOrgId(orgId);
            setImpersonatingOrgName(orgName);
        }
    };

    const stopImpersonating = () => {
        localStorage.removeItem('impersonateOrgId');
        localStorage.removeItem('impersonateOrgName');
        setImpersonatingOrgId(null);
        setImpersonatingOrgName(null);
    };

    useEffect(() => {
        let orgUnsubscribe: (() => void) | null = null;

        const unsubscribe = auth.onAuthStateChanged(async (u) => {
            // Clean up old listener
            if (orgUnsubscribe) {
                orgUnsubscribe();
                orgUnsubscribe = null;
            }

            if (u) {
                try {
                    const { doc, getDoc, collection, query, where, getDocs, onSnapshot } = await import('firebase/firestore');
                    const { db } = await import('../firebase');

                    let userData: any = null;
                    const demoEmail = localStorage.getItem('demoEmail');
                    console.log("[AuthProvider] Auth State Changed:", u.uid, "DemoEmail:", demoEmail);

                    // Retry logic for loading Firestore user document (3 attempts with delay)
                    const maxRetries = 3;
                    for (let attempt = 1; attempt <= maxRetries; attempt++) {
                        // 1. Try to find user by Auth UID (Standard Flow)
                        console.log(`[AuthProvider] Attempt ${attempt}/${maxRetries} - Looking for user doc with UID:`, u.uid);
                        const userDocRef = doc(db, 'users', u.uid);
                        const userDoc = await getDoc(userDocRef);

                        console.log(`[AuthProvider] Attempt ${attempt}/${maxRetries} - userDoc.exists():`, userDoc.exists());

                        if (userDoc.exists()) {
                            console.log(`[AuthProvider] Found user by UID (attempt ${attempt}):`, userDoc.data());
                            userData = userDoc.data();
                            break; // Success, exit retry loop
                        }
                        // 2. If not found, and we have a demo email, try to find by Email (Demo Flow)
                        else if (demoEmail) {
                            console.log(`[AuthProvider] Attempt ${attempt}/${maxRetries} - User doc NOT found for UID:`, u.uid);
                            console.log(`[AuthProvider] User not found by UID, trying Demo Email (attempt ${attempt}):`, demoEmail);
                            const usersRef = collection(db, 'users');
                            const q = query(usersRef, where('email', '==', demoEmail));
                            const snapshot = await getDocs(q);
                            if (!snapshot.empty) {
                                userData = snapshot.docs[0].data();
                                console.log("[AuthProvider] Found user by Email:", userData);
                                break; // Success, exit retry loop
                            } else {
                                console.warn("[AuthProvider] User NOT found by Email:", demoEmail);
                            }
                        }

                        // If not found and not last attempt, wait before retrying
                        if (attempt < maxRetries) {
                            console.log(`[AuthProvider] Retrying in 500ms... (attempt ${attempt + 1}/${maxRetries})`);
                            await new Promise(resolve => setTimeout(resolve, 500));
                        }
                    }

                    if (userData) {
                        const emailLower = (userData.email || u.email || '').toLowerCase();
                        let resolvedRole = userData.role;
                        let resolvedTechType = userData.techType || userData.type;

                        // Explicit sandbox personas alignment
                        if (emailLower === 'tech@test.com') {
                            resolvedRole = 'technician';
                            resolvedTechType = 'corporate';
                        } else if (emailLower.includes('solo')) {
                            resolvedRole = 'technician';
                            resolvedTechType = 'solopreneur';
                        } else if (emailLower === 'dispatcher@test.com') {
                            resolvedRole = 'dispatcher';
                        }

                        const isSiteAdmin = userData.site_admin || emailLower === 'rich@richheaton.com';

                        const enhancedUser = {
                            ...u,
                            role: resolvedRole,
                            techType: resolvedTechType,
                            org_id: userData.org_id,
                            site_admin: isSiteAdmin,
                            permissions: userData.permissions,
                            email: userData.email || u.email // Ensure email is set from DB if missing in Auth
                        };
                        console.log("[AuthProvider] Setting Enhanced User:", enhancedUser);
                        console.log("[AuthProvider] User role:", resolvedRole, "techType:", resolvedTechType);

                        setOriginalUser(enhancedUser as any);
                        
                        // If no impersonation active, set user directly. Otherwise useEffect will handle it.
                        if (!impersonatingOrgId) {
                            setUser(enhancedUser as any);
                        }

                        // Listen to organization data in real-time
                        if (userData.org_id) {
                            try {
                                const orgDocRef = doc(db, 'organizations', userData.org_id);
                                orgUnsubscribe = onSnapshot(orgDocRef, (orgDoc) => {
                                    if (orgDoc.exists()) {
                                        const orgData = orgDoc.data();
                                        setOrganization({
                                            id: orgDoc.id,
                                            name: orgData.name,
                                            slug: orgData.slug,
                                            plan: orgData.plan || 'trial',
                                            trialEndsAt: orgData.trialEndsAt?.toDate(),
                                            maxTechs: orgData.maxTechs,
                                            customDomain: orgData.customDomain,
                                            customDomainConfig: orgData.customDomainConfig,
                                            inboundEmail: orgData.inboundEmail,
                                            outboundEmail: orgData.outboundEmail,
                                            communicationServices: orgData.communicationServices,
                                            settings: orgData.settings || {},
                                            layoutSettings: orgData.layoutSettings || {},
                                            rateCard: orgData.rateCard || {}
                                        });
                                        console.log("[AuthProvider] Real-time loaded organization:", orgData);
                                    }
                                }, (err) => {
                                    console.error("Error listening to organization:", err);
                                });
                            } catch (error) {
                                console.error("Error setting up organization listener:", error);
                            }
                        }
                    } else {
                        console.warn("[AuthProvider] No user data found, falling back to basic auth user.");
                        setOriginalUser(u);
                        setUser(u);
                    }
                } catch (error) {
                    console.error("Error fetching user profile:", error);
                    setOriginalUser(u);
                    setUser(u);
                }
            } else {
                console.log("[AuthProvider] User signed out.");
                setOriginalUser(null);
                setUser(null);
                setOrganization(null);
            }
            setLoading(false);
        });

        return () => {
            unsubscribe();
            if (orgUnsubscribe) {
                orgUnsubscribe();
            }
        };
    }, []);

    const login = async (email: string, pass: string) => {
        // DEMO BYPASS - Commented out to use real Firebase auth for test@example.com
        // This was causing UID mismatches and preventing user document lookup
        /*
        if (email.endsWith('@example.com')) {
            console.log("Demo login detected for:", email);
            try {
                // Store email for persistence across reloads
                localStorage.setItem('demoEmail', email);

                // Sign in anonymously to satisfy security rules
                await signInAnonymously(auth);

                // Set Mock Token for ProtectedRoute
                localStorage.setItem('djangoToken', 'demo-token');
                setDjangoToken('demo-token');

                return;
            } catch (error) {
                console.error("Demo login failed:", error);
                throw error;
            }
        }
        */

        try {
            // Clear demo email on real login
            localStorage.removeItem('demoEmail');

            // Try Firebase-only login first (for production without Django backend)
            try {
                const { signInWithEmailAndPassword } = await import('firebase/auth');
                await signInWithEmailAndPassword(auth, email, pass);

                // Set a mock Django token for ProtectedRoute
                localStorage.setItem('djangoToken', 'firebase-auth-token');
                setDjangoToken('firebase-auth-token');

                console.log("Firebase-only login successful");
                return;
            } catch (firebaseError: any) {
                console.error("Firebase-only login failed:", firebaseError);
                throw firebaseError;
            }
        } catch (error) {
            console.error("Login Failed:", error);
            throw error;
        }

    };

    const completeFirebaseSession = () => {
        localStorage.setItem('djangoToken', 'firebase-auth-token');
        setDjangoToken('firebase-auth-token');
    };

    const logout = async () => {
        localStorage.removeItem('demoEmail'); // Clear demo persistence
        await firebaseSignOut(auth);
        localStorage.removeItem('djangoToken');
        setDjangoToken(null);
    };

    return (
        <AuthContext.Provider value={{ user, organization, djangoToken, login, completeFirebaseSession, logout, loading, impersonatingOrgId, impersonatingOrgName, impersonate, stopImpersonating }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};
