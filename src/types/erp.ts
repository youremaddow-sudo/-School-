export type ErpRole = 'admin' | 'teacher' | 'finance' | 'student';

export type LanguageCode = 'en' | 'so' | 'am' | 'ar';

export type AppPage =
  | 'login'
  | 'dashboard'
  | 'classes'
  | 'teacher_home'
  | 'student_portal'
  | 'admissions'
  | 'students'
  | 'profile'
  | 'timetable'
  | 'attendance'
  | 'gradebook'
  | 'fees'
  | 'expenses'
  | 'staff'
  | 'reports'
  | 'accounts'
  | 'recycle_bin';

export type ClassLevelType = 'KG' | 'Primary' | 'Secondary' | 'Custom';

export interface ClassRoom {
  id: string;
  name: string;
  levelType: ClassLevelType;
  gradeName: string;
  section: string;
  shift: 'Morning' | 'Afternoon';
  teacherUid?: string;
  teacherName?: string;
  capacity?: number;
  room?: string;
  archived?: boolean;
  deleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export function toClassId(gradeOrName: string): string {
  const cleaned = gradeOrName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'class-default';
}

export function buildClassName(gradeName: string, section: string): string {
  const g = gradeName.trim();
  const s = section.trim().toUpperCase();
  if (!s) return g;
  return `${g}-${s}`;
}

export const LEVEL_GRADE_PRESETS: Record<Exclude<ClassLevelType, 'Custom'>, string[]> = {
  KG: ['KG1', 'KG2', 'KG3'],
  Primary: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8'],
  Secondary: ['Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'],
};

export const SCHOOL_CLASS_OPTIONS: { id: string; name: string; shift: 'Morning' | 'Afternoon'; room: string }[] = [
  { id: 'grade-10-a', name: 'Grade 10-A', shift: 'Morning', room: 'Rm 201' },
  { id: 'grade-8-b', name: 'Grade 8-B', shift: 'Morning', room: 'Rm 104' },
  { id: 'grade-11-a', name: 'Grade 11-A', shift: 'Afternoon', room: 'Rm 302' },
  { id: 'grade-9-a', name: 'Grade 9-A', shift: 'Afternoon', room: 'Rm 108' },
];

export interface UserProfile {
  uid: string;
  username?: string;
  displayName: string;
  email?: string;
  role: ErpRole;
  status: 'Active' | 'Disabled';
  classId?: string;
  studentId?: string;
  subLabel?: string;
  preferredLanguage?: LanguageCode;
  lastLogin?: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  audience: 'all' | 'teachers' | 'students' | 'finance';
  classId?: string;
  createdBy: string;
  createdAt?: string;
}

export interface PublishedMarkRecord {
  id: string;
  studentId: string;
  classId: string;
  sheetId: string;
  sheetName: string;
  term: string;
  entries: { subject: string; score: string; gradeLetter: string }[];
  average?: number;
}

export type ApplicationStatus = 'New' | 'Under Review' | 'Accepted' | 'Waitlisted' | 'Rejected';

export type StudentStatus = 'Active' | 'Suspended' | 'Transferred' | 'Withdrawn';

export type AttendanceMark = 'P' | 'A' | 'L' | 'E' | 'LE';

export type GradebookStage = 'Draft' | 'Review' | 'Approved' | 'Published';

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  targetPage: AppPage;
  read: boolean;
}

export interface StudentColumnDef {
  key: string;
  label: string;
  visible: boolean;
  isCustom?: boolean;
}

export interface StudentRecord {
  id: string;
  studentCode: string;
  fullName: string;
  classId?: string;
  grade: string;
  sheetId: string;
  shift: 'Morning' | 'Afternoon';
  status: StudentStatus;
  gender: 'Female' | 'Male';
  dob: string;
  guardianName: string;
  guardianPhone: string;
  guardianRelation: string;
  address: string;
  previousSchool?: string;
  feeBalance: number;
  attendancePct: number;
  averageScore: number;
  avatarUrl?: string;
  customFields: Record<string, string>;
  documents: { name: string; verified: boolean; date: string }[];
  history: { date: string; event: string; by: string }[];
  deleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface StudentSheet {
  id: string;
  name: string;
  grade: string;
}

export interface AdmissionApplication {
  id: string;
  refCode: string;
  applicantName: string;
  dob: string;
  gender: 'Female' | 'Male';
  gradeApplying: string;
  shift: 'Morning' | 'Afternoon';
  previousSchool: string;
  guardianName: string;
  guardianPhone: string;
  address: string;
  submittedDate: string;
  status: ApplicationStatus;
  testScore: number;
  notes: string;
  rejectionReason?: string;
  docs: {
    birthCert: boolean;
    reportCard: boolean;
    immunization: boolean;
    photos: boolean;
  };
  history: { date: string; note: string; actor: string }[];
}

export interface TimetableSlot {
  id: string;
  day: string;
  periodId: string;
  classId?: string;
  className: string;
  subject: string;
  teacherId: string;
  teacherUid?: string;
  teacherName: string;
  room: string;
}

export interface PeriodDef {
  id: string;
  label: string;
  timeRange: string;
}

export interface AttendanceRecord {
  studentId: string;
  studentCode: string;
  fullName: string;
  classId?: string;
  grade: string;
  marks: Record<string, AttendanceMark>; // 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri'
  meta: Record<string, { time?: string; reason?: string }>;
}

export interface AttendanceCorrection {
  id: string;
  studentName: string;
  day: string;
  fromMark: AttendanceMark;
  toMark: AttendanceMark;
  reason: string;
  by: string;
  time: string;
}

export interface GradebookSubject {
  key: string;
  label: string;
  maxScore: number;
}

export interface GradebookRow {
  studentId: string;
  studentCode: string;
  fullName: string;
  scores: Record<string, string>; // numeric string or 'EX' | 'AB'
}

export interface GradebookSheet {
  id: string;
  name: string;
  classId?: string;
  className: string;
  term: string;
  stage: GradebookStage;
  subjects: GradebookSubject[];
  rows: GradebookRow[];
  deleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface FeeLedgerItem {
  id: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  classId?: string;
  grade: string;
  planLabel: string;
  totalFee: number;
  discount: number;
  fine: number;
  paidAmount: number;
  dueAmount: number;
  lastMethod: string;
  status: 'Paid' | 'Partial' | 'Unpaid';
}

export interface FeeReceipt {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  classId?: string;
  grade: string;
  amount: number;
  method: string;
  reference: string;
  dateLabel: string;
  lineItem: string;
  discount: number;
  verified: boolean;
  deleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface SalaryItem {
  id: string;
  staffId: string;
  staffName: string;
  role: string;
  department: string;
  netSalary: number;
  method: string;
  status: 'Paid' | 'Pending';
  paidDate?: string;
}

export interface ExpenseItem {
  id: string;
  title: string;
  category: 'Utilities' | 'Supplies' | 'Maintenance' | 'Transport' | 'Events';
  vendor: string;
  amount: number;
  date: string;
  method: string;
  status: 'Approved' | 'Pending';
  requestedBy: string;
}

export interface CashTransaction {
  id: string;
  date: string;
  description: string;
  category: string;
  type: 'Inflow' | 'Outflow';
  amount: number;
  method: string;
  reference: string;
}

export interface StaffMember {
  id: string;
  staffCode: string;
  fullName: string;
  role: string;
  department: string;
  phone: string;
  email: string;
  shift: 'Morning' | 'Afternoon' | 'Full Day';
  salary: number;
  status: 'Active' | 'On Leave';
  todayAttendance: 'Present' | 'Late' | 'On Leave';
  qualifications: string;
  joinedDate: string;
  deleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface LeaveRequest {
  id: string;
  staffId: string;
  staffName: string;
  role: string;
  dates: string;
  days: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  substituteName?: string;
}

export interface PortalAccount {
  id: string;
  uid?: string;
  personId: string;
  fullName: string;
  roleType: 'teacher' | 'finance' | 'student';
  subLabel: string; // Class or Department
  classId?: string;
  studentId?: string;
  username: string; // 6 digits
  password: string; // 6+ chars
  status: 'Active' | 'Disabled';
  lastLogin: string;
  note?: string;
  deleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  module: string;
}

export interface SchoolSettings {
  schoolName: string;
  location: string;
  phone: string;
  academicYear: string;
  ethiopianYear: string;
  activeTerm: string;
  passMark: number;
  gradingScale: { letter: string; min: number; max: number; remark: string }[];
  feeTypes: string[];
  systemUsers: { id: string; name: string; email: string; role: ErpRole; active: boolean }[];
}
