/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { canRoleAccessPage, ErpProvider, getRoleHomePage, useErp } from './context/ErpContext';
import { AccountsLoginsPage } from './pages/AccountsLoginsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdmissionsPage } from './pages/AdmissionsPage';
import { AttendancePage } from './pages/AttendancePage';
import { ClassesManagementPage } from './pages/ClassesManagementPage';
import { ClassesTimetablePage } from './pages/ClassesTimetablePage';
import { ExamsGradebookPage } from './pages/ExamsGradebookPage';
import { ExpensesClosingPage } from './pages/ExpensesClosingPage';
import { FeesPaymentsPage } from './pages/FeesPaymentsPage';
import { LoginPage } from './pages/LoginPage';
import { RecycleBinPage } from './pages/RecycleBinPage';
import { ReportsSettingsPage } from './pages/ReportsSettingsPage';
import { StaffHrPage } from './pages/StaffHrPage';
import { StudentPortalPage } from './pages/StudentPortalPage';
import { StudentProfilePage } from './pages/StudentProfilePage';
import { StudentsListPage } from './pages/StudentsListPage';
import { TeacherHomePage } from './pages/TeacherHomePage';

function ErpRouter() {
  const { currentPage, userProfile, authReady } = useErp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-[#0B3B36]">
          <div className="w-8 h-8 rounded-full border-2 border-[#0B3B36] border-t-transparent animate-spin" />
          <p className="font-label text-label-md">Verifying Fatuga School session...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated or disabled users always land on Login
  if (!userProfile || userProfile.status === 'Disabled' || currentPage === 'login') {
    return <LoginPage />;
  }

  // Enforce strict role-based route guard (UI defense-in-depth alongside Firestore rules)
  const effectivePage = canRoleAccessPage(userProfile.role, currentPage)
    ? currentPage
    : getRoleHomePage(userProfile.role);

  let screen: React.ReactNode;
  switch (effectivePage) {
    case 'dashboard':
      screen = <AdminDashboardPage />;
      break;
    case 'teacher_home':
      screen = <TeacherHomePage />;
      break;
    case 'student_portal':
      screen = <StudentPortalPage />;
      break;
    case 'classes':
      screen = <ClassesManagementPage />;
      break;
    case 'admissions':
      screen = <AdmissionsPage />;
      break;
    case 'students':
      screen = <StudentsListPage />;
      break;
    case 'profile':
      screen = <StudentProfilePage />;
      break;
    case 'timetable':
      screen = <ClassesTimetablePage />;
      break;
    case 'attendance':
      screen = <AttendancePage />;
      break;
    case 'gradebook':
      screen = <ExamsGradebookPage />;
      break;
    case 'fees':
      screen = <FeesPaymentsPage />;
      break;
    case 'expenses':
      screen = <ExpensesClosingPage />;
      break;
    case 'staff':
      screen = <StaffHrPage />;
      break;
    case 'reports':
      screen = <ReportsSettingsPage />;
      break;
    case 'accounts':
      screen = <AccountsLoginsPage />;
      break;
    case 'recycle_bin':
      screen = <RecycleBinPage />;
      break;
    default:
      screen = <LoginPage />;
  }

  return <AppShell>{screen}</AppShell>;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ErpProvider>
        <ErpRouter />
      </ErpProvider>
    </ErrorBoundary>
  );
}
