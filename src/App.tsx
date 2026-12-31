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
import {
  AboutPage,
  ContactPage,
  FaqPage,
  FeaturesPage,
  PricingPage,
  PrivacyPage,
  TermsPage,
} from '@/pages/public/MarketingPages';
import { QuotationApprovalPage } from '@/pages/public/QuotationApprovalPage';

import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage, ResetPasswordPage } from '@/pages/auth/PasswordRecoveryPages';
import { OnboardingPage } from '@/pages/auth/OnboardingPage';
import { PendingVerificationPage } from '@/pages/auth/PendingVerificationPage';

import { DashboardPage } from '@/pages/app/DashboardPage';
import { CustomersPage } from '@/pages/app/CustomersPage';
import { CustomerDetailPage } from '@/pages/app/CustomerDetailPage';
import { ProductsPage } from '@/pages/app/ProductsPage';
import { InvoicesPage } from '@/pages/app/InvoicesPage';
import { InvoiceEditorPage } from '@/pages/app/InvoiceEditorPage';
import { InvoiceDetailPage } from '@/pages/app/InvoiceDetailPage';
import { QuotationsPage } from '@/pages/app/QuotationsPage';
import {
  CreditNotesPage,
  DeliveryNotesPage,
  ProformaPage,
  ReceiptsPage,
} from '@/pages/app/SecondaryDocumentsPages';
import { PaymentsPage } from '@/pages/app/PaymentsPage';
import { ExpensesPage } from '@/pages/app/ExpensesPage';
import { ReportsPage } from '@/pages/app/ReportsPage';
import { NotificationsPage } from '@/pages/app/NotificationsPage';
import { AiAssistantPage } from '@/pages/app/AiAssistantPage';
import { TeamPage } from '@/pages/app/TeamPage';
import { SubscriptionPage } from '@/pages/app/SubscriptionPage';
import { SettingsPage } from '@/pages/app/SettingsPage';
import { SupportPage } from '@/pages/app/SupportPage';

import {
  AdminAuditLogsPage,
  AdminBusinessesPage,
  AdminDashboardPage,
  AdminPlansPage,
  AdminSubscriptionsPage,
  AdminSupportPage,
  AdminUsersPage,
} from '@/pages/admin/AdminPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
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
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
