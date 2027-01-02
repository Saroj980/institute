import React from 'react';
import { CaretDownOutlined } from '@ant-design/icons';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider, Spin } from 'antd';
import { MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './design-system/AppShell';
import { bblearnTheme } from './design-system/theme';
import { NotifyContainer, PageTransitionLoader } from './widgets';
import { TenantLoginPage } from './features/auth/TenantLoginPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { TenantDatabasesPage } from './features/databases/TenantDatabasesPage';
import { InstitutionsPage } from './features/institutions/InstitutionsPage';
import { InstitutionTypesPage } from './features/institutions/InstitutionTypesPage';
import { LogsPage } from './features/logs/LogsPage';
import { ModulesPlansPage } from './features/modules/ModulesPlansPage';
import { RegionsPage } from './features/regions/RegionsPage';
import { PlatformSettingsPage } from './features/settings/PlatformSettingsPage';
import { SubscriptionsPage } from './features/subscriptions/SubscriptionsPage';
import { SystemMaintenancePage } from './features/system/SystemMaintenancePage';
import { TenantAcademicsPage } from './features/tenant/TenantAcademicsPage';
import { TenantAdmissionsPage } from './features/tenant/TenantAdmissionsPage';
import { TenantAppShell } from './features/tenant/TenantAppShell';
import { TenantAttendancePage } from './features/tenant/TenantAttendancePage';
import { TenantAttendanceReportsPage } from './features/tenant/TenantAttendanceReportsPage';
import { TenantAttendanceSettingsPage } from './features/tenant/TenantAttendanceSettingsPage';
import { TenantCertificateIssuancePage } from './features/tenant/TenantCertificateIssuancePage';
import { TenantCertificateSettingsPage } from './features/tenant/TenantCertificateSettingsPage';
import { TenantCertificatesPage } from './features/tenant/TenantCertificatesPage';
import { TenantIdCardSettingsPage } from './features/tenant/TenantIdCardSettingsPage';
import { TenantIdCardsPage } from './features/tenant/TenantIdCardsPage';
import { TenantStaffAttendancePage } from './features/tenant/TenantStaffAttendancePage';
import { TenantTeacherAttendancePage } from './features/tenant/TenantTeacherAttendancePage';
import { TenantReportsPage } from './features/tenant/TenantReportsPage';
import { TenantAuditLogsPage } from './features/tenant/TenantAuditLogsPage';
import { TenantBranchesPage } from './features/tenant/TenantBranchesPage';
import { TenantDashboardPage } from './features/tenant/TenantDashboardPage';
import { TenantExamAdmitCardsPage } from './features/tenant/TenantExamAdmitCardsPage';
import { TenantExamMarkLedgerPage } from './features/tenant/TenantExamMarkLedgerPage';
import { TenantExamMarkSlipsPage } from './features/tenant/TenantExamMarkSlipsPage';
import { TenantExamMarksSetupPage } from './features/tenant/TenantExamMarksSetupPage';
import { TenantExamOfferingsPage } from './features/tenant/TenantExamOfferingsPage';
import { TenantExamsPage } from './features/tenant/TenantExamsPage';
import { TenantExamSchemesPage } from './features/tenant/TenantExamSchemesPage';
import { TenantGradeSheetSettingsPage } from './features/tenant/TenantGradeSheetSettingsPage';
import { TenantFeesPage } from './features/tenant/TenantFeesPage';
import { TenantFormBuilderPage } from './features/tenant/TenantFormBuilderPage';
import { TenantFormPdfPreviewPage } from './features/tenant/TenantFormPdfPreviewPage';
import { TenantModulePlaceholderPage } from './features/tenant/TenantModulePlaceholderPage';
import { TenantNoticesPage } from './features/tenant/TenantNoticesPage';
import { TenantInstructorDetailPage } from './features/tenant/TenantInstructorDetailPage';
import { TenantPersonCreatePage } from './features/tenant/TenantPersonCreatePage';
import { TenantPersonsPage } from './features/tenant/TenantPersonsPage';
import { TenantStudentDetailPage } from './features/tenant/TenantStudentDetailPage';
import { TenantRbacPage } from './features/tenant/TenantRbacPage';
import { TenantSettingsPage } from './features/tenant/TenantSettingsPage';
import { PlatformUsersPage } from './features/users/PlatformUsersPage';
import { AuthProvider, useAuth } from './shared/auth/AuthContext';
import { TenantAuthProvider, useTenantAuth } from './shared/auth/TenantAuthContext';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const SuperAdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <AppShell>{children}</AppShell>;
};

const TenantProtectedRoute: React.FC<{ children: React.ReactNode; bare?: boolean }> = ({ children, bare }) => {
  const { user, loading } = useTenantAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return bare ? <>{children}</> : <TenantAppShell>{children}</TenantAppShell>;
};

export function App() {
  return (
    <MotionConfig reducedMotion="never">
      <ConfigProvider
        theme={bblearnTheme}
        select={{
          suffixIcon: <CaretDownOutlined style={{ fontSize: 12, color: '#475569' }} />,
        }}
      >
        <NotifyContainer />
        <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TenantAuthProvider>
            <BrowserRouter>
              <PageTransitionLoader />
              <Routes>
                {/* Tenant / School Auth & Workspace */}
                <Route path="/login" element={<TenantLoginPage />} />
                <Route
                  path="/app"
                  element={
                    <TenantProtectedRoute>
                      <TenantDashboardPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/branches"
                  element={
                    <TenantProtectedRoute>
                      <TenantBranchesPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/roles"
                  element={
                    <TenantProtectedRoute>
                      <TenantRbacPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/settings"
                  element={
                    <TenantProtectedRoute>
                      <TenantSettingsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/form-builder"
                  element={
                    <TenantProtectedRoute>
                      <TenantFormBuilderPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/form-preview/:category"
                  element={
                    <TenantProtectedRoute bare>
                      <TenantFormPdfPreviewPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/students"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonsPage defaultCategory="student" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/students/create"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonCreatePage category="student" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/students/:personId/edit"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonCreatePage category="student" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/students/:personId"
                  element={
                    <TenantProtectedRoute>
                      <TenantStudentDetailPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/instructors"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonsPage defaultCategory="instructor" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/instructors/create"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonCreatePage category="instructor" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/instructors/:personId/edit"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonCreatePage category="instructor" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/instructors/:personId"
                  element={
                    <TenantProtectedRoute>
                      <TenantInstructorDetailPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/staff"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonsPage defaultCategory="staff" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/staff/create"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonCreatePage category="staff" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/staff/:personId/edit"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonCreatePage category="staff" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/id-cards"
                  element={
                    <TenantProtectedRoute>
                      <TenantIdCardsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/id-cards/settings"
                  element={
                    <TenantProtectedRoute>
                      <TenantIdCardSettingsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/certificates"
                  element={
                    <TenantProtectedRoute>
                      <TenantCertificatesPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/certificates/issuance"
                  element={
                    <TenantProtectedRoute>
                      <TenantCertificateIssuancePage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/certificates/settings"
                  element={
                    <TenantProtectedRoute>
                      <TenantCertificateSettingsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/admissions"
                  element={
                    <TenantProtectedRoute>
                      <TenantAdmissionsPage defaultTab="admissions" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/admissions/create"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonCreatePage category="student" isAdmission />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/admissions/new"
                  element={
                    <TenantProtectedRoute>
                      <TenantPersonCreatePage category="student" isAdmission />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/programs"
                  element={
                    <TenantProtectedRoute>
                      <TenantAdmissionsPage defaultTab="programs" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/academics"
                  element={
                    <TenantProtectedRoute>
                      <TenantAcademicsPage defaultTab="sessions" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/intakes"
                  element={
                    <TenantProtectedRoute>
                      <TenantAcademicsPage defaultTab="intakes" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/batches"
                  element={
                    <TenantProtectedRoute>
                      <TenantAcademicsPage defaultTab="batches" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/shifts"
                  element={
                    <TenantProtectedRoute>
                      <TenantAcademicsPage defaultTab="sections" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/academic-sessions"
                  element={
                    <TenantProtectedRoute>
                      <TenantAcademicsPage defaultTab="sessions" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/courses"
                  element={
                    <TenantProtectedRoute>
                      <TenantAcademicsPage defaultTab="courses" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/semesters"
                  element={
                    <TenantProtectedRoute>
                      <TenantAcademicsPage defaultTab="semesters" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/sections"
                  element={
                    <TenantProtectedRoute>
                      <TenantAcademicsPage defaultTab="sections" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/attendance"
                  element={
                    <TenantProtectedRoute>
                      <TenantAttendancePage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/attendance/students"
                  element={
                    <TenantProtectedRoute>
                      <TenantAttendancePage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/attendance/teachers"
                  element={
                    <TenantProtectedRoute>
                      <TenantTeacherAttendancePage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/attendance/staff"
                  element={
                    <TenantProtectedRoute>
                      <TenantStaffAttendancePage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/attendance/reports"
                  element={
                    <TenantProtectedRoute>
                      <TenantAttendanceReportsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/attendance/settings"
                  element={
                    <TenantProtectedRoute>
                      <TenantAttendanceSettingsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/notices"
                  element={
                    <TenantProtectedRoute>
                      <TenantNoticesPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/reports"
                  element={
                    <TenantProtectedRoute>
                      <TenantReportsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/exams"
                  element={
                    <TenantProtectedRoute>
                      <TenantExamsPage defaultTab="exams" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/exam-offerings"
                  element={
                    <TenantProtectedRoute>
                      <TenantExamOfferingsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/exam-marks-setup"
                  element={
                    <TenantProtectedRoute>
                      <TenantExamMarksSetupPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/exam-marks"
                  element={
                    <TenantProtectedRoute>
                      <TenantExamsPage defaultTab="marks" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/exam-mark-slips"
                  element={
                    <TenantProtectedRoute>
                      <TenantExamMarkSlipsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/exam-mark-ledger"
                  element={
                    <TenantProtectedRoute>
                      <TenantExamMarkLedgerPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/exam-admit-cards"
                  element={
                    <TenantProtectedRoute>
                      <TenantExamAdmitCardsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/exam-grade-sheet-settings"
                  element={
                    <TenantProtectedRoute>
                      <TenantGradeSheetSettingsPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/assessment-schemes"
                  element={
                    <TenantProtectedRoute>
                      <TenantExamSchemesPage mode="assessment" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/grading-schemes"
                  element={
                    <TenantProtectedRoute>
                      <TenantExamSchemesPage mode="grading" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/grading-scales"
                  element={
                    <TenantProtectedRoute>
                      <TenantExamsPage defaultTab="scales" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/fee-types"
                  element={
                    <TenantProtectedRoute>
                      <TenantFeesPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/finance"
                  element={
                    <TenantProtectedRoute>
                      <TenantFeesPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/fees"
                  element={
                    <TenantProtectedRoute>
                      <TenantFeesPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/invoices"
                  element={
                    <TenantProtectedRoute>
                      <TenantFeesPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/scholarships"
                  element={
                    <TenantProtectedRoute>
                      <TenantFeesPage defaultTab="assignments" />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/module/:moduleKey"
                  element={
                    <TenantProtectedRoute>
                      <TenantModulePlaceholderPage />
                    </TenantProtectedRoute>
                  }
                />
                <Route
                  path="/app/audit-logs"
                  element={
                    <TenantProtectedRoute>
                      <TenantAuditLogsPage />
                    </TenantProtectedRoute>
                  }
                />

                {/* Super Admin Control Panel Auth & Workspace */}
                <Route path="/super-admin/login" element={<Navigate to="/login" replace />} />
                <Route
                  path="/super-admin"
                  element={
                    <SuperAdminLayout>
                      <DashboardPage />
                    </SuperAdminLayout>
                  }
                />
                <Route
                  path="/super-admin/institutions"
                  element={
                    <SuperAdminLayout>
                      <InstitutionsPage />
                    </SuperAdminLayout>
                  }
                />
                <Route
                  path="/super-admin/institution-types"
                  element={
                    <SuperAdminLayout>
                      <InstitutionTypesPage />
                    </SuperAdminLayout>
                  }
                />
                <Route
                  path="/super-admin/databases"
                  element={
                    <SuperAdminLayout>
                      <TenantDatabasesPage />
                    </SuperAdminLayout>
                  }
                />
                <Route
                  path="/super-admin/modules"
                  element={
                    <SuperAdminLayout>
                      <ModulesPlansPage />
                    </SuperAdminLayout>
                  }
                />
                <Route
                  path="/super-admin/subscriptions"
                  element={
                    <SuperAdminLayout>
                      <SubscriptionsPage />
                    </SuperAdminLayout>
                  }
                />
                <Route
                  path="/super-admin/users"
                  element={
                    <SuperAdminLayout>
                      <PlatformUsersPage />
                    </SuperAdminLayout>
                  }
                />
                <Route
                  path="/super-admin/regions"
                  element={
                    <SuperAdminLayout>
                      <RegionsPage />
                    </SuperAdminLayout>
                  }
                />
                <Route
                  path="/super-admin/system"
                  element={
                    <SuperAdminLayout>
                      <SystemMaintenancePage />
                    </SuperAdminLayout>
                  }
                />
                <Route
                  path="/super-admin/settings"
                  element={
                    <SuperAdminLayout>
                      <PlatformSettingsPage />
                    </SuperAdminLayout>
                  }
                />
                <Route
                  path="/super-admin/logs"
                  element={
                    <SuperAdminLayout>
                      <LogsPage />
                    </SuperAdminLayout>
                  }
                />

                <Route path="*" element={<Navigate to="/super-admin" replace />} />
              </Routes>
            </BrowserRouter>
          </TenantAuthProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ConfigProvider>
  </MotionConfig>
  );
}

export default App;
