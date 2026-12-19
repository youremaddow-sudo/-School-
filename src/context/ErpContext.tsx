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
  getDocWithRetry,
  getSecondaryAuth,
  googleProvider,
  isOfflineError,
  limit,
  onAuthStateChanged,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  signOutSecondaryIfInitialized,
  updateDoc,
  updateEmail,
  updatePassword,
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
  buildClassName,
  CashTransaction,
  ClassLevelType,
  ClassRoom,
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
  INITIAL_PERIODS,
  INITIAL_SETTINGS,
  INITIAL_STUDENT_COLUMNS,
  LANGUAGE_COPY,
} from '../data/seedData';
import {
  mapAnnouncementDoc,
  mapApplicationDoc,
  mapAttendanceDoc,
  mapAuditLogDoc,
  mapClassDoc,
  mapExpenseDoc,
  mapFeeDoc,
  mapGradeSheetDoc,
  mapLeaveDoc,
  mapPaymentDoc,
  mapPortalAccountDoc,
  mapPublishedMarkDoc,
  mapSalaryDoc,
  mapSettingsDoc,
  mapStaffDoc,
  mapStudentDoc,
  mapTimetableDoc,
  mapTransactionDoc,
} from '../utils/firestoreMappers';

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

function getFirebaseErrorCode(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && code.trim()) return code.trim();
  }
  return '';
}

function formatExactFirebaseError(error: unknown, stageLabel: string): string {
  const code = getFirebaseErrorCode(error);
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : String(error);
  if (code && !message.includes(code)) {
    return `${stageLabel}: ${code} — ${message}`;
  }
  return `${stageLabel}: ${message}`;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface CreateClassInput {
  levelType: ClassLevelType;
  gradeName: string;
  section: string;
  shift: 'Morning' | 'Afternoon';
  teacherUid?: string;
  capacity?: number;
  room?: string;
}

export interface RegisterStudentInput {
  fullName: string;
  gender: 'Female' | 'Male';
  dob: string;
  classId: string;
  guardianName: string;
  guardianPhone: string;
  guardianRelation?: string;
  address: string;
  previousSchool?: string;
  avatarUrl?: string;
  createLogin?: boolean;
}

export interface RegisterStudentResult {
  ok: boolean;
  error?: string;
  student?: StudentRecord;
  account?: PortalAccount;
  loginError?: string;
}

export interface BulkRegisterResult {
  ok: boolean;
  error?: string;
  createdStudents: StudentRecord[];
  createdAccounts: PortalAccount[];
  errors: { name: string; error: string }[];
  loginWarnings: { name: string; error: string }[];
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
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  saveError: string | null;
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
  classes: ClassRoom[];
  createClass: (input: CreateClassInput) => Promise<ActionResult<ClassRoom>>;
  updateClass: (classId: string, patch: Partial<CreateClassInput>) => Promise<ActionResult<ClassRoom>>;
  archiveClass: (classId: string, archived: boolean) => Promise<ActionResult>;
  assignTeacherToClass: (classId: string, teacherUid: string) => Promise<ActionResult>;

  students: StudentRecord[];
  setStudents: React.Dispatch<React.SetStateAction<StudentRecord[]>>;
  saveStudentToCloud: (student: StudentRecord) => Promise<void>;
  registerStudent: (input: RegisterStudentInput) => Promise<RegisterStudentResult>;
  bulkRegisterStudents: (classId: string, rawLines: string[]) => Promise<BulkRegisterResult>;
  editStudent: (
    studentId: string,
    patch: Partial<Pick<StudentRecord, 'fullName' | 'gender' | 'dob' | 'guardianName' | 'guardianPhone' | 'guardianRelation' | 'address' | 'previousSchool' | 'avatarUrl' | 'status'>>
  ) => Promise<ActionResult<StudentRecord>>;
  transferStudent: (studentId: string, targetClassId: string, note?: string) => Promise<ActionResult<StudentRecord>>;
  withdrawStudent: (studentId: string, reason: string) => Promise<ActionResult<StudentRecord>>;
  removeStudent: (studentId: string) => Promise<ActionResult>;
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

  // Soft Delete & Recycle Bin (Admin restore / permanent delete)
  deletedClasses: ClassRoom[];
  deletedStudents: StudentRecord[];
  deletedGradeSheets: GradebookSheet[];
  deletedPayments: FeeReceipt[];
  deletedStaff: StaffMember[];
  softDeleteClass: (classId: string) => Promise<ActionResult>;
  restoreClass: (classId: string) => Promise<ActionResult>;
  permanentlyDeleteClass: (classId: string) => Promise<ActionResult>;
  softDeleteStudent: (studentId: string) => Promise<ActionResult>;
  restoreStudent: (studentId: string) => Promise<ActionResult>;
  permanentlyDeleteStudent: (studentId: string) => Promise<ActionResult>;
  softDeleteGradeSheet: (sheetId: string) => Promise<ActionResult>;
  restoreGradeSheet: (sheetId: string) => Promise<ActionResult>;
  permanentlyDeleteGradeSheet: (sheetId: string) => Promise<ActionResult>;
  softDeletePayment: (paymentId: string) => Promise<ActionResult>;
  restorePayment: (paymentId: string) => Promise<ActionResult>;
  permanentlyDeletePayment: (paymentId: string) => Promise<ActionResult>;
  softDeleteStaff: (staffId: string) => Promise<ActionResult>;
  restoreStaff: (staffId: string) => Promise<ActionResult>;
  permanentlyDeleteStaff: (staffId: string) => Promise<ActionResult>;

  portalAccounts: PortalAccount[];
  setPortalAccounts: React.Dispatch<React.SetStateAction<PortalAccount[]>>;
  createPortalAccount: (input: CreatePortalAccountInput) => Promise<{ ok: boolean; error?: string; account?: PortalAccount }>;
  togglePortalAccountStatus: (acc: PortalAccount) => Promise<void>;
  assignPortalAccountClass: (acc: PortalAccount, classId: string) => Promise<void>;
  updatePortalAccountUsername: (acc: PortalAccount, username: string) => Promise<ActionResult>;
  resetPortalAccountPassword: (acc: PortalAccount, newPassword: string) => Promise<ActionResult>;
  updatePortalAccountResetNote: (acc: PortalAccount, note: string) => Promise<void>;

  saveApplicationToCloud: (app: AdmissionApplication) => Promise<ActionResult>;
  saveLeaveRequestToCloud: (leave: LeaveRequest) => Promise<ActionResult>;
  saveSettingsToCloud: (next: SchoolSettings) => Promise<ActionResult>;

  settings: SchoolSettings;
  setSettings: React.Dispatch<React.SetStateAction<SchoolSettings>>;
  auditLogs: AuditLogItem[];
  addAuditLog: (action: string, module: string) => void;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export function ErpProvider({ children }: { children: React.ReactNode }) {
  const [currentPage, setCurrentPageRaw] = useState<AppPage>('login');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [language, setLanguageState] = useState<LanguageCode>('en');
  const [academicTerm, setAcademicTerm] = useState<string>('2026/27 (2019 EC) · Term 2');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [parentChildId, setParentChildId] = useState<string>('');
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>('');

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const authFlowBusyRef = useRef<boolean>(false);
  const unsubsRef = useRef<Array<() => void>>([]);
  const saveResetTimerRef = useRef<number | null>(null);

  const [toast, setToast] = useState<{ message: string; tone?: 'success' | 'warning' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [publishedMarks, setPublishedMarks] = useState<PublishedMarkRecord[]>([]);

  const [rawClasses, setRawClasses] = useState<ClassRoom[]>([]);
  const [rawStudents, setRawStudents] = useState<StudentRecord[]>([]);
  const [studentSheets, setStudentSheets] = useState<StudentSheet[]>([]);
  const [studentColumns, setStudentColumns] = useState<StudentColumnDef[]>(INITIAL_STUDENT_COLUMNS);
  const [applications, setApplications] = useState<AdmissionApplication[]>([]);
  const [periods, setPeriods] = useState<PeriodDef[]>(INITIAL_PERIODS);
  const [timetableSlots, setTimetableSlots] = useState<TimetableSlot[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [attendanceCorrections, setAttendanceCorrections] = useState<AttendanceCorrection[]>([]);
  const [rawGradebookSheets, setRawGradebookSheets] = useState<GradebookSheet[]>([]);
  const [feeLedger, setFeeLedger] = useState<FeeLedgerItem[]>([]);
  const [rawReceipts, setRawReceipts] = useState<FeeReceipt[]>([]);
  const [salaries, setSalaries] = useState<SalaryItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [transactions, setTransactions] = useState<CashTransaction[]>([]);
  const [cashierClosedToday, setCashierClosedToday] = useState<boolean>(false);
  const [rawStaff, setRawStaff] = useState<StaffMember[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [portalAccounts, setPortalAccounts] = useState<PortalAccount[]>([]);
  const [settings, setSettings] = useState<SchoolSettings>(INITIAL_SETTINGS);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  // Active (non-deleted) and Recycle Bin (soft-deleted) derived lists
  const classes = useMemo(() => rawClasses.filter((c) => !c.deleted), [rawClasses]);
  const deletedClasses = useMemo(() => rawClasses.filter((c) => c.deleted), [rawClasses]);
  const students = useMemo(() => rawStudents.filter((s) => !s.deleted), [rawStudents]);
  const deletedStudents = useMemo(() => rawStudents.filter((s) => s.deleted), [rawStudents]);
  const gradebookSheets = useMemo(() => rawGradebookSheets.filter((g) => !g.deleted), [rawGradebookSheets]);
  const deletedGradeSheets = useMemo(() => rawGradebookSheets.filter((g) => g.deleted), [rawGradebookSheets]);
  const receipts = useMemo(() => rawReceipts.filter((r) => !r.deleted), [rawReceipts]);
  const deletedPayments = useMemo(() => rawReceipts.filter((r) => r.deleted), [rawReceipts]);
  const staff = useMemo(() => rawStaff.filter((t) => !t.deleted), [rawStaff]);
  const deletedStaff = useMemo(() => rawStaff.filter((t) => t.deleted), [rawStaff]);

  const setStudents = setRawStudents;
  const setGradebookSheets = setRawGradebookSheets;
  const setReceipts = setRawReceipts;
  const setStaff = setRawStaff;
  const setClasses = setRawClasses;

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

  const openingCashBalance = 0;
  const availableCashBalance = useMemo(() => {
    const paidIn = transactions.filter((t) => t.type === 'Inflow').reduce((sum, t) => sum + t.amount, 0);
    const paidOut = transactions.filter((t) => t.type === 'Outflow').reduce((sum, t) => sum + t.amount, 0);
    return openingCashBalance + paidIn - paidOut;
  }, [transactions]);

  const clearListeners = useCallback(() => {
    unsubsRef.current.forEach((fn) => {
      try {
        fn();
      } catch {
        // Ignore cleanup errors
      }
    });
    unsubsRef.current = [];
  }, []);

  useEffect(() => clearListeners, [clearListeners]);

  const trackSave = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    if (saveResetTimerRef.current) {
      window.clearTimeout(saveResetTimerRef.current);
      saveResetTimerRef.current = null;
    }
    setSaveStatus('saving');
    setSaveError(null);
    try {
      const res = await fn();
      setSaveStatus('saved');
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      saveResetTimerRef.current = window.setTimeout(() => {
        setSaveStatus('idle');
      }, 3000);
      return res;
    } catch (err) {
      const msg = isOfflineError(err)
        ? 'No internet connection. Your change is saved offline and will sync when back online.'
        : err instanceof Error
        ? err.message
        : 'Save failed.';
      setSaveStatus('error');
      setSaveError(msg);
      throw err;
    }
  }, []);

  const clearAllData = useCallback(() => {
    setRawClasses([]);
    setRawStudents([]);
    setAttendanceRecords([]);
    setRawGradebookSheets([]);
    setPublishedMarks([]);
    setTimetableSlots([]);
    setAnnouncements([]);
    setPortalAccounts([]);
    setFeeLedger([]);
    setRawReceipts([]);
    setExpenses([]);
    setSalaries([]);
    setTransactions([]);
    setApplications([]);
    setRawStaff([]);
    setLeaveRequests([]);
    setAuditLogs([]);
    setNotifications([]);
    setCashierClosedToday(false);
    setSelectedStudentId('');
    setParentChildId('');
    setSelectedReceiptId('');
  }, []);

  // ------------------------------------------------------------------
  // ------------------------------------------------------------------
  // Real-Time Role-Scoped Firestore Listeners (update every device live!)
  // ------------------------------------------------------------------
  const loadRoleScopedData = useCallback(
    async (user: User, profile: UserProfile) => {
      clearListeners();
      setIsSyncing(true);
      const r = profile.role;
      const unsubs: Array<() => void> = [];
      const markSynced = () => {
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      };
      const onListenError = (label: string) => (err: unknown) => {
        console.warn(`Live listener error (${label}):`, err);
      };

      if (r === 'admin') {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'classes'), limit(200)),
            (snap) => {
              setRawClasses(snap.docs.map((d) => mapClassDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('classes')
          ),
          onSnapshot(
            query(collection(db, 'students'), limit(400)),
            (snap) => {
              setRawStudents(snap.docs.map((d) => mapStudentDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('students')
          ),
          onSnapshot(
            query(collection(db, 'attendance'), limit(400)),
            (snap) => {
              setAttendanceRecords(snap.docs.map((d) => mapAttendanceDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('attendance')
          ),
          onSnapshot(
            query(collection(db, 'gradeSheets'), limit(150)),
            (snap) => {
              setRawGradebookSheets(snap.docs.map((d) => mapGradeSheetDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('gradeSheets')
          ),
          onSnapshot(
            query(collection(db, 'timetable'), limit(300)),
            (snap) => {
              setTimetableSlots(snap.docs.map((d) => mapTimetableDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('timetable')
          ),
          onSnapshot(
            query(collection(db, 'announcements'), limit(80)),
            (snap) => {
              setAnnouncements(snap.docs.map((d) => mapAnnouncementDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('announcements')
          ),
          onSnapshot(
            query(collection(db, 'portalAccounts'), limit(300)),
            (snap) => {
              setPortalAccounts(snap.docs.map((d) => mapPortalAccountDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('portalAccounts')
          ),
          onSnapshot(
            query(collection(db, 'feeRecords'), limit(400)),
            (snap) => {
              setFeeLedger(snap.docs.map((d) => mapFeeDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('feeRecords')
          ),
          onSnapshot(
            query(collection(db, 'payments'), limit(250)),
            (snap) => {
              setRawReceipts(snap.docs.map((d) => mapPaymentDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('payments')
          ),
          onSnapshot(
            query(collection(db, 'expenses'), limit(200)),
            (snap) => {
              setExpenses(snap.docs.map((d) => mapExpenseDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('expenses')
          ),
          onSnapshot(
            query(collection(db, 'salaries'), limit(200)),
            (snap) => {
              setSalaries(snap.docs.map((d) => mapSalaryDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('salaries')
          ),
          onSnapshot(
            query(collection(db, 'transactions'), limit(250)),
            (snap) => {
              setTransactions(snap.docs.map((d) => mapTransactionDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('transactions')
          ),
          onSnapshot(
            query(collection(db, 'applications'), limit(200)),
            (snap) => {
              setApplications(snap.docs.map((d) => mapApplicationDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('applications')
          ),
          onSnapshot(
            query(collection(db, 'staff'), limit(200)),
            (snap) => {
              setRawStaff(snap.docs.map((d) => mapStaffDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('staff')
          ),
          onSnapshot(
            query(collection(db, 'leaveRequests'), limit(150)),
            (snap) => {
              setLeaveRequests(snap.docs.map((d) => mapLeaveDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('leaveRequests')
          ),
          onSnapshot(
            query(collection(db, 'auditLogs'), limit(150)),
            (snap) => {
              const items = snap.docs
                .map((d) => ({
                  item: mapAuditLogDoc(d.id, d.data()),
                  ms:
                    d.data().createdAt && typeof d.data().createdAt === 'object' && 'toMillis' in d.data().createdAt
                      ? (d.data().createdAt as { toMillis: () => number }).toMillis()
                      : 0,
                }))
                .sort((a, b) => b.ms - a.ms)
                .map((x) => x.item);
              setAuditLogs(items);
              markSynced();
            },
            onListenError('auditLogs')
          ),
          onSnapshot(
            doc(db, 'settings', 'school'),
            (snap) => {
              if (snap.exists()) {
                setSettings(mapSettingsDoc(snap.data(), INITIAL_SETTINGS));
              }
            },
            onListenError('settings')
          ),
          onSnapshot(
            query(collection(db, 'cashierClosings'), limit(50)),
            (snap) => {
              const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
              setCashierClosedToday(snap.docs.some((d) => String(d.data().date || '') === today));
            },
            onListenError('cashierClosings')
          )
        );
      } else if (r === 'teacher' && profile.classId) {
        clearAllData();
        const cId = profile.classId;
        const ttClassMap = new Map<string, TimetableSlot>();
        const ttMineMap = new Map<string, TimetableSlot>();
        const syncTt = () => {
          const merged = new Map<string, TimetableSlot>();
          ttClassMap.forEach((v, k) => merged.set(k, v));
          ttMineMap.forEach((v, k) => merged.set(k, v));
          setTimetableSlots(Array.from(merged.values()));
          markSynced();
        };
        const annAllMap = new Map<string, AnnouncementItem>();
        const annTeacherMap = new Map<string, AnnouncementItem>();
        const syncAnn = () => {
          const merged = new Map<string, AnnouncementItem>();
          annAllMap.forEach((v, k) => merged.set(k, v));
          annTeacherMap.forEach((v, k) => merged.set(k, v));
          setAnnouncements(Array.from(merged.values()));
        };

        unsubs.push(
          onSnapshot(
            doc(db, 'classes', cId),
            (snap) => {
              setRawClasses(snap.exists() ? [mapClassDoc(snap.id, snap.data())] : []);
              markSynced();
            },
            onListenError('teacher-class')
          ),
          onSnapshot(
            query(collection(db, 'students'), where('classId', '==', cId), limit(150)),
            (snap) => {
              setRawStudents(snap.docs.map((d) => mapStudentDoc(d.id, d.data(), cId)));
              markSynced();
            },
            onListenError('teacher-students')
          ),
          onSnapshot(
            query(collection(db, 'attendance'), where('classId', '==', cId), limit(150)),
            (snap) => {
              setAttendanceRecords(snap.docs.map((d) => mapAttendanceDoc(d.id, d.data(), cId)));
              markSynced();
            },
            onListenError('teacher-attendance')
          ),
          onSnapshot(
            query(collection(db, 'gradeSheets'), where('classId', '==', cId), limit(50)),
            (snap) => {
              setRawGradebookSheets(snap.docs.map((d) => mapGradeSheetDoc(d.id, d.data(), cId)));
              markSynced();
            },
            onListenError('teacher-grades')
          ),
          onSnapshot(
            query(collection(db, 'timetable'), where('classId', '==', cId), limit(100)),
            (snap) => {
              ttClassMap.clear();
              snap.docs.forEach((d) => ttClassMap.set(d.id, mapTimetableDoc(d.id, d.data(), cId)));
              syncTt();
            },
            onListenError('teacher-tt-class')
          ),
          onSnapshot(
            query(collection(db, 'timetable'), where('teacherUid', '==', user.uid), limit(100)),
            (snap) => {
              ttMineMap.clear();
              snap.docs.forEach((d) => ttMineMap.set(d.id, mapTimetableDoc(d.id, d.data(), cId)));
              syncTt();
            },
            onListenError('teacher-tt-mine')
          ),
          onSnapshot(
            query(collection(db, 'announcements'), where('audience', '==', 'all'), limit(30)),
            (snap) => {
              annAllMap.clear();
              snap.docs.forEach((d) => annAllMap.set(d.id, mapAnnouncementDoc(d.id, d.data())));
              syncAnn();
            },
            onListenError('teacher-ann-all')
          ),
          onSnapshot(
            query(collection(db, 'announcements'), where('audience', '==', 'teachers'), limit(30)),
            (snap) => {
              annTeacherMap.clear();
              snap.docs.forEach((d) => annTeacherMap.set(d.id, mapAnnouncementDoc(d.id, d.data())));
              syncAnn();
            },
            onListenError('teacher-ann-teachers')
          )
        );
      } else if (r === 'finance') {
        clearAllData();
        unsubs.push(
          onSnapshot(
            query(collection(db, 'feeRecords'), limit(300)),
            (snap) => {
              setFeeLedger(snap.docs.map((d) => mapFeeDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('finance-fees')
          ),
          onSnapshot(
            query(collection(db, 'payments'), limit(200)),
            (snap) => {
              setRawReceipts(snap.docs.map((d) => mapPaymentDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('finance-payments')
          ),
          onSnapshot(
            query(collection(db, 'expenses'), limit(200)),
            (snap) => {
              setExpenses(snap.docs.map((d) => mapExpenseDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('finance-expenses')
          ),
          onSnapshot(
            query(collection(db, 'salaries'), limit(200)),
            (snap) => {
              setSalaries(snap.docs.map((d) => mapSalaryDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('finance-salaries')
          ),
          onSnapshot(
            query(collection(db, 'transactions'), limit(200)),
            (snap) => {
              setTransactions(snap.docs.map((d) => mapTransactionDoc(d.id, d.data())));
              markSynced();
            },
            onListenError('finance-transactions')
          ),
          onSnapshot(
            query(collection(db, 'cashierClosings'), limit(50)),
            (snap) => {
              const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
              setCashierClosedToday(snap.docs.some((d) => String(d.data().date || '') === today));
            },
            onListenError('finance-closings')
          )
        );
      } else if (r === 'student' && profile.studentId) {
        clearAllData();
        const sId = profile.studentId;
        const cId = profile.classId || '';
        const annAllMap = new Map<string, AnnouncementItem>();
        const annStuMap = new Map<string, AnnouncementItem>();
        const syncAnn = () => {
          const merged = new Map<string, AnnouncementItem>();
          annAllMap.forEach((v, k) => merged.set(k, v));
          annStuMap.forEach((v, k) => {
            if (!v.classId || v.classId === cId) merged.set(k, v);
          });
          setAnnouncements(Array.from(merged.values()));
        };

        if (cId) {
          unsubs.push(
            onSnapshot(
              doc(db, 'classes', cId),
              (snap) => {
                setRawClasses(snap.exists() ? [mapClassDoc(snap.id, snap.data())] : []);
                markSynced();
              },
              onListenError('student-class')
            ),
            onSnapshot(
              query(collection(db, 'timetable'), where('classId', '==', cId), limit(80)),
              (snap) => {
                setTimetableSlots(snap.docs.map((d) => mapTimetableDoc(d.id, d.data(), cId)));
                markSynced();
              },
              onListenError('student-timetable')
            )
          );
        }

        unsubs.push(
          onSnapshot(
            doc(db, 'students', cleanId(sId)),
            (snap) => {
              if (snap.exists()) {
                setRawStudents([mapStudentDoc(snap.id, snap.data(), cId)]);
                setSelectedStudentId(snap.id);
              } else {
                setRawStudents([]);
              }
              markSynced();
            },
            onListenError('student-profile')
          ),
          onSnapshot(
            query(collection(db, 'attendance'), where('studentId', '==', sId), limit(20)),
            (snap) => {
              setAttendanceRecords(snap.docs.map((d) => mapAttendanceDoc(d.id, d.data(), cId)));
              markSynced();
            },
            onListenError('student-attendance')
          ),
          onSnapshot(
            query(collection(db, 'publishedMarks'), where('studentId', '==', sId), limit(30)),
            (snap) => {
              setPublishedMarks(snap.docs.map((d) => mapPublishedMarkDoc(d.id, d.data(), sId, cId)));
              markSynced();
            },
            onListenError('student-marks')
          ),
          onSnapshot(
            query(collection(db, 'announcements'), where('audience', '==', 'all'), limit(20)),
            (snap) => {
              annAllMap.clear();
              snap.docs.forEach((d) => annAllMap.set(d.id, mapAnnouncementDoc(d.id, d.data())));
              syncAnn();
            },
            onListenError('student-ann-all')
          ),
          onSnapshot(
            query(collection(db, 'announcements'), where('audience', '==', 'students'), limit(20)),
            (snap) => {
              annStuMap.clear();
              snap.docs.forEach((d) => annStuMap.set(d.id, mapAnnouncementDoc(d.id, d.data())));
              syncAnn();
            },
            onListenError('student-ann-students')
          )
        );
      }

      unsubsRef.current = unsubs;
      setIsSyncing(false);
    },
    [clearAllData, clearListeners]
  );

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
          const adminSnap = await getDocWithRetry(doc(db, 'config', 'admin'));
          if (!adminSnap.exists() || adminSnap.data().uid !== user.uid) {
            await signOut(auth);
            setUserProfile(null);
            setCurrentPageRaw('login');
            setAuthError('Only the registered Admin Google account can sign in with Google.');
            setAuthReady(true);
            return;
          }
          const profileSnap = await getDocWithRetry(doc(db, 'users', user.uid));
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
          const profileSnap = await getDocWithRetry(doc(db, 'users', user.uid));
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
        if (isOfflineError(err)) {
          setAuthError(
            'Could not reach the Fatuga cloud database right now. Check your internet connection or VPN/firewall and try signing in again.'
          );
          console.warn('Firestore unreachable during session verification:', err);
        } else {
          setAuthError('Session verification failed. Please sign in again.');
          console.error('Session verification failed:', err);
        }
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
      const adminSnap = await getDocWithRetry(adminRef);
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
      const msg = isOfflineError(error)
        ? 'Could not reach Cloud Firestore. Check your internet connection or VPN/firewall and try again.'
        : error instanceof Error
        ? error.message
        : 'Google Admin sign-in failed or was cancelled.';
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
        const profSnap = await getDocWithRetry(doc(db, 'users', user.uid));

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
        const code = getFirebaseErrorCode(error);
        const exact = formatExactFirebaseError(error, 'Sign-in failed');
        console.error('[Fatuga Auth Sign-In Error]', { code, error });
        setAuthError(exact);
        showToast(exact, 'error');
        return { ok: false, error: exact };
      } finally {
        authFlowBusyRef.current = false;
      }
    },
    [language, loadRoleScopedData, showToast]
  );

  const signOutFirebase = useCallback(async () => {
    clearListeners();
    let signOutErr: unknown = null;
    try {
      const signOutTask = Promise.allSettled([
        signOut(auth),
        signOutSecondaryIfInitialized(),
      ]);
      const timeoutTask = new Promise<void>((resolve) => setTimeout(resolve, 3000));
      const result = await Promise.race([signOutTask, timeoutTask]);
      if (Array.isArray(result) && result[0].status === 'rejected') {
        signOutErr = result[0].reason;
      }
    } catch (error) {
      signOutErr = error;
    } finally {
      clearAllData();
      setFirebaseUser(null);
      setUserProfile(null);
      setAuthError(null);
      setCurrentPageRaw('login');
      authFlowBusyRef.current = false;
    }

    if (signOutErr) {
      showToast('Signed out of this screen. If needed, refresh the page to finish.', 'warning');
    } else {
      showToast('Signed out cleanly.');
    }
  }, [clearAllData, clearListeners, showToast]);

  // ------------------------------------------------------------------
  // Cloud Sync Helpers (All respect Firestore rules)
  // ------------------------------------------------------------------
  const saveStudentToCloud = useCallback(
    async (stu: StudentRecord) => {
      if (!firebaseUser || !userProfile || userProfile.status !== 'Active') return;
      if (userProfile.role !== 'admin' && userProfile.role !== 'teacher') return;
      const sid = cleanId(stu.id);
      const classId = stu.classId || (userProfile.role === 'teacher' ? userProfile.classId : toClassId(stu.grade)) || '';
      if (!classId) {
        showToast('Please assign a class before saving this student.', 'error');
        return;
      }
      await trackSave(async () => {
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
          previousSchool: (stu.previousSchool || '').slice(0, 160),
          avatarUrl: (stu.avatarUrl || '').slice(0, 220000),
          attendancePct: stu.attendancePct,
          averageScore: stu.averageScore,
          customFields: stu.customFields || {},
          history: Array.isArray(stu.history) ? stu.history : [],
          deleted: Boolean(stu.deleted),
          createdAt: existing && existing.exists() ? existing.data().createdAt : serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    },
    [firebaseUser, showToast, trackSave, userProfile]
  );

  const makeSoftDeleteMeta = useCallback(() => {
    const nowLabel = new Date().toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      deleted: true,
      deletedAt: nowLabel,
      deletedBy: (userProfile?.displayName || 'User').slice(0, 120),
    };
  }, [userProfile]);

  const softDeleteStudent = useCallback(
    async (studentId: string): Promise<ActionResult> => {
      if (!firebaseUser || !userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'teacher')) {
        const error = 'You do not have permission to delete students.';
        showToast(error, 'error');
        return { ok: false, error };
      }
      const target = rawStudents.find((s) => s.id === studentId);
      if (userProfile.role === 'teacher' && target && target.classId !== userProfile.classId) {
        const error = 'Teachers can only delete students in their own assigned class.';
        showToast(error, 'error');
        return { ok: false, error };
      }
      const meta = makeSoftDeleteMeta();
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'students', cleanId(studentId)), {
            ...meta,
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog(`Moved student ${target?.fullName || studentId} to Recycle Bin`, 'Recycle Bin');
        showToast(`${target?.fullName || 'Student'} moved to Recycle Bin.`);
        return { ok: true };
      } catch (error) {
        const msg = isOfflineError(error)
          ? 'No internet connection. Saved offline and will sync when back online.'
          : error instanceof Error
          ? error.message
          : 'Unable to delete student.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, makeSoftDeleteMeta, rawStudents, showToast, trackSave, userProfile]
  );

  const removeStudent = softDeleteStudent;

  const restoreStudent = useCallback(
    async (studentId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can restore deleted students.' };
      }
      const target = rawStudents.find((s) => s.id === studentId);
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'students', cleanId(studentId)), {
            deleted: false,
            deletedAt: '',
            deletedBy: '',
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog(`Restored student ${target?.fullName || studentId}`, 'Recycle Bin');
        showToast(`${target?.fullName || 'Student'} restored.`);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to restore student.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, rawStudents, showToast, trackSave, userProfile]
  );

  const permanentlyDeleteStudent = useCallback(
    async (studentId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can permanently delete students.' };
      }
      const target = rawStudents.find((s) => s.id === studentId);
      try {
        await trackSave(() => deleteDoc(doc(db, 'students', cleanId(studentId))));
        addAuditLog(`Permanently deleted student ${target?.fullName || studentId}`, 'Recycle Bin');
        showToast(`${target?.fullName || 'Student'} permanently deleted.`);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to permanently delete student.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, rawStudents, showToast, trackSave, userProfile]
  );

  const softDeleteClass = useCallback(
    async (classId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can delete classes.' };
      }
      const target = rawClasses.find((c) => c.id === classId);
      const meta = makeSoftDeleteMeta();
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'classes', classId), {
            ...meta,
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog(`Moved class ${target?.name || classId} to Recycle Bin`, 'Recycle Bin');
        showToast(`Class ${target?.name || classId} moved to Recycle Bin.`);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to delete class.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, makeSoftDeleteMeta, rawClasses, showToast, trackSave, userProfile]
  );

  const restoreClass = useCallback(
    async (classId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can restore classes.' };
      }
      const target = rawClasses.find((c) => c.id === classId);
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'classes', classId), {
            deleted: false,
            deletedAt: '',
            deletedBy: '',
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog(`Restored class ${target?.name || classId}`, 'Recycle Bin');
        showToast(`Class ${target?.name || classId} restored.`);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to restore class.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, rawClasses, showToast, trackSave, userProfile]
  );

  const permanentlyDeleteClass = useCallback(
    async (classId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can permanently delete classes.' };
      }
      const target = rawClasses.find((c) => c.id === classId);
      try {
        await trackSave(() => deleteDoc(doc(db, 'classes', classId)));
        addAuditLog(`Permanently deleted class ${target?.name || classId}`, 'Recycle Bin');
        showToast(`Class ${target?.name || classId} permanently deleted.`);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to permanently delete class.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, rawClasses, showToast, trackSave, userProfile]
  );

  const softDeleteGradeSheet = useCallback(
    async (sheetId: string): Promise<ActionResult> => {
      if (!firebaseUser || !userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'teacher')) {
        return { ok: false, error: 'Permission denied.' };
      }
      const target = rawGradebookSheets.find((g) => g.id === sheetId);
      const meta = makeSoftDeleteMeta();
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'gradeSheets', cleanId(sheetId)), {
            ...meta,
            updatedBy: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog(`Moved grade sheet ${target?.name || sheetId} to Recycle Bin`, 'Recycle Bin');
        showToast('Grade sheet moved to Recycle Bin.');
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to delete grade sheet.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, makeSoftDeleteMeta, rawGradebookSheets, showToast, trackSave, userProfile]
  );

  const restoreGradeSheet = useCallback(
    async (sheetId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can restore grade sheets.' };
      }
      const target = rawGradebookSheets.find((g) => g.id === sheetId);
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'gradeSheets', cleanId(sheetId)), {
            deleted: false,
            deletedAt: '',
            deletedBy: '',
            updatedBy: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog(`Restored grade sheet ${target?.name || sheetId}`, 'Recycle Bin');
        showToast('Grade sheet restored.');
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to restore grade sheet.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, rawGradebookSheets, showToast, trackSave, userProfile]
  );

  const permanentlyDeleteGradeSheet = useCallback(
    async (sheetId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can permanently delete grade sheets.' };
      }
      const target = rawGradebookSheets.find((g) => g.id === sheetId);
      try {
        await trackSave(() => deleteDoc(doc(db, 'gradeSheets', cleanId(sheetId))));
        addAuditLog(`Permanently deleted grade sheet ${target?.name || sheetId}`, 'Recycle Bin');
        showToast('Grade sheet permanently deleted.');
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to permanently delete grade sheet.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, rawGradebookSheets, showToast, trackSave, userProfile]
  );

  const softDeletePayment = useCallback(
    async (paymentId: string): Promise<ActionResult> => {
      if (!firebaseUser || !userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'finance')) {
        return { ok: false, error: 'Only Admin or Finance can delete payment records.' };
      }
      const target = rawReceipts.find((r) => r.id === paymentId);
      const meta = makeSoftDeleteMeta();
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'payments', cleanId(paymentId)), {
            ...meta,
          })
        );
        addAuditLog(`Moved payment ${target?.receiptNo || paymentId} to Recycle Bin`, 'Recycle Bin');
        showToast('Payment moved to Recycle Bin.');
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to delete payment.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, makeSoftDeleteMeta, rawReceipts, showToast, trackSave, userProfile]
  );

  const restorePayment = useCallback(
    async (paymentId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can restore payments.' };
      }
      const target = rawReceipts.find((r) => r.id === paymentId);
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'payments', cleanId(paymentId)), {
            deleted: false,
            deletedAt: '',
            deletedBy: '',
          })
        );
        addAuditLog(`Restored payment ${target?.receiptNo || paymentId}`, 'Recycle Bin');
        showToast('Payment restored.');
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to restore payment.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, rawReceipts, showToast, trackSave, userProfile]
  );

  const permanentlyDeletePayment = useCallback(
    async (paymentId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can permanently delete payments.' };
      }
      const target = rawReceipts.find((r) => r.id === paymentId);
      try {
        await trackSave(() => deleteDoc(doc(db, 'payments', cleanId(paymentId))));
        addAuditLog(`Permanently deleted payment ${target?.receiptNo || paymentId}`, 'Recycle Bin');
        showToast('Payment permanently deleted.');
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to permanently delete payment.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, rawReceipts, showToast, trackSave, userProfile]
  );

  const softDeleteStaff = useCallback(
    async (staffId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can delete staff records.' };
      }
      const target = rawStaff.find((t) => t.id === staffId);
      const meta = makeSoftDeleteMeta();
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'staff', cleanId(staffId)), {
            ...meta,
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog(`Moved staff member ${target?.fullName || staffId} to Recycle Bin`, 'Recycle Bin');
        showToast(`${target?.fullName || 'Staff member'} moved to Recycle Bin.`);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to delete staff member.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, makeSoftDeleteMeta, rawStaff, showToast, trackSave, userProfile]
  );

  const restoreStaff = useCallback(
    async (staffId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can restore staff records.' };
      }
      const target = rawStaff.find((t) => t.id === staffId);
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'staff', cleanId(staffId)), {
            deleted: false,
            deletedAt: '',
            deletedBy: '',
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog(`Restored staff member ${target?.fullName || staffId}`, 'Recycle Bin');
        showToast(`${target?.fullName || 'Staff member'} restored.`);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to restore staff member.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, rawStaff, showToast, trackSave, userProfile]
  );

  const permanentlyDeleteStaff = useCallback(
    async (staffId: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can permanently delete staff records.' };
      }
      const target = rawStaff.find((t) => t.id === staffId);
      try {
        await trackSave(() => deleteDoc(doc(db, 'staff', cleanId(staffId))));
        addAuditLog(`Permanently deleted staff member ${target?.fullName || staffId}`, 'Recycle Bin');
        showToast(`${target?.fullName || 'Staff member'} permanently deleted.`);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unable to permanently delete staff member.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, rawStaff, showToast, trackSave, userProfile]
  );

  const saveAttendanceToCloud = useCallback(
    async (record: AttendanceRecord) => {
      if (!firebaseUser || !userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'teacher')) return;
      const rid = cleanId(record.studentId);
      const classId = record.classId || (userProfile.role === 'teacher' ? userProfile.classId : toClassId(record.grade)) || '';
      if (!classId) return;
      await trackSave(() =>
        setDoc(doc(db, 'attendance', rid), {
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
        })
      );
    },
    [firebaseUser, trackSave, userProfile]
  );

  const saveGradeSheetToCloud = useCallback(
    async (sheet: GradebookSheet) => {
      if (!firebaseUser || !userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'teacher')) return;
      const sid = cleanId(sheet.id);
      const classId = sheet.classId || (userProfile.role === 'teacher' ? userProfile.classId : toClassId(sheet.className)) || '';
      if (!classId) return;
      const safeStage =
        userProfile.role === 'teacher' && (sheet.stage === 'Approved' || sheet.stage === 'Published')
          ? 'Review'
          : sheet.stage;

      await trackSave(async () => {
        await setDoc(doc(db, 'gradeSheets', sid), {
          id: sid,
          name: sheet.name.slice(0, 120),
          classId,
          className: sheet.className.slice(0, 64),
          term: sheet.term.slice(0, 64),
          stage: safeStage,
          subjects: sheet.subjects,
          rows: sheet.rows,
          deleted: Boolean(sheet.deleted),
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
      });
    },
    [firebaseUser, trackSave, userProfile]
  );

  const saveTimetableSlotToCloud = useCallback(
    async (slot: TimetableSlot) => {
      if (!firebaseUser || userProfile?.role !== 'admin') return;
      const sid = cleanId(slot.id);
      const classId = slot.classId || toClassId(slot.className);
      await trackSave(() =>
        setDoc(doc(db, 'timetable', sid), {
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
        })
      );
    },
    [firebaseUser, trackSave, userProfile]
  );

  const deleteTimetableSlotFromCloud = useCallback(
    async (slotId: string) => {
      if (!firebaseUser || userProfile?.role !== 'admin') return;
      await trackSave(() => deleteDoc(doc(db, 'timetable', cleanId(slotId)))).catch((err) => {
        showToast(err instanceof Error ? err.message : 'Failed to remove timetable slot.', 'error');
      });
    },
    [firebaseUser, showToast, trackSave, userProfile]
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
      if (firebaseUser) {
        try {
          await trackSave(() =>
            setDoc(doc(db, 'announcements', id), {
              id,
              title: item.title,
              message: item.message,
              audience: item.audience,
              classId: item.classId || '',
              createdBy: item.createdBy.slice(0, 120),
              createdAt: serverTimestamp(),
            })
          );
        } catch (err) {
          showToast(err instanceof Error ? err.message : 'Failed to save announcement.', 'error');
          return false;
        }
      }
      addAuditLog(`Posted announcement "${item.title}" to ${audience}`, 'Announcements');
      showToast(`Announcement posted to ${audience}.`);
      return true;
    },
    [addAuditLog, firebaseUser, showToast, trackSave, userProfile]
  );

  // Admin: Push current starter school dataset into Firestore RBAC collections
  const syncNowToCloud = useCallback(async () => {
    if (!firebaseUser || userProfile?.role !== 'admin') {
      showToast('Only the authenticated Admin can sync school data to Firestore.', 'warning');
      return;
    }
    try {
      setIsSyncing(true);

      // 1. Classes (preserve live Firestore classes; only push existing loaded classes)
      for (const cls of classes) {
        await setDoc(doc(db, 'classes', cls.id), {
          id: cls.id,
          name: cls.name.slice(0, 64),
          levelType: cls.levelType,
          gradeName: cls.gradeName.slice(0, 48),
          section: cls.section.slice(0, 16),
          shift: cls.shift,
          teacherUid: (cls.teacherUid || '').slice(0, 128),
          teacherName: (cls.teacherName || '').slice(0, 120),
          capacity: typeof cls.capacity === 'number' ? cls.capacity : 0,
          room: (cls.room || '').slice(0, 40),
          archived: Boolean(cls.archived),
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
    classes,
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
  // 2B. Class Management (Admin Only — Firestore Confirmed Before UI Update)
  // ------------------------------------------------------------------
  const createClass = useCallback(
    async (input: CreateClassInput): Promise<ActionResult<ClassRoom>> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        const error = 'Only the Admin can create classes.';
        showToast(error, 'error');
        return { ok: false, error };
      }
      const gradeName = input.gradeName.trim();
      const section = input.section.trim().toUpperCase();
      if (!gradeName) {
        return { ok: false, error: 'Grade name is required.' };
      }
      const name = buildClassName(gradeName, section);
      const id = toClassId(name);
      if (classes.some((c) => c.id === id)) {
        const error = `Class "${name}" already exists.`;
        showToast(error, 'error');
        return { ok: false, error };
      }

      const teacherAcc = input.teacherUid
        ? portalAccounts.find((a) => a.roleType === 'teacher' && (a.uid === input.teacherUid || a.id === input.teacherUid))
        : undefined;
      const teacherUid = teacherAcc?.uid || input.teacherUid || '';
      const teacherName = teacherAcc?.fullName || '';
      const capacity = typeof input.capacity === 'number' && !isNaN(input.capacity) && input.capacity >= 0 ? Math.min(500, Math.round(input.capacity)) : 0;
      const room = (input.room || '').trim().slice(0, 40);

      try {
        await trackSave(async () => {
          await setDoc(doc(db, 'classes', id), {
            id,
            name: name.slice(0, 64),
            levelType: input.levelType,
            gradeName: gradeName.slice(0, 48),
            section: section.slice(0, 16),
            shift: input.shift,
            teacherUid: teacherUid.slice(0, 128),
            teacherName: teacherName.slice(0, 120),
            capacity,
            room,
            archived: false,
            deleted: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // Enforce one teacher per class if a teacher was assigned
          if (teacherUid) {
            for (const other of classes) {
              if (other.teacherUid === teacherUid && other.id !== id) {
                await updateDoc(doc(db, 'classes', other.id), {
                  teacherUid: '',
                  teacherName: '',
                  updatedAt: serverTimestamp(),
                });
              }
            }
            await updateDoc(doc(db, 'users', teacherUid), {
              classId: id,
              subLabel: name.slice(0, 120),
              updatedAt: serverTimestamp(),
            });
            await updateDoc(doc(db, 'portalAccounts', teacherUid), {
              classId: id,
              subLabel: name.slice(0, 120),
              updatedAt: serverTimestamp(),
            });
          }
        });

        const newClass: ClassRoom = {
          id,
          name,
          levelType: input.levelType,
          gradeName,
          section,
          shift: input.shift,
          teacherUid: teacherUid || undefined,
          teacherName: teacherName || undefined,
          capacity: capacity || undefined,
          room: room || undefined,
          archived: false,
        };
        addAuditLog(`Created class ${name} (${input.shift})`, 'Classes');
        showToast(`Class ${name} saved to Firestore.`);
        return { ok: true, data: newClass };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to create class in Firestore.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, classes, firebaseUser, portalAccounts, showToast, trackSave, userProfile]
  );

  const assignTeacherToClass = useCallback(
    async (classId: string, teacherUid: string): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        const error = 'Only the Admin can assign teachers to classes.';
        showToast(error, 'error');
        return { ok: false, error };
      }
      const cls = classes.find((c) => c.id === classId);
      if (!cls) {
        return { ok: false, error: 'Selected class does not exist.' };
      }
      const teacherAcc = teacherUid
        ? portalAccounts.find((a) => a.roleType === 'teacher' && (a.uid === teacherUid || a.id === teacherUid))
        : undefined;
      const nextUid = teacherAcc?.uid || teacherUid || '';
      const nextName = teacherAcc?.fullName || '';

      try {
        await trackSave(async () => {
          if (nextUid) {
            for (const other of classes) {
              if (other.teacherUid === nextUid && other.id !== classId) {
                await updateDoc(doc(db, 'classes', other.id), {
                  teacherUid: '',
                  teacherName: '',
                  updatedAt: serverTimestamp(),
                });
              }
            }
          }

          await updateDoc(doc(db, 'classes', classId), {
            teacherUid: nextUid.slice(0, 128),
            teacherName: nextName.slice(0, 120),
            updatedAt: serverTimestamp(),
          });

          if (nextUid) {
            await updateDoc(doc(db, 'users', nextUid), {
              classId,
              subLabel: cls.name.slice(0, 120),
              updatedAt: serverTimestamp(),
            });
            await updateDoc(doc(db, 'portalAccounts', nextUid), {
              classId,
              subLabel: cls.name.slice(0, 120),
              updatedAt: serverTimestamp(),
            });
          }
        });

        addAuditLog(
          nextUid ? `Assigned ${nextName} as responsible teacher for ${cls.name}` : `Removed responsible teacher from ${cls.name}`,
          'Classes'
        );
        showToast(nextUid ? `${nextName} assigned to ${cls.name}.` : `Responsible teacher cleared for ${cls.name}.`);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to assign teacher in Firestore.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, classes, firebaseUser, portalAccounts, showToast, trackSave, userProfile]
  );

  const updateClass = useCallback(
    async (classId: string, patch: Partial<CreateClassInput>): Promise<ActionResult<ClassRoom>> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        const error = 'Only the Admin can edit classes.';
        showToast(error, 'error');
        return { ok: false, error };
      }
      const existingCls = classes.find((c) => c.id === classId);
      if (!existingCls) {
        return { ok: false, error: 'Class not found.' };
      }
      const nextLevelType = patch.levelType ?? existingCls.levelType;
      const nextGradeName = (patch.gradeName ?? existingCls.gradeName).trim();
      const nextSection = (patch.section ?? existingCls.section).trim().toUpperCase();
      const nextName = buildClassName(nextGradeName, nextSection);
      const nextShift = patch.shift ?? existingCls.shift;
      const nextCapacity =
        patch.capacity !== undefined
          ? Math.max(0, Math.min(500, Math.round(Number(patch.capacity) || 0)))
          : existingCls.capacity ?? 0;
      const nextRoom = (patch.room !== undefined ? patch.room : existingCls.room || '').trim().slice(0, 40);

      try {
        await trackSave(() =>
          updateDoc(doc(db, 'classes', classId), {
            name: nextName.slice(0, 64),
            levelType: nextLevelType,
            gradeName: nextGradeName.slice(0, 48),
            section: nextSection.slice(0, 16),
            shift: nextShift,
            capacity: nextCapacity,
            room: nextRoom,
            updatedAt: serverTimestamp(),
          })
        );

        const updated: ClassRoom = {
          ...existingCls,
          name: nextName,
          levelType: nextLevelType,
          gradeName: nextGradeName,
          section: nextSection,
          shift: nextShift,
          capacity: nextCapacity || undefined,
          room: nextRoom || undefined,
        };

        if (patch.teacherUid !== undefined && patch.teacherUid !== (existingCls.teacherUid || '')) {
          const tRes = await assignTeacherToClass(classId, patch.teacherUid);
          if (!tRes.ok) {
            return { ok: false, error: tRes.error };
          }
        }

        addAuditLog(`Updated class ${nextName}`, 'Classes');
        showToast(`Class ${nextName} updated in Firestore.`);
        return { ok: true, data: updated };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to update class in Firestore.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, assignTeacherToClass, classes, firebaseUser, showToast, trackSave, userProfile]
  );

  const archiveClass = useCallback(
    async (classId: string, archived: boolean): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        const error = 'Only the Admin can archive or restore classes.';
        showToast(error, 'error');
        return { ok: false, error };
      }
      const cls = classes.find((c) => c.id === classId);
      if (!cls) return { ok: false, error: 'Class not found.' };
      try {
        await trackSave(() =>
          updateDoc(doc(db, 'classes', classId), {
            archived,
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog(`${archived ? 'Archived' : 'Restored'} class ${cls.name}`, 'Classes');
        showToast(`Class ${cls.name} ${archived ? 'archived' : 'restored'}.`);
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to update class status in Firestore.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, classes, firebaseUser, showToast, userProfile]
  );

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
      if (!input.fullName.trim()) {
        return { ok: false, error: 'Full name is required before creating an account.' };
      }
      if (input.roleType === 'teacher' && !input.classId) {
        return { ok: false, error: 'Every teacher must be assigned to exactly one class.' };
      }
      if (input.roleType === 'student' && !input.classId) {
        return { ok: false, error: 'Every student account must be linked to a class.' };
      }

      const existingUsernames = new Set(portalAccounts.map((a) => a.username));
      const triedUsernames = new Set<string>([username]);
      const pickNextUniqueUsername = () => {
        for (let i = 0; i < 40; i++) {
          const candidate = generateSixDigits();
          if (!existingUsernames.has(candidate) && !triedUsernames.has(candidate)) {
            triedUsernames.add(candidate);
            return candidate;
          }
        }
        const fallback = generateSixDigits();
        triedUsernames.add(fallback);
        return fallback;
      };

      const maxRetries = 2;
      let activeUsername = username;
      let newUid = '';
      let email = usernameToEmail(activeUsername);
      let secondaryAuth: Awaited<ReturnType<typeof getSecondaryAuth>> | null = null;

      try {
        secondaryAuth = await getSecondaryAuth();
        for (let attempt = 0; attempt <= maxRetries; attempt++) {
          email = usernameToEmail(activeUsername);
          try {
            const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
            newUid = cred.user.uid;
            break;
          } catch (authError) {
            const code = getFirebaseErrorCode(authError);
            const msg = authError instanceof Error ? authError.message : String(authError);
            const isEmailTaken =
              code === 'auth/email-already-in-use' || msg.includes('email-already-in-use');

            console.error('[Fatuga Account Creation Auth Error]', {
              attempt: attempt + 1,
              maxAttempts: maxRetries + 1,
              email,
              code,
              error: authError,
            });

            if (isEmailTaken && attempt < maxRetries) {
              const delayMs = (attempt + 1) * 800;
              await sleepMs(delayMs);
              activeUsername = pickNextUniqueUsername();
              continue;
            }
            const exactAuthError = formatExactFirebaseError(
              authError,
              `Auth createUserWithEmailAndPassword failed for ${email}`
            );
            showToast(exactAuthError, 'error');
            return { ok: false, error: exactAuthError };
          }
        }
      } finally {
        if (secondaryAuth) {
          await signOut(secondaryAuth).catch((signOutErr) => {
            console.warn('[Fatuga Secondary Auth Sign-Out Warning]', signOutErr);
          });
        }
      }

      if (!newUid) {
        const error = 'Auth createUserWithEmailAndPassword returned no user UID.';
        console.error('[Fatuga Account Creation Error]', error);
        showToast(error, 'error');
        return { ok: false, error };
      }

      const resolvedStudentId =
        input.roleType === 'student' ? cleanId(input.studentId || `stu_${newUid.slice(0, 12)}`) : '';

      // 1. Write role profile at /users/{newUid} using Admin's primary session
      try {
        await setDoc(doc(db, 'users', newUid), {
          uid: newUid,
          username: activeUsername,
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
      } catch (profileErr) {
        const code = getFirebaseErrorCode(profileErr);
        console.error('[Fatuga Account Creation Firestore /users Write Error]', {
          newUid,
          username: activeUsername,
          code,
          error: profileErr,
        });
        const exact = formatExactFirebaseError(
          profileErr,
          `Auth user ${email} (uid: ${newUid}) was created, but Firestore /users/${newUid} write failed`
        );
        showToast(exact, 'error');
        return { ok: false, error: exact };
      }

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
        username: activeUsername,
        password,
        status: 'Active',
        lastLogin: 'Never',
      };

      try {
        await setDoc(doc(db, 'portalAccounts', newUid), {
          uid: newUid,
          personId: account.personId,
          fullName: account.fullName.slice(0, 120),
          roleType: account.roleType,
          subLabel: account.subLabel.slice(0, 120),
          classId: account.classId || '',
          studentId: account.studentId || '',
          username: activeUsername,
          password,
          status: 'Active',
          lastLogin: 'Never',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (portalErr) {
        const code = getFirebaseErrorCode(portalErr);
        console.error('[Fatuga Account Creation Firestore /portalAccounts Write Error]', {
          newUid,
          username: activeUsername,
          code,
          error: portalErr,
        });
        const exact = formatExactFirebaseError(
          portalErr,
          `Auth user ${email} and /users/${newUid} were created, but Firestore /portalAccounts/${newUid} write failed`
        );
        showToast(exact, 'error');
        return { ok: false, error: exact };
      }

      if (input.roleType === 'teacher' && input.classId) {
        const targetCls = classes.find((c) => c.id === input.classId);
        if (targetCls) {
          try {
            await updateDoc(doc(db, 'classes', targetCls.id), {
              teacherUid: newUid,
              teacherName: account.fullName.slice(0, 120),
              updatedAt: serverTimestamp(),
            });
            setClasses((prev) =>
              prev.map((c) =>
                c.id === targetCls.id ? { ...c, teacherUid: newUid, teacherName: account.fullName } : c
              )
            );
          } catch (classErr) {
            const code = getFirebaseErrorCode(classErr);
            console.error('[Fatuga Class Teacher Assignment Error]', {
              classId: targetCls.id,
              newUid,
              code,
              error: classErr,
            });
            showToast(
              formatExactFirebaseError(classErr, `Account created, but assigning teacher to class ${targetCls.name} failed`),
              'warning'
            );
          }
        }
      }

      setPortalAccounts((prev) => [account, ...prev]);
      addAuditLog(`Created ${input.roleType} account for ${account.fullName} (${activeUsername})`, 'Accounts & Logins');
      const retryNote =
        activeUsername !== username ? ` (requested ${username} was taken; assigned ${activeUsername})` : '';
      showToast(`Account created for ${account.fullName} (${activeUsername})${retryNote}.`);
      return { ok: true, account };
    },
    [addAuditLog, classes, portalAccounts, showToast, userProfile]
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
      if (acc.roleType === 'teacher' && (acc.uid || acc.id)) {
        await assignTeacherToClass(classId, acc.uid || acc.id);
        return;
      }
      const clsName = classes.find((c) => c.id === classId)?.name || classId;
      if (!acc.uid || !firebaseUser) return;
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
        setPortalAccounts((prev) =>
          prev.map((a) => (a.id === acc.id ? { ...a, classId, subLabel: clsName } : a))
        );
        addAuditLog(`Assigned ${acc.fullName} to ${clsName}`, 'Accounts & Logins');
        showToast(`${acc.fullName} assigned exclusively to ${clsName}.`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to assign class in Firestore.', 'error');
      }
    },
    [addAuditLog, assignTeacherToClass, classes, firebaseUser, showToast, userProfile]
  );

  // ------------------------------------------------------------------
  // 3B. Student Registration (Single & Bulk), Edit, Transfer, Withdraw
  // ------------------------------------------------------------------
  const generateUniqueStudentCode = useCallback(
    (extraCount = 0) => {
      let maxNum = 400;
      for (const s of students) {
        const match = s.studentCode.match(/(\d+)$/);
        if (match) {
          const n = parseInt(match[1], 10);
          if (!isNaN(n) && n > maxNum) maxNum = n;
        }
      }
      const next = maxNum + 1 + extraCount;
      return `FTG-2026-${String(next).padStart(4, '0')}`;
    },
    [students]
  );

  const generateUniqueUsername = useCallback(
    (reserved: Set<string>) => {
      const existing = new Set(portalAccounts.map((a) => a.username));
      for (let i = 0; i < 40; i++) {
        const candidate = generateSixDigits();
        if (!existing.has(candidate) && !reserved.has(candidate)) {
          reserved.add(candidate);
          return candidate;
        }
      }
      return generateSixDigits();
    },
    [portalAccounts]
  );

  const registerStudent = useCallback(
    async (input: RegisterStudentInput): Promise<RegisterStudentResult> => {
      if (!firebaseUser || !userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'teacher')) {
        const error = 'Only Admin or a class Teacher can register students.';
        showToast(error, 'error');
        return { ok: false, error };
      }
      const fullName = input.fullName.trim();
      if (!fullName) {
        return { ok: false, error: 'Student full name is required.' };
      }

      const targetClassId = userProfile.role === 'teacher' ? userProfile.classId || '' : input.classId;
      const cls = classes.find((c) => c.id === targetClassId && !c.archived);
      if (!cls) {
        const error = 'Please create and select an active class before registering a student.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const studentId = cleanId(`stu_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`);
      const studentCode = generateUniqueStudentCode();

      const student: StudentRecord = {
        id: studentId,
        studentCode,
        fullName: fullName.slice(0, 120),
        classId: cls.id,
        grade: cls.name,
        sheetId: `sheet-${cls.id}`,
        shift: cls.shift,
        status: 'Active',
        gender: input.gender,
        dob: input.dob.trim(),
        guardianName: input.guardianName.trim(),
        guardianPhone: input.guardianPhone.trim(),
        guardianRelation: (input.guardianRelation || 'Parent / Guardian').trim(),
        address: input.address.trim(),
        previousSchool: (input.previousSchool || '').trim() || undefined,
        avatarUrl: input.avatarUrl || undefined,
        feeBalance: 0,
        attendancePct: 100,
        averageScore: 0,
        customFields: {},
        documents: [],
        history: [
          {
            date: todayLabel,
            event: `Registered into ${cls.name} (${cls.shift}) · ID ${studentCode}`,
            by: userProfile.displayName,
          },
        ],
      };

      const attRecord: AttendanceRecord = {
        studentId,
        studentCode,
        fullName: student.fullName,
        classId: cls.id,
        grade: cls.name,
        marks: {},
        meta: {},
      };

      try {
        // 1. Confirm student doc saved in Firestore FIRST
        await setDoc(doc(db, 'students', studentId), {
          studentId,
          studentCode: student.studentCode.slice(0, 32),
          fullName: student.fullName.slice(0, 120),
          classId: cls.id,
          grade: cls.name.slice(0, 40),
          sheetId: student.sheetId.slice(0, 64),
          shift: cls.shift,
          status: 'Active',
          gender: student.gender,
          dob: student.dob.slice(0, 32),
          guardianName: student.guardianName.slice(0, 120),
          guardianPhone: student.guardianPhone.slice(0, 40),
          guardianRelation: student.guardianRelation.slice(0, 40),
          address: student.address.slice(0, 240),
          previousSchool: (student.previousSchool || '').slice(0, 160),
          avatarUrl: (student.avatarUrl || '').slice(0, 220000),
          attendancePct: 100,
          averageScore: 0,
          customFields: {},
          history: student.history,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // 2. Immediately create attendance row in Firestore so student appears in Attendance right away
        await setDoc(doc(db, 'attendance', studentId), {
          recordId: studentId,
          studentId,
          studentCode: student.studentCode.slice(0, 32),
          fullName: student.fullName.slice(0, 120),
          classId: cls.id,
          grade: cls.name.slice(0, 40),
          marks: {},
          meta: {},
          updatedBy: firebaseUser.uid,
          updatedAt: serverTimestamp(),
        });

        // 3. Append student row into all existing gradeSheets for this class
        const matchingSheets = gradebookSheets.filter(
          (sh) =>
            (sh.classId || toClassId(sh.className)) === cls.id &&
            (userProfile.role === 'admin' || sh.stage === 'Draft' || sh.stage === 'Review')
        );
        const updatedSheets: GradebookSheet[] = [];
        for (const sh of matchingSheets) {
          if (!sh.rows.some((r) => r.studentId === studentId)) {
            const nextSheet: GradebookSheet = {
              ...sh,
              rows: [
                ...sh.rows,
                { studentId, studentCode, fullName: student.fullName, scores: {} },
              ],
            };
            await saveGradeSheetToCloud(nextSheet);
            updatedSheets.push(nextSheet);
          }
        }

        // 4. Update local state ONLY after Firestore writes succeed
        setStudents((prev) => [student, ...prev]);
        setAttendanceRecords((prev) => (prev.some((a) => a.studentId === studentId) ? prev : [...prev, attRecord]));
        if (updatedSheets.length > 0) {
          const map = new Map(updatedSheets.map((s) => [s.id, s]));
          setGradebookSheets((prev) => prev.map((sh) => map.get(sh.id) || sh));
        }

        // 5. Admin-only: create isolated fee record (zero fake debt) & auto-create 6-digit login
        let createdAccount: PortalAccount | undefined;
        let loginError: string | undefined;

        if (userProfile.role === 'admin') {
          const feeId = cleanId(`fee_${studentId}`);
          const newFee: FeeLedgerItem = {
            id: feeId,
            studentId,
            studentCode,
            studentName: student.fullName,
            classId: cls.id,
            grade: cls.name,
            planLabel: `${cls.name} — No fee plan yet`,
            totalFee: 0,
            discount: 0,
            fine: 0,
            paidAmount: 0,
            dueAmount: 0,
            lastMethod: '—',
            status: 'Paid',
          };
          await setDoc(doc(db, 'feeRecords', feeId), {
            ...newFee,
            id: feeId,
            studentId,
            studentCode: newFee.studentCode.slice(0, 32),
            studentName: newFee.studentName.slice(0, 120),
            classId: cls.id,
            grade: cls.name.slice(0, 40),
            planLabel: newFee.planLabel.slice(0, 120),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          setFeeLedger((prev) => [newFee, ...prev]);

          if (input.createLogin !== false) {
            const username = generateUniqueUsername(new Set());
            const password = generateSixDigits();
            const loginRes = await createPortalAccount({
              fullName: student.fullName,
              roleType: 'student',
              username,
              password,
              classId: cls.id,
              studentId,
              subLabel: cls.name,
            });
            if (loginRes.ok && loginRes.account) {
              createdAccount = loginRes.account;
            } else {
              loginError = loginRes.error || 'Could not create student Auth login automatically.';
            }
          }
        }

        addAuditLog(`Registered student ${student.fullName} (${studentCode}) in ${cls.name}`, 'Students');
        if (!loginError) {
          showToast(`Registered ${student.fullName} (${studentCode}) in ${cls.name}.`);
        }
        return { ok: true, student, account: createdAccount, loginError };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to save student in Firestore.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [
      addAuditLog,
      classes,
      createPortalAccount,
      firebaseUser,
      generateUniqueStudentCode,
      generateUniqueUsername,
      gradebookSheets,
      saveGradeSheetToCloud,
      showToast,
      userProfile,
    ]
  );

  const bulkRegisterStudents = useCallback(
    async (classId: string, rawLines: string[]): Promise<BulkRegisterResult> => {
      if (!firebaseUser || !userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'teacher')) {
        return {
          ok: false,
          error: 'Only Admin or a class Teacher can register students.',
          createdStudents: [],
          createdAccounts: [],
          errors: [],
          loginWarnings: [],
        };
      }
      const names = rawLines
        .map((line) => line.replace(/^\s*(?:\d+[.)\-:]|[-*•])\s*/, '').trim())
        .filter((line) => line.length >= 2);
      if (names.length === 0) {
        return {
          ok: false,
          error: 'Paste at least one student name (one name per line).',
          createdStudents: [],
          createdAccounts: [],
          errors: [],
          loginWarnings: [],
        };
      }
      const targetClassId = userProfile.role === 'teacher' ? userProfile.classId || '' : classId;
      const cls = classes.find((c) => c.id === targetClassId && !c.archived);
      if (!cls) {
        return {
          ok: false,
          error: 'Please select an active class first.',
          createdStudents: [],
          createdAccounts: [],
          errors: [],
          loginWarnings: [],
        };
      }

      const createdStudents: StudentRecord[] = [];
      const createdAccounts: PortalAccount[] = [];
      const errors: { name: string; error: string }[] = [];
      const loginWarnings: { name: string; error: string }[] = [];
      const reservedUsernames = new Set<string>();
      const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const sheetsToSync = new Map<string, GradebookSheet>(
        gradebookSheets
          .filter(
            (sh) =>
              (sh.classId || toClassId(sh.className)) === cls.id &&
              (userProfile.role === 'admin' || sh.stage === 'Draft' || sh.stage === 'Review')
          )
          .map((sh) => [sh.id, { ...sh, rows: [...sh.rows] }])
      );

      for (let i = 0; i < names.length; i++) {
        const fullName = names[i];
        const studentId = cleanId(`stu_${Date.now()}_${i}_${Math.floor(100 + Math.random() * 900)}`);
        const studentCode = generateUniqueStudentCode(i);
        const student: StudentRecord = {
          id: studentId,
          studentCode,
          fullName: fullName.slice(0, 120),
          classId: cls.id,
          grade: cls.name,
          sheetId: `sheet-${cls.id}`,
          shift: cls.shift,
          status: 'Active',
          gender: 'Female',
          dob: '',
          guardianName: '',
          guardianPhone: '',
          guardianRelation: 'Parent / Guardian',
          address: '',
          feeBalance: 0,
          attendancePct: 100,
          averageScore: 0,
          customFields: {},
          documents: [],
          history: [
            {
              date: todayLabel,
              event: `Bulk registered into ${cls.name} (${cls.shift}) · ID ${studentCode}`,
              by: userProfile.displayName,
            },
          ],
        };

        try {
          await setDoc(doc(db, 'students', studentId), {
            studentId,
            studentCode: studentCode.slice(0, 32),
            fullName: student.fullName.slice(0, 120),
            classId: cls.id,
            grade: cls.name.slice(0, 40),
            sheetId: student.sheetId.slice(0, 64),
            shift: cls.shift,
            status: 'Active',
            gender: 'Female',
            dob: '',
            guardianName: '',
            guardianPhone: '',
            guardianRelation: 'Parent / Guardian',
            address: '',
            previousSchool: '',
            avatarUrl: '',
            attendancePct: 100,
            averageScore: 0,
            customFields: {},
            history: student.history,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          await setDoc(doc(db, 'attendance', studentId), {
            recordId: studentId,
            studentId,
            studentCode: studentCode.slice(0, 32),
            fullName: student.fullName.slice(0, 120),
            classId: cls.id,
            grade: cls.name.slice(0, 40),
            marks: {},
            meta: {},
            updatedBy: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          });

          sheetsToSync.forEach((sh) => {
            if (!sh.rows.some((r) => r.studentId === studentId)) {
              sh.rows.push({ studentId, studentCode, fullName: student.fullName, scores: {} });
            }
          });

          createdStudents.push(student);

          if (userProfile.role === 'admin') {
            const feeId = cleanId(`fee_${studentId}`);
            const newFee: FeeLedgerItem = {
              id: feeId,
              studentId,
              studentCode,
              studentName: student.fullName,
              classId: cls.id,
              grade: cls.name,
              planLabel: `${cls.name} — No fee plan yet`,
              totalFee: 0,
              discount: 0,
              fine: 0,
              paidAmount: 0,
              dueAmount: 0,
              lastMethod: '—',
              status: 'Paid',
            };
            await setDoc(doc(db, 'feeRecords', feeId), {
              ...newFee,
              updatedAt: serverTimestamp(),
            }).catch(() => {});
            setFeeLedger((prev) => [newFee, ...prev]);

            const username = generateUniqueUsername(reservedUsernames);
            const password = generateSixDigits();
            const loginRes = await createPortalAccount({
              fullName: student.fullName,
              roleType: 'student',
              username,
              password,
              classId: cls.id,
              studentId,
              subLabel: cls.name,
            });
            if (loginRes.ok && loginRes.account) {
              createdAccounts.push(loginRes.account);
            } else {
              loginWarnings.push({
                name: fullName,
                error: loginRes.error || 'Auth login could not be created.',
              });
            }
          }
        } catch (err) {
          errors.push({
            name: fullName,
            error: err instanceof Error ? err.message : 'Firestore write failed.',
          });
        }
      }

      if (createdStudents.length > 0) {
        for (const sh of sheetsToSync.values()) {
          await saveGradeSheetToCloud(sh).catch(() => {});
        }
        setStudents((prev) => [...createdStudents, ...prev]);
        setAttendanceRecords((prev) => [
          ...prev,
          ...createdStudents.map((s) => ({
            studentId: s.id,
            studentCode: s.studentCode,
            fullName: s.fullName,
            classId: cls.id,
            grade: cls.name,
            marks: {},
            meta: {},
          })),
        ]);
        if (sheetsToSync.size > 0) {
          setGradebookSheets((prev) => prev.map((sh) => sheetsToSync.get(sh.id) || sh));
        }
        addAuditLog(`Bulk registered ${createdStudents.length} students into ${cls.name}`, 'Students');
        showToast(`Saved ${createdStudents.length} student(s) to ${cls.name}.`);
      }

      return {
        ok: createdStudents.length > 0,
        error: createdStudents.length === 0 ? errors[0]?.error || 'No students were saved.' : undefined,
        createdStudents,
        createdAccounts,
        errors,
        loginWarnings,
      };
    },
    [
      addAuditLog,
      classes,
      createPortalAccount,
      firebaseUser,
      generateUniqueStudentCode,
      generateUniqueUsername,
      gradebookSheets,
      saveGradeSheetToCloud,
      showToast,
      userProfile,
    ]
  );

  const editStudent = useCallback(
    async (
      studentId: string,
      patch: Partial<
        Pick<
          StudentRecord,
          | 'fullName'
          | 'gender'
          | 'dob'
          | 'guardianName'
          | 'guardianPhone'
          | 'guardianRelation'
          | 'address'
          | 'previousSchool'
          | 'avatarUrl'
          | 'status'
        >
      >
    ): Promise<ActionResult<StudentRecord>> => {
      if (!firebaseUser || !userProfile || (userProfile.role !== 'admin' && userProfile.role !== 'teacher')) {
        const error = 'You do not have permission to edit student records.';
        showToast(error, 'error');
        return { ok: false, error };
      }
      const existingStu = students.find((s) => s.id === studentId);
      if (!existingStu) return { ok: false, error: 'Student not found.' };
      if (userProfile.role === 'teacher' && existingStu.classId !== userProfile.classId) {
        const error = 'Teachers can only edit students in their own assigned class.';
        showToast(error, 'error');
        return { ok: false, error };
      }

      const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const nextHistory = [
        { date: todayLabel, event: 'Updated student registration profile', by: userProfile.displayName },
        ...(existingStu.history || []),
      ];
      const updated: StudentRecord = {
        ...existingStu,
        ...patch,
        fullName: (patch.fullName ?? existingStu.fullName).trim().slice(0, 120),
        history: nextHistory,
      };

      try {
        await updateDoc(doc(db, 'students', cleanId(studentId)), {
          fullName: updated.fullName,
          gender: updated.gender,
          dob: (updated.dob || '').slice(0, 32),
          guardianName: (updated.guardianName || '').slice(0, 120),
          guardianPhone: (updated.guardianPhone || '').slice(0, 40),
          guardianRelation: (updated.guardianRelation || 'Parent / Guardian').slice(0, 40),
          address: (updated.address || '').slice(0, 240),
          previousSchool: (updated.previousSchool || '').slice(0, 160),
          avatarUrl: (updated.avatarUrl || '').slice(0, 220000),
          status: updated.status,
          history: nextHistory,
          updatedAt: serverTimestamp(),
        });

        setStudents((prev) => prev.map((s) => (s.id === studentId ? updated : s)));
        if (patch.fullName) {
          setAttendanceRecords((prev) =>
            prev.map((a) => (a.studentId === studentId ? { ...a, fullName: updated.fullName } : a))
          );
        }
        addAuditLog(`Edited student ${updated.fullName} (${updated.studentCode})`, 'Students');
        showToast(`${updated.fullName} saved to Firestore.`);
        return { ok: true, data: updated };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to update student in Firestore.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, showToast, students, userProfile]
  );

  const transferStudent = useCallback(
    async (studentId: string, targetClassId: string, note?: string): Promise<ActionResult<StudentRecord>> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        const error = 'Only the Admin can transfer students between classes.';
        showToast(error, 'error');
        return { ok: false, error };
      }
      const existingStu = students.find((s) => s.id === studentId);
      const targetCls = classes.find((c) => c.id === targetClassId && !c.archived);
      if (!existingStu || !targetCls) {
        return { ok: false, error: 'Student or destination class not found.' };
      }
      if (existingStu.classId === targetCls.id) {
        return { ok: false, error: `${existingStu.fullName} is already in ${targetCls.name}.` };
      }

      const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const historyEntry = {
        date: todayLabel,
        event: `Transferred from ${existingStu.grade} to ${targetCls.name}${note?.trim() ? ` — ${note.trim()}` : ''}`,
        by: userProfile.displayName,
      };
      const nextHistory = [historyEntry, ...(existingStu.history || [])];
      const updated: StudentRecord = {
        ...existingStu,
        classId: targetCls.id,
        grade: targetCls.name,
        shift: targetCls.shift,
        sheetId: `sheet-${targetCls.id}`,
        status: 'Active',
        history: nextHistory,
      };

      try {
        await updateDoc(doc(db, 'students', cleanId(studentId)), {
          classId: targetCls.id,
          grade: targetCls.name.slice(0, 40),
          shift: targetCls.shift,
          sheetId: updated.sheetId.slice(0, 64),
          status: 'Active',
          history: nextHistory,
          updatedAt: serverTimestamp(),
        });

        // Update attendance record classId
        const existingAtt = attendanceRecords.find((a) => a.studentId === studentId);
        await setDoc(doc(db, 'attendance', cleanId(studentId)), {
          recordId: cleanId(studentId),
          studentId: cleanId(studentId),
          studentCode: updated.studentCode.slice(0, 32),
          fullName: updated.fullName.slice(0, 120),
          classId: targetCls.id,
          grade: targetCls.name.slice(0, 40),
          marks: existingAtt?.marks || {},
          meta: existingAtt?.meta || {},
          updatedBy: firebaseUser.uid,
          updatedAt: serverTimestamp(),
        });

        // Add student row to destination class gradeSheets if any exist
        const destSheets = gradebookSheets.filter(
          (sh) => (sh.classId || toClassId(sh.className)) === targetCls.id
        );
        for (const sh of destSheets) {
          if (!sh.rows.some((r) => r.studentId === studentId)) {
            const nextSh = {
              ...sh,
              rows: [...sh.rows, { studentId, studentCode: updated.studentCode, fullName: updated.fullName, scores: {} }],
            };
            await saveGradeSheetToCloud(nextSh);
            setGradebookSheets((prev) => prev.map((g) => (g.id === sh.id ? nextSh : g)));
          }
        }

        // Sync linked portal account classId if it exists
        const linkedAcc = portalAccounts.find((a) => a.roleType === 'student' && a.studentId === studentId);
        if (linkedAcc?.uid) {
          await updateDoc(doc(db, 'users', linkedAcc.uid), {
            classId: targetCls.id,
            subLabel: targetCls.name.slice(0, 120),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          await updateDoc(doc(db, 'portalAccounts', linkedAcc.uid), {
            classId: targetCls.id,
            subLabel: targetCls.name.slice(0, 120),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          setPortalAccounts((prev) =>
            prev.map((a) => (a.uid === linkedAcc.uid ? { ...a, classId: targetCls.id, subLabel: targetCls.name } : a))
          );
        }

        setStudents((prev) => prev.map((s) => (s.id === studentId ? updated : s)));
        setAttendanceRecords((prev) => {
          if (prev.some((a) => a.studentId === studentId)) {
            return prev.map((a) =>
              a.studentId === studentId ? { ...a, classId: targetCls.id, grade: targetCls.name } : a
            );
          }
          return [
            ...prev,
            {
              studentId,
              studentCode: updated.studentCode,
              fullName: updated.fullName,
              classId: targetCls.id,
              grade: targetCls.name,
              marks: {},
              meta: {},
            },
          ];
        });

        addAuditLog(`Transferred ${updated.fullName} from ${existingStu.grade} to ${targetCls.name}`, 'Students');
        showToast(`${updated.fullName} transferred to ${targetCls.name}. History preserved.`);
        return { ok: true, data: updated };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to transfer student in Firestore.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [
      addAuditLog,
      attendanceRecords,
      classes,
      firebaseUser,
      gradebookSheets,
      portalAccounts,
      saveGradeSheetToCloud,
      showToast,
      students,
      userProfile,
    ]
  );

  const withdrawStudent = useCallback(
    async (studentId: string, reason: string): Promise<ActionResult<StudentRecord>> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        const error = 'Only the Admin can withdraw students.';
        showToast(error, 'error');
        return { ok: false, error };
      }
      const existingStu = students.find((s) => s.id === studentId);
      if (!existingStu) return { ok: false, error: 'Student not found.' };

      const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const cleanReason = reason.trim() || 'Family relocation / request';
      const nextHistory = [
        { date: todayLabel, event: `Withdrawn — ${cleanReason}`, by: userProfile.displayName },
        ...(existingStu.history || []),
      ];
      const updated: StudentRecord = {
        ...existingStu,
        status: 'Withdrawn',
        history: nextHistory,
      };

      try {
        await updateDoc(doc(db, 'students', cleanId(studentId)), {
          status: 'Withdrawn',
          history: nextHistory,
          updatedAt: serverTimestamp(),
        });
        setStudents((prev) => prev.map((s) => (s.id === studentId ? updated : s)));
        addAuditLog(`Withdrew student ${updated.fullName} (${cleanReason})`, 'Students');
        showToast(`${updated.fullName} marked as Withdrawn. History kept safely.`);
        return { ok: true, data: updated };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to withdraw student in Firestore.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, showToast, students, userProfile]
  );

  const resetPortalAccountPassword = useCallback(
    async (acc: PortalAccount, newPassword: string): Promise<ActionResult> => {
      if (userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can reset passwords.' };
      }
      const cleanNew = newPassword.trim();
      if (cleanNew.length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters.' };
      }
      if (!acc.uid || !firebaseUser) {
        return { ok: false, error: 'Account record is missing its login ID.' };
      }
      let secondaryAuth: Awaited<ReturnType<typeof getSecondaryAuth>> | null = null;
      try {
        secondaryAuth = await getSecondaryAuth();
        await signInWithEmailAndPassword(secondaryAuth, usernameToEmail(acc.username), acc.password);
        if (!secondaryAuth.currentUser) {
          throw new Error('Could not verify existing credentials.');
        }
        await updatePassword(secondaryAuth.currentUser, cleanNew);
      } catch (error) {
        const exact = formatExactFirebaseError(error, 'Password reset failed');
        console.error('[Fatuga Reset Password Auth Error]', {
          username: acc.username,
          code: getFirebaseErrorCode(error),
          error,
        });
        showToast(exact, 'error');
        return { ok: false, error: exact };
      } finally {
        if (secondaryAuth) {
          await signOut(secondaryAuth).catch(() => {});
        }
      }

      try {
        await trackSave(() =>
          updateDoc(doc(db, 'portalAccounts', acc.uid!), {
            password: cleanNew,
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog(`Reset password for ${acc.fullName} (${acc.username})`, 'Accounts & Logins');
        showToast(`Password updated for ${acc.fullName}. New password works immediately.`);
        return { ok: true };
      } catch (error) {
        const exact = formatExactFirebaseError(
          error,
          `Auth password updated, but Firestore /portalAccounts/${acc.uid} write failed`
        );
        console.error('[Fatuga Reset Password Firestore Error]', {
          uid: acc.uid,
          code: getFirebaseErrorCode(error),
          error,
        });
        showToast(exact, 'error');
        return { ok: false, error: exact };
      }
    },
    [addAuditLog, firebaseUser, showToast, trackSave, userProfile]
  );

  const updatePortalAccountUsername = useCallback(
    async (acc: PortalAccount, username: string): Promise<ActionResult> => {
      if (userProfile?.role !== 'admin' || !/^\d{6}$/.test(username)) {
        return { ok: false, error: 'Username must be exactly 6 digits.' };
      }
      if (!acc.uid || !firebaseUser) {
        return { ok: false, error: 'Account record is missing its login ID.' };
      }
      let secondaryAuth: Awaited<ReturnType<typeof getSecondaryAuth>> | null = null;
      try {
        secondaryAuth = await getSecondaryAuth();
        await signInWithEmailAndPassword(secondaryAuth, usernameToEmail(acc.username), acc.password);
        if (!secondaryAuth.currentUser) {
          throw new Error('Could not verify existing login.');
        }
        await updateEmail(secondaryAuth.currentUser, usernameToEmail(username));
      } catch (err) {
        const exact = formatExactFirebaseError(err, 'Username update failed');
        console.error('[Fatuga Update Username Auth Error]', {
          oldUsername: acc.username,
          newUsername: username,
          code: getFirebaseErrorCode(err),
          error: err,
        });
        showToast(exact, 'error');
        return { ok: false, error: exact };
      } finally {
        if (secondaryAuth) {
          await signOut(secondaryAuth).catch(() => {});
        }
      }

      try {
        await trackSave(async () => {
          await updateDoc(doc(db, 'users', acc.uid!), {
            username,
            email: usernameToEmail(username),
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'portalAccounts', acc.uid!), {
            username,
            updatedAt: serverTimestamp(),
          });
        });
        addAuditLog(`Changed username for ${acc.fullName} from ${acc.username} to ${username}`, 'Accounts & Logins');
        showToast(`Username updated to ${username}.`);
        return { ok: true };
      } catch (err) {
        const exact = formatExactFirebaseError(
          err,
          `Auth email updated, but Firestore update for ${acc.uid} failed`
        );
        console.error('[Fatuga Update Username Firestore Error]', {
          uid: acc.uid,
          code: getFirebaseErrorCode(err),
          error: err,
        });
        showToast(exact, 'error');
        return { ok: false, error: exact };
      }
    },
    [addAuditLog, firebaseUser, showToast, trackSave, userProfile]
  );

  const updatePortalAccountResetNote = useCallback(
    async (acc: PortalAccount, note: string) => {
      if (userProfile?.role !== 'admin') return;
      if (acc.uid && firebaseUser) {
        await trackSave(() =>
          updateDoc(doc(db, 'portalAccounts', acc.uid!), {
            note: note.slice(0, 240),
            updatedAt: serverTimestamp(),
          })
        ).catch(() => {});
      }
      addAuditLog(`Updated note for ${acc.fullName}`, 'Accounts & Logins');
      showToast('Note saved.');
    },
    [addAuditLog, firebaseUser, showToast, trackSave, userProfile]
  );

  const saveApplicationToCloud = useCallback(
    async (app: AdmissionApplication): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can save applications.' };
      }
      try {
        await trackSave(() =>
          setDoc(doc(db, 'applications', cleanId(app.id)), {
            ...app,
            id: cleanId(app.id),
            updatedAt: serverTimestamp(),
          })
        );
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to save application.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [firebaseUser, showToast, trackSave, userProfile]
  );

  const saveLeaveRequestToCloud = useCallback(
    async (leave: LeaveRequest): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can save leave requests.' };
      }
      try {
        await trackSave(() =>
          setDoc(doc(db, 'leaveRequests', cleanId(leave.id)), {
            ...leave,
            id: cleanId(leave.id),
            updatedAt: serverTimestamp(),
          })
        );
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to save leave request.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [firebaseUser, showToast, trackSave, userProfile]
  );

  const saveSettingsToCloud = useCallback(
    async (next: SchoolSettings): Promise<ActionResult> => {
      if (!firebaseUser || userProfile?.role !== 'admin') {
        return { ok: false, error: 'Only Admin can update school settings.' };
      }
      try {
        await trackSave(() =>
          setDoc(doc(db, 'settings', 'school'), {
            ...next,
            updatedAt: serverTimestamp(),
          })
        );
        addAuditLog('Updated school settings', 'Settings');
        showToast('School settings saved.');
        return { ok: true };
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Failed to save settings.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [addAuditLog, firebaseUser, showToast, trackSave, userProfile]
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
      if (!firebaseUser || userProfile?.role !== 'admin') return;
      const target = applications.find((a) => a.id === appId);
      if (!target) return;

      const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const nextNum = 400 + students.length + 1;
      const newStudentId = `stu-${Date.now()}`;
      const studentCode = `FTG-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`;
      const sheetId = studentSheets.find((s) => s.grade === grade)?.id || toClassId(grade);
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
        feeBalance: 0,
        attendancePct: 100,
        averageScore: target.testScore || 0,
        customFields: {},
        documents: [
          { name: 'Birth Certificate', verified: target.docs.birthCert, date: todayLabel },
          { name: 'Previous Report Card', verified: target.docs.reportCard, date: todayLabel },
        ],
        history: [
          {
            date: todayLabel,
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
        planLabel: `${grade} Term Enrollment`,
        totalFee: 0,
        discount: 0,
        fine: 0,
        paidAmount: 0,
        dueAmount: 0,
        lastMethod: '—',
        status: 'Paid',
      };

      const updatedApp: AdmissionApplication = {
        ...target,
        status: 'Accepted',
        gradeApplying: grade,
        shift,
        history: [
          { date: todayLabel, note: `Enrolled into ${grade} (${shift}) · ID ${studentCode}`, actor: userProfile.displayName },
          ...target.history,
        ],
      };

      void trackSave(async () => {
        await saveStudentToCloud(newStudent);
        await setDoc(doc(db, 'applications', cleanId(updatedApp.id)), {
          ...updatedApp,
          id: cleanId(updatedApp.id),
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'feeRecords', cleanId(newFee.id)), {
          ...newFee,
          id: cleanId(newFee.id),
          studentId: cleanId(newFee.studentId),
          updatedAt: serverTimestamp(),
        });
      })
        .then(() => {
          addAuditLog(`Enrolled ${target.applicantName} (${studentCode}) into ${grade}`, 'Admissions');
          showToast(`${target.applicantName} enrolled! Create their portal login in Accounts & Logins.`);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Failed to enroll applicant.', 'error');
        });
    },
    [addAuditLog, applications, firebaseUser, saveStudentToCloud, showToast, studentSheets, students.length, trackSave, userProfile]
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
      if (!firebaseUser || (userProfile?.role !== 'admin' && userProfile?.role !== 'finance')) return null;
      const ledgerItem = feeLedger.find((f) => f.studentId === studentId);
      if (!ledgerItem || amount <= 0) return null;

      const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const appliedAmount = Math.min(amount, Math.max(ledgerItem.dueAmount, amount));
      const nextDue = Math.max(0, ledgerItem.dueAmount - appliedAmount);
      const nextPaid = ledgerItem.paidAmount + appliedAmount;
      const nextStatus: FeeLedgerItem['status'] =
        nextDue === 0 ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Unpaid';

      const receiptNum = `#RCP-${new Date().getFullYear()}-${String(1001 + rawReceipts.length).padStart(4, '0')}`;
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
        dateLabel: todayLabel,
        lineItem: note || ledgerItem.planLabel,
        discount: ledgerItem.discount,
        verified: true,
        deleted: false,
      };

      const updatedLedgerItem: FeeLedgerItem = {
        ...ledgerItem,
        paidAmount: nextPaid,
        dueAmount: nextDue,
        lastMethod: method,
        status: nextStatus,
      };

      const newTx: CashTransaction = {
        id: `tx-${Date.now()}`,
        date: todayLabel,
        description: `${ledgerItem.studentName} — Fee Payment`,
        category: 'Tuition Fee',
        type: 'Inflow',
        amount: appliedAmount,
        method,
        reference: receiptNum,
      };

      void trackSave(async () => {
        await setDoc(doc(db, 'feeRecords', cleanId(updatedLedgerItem.id)), {
          ...updatedLedgerItem,
          id: cleanId(updatedLedgerItem.id),
          studentId: cleanId(updatedLedgerItem.studentId),
          classId: updatedLedgerItem.classId || toClassId(updatedLedgerItem.grade),
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'payments', cleanId(newReceipt.id)), {
          ...newReceipt,
          id: cleanId(newReceipt.id),
          studentId: cleanId(newReceipt.studentId),
          deleted: false,
          createdAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'transactions', cleanId(newTx.id)), {
          ...newTx,
          id: cleanId(newTx.id),
          createdAt: serverTimestamp(),
        });
      })
        .then(() => {
          setSelectedReceiptId(newReceipt.id);
          addAuditLog(`Recorded payment ETB ${appliedAmount.toLocaleString()} (${receiptNum})`, 'Fees & Payments');
          showToast(`Payment recorded! Official receipt ${receiptNum} issued.`);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Failed to save fee payment.', 'error');
        });

      return newReceipt;
    },
    [addAuditLog, feeLedger, firebaseUser, rawReceipts.length, showToast, trackSave, userProfile]
  );

  const paySalary = useCallback(
    (salaryId: string): boolean => {
      if (!firebaseUser || (userProfile?.role !== 'admin' && userProfile?.role !== 'finance')) return false;
      const target = salaries.find((s) => s.id === salaryId);
      if (!target || target.status === 'Paid') return false;
      if (target.netSalary > availableCashBalance) {
        showToast('Insufficient school cash balance for this salary disbursement.', 'error');
        return false;
      }
      const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const tx: CashTransaction = {
        id: `tx-${Date.now()}`,
        date: todayLabel,
        description: `Salary Paid — ${target.staffName}`,
        category: 'Salaries',
        type: 'Outflow',
        amount: target.netSalary,
        method: target.method,
        reference: `PAY-${target.staffId.toUpperCase()}`,
      };
      void trackSave(async () => {
        await setDoc(doc(db, 'salaries', cleanId(salaryId)), {
          ...target,
          id: cleanId(salaryId),
          status: 'Paid',
          paidDate: todayLabel,
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'transactions', cleanId(tx.id)), {
          ...tx,
          id: cleanId(tx.id),
          createdAt: serverTimestamp(),
        });
      })
        .then(() => {
          addAuditLog(`Paid salary ETB ${target.netSalary.toLocaleString()} to ${target.staffName}`, 'Expenses & Closing');
          showToast(`Salary paid to ${target.staffName} (ETB ${target.netSalary.toLocaleString()}).`);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Failed to record salary payment.', 'error');
        });
      return true;
    },
    [addAuditLog, availableCashBalance, firebaseUser, salaries, showToast, trackSave, userProfile]
  );

  const payAllPendingSalaries = useCallback((): number => {
    if (!firebaseUser || (userProfile?.role !== 'admin' && userProfile?.role !== 'finance')) return 0;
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
    const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const tx: CashTransaction = {
      id: `tx-${Date.now()}`,
      date: todayLabel,
      description: `Payroll Batch Settlement (${pending.length} Staff)`,
      category: 'Salaries',
      type: 'Outflow',
      amount: totalPending,
      method: 'CBE Batch Transfer',
      reference: `PAY-BATCH-${Date.now().toString().slice(-4)}`,
    };
    void trackSave(async () => {
      for (const sal of pending) {
        await setDoc(doc(db, 'salaries', cleanId(sal.id)), {
          ...sal,
          id: cleanId(sal.id),
          status: 'Paid',
          paidDate: todayLabel,
          updatedAt: serverTimestamp(),
        });
      }
      await setDoc(doc(db, 'transactions', cleanId(tx.id)), {
        ...tx,
        id: cleanId(tx.id),
        createdAt: serverTimestamp(),
      });
    })
      .then(() => {
        addAuditLog(`Settled ${pending.length} pending salaries (ETB ${totalPending.toLocaleString()})`, 'Expenses & Closing');
        showToast(`Settled ${pending.length} pending salaries totaling ETB ${totalPending.toLocaleString()}.`);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Failed to settle pending salaries.', 'error');
      });
    return pending.length;
  }, [addAuditLog, availableCashBalance, firebaseUser, salaries, showToast, trackSave, userProfile]);

  const createExpense = useCallback(
    (exp: Omit<ExpenseItem, 'id' | 'status'>) => {
      if (!firebaseUser || (userProfile?.role !== 'admin' && userProfile?.role !== 'finance')) return;
      const item: ExpenseItem = {
        ...exp,
        id: `exp-${Date.now()}`,
        status: 'Pending',
      };
      void trackSave(() =>
        setDoc(doc(db, 'expenses', cleanId(item.id)), {
          ...item,
          id: cleanId(item.id),
          updatedAt: serverTimestamp(),
        })
      )
        .then(() => {
          addAuditLog(`Submitted expense request: ${exp.title} (ETB ${exp.amount.toLocaleString()})`, 'Expenses & Closing');
          showToast('Expense saved for approval.');
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Failed to save expense.', 'error');
        });
    },
    [addAuditLog, firebaseUser, showToast, trackSave, userProfile]
  );

  const approveExpense = useCallback(
    (expenseId: string): boolean => {
      if (!firebaseUser || (userProfile?.role !== 'admin' && userProfile?.role !== 'finance')) return false;
      const target = expenses.find((e) => e.id === expenseId);
      if (!target || target.status === 'Approved') return false;
      if (target.amount > availableCashBalance) {
        showToast('Insufficient school cash balance to approve expense.', 'error');
        return false;
      }
      const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const nextMethod = target.method === 'Pending' ? 'Cash' : target.method;
      const tx: CashTransaction = {
        id: `tx-${Date.now()}`,
        date: todayLabel,
        description: target.title,
        category: target.category,
        type: 'Outflow',
        amount: target.amount,
        method: nextMethod,
        reference: `EXP-${expenseId.slice(-4).toUpperCase()}`,
      };
      void trackSave(async () => {
        await setDoc(doc(db, 'expenses', cleanId(expenseId)), {
          ...target,
          id: cleanId(expenseId),
          status: 'Approved',
          method: nextMethod,
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'transactions', cleanId(tx.id)), {
          ...tx,
          id: cleanId(tx.id),
          createdAt: serverTimestamp(),
        });
      })
        .then(() => {
          addAuditLog(`Approved expense: ${target.title} (ETB ${target.amount.toLocaleString()})`, 'Expenses & Closing');
          showToast(`Expense approved & deducted (ETB ${target.amount.toLocaleString()}).`);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Failed to approve expense.', 'error');
        });
      return true;
    },
    [addAuditLog, availableCashBalance, expenses, firebaseUser, showToast, trackSave, userProfile]
  );

  const closeCashierRegister = useCallback(
    (countedCash: number, notes: string) => {
      if (!firebaseUser || (userProfile?.role !== 'admin' && userProfile?.role !== 'finance')) return;
      const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const cid = cleanId(`close_${Date.now()}`);
      void trackSave(() =>
        setDoc(doc(db, 'cashierClosings', cid), {
          id: cid,
          date: todayLabel,
          expectedCash: availableCashBalance,
          countedCash,
          variance: countedCash - availableCashBalance,
          notes: (notes || 'Balanced').slice(0, 500),
          closedBy: userProfile.displayName.slice(0, 120),
          createdAt: serverTimestamp(),
        })
      )
        .then(() => {
          setCashierClosedToday(true);
          addAuditLog(
            `Closed daily cashier register · Counted ETB ${countedCash.toLocaleString()} (${notes || 'Balanced'})`,
            'Cashier Closing'
          );
          showToast('Daily cashier register closed and reconciled.');
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Failed to save cashier closing.', 'error');
        });
    },
    [addAuditLog, availableCashBalance, firebaseUser, showToast, trackSave, userProfile]
  );

  const addStaffMember = useCallback(
    (member: Omit<StaffMember, 'id'>) => {
      if (!firebaseUser || userProfile?.role !== 'admin') return;
      const id = cleanId(`stf_${Date.now()}`);
      const salId = cleanId(`sal_${Date.now()}`);
      const newStaff: StaffMember = { ...member, id };
      const newSalary: SalaryItem = {
        id: salId,
        staffId: id,
        staffName: member.fullName,
        role: member.role,
        department: member.department,
        netSalary: member.salary,
        method: 'CBE Transfer',
        status: 'Pending',
      };
      void trackSave(async () => {
        await setDoc(doc(db, 'staff', id), {
          ...newStaff,
          deleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await setDoc(doc(db, 'salaries', salId), {
          ...newSalary,
          paidDate: '',
          updatedAt: serverTimestamp(),
        });
      })
        .then(() => {
          addAuditLog(`Added staff member ${member.fullName} (${member.role})`, 'Staff & HR');
          showToast(`${member.fullName} saved to Staff & Payroll. Create their login in Accounts & Logins.`);
        })
        .catch((err) => {
          showToast(err instanceof Error ? err.message : 'Failed to save staff member.', 'error');
        });
    },
    [addAuditLog, firebaseUser, showToast, trackSave, userProfile]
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
    saveStatus,
    saveError,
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
    classes,
    createClass,
    updateClass,
    archiveClass,
    assignTeacherToClass,
    students,
    setStudents,
    saveStudentToCloud,
    registerStudent,
    bulkRegisterStudents,
    editStudent,
    transferStudent,
    withdrawStudent,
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
    deletedClasses,
    deletedStudents,
    deletedGradeSheets,
    deletedPayments,
    deletedStaff,
    softDeleteClass,
    restoreClass,
    permanentlyDeleteClass,
    softDeleteStudent,
    restoreStudent,
    permanentlyDeleteStudent,
    softDeleteGradeSheet,
    restoreGradeSheet,
    permanentlyDeleteGradeSheet,
    softDeletePayment,
    restorePayment,
    permanentlyDeletePayment,
    softDeleteStaff,
    restoreStaff,
    permanentlyDeleteStaff,
    portalAccounts,
    setPortalAccounts,
    createPortalAccount,
    togglePortalAccountStatus,
    assignPortalAccountClass,
    updatePortalAccountUsername,
    resetPortalAccountPassword,
    updatePortalAccountResetNote,
    saveApplicationToCloud,
    saveLeaveRequestToCloud,
    saveSettingsToCloud,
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
