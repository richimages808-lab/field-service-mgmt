import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useSearchParams } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { Layout } from './components/Layout';
import { Loading } from './components/Loading';
import { PlanProtectedRoute } from './components/PlanProtectedRoute';
import { AdminIntegrations } from './pages/admin/AdminIntegrations';
import { ServicesCatalog } from './pages/admin/ServicesCatalog';
import { SiteAdmin } from './pages/admin/SiteAdmin';
import { AIVoiceAdmin } from './pages/admin/AIVoiceAdmin';
import { PlatformOrganizations } from './pages/admin/PlatformOrganizations';
import { PlatformOrganizationDetail } from './pages/admin/PlatformOrganizationDetail';
import { TextingSubscription } from './pages/admin/TextingSubscription';
import { TextingHub } from './pages/admin/TextingHub';
import { AIPhoneAgent } from './pages/admin/AIPhoneAgent';
import { CommunicationsPortal } from './pages/admin/CommunicationsPortal';
import { SchedulingRules } from './pages/admin/SchedulingRules';
import { PlatformCommsMonitor } from './pages/admin/PlatformCommsMonitor';
import { PlatformTrackers } from './pages/admin/PlatformTrackers';
import { ErrorBoundary } from './components/ErrorBoundary';
import { db } from './firebase';
import { CustomDomainTenantResolution, isPlatformHost, resolveCustomDomainTenant } from './lib/customDomainHelper';
import { canAccessOrgSetup } from './lib/techProfileMode';

// Lazy Load Pages
const Login = React.lazy(() => import('./pages/Login').then(module => ({ default: module.Login })));
const Signup = React.lazy(() => import('./pages/Signup').then(module => ({ default: module.Signup })));
const SignupSuccess = React.lazy(() => import('./pages/SignupSuccess').then(module => ({ default: module.SignupSuccess })));
const PublicPrivacyPolicy = React.lazy(() => import('./pages/PublicPrivacyPolicy').then(module => ({ default: module.PublicPrivacyPolicy })));
const PublicTermsOfService = React.lazy(() => import('./pages/PublicTermsOfService').then(module => ({ default: module.PublicTermsOfService })));
const PublicContactPage = React.lazy(() => import('./pages/PublicContactPage').then(module => ({ default: module.PublicContactPage })));
const JobDetail = React.lazy(() => import('./pages/JobDetail').then(module => ({ default: module.JobDetail }))); // Added
const CreateJob = React.lazy(() => import('./pages/CreateJob').then(module => ({ default: module.CreateJob })));
const JobsList = React.lazy(() => import('./pages/JobsList').then(module => ({ default: module.JobsList })));
const CustomerHistory = React.lazy(() => import('./pages/CustomerHistory').then(module => ({ default: module.CustomerHistory })));
const CustomerPortal = React.lazy(() => import('./pages/CustomerPortal').then(module => ({ default: module.CustomerPortal })));

// Customer Portal Pages (Authenticated)
const PublicPortalLayout = React.lazy(() => import('./pages/portal/PublicPortalLayout').then(module => ({ default: module.PublicPortalLayout })));
const CustomerPortalLogin = React.lazy(() => import('./pages/portal/CustomerPortalLogin').then(module => ({ default: module.CustomerPortalLogin })));
const CustomerPortalLayout = React.lazy(() => import('./pages/portal/CustomerPortalLayout').then(module => ({ default: module.CustomerPortalLayout })));
const CustomerPortalDashboard = React.lazy(() => import('./pages/portal/CustomerPortalDashboard').then(module => ({ default: module.CustomerPortalDashboard })));
const CustomerPortalJobs = React.lazy(() => import('./pages/portal/CustomerPortalJobs').then(module => ({ default: module.CustomerPortalJobs, CustomerPortalJobDetail: module.CustomerPortalJobDetail })));
const CustomerPortalJobDetail = React.lazy(() => import('./pages/portal/CustomerPortalJobs').then(module => ({ default: module.CustomerPortalJobDetail })));
const CustomerPortalInvoices = React.lazy(() => import('./pages/portal/CustomerPortalInvoices').then(module => ({ default: module.CustomerPortalInvoices })));
const CustomerPortalInvoiceDetail = React.lazy(() => import('./pages/portal/CustomerPortalInvoices').then(module => ({ default: module.CustomerPortalInvoiceDetail })));
const CustomerPortalMessages = React.lazy(() => import('./pages/portal/CustomerPortalMessages').then(module => ({ default: module.CustomerPortalMessages })));
const CustomerPortalQuotes = React.lazy(() => import('./pages/portal/CustomerPortalQuotes').then(module => ({ default: module.CustomerPortalQuotes })));
const CustomerPortalSettings = React.lazy(() => import('./pages/portal/CustomerPortalSettings').then(module => ({ default: module.CustomerPortalSettings })));
const CustomerPortalPrivacy = React.lazy(() => import('./pages/portal/CustomerPortalPrivacy').then(module => ({ default: module.CustomerPortalPrivacy })));
const Invoices = React.lazy(() => import('./pages/Invoices').then(module => ({ default: module.Invoices })));
const InvoiceDetail = React.lazy(() => import('./pages/InvoiceDetail').then(module => ({ default: module.InvoiceDetail })));
const DataManager = React.lazy(() => import('./pages/DataManager').then(module => ({ default: module.DataManager })));
const AdminDashboard = React.lazy(() => import('./pages/AdminDashboard').then(module => ({ default: module.AdminDashboard })));
const TechDashboard = React.lazy(() => import('./pages/TechDashboard').then(module => ({ default: module.TechDashboard })));
const SoloDashboard = React.lazy(() => import('./pages/SoloDashboard').then(module => ({ default: module.SoloDashboard })));
const ScheduleBoard = React.lazy(() => import('./pages/ScheduleBoard').then(module => ({ default: module.ScheduleBoard })));
// KanbanBoard now rendered as sub-view inside JobsList
const CalendarBoard = React.lazy(() => import('./pages/CalendarBoard').then(module => ({ default: module.CalendarBoard })));
const SoloCalendar = React.lazy(() => import('./pages/SoloCalendar').then(module => ({ default: module.SoloCalendar })));
const SoloScheduler = React.lazy(() => import('./pages/SoloScheduler').then(module => ({ default: module.SoloScheduler })));
const CustomerList = React.lazy(() => import('./pages/CustomerList').then(module => ({ default: module.CustomerList })));
const CustomerDetail = React.lazy(() => import('./pages/CustomerDetail').then(module => ({ default: module.CustomerDetail })));
const DispatcherConsole = React.lazy(() => import('./pages/DispatcherConsole').then(module => ({ default: module.DispatcherConsole })));
const TechnicianManager = React.lazy(() => import('./pages/TechnicianManager').then(module => ({ default: module.TechnicianManager })));
const Profile = React.lazy(() => import('./pages/Profile').then(module => ({ default: module.Profile })));
const OrganizationSettings = React.lazy(() => import('./pages/OrganizationSettings').then(module => ({ default: module.OrganizationSettings })));
const JobIntakeDashboard = React.lazy(() => import('./pages/JobIntakeDashboard').then(module => ({ default: module.JobIntakeDashboard })));
const TechnicianProfile = React.lazy(() => import('./pages/TechnicianProfile').then(module => ({ default: module.TechnicianProfile })));
const MaterialsInventory = React.lazy(() => import('./pages/MaterialsInventory').then(module => ({ default: module.MaterialsInventory })));
const ToolsInventory = React.lazy(() => import('./pages/ToolsInventory').then(module => ({ default: module.ToolsInventory })));
const TagManagementPortal = React.lazy(() => import('./pages/TagManagementPortal').then(module => ({ default: module.TagManagementPortal })));
const CreateQuote = React.lazy(() => import('./pages/CreateQuote').then(module => ({ default: module.CreateQuote })));
const QuoteView = React.lazy(() => import('./pages/QuoteView').then(module => ({ default: module.QuoteView })));
const ImpersonationBanner = React.lazy(() => import('./components/ImpersonationBanner').then(module => ({ default: module.ImpersonationBanner })));
const SupportRequestBanner = React.lazy(() => import('./components/SupportRequestBanner').then(module => ({ default: module.SupportRequestBanner })));
const QuotesList = React.lazy(() => import('./pages/QuotesList').then(module => ({ default: module.QuotesList })));
const Reports = React.lazy(() => import('./pages/Reports').then(module => ({ default: module.Reports })));
const AddOns = React.lazy(() => import('./pages/AddOns').then(module => ({ default: module.AddOns })));
const HelpCenter = React.lazy(() => import('./pages/HelpCenter').then(module => ({ default: module.HelpCenter })));
const PurchaseOrders = React.lazy(() => import('./pages/PurchaseOrders').then(module => ({ default: module.PurchaseOrders })));
const PurchaseOrderDetail = React.lazy(() => import('./pages/PurchaseOrderDetail').then(module => ({ default: module.PurchaseOrderDetail })));
const MasterOrderReview = React.lazy(() => import('./pages/MasterOrderReview').then(module => ({ default: module.MasterOrderReview })));
const Receiving = React.lazy(() => import('./pages/Receiving').then(module => ({ default: module.Receiving })));
const WarehouseManager = React.lazy(() => import('./pages/WarehouseManager').then(module => ({ default: module.WarehouseManager })));
const PartsPrepDashboard = React.lazy(() => import('./pages/PartsPrepDashboard').then(module => ({ default: module.PartsPrepDashboard })));
// JobPrep now rendered as sub-view inside JobsList
const EmailIntakeForm = React.lazy(() => import('./pages/portal/EmailIntakeForm').then(module => ({ default: module.EmailIntakeForm })));
const DepositPayment = React.lazy(() => import('./pages/DepositPayment').then(module => ({ default: module.DepositPayment })));
const EmailInbox = React.lazy(() => import('./pages/EmailInbox').then(module => ({ default: module.EmailInbox })));
const TokenResolver = React.lazy(() => import('./pages/portal/TokenResolver').then(module => ({ default: module.TokenResolver })));

import { WorkflowSetupBanner } from './components/WorkflowSetupBanner';

// Dashboard Component (Legacy/Shared Logic could go here, but we are splitting)
const RoleBasedDashboard: React.FC = () => {
    const { user } = useAuth();

    // Access custom properties directly from User type
    const role = user?.role;
    const techType = user?.techType;

    console.log("[RoleBasedDashboard] Routing decision - role:", role, "techType:", techType);

    // Site admin users get redirected to the site admin page
    // Unless they are currently impersonating a tenant!
    const isImpersonating = (user as any)?.impersonatingOrgId != null;

    if (!isImpersonating && (user?.site_admin === true || user?.email?.toLowerCase() === 'rich@richheaton.com')) {
        console.log("[RoleBasedDashboard] → Routing to SiteAdmin (site_admin)");
        return <Navigate to="/site-admin" replace />;
    }

    if (role === 'dispatcher') {
        console.log("[RoleBasedDashboard] → Routing to AdminDashboard (dispatcher)");
        return <><WorkflowSetupBanner /><AdminDashboard /></>;
    }

    if (role === 'technician') {
        if (techType === 'solopreneur') {
            console.log("[RoleBasedDashboard] → Routing to SoloDashboard (solopreneur)");
            return <><WorkflowSetupBanner /><SoloDashboard /></>;
        }
        console.log("[RoleBasedDashboard] → Routing to TechDashboard (corporate technician)");
        return <TechDashboard />;
    }

    // Default fallback (or maybe a generic view)
    console.log("[RoleBasedDashboard] → Routing to AdminDashboard (default fallback)");
    return <><WorkflowSetupBanner /><AdminDashboard /></>;
};

// CalendarView - routes solo companies/technicians to SoloCalendar, and teams to CalendarBoard
const CalendarView: React.FC = () => {
    const { user, organization } = useAuth();
    const [searchParams] = useSearchParams();
    const forcedView = searchParams.get('view');
    const isSolo = (user?.role === 'technician' && (user as any)?.techType === 'solopreneur') || organization?.plan === 'individual';

    if (forcedView === 'board') {
        return <CalendarBoard />;
    }
    if (forcedView === 'solo' || isSolo) {
        return <SoloCalendar />;
    }
    return <CalendarBoard />;
};

// ProtectedRoute Component
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user, loading } = useAuth();

    if (loading) {
        return <Loading />;
    }

    // Require valid Firebase user object
    if (!user) {
        return <Navigate to="/login" replace />;
    }

    // Never allow customer portal accounts onto internal business staff routes
    if (user.role === 'customer') {
        return <Navigate to="/portal" replace />;
    }

    return <Layout>{children}</Layout>;
};

// RoleProtectedRoute - Restrict access by user role
const RoleProtectedRoute: React.FC<{ children: React.ReactNode; allowedRoles: string[] }> = ({ children, allowedRoles }) => {
    const { user } = useAuth();

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    // Admins and owners have universal managerial access to operations
    const isManager = user.role === 'admin' || user.role === 'owner';
    if (!allowedRoles.includes(user.role || '') && !isManager) {
        // User doesn't have permission, redirect to their dashboard
        return <Navigate to="/" replace />;
    }

    return <>{children}</>;
};

// OrgSetupRoute - Restrict Organization Settings & Setup Checklist from corporate employee technicians
const OrgSetupRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user, organization } = useAuth();

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (user.org_id && !organization) {
        return <Loading />;
    }

    const allowed = canAccessOrgSetup({
        userTechType: (user as any)?.techType,
        orgPlan: organization?.plan,
        orgWorkflowMode: organization?.settings?.workflowMode,
        maxTechs: organization?.maxTechs,
        role: user.role,
    });

    if (!allowed) {
        return <Navigate to="/" replace />;
    }

    return <>{children}</>;
};

import { LayoutModeProvider } from './context/LayoutModeContext';
import { NavigationArchitectureProvider } from './context/NavigationArchitectureContext';

const CustomDomainRootRoute: React.FC = () => {
    const { user, loading: authLoading } = useAuth();
    const isCustomHost = typeof window !== 'undefined' && !isPlatformHost(window.location.hostname);
    const [checkingDomain, setCheckingDomain] = React.useState(isCustomHost);
    const [tenant, setTenant] = React.useState<CustomDomainTenantResolution | null>(null);

    React.useEffect(() => {
        if (!isCustomHost) return;
        let cancelled = false;
        resolveCustomDomainTenant(db)
            .then((resolved) => {
                if (!cancelled) {
                    setTenant(resolved);
                    setCheckingDomain(false);
                }
            })
            .catch(() => {
                if (!cancelled) setCheckingDomain(false);
            });
        return () => {
            cancelled = true;
        };
    }, [isCustomHost]);

    if (!isCustomHost) {
        return (
            <ProtectedRoute>
                <RoleBasedDashboard />
            </ProtectedRoute>
        );
    }

    if (authLoading || checkingDomain) {
        return <Loading />;
    }

    if (user) {
        if (user.role === 'customer') {
            return <Navigate to="/portal" replace />;
        }
        return (
            <Layout>
                <RoleBasedDashboard />
            </Layout>
        );
    }

    if (tenant) {
        return <PublicPortalLayout overrideSlug={tenant.slug} overrideOrgId={tenant.orgId} />;
    }

    return <CustomerPortalLogin />;
};

const App: React.FC = () => {
    return (
        <AuthProvider>
            <LayoutModeProvider>
                <NavigationArchitectureProvider>
                    <Toaster position="top-right" />
                    <Router>
                        <ErrorBoundary fallbackTitle="DispatchBox encountered an error">
                            <Suspense fallback={<Loading />}>
                                <ImpersonationBanner />
                                <SupportRequestBanner />
                                <Routes>
                                    <Route path="/login" element={<Login />} />
                                    <Route path="/signup" element={<Signup />} />
                                    <Route path="/signup-success" element={<SignupSuccess />} />
                                    <Route path="/privacy" element={<PublicPrivacyPolicy />} />
                                    <Route path="/terms" element={<PublicTermsOfService />} />
                                    <Route path="/contact" element={<PublicContactPage />} />
                                    <Route path="/book" element={<PublicContactPage />} />
                                    <Route path="/request-service" element={<PublicContactPage />} />
                                    <Route
                                        path="/"
                                        element={<CustomDomainRootRoute />}
                                    />
                                    <Route
                                        path="/jobs"
                                        element={
                                            <ProtectedRoute>
                                                <JobsList />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/jobs/new"
                                        element={
                                            <ProtectedRoute>
                                                <CreateJob />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/jobs/:jobId"
                                        element={
                                            <ProtectedRoute>
                                                <JobDetail />
                                            </ProtectedRoute>
                                        }
                                    />


                                    <Route
                                        path="/history"
                                        element={
                                            <ProtectedRoute>
                                                <CustomerHistory />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/invoices"
                                        element={
                                            <ProtectedRoute>
                                                <Invoices />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/invoices/:id"
                                        element={
                                            <ProtectedRoute>
                                                <InvoiceDetail />
                                            </ProtectedRoute>
                                        }
                                    />
                                    {/* Public quote view (no auth required) */}
                                    <Route path="/quote/:token" element={<QuoteView />} />

                                    {/* Public deposit payment page (no auth required) */}
                                    <Route path="/pay/:quoteId" element={<DepositPayment />} />

                                    {/* Public Customer Portal (Mini-Site) */}
                                    <Route path="/p/:portalSlug" element={<PublicPortalLayout />} />

                                    {/* Public Email Intake Form (token-based, no auth required) */}
                                    <Route path="/intake/:token" element={<EmailIntakeForm />} />

                                    {/* Universal Access Token Resolver (no auth required) */}
                                    <Route path="/t/:token" element={<TokenResolver />} />

                                    {/* Legacy portal (email-based, for backwards compatibility) */}
                                    <Route path="/portal-legacy" element={<CustomerPortal />} />

                                    {/* New authenticated portal */}
                                    <Route path="/portal/login" element={<CustomerPortalLogin />} />
                                    <Route path="/portal" element={<CustomerPortalLayout />}>
                                        <Route index element={<CustomerPortalDashboard />} />
                                        <Route path="jobs" element={<CustomerPortalJobs />} />
                                        <Route path="jobs/:id" element={<CustomerPortalJobDetail />} />
                                        <Route path="quotes" element={<CustomerPortalQuotes />} />
                                        <Route path="invoices" element={<CustomerPortalInvoices />} />
                                        <Route path="invoices/:id" element={<CustomerPortalInvoiceDetail />} />
                                        <Route path="messages" element={<CustomerPortalMessages />} />
                                        <Route path="settings" element={<CustomerPortalSettings />} />
                                        <Route path="privacy" element={<CustomerPortalPrivacy />} />
                                    </Route>
                                    {/* Job Prep → now a sub-view inside Jobs */}
                                    <Route
                                        path="/job-prep"
                                        element={<Navigate to="/jobs?view=prep" replace />}
                                    />
                                    <Route
                                        path="/email"
                                        element={
                                            <ProtectedRoute>
                                                <EmailInbox />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/platform/comms-monitor"
                                        element={
                                            <ProtectedRoute>
                                                <PlatformCommsMonitor />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/platform/trackers"
                                        element={
                                            <ProtectedRoute>
                                                <PlatformTrackers />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/data-manager"
                                        element={
                                            <ProtectedRoute>
                                                <DataManager />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/schedule"
                                        element={
                                            <ProtectedRoute>
                                                <ScheduleBoard />
                                            </ProtectedRoute>
                                        }
                                    />
                                    {/* Kanban → now a sub-view inside Jobs */}
                                    <Route
                                        path="/kanban"
                                        element={<Navigate to="/jobs?view=board" replace />}
                                    />
                                    <Route
                                        path="/admin"
                                        element={
                                            <ProtectedRoute>
                                                <AdminDashboard />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/admin/integrations"
                                        element={
                                            <ProtectedRoute>
                                                <AdminIntegrations />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/admin/services"
                                        element={
                                            <ProtectedRoute>
                                                <ServicesCatalog />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/admin/texting"
                                        element={
                                            <ProtectedRoute>
                                                <TextingHub />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/texting"
                                        element={
                                            <ProtectedRoute>
                                                <TextingHub />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/admin/ai-phone-agent"
                                        element={
                                            <ProtectedRoute>
                                                <AIPhoneAgent />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/admin/communications"
                                        element={
                                            <ProtectedRoute>
                                                <CommunicationsPortal />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/admin/scheduling-rules"
                                        element={
                                            <ProtectedRoute>
                                                <SchedulingRules />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/site-admin"
                                        element={
                                            <ProtectedRoute>
                                                <SiteAdmin />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/platform/ai-voice"
                                        element={
                                            <ProtectedRoute>
                                                <AIVoiceAdmin />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/platform-organizations"
                                        element={
                                            <ProtectedRoute>
                                                <PlatformOrganizations />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/platform-organizations/:id"
                                        element={
                                            <ProtectedRoute>
                                                <PlatformOrganizationDetail />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/calendar"
                                        element={
                                            <ProtectedRoute>
                                                <CalendarView />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/solo-scheduler"
                                        element={
                                            <ProtectedRoute>
                                                <RoleProtectedRoute allowedRoles={['technician']}>
                                                    <SoloScheduler />
                                                </RoleProtectedRoute>
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/solo-calendar"
                                        element={
                                            <ProtectedRoute>
                                                <SoloCalendar />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/job-intake"
                                        element={
                                            <ProtectedRoute>
                                                <RoleProtectedRoute allowedRoles={['technician', 'dispatcher', 'owner']}>
                                                    <JobIntakeDashboard />
                                                </RoleProtectedRoute>
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/contacts"
                                        element={
                                            <ProtectedRoute>
                                                <CustomerList />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/contacts/:id"
                                        element={
                                            <ProtectedRoute>
                                                <CustomerDetail />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/dispatcher"
                                        element={
                                            <ProtectedRoute>
                                                <RoleProtectedRoute allowedRoles={['dispatcher', 'owner']}>
                                                    <PlanProtectedRoute requiredFeature="dispatcher_console">
                                                        <DispatcherConsole />
                                                    </PlanProtectedRoute>
                                                </RoleProtectedRoute>
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/techs"
                                        element={
                                            <ProtectedRoute>
                                                <RoleProtectedRoute allowedRoles={['dispatcher', 'owner']}>
                                                    <PlanProtectedRoute requiredFeature="team_management">
                                                        <TechnicianManager />
                                                    </PlanProtectedRoute>
                                                </RoleProtectedRoute>
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/profile"
                                        element={
                                            <ProtectedRoute>
                                                <Profile />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/tech-profile"
                                        element={
                                            <ProtectedRoute>
                                                <TechnicianProfile />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/onboarding"
                                        element={
                                            <ProtectedRoute>
                                                <OrgSetupRoute>
                                                    <OrganizationSettings />
                                                </OrgSetupRoute>
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/settings"
                                        element={
                                            <ProtectedRoute>
                                                <OrgSetupRoute>
                                                    <OrganizationSettings />
                                                </OrgSetupRoute>
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/materials"
                                        element={
                                            <ProtectedRoute>
                                                <MaterialsInventory />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/tools"
                                        element={
                                            <ProtectedRoute>
                                                <ToolsInventory />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/inventory/trackers"
                                        element={
                                            <ProtectedRoute>
                                                <TagManagementPortal />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/purchase-orders"
                                        element={
                                            <ProtectedRoute>
                                                <PurchaseOrders />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/purchase-orders/master/:id"
                                        element={
                                            <ProtectedRoute>
                                                <MasterOrderReview />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/purchase-orders/:id"
                                        element={
                                            <ProtectedRoute>
                                                <PurchaseOrderDetail />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/receiving"
                                        element={
                                            <ProtectedRoute>
                                                <Receiving />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/warehouse"
                                        element={
                                            <ProtectedRoute>
                                                <WarehouseManager />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/parts-prep"
                                        element={
                                            <ProtectedRoute>
                                                <PartsPrepDashboard />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/quotes"
                                        element={
                                            <ProtectedRoute>
                                                <QuotesList />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/reports"
                                        element={
                                            <ProtectedRoute>
                                                <Reports />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/quotes/new"
                                        element={
                                            <ProtectedRoute>
                                                <CreateQuote />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/quotes/new/:jobId"
                                        element={
                                            <ProtectedRoute>
                                                <CreateQuote />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/quotes/:quoteId"
                                        element={
                                            <ProtectedRoute>
                                                <QuoteView />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/quotes/:quoteId/edit"
                                        element={
                                            <ProtectedRoute>
                                                <CreateQuote />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/addons"
                                        element={
                                            <ProtectedRoute>
                                                <AddOns />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/help"
                                        element={
                                            <ProtectedRoute>
                                                <HelpCenter />
                                            </ProtectedRoute>
                                        }
                                    />

                                    {/* ═══════════ MULTI-TENANT ORG SLUG ROUTES (/:orgSlug/...) ═══════════ */}
                                    <Route
                                        path="/:orgSlug"
                                        element={
                                            <ProtectedRoute>
                                                <RoleBasedDashboard />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/jobs"
                                        element={
                                            <ProtectedRoute>
                                                <JobsList />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/jobs/new"
                                        element={
                                            <ProtectedRoute>
                                                <CreateJob />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/jobs/:jobId"
                                        element={
                                            <ProtectedRoute>
                                                <JobDetail />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/contacts"
                                        element={
                                            <ProtectedRoute>
                                                <CustomerList />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/contacts/:id"
                                        element={
                                            <ProtectedRoute>
                                                <CustomerDetail />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/customers"
                                        element={
                                            <ProtectedRoute>
                                                <CustomerList />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/customers/:id"
                                        element={
                                            <ProtectedRoute>
                                                <CustomerDetail />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/quotes"
                                        element={
                                            <ProtectedRoute>
                                                <QuotesList />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/quotes/new"
                                        element={
                                            <ProtectedRoute>
                                                <CreateQuote />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/quotes/new/:jobId"
                                        element={
                                            <ProtectedRoute>
                                                <CreateQuote />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/quotes/:quoteId"
                                        element={
                                            <ProtectedRoute>
                                                <QuoteView />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/quotes/:quoteId/edit"
                                        element={
                                            <ProtectedRoute>
                                                <CreateQuote />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/invoices"
                                        element={
                                            <ProtectedRoute>
                                                <Invoices />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/invoices/:id"
                                        element={
                                            <ProtectedRoute>
                                                <InvoiceDetail />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/texting"
                                        element={
                                            <ProtectedRoute>
                                                <TextingHub />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/calendar"
                                        element={
                                            <ProtectedRoute>
                                                <CalendarView />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/solo-calendar"
                                        element={
                                            <ProtectedRoute>
                                                <SoloCalendar />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/schedule"
                                        element={
                                            <ProtectedRoute>
                                                <ScheduleBoard />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/dispatcher"
                                        element={
                                            <ProtectedRoute>
                                                <RoleProtectedRoute allowedRoles={['dispatcher', 'owner']}>
                                                    <PlanProtectedRoute requiredFeature="dispatcher_console">
                                                        <DispatcherConsole />
                                                    </PlanProtectedRoute>
                                                </RoleProtectedRoute>
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/techs"
                                        element={
                                            <ProtectedRoute>
                                                <RoleProtectedRoute allowedRoles={['dispatcher', 'owner']}>
                                                    <PlanProtectedRoute requiredFeature="team_management">
                                                        <TechnicianManager />
                                                    </PlanProtectedRoute>
                                                </RoleProtectedRoute>
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/reports"
                                        element={
                                            <ProtectedRoute>
                                                <Reports />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/onboarding"
                                        element={
                                            <ProtectedRoute>
                                                <OrgSetupRoute>
                                                    <OrganizationSettings />
                                                </OrgSetupRoute>
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/settings"
                                        element={
                                            <ProtectedRoute>
                                                <OrgSetupRoute>
                                                    <OrganizationSettings />
                                                </OrgSetupRoute>
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/materials"
                                        element={
                                            <ProtectedRoute>
                                                <MaterialsInventory />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/tools"
                                        element={
                                            <ProtectedRoute>
                                                <ToolsInventory />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/inventory/trackers"
                                        element={
                                            <ProtectedRoute>
                                                <TagManagementPortal />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/purchase-orders"
                                        element={
                                            <ProtectedRoute>
                                                <PurchaseOrders />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/purchase-orders/:id"
                                        element={
                                            <ProtectedRoute>
                                                <PurchaseOrderDetail />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/warehouse"
                                        element={
                                            <ProtectedRoute>
                                                <WarehouseManager />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/parts-prep"
                                        element={
                                            <ProtectedRoute>
                                                <PartsPrepDashboard />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/receiving"
                                        element={
                                            <ProtectedRoute>
                                                <Receiving />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/admin/integrations"
                                        element={
                                            <ProtectedRoute>
                                                <AdminIntegrations />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/admin/services"
                                        element={
                                            <ProtectedRoute>
                                                <ServicesCatalog />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/admin/texting"
                                        element={
                                            <ProtectedRoute>
                                                <TextingHub />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/admin/ai-phone-agent"
                                        element={
                                            <ProtectedRoute>
                                                <AIPhoneAgent />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/admin/communications"
                                        element={
                                            <ProtectedRoute>
                                                <CommunicationsPortal />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/admin/scheduling-rules"
                                        element={
                                            <ProtectedRoute>
                                                <SchedulingRules />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/addons"
                                        element={
                                            <ProtectedRoute>
                                                <AddOns />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/help"
                                        element={
                                            <ProtectedRoute>
                                                <HelpCenter />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/profile"
                                        element={
                                            <ProtectedRoute>
                                                <Profile />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/tech-profile"
                                        element={
                                            <ProtectedRoute>
                                                <TechnicianProfile />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/email"
                                        element={
                                            <ProtectedRoute>
                                                <EmailInbox />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/job-intake"
                                        element={
                                            <ProtectedRoute>
                                                <JobIntakeDashboard />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/history"
                                        element={
                                            <ProtectedRoute>
                                                <CustomerHistory />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/solo-scheduler"
                                        element={
                                            <ProtectedRoute>
                                                <SoloScheduler />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/purchase-orders/master/:id"
                                        element={
                                            <ProtectedRoute>
                                                <MasterOrderReview />
                                            </ProtectedRoute>
                                        }
                                    />
                                    <Route
                                        path="/:orgSlug/data-manager"
                                        element={
                                            <ProtectedRoute>
                                                <DataManager />
                                            </ProtectedRoute>
                                        }
                                    />
                                </Routes>
                            </Suspense>
                        </ErrorBoundary>
                    </Router>
                </NavigationArchitectureProvider>
            </LayoutModeProvider>
        </AuthProvider>
    );
};

export default App;
