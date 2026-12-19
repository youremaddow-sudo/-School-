import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  GraduationCap,
  Home,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Receipt,
  Search,
  SlidersHorizontal,
  Table2,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  X,
  AlertCircle,
} from 'lucide-react';
import { getRoleHomePage, useErp } from '../context/ErpContext';
import { FATUGA_LOGO_URL } from '../data/seedData';
import { AppPage, ErpRole, LanguageCode } from '../types/erp';

interface NavItem {
  id: AppPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: ErpRole[];
  badge?: number;
}

const ROLE_LABELS: Record<ErpRole, string> = {
  admin: 'School Admin',
  teacher: 'Teacher',
  finance: 'Finance Officer',
  student: 'Student / Parent',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    currentPage,
    setCurrentPage,
    role,
    userProfile,
    language,
    setLanguage,
    academicTerm,
    setAcademicTerm,
    globalSearch,
    setGlobalSearch,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    applications,
    toast,
    clearToast,
    isSyncing,
    saveStatus,
    saveError,
    lastSyncedAt,
    syncNowToCloud,
    signOutFirebase,
    setSelectedStudentId,
    setSelectedReceiptId,
    classes,
    students,
    staff,
    receipts,
    deletedClasses,
    deletedStudents,
    deletedGradeSheets,
    deletedPayments,
    deletedStaff,
  } = useErp();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const assignedClassName = userProfile?.classId
    ? classes.find((c) => c.id === userProfile.classId)?.name || userProfile.subLabel || userProfile.classId
    : undefined;

  // Global search strictly scoped by role
  const searchHits = React.useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q || role === 'student') return [];
    const hits: { id: string; title: string; sub: string; onSelect: () => void }[] = [];

    if (role === 'admin' || role === 'teacher') {
      const stuPool =
        role === 'teacher' && userProfile?.classId
          ? students.filter((s) => (s.classId || '') === userProfile.classId)
          : students;
      stuPool
        .filter((s) => s.fullName.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((s) =>
          hits.push({
            id: s.id,
            title: s.fullName,
            sub: `Student · ${s.grade} · ${s.studentCode}`,
            onSelect: () => {
              setSelectedStudentId(s.id);
              setCurrentPage('profile');
              setGlobalSearch('');
            },
          })
        );
    }

    if (role === 'admin') {
      staff
        .filter((t) => t.fullName.toLowerCase().includes(q) || t.role.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((t) =>
          hits.push({
            id: t.id,
            title: t.fullName,
            sub: `Staff · ${t.role}`,
            onSelect: () => {
              setCurrentPage('staff');
              setGlobalSearch('');
            },
          })
        );
    }

    if (role === 'admin' || role === 'finance') {
      receipts
        .filter((r) => r.receiptNo.toLowerCase().includes(q) || r.studentName.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((r) =>
          hits.push({
            id: r.id,
            title: r.receiptNo,
            sub: `Receipt · ${r.studentName} · ${r.grade} · ETB ${r.amount.toLocaleString()}`,
            onSelect: () => {
              setSelectedReceiptId(r.id);
              setCurrentPage('fees');
              setGlobalSearch('');
            },
          })
        );
    }

    return hits.slice(0, 7);
  }, [
    globalSearch,
    receipts,
    role,
    setCurrentPage,
    setGlobalSearch,
    setSelectedReceiptId,
    setSelectedStudentId,
    staff,
    students,
    userProfile?.classId,
  ]);

  const pendingAdmissionsCount =
    role === 'admin'
      ? applications.filter((a) => a.status === 'New' || a.status === 'Under Review').length
      : 0;

  const recycleBinCount =
    role === 'admin'
      ? deletedClasses.length +
        deletedStudents.length +
        deletedGradeSheets.length +
        deletedPayments.length +
        deletedStaff.length
      : 0;

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      roles: ['admin'],
    },
    {
      id: 'teacher_home',
      label: 'My Home & Timetable',
      icon: Home,
      roles: ['teacher'],
    },
    {
      id: 'student_portal',
      label: 'My Student Portal',
      icon: GraduationCap,
      roles: ['student'],
    },
    {
      id: 'classes',
      label: 'Classes',
      icon: BookOpen,
      roles: ['admin'],
    },
    {
      id: 'admissions',
      label: 'Admissions',
      icon: UserPlus,
      roles: ['admin'],
      badge: pendingAdmissionsCount,
    },
    {
      id: 'students',
      label: role === 'teacher' ? 'My Class Students' : 'Students',
      icon: Users,
      roles: ['admin', 'teacher'],
    },
    {
      id: 'profile',
      label: 'Student Profile',
      icon: GraduationCap,
      roles: ['admin'],
    },
    {
      id: 'timetable',
      label: 'Timetable',
      icon: CalendarDays,
      roles: ['admin'],
    },
    {
      id: 'attendance',
      label: 'Attendance',
      icon: ClipboardCheck,
      roles: ['admin', 'teacher'],
    },
    {
      id: 'gradebook',
      label: 'Exams & Gradebook',
      icon: Table2,
      roles: ['admin', 'teacher'],
    },
    {
      id: 'fees',
      label: 'Fees & Payments',
      icon: Wallet,
      roles: ['admin', 'finance'],
    },
    {
      id: 'expenses',
      label: 'Expenses & Closing',
      icon: Receipt,
      roles: ['admin', 'finance'],
    },
    {
      id: 'staff',
      label: 'Staff & HR',
      icon: Briefcase,
      roles: ['admin'],
    },
    {
      id: 'accounts',
      label: 'Accounts & Logins',
      icon: KeyRound,
      roles: ['admin'],
    },
    {
      id: 'recycle_bin',
      label: 'Recycle Bin',
      icon: Trash2,
      roles: ['admin'],
      badge: recycleBinCount,
    },
    {
      id: 'reports',
      label:
        role === 'finance'
          ? 'Financial Reports'
          : role === 'teacher'
          ? 'Class Reports'
          : 'Reports & Settings',
      icon: SlidersHorizontal,
      roles: ['admin', 'finance', 'teacher'],
    },
  ];

  const visibleNav = navItems.filter((item) => item.roles.includes(role));
  const unreadCount = role === 'admin' ? notifications.filter((n) => !n.read).length : 0;

  const displayName = userProfile?.displayName || 'Fatuga User';
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleNavigate = (page: AppPage) => {
    setCurrentPage(page);
    setMobileNavOpen(false);
    setNotifOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#FAF8F4] text-[#142320] font-body">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Executive Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-white border-r border-[#E8E3D9] flex flex-col justify-between transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-4 flex flex-col gap-5 overflow-y-auto">
          <div className="flex items-center justify-between px-2 py-1">
            <button
              type="button"
              onClick={() => handleNavigate(getRoleHomePage(role))}
              className="flex items-center gap-3 text-left cursor-pointer"
            >
              <img
                src={FATUGA_LOGO_URL}
                alt="Fatuga School"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded object-cover border border-[#E8E3D9]"
              />
              <div>
                <p className="font-headline text-headline-sm text-[#0B3B36] leading-tight">Fatuga School</p>
                <p className="font-body text-body-sm text-[#667370]">
                  {ROLE_LABELS[role]}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1 text-[#667370]"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="flex flex-col gap-1" aria-label="Main navigation">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`flex items-center justify-between px-3 py-2 rounded font-label text-label-lg transition-colors cursor-pointer text-left ${
                    active
                      ? 'bg-[#0B3B36] text-white'
                      : 'text-[#556360] hover:bg-[#FAF8F4] hover:text-[#0B3B36]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E6C96A]' : ''}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                        active ? 'bg-[#C9A227] text-[#0B3B36]' : 'bg-[#F6EFE0] text-[#7A5C0A]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#E8E3D9] flex flex-col gap-2 bg-white">
          <div className="px-3 py-2 rounded bg-[#FAF8F4] border border-[#E8E3D9]">
            <p className="font-label text-label-sm text-[#0B3B36] uppercase tracking-wider">
              {ROLE_LABELS[role]}
            </p>
            {assignedClassName && (
              <p className="text-[12px] text-[#0F766E] font-medium mt-0.5">
                Class: {assignedClassName}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => void signOutFirebase()}
            className="flex items-center gap-2 px-3 py-2 rounded text-body-sm text-[#667370] hover:bg-[#FAF8F4] hover:text-[#DC2626] font-label text-label-md cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Calm Executive Top Bar */}
        <header className="h-16 bg-white/95 backdrop-blur border-b border-[#E8E3D9] px-4 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded border border-[#E8E3D9] text-[#0B3B36]"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {role !== 'student' ? (
              <div className="relative w-56 sm:w-80">
                <Search className="w-4 h-4 text-[#667370] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder={
                    role === 'finance'
                      ? 'Search receipts or student fees...'
                      : role === 'teacher'
                      ? 'Search students in your class...'
                      : 'Search students, receipts, teachers...'
                  }
                  className="w-full pl-9 pr-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] text-body-md text-[#142320] placeholder:text-[#667370] focus:outline-none focus:border-[#0B3B36]"
                />
                {searchHits.length > 0 && (
                  <div className="absolute left-0 right-0 mt-1.5 bg-white rounded-md border border-[#E8E3D9] shadow-lg z-50 divide-y divide-[#E8E3D9] overflow-hidden">
                    {searchHits.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        onClick={hit.onSelect}
                        className="w-full text-left px-3.5 py-2 hover:bg-[#FAF8F4] cursor-pointer"
                      >
                        <p className="font-label text-label-md text-[#0B3B36]">{hit.title}</p>
                        <p className="text-[11px] text-[#667370]">{hit.sub}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="font-label text-label-md text-[#0B3B36]">
                Read-Only Student / Parent Portal
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Live Auto-Save Status Indicator */}
            {saveStatus !== 'idle' && (
              <div
                title={saveError || undefined}
                className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-sm border ${
                  saveStatus === 'saving'
                    ? 'border-[#C9A227]/40 bg-[#FEF3C7] text-[#7A5C0A]'
                    : saveStatus === 'error'
                    ? 'border-[#DC2626]/30 bg-[#FEE2E2] text-[#7F1D1D]'
                    : 'border-[#0B3B36]/20 bg-[#ECFDF5] text-[#0B3B36]'
                }`}
              >
                {saveStatus === 'saving' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {saveStatus === 'saved' && <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E]" />}
                {saveStatus === 'error' && <AlertCircle className="w-3.5 h-3.5 text-[#DC2626]" />}
                <span>
                  {saveStatus === 'saving'
                    ? 'Saving...'
                    : saveStatus === 'saved'
                    ? 'Saved'
                    : 'Save failed'}
                </span>
              </div>
            )}

            {/* Admin Cloud Sync Button */}
            {role === 'admin' && (
              <button
                type="button"
                onClick={() => void syncNowToCloud()}
                disabled={isSyncing}
                title={lastSyncedAt ? `Last synced at ${lastSyncedAt}` : 'Push current school records to cloud'}
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#0B3B36]/20 bg-[#ECFDF5] text-[#0B3B36] font-label text-label-sm hover:bg-[#D1FAE5] cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>{isSyncing ? 'Syncing...' : lastSyncedAt ? `Synced ${lastSyncedAt}` : 'Sync Cloud'}</span>
              </button>
            )}

            <select
              aria-label="Academic Year and Term"
              value={academicTerm}
              onChange={(e) => setAcademicTerm(e.target.value)}
              className="hidden sm:block px-3 py-1.5 rounded border border-[#E8E3D9] bg-white text-label-md text-[#142320] focus:outline-none focus:border-[#0B3B36]"
            >
              <option value="2026/27 (2019 EC) · Term 2">2026/27 (2019 EC) · Term 2</option>
              <option value="2026/27 (2019 EC) · Term 1">2026/27 (2019 EC) · Term 1</option>
            </select>

            <select
              aria-label="Language switcher"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="px-2.5 py-1.5 rounded border border-[#E8E3D9] bg-white text-label-md text-[#142320] focus:outline-none focus:border-[#0B3B36]"
            >
              <option value="en">English</option>
              <option value="so">Soomaali</option>
              <option value="am">አማርኛ</option>
              <option value="ar">العربية</option>
            </select>

            {/* Notifications (Admin only to avoid leaking alerts across roles) */}
            {role === 'admin' && (
              <div className="relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative w-9 h-9 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] flex items-center justify-center text-[#556360] cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#C9A227] text-[#0B3B36] font-semibold text-[11px] flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white rounded-md border border-[#E8E3D9] shadow-lg z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[#E8E3D9] flex items-center justify-between bg-[#FAF8F4]">
                      <span className="font-headline text-headline-sm text-[#0B3B36]">School Alerts</span>
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="font-label text-label-sm text-[#0F766E] hover:underline cursor-pointer"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="divide-y divide-[#E8E3D9] max-h-80 overflow-y-auto">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            handleNavigate(n.targetPage);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-[#FAF8F4] transition-colors cursor-pointer ${
                            n.read ? 'opacity-65' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-label text-label-md text-[#0B3B36]">{n.title}</span>
                            <span className="font-body text-[11px] text-[#667370]">{n.time}</span>
                          </div>
                          <p className="font-body text-body-sm text-[#556360] mt-0.5">{n.detail}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-2.5 pl-3 border-l border-[#E8E3D9]">
              <div className="w-8 h-8 rounded-full bg-[#0B3B36] text-[#E6C96A] flex items-center justify-center font-label text-label-md border border-[#C9A227]/40 shrink-0">
                {initials || 'FS'}
              </div>
              <div className="hidden xl:block">
                <p className="font-label text-label-md text-[#142320] leading-tight">{displayName}</p>
                <p className="font-body text-body-sm text-[#667370] leading-tight">
                  {ROLE_LABELS[role]}
                  {assignedClassName ? ` · ${assignedClassName}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signOutFirebase()}
                aria-label="Log Out"
                title="Log Out"
                className="ml-1 inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded border border-[#E8E3D9] bg-white text-[#142320] hover:border-[#DC2626] hover:bg-[#FEE2E2]/50 hover:text-[#B91C1C] transition-colors font-label text-label-md cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Global Toast Feedback Banner */}
        {toast && (
          <div className="px-4 lg:px-8 pt-4 no-print">
            <div
              className={`max-w-[1320px] mx-auto px-4 py-2.5 rounded border flex items-center justify-between gap-3 text-body-sm animate-fade ${
                toast.tone === 'error'
                  ? 'border-[#DC2626]/30 bg-[#FEE2E2] text-[#7F1D1D]'
                  : toast.tone === 'warning'
                  ? 'border-[#D97706]/30 bg-[#FEF3C7] text-[#472A00]'
                  : 'border-[#0B3B36]/20 bg-[#ECFDF5] text-[#0B3B36]'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{toast.message}</span>
              </div>
              <button type="button" onClick={clearToast} className="font-label text-label-sm cursor-pointer">
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 lg:p-8 max-w-[1360px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
