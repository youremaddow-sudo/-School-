import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Calendar,
  ChevronRight,
  Edit3,
  ListPlus,
  Loader2,
  MoreVertical,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import {
  ClassLevelType,
  ClassRoom,
  LEVEL_GRADE_PRESETS,
  StudentRecord,
  toClassId,
} from '../types/erp';
import { StudentRegistrationModal } from '../components/StudentRegistrationModal';
import {
  EditStudentModal,
  TransferStudentModal,
  WithdrawStudentModal,
} from '../components/StudentActionModals';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const SECTION_QUICK_OPTIONS = ['A', 'B', 'C', 'D', 'E'];

export function ClassesManagementPage() {
  const {
    role,
    classes,
    students,
    portalAccounts,
    periods,
    timetableSlots,
    createClass,
    updateClass,
    archiveClass,
    softDeleteClass,
    assignTeacherToClass,
    setCurrentPage,
    setSelectedStudentId,
  } = useErp();

  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Add / Edit class modal state
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [levelType, setLevelType] = useState<ClassLevelType>('Secondary');
  const [gradeName, setGradeName] = useState('Grade 9');
  const [section, setSection] = useState('A');
  const [shift, setShift] = useState<'Morning' | 'Afternoon'>('Morning');
  const [teacherUid, setTeacherUid] = useState('');
  const [capacity, setCapacity] = useState('');
  const [room, setRoom] = useState('');
  const [savingClass, setSavingClass] = useState(false);
  const [classFormError, setClassFormError] = useState<string | null>(null);

  // Change Teacher quick modal
  const [assigningClass, setAssigningClass] = useState<ClassRoom | null>(null);
  const [quickTeacherUid, setQuickTeacherUid] = useState('');
  const [savingTeacher, setSavingTeacher] = useState(false);

  // Registration & student action modals inside Class detail view
  const [regModalOpen, setRegModalOpen] = useState(false);
  const [regInitialMode, setRegInitialMode] = useState<'single' | 'bulk'>('single');
  const [editTarget, setEditTarget] = useState<StudentRecord | null>(null);
  const [transferTarget, setTransferTarget] = useState<StudentRecord | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<StudentRecord | null>(null);

  const teacherAccounts = useMemo(
    () => portalAccounts.filter((a) => a.roleType === 'teacher' && a.status === 'Active'),
    [portalAccounts]
  );

  const studentCountByClass = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of students) {
      if (s.status === 'Withdrawn') continue;
      const cid = s.classId || toClassId(s.grade);
      map.set(cid, (map.get(cid) || 0) + 1);
    }
    return map;
  }, [students]);

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classes
      .filter((c) => (showArchived ? Boolean(c.archived) : !c.archived))
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.gradeName.toLowerCase().includes(q) ||
          c.section.toLowerCase().includes(q) ||
          (c.teacherName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [classes, search, showArchived]);

  const groupedByGrade = useMemo(() => {
    const groups = new Map<string, { gradeName: string; levelType: ClassLevelType; items: ClassRoom[] }>();
    for (const cls of filteredClasses) {
      const key = cls.gradeName.trim();
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(cls);
      } else {
        groups.set(key, { gradeName: key, levelType: cls.levelType, items: [cls] });
      }
    }
    return Array.from(groups.values());
  }, [filteredClasses]);

  const activeClassCount = classes.filter((c) => !c.archived).length;
  const archivedClassCount = classes.filter((c) => c.archived).length;
  const selectedClass = selectedClassId ? classes.find((c) => c.id === selectedClassId) || null : null;

  if (role !== 'admin') {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
        <h2 className="mt-3 text-lg font-bold text-red-900">Admin Access Only</h2>
        <p className="mt-1 text-sm text-red-700">Only the School Admin can create, edit, or archive classes.</p>
      </div>
    );
  }

  const openAddClass = (presetGrade?: string, presetLevel?: ClassLevelType, presetSection?: string) => {
    setEditingClass(null);
    const nextLevel = presetLevel || 'Secondary';
    setLevelType(nextLevel);
    setGradeName(presetGrade || (nextLevel === 'Custom' ? '' : LEVEL_GRADE_PRESETS[nextLevel][0]));
    setSection(presetSection || 'A');
    setShift('Morning');
    setTeacherUid('');
    setCapacity('');
    setRoom('');
    setClassFormError(null);
    setClassModalOpen(true);
  };

  const openEditClass = (cls: ClassRoom) => {
    setOpenMenuId(null);
    setEditingClass(cls);
    setLevelType(cls.levelType);
    setGradeName(cls.gradeName);
    setSection(cls.section);
    setShift(cls.shift);
    setTeacherUid(cls.teacherUid || '');
    setCapacity(cls.capacity ? String(cls.capacity) : '');
    setRoom(cls.room || '');
    setClassFormError(null);
    setClassModalOpen(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setClassFormError(null);
    if (!gradeName.trim()) {
      setClassFormError('Please enter or select a grade name.');
      return;
    }
    setSavingClass(true);
    try {
      const payload = {
        levelType,
        gradeName: gradeName.trim(),
        section: section.trim().toUpperCase(),
        shift,
        teacherUid: teacherUid || '',
        capacity: capacity.trim() ? Number(capacity) : 0,
        room: room.trim(),
      };
      const res = editingClass
        ? await updateClass(editingClass.id, payload)
        : await createClass(payload);
      if (!res.ok) {
        setClassFormError(res.error || 'Could not save class to Firestore.');
        return;
      }
      setClassModalOpen(false);
    } finally {
      setSavingClass(false);
    }
  };

  const handleQuickAssignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningClass) return;
    setSavingTeacher(true);
    const res = await assignTeacherToClass(assigningClass.id, quickTeacherUid);
    setSavingTeacher(false);
    if (res.ok) setAssigningClass(null);
  };

  // Class Detail View
  if (selectedClass) {
    const classStudents = students
      .filter((s) => (s.classId || toClassId(s.grade)) === selectedClass.id)
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
    const classSlots = timetableSlots.filter(
      (slot) => (slot.classId || toClassId(slot.className)) === selectedClass.id
    );
    const activeCount = classStudents.filter((s) => s.status !== 'Withdrawn').length;

    return (
      <div className="space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSelectedClassId(null)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2 text-sm font-semibold text-[#0B3B36] transition hover:bg-[#0B3B36]/5"
            >
              <ArrowLeft className="h-4 w-4" />
              All Classes
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight text-[#0B3B36]">
                  {selectedClass.name}
                </h1>
                {selectedClass.archived && (
                  <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-bold text-slate-700">
                    Archived
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600">
                {selectedClass.levelType} · {selectedClass.shift} Shift
                {selectedClass.room ? ` · ${selectedClass.room}` : ''}
                {selectedClass.capacity ? ` · Capacity ${selectedClass.capacity}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openEditClass(selectedClass)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="h-4 w-4" />
              Edit Class
            </button>
            {!selectedClass.archived && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setRegInitialMode('bulk');
                    setRegModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#0B3B36] bg-white px-3.5 py-2 text-sm font-semibold text-[#0B3B36] hover:bg-[#0B3B36]/5"
                >
                  <ListPlus className="h-4 w-4" />
                  Paste Names
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegInitialMode('single');
                    setRegModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-4 py-2 text-sm font-semibold text-white hover:bg-[#092f2b]"
                >
                  <UserPlus className="h-4 w-4" />
                  + Register Student
                </button>
              </>
            )}
          </div>
        </div>

        {/* Summary & Responsible Teacher row */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Responsible Teacher</p>
            <div className="mt-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B3B36]/10 text-[#0B3B36]">
                  <UserCheck className="h-5 w-5" />
                </div>
                <span className="text-sm font-bold text-slate-900">
                  {selectedClass.teacherName || 'Unassigned'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAssigningClass(selectedClass);
                  setQuickTeacherUid(selectedClass.teacherUid || '');
                }}
                className="text-xs font-semibold text-[#0B3B36] hover:underline"
              >
                Change
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Active Students</p>
            <p className="mt-2 text-2xl font-extrabold text-[#0B3B36]">
              {activeCount}
              {selectedClass.capacity ? (
                <span className="ml-1.5 text-sm font-medium text-slate-500">/ {selectedClass.capacity}</span>
              ) : null}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Weekly Periods Scheduled</p>
            <div className="mt-2 flex items-baseline justify-between">
              <p className="text-2xl font-extrabold text-[#0B3B36]">{classSlots.length}</p>
              <button
                type="button"
                onClick={() => setCurrentPage('timetable')}
                className="text-xs font-semibold text-[#0B3B36] hover:underline"
              >
                Edit Timetable
              </button>
            </div>
          </div>
        </div>

        {/* Students Roster */}
        <div className="rounded-2xl border border-[#E5E0D5] bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E0D5] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-[#0B3B36]" />
              <h2 className="text-base font-bold text-[#0B3B36]">Students in {selectedClass.name}</h2>
            </div>
            <span className="text-xs font-semibold text-slate-500">{classStudents.length} total record(s)</span>
          </div>

          {classStudents.length === 0 ? (
            <div className="p-10 text-center">
              <Users className="mx-auto h-9 w-9 text-slate-300" />
              <p className="mt-2 text-sm font-semibold text-slate-700">No students registered in {selectedClass.name} yet</p>
              {!selectedClass.archived && (
                <button
                  type="button"
                  onClick={() => {
                    setRegInitialMode('single');
                    setRegModalOpen(true);
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-4 py-2 text-sm font-semibold text-white hover:bg-[#092f2b]"
                >
                  <UserPlus className="h-4 w-4" />
                  Register First Student
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5E0D5] bg-[#FAF8F4] text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-4 py-3">Student ID</th>
                    <th className="px-4 py-3">Gender</th>
                    <th className="px-4 py-3">Guardian Phone</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE4]">
                  {classStudents.map((stu) => (
                    <tr key={stu.id} className="hover:bg-[#FAF8F4]/70">
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(stu.id);
                            setCurrentPage('profile');
                          }}
                          className="flex items-center gap-3 text-left font-semibold text-[#0B3B36] hover:underline"
                        >
                          {stu.avatarUrl ? (
                            <img
                              src={stu.avatarUrl}
                              alt={stu.fullName}
                              className="h-8 w-8 rounded-lg object-cover border border-[#E5E0D5]"
                            />
                          ) : (
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B3B36]/10 text-xs font-bold text-[#0B3B36]">
                              {stu.fullName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <span>{stu.fullName}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">{stu.studentCode}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{stu.gender}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{stu.guardianPhone || '—'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-xs font-bold ${
                            stu.status === 'Active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : stu.status === 'Withdrawn'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {stu.status}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditTarget(stu)}
                            title="Edit"
                            className="rounded-lg border border-[#E5E0D5] bg-white p-1.5 text-slate-600 hover:text-[#0B3B36]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setTransferTarget(stu)}
                            title="Transfer Class"
                            className="rounded-lg border border-[#E5E0D5] bg-white p-1.5 text-slate-600 hover:text-[#0B3B36]"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                          </button>
                          {stu.status !== 'Withdrawn' && (
                            <button
                              type="button"
                              onClick={() => setWithdrawTarget(stu)}
                              title="Withdraw"
                              className="rounded-lg border border-[#E5E0D5] bg-white p-1.5 text-slate-600 hover:text-red-700"
                            >
                              <UserMinus className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Weekly Timetable for this Class */}
        <div className="rounded-2xl border border-[#E5E0D5] bg-white shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E0D5] px-5 py-4">
            <div className="flex items-center gap-2.5">
              <Calendar className="h-5 w-5 text-[#0B3B36]" />
              <h2 className="text-base font-bold text-[#0B3B36]">Weekly Timetable — {selectedClass.name}</h2>
            </div>
            <button
              type="button"
              onClick={() => setCurrentPage('timetable')}
              className="text-xs font-bold text-[#0B3B36] hover:underline"
            >
              Open Full Timetable Editor
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-xs">
              <thead className="bg-[#FAF8F4] text-slate-600">
                <tr>
                  <th className="border-b border-r border-[#E5E0D5] px-3 py-2.5 text-left font-bold">Period</th>
                  {DAYS.map((day) => (
                    <th key={day} className="border-b border-r border-[#E5E0D5] px-3 py-2.5 text-left font-bold last:border-r-0">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {periods.map((period) => (
                  <tr key={period.id}>
                    <td className="border-b border-r border-[#E5E0D5] bg-[#FAF8F4]/50 px-3 py-2.5 font-semibold text-slate-700">
                      <div>{period.label}</div>
                      <div className="text-[10px] font-normal text-slate-500">{period.timeRange}</div>
                    </td>
                    {DAYS.map((day) => {
                      const slot = classSlots.find((s) => s.day === day && s.periodId === period.id);
                      return (
                        <td
                          key={`${period.id}-${day}`}
                          className="border-b border-r border-[#E5E0D5] px-2.5 py-2 align-top last:border-r-0"
                        >
                          {slot ? (
                            <div className="rounded-lg border border-[#0B3B36]/15 bg-[#0B3B36]/5 p-2">
                              <p className="font-bold text-[#0B3B36]">{slot.subject}</p>
                              <p className="mt-0.5 text-[10px] text-slate-600">{slot.teacherName || 'TBA'}</p>
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modals */}
        <StudentRegistrationModal
          isOpen={regModalOpen}
          onClose={() => setRegModalOpen(false)}
          defaultClassId={selectedClass.id}
          initialMode={regInitialMode}
        />
        <EditStudentModal student={editTarget} onClose={() => setEditTarget(null)} />
        <TransferStudentModal student={transferTarget} onClose={() => setTransferTarget(null)} />
        <WithdrawStudentModal student={withdrawTarget} onClose={() => setWithdrawTarget(null)} />

        {/* Quick Assign Teacher Modal */}
        {assigningClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-2xl border border-[#E5E0D5] bg-[#FAF8F4] shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#E5E0D5] bg-[#0B3B36] px-5 py-4 text-white rounded-t-2xl">
                <h3 className="text-base font-bold">Responsible Teacher — {assigningClass.name}</h3>
                <button type="button" onClick={() => setAssigningClass(null)} className="rounded-lg p-1 text-white/75 hover:bg-white/10">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <form onSubmit={handleQuickAssignTeacher} className="space-y-4 p-5">
                <p className="text-xs text-slate-600">
                  Each class has one responsible teacher. If this teacher already leads another class, they will be moved exclusively to {assigningClass.name}.
                </p>
                <select
                  value={quickTeacherUid}
                  onChange={(e) => setQuickTeacherUid(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                >
                  <option value="">No teacher assigned</option>
                  {teacherAccounts.map((t) => (
                    <option key={t.id} value={t.uid || t.id}>
                      {t.fullName} ({t.username})
                    </option>
                  ))}
                </select>
                <div className="flex justify-end gap-2.5">
                  <button type="button" onClick={() => setAssigningClass(null)} className="rounded-xl border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-semibold text-slate-700">
                    Cancel
                  </button>
                  <button type="submit" disabled={savingTeacher} className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                    {savingTeacher && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Assignment
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0B3B36]">Classes</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Create grades, sections, shifts, and assign responsible teachers. Saved directly to Firestore.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openAddClass()}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#092f2b]"
        >
          <Plus className="h-4 w-4 text-[#E5C158]" />
          Add Class
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E0D5] bg-white p-3.5">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search grade, section, or teacher..."
            className="w-full rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] py-2 pl-9 pr-3 text-sm outline-none focus:border-[#0B3B36]"
          />
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] p-1">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              !showArchived ? 'bg-[#0B3B36] text-white' : 'text-slate-600 hover:bg-white'
            }`}
          >
            Active ({activeClassCount})
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
              showArchived ? 'bg-[#0B3B36] text-white' : 'text-slate-600 hover:bg-white'
            }`}
          >
            Archived ({archivedClassCount})
          </button>
        </div>
      </div>

      {/* Grouped Grades & Sections */}
      {groupedByGrade.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#0B3B36]/25 bg-white p-12 text-center">
          <BookOpen className="mx-auto h-10 w-10 text-[#0B3B36]/35" />
          <h3 className="mt-3 text-lg font-bold text-[#0B3B36]">
            {showArchived ? 'No archived classes' : 'No classes created yet'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            {showArchived
              ? 'Classes you archive will stay listed here and can be restored anytime.'
              : 'Create your first grade and section (for example, Grade 9-A and Grade 9-B) before assigning teachers or registering students.'}
          </p>
          {!showArchived && (
            <button
              type="button"
              onClick={() => openAddClass('Grade 9', 'Secondary', 'A')}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#092f2b]"
            >
              <Plus className="h-4 w-4 text-[#E5C158]" />
              Create First Class
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByGrade.map((group) => (
            <section key={group.gradeName} className="space-y-3">
              <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-2">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-extrabold text-[#0B3B36]">{group.gradeName}</h2>
                  <span className="rounded-md bg-[#0B3B36]/10 px-2 py-0.5 text-[11px] font-bold text-[#0B3B36]">
                    {group.levelType}
                  </span>
                  <span className="text-xs text-slate-500">
                    {group.items.length} section{group.items.length === 1 ? '' : 's'}
                  </span>
                </div>
                {!showArchived && (
                  <button
                    type="button"
                    onClick={() => {
                      const usedSections = new Set(group.items.map((i) => i.section.toUpperCase()));
                      const nextSec = SECTION_QUICK_OPTIONS.find((s) => !usedSections.has(s)) || '';
                      openAddClass(group.gradeName, group.levelType, nextSec);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0B3B36] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Section
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((cls) => {
                  const stuCount = studentCountByClass.get(cls.id) || 0;
                  return (
                    <div
                      key={cls.id}
                      className="group relative rounded-2xl border border-[#E5E0D5] bg-white p-5 shadow-sm transition hover:border-[#0B3B36]/40 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedClassId(cls.id)}
                          className="text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B3B36] text-sm font-extrabold text-[#E5C158]">
                              {cls.section || cls.name.slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                              <h3 className="text-base font-extrabold text-[#0B3B36] group-hover:underline">
                                {cls.name}
                              </h3>
                              <p className="text-xs text-slate-500">
                                {cls.shift} Shift{cls.room ? ` · ${cls.room}` : ''}
                              </p>
                            </div>
                          </div>
                        </button>

                        {/* Quick actions menu */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setOpenMenuId(openMenuId === cls.id ? null : cls.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            aria-label="Class actions"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                          {openMenuId === cls.id && (
                            <div className="absolute right-0 z-20 mt-1 w-48 rounded-xl border border-[#E5E0D5] bg-white py-1 shadow-lg">
                              <button
                                type="button"
                                onClick={() => openEditClass(cls)}
                                className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#FAF8F4]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit Class
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setAssigningClass(cls);
                                  setQuickTeacherUid(cls.teacherUid || '');
                                }}
                                className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-[#FAF8F4]"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                Change Teacher
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void archiveClass(cls.id, !cls.archived);
                                }}
                                className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-semibold text-red-700 hover:bg-red-50"
                              >
                                {cls.archived ? (
                                  <>
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Restore Class
                                  </>
                                ) : (
                                  <>
                                    <Archive className="h-3.5 w-3.5" />
                                    Archive Class
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  void softDeleteClass(cls.id);
                                }}
                                className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-semibold text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Move to Recycle Bin
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 space-y-2 border-t border-[#EFECE4] pt-3.5 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Responsible Teacher</span>
                          <span className="font-bold text-slate-900">
                            {cls.teacherName || <span className="text-amber-700">Unassigned</span>}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Students</span>
                          <span className="font-bold text-[#0B3B36]">
                            {stuCount}
                            {cls.capacity ? ` / ${cls.capacity}` : ''}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedClassId(cls.id)}
                        className="mt-4 flex w-full items-center justify-between rounded-xl bg-[#FAF8F4] px-3.5 py-2 text-xs font-bold text-[#0B3B36] transition hover:bg-[#0B3B36] hover:text-white"
                      >
                        Open Class Page
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Add / Edit Class Modal */}
      {classModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E5E0D5] bg-[#FAF8F4] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E0D5] bg-[#0B3B36] px-6 py-4 text-white">
              <div>
                <h2 className="text-lg font-bold">{editingClass ? `Edit ${editingClass.name}` : 'Add Class'}</h2>
                <p className="text-xs text-white/75">Saved immediately in Firestore</p>
              </div>
              <button
                type="button"
                onClick={() => setClassModalOpen(false)}
                className="rounded-lg p-1.5 text-white/75 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="space-y-4 p-6">
              {classFormError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{classFormError}</span>
                </div>
              )}

              {/* Level Type */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">Level Type</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['KG', 'Primary', 'Secondary', 'Custom'] as ClassLevelType[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      disabled={Boolean(editingClass)}
                      onClick={() => {
                        setLevelType(lvl);
                        if (lvl !== 'Custom') setGradeName(LEVEL_GRADE_PRESETS[lvl][0]);
                        else setGradeName('');
                      }}
                      className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                        levelType === lvl
                          ? 'border-[#0B3B36] bg-[#0B3B36] text-white'
                          : 'border-[#E5E0D5] bg-white text-slate-700 hover:bg-slate-50'
                      } disabled:opacity-60`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grade Name */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Grade Name <span className="text-red-500">*</span>
                </label>
                {levelType !== 'Custom' && (
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {LEVEL_GRADE_PRESETS[levelType].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setGradeName(preset)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          gradeName === preset
                            ? 'border-[#0B3B36] bg-[#0B3B36]/10 text-[#0B3B36]'
                            : 'border-[#E5E0D5] bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  required
                  value={gradeName}
                  onChange={(e) => setGradeName(e.target.value)}
                  placeholder="e.g. Grade 9, KG1, Preparatory"
                  className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                />
              </div>

              {/* Section */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">Section</label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {SECTION_QUICK_OPTIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSection(sec)}
                      className={`h-8 w-9 rounded-lg border text-xs font-bold transition ${
                        section.toUpperCase() === sec
                          ? 'border-[#0B3B36] bg-[#0B3B36] text-white'
                          : 'border-[#E5E0D5] bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={section}
                  onChange={(e) => setSection(e.target.value.toUpperCase().slice(0, 10))}
                  placeholder="A, B, C, or custom section"
                  className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0B3B36]"
                />
              </div>

              {/* Shift, Capacity, Room */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Shift</label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value === 'Afternoon' ? 'Afternoon' : 'Morning')}
                    className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Capacity (Opt.)</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    placeholder="e.g. 40"
                    className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Room (Opt.)</label>
                  <input
                    type="text"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="e.g. Rm 201"
                    className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                  />
                </div>
              </div>

              {/* Responsible Teacher */}
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Responsible Teacher (Optional)
                </label>
                <select
                  value={teacherUid}
                  onChange={(e) => setTeacherUid(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                >
                  <option value="">Assign later</option>
                  {teacherAccounts.map((t) => (
                    <option key={t.id} value={t.uid || t.id}>
                      {t.fullName} ({t.username})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500">
                  One teacher per class. You can change the assigned teacher anytime.
                </p>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setClassModalOpen(false)}
                  className="rounded-xl border border-[#E5E0D5] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingClass}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#092f2b] disabled:opacity-60"
                >
                  {savingClass && <Loader2 className="h-4 w-4 animate-spin" />}
                  {savingClass ? 'Saving...' : editingClass ? 'Save Changes' : 'Create Class'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Assign Teacher Modal (from card menu) */}
      {assigningClass && !selectedClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl border border-[#E5E0D5] bg-[#FAF8F4] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E0D5] bg-[#0B3B36] px-5 py-4 text-white rounded-t-2xl">
              <h3 className="text-base font-bold">Responsible Teacher — {assigningClass.name}</h3>
              <button type="button" onClick={() => setAssigningClass(null)} className="rounded-lg p-1 text-white/75 hover:bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleQuickAssignTeacher} className="space-y-4 p-5">
              <p className="text-xs text-slate-600">
                Each class has one responsible teacher. Assigning a teacher already leading another class moves them exclusively to {assigningClass.name}.
              </p>
              <select
                value={quickTeacherUid}
                onChange={(e) => setQuickTeacherUid(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
              >
                <option value="">No teacher assigned</option>
                {teacherAccounts.map((t) => (
                  <option key={t.id} value={t.uid || t.id}>
                    {t.fullName} ({t.username})
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2.5">
                <button type="button" onClick={() => setAssigningClass(null)} className="rounded-xl border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-semibold text-slate-700">
                  Cancel
                </button>
                <button type="submit" disabled={savingTeacher} className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                  {savingTeacher && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
