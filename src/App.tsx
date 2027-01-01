import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/contexts/AuthContext';
import { ToastProvider } from '@/components/ui/Toast';
import {
  ProtectedRoute,
  RequireBusiness,
  RequirePermission,
  RequireSuperAdmin,
} from '@/components/auth/RouteGuards';
import { PublicLayout } from '@/layouts/PublicLayout';
import { AppLayout } from '@/layouts/AppLayout';
import { AdminLayout } from '@/layouts/AdminLayout';
import { HomePage } from '@/pages/public/HomePage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';

// Lazy-loaded route chunks for instant initial load & fast navigation
const AboutPage = lazy(() =>
  import('@/pages/public/MarketingPages').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('@/pages/public/MarketingPages').then((m) => ({ default: m.ContactPage }))
);
const FaqPage = lazy(() =>
  import('@/pages/public/MarketingPages').then((m) => ({ default: m.FaqPage }))
);
const FeaturesPage = lazy(() =>
  import('@/pages/public/MarketingPages').then((m) => ({ default: m.FeaturesPage }))
);
const PricingPage = lazy(() =>
  import('@/pages/public/MarketingPages').then((m) => ({ default: m.PricingPage }))
);
const PrivacyPage = lazy(() =>
  import('@/pages/public/MarketingPages').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('@/pages/public/MarketingPages').then((m) => ({ default: m.TermsPage }))
);
const QuotationApprovalPage = lazy(() =>
  import('@/pages/public/QuotationApprovalPage').then((m) => ({ default: m.QuotationApprovalPage }))
);

const ForgotPasswordPage = lazy(() =>
  import('@/pages/auth/PasswordRecoveryPages').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ResetPasswordPage = lazy(() =>
  import('@/pages/auth/PasswordRecoveryPages').then((m) => ({ default: m.ResetPasswordPage }))
);
const OnboardingPage = lazy(() =>
  import('@/pages/auth/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const PendingVerificationPage = lazy(() =>
  import('@/pages/auth/PendingVerificationPage').then((m) => ({
    default: m.PendingVerificationPage,
  }))
);

const DashboardPage = lazy(() =>
  import('@/pages/app/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const CustomersPage = lazy(() =>
  import('@/pages/app/CustomersPage').then((m) => ({ default: m.CustomersPage }))
);
const CustomerDetailPage = lazy(() =>
  import('@/pages/app/CustomerDetailPage').then((m) => ({ default: m.CustomerDetailPage }))
);
const ProductsPage = lazy(() =>
  import('@/pages/app/ProductsPage').then((m) => ({ default: m.ProductsPage }))
);
const InvoicesPage = lazy(() =>
  import('@/pages/app/InvoicesPage').then((m) => ({ default: m.InvoicesPage }))
);
const InvoiceEditorPage = lazy(() =>
  import('@/pages/app/InvoiceEditorPage').then((m) => ({ default: m.InvoiceEditorPage }))
);
const InvoiceDetailPage = lazy(() =>
  import('@/pages/app/InvoiceDetailPage').then((m) => ({ default: m.InvoiceDetailPage }))
);
const QuotationsPage = lazy(() =>
  import('@/pages/app/QuotationsPage').then((m) => ({ default: m.QuotationsPage }))
);
const ProformaPage = lazy(() =>
  import('@/pages/app/SecondaryDocumentsPages').then((m) => ({ default: m.ProformaPage }))
);
const ReceiptsPage = lazy(() =>
  import('@/pages/app/SecondaryDocumentsPages').then((m) => ({ default: m.ReceiptsPage }))
);
const CreditNotesPage = lazy(() =>
  import('@/pages/app/SecondaryDocumentsPages').then((m) => ({ default: m.CreditNotesPage }))
);
const DeliveryNotesPage = lazy(() =>
  import('@/pages/app/SecondaryDocumentsPages').then((m) => ({ default: m.DeliveryNotesPage }))
);
const PaymentsPage = lazy(() =>
  import('@/pages/app/PaymentsPage').then((m) => ({ default: m.PaymentsPage }))
);
const ExpensesPage = lazy(() =>
  import('@/pages/app/ExpensesPage').then((m) => ({ default: m.ExpensesPage }))
);
const ReportsPage = lazy(() =>
  import('@/pages/app/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const NotificationsPage = lazy(() =>
  import('@/pages/app/NotificationsPage').then((m) => ({ default: m.NotificationsPage }))
);
const AiAssistantPage = lazy(() =>
  import('@/pages/app/AiAssistantPage').then((m) => ({ default: m.AiAssistantPage }))
);
const TeamPage = lazy(() =>
  import('@/pages/app/TeamPage').then((m) => ({ default: m.TeamPage }))
);
const SubscriptionPage = lazy(() =>
  import('@/pages/app/SubscriptionPage').then((m) => ({ default: m.SubscriptionPage }))
);
const SettingsPage = lazy(() =>
  import('@/pages/app/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const SupportPage = lazy(() =>
  import('@/pages/app/SupportPage').then((m) => ({ default: m.SupportPage }))
);

const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminPages').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminUsersPage = lazy(() =>
  import('@/pages/admin/AdminPages').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminBusinessesPage = lazy(() =>
  import('@/pages/admin/AdminPages').then((m) => ({ default: m.AdminBusinessesPage }))
);
const AdminPlansPage = lazy(() =>
  import('@/pages/admin/AdminPages').then((m) => ({ default: m.AdminPlansPage }))
);
const AdminSubscriptionsPage = lazy(() =>
  import('@/pages/admin/AdminPages').then((m) => ({ default: m.AdminSubscriptionsPage }))
);
const AdminSupportPage = lazy(() =>
  import('@/pages/admin/AdminPages').then((m) => ({ default: m.AdminSupportPage }))
);
const AdminAuditLogsPage = lazy(() =>
  import('@/pages/admin/AdminPages').then((m) => ({ default: m.AdminAuditLogsPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-8">
      <div className="flex items-center gap-3 rounded-full border border-[#a3d929]/30 bg-[#070a06]/90 px-4 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md">
        <span className="h-2.5 w-2.5 animate-ping rounded-full bg-[#a3d929]" />
        Loading workspace...
      </div>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes>
                {/* Public Marketing Website */}
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/features" element={<FeaturesPage />} />
                  <Route path="/pricing" element={<PricingPage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/faq" element={<FaqPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                </Route>

                {/* Public Client Quotation Approval Link */}
                <Route path="/quote/:token" element={<QuotationApprovalPage />} />

                {/* Auth */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                {/* Authenticated Routes */}
                <Route element={<ProtectedRoute />}>
                  <Route path="/onboarding" element={<OnboardingPage />} />
                  <Route path="/pending-verification" element={<PendingVerificationPage />} />

                  {/* Tenant Business Application */}
                  <Route element={<RequireBusiness />}>
                    <Route path="/app" element={<AppLayout />}>
                      <Route index element={<Navigate to="/app/dashboard" replace />} />
                      <Route path="dashboard" element={<DashboardPage />} />

                      <Route
                        path="invoices"
                        element={
                          <RequirePermission permission="invoices.view">
                            <InvoicesPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="invoices/new"
                        element={
                          <RequirePermission permission="invoices.create">
                            <InvoiceEditorPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="invoices/:id"
                        element={
                          <RequirePermission permission="invoices.view">
                            <InvoiceDetailPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="invoices/:id/edit"
                        element={
                          <RequirePermission permission="invoices.edit">
                            <InvoiceEditorPage />
                          </RequirePermission>
                        }
                      />

                      <Route
                        path="quotations"
                        element={
                          <RequirePermission permission="quotations.view">
                            <QuotationsPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="proformas"
                        element={
                          <RequirePermission permission="proformas.view">
                            <ProformaPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="receipts"
                        element={
                          <RequirePermission permission="receipts.view">
                            <ReceiptsPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="credit-notes"
                        element={
                          <RequirePermission permission="credit_notes.view">
                            <CreditNotesPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="delivery-notes"
                        element={
                          <RequirePermission permission="delivery_notes.view">
                            <DeliveryNotesPage />
                          </RequirePermission>
                        }
                      />

                      <Route
                        path="customers"
                        element={
                          <RequirePermission permission="customers.view">
                            <CustomersPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="customers/:id"
                        element={
                          <RequirePermission permission="customers.view">
                            <CustomerDetailPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="products"
                        element={
                          <RequirePermission permission="products.view">
                            <ProductsPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="payments"
                        element={
                          <RequirePermission permission="payments.view">
                            <PaymentsPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="expenses"
                        element={
                          <RequirePermission permission="expenses.view">
                            <ExpensesPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="reports"
                        element={
                          <RequirePermission permission="reports.view">
                            <ReportsPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="ai"
                        element={
                          <RequirePermission permission="ai.use">
                            <AiAssistantPage />
                          </RequirePermission>
                        }
                      />
                      <Route path="notifications" element={<NotificationsPage />} />
                      <Route
                        path="team"
                        element={
                          <RequirePermission permission="team.view">
                            <TeamPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="subscription"
                        element={
                          <RequirePermission permission="subscription.view">
                            <SubscriptionPage />
                          </RequirePermission>
                        }
                      />
                      <Route
                        path="settings"
                        element={
                          <RequirePermission permission="settings.view">
                            <SettingsPage />
                          </RequirePermission>
                        }
                      />
                      <Route path="support" element={<SupportPage />} />
                    </Route>
                  </Route>

                  {/* Super-Admin Console (Strictly Server-Verified Role) */}
                  <Route element={<RequireSuperAdmin />}>
                    <Route path="/admin" element={<AdminLayout />}>
                      <Route index element={<AdminDashboardPage />} />
                      <Route path="users" element={<AdminUsersPage />} />
                      <Route path="businesses" element={<AdminBusinessesPage />} />
                      <Route path="plans" element={<AdminPlansPage />} />
                      <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
                      <Route path="support" element={<AdminSupportPage />} />
                      <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                    </Route>
                  </Route>
                </Route>

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
