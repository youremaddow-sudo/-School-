import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  auth,
  collection,
  createUserWithEmailAndPassword,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getSecondaryAuth,
  googleProvider,
  limit,
  onAuthStateChanged,
  query,
  serverTimestamp,
  setDoc,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateDoc,
  usernameToEmail,
  where,
} from '../firebase';
import {
  AdmissionApplication,
  AnnouncementItem,
  AppPage,
  AttendanceCorrection,
  AttendanceRecord,
  AuditLogItem,
  CashTransaction,
  ErpRole,
  ExpenseItem,
  FeeLedgerItem,
  FeeReceipt,
  GradebookSheet,
  LanguageCode,
  LeaveRequest,
  NotificationItem,
  PeriodDef,
  PortalAccount,
  PublishedMarkRecord,
  SCHOOL_CLASS_OPTIONS,
  SalaryItem,
  SchoolSettings,
  StaffMember,
  StudentColumnDef,
  StudentRecord,
  StudentSheet,
  TimetableSlot,
  toClassId,
  UserProfile,
} from '../types/erp';
import {
  INITIAL_APPLICATIONS,
  INITIAL_ATTENDANCE,
  INITIAL_ATTENDANCE_CORRECTIONS,
  INITIAL_AUDIT_LOGS,
  INITIAL_EXPENSES,
  INITIAL_FEE_LEDGER,
  INITIAL_GRADEBOOK_SHEETS,
  INITIAL_LEAVE_REQUESTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PERIODS,
  INITIAL_PORTAL_ACCOUNTS,
  INITIAL_RECEIPTS,
  INITIAL_SALARIES,
  INITIAL_SETTINGS,
  INITIAL_STAFF,
  INITIAL_STUDENT_COLUMNS,
  INITIAL_STUDENT_SHEETS,
  INITIAL_STUDENTS,
  INITIAL_TIMETABLE_SLOTS,
  INITIAL_TRANSACTIONS,
  LANGUAGE_COPY,
} from '../data/seedData';

export function getRoleHomePage(role: ErpRole): AppPage {
  switch (role) {
    case 'admin':
      return 'dashboard';
    case 'teacher':
      return 'teacher_home';
    case 'finance':
      return 'fees';
    case 'student':
      return 'student_portal';
  }
}

export function canRoleAccessPage(role: ErpRole, page: AppPage): boolean {
  if (page === 'login') return true;
  if (role === 'admin') return true;
  if (role === 'teacher') {
    return ['teacher_home', 'students', 'attendance', 'gradebook', 'reports', 'profile'].includes(page);
  }
  if (role === 'finance') {
    return ['fees', 'expenses', 'reports'].includes(page);
  }
  if (role === 'student') {
    return page === 'student_portal';
  }
  return false;
}

function cleanId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || `id_${Date.now()}`;
}

function generateSixDigits(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function scoreToLetter(val: string): string {
  const num = Number(val);
  if (val === '' || isNaN(num)) return val || '—';
  if (num >= 90) return 'A';
  if (num >= 80) return 'B';
  if (num >= 65) return 'C';
  if (num >= 50) return 'D';
  return 'F';
}

interface CreatePortalAccountInput {
  fullName: string;
  roleType: 'teacher' | 'finance' | 'student';
  username: string;
  password: string;
  classId?: string;
  studentId?: string;
  subLabel: string;
}

interface ErpContextValue {
  // Navigation & Authenticated Identity
  currentPage: AppPage;
  setCurrentPage: (page: AppPage) => void;
  role: ErpRole;
  userProfile: UserProfile | null;
  authError: string | null;
  clearAuthError: () => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  academicTerm: string;
  setAcademicTerm: (term: string) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  selectedStudentId: string;
  setSelectedStudentId: (id: string) => void;
  parentChildId: string;
  setParentChildId: (id: string) => void;
  selectedReceiptId: string;
  setSelectedReceiptId: (id: string) => void;

  // Firebase Auth & Sync
  firebaseUser: User | null;
  authReady: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  signInAdminWithGoogle: () => Promise<{ ok: boolean; error?: string; claimed?: boolean }>;
  signInWithSixDigit: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signOutFirebase: () => Promise<void>;
  syncNowToCloud: () => Promise<void>;

  // Toast & Notifications
  toast: { message: string; tone?: 'success' | 'warning' | 'error' } | null;
  showToast: (message: string, tone?: 'success' | 'warning' | 'error') => void;
  clearToast: () => void;
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Announcements & Published Marks
  announcements: AnnouncementItem[];
  postAnnouncement: (params: {
    title: string;
    message: string;
    audience: AnnouncementItem['audience'];
    classId?: string;
  }) => Promise<boolean>;
  publishedMarks: PublishedMarkRecord[];

  // Core ERP Data
  students: StudentRecord[];
  setStudents: React.Dispatch<React.SetStateAction<StudentRecord[]>>;
  saveStudentToCloud: (student: StudentRecord) => Promise<void>;
  removeStudent: (studentId: string) => Promise<void>;
  studentSheets: StudentSheet[];
  setStudentSheets: React.Dispatch<React.SetStateAction<StudentSheet[]>>;
  studentColumns: StudentColumnDef[];
  setStudentColumns: React.Dispatch<React.SetStateAction<StudentColumnDef[]>>;

  applications: AdmissionApplication[];
  setApplications: React.Dispatch<React.SetStateAction<AdmissionApplication[]>>;
  enrollApplication: (appId: string, grade: string, shift: 'Morning' | 'Afternoon') => void;

  periods: PeriodDef[];
  setPeriods: React.Dispatch<React.SetStateAction<PeriodDef[]>>;
  timetableSlots: TimetableSlot[];
  setTimetableSlots: React.Dispatch<React.SetStateAction<TimetableSlot[]>>;
  saveTimetableSlotToCloud: (slot: TimetableSlot) => Promise<void>;
  deleteTimetableSlotFromCloud: (slotId: string) => Promise<void>;

  attendanceRecords: AttendanceRecord[];
  setAttendanceRecords: React.Dispatch<React.SetStateAction<AttendanceRecord[]>>;
  saveAttendanceToCloud: (record: AttendanceRecord) => Promise<void>;
  attendanceCorrections: AttendanceCorrection[];
  setAttendanceCorrections: React.Dispatch<React.SetStateAction<AttendanceCorrection[]>>;

  gradebookSheets: GradebookSheet[];
  setGradebookSheets: React.Dispatch<React.SetStateAction<GradebookSheet[]>>;
  saveGradeSheetToCloud: (sheet: GradebookSheet) => Promise<void>;

  feeLedger: FeeLedgerItem[];
  setFeeLedger: React.Dispatch<React.SetStateAction<FeeLedgerItem[]>>;
  receipts: FeeReceipt[];
  setReceipts: React.Dispatch<React.SetStateAction<FeeReceipt[]>>;
  recordFeePayment: (params: {
    studentId: string;
    amount: number;
    method: string;
    reference: string;
    note?: string;
  }) => FeeReceipt | null;

  openingCashBalance: number;
  availableCashBalance: number;
  salaries: SalaryItem[];
  setSalaries: React.Dispatch<React.SetStateAction<SalaryItem[]>>;
  paySalary: (salaryId: string) => boolean;
  payAllPendingSalaries: () => number;

  expenses: ExpenseItem[];
  setExpenses: React.Dispatch<React.SetStateAction<ExpenseItem[]>>;
  createExpense: (exp: Omit<ExpenseItem, 'id' | 'status'>) => void;
  approveExpense: (expenseId: string) => boolean;

  transactions: CashTransaction[];
  setTransactions: React.Dispatch<React.SetStateAction<CashTransaction[]>>;
  cashierClosedToday: boolean;
  closeCashierRegister: (countedCash: number, notes: string) => void;

  staff: StaffMember[];
  setStaff: React.Dispatch<React.SetStateAction<StaffMember[]>>;
  leaveRequests: LeaveRequest[];
  setLeaveRequests: React.Dispatch<React.SetStateAction<LeaveRequest[]>>;
  addStaffMember: (member: Omit<StaffMember, 'id'>) => void;

  portalAccounts: PortalAccount[];
  setPortalAccounts: React.Dispatch<React.SetStateAction<PortalAccount[]>>;
  createPortalAccount: (input: CreatePortalAccountInput) => Promise<{ ok: boolean; error?: string; account?: PortalAccount }>;
  togglePortalAccountStatus: (acc: PortalAccount) => Promise<void>;
  assignPortalAccountClass: (acc: PortalAccount, classId: string) => Promise<void>;
  updatePortalAccountUsername: (acc: PortalAccount, username: string) => Promise<void>;
  updatePortalAccountResetNote: (acc: PortalAccount, note: string) => Promise<void>;

  settings: SchoolSettings;
  setSettings: React.Dispatch<React.SetStateAction<SchoolSettings>>;
  auditLogs: AuditLogItem[];
  addAuditLog: (action: string, module: string) => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

const INITIAL_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    title: 'Term 2 Mid-Term Results Published',
    message: 'Grade 10-A Term 2 Mid-Term marks are now published. Students can review them on their portal.',
    audience: 'students',
    classId: 'grade-10-a',
    createdBy: 'School Admin',
    createdAt: '17 Dec 2026',
  },
  {
    id: 'ann-2',
    title: 'Teacher Attendance Deadline',
    message: 'Please complete daily attendance registers before 09:00 AM every school day.',
    audience: 'teachers',
    createdBy: 'School Admin',
    createdAt: '16 Dec 2026',
  },
  {
    id: 'ann-3',
    title: 'Term 2 Fee Reminder',
    message: 'All outstanding balances should be reconciled at the Bursar Office before 25 Dec.',
    audience: 'all',
    createdBy: 'School Admin',
    createdAt: '15 Dec 2026',
  },
];

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [currentPage, setCurrentPageRaw] = useState<AppPage>('login');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [language, setLanguageState] = useState<LanguageCode>('en');
  const [academicTerm, setAcademicTerm] = useState<string>('2026/27 (2019 EC) · Term 2');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('stu-halima');
  const [parentChildId, setParentChildId] = useState<string>('stu-halima');
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>('rcp-1');

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const authFlowBusyRef = useRef<boolean>(false);

  const [toast, setToast] = useState<{ message: string; tone?: 'success' | 'warning' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(INITIAL_ANNOUNCEMENTS);
  const [publishedMarks, setPublishedMarks] = useState<PublishedMarkRecord[]>([]);

  const [students, setStudents] = useState<StudentRecord[]>(INITIAL_STUDENTS);
  const [studentSheets, setStudentSheets] = useState<StudentSheet[]>(INITIAL_STUDENT_SHEETS);
  const [studentColumns, setStudentColumns] = useState<StudentColumnDef[]>(INITIAL_STUDENT_COLUMNS);
  const [applications, setApplications] = useState<AdmissionApplication[]>(INITIAL_APPLICATIONS);
  const [periods, setPeriods] = useState<PeriodDef[]>(INITIAL_PERIODS);
  const [timetableSlots, setTimetableSlots] = useState<TimetableSlot[]>(INITIAL_TIMETABLE_SLOTS);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [attendanceCorrections, setAttendanceCorrections] = useState<AttendanceCorrection[]>(
    INITIAL_ATTENDANCE_CORRECTIONS
  );
  const [gradebookSheets, setGradebookSheets] = useState<GradebookSheet[]>(INITIAL_GRADEBOOK_SHEETS);
  const [feeLedger, setFeeLedger] = useState<FeeLedgerItem[]>(INITIAL_FEE_LEDGER);
  const [receipts, setReceipts] = useState<FeeReceipt[]>(INITIAL_RECEIPTS);
  const [salaries, setSalaries] = useState<SalaryItem[]>(INITIAL_SALARIES);
  const [expenses, setExpenses] = useState<ExpenseItem[]>(INITIAL_EXPENSES);
  const [transactions, setTransactions] = useState<CashTransaction[]>(INITIAL_TRANSACTIONS);
  const [cashierClosedToday, setCashierClosedToday] = useState<boolean>(false);
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(INITIAL_LEAVE_REQUESTS);
  const [portalAccounts, setPortalAccounts] = useState<PortalAccount[]>(INITIAL_PORTAL_ACCOUNTS);
  const [settings, setSettings] = useState<SchoolSettings>(INITIAL_SETTINGS);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(INITIAL_AUDIT_LOGS);

  const role: ErpRole = userProfile?.role || 'student';

  const setCurrentPage = useCallback(
    (page: AppPage) => {
      if (page === 'login') {
        setCurrentPageRaw('login');
        return;
      }
      if (!userProfile) {
        setCurrentPageRaw('login');
        return;
      }
      if (!canRoleAccessPage(userProfile.role, page)) {
        setCurrentPageRaw(getRoleHomePage(userProfile.role));
        return;
      }
      setCurrentPageRaw(page);
    },
    [userProfile]
  );

  const showToast = useCallback((message: string, tone: 'success' | 'warning' | 'error' = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4200);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);
  const clearAuthError = useCallback(() => setAuthError(null), []);

  const setLanguage = useCallback((lang: LanguageCode) => {
    setLanguageState(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = LANGUAGE_COPY[lang].dir;
  }, []);

  const addAuditLog = useCallback(
    (action: string, module: string) => {
      const actor = userProfile?.displayName || 'Unknown User';
      const entry: AuditLogItem = {
        id: `aud-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' · Today',
        actor,
        action,
        module,
      };
      setAuditLogs((prev) => [entry, ...prev].slice(0, 60));
      if (firebaseUser && userProfile?.status === 'Active') {
        const id = cleanId(entry.id);
        void setDoc(doc(db, 'auditLogs', id), {
          id,
          actorUid: firebaseUser.uid,
          actor: actor.slice(0, 120),
          action: action.slice(0, 300),
          module: module.slice(0, 64),
          timestamp: entry.timestamp.slice(0, 60),
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
    },
    [firebaseUser, userProfile]
  );

  const openingCashBalance = 420000;
  const availableCashBalance = useMemo(() => {
    const paidIn = transactions.filter((t) => t.type === 'Inflow').reduce((sum, t) => sum + t.amount, 0);
    const paidOut = transactions.filter((t) => t.type === 'Outflow').reduce((sum, t) => sum + t.amount, 0);
    return openingCashBalance + paidIn - paidOut;
  }, [transactions]);

  // ------------------------------------------------------------------
  // Role-Scoped Firestore Data Loader (ONLY loads collections allowed by rules)
  // ------------------------------------------------------------------
  const loadRoleScopedData = useCallback(async (user: User, profile: UserProfile) => {
    try {
      setIsSyncing(true);
      const r = profile.role;

      if (r === 'admin') {
        // Admin loads everything needed for full ERP management
        const [
          stuSnap,
          attSnap,
          gbSnap,
          ttSnap,
          annSnap,
          accSnap,
          feeSnap,
          paySnap,
          expSnap,
          salSnap,
          txSnap,
        ] = await Promise.all([
          getDocs(query(collection(db, 'students'), limit(200))).catch(() => null),
          getDocs(query(collection(db, 'attendance'), limit(200))).catch(() => null),
          getDocs(query(collection(db, 'gradeSheets'), limit(50))).catch(() => null),
          getDocs(query(collection(db, 'timetable'), limit(200))).catch(() => null),
          getDocs(query(collection(db, 'announcements'), limit(50))).catch(() => null),
          getDocs(query(collection(db, 'portalAccounts'), limit(200))).catch(() => null),
          getDocs(query(collection(db, 'feeRecords'), limit(200))).catch(() => null),
          getDocs(query(collection(db, 'payments'), limit(100))).catch(() => null),
          getDocs(query(collection(db, 'expenses'), limit(100))).catch(() => null),
          getDocs(query(collection(db, 'salaries'), limit(100))).catch(() => null),
          getDocs(query(collection(db, 'transactions'), limit(100))).catch(() => null),
        ]);

        if (stuSnap && !stuSnap.empty) {
          setStudents(
            stuSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                studentCode: String(raw.studentCode || 'FTG-2026-0000'),
                fullName: String(raw.fullName || 'Student'),
                classId: String(raw.classId || toClassId(String(raw.grade || 'Grade 10-A'))),
                grade: String(raw.grade || 'Grade 10-A'),
                sheetId: String(raw.sheetId || `sheet-${toClassId(String(raw.grade || '10a'))}`),
                shift: raw.shift === 'Afternoon' ? 'Afternoon' : 'Morning',
                status: (raw.status as StudentRecord['status']) || 'Active',
                gender: raw.gender === 'Male' ? 'Male' : 'Female',
                dob: String(raw.dob || ''),
                guardianName: String(raw.guardianName || ''),
                guardianPhone: String(raw.guardianPhone || ''),
                guardianRelation: String(raw.guardianRelation || 'Guardian'),
                address: String(raw.address || ''),
                feeBalance: 0,
                attendancePct: Number(raw.attendancePct ?? 95),
                averageScore: Number(raw.averageScore ?? 85),
                customFields: (raw.customFields as Record<string, string>) || {},
                documents: [],
                history: [],
              };
            })
          );
        }
        if (attSnap && !attSnap.empty) {
          setAttendanceRecords(
            attSnap.docs.map((d) => {
              const raw = d.data();
              return {
                studentId: String(raw.studentId || d.id),
                studentCode: String(raw.studentCode || ''),
                fullName: String(raw.fullName || ''),
                classId: String(raw.classId || ''),
                grade: String(raw.grade || ''),
                marks: (raw.marks as AttendanceRecord['marks']) || {},
                meta: (raw.meta as AttendanceRecord['meta']) || {},
              };
            })
          );
        }
        if (gbSnap && !gbSnap.empty) {
          setGradebookSheets(
            gbSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                name: String(raw.name || 'Grade Sheet'),
                classId: String(raw.classId || ''),
                className: String(raw.className || 'Grade 10-A'),
                term: String(raw.term || 'Term 2 · 2026/27'),
                stage: (raw.stage as GradebookSheet['stage']) || 'Draft',
                subjects: (raw.subjects as GradebookSheet['subjects']) || [],
                rows: (raw.rows as GradebookSheet['rows']) || [],
              };
            })
          );
        }
        if (ttSnap && !ttSnap.empty) {
          setTimetableSlots(
            ttSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                day: String(raw.day || 'Mon'),
                periodId: String(raw.periodId || 'P1'),
                classId: String(raw.classId || ''),
                className: String(raw.className || 'Grade 10-A'),
                subject: String(raw.subject || 'Subject'),
                teacherId: String(raw.teacherId || ''),
                teacherUid: raw.teacherUid ? String(raw.teacherUid) : undefined,
                teacherName: String(raw.teacherName || ''),
                room: String(raw.room || ''),
              };
            })
          );
        }
        if (annSnap && !annSnap.empty) {
          setAnnouncements(
            annSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                title: String(raw.title || ''),
                message: String(raw.message || ''),
                audience: (raw.audience as AnnouncementItem['audience']) || 'all',
                classId: raw.classId ? String(raw.classId) : undefined,
                createdBy: String(raw.createdBy || 'School Admin'),
                createdAt: 'Synced',
              };
            })
          );
        }
        if (accSnap && !accSnap.empty) {
          setPortalAccounts(
            accSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                uid: String(raw.uid || d.id),
                personId: String(raw.personId || d.id),
                fullName: String(raw.fullName || ''),
                roleType: (raw.roleType as PortalAccount['roleType']) || 'student',
                subLabel: String(raw.subLabel || ''),
                classId: raw.classId ? String(raw.classId) : undefined,
                studentId: raw.studentId ? String(raw.studentId) : undefined,
                username: String(raw.username || ''),
                password: String(raw.password || ''),
                status: raw.status === 'Disabled' ? 'Disabled' : 'Active',
                lastLogin: String(raw.lastLogin || 'Never'),
                note: raw.note ? String(raw.note) : undefined,
              };
            })
          );
        }
        if (feeSnap && !feeSnap.empty) {
          setFeeLedger(
            feeSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                studentId: String(raw.studentId || ''),
                studentCode: String(raw.studentCode || ''),
                studentName: String(raw.studentName || ''),
                classId: String(raw.classId || ''),
                grade: String(raw.grade || ''),
                planLabel: String(raw.planLabel || ''),
                totalFee: Number(raw.totalFee ?? 0),
                discount: Number(raw.discount ?? 0),
                fine: Number(raw.fine ?? 0),
                paidAmount: Number(raw.paidAmount ?? 0),
                dueAmount: Number(raw.dueAmount ?? 0),
                lastMethod: String(raw.lastMethod || '—'),
                status: (raw.status as FeeLedgerItem['status']) || 'Unpaid',
              };
            })
          );
        }
        if (paySnap && !paySnap.empty) {
          setReceipts(
            paySnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                receiptNo: String(raw.receiptNo || ''),
                studentId: String(raw.studentId || ''),
                studentName: String(raw.studentName || ''),
                studentCode: String(raw.studentCode || ''),
                classId: raw.classId ? String(raw.classId) : undefined,
                grade: String(raw.grade || ''),
                amount: Number(raw.amount ?? 0),
                method: String(raw.method || ''),
                reference: String(raw.reference || ''),
                dateLabel: String(raw.dateLabel || ''),
                lineItem: String(raw.lineItem || ''),
                discount: Number(raw.discount ?? 0),
                verified: Boolean(raw.verified),
              };
            })
          );
        }
        if (expSnap && !expSnap.empty) {
          setExpenses(
            expSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                title: String(raw.title || ''),
                category: (raw.category as ExpenseItem['category']) || 'Utilities',
                vendor: String(raw.vendor || ''),
                amount: Number(raw.amount ?? 0),
                date: String(raw.date || ''),
                method: String(raw.method || ''),
                status: raw.status === 'Approved' ? 'Approved' : 'Pending',
                requestedBy: String(raw.requestedBy || ''),
              };
            })
          );
        }
        if (salSnap && !salSnap.empty) {
          setSalaries(
            salSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                staffId: String(raw.staffId || ''),
                staffName: String(raw.staffName || ''),
                role: String(raw.role || ''),
                department: String(raw.department || ''),
                netSalary: Number(raw.netSalary ?? 0),
                method: String(raw.method || ''),
                status: raw.status === 'Paid' ? 'Paid' : 'Pending',
                paidDate: raw.paidDate ? String(raw.paidDate) : undefined,
              };
            })
          );
        }
        if (txSnap && !txSnap.empty) {
          setTransactions(
            txSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                date: String(raw.date || ''),
                description: String(raw.description || ''),
                category: String(raw.category || ''),
                type: raw.type === 'Outflow' ? 'Outflow' : 'Inflow',
                amount: Number(raw.amount ?? 0),
                method: String(raw.method || ''),
                reference: String(raw.reference || ''),
              };
            })
          );
        }
      } else if (r === 'teacher' && profile.classId) {
        // Teacher: strictly scoped to assigned classId + own timetable slots + teacher announcements
        // Clear any non-authorized finance/accounts/other-class state
        setFeeLedger([]);
        setReceipts([]);
        setExpenses([]);
        setSalaries([]);
        setTransactions([]);
        setPortalAccounts([]);
        setApplications([]);
        setStaff([]);
        setLeaveRequests([]);

        const cId = profile.classId;
        const [stuSnap, attSnap, gbSnap, ttClassSnap, ttMineSnap, annAllSnap, annTeacherSnap] = await Promise.all([
          getDocs(query(collection(db, 'students'), where('classId', '==', cId), limit(150))).catch(() => null),
          getDocs(query(collection(db, 'attendance'), where('classId', '==', cId), limit(150))).catch(() => null),
          getDocs(query(collection(db, 'gradeSheets'), where('classId', '==', cId), limit(50))).catch(() => null),
          getDocs(query(collection(db, 'timetable'), where('classId', '==', cId), limit(100))).catch(() => null),
          getDocs(query(collection(db, 'timetable'), where('teacherUid', '==', user.uid), limit(100))).catch(() => null),
          getDocs(query(collection(db, 'announcements'), where('audience', '==', 'all'), limit(30))).catch(() => null),
          getDocs(query(collection(db, 'announcements'), where('audience', '==', 'teachers'), limit(30))).catch(() => null),
        ]);

        setStudents(
          stuSnap
            ? stuSnap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: d.id,
                  studentCode: String(raw.studentCode || 'FTG-2026-0000'),
                  fullName: String(raw.fullName || 'Student'),
                  classId: String(raw.classId || cId),
                  grade: String(raw.grade || ''),
                  sheetId: String(raw.sheetId || `sheet-${cId}`),
                  shift: raw.shift === 'Afternoon' ? 'Afternoon' : 'Morning',
                  status: (raw.status as StudentRecord['status']) || 'Active',
                  gender: raw.gender === 'Male' ? 'Male' : 'Female',
                  dob: String(raw.dob || ''),
                  guardianName: String(raw.guardianName || ''),
                  guardianPhone: String(raw.guardianPhone || ''),
                  guardianRelation: String(raw.guardianRelation || 'Guardian'),
                  address: String(raw.address || ''),
                  feeBalance: 0,
                  attendancePct: Number(raw.attendancePct ?? 95),
                  averageScore: Number(raw.averageScore ?? 85),
                  customFields: (raw.customFields as Record<string, string>) || {},
                  documents: [],
                  history: [],
                };
              })
            : []
        );

        setAttendanceRecords(
          attSnap
            ? attSnap.docs.map((d) => {
                const raw = d.data();
                return {
                  studentId: String(raw.studentId || d.id),
                  studentCode: String(raw.studentCode || ''),
                  fullName: String(raw.fullName || ''),
                  classId: String(raw.classId || cId),
                  grade: String(raw.grade || ''),
                  marks: (raw.marks as AttendanceRecord['marks']) || {},
                  meta: (raw.meta as AttendanceRecord['meta']) || {},
                };
              })
            : []
        );

        setGradebookSheets(
          gbSnap
            ? gbSnap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: d.id,
                  name: String(raw.name || 'Grade Sheet'),
                  classId: String(raw.classId || cId),
                  className: String(raw.className || ''),
                  term: String(raw.term || 'Term 2 · 2026/27'),
                  stage: (raw.stage as GradebookSheet['stage']) || 'Draft',
                  subjects: (raw.subjects as GradebookSheet['subjects']) || [],
                  rows: (raw.rows as GradebookSheet['rows']) || [],
                };
              })
            : []
        );

        const ttMap = new Map<string, TimetableSlot>();
        for (const snap of [ttClassSnap, ttMineSnap]) {
          snap?.docs.forEach((d) => {
            const raw = d.data();
            ttMap.set(d.id, {
              id: d.id,
              day: String(raw.day || 'Mon'),
              periodId: String(raw.periodId || 'P1'),
              classId: String(raw.classId || cId),
              className: String(raw.className || ''),
              subject: String(raw.subject || ''),
              teacherId: String(raw.teacherId || ''),
              teacherUid: raw.teacherUid ? String(raw.teacherUid) : undefined,
              teacherName: String(raw.teacherName || ''),
              room: String(raw.room || ''),
            });
          });
        }
        setTimetableSlots(Array.from(ttMap.values()));

        const annMap = new Map<string, AnnouncementItem>();
        for (const snap of [annAllSnap, annTeacherSnap]) {
          snap?.docs.forEach((d) => {
            const raw = d.data();
            annMap.set(d.id, {
              id: d.id,
              title: String(raw.title || ''),
              message: String(raw.message || ''),
              audience: (raw.audience as AnnouncementItem['audience']) || 'teachers',
              classId: raw.classId ? String(raw.classId) : undefined,
              createdBy: String(raw.createdBy || 'School Admin'),
              createdAt: 'Official',
            });
          });
        }
        setAnnouncements(Array.from(annMap.values()));
      } else if (r === 'finance') {
        // Finance: strictly finance collections ONLY. Clear students, attendance, grades, staff, accounts!
        setStudents([]);
        setAttendanceRecords([]);
        setGradebookSheets([]);
        setTimetableSlots([]);
        setPublishedMarks([]);
        setPortalAccounts([]);
        setApplications([]);
        setStaff([]);
        setLeaveRequests([]);

        const [feeSnap, paySnap, expSnap, salSnap, txSnap] = await Promise.all([
          getDocs(query(collection(db, 'feeRecords'), limit(200))).catch(() => null),
          getDocs(query(collection(db, 'payments'), limit(150))).catch(() => null),
          getDocs(query(collection(db, 'expenses'), limit(150))).catch(() => null),
          getDocs(query(collection(db, 'salaries'), limit(150))).catch(() => null),
          getDocs(query(collection(db, 'transactions'), limit(150))).catch(() => null),
        ]);

        if (feeSnap) {
          setFeeLedger(
            feeSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                studentId: String(raw.studentId || ''),
                studentCode: String(raw.studentCode || ''),
                studentName: String(raw.studentName || ''),
                classId: String(raw.classId || ''),
                grade: String(raw.grade || ''),
                planLabel: String(raw.planLabel || ''),
                totalFee: Number(raw.totalFee ?? 0),
                discount: Number(raw.discount ?? 0),
                fine: Number(raw.fine ?? 0),
                paidAmount: Number(raw.paidAmount ?? 0),
                dueAmount: Number(raw.dueAmount ?? 0),
                lastMethod: String(raw.lastMethod || '—'),
                status: (raw.status as FeeLedgerItem['status']) || 'Unpaid',
              };
            })
          );
        }
        if (paySnap) {
          setReceipts(
            paySnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                receiptNo: String(raw.receiptNo || ''),
                studentId: String(raw.studentId || ''),
                studentName: String(raw.studentName || ''),
                studentCode: String(raw.studentCode || ''),
                classId: raw.classId ? String(raw.classId) : undefined,
                grade: String(raw.grade || ''),
                amount: Number(raw.amount ?? 0),
                method: String(raw.method || ''),
                reference: String(raw.reference || ''),
                dateLabel: String(raw.dateLabel || ''),
                lineItem: String(raw.lineItem || ''),
                discount: Number(raw.discount ?? 0),
                verified: Boolean(raw.verified),
              };
            })
          );
        }
        if (expSnap) {
          setExpenses(
            expSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                title: String(raw.title || ''),
                category: (raw.category as ExpenseItem['category']) || 'Utilities',
                vendor: String(raw.vendor || ''),
                amount: Number(raw.amount ?? 0),
                date: String(raw.date || ''),
                method: String(raw.method || ''),
                status: raw.status === 'Approved' ? 'Approved' : 'Pending',
                requestedBy: String(raw.requestedBy || ''),
              };
            })
          );
        }
        if (salSnap) {
          setSalaries(
            salSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                staffId: String(raw.staffId || ''),
                staffName: String(raw.staffName || ''),
                role: String(raw.role || ''),
                department: String(raw.department || ''),
                netSalary: Number(raw.netSalary ?? 0),
                method: String(raw.method || ''),
                status: raw.status === 'Paid' ? 'Paid' : 'Pending',
                paidDate: raw.paidDate ? String(raw.paidDate) : undefined,
              };
            })
          );
        }
        if (txSnap) {
          setTransactions(
            txSnap.docs.map((d) => {
              const raw = d.data();
              return {
                id: d.id,
                date: String(raw.date || ''),
                description: String(raw.description || ''),
                category: String(raw.category || ''),
                type: raw.type === 'Outflow' ? 'Outflow' : 'Inflow',
                amount: Number(raw.amount ?? 0),
                method: String(raw.method || ''),
                reference: String(raw.reference || ''),
              };
            })
          );
        }
      } else if (r === 'student' && profile.studentId) {
        // Student/Parent: strictly own studentId, own class timetable, own published marks, own announcements
        setFeeLedger([]);
        setReceipts([]);
        setExpenses([]);
        setSalaries([]);
        setTransactions([]);
        setGradebookSheets([]);
        setPortalAccounts([]);
        setApplications([]);
        setStaff([]);
        setLeaveRequests([]);

        const sId = profile.studentId;
        const cId = profile.classId || 'grade-10-a';

        const [stuDoc, attSnap, marksSnap, ttSnap, annAllSnap, annStuSnap] = await Promise.all([
          getDoc(doc(db, 'students', cleanId(sId))).catch(() => null),
          getDocs(query(collection(db, 'attendance'), where('studentId', '==', sId), limit(20))).catch(() => null),
          getDocs(query(collection(db, 'publishedMarks'), where('studentId', '==', sId), limit(30))).catch(() => null),
          getDocs(query(collection(db, 'timetable'), where('classId', '==', cId), limit(80))).catch(() => null),
          getDocs(query(collection(db, 'announcements'), where('audience', '==', 'all'), limit(20))).catch(() => null),
          getDocs(query(collection(db, 'announcements'), where('audience', '==', 'students'), limit(20))).catch(() => null),
        ]);

        if (stuDoc && stuDoc.exists()) {
          const raw = stuDoc.data();
          setStudents([
            {
              id: stuDoc.id,
              studentCode: String(raw.studentCode || 'FTG-2026-0000'),
              fullName: String(raw.fullName || profile.displayName),
              classId: String(raw.classId || cId),
              grade: String(raw.grade || ''),
              sheetId: String(raw.sheetId || `sheet-${cId}`),
              shift: raw.shift === 'Afternoon' ? 'Afternoon' : 'Morning',
              status: (raw.status as StudentRecord['status']) || 'Active',
              gender: raw.gender === 'Male' ? 'Male' : 'Female',
              dob: String(raw.dob || ''),
              guardianName: String(raw.guardianName || ''),
              guardianPhone: String(raw.guardianPhone || ''),
              guardianRelation: String(raw.guardianRelation || 'Guardian'),
              address: String(raw.address || ''),
              feeBalance: 0,
              attendancePct: Number(raw.attendancePct ?? 95),
              averageScore: Number(raw.averageScore ?? 0),
              customFields: {},
              documents: [],
              history: [],
            },
          ]);
          setSelectedStudentId(stuDoc.id);
        } else {
          setStudents([]);
        }

        setAttendanceRecords(
          attSnap
            ? attSnap.docs.map((d) => {
                const raw = d.data();
                return {
                  studentId: String(raw.studentId || sId),
                  studentCode: String(raw.studentCode || ''),
                  fullName: String(raw.fullName || profile.displayName),
                  classId: String(raw.classId || cId),
                  grade: String(raw.grade || ''),
                  marks: (raw.marks as AttendanceRecord['marks']) || {},
                  meta: (raw.meta as AttendanceRecord['meta']) || {},
                };
              })
            : []
        );

        setPublishedMarks(
          marksSnap
            ? marksSnap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: d.id,
                  studentId: String(raw.studentId || sId),
                  classId: String(raw.classId || cId),
                  sheetId: String(raw.sheetId || ''),
                  sheetName: String(raw.sheetName || ''),
                  term: String(raw.term || ''),
                  entries: (raw.entries as PublishedMarkRecord['entries']) || [],
                  average: raw.average !== undefined ? Number(raw.average) : undefined,
                };
              })
            : []
        );

        setTimetableSlots(
          ttSnap
            ? ttSnap.docs.map((d) => {
                const raw = d.data();
                return {
                  id: d.id,
                  day: String(raw.day || 'Mon'),
                  periodId: String(raw.periodId || 'P1'),
                  classId: String(raw.classId || cId),
                  className: String(raw.className || ''),
                  subject: String(raw.subject || ''),
                  teacherId: String(raw.teacherId || ''),
                  teacherUid: raw.teacherUid ? String(raw.teacherUid) : undefined,
                  teacherName: String(raw.teacherName || ''),
                  room: String(raw.room || ''),
                };
              })
            : []
        );

        const annMap = new Map<string, AnnouncementItem>();
        for (const snap of [annAllSnap, annStuSnap]) {
          snap?.docs.forEach((d) => {
            const raw = d.data();
            const targetClass = raw.classId ? String(raw.classId) : '';
            if (!targetClass || targetClass === cId) {
              annMap.set(d.id, {
                id: d.id,
                title: String(raw.title || ''),
                message: String(raw.message || ''),
                audience: (raw.audience as AnnouncementItem['audience']) || 'students',
                classId: targetClass || undefined,
                createdBy: String(raw.createdBy || 'School Admin'),
                createdAt: 'Official',
              });
            }
          });
        }
        setAnnouncements(Array.from(annMap.values()));
      }

      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (error) {
      console.error('Role data load error:', error);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Firebase Auth Session Listener — verifies admin lock or active profile on refresh
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (authFlowBusyRef.current) {
        setAuthReady(true);
        return;
      }
      if (!user) {
        setUserProfile(null);
        setCurrentPageRaw('login');
        setAuthReady(true);
        return;
      }

      try {
        const providerId = user.providerData[0]?.providerId;
        if (providerId === 'google.com') {
          const adminSnap = await getDoc(doc(db, 'config', 'admin'));
          if (!adminSnap.exists() || adminSnap.data().uid !== user.uid) {
            await signOut(auth);
            setUserProfile(null);
            setCurrentPageRaw('login');
            setAuthError('Only the registered Admin Google account can sign in with Google.');
            setAuthReady(true);
            return;
          }
          const profileSnap = await getDoc(doc(db, 'users', user.uid));
          const prof: UserProfile = profileSnap.exists()
            ? ({
                uid: user.uid,
                displayName: String(profileSnap.data().displayName || user.displayName || 'School Admin'),
                email: String(profileSnap.data().email || user.email || ''),
                role: 'admin',
                status: 'Active',
                preferredLanguage: (profileSnap.data().preferredLanguage as LanguageCode) || 'en',
              })
            : {
                uid: user.uid,
                displayName: user.displayName || 'School Admin',
                email: user.email || '',
                role: 'admin',
                status: 'Active',
              };
          setUserProfile(prof);
          setCurrentPageRaw((prev) => (prev === 'login' ? 'dashboard' : prev));
          void loadRoleScopedData(user, prof);
        } else {
          // 6-digit Email/Password account
          const profileSnap = await getDoc(doc(db, 'users', user.uid));
          if (!profileSnap.exists()) {
            await signOut(auth);
            setUserProfile(null);
            setCurrentPageRaw('login');
            setAuthError('No profile found for this login. Please contact the Admin.');
            setAuthReady(true);
            return;
          }
          const raw = profileSnap.data();
          if (raw.status === 'Disabled') {
            await signOut(auth);
            setUserProfile(null);
            setCurrentPageRaw('login');
            setAuthError('Your account has been disabled by the Admin. Access is blocked.');
            setAuthReady(true);
            return;
          }
          const prof: UserProfile = {
            uid: user.uid,
            username: raw.username ? String(raw.username) : undefined,
            displayName: String(raw.displayName || 'Fatuga User'),
            email: raw.email ? String(raw.email) : user.email || undefined,
            role: (raw.role as ErpRole) || 'student',
            status: 'Active',
            classId: raw.classId ? String(raw.classId) : undefined,
            studentId: raw.studentId ? String(raw.studentId) : undefined,
            subLabel: raw.subLabel ? String(raw.subLabel) : undefined,
            preferredLanguage: (raw.preferredLanguage as LanguageCode) || 'en',
          };
          setUserProfile(prof);
          setCurrentPageRaw((prev) =>
            prev === 'login' || !canRoleAccessPage(prof.role, prev) ? getRoleHomePage(prof.role) : prev
          );
          void loadRoleScopedData(user, prof);
        }
      } catch (err) {
        console.error('Session verification failed:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, [loadRoleScopedData]);

  // ------------------------------------------------------------------
  // 1. Admin Sign-In (Google Only, First-Time One-Shot config/admin Lock)
  // ------------------------------------------------------------------
  const signInAdminWithGoogle = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
    claimed?: boolean;
  }> => {
    authFlowBusyRef.current = true;
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      if (!user) {
        return { ok: false, error: 'Google sign-in did not return an account.' };
      }

      const adminRef = doc(db, 'config', 'admin');
      const adminSnap = await getDoc(adminRef);
      let claimed = false;

      if (!adminSnap.exists()) {
        // First-time setup: claim config/admin forever!
        await setDoc(adminRef, {
          uid: user.uid,
          email: user.email || '',
          createdAt: serverTimestamp(),
        });
        claimed = true;
      } else if (adminSnap.data().uid !== user.uid) {
        // Setup is locked to another Google account — reject immediately!
        await signOut(auth);
        setUserProfile(null);
        setCurrentPageRaw('login');
        const msg =
          'Admin setup is already locked to the school administrator Google account. This Google account is not authorized.';
        setAuthError(msg);
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      // Ensure Admin profile exists in /users/{uid}
      const userRef = doc(db, 'users', user.uid);
      const existingProf = await getDoc(userRef);
      if (!existingProf.exists()) {
        await setDoc(userRef, {
          uid: user.uid,
          displayName: (user.displayName || 'School Admin').slice(0, 120),
          email: (user.email || '').slice(0, 200),
          role: 'admin',
          status: 'Active',
          preferredLanguage: language,
          lastLogin: new Date().toLocaleString(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(userRef, {
          lastLogin: new Date().toLocaleString(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      const adminProfile: UserProfile = {
        uid: user.uid,
        displayName: (user.displayName || 'School Admin').slice(0, 120),
        email: user.email || '',
        role: 'admin',
        status: 'Active',
        preferredLanguage: language,
      };
      setFirebaseUser(user);
      setUserProfile(adminProfile);
      setCurrentPageRaw('dashboard');
      await loadRoleScopedData(user, adminProfile);

      if (claimed) {
        showToast('First-time setup complete! This Google account is now locked forever as the sole Admin.');
      } else {
        showToast(`Signed in as Admin (${user.email}).`);
      }
      return { ok: true, claimed };
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google Admin sign-in failed or was cancelled.';
      setAuthError(msg);
      showToast(msg, 'error');
      return { ok: false, error: msg };
    } finally {
      authFlowBusyRef.current = false;
    }
  }, [language, loadRoleScopedData, showToast]);

  // ------------------------------------------------------------------
  // 2. Teacher / Finance / Student Sign-In (6-digit username + password -> {username}@fatuga.app)
  // ------------------------------------------------------------------
  const signInWithSixDigit = useCallback(
    async (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const cleanUser = username.trim();
      if (!/^\d{6}$/.test(cleanUser)) {
        const msg = 'Username must be exactly 6 digits.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      if (!password || password.length < 6) {
        const msg = 'Password must be at least 6 characters.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      authFlowBusyRef.current = true;
      setAuthError(null);
      try {
        const cred = await signInWithEmailAndPassword(auth, usernameToEmail(cleanUser), password);
        const user = cred.user;
        const profSnap = await getDoc(doc(db, 'users', user.uid));

        if (!profSnap.exists()) {
          await signOut(auth);
          const msg = 'No Fatuga role profile was found for this account. Ask the Admin to verify it.';
          setAuthError(msg);
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }

        const raw = profSnap.data();
        if (raw.status === 'Disabled') {
          await signOut(auth);
          const msg = 'This account has been disabled by the Admin. Access denied.';
          setAuthError(msg);
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }

        const loadedRole = (raw.role as ErpRole) || 'student';
        const prof: UserProfile = {
          uid: user.uid,
          username: raw.username ? String(raw.username) : cleanUser,
          displayName: String(raw.displayName || 'Fatuga User'),
          email: raw.email ? String(raw.email) : usernameToEmail(cleanUser),
          role: loadedRole,
          status: 'Active',
          classId: raw.classId ? String(raw.classId) : undefined,
          studentId: raw.studentId ? String(raw.studentId) : undefined,
          subLabel: raw.subLabel ? String(raw.subLabel) : undefined,
          preferredLanguage: (raw.preferredLanguage as LanguageCode) || language,
        };

        await updateDoc(doc(db, 'users', user.uid), {
          lastLogin: new Date().toLocaleString(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});

        setFirebaseUser(user);
        setUserProfile(prof);
        setCurrentPageRaw(getRoleHomePage(loadedRole));
        await loadRoleScopedData(user, prof);
        showToast(`Welcome back, ${prof.displayName} (${loadedRole}).`);
        return { ok: true };
      } catch (error) {
        const rawMsg = error instanceof Error ? error.message : 'Sign-in failed.';
        let friendly = 'Invalid 6-digit username or password.';
        if (rawMsg.includes('operation-not-allowed')) {
          friendly =
            'Email/Password sign-in is not enabled yet in Firebase Console. Enable it under Authentication → Sign-in method.';
        } else if (rawMsg.includes('user-disabled')) {
          friendly = 'This account is disabled. Contact the school Admin.';
        } else if (rawMsg.includes('network-request-failed')) {
          friendly = 'Network error. Please check your internet connection.';
        }
        setAuthError(friendly);
        showToast(friendly, 'error');
        return { ok: false, error: friendly };
      } finally {
        authFlowBusyRef.current = false;
      }
    },
    [language, loadRoleScopedData, showToast]
  );

  const signOutFirebase = useCallback(async () => {
    try {
      await signOut(auth);
      setUserProfile(null);
      setAuthError(null);
      setCurrentPageRaw('login');
      showToast('Signed out cleanly.');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Sign-out failed.', 'error');
    }
  }, [showToast]);

  // ------------------------------------------------------------------
  // Cloud Sync Helpers (All respect Firestore rules)
  // ------------------------------------------------------------------
  const saveStudentToCloud = useCallback(
    async (stu: StudentRecord) => {
      if (!firebaseUser || !userProfile || userProfile.status !== 'Active') return;
      if (userProfile.role !== 'admin' && userProfile.role !== 'teacher') return;
      const sid = cleanId(stu.id);
      const classId = stu.classId || (userProfile.role === 'teacher' ? userProfile.classId : toClassId(stu.grade)) || 'grade-10-a';
      const ref = doc(db, 'students', sid);
      const existing = await getDoc(ref).catch(() => null);
      await setDoc(ref, {
        studentId: sid,
        studentCode: stu.studentCode.slice(0, 32),
        fullName: stu.fullName.slice(0, 120),
        classId,
        grade: stu.grade.slice(0, 40),
        sheetId: stu.sheetId.slice(0, 64),
        shift: stu.shift,
        status: stu.status,
        gender: stu.gender,
        dob: stu.dob.slice(0, 32),
        guardianName: stu.guardianName.slice(0, 120),
        guardianPhone: stu.guardianPhone.slice(0, 40),
        guardianRelation: stu.guardianRelation.slice(0, 40),
        address: stu.address.slice(0, 240),
        attendancePct: stu.attendancePct,
        averageScore: stu.averageScore,
        customFields: stu.customFields || {},
        createdAt: existing && existing.exists() ? existing.data().createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    },
    [firebaseUser, userProfile]
  );

  const removeStudent = useCallback(
    async (studentId: string) => {
      setStudents((prev) => prev.filter((s) => s.id !== studentId));
      if (firebaseUser && (userProfile?.role === 'admin' || userProfile?.role === 'teacher')) {
        try {
          await deleteDoc(doc(db, 'students', cleanId(studentId)));
        } catch (error) {
          showToast(error instanceof Error ? error.message : 'Unable to remove student from cloud.', 'error');
        }
      }
      addAuditLog(`Removed student ${studentId}`, 'Students');
      showToast('Student removed from class roster.');
    },
    [addAuditLog, firebaseUser, showToast, userProfile]
  );

  const saveAttendanceToCloud = useCallback(
    async (record: AttendanceRecord) => {
      if (!firebaseUser || !userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'teacher')) return;
      const rid = cleanId(record.studentId);
      const classId = record.classId || (userProfile.role === 'teacher' ? userProfile.classId : toClassId(record.grade)) || 'grade-10-a';
      await setDoc(doc(db, 'attendance', rid), {
        recordId: rid,
        studentId: cleanId(record.studentId),
        studentCode: record.studentCode.slice(0, 32),
        fullName: record.fullName.slice(0, 120),
        classId,
        grade: record.grade.slice(0, 40),
        marks: record.marks,
        meta: record.meta || {},
        updatedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });
    },
    [firebaseUser, userProfile]
  );

  const saveGradeSheetToCloud = useCallback(
    async (sheet: GradebookSheet) => {
      if (!firebaseUser || !userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'teacher')) return;
      const sid = cleanId(sheet.id);
      const classId = sheet.classId || (userProfile.role === 'teacher' ? userProfile.classId : toClassId(sheet.className)) || 'grade-10-a';
      const safeStage =
        userProfile.role === 'teacher' && (sheet.stage === 'Approved' || sheet.stage === 'Published')
          ? 'Review'
          : sheet.stage;

      await setDoc(doc(db, 'gradeSheets', sid), {
        id: sid,
        name: sheet.name.slice(0, 120),
        classId,
        className: sheet.className.slice(0, 64),
        term: sheet.term.slice(0, 64),
        stage: safeStage,
        subjects: sheet.subjects,
        rows: sheet.rows,
        updatedBy: firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });

      // Only Admin writes publishedMarks when publishing a sheet!
      if (userProfile.role === 'admin' && safeStage === 'Published') {
        for (const row of sheet.rows) {
          const entries = sheet.subjects.map((sub) => {
            const sc = row.scores[sub.key] || '';
            return {
              subject: sub.label,
              score: sc,
              gradeLetter: scoreToLetter(sc),
            };
          });
          const nums = entries.map((e) => Number(e.score)).filter((n) => !isNaN(n) && n > 0);
          const avg = nums.length > 0 ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : 0;
          const mid = cleanId(`${sid}_${row.studentId}`);
          await setDoc(doc(db, 'publishedMarks', mid), {
            id: mid,
            studentId: cleanId(row.studentId),
            classId,
            sheetId: sid,
            sheetName: sheet.name.slice(0, 120),
            term: sheet.term.slice(0, 64),
            entries,
            average: avg,
            publishedAt: serverTimestamp(),
          });
        }
      }
    },
    [firebaseUser, userProfile]
  );

  const saveTimetableSlotToCloud = useCallback(
    async (slot: TimetableSlot) => {
      if (!firebaseUser || userProfile?.role !== 'admin') return;
      const sid = cleanId(slot.id);
      const classId = slot.classId || toClassId(slot.className);
      await setDoc(doc(db, 'timetable', sid), {
        id: sid,
        day: slot.day,
        periodId: slot.periodId,
        classId,
        className: slot.className.slice(0, 64),
        subject: slot.subject.slice(0, 64),
        teacherId: slot.teacherId.slice(0, 128),
        teacherUid: (slot.teacherUid || '').slice(0, 128),
        teacherName: slot.teacherName.slice(0, 120),
        room: slot.room.slice(0, 40),
        updatedAt: serverTimestamp(),
      });
    },
    [firebaseUser, userProfile]
  );

  const deleteTimetableSlotFromCloud = useCallback(
    async (slotId: string) => {
      if (!firebaseUser || userProfile?.role !== 'admin') return;
      await deleteDoc(doc(db, 'timetable', cleanId(slotId))).catch(() => {});
    },
    [firebaseUser, userProfile]
  );

  const postAnnouncement = useCallback(
    async ({
      title,
      message,
      audience,
      classId,
    }: {
      title: string;
      message: string;
      audience: AnnouncementItem['audience'];
      classId?: string;
    }): Promise<boolean> => {
      if (userProfile?.role !== 'admin') {
        showToast('Only Admin can post announcements.', 'error');
        return false;
      }
      const id = cleanId(`ann_${Date.now()}`);
      const item: AnnouncementItem = {
        id,
        title: title.trim().slice(0, 160),
        message: message.trim().slice(0, 2000),
        audience,
        classId: classId || '',
        createdBy: userProfile.displayName,
        createdAt: 'Just now',
      };
      setAnnouncements((prev) => [item, ...prev]);
      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'announcements', id), {
            id,
            title: item.title,
            message: item.message,
            audience: item.audience,
            classId: item.classId || '',
            createdBy: item.createdBy.slice(0, 120),
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Failed to save announcement.', 'error');
          return false;
        }
      }
      addAuditLog(`Posted announcement "${item.title}" to ${audience}`, 'Announcements');
      showToast(`Announcement posted to ${audience}.`);
      return true;
    },
    [addAuditLog, firebaseUser, showToast, userProfile]
  );

  // Admin: Push current starter school dataset into Firestore RBAC collections
  const syncNowToCloud = useCallback(async () => {
    if (!firebaseUser || userProfile?.role !== 'admin') {
      showToast('Only the authenticated Admin can sync school data to Firestore.', 'warning');
      return;
    }
    try {
      setIsSyncing(true);

      // 1. Classes
      for (const cls of SCHOOL_CLASS_OPTIONS) {
        await setDoc(doc(db, 'classes', cls.id), {
          id: cls.id,
          name: cls.name,
          shift: cls.shift,
          room: cls.room,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // 2. Students (NO fee balance stored in /students)
      for (const stu of students) {
        await saveStudentToCloud({ ...stu, classId: stu.classId || toClassId(stu.grade) });
      }

      // 3. Fee records (isolated for Finance role)
      for (const fee of feeLedger) {
        const fid = cleanId(fee.id);
        await setDoc(doc(db, 'feeRecords', fid), {
          id: fid,
          studentId: cleanId(fee.studentId),
          studentCode: fee.studentCode.slice(0, 32),
          studentName: fee.studentName.slice(0, 120),
          classId: fee.classId || toClassId(fee.grade),
          grade: fee.grade.slice(0, 40),
          planLabel: fee.planLabel.slice(0, 120),
          totalFee: fee.totalFee,
          discount: fee.discount,
          fine: fee.fine,
          paidAmount: fee.paidAmount,
          dueAmount: fee.dueAmount,
          lastMethod: fee.lastMethod.slice(0, 64),
          status: fee.status,
          updatedAt: serverTimestamp(),
        });
      }

      // 4. Attendance
      for (const att of attendanceRecords) {
        await saveAttendanceToCloud({ ...att, classId: att.classId || toClassId(att.grade) });
      }

      // 5. Grade sheets + publishedMarks
      for (const sh of gradebookSheets) {
        await saveGradeSheetToCloud({ ...sh, classId: sh.classId || toClassId(sh.className) });
      }

      // 6. Timetable slots
      for (const slot of timetableSlots) {
        await saveTimetableSlotToCloud({ ...slot, classId: slot.classId || toClassId(slot.className) });
      }

      // 7. Announcements
      for (const ann of announcements) {
        const aid = cleanId(ann.id);
        await setDoc(doc(db, 'announcements', aid), {
          id: aid,
          title: ann.title.slice(0, 160),
          message: ann.message.slice(0, 2000),
          audience: ann.audience,
          classId: ann.classId || '',
          createdBy: ann.createdBy.slice(0, 120),
          createdAt: serverTimestamp(),
        });
      }

      // 8. Receipts, Expenses, Salaries, Transactions
      for (const rcp of receipts.slice(0, 20)) {
        const pid = cleanId(rcp.id);
        await setDoc(doc(db, 'payments', pid), {
          id: pid,
          receiptNo: rcp.receiptNo.slice(0, 40),
          studentId: cleanId(rcp.studentId),
          studentName: rcp.studentName.slice(0, 120),
          studentCode: rcp.studentCode.slice(0, 32),
          grade: rcp.grade.slice(0, 40),
          classId: rcp.classId || toClassId(rcp.grade),
          amount: Math.max(1, rcp.amount),
          method: rcp.method.slice(0, 80),
          reference: rcp.reference.slice(0, 80),
          dateLabel: rcp.dateLabel.slice(0, 80),
          lineItem: rcp.lineItem.slice(0, 160),
          discount: rcp.discount,
          verified: rcp.verified,
          createdAt: serverTimestamp(),
        });
      }
      for (const exp of expenses) {
        const eid = cleanId(exp.id);
        await setDoc(doc(db, 'expenses', eid), {
          id: eid,
          title: exp.title.slice(0, 160),
          category: exp.category,
          vendor: exp.vendor.slice(0, 120),
          amount: exp.amount,
          date: exp.date.slice(0, 40),
          method: exp.method.slice(0, 64),
          status: exp.status,
          requestedBy: exp.requestedBy.slice(0, 120),
          updatedAt: serverTimestamp(),
        });
      }
      for (const sal of salaries) {
        const sid = cleanId(sal.id);
        await setDoc(doc(db, 'salaries', sid), {
          id: sid,
          staffId: sal.staffId.slice(0, 128),
          staffName: sal.staffName.slice(0, 120),
          role: sal.role.slice(0, 80),
          department: sal.department.slice(0, 80),
          netSalary: sal.netSalary,
          method: sal.method.slice(0, 64),
          status: sal.status,
          paidDate: sal.paidDate || '',
          updatedAt: serverTimestamp(),
        });
      }
      for (const tx of transactions.slice(0, 30)) {
        const tid = cleanId(tx.id);
        await setDoc(doc(db, 'transactions', tid), {
          id: tid,
          date: tx.date.slice(0, 40),
          description: tx.description.slice(0, 200),
          category: tx.category.slice(0, 64),
          type: tx.type,
          amount: tx.amount,
          method: tx.method.slice(0, 64),
          reference: tx.reference.slice(0, 80),
          createdAt: serverTimestamp(),
        });
      }

      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      showToast('All classes, students, attendance, grades, timetable & finance records synced to Firestore!');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Cloud sync failed.', 'error');
    } finally {
      setIsSyncing(false);
    }
  }, [
    announcements,
    attendanceRecords,
    expenses,
    feeLedger,
    firebaseUser,
    gradebookSheets,
    receipts,
    salaries,
    saveAttendanceToCloud,
    saveGradeSheetToCloud,
    saveStudentToCloud,
    saveTimetableSlotToCloud,
    showToast,
    students,
    timetableSlots,
    transactions,
    userProfile,
  ]);

  // ------------------------------------------------------------------
  // 3. Admin Account Creation via Secondary Firebase App (Admin stays signed in!)
  // ------------------------------------------------------------------
  const createPortalAccount = useCallback(
    async (input: CreatePortalAccountInput): Promise<{ ok: boolean; error?: string; account?: PortalAccount }> => {
      if (userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can create user accounts.' };
      }
      const username = input.username.trim();
      const password = input.password.trim();
      if (!/^\d{6}$/.test(username)) {
        return { ok: false, error: 'Username must be exactly 6 digits.' };
      }
      if (password.length < 6) {
        return { ok: false, error: 'Password must be at least 6 characters.' };
      }
      if (input.roleType === 'teacher' && !input.classId) {
        return { ok: false, error: 'Every teacher must be assigned to exactly one class.' };
      }
      if (input.roleType === 'student' && !input.classId) {
        return { ok: false, error: 'Every student account must be linked to a class.' };
      }

      try {
        const secondaryAuth = await getSecondaryAuth();
        const email = usernameToEmail(username);
        const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
        const newUid = cred.user.uid;
        // Immediately sign out secondary app so Admin stays signed in on primary auth
        await signOut(secondaryAuth);

        const resolvedStudentId =
          input.roleType === 'student' ? cleanId(input.studentId || `stu_${newUid.slice(0, 12)}`) : '';

        // 1. Write role profile at /users/{newUid} using Admin's primary session
        await setDoc(doc(db, 'users', newUid), {
          uid: newUid,
          username,
          displayName: input.fullName.trim().slice(0, 120),
          email,
          role: input.roleType,
          status: 'Active',
          classId: input.roleType === 'finance' ? '' : input.classId || '',
          studentId: resolvedStudentId,
          subLabel: input.subLabel.slice(0, 120),
          preferredLanguage: 'en',
          lastLogin: 'Never',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // 2. Write admin-only directory/card entry at /portalAccounts/{newUid}
        const account: PortalAccount = {
          id: newUid,
          uid: newUid,
          personId: resolvedStudentId || `stf_${newUid.slice(0, 8)}`,
          fullName: input.fullName.trim(),
          roleType: input.roleType,
          subLabel: input.subLabel,
          classId: input.roleType === 'finance' ? '' : input.classId || '',
          studentId: resolvedStudentId,
          username,
          password,
          status: 'Active',
          lastLogin: 'Never',
        };

        await setDoc(doc(db, 'portalAccounts', newUid), {
          uid: newUid,
          personId: account.personId,
          fullName: account.fullName.slice(0, 120),
          roleType: account.roleType,
          subLabel: account.subLabel.slice(0, 120),
          classId: account.classId || '',
          studentId: account.studentId || '',
          username,
          password,
          status: 'Active',
          lastLogin: 'Never',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        setPortalAccounts((prev) => [account, ...prev]);
        addAuditLog(`Created ${input.roleType} account for ${account.fullName} (${username})`, 'Accounts & Logins');
        showToast(`Created real login for ${account.fullName} (${username}@fatuga.app). You remain signed in as Admin.`);
        return { ok: true, account };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to create Firebase Auth account.';
        let friendly = msg;
        if (msg.includes('operation-not-allowed')) {
          friendly =
            'Enable Email/Password sign-in in Firebase Console (Authentication → Sign-in method) to create real logins.';
        } else if (msg.includes('email-already-in-use')) {
          friendly = `Username ${username} is already registered. Generate a different 6-digit username.`;
        }
        showToast(friendly, 'error');
        return { ok: false, error: friendly };
      }
    },
    [addAuditLog, showToast, userProfile]
  );

  const togglePortalAccountStatus = useCallback(
    async (acc: PortalAccount) => {
      if (userProfile?.role !== 'admin') return;
      const next: 'Active' | 'Disabled' = acc.status === 'Active' ? 'Disabled' : 'Active';
      setPortalAccounts((prev) => prev.map((a) => (a.id === acc.id ? { ...a, status: next } : a)));
      if (acc.uid && firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', acc.uid), {
            status: next,
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'portalAccounts', acc.uid), {
            status: next,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Failed to update status in Firestore.', 'error');
        }
      }
      addAuditLog(`${next === 'Disabled' ? 'Disabled' : 'Enabled'} login for ${acc.fullName}`, 'Accounts & Logins');
      showToast(`${acc.fullName} account ${next}.`);
    },
    [addAuditLog, firebaseUser, showToast, userProfile]
  );

  const assignPortalAccountClass = useCallback(
    async (acc: PortalAccount, classId: string) => {
      if (userProfile?.role !== 'admin') return;
      const clsName = SCHOOL_CLASS_OPTIONS.find((c) => c.id === classId)?.name || classId;
      setPortalAccounts((prev) =>
        prev.map((a) => (a.id === acc.id ? { ...a, classId, subLabel: clsName } : a))
      );
      if (acc.uid && firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', acc.uid), {
            classId,
            subLabel: clsName,
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'portalAccounts', acc.uid), {
            classId,
            subLabel: clsName,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Failed to assign class in Firestore.', 'error');
        }
      }
      addAuditLog(`Assigned ${acc.fullName} to ${clsName}`, 'Accounts & Logins');
      showToast(`${acc.fullName} assigned exclusively to ${clsName}.`);
    },
    [addAuditLog, firebaseUser, showToast, userProfile]
  );

  const updatePortalAccountUsername = useCallback(
    async (acc: PortalAccount, username: string) => {
      if (userProfile?.role !== 'admin' || !/^\d{6}$/.test(username)) return;
      setPortalAccounts((prev) => prev.map((a) => (a.id === acc.id ? { ...a, username } : a)));
      if (acc.uid && firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', acc.uid), {
            username,
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'portalAccounts', acc.uid), {
            username,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Failed to update username record.', 'error');
        }
      }
      showToast('Updated username metadata (note: Auth sign-in email stays linked to original 6 digits without Admin SDK).');
    },
    [firebaseUser, showToast, userProfile]
  );

  const updatePortalAccountResetNote = useCallback(
    async (acc: PortalAccount, note: string) => {
      if (userProfile?.role !== 'admin') return;
      setPortalAccounts((prev) => prev.map((a) => (a.id === acc.id ? { ...a, note } : a)));
      if (acc.uid && firebaseUser) {
        await updateDoc(doc(db, 'portalAccounts', acc.uid), {
          note: note.slice(0, 240),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      addAuditLog(`Recorded password reset note for ${acc.fullName}`, 'Accounts & Logins');
      showToast('Note saved. To change an Auth password without a server, disable this login and create a new one.');
    },
    [addAuditLog, firebaseUser, showToast, userProfile]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  // Cross-module Action: Accept & Enroll Application (Admin Only)
  const enrollApplication = useCallback(
    (appId: string, grade: string, shift: 'Morning' | 'Afternoon') => {
      if (userProfile?.role !== 'admin') return;
      const target = applications.find((a) => a.id === appId);
      if (!target) return;

      const nextNum = 400 + students.length + 1;
      const newStudentId = `stu-${Date.now()}`;
      const studentCode = `FTG-2026-0${nextNum}`;
      const sheetId = studentSheets.find((s) => s.grade === grade)?.id || 'sheet-10a';
      const classId = toClassId(grade);

      const newStudent: StudentRecord = {
        id: newStudentId,
        studentCode,
        fullName: target.applicantName,
        classId,
        grade,
        sheetId,
        shift,
        status: 'Active',
        gender: target.gender,
        dob: target.dob,
        guardianName: target.guardianName,
        guardianPhone: target.guardianPhone,
        guardianRelation: 'Parent / Guardian',
        address: target.address,
        feeBalance: 4500,
        attendancePct: 100,
        averageScore: target.testScore || 80,
        customFields: {},
        documents: [
          { name: 'Birth Certificate', verified: target.docs.birthCert, date: '17 Dec 2026' },
          { name: 'Previous Report Card', verified: target.docs.reportCard, date: '17 Dec 2026' },
        ],
        history: [
          {
            date: '17 Dec 2026',
            event: `Enrolled from Admissions (${target.refCode}) into ${grade}`,
            by: userProfile.displayName,
          },
        ],
      };

      const newFee: FeeLedgerItem = {
        id: `fee-${Date.now()}`,
        studentId: newStudentId,
        studentCode,
        studentName: target.applicantName,
        classId,
        grade,
        planLabel: `${grade} Term 2 Enrollment`,
        totalFee: 4500,
        discount: 0,
        fine: 0,
        paidAmount: 0,
        dueAmount: 4500,
        lastMethod: '—',
        status: 'Unpaid',
      };

      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                status: 'Accepted',
                gradeApplying: grade,
                shift,
                history: [
                  { date: '17 Dec 2026', note: `Enrolled into ${grade} (${shift}) · ID ${studentCode}`, actor: userProfile.displayName },
                  ...a.history,
                ],
              }
            : a
        )
      );
      setStudents((prev) => [newStudent, ...prev]);
      setFeeLedger((prev) => [newFee, ...prev]);
      void saveStudentToCloud(newStudent);
      addAuditLog(`Enrolled ${target.applicantName} (${studentCode}) into ${grade}`, 'Admissions');
      showToast(`${target.applicantName} enrolled! Create their portal login in Accounts & Logins.`);
    },
    [addAuditLog, applications, saveStudentToCloud, showToast, studentSheets, students.length, userProfile]
  );

  // Cross-module Action: Record Fee Payment (Admin or Finance)
  const recordFeePayment = useCallback(
    ({
      studentId,
      amount,
      method,
      reference,
      note,
    }: {
      studentId: string;
      amount: number;
      method: string;
      reference: string;
      note?: string;
    }): FeeReceipt | null => {
      if (userProfile?.role !== 'admin' && userProfile?.role !== 'finance') return null;
      const ledgerItem = feeLedger.find((f) => f.studentId === studentId);
      if (!ledgerItem || amount <= 0) return null;

      const appliedAmount = Math.min(amount, Math.max(ledgerItem.dueAmount, amount));
      const nextDue = Math.max(0, ledgerItem.dueAmount - appliedAmount);
      const nextPaid = ledgerItem.paidAmount + appliedAmount;
      const nextStatus: FeeLedgerItem['status'] =
        nextDue === 0 ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Unpaid';

      const receiptNum = `#RCP-2026-${1043 + receipts.length}`;
      const newReceipt: FeeReceipt = {
        id: `rcp-${Date.now()}`,
        receiptNo: receiptNum,
        studentId,
        studentName: ledgerItem.studentName,
        studentCode: ledgerItem.studentCode,
        classId: ledgerItem.classId || toClassId(ledgerItem.grade),
        grade: ledgerItem.grade,
        amount: appliedAmount,
        method: reference ? `${method} (#${reference})` : method,
        reference: reference || 'CASH',
        dateLabel: '17 Dec 2026 · 08 Tahsas 2019',
        lineItem: note || ledgerItem.planLabel,
        discount: ledgerItem.discount,
        verified: true,
      };

      const updatedLedgerItem: FeeLedgerItem = {
        ...ledgerItem,
        paidAmount: nextPaid,
        dueAmount: nextDue,
        lastMethod: method,
        status: nextStatus,
      };

      setFeeLedger((prev) => prev.map((f) => (f.studentId === studentId ? updatedLedgerItem : f)));
      setReceipts((prev) => [newReceipt, ...prev]);
      setSelectedReceiptId(newReceipt.id);

      const newTx: CashTransaction = {
        id: `tx-${Date.now()}`,
        date: '17 Dec 2026',
        description: `${ledgerItem.studentName} — Fee Payment`,
        category: 'Tuition Fee',
        type: 'Inflow',
        amount: appliedAmount,
        method,
        reference: receiptNum,
      };
      setTransactions((prev) => [newTx, ...prev]);

      if (firebaseUser) {
        void setDoc(doc(db, 'feeRecords', cleanId(updatedLedgerItem.id)), {
          ...updatedLedgerItem,
          id: cleanId(updatedLedgerItem.id),
          studentId: cleanId(updatedLedgerItem.studentId),
          classId: updatedLedgerItem.classId || toClassId(updatedLedgerItem.grade),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        void setDoc(doc(db, 'payments', cleanId(newReceipt.id)), {
          ...newReceipt,
          id: cleanId(newReceipt.id),
          studentId: cleanId(newReceipt.studentId),
          createdAt: serverTimestamp(),
        }).catch(() => {});
        void setDoc(doc(db, 'transactions', cleanId(newTx.id)), {
          ...newTx,
          id: cleanId(newTx.id),
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }

      addAuditLog(`Recorded payment ETB ${appliedAmount.toLocaleString()} (${receiptNum})`, 'Fees & Payments');
      showToast(`Payment recorded! Official receipt ${receiptNum} issued.`);
      return newReceipt;
    },
    [addAuditLog, feeLedger, firebaseUser, receipts.length, showToast, userProfile]
  );

  const paySalary = useCallback(
    (salaryId: string): boolean => {
      if (userProfile?.role !== 'admin' && userProfile?.role !== 'finance') return false;
      const target = salaries.find((s) => s.id === salaryId);
      if (!target || target.status === 'Paid') return false;
      if (target.netSalary > availableCashBalance) {
        showToast('Insufficient school cash balance for this salary disbursement.', 'error');
        return false;
      }
      setSalaries((prev) =>
        prev.map((s) => (s.id === salaryId ? { ...s, status: 'Paid', paidDate: '17 Dec 2026' } : s))
      );
      const tx: CashTransaction = {
        id: `tx-${Date.now()}`,
        date: '17 Dec 2026',
        description: `Salary Paid — ${target.staffName}`,
        category: 'Salaries',
        type: 'Outflow',
        amount: target.netSalary,
        method: target.method,
        reference: `PAY-${target.staffId.toUpperCase()}`,
      };
      setTransactions((prev) => [tx, ...prev]);
      if (firebaseUser) {
        void setDoc(doc(db, 'salaries', cleanId(salaryId)), {
          ...target,
          id: cleanId(salaryId),
          status: 'Paid',
          paidDate: '17 Dec 2026',
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        void setDoc(doc(db, 'transactions', cleanId(tx.id)), {
          ...tx,
          id: cleanId(tx.id),
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
      addAuditLog(`Paid salary ETB ${target.netSalary.toLocaleString()} to ${target.staffName}`, 'Expenses & Closing');
      showToast(`Salary paid to ${target.staffName} (ETB ${target.netSalary.toLocaleString()}).`);
      return true;
    },
    [addAuditLog, availableCashBalance, firebaseUser, salaries, showToast, userProfile]
  );

  const payAllPendingSalaries = useCallback((): number => {
    if (userProfile?.role !== 'admin' && userProfile?.role !== 'finance') return 0;
    const pending = salaries.filter((s) => s.status === 'Pending');
    if (pending.length === 0) return 0;
    const totalPending = pending.reduce((sum, s) => sum + s.netSalary, 0);
    if (totalPending > availableCashBalance) {
      showToast(
        `Cannot pay batch (ETB ${totalPending.toLocaleString()}) — exceeds available balance (ETB ${availableCashBalance.toLocaleString()}).`,
        'error'
      );
      return 0;
    }
    setSalaries((prev) =>
      prev.map((s) => (s.status === 'Pending' ? { ...s, status: 'Paid', paidDate: '17 Dec 2026' } : s))
    );
    const tx: CashTransaction = {
      id: `tx-${Date.now()}`,
      date: '17 Dec 2026',
      description: `Payroll Batch Settlement (${pending.length} Staff)`,
      category: 'Salaries',
      type: 'Outflow',
      amount: totalPending,
      method: 'CBE Batch Transfer',
      reference: `PAY-BATCH-${Date.now().toString().slice(-4)}`,
    };
    setTransactions((prev) => [tx, ...prev]);
    addAuditLog(`Settled ${pending.length} pending salaries (ETB ${totalPending.toLocaleString()})`, 'Expenses & Closing');
    showToast(`Settled ${pending.length} pending salaries totaling ETB ${totalPending.toLocaleString()}.`);
    return pending.length;
  }, [addAuditLog, availableCashBalance, salaries, showToast, userProfile]);

  const createExpense = useCallback(
    (exp: Omit<ExpenseItem, 'id' | 'status'>) => {
      if (userProfile?.role !== 'admin' && userProfile?.role !== 'finance') return;
      const item: ExpenseItem = {
        ...exp,
        id: `exp-${Date.now()}`,
        status: 'Pending',
      };
      setExpenses((prev) => [item, ...prev]);
      if (firebaseUser) {
        void setDoc(doc(db, 'expenses', cleanId(item.id)), {
          ...item,
          id: cleanId(item.id),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      addAuditLog(`Submitted expense request: ${exp.title} (ETB ${exp.amount.toLocaleString()})`, 'Expenses & Closing');
      showToast('Expense logged for approval.');
    },
    [addAuditLog, firebaseUser, showToast, userProfile]
  );

  const approveExpense = useCallback(
    (expenseId: string): boolean => {
      if (userProfile?.role !== 'admin' && userProfile?.role !== 'finance') return false;
      const target = expenses.find((e) => e.id === expenseId);
      if (!target || target.status === 'Approved') return false;
      if (target.amount > availableCashBalance) {
        showToast('Insufficient school cash balance to approve expense.', 'error');
        return false;
      }
      const nextMethod = target.method === 'Pending' ? 'Cash' : target.method;
      setExpenses((prev) =>
        prev.map((e) => (e.id === expenseId ? { ...e, status: 'Approved', method: nextMethod } : e))
      );
      const tx: CashTransaction = {
        id: `tx-${Date.now()}`,
        date: '17 Dec 2026',
        description: target.title,
        category: target.category,
        type: 'Outflow',
        amount: target.amount,
        method: nextMethod,
        reference: `EXP-${expenseId.slice(-4).toUpperCase()}`,
      };
      setTransactions((prev) => [tx, ...prev]);
      if (firebaseUser) {
        void setDoc(doc(db, 'expenses', cleanId(expenseId)), {
          ...target,
          id: cleanId(expenseId),
          status: 'Approved',
          method: nextMethod,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
        void setDoc(doc(db, 'transactions', cleanId(tx.id)), {
          ...tx,
          id: cleanId(tx.id),
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
      addAuditLog(`Approved expense: ${target.title} (ETB ${target.amount.toLocaleString()})`, 'Expenses & Closing');
      showToast(`Expense approved & deducted (ETB ${target.amount.toLocaleString()}).`);
      return true;
    },
    [addAuditLog, availableCashBalance, expenses, firebaseUser, showToast, userProfile]
  );

  const closeCashierRegister = useCallback(
    (countedCash: number, notes: string) => {
      if (userProfile?.role !== 'admin' && userProfile?.role !== 'finance') return;
      setCashierClosedToday(true);
      if (firebaseUser) {
        const cid = cleanId(`close_${Date.now()}`);
        void setDoc(doc(db, 'cashierClosings', cid), {
          id: cid,
          date: '17 Dec 2026',
          expectedCash: availableCashBalance,
          countedCash,
          variance: countedCash - availableCashBalance,
          notes: (notes || 'Balanced').slice(0, 500),
          closedBy: userProfile.displayName.slice(0, 120),
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
      addAuditLog(
        `Closed daily cashier register · Counted ETB ${countedCash.toLocaleString()} (${notes || 'Balanced'})`,
        'Cashier Closing'
      );
      showToast('Daily cashier register closed and reconciled.');
    },
    [addAuditLog, availableCashBalance, firebaseUser, showToast, userProfile]
  );

  const addStaffMember = useCallback(
    (member: Omit<StaffMember, 'id'>) => {
      if (userProfile?.role !== 'admin') return;
      const id = `stf-${Date.now()}`;
      const newStaff: StaffMember = { ...member, id };
      setStaff((prev) => [newStaff, ...prev]);
      setSalaries((prev) => [
        ...prev,
        {
          id: `sal-${Date.now()}`,
          staffId: id,
          staffName: member.fullName,
          role: member.role,
          department: member.department,
          netSalary: member.salary,
          method: 'CBE Transfer',
          status: 'Pending',
        },
      ]);
      if (member.role.toLowerCase().includes('teacher')) {
        setPortalAccounts((prev) => [
          {
            id: `acc-${Date.now()}`,
            personId: id,
            fullName: member.fullName,
            roleType: 'teacher',
            subLabel: 'Grade 10-A',
            classId: 'grade-10-a',
            username: generateSixDigits(),
            password: generateSixDigits(),
            status: 'Active',
            lastLogin: 'Never',
          },
          ...prev,
        ]);
      }
      addAuditLog(`Added staff member ${member.fullName} (${member.role})`, 'Staff & HR');
      showToast(`${member.fullName} added to Staff & Payroll. Create their real login in Accounts & Logins.`);
    },
    [addAuditLog, showToast, userProfile]
  );

  const value: ErpContextValue = {
    currentPage,
    setCurrentPage,
    role,
    userProfile,
    authError,
    clearAuthError,
    language,
    setLanguage,
    academicTerm,
    setAcademicTerm,
    globalSearch,
    setGlobalSearch,
    selectedStudentId,
    setSelectedStudentId,
    parentChildId,
    setParentChildId,
    selectedReceiptId,
    setSelectedReceiptId,
    firebaseUser,
    authReady,
    isSyncing,
    lastSyncedAt,
    signInAdminWithGoogle,
    signInWithSixDigit,
    signOutFirebase,
    syncNowToCloud,
    toast,
    showToast,
    clearToast,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    announcements,
    postAnnouncement,
    publishedMarks,
    students,
    setStudents,
    saveStudentToCloud,
    removeStudent,
    studentSheets,
    setStudentSheets,
    studentColumns,
    setStudentColumns,
    applications,
    setApplications,
    enrollApplication,
    periods,
    setPeriods,
    timetableSlots,
    setTimetableSlots,
    saveTimetableSlotToCloud,
    deleteTimetableSlotFromCloud,
    attendanceRecords,
    setAttendanceRecords,
    saveAttendanceToCloud,
    attendanceCorrections,
    setAttendanceCorrections,
    gradebookSheets,
    setGradebookSheets,
    saveGradeSheetToCloud,
    feeLedger,
    setFeeLedger,
    receipts,
    setReceipts,
    recordFeePayment,
    openingCashBalance,
    availableCashBalance,
    salaries,
    setSalaries,
    paySalary,
    payAllPendingSalaries,
    expenses,
    setExpenses,
    createExpense,
    approveExpense,
    transactions,
    setTransactions,
    cashierClosedToday,
    closeCashierRegister,
    staff,
    setStaff,
    leaveRequests,
    setLeaveRequests,
    addStaffMember,
    portalAccounts,
    setPortalAccounts,
    createPortalAccount,
    togglePortalAccountStatus,
    assignPortalAccountClass,
    updatePortalAccountUsername,
    updatePortalAccountResetNote,
    settings,
    setSettings,
    auditLogs,
    addAuditLog,
  };

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp() {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp must be used inside ErpProvider');
  return ctx;
}
