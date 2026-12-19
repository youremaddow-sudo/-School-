import {
  AdmissionApplication,
  AttendanceCorrection,
  AttendanceRecord,
  AuditLogItem,
  CashTransaction,
  ExpenseItem,
  FeeLedgerItem,
  FeeReceipt,
  GradebookSheet,
  LanguageCode,
  LeaveRequest,
  NotificationItem,
  PeriodDef,
  PortalAccount,
  SalaryItem,
  SchoolSettings,
  StaffMember,
  StudentColumnDef,
  StudentRecord,
  StudentSheet,
  TimetableSlot,
} from '../types/erp';

export const FATUGA_LOGO_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrCgZwasW1cER6K19aTpcXQgotl83R4qsKv5GKm9s6XCuIfNQhvGuq9NAK3CwQXYl2BIXQY0BWzdSZYm2nm5Ok2yG05uGc7ch5I_1uckEDAP5x2bG9k4WEjtuUgOPVDAyLH3s61pOYqMdeBLk1zIienXAOrAGmVwb0VPNK9gUMhOMwYtz9GnYDRu3iLYKJj6AgfunFti17UFSdQynUeUhwrkSBFBLmpALJLkoZd7j9LO479Hxg';

export const LANGUAGE_COPY: Record<
  LanguageCode,
  {
    dir: 'ltr' | 'rtl';
    label: string;
    loginTitle: string;
    heroTitle: string;
    heroDesc: string;
    dashboardTitle: string;
    quickActions: string;
  }
> = {
  en: {
    dir: 'ltr',
    label: 'English',
    loginTitle: 'Sign in to Fatuga School',
    heroTitle: 'Unified School Operations for the Horn of Africa',
    heroDesc:
      'Manage admissions, daily attendance, Ethiopian & Gregorian timetables, ETB fee collection, cashier closing, and parent portals in one connected system.',
    dashboardTitle: 'School Overview',
    quickActions: 'Quick Actions',
  },
  so: {
    dir: 'ltr',
    label: 'Soomaali',
    loginTitle: 'Gal Dugsiga Fatuga',
    heroTitle: 'Maamulka Dugsiga ee Geeska Afrika',
    heroDesc:
      'Ku maamul diiwaangelinta, xaadirinta maalinlaha ah, jadwalka waxbarashada, lacag ururinta ETB, iyo bogga waalidiinta hal nidaam.',
    dashboardTitle: 'Guudmar Dugsiga',
    quickActions: 'Ficilada Degdegga ah',
  },
  am: {
    dir: 'ltr',
    label: 'አማርኛ',
    loginTitle: 'ወደ ፋቱጋ ትምህርት ቤት ይግቡ',
    heroTitle: 'የተቀናጀ የትምህርት ቤት አስተዳደር ሥርዓት',
    heroDesc:
      'ምዝገባን፣ የዕለት ተዕለት ክትትልን፣ የጊዜ ሰሌዳን፣ የክፍያ አሰባሰብን እና የወላጅ መግቢያን በአንድ ሥርዓት ያስተዳድሩ።',
    dashboardTitle: 'የትምህርት ቤት አጠቃላይ እይታ',
    quickActions: 'ፈጣን እርምጃዎች',
  },
  ar: {
    dir: 'rtl',
    label: 'العربية',
    loginTitle: 'تسجيل الدخول إلى مدرسة فاتوغا',
    heroTitle: 'إدارة مدرسية موحدة للقرن الأفريقي',
    heroDesc:
      'إدارة القبول والحضور اليومي والجداول الدراسية وتحصيل الرسوم وإغلاق الصندوق وبوابة أولياء الأمور في نظام واحد متصل.',
    dashboardTitle: 'نظرة عامة على المدرسة',
    quickActions: 'إجراءات سريعة',
  },
};

// Structural UI defaults only (NO demo / mock records!)
export const INITIAL_PERIODS: PeriodDef[] = [
  { id: 'P1', label: 'Period 1', timeRange: '08:00 – 08:45' },
  { id: 'P2', label: 'Period 2', timeRange: '08:50 – 09:35' },
  { id: 'P3', label: 'Period 3', timeRange: '09:50 – 10:35' },
  { id: 'P4', label: 'Period 4', timeRange: '10:40 – 11:25' },
  { id: 'P5', label: 'Period 5', timeRange: '11:30 – 12:15' },
  { id: 'P6', label: 'Period 6', timeRange: '13:30 – 14:15' },
];

export const INITIAL_STUDENT_COLUMNS: StudentColumnDef[] = [
  { key: 'studentCode', label: 'Student ID', visible: true },
  { key: 'fullName', label: 'Full Name', visible: true },
  { key: 'grade', label: 'Class / Section', visible: true },
  { key: 'shift', label: 'Shift', visible: true },
  { key: 'guardianName', label: 'Guardian', visible: true },
  { key: 'guardianPhone', label: 'Phone', visible: true },
  { key: 'feeBalance', label: 'Fee Balance (ETB)', visible: true },
  { key: 'status', label: 'Status', visible: true },
];

// All live records start empty and come strictly from Cloud Firestore
export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];
export const INITIAL_STUDENT_SHEETS: StudentSheet[] = [];
export const INITIAL_STUDENTS: StudentRecord[] = [];
export const INITIAL_APPLICATIONS: AdmissionApplication[] = [];
export const INITIAL_TIMETABLE_SLOTS: TimetableSlot[] = [];
export const INITIAL_ATTENDANCE: AttendanceRecord[] = [];
export const INITIAL_ATTENDANCE_CORRECTIONS: AttendanceCorrection[] = [];
export const INITIAL_GRADEBOOK_SHEETS: GradebookSheet[] = [];
export const INITIAL_FEE_LEDGER: FeeLedgerItem[] = [];
export const INITIAL_RECEIPTS: FeeReceipt[] = [];
export const INITIAL_SALARIES: SalaryItem[] = [];
export const INITIAL_EXPENSES: ExpenseItem[] = [];
export const INITIAL_TRANSACTIONS: CashTransaction[] = [];
export const INITIAL_STAFF: StaffMember[] = [];
export const INITIAL_LEAVE_REQUESTS: LeaveRequest[] = [];
export const INITIAL_PORTAL_ACCOUNTS: PortalAccount[] = [];
export const INITIAL_AUDIT_LOGS: AuditLogItem[] = [];

export const INITIAL_SETTINGS: SchoolSettings = {
  schoolName: 'Fatuga School',
  location: '',
  phone: '',
  academicYear: '2026/27',
  ethiopianYear: '2019 EC',
  activeTerm: 'Term 2',
  passMark: 50,
  gradingScale: [
    { letter: 'A', min: 90, max: 100, remark: 'Excellent' },
    { letter: 'B', min: 80, max: 89, remark: 'Very Good' },
    { letter: 'C', min: 65, max: 79, remark: 'Good' },
    { letter: 'D', min: 50, max: 64, remark: 'Satisfactory' },
    { letter: 'F', min: 0, max: 49, remark: 'Needs Support' },
  ],
  feeTypes: ['Term Tuition', 'Registration Fee', 'Lab & Library Fee', 'School Bus Transport', 'Uniform & Books', 'Late Payment Fine'],
  systemUsers: [],
};
