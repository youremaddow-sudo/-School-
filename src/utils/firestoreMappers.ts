import {
  AdmissionApplication,
  AnnouncementItem,
  AttendanceRecord,
  AuditLogItem,
  CashTransaction,
  ClassLevelType,
  ClassRoom,
  ExpenseItem,
  FeeLedgerItem,
  FeeReceipt,
  GradebookSheet,
  LeaveRequest,
  PortalAccount,
  PublishedMarkRecord,
  SalaryItem,
  SchoolSettings,
  StaffMember,
  StudentRecord,
  TimetableSlot,
  toClassId,
} from '../types/erp';

type RawDoc = Record<string, unknown>;

export function mapClassDoc(id: string, raw: RawDoc): ClassRoom {
  const name = String(raw.name || id);
  const fallbackParts = name.split('-');
  return {
    id,
    name,
    levelType: (['KG', 'Primary', 'Secondary', 'Custom'].includes(String(raw.levelType))
      ? raw.levelType
      : 'Custom') as ClassLevelType,
    gradeName: String(raw.gradeName || fallbackParts[0] || name),
    section: String(raw.section ?? (fallbackParts.length > 1 ? fallbackParts.slice(1).join('-') : '')),
    shift: raw.shift === 'Afternoon' ? 'Afternoon' : 'Morning',
    teacherUid: raw.teacherUid ? String(raw.teacherUid) : undefined,
    teacherName: raw.teacherName ? String(raw.teacherName) : undefined,
    capacity: typeof raw.capacity === 'number' ? raw.capacity : undefined,
    room: raw.room ? String(raw.room) : undefined,
    archived: Boolean(raw.archived),
    deleted: Boolean(raw.deleted),
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : undefined,
    deletedBy: raw.deletedBy ? String(raw.deletedBy) : undefined,
  };
}

export function mapStudentDoc(id: string, raw: RawDoc, fallbackClassId = ''): StudentRecord {
  const cId = String(raw.classId || fallbackClassId || toClassId(String(raw.grade || '')));
  return {
    id,
    studentCode: String(raw.studentCode || 'FTG-2026-0000'),
    fullName: String(raw.fullName || 'Student'),
    classId: cId,
    grade: String(raw.grade || cId),
    sheetId: String(raw.sheetId || `sheet-${cId}`),
    shift: raw.shift === 'Afternoon' ? 'Afternoon' : 'Morning',
    status: (raw.status as StudentRecord['status']) || 'Active',
    gender: raw.gender === 'Male' ? 'Male' : 'Female',
    dob: String(raw.dob || ''),
    guardianName: String(raw.guardianName || ''),
    guardianPhone: String(raw.guardianPhone || ''),
    guardianRelation: String(raw.guardianRelation || 'Guardian'),
    address: String(raw.address || ''),
    previousSchool: raw.previousSchool ? String(raw.previousSchool) : undefined,
    avatarUrl: raw.avatarUrl ? String(raw.avatarUrl) : undefined,
    feeBalance: 0,
    attendancePct: Number(raw.attendancePct ?? 100),
    averageScore: Number(raw.averageScore ?? 0),
    customFields: (raw.customFields as Record<string, string>) || {},
    documents: [],
    history: Array.isArray(raw.history) ? (raw.history as StudentRecord['history']) : [],
    deleted: Boolean(raw.deleted),
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : undefined,
    deletedBy: raw.deletedBy ? String(raw.deletedBy) : undefined,
  };
}

export function mapAttendanceDoc(id: string, raw: RawDoc, fallbackClassId = ''): AttendanceRecord {
  return {
    studentId: String(raw.studentId || id),
    studentCode: String(raw.studentCode || ''),
    fullName: String(raw.fullName || ''),
    classId: String(raw.classId || fallbackClassId),
    grade: String(raw.grade || ''),
    marks: (raw.marks as AttendanceRecord['marks']) || {},
    meta: (raw.meta as AttendanceRecord['meta']) || {},
  };
}

export function mapGradeSheetDoc(id: string, raw: RawDoc, fallbackClassId = ''): GradebookSheet {
  return {
    id,
    name: String(raw.name || 'Grade Sheet'),
    classId: String(raw.classId || fallbackClassId),
    className: String(raw.className || ''),
    term: String(raw.term || 'Term 2 · 2026/27'),
    stage: (raw.stage as GradebookSheet['stage']) || 'Draft',
    subjects: Array.isArray(raw.subjects) ? (raw.subjects as GradebookSheet['subjects']) : [],
    rows: Array.isArray(raw.rows) ? (raw.rows as GradebookSheet['rows']) : [],
    deleted: Boolean(raw.deleted),
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : undefined,
    deletedBy: raw.deletedBy ? String(raw.deletedBy) : undefined,
  };
}

export function mapPublishedMarkDoc(id: string, raw: RawDoc, fallbackStudentId = '', fallbackClassId = ''): PublishedMarkRecord {
  return {
    id,
    studentId: String(raw.studentId || fallbackStudentId),
    classId: String(raw.classId || fallbackClassId),
    sheetId: String(raw.sheetId || ''),
    sheetName: String(raw.sheetName || ''),
    term: String(raw.term || ''),
    entries: Array.isArray(raw.entries) ? (raw.entries as PublishedMarkRecord['entries']) : [],
    average: raw.average !== undefined ? Number(raw.average) : undefined,
  };
}

export function mapTimetableDoc(id: string, raw: RawDoc, fallbackClassId = ''): TimetableSlot {
  return {
    id,
    day: String(raw.day || 'Mon'),
    periodId: String(raw.periodId || 'P1'),
    classId: String(raw.classId || fallbackClassId),
    className: String(raw.className || ''),
    subject: String(raw.subject || ''),
    teacherId: String(raw.teacherId || ''),
    teacherUid: raw.teacherUid ? String(raw.teacherUid) : undefined,
    teacherName: String(raw.teacherName || ''),
    room: String(raw.room || ''),
  };
}

export function mapAnnouncementDoc(id: string, raw: RawDoc): AnnouncementItem {
  return {
    id,
    title: String(raw.title || ''),
    message: String(raw.message || ''),
    audience: (raw.audience as AnnouncementItem['audience']) || 'all',
    classId: raw.classId ? String(raw.classId) : undefined,
    createdBy: String(raw.createdBy || 'School Admin'),
    createdAt: raw.createdAt && typeof raw.createdAt === 'object' && 'toDate' in raw.createdAt
      ? (raw.createdAt as { toDate: () => Date }).toDate().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
      : 'Synced',
  };
}

export function mapPortalAccountDoc(id: string, raw: RawDoc): PortalAccount {
  return {
    id,
    uid: String(raw.uid || id),
    personId: String(raw.personId || id),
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
    deleted: Boolean(raw.deleted),
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : undefined,
    deletedBy: raw.deletedBy ? String(raw.deletedBy) : undefined,
  };
}

export function mapFeeDoc(id: string, raw: RawDoc): FeeLedgerItem {
  return {
    id,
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
}

export function mapPaymentDoc(id: string, raw: RawDoc): FeeReceipt {
  return {
    id,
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
    deleted: Boolean(raw.deleted),
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : undefined,
    deletedBy: raw.deletedBy ? String(raw.deletedBy) : undefined,
  };
}

export function mapExpenseDoc(id: string, raw: RawDoc): ExpenseItem {
  return {
    id,
    title: String(raw.title || ''),
    category: (raw.category as ExpenseItem['category']) || 'Utilities',
    vendor: String(raw.vendor || ''),
    amount: Number(raw.amount ?? 0),
    date: String(raw.date || ''),
    method: String(raw.method || ''),
    status: raw.status === 'Approved' ? 'Approved' : 'Pending',
    requestedBy: String(raw.requestedBy || ''),
  };
}

export function mapSalaryDoc(id: string, raw: RawDoc): SalaryItem {
  return {
    id,
    staffId: String(raw.staffId || ''),
    staffName: String(raw.staffName || ''),
    role: String(raw.role || ''),
    department: String(raw.department || ''),
    netSalary: Number(raw.netSalary ?? 0),
    method: String(raw.method || ''),
    status: raw.status === 'Paid' ? 'Paid' : 'Pending',
    paidDate: raw.paidDate ? String(raw.paidDate) : undefined,
  };
}

export function mapTransactionDoc(id: string, raw: RawDoc): CashTransaction {
  return {
    id,
    date: String(raw.date || ''),
    description: String(raw.description || ''),
    category: String(raw.category || ''),
    type: raw.type === 'Outflow' ? 'Outflow' : 'Inflow',
    amount: Number(raw.amount ?? 0),
    method: String(raw.method || ''),
    reference: String(raw.reference || ''),
  };
}

export function mapStaffDoc(id: string, raw: RawDoc): StaffMember {
  return {
    id,
    staffCode: String(raw.staffCode || 'STF-000'),
    fullName: String(raw.fullName || ''),
    role: String(raw.role || ''),
    department: String(raw.department || ''),
    phone: String(raw.phone || ''),
    email: String(raw.email || ''),
    shift: (raw.shift as StaffMember['shift']) || 'Morning',
    salary: Number(raw.salary ?? 0),
    status: raw.status === 'On Leave' ? 'On Leave' : 'Active',
    todayAttendance: (raw.todayAttendance as StaffMember['todayAttendance']) || 'Present',
    qualifications: String(raw.qualifications || ''),
    joinedDate: String(raw.joinedDate || ''),
    deleted: Boolean(raw.deleted),
    deletedAt: raw.deletedAt ? String(raw.deletedAt) : undefined,
    deletedBy: raw.deletedBy ? String(raw.deletedBy) : undefined,
  };
}

export function mapLeaveDoc(id: string, raw: RawDoc): LeaveRequest {
  return {
    id,
    staffId: String(raw.staffId || ''),
    staffName: String(raw.staffName || ''),
    role: String(raw.role || ''),
    dates: String(raw.dates || ''),
    days: Number(raw.days ?? 1),
    reason: String(raw.reason || ''),
    status: (raw.status as LeaveRequest['status']) || 'Pending',
    substituteName: raw.substituteName ? String(raw.substituteName) : undefined,
  };
}

export function mapApplicationDoc(id: string, raw: RawDoc): AdmissionApplication {
  const docs = (raw.docs as AdmissionApplication['docs']) || {
    birthCert: false,
    reportCard: false,
    immunization: false,
    photos: false,
  };
  return {
    id,
    refCode: String(raw.refCode || id),
    applicantName: String(raw.applicantName || ''),
    dob: String(raw.dob || ''),
    gender: raw.gender === 'Male' ? 'Male' : 'Female',
    gradeApplying: String(raw.gradeApplying || ''),
    shift: raw.shift === 'Afternoon' ? 'Afternoon' : 'Morning',
    previousSchool: String(raw.previousSchool || ''),
    guardianName: String(raw.guardianName || ''),
    guardianPhone: String(raw.guardianPhone || ''),
    address: String(raw.address || ''),
    submittedDate: String(raw.submittedDate || ''),
    status: (raw.status as AdmissionApplication['status']) || 'New',
    testScore: Number(raw.testScore ?? 0),
    notes: String(raw.notes || ''),
    rejectionReason: raw.rejectionReason ? String(raw.rejectionReason) : undefined,
    docs,
    history: Array.isArray(raw.history) ? (raw.history as AdmissionApplication['history']) : [],
  };
}

export function mapAuditLogDoc(id: string, raw: RawDoc): AuditLogItem {
  return {
    id,
    timestamp: String(raw.timestamp || ''),
    actor: String(raw.actor || 'System'),
    action: String(raw.action || ''),
    module: String(raw.module || ''),
  };
}

export function mapSettingsDoc(raw: RawDoc, fallback: SchoolSettings): SchoolSettings {
  return {
    schoolName: String(raw.schoolName || fallback.schoolName),
    location: String(raw.location ?? fallback.location),
    phone: String(raw.phone ?? fallback.phone),
    academicYear: String(raw.academicYear || fallback.academicYear),
    ethiopianYear: String(raw.ethiopianYear || fallback.ethiopianYear),
    activeTerm: String(raw.activeTerm || fallback.activeTerm),
    passMark: typeof raw.passMark === 'number' ? raw.passMark : fallback.passMark,
    gradingScale: Array.isArray(raw.gradingScale) ? (raw.gradingScale as SchoolSettings['gradingScale']) : fallback.gradingScale,
    feeTypes: Array.isArray(raw.feeTypes) ? (raw.feeTypes as string[]) : fallback.feeTypes,
    systemUsers: Array.isArray(raw.systemUsers) ? (raw.systemUsers as SchoolSettings['systemUsers']) : [],
  };
}
