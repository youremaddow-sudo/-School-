import React, { useMemo } from 'react';
import {
  CalendarDays,
  ClipboardCheck,
  Megaphone,
  Table2,
  Users,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { toClassId } from '../types/erp';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export function TeacherHomePage() {
  const {
    userProfile,
    classes,
    students,
    attendanceRecords,
    gradebookSheets,
    timetableSlots,
    periods,
    announcements,
    setCurrentPage,
  } = useErp();

  const myClassId = userProfile?.classId || '';
  const myClassName =
    classes.find((c) => c.id === myClassId)?.name || userProfile?.subLabel || myClassId || 'Unassigned';

  const classStudents = useMemo(
    () => students.filter((s) => (s.classId || toClassId(s.grade)) === myClassId),
    [myClassId, students]
  );

  const classAttendance = useMemo(
    () => attendanceRecords.filter((r) => (r.classId || toClassId(r.grade)) === myClassId),
    [attendanceRecords, myClassId]
  );

  const classSheets = useMemo(
    () => gradebookSheets.filter((g) => (g.classId || toClassId(g.className)) === myClassId),
    [gradebookSheets, myClassId]
  );

  const attendanceStats = useMemo(() => {
    let total = 0;
    let present = 0;
    let absentFri = 0;
    for (const r of classAttendance) {
      for (const d of DAYS) {
        if (r.marks[d]) {
          total++;
          if (r.marks[d] === 'P') present++;
        }
      }
      if (r.marks.Fri === 'A') absentFri++;
    }
    return {
      pct: total ? ((present / total) * 100).toFixed(1) : '100.0',
      absentFri,
    };
  }, [classAttendance]);

  const mySlots = useMemo(() => {
    return timetableSlots.filter(
      (s) =>
        (s.teacherUid && s.teacherUid === userProfile?.uid) ||
        (s.classId || toClassId(s.className)) === myClassId
    );
  }, [myClassId, timetableSlots, userProfile?.uid]);

  const teacherAnnouncements = useMemo(
    () => announcements.filter((a) => a.audience === 'all' || a.audience === 'teachers'),
    [announcements]
  );

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Emerald Teacher Hero */}
      <section className="rounded-lg bg-[#0B3B36] text-white p-6 lg:p-8 border border-[#134E48] shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#134E48] text-[#E6C96A] font-label text-label-sm w-fit">
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Assigned Class: {myClassName} (Read-Only Timetable)</span>
            </span>
            <h1 className="font-headline text-2xl lg:text-3xl font-bold tracking-tight">
              Welcome, {userProfile?.displayName || 'Teacher'}
            </h1>
            <p className="font-body text-body-md text-white/80">
              Manage students, attendance, and exam sheets strictly for <strong>{myClassName}</strong>.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage('attendance')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#C9A227] hover:bg-[#b59120] text-[#0B3B36] font-label text-label-md cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Take Attendance</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage('gradebook')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#134E48] hover:bg-[#19615a] text-white font-label text-label-md border border-white/15 cursor-pointer"
            >
              <Table2 className="w-4 h-4 text-[#E6C96A]" />
              <span>Open Gradebook</span>
            </button>
          </div>
        </div>
      </section>

      {/* Assigned Class Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setCurrentPage('students')}
          className="text-left bg-white rounded-md border border-[#E8E3D9] p-5 hover:border-[#0B3B36] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-[#667370]">Students in {myClassName}</span>
            <Users className="w-4 h-4 text-[#0F766E]" />
          </div>
          <p className="font-headline text-2xl font-bold text-[#0B3B36] tabular-nums mt-2">
            {classStudents.length}
          </p>
          <p className="text-[12px] text-[#667370] mt-1">View, add or remove students in this class</p>
        </button>

        <button
          type="button"
          onClick={() => setCurrentPage('attendance')}
          className="text-left bg-white rounded-md border border-[#E8E3D9] p-5 hover:border-[#0B3B36] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-[#667370]">Weekly Attendance Rate</span>
            <ClipboardCheck className="w-4 h-4 text-[#0F766E]" />
          </div>
          <p className="font-headline text-2xl font-bold text-[#0F766E] tabular-nums mt-2">
            {attendanceStats.pct}%
          </p>
          <p className="text-[12px] text-[#667370] mt-1">
            {attendanceStats.absentFri} absent on Friday
          </p>
        </button>

        <button
          type="button"
          onClick={() => setCurrentPage('gradebook')}
          className="text-left bg-white rounded-md border border-[#E8E3D9] p-5 hover:border-[#0B3B36] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-[#667370]">Exam / Grade Sheets</span>
            <Table2 className="w-4 h-4 text-[#C9A227]" />
          </div>
          <p className="font-headline text-2xl font-bold text-[#0B3B36] tabular-nums mt-2">
            {classSheets.length}
          </p>
          <p className="text-[12px] text-[#667370] mt-1">
            {classSheets.filter((s) => s.stage === 'Draft' || s.stage === 'Review').length} editable (Draft / Review)
          </p>
        </button>
      </div>

      {/* Main Split: Read-Only Weekly Timetable + Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-white rounded-md border border-[#E8E3D9] overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center justify-between bg-[#FAF8F4]">
            <div>
              <h2 className="font-headline text-headline-md text-[#0B3B36]">
                Weekly Timetable — {myClassName}
              </h2>
              <p className="text-[12px] text-[#667370]">Read-only schedule managed by School Admin</p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#F6EFE0] text-[#7A5C0A] font-label text-label-sm">
              Read-Only
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#FAF8F4]/70 border-b border-[#E8E3D9]">
                <tr>
                  <th className="px-3 py-2.5 font-label text-label-sm text-[#667370] w-28">Period</th>
                  {DAYS.map((day) => (
                    <th key={day} className="px-3 py-2.5 font-label text-label-sm text-[#0B3B36]">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3D9]">
                {periods.map((period) => (
                  <tr key={period.id}>
                    <td className="px-3 py-3 bg-[#FAF8F4]/40 align-top">
                      <p className="font-label text-label-sm text-[#0B3B36]">{period.label}</p>
                      <p className="text-[11px] text-[#667370] font-mono">{period.timeRange}</p>
                    </td>
                    {DAYS.map((day) => {
                      const slot = mySlots.find((s) => s.day === day && s.periodId === period.id);
                      return (
                        <td key={day} className="px-3 py-2.5 align-top border-l border-[#E8E3D9]/60 min-w-[120px]">
                          {slot ? (
                            <div className="p-2 rounded bg-[#ECFDF5] border border-[#0F766E]/20">
                              <p className="font-label text-label-sm text-[#0B3B36]">{slot.subject}</p>
                              <p className="text-[11px] text-[#0F766E]">{slot.className}</p>
                              <p className="text-[10px] text-[#667370]">{slot.room}</p>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[#94A3B8]">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="lg:col-span-4 bg-white rounded-md border border-[#E8E3D9] overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center gap-2 bg-[#FAF8F4]">
            <Megaphone className="w-4 h-4 text-[#C9A227]" />
            <h2 className="font-headline text-headline-sm text-[#0B3B36]">Teacher Announcements</h2>
          </div>
          <div className="divide-y divide-[#E8E3D9]">
            {teacherAnnouncements.length === 0 ? (
              <p className="p-5 text-body-sm text-[#667370]">No announcements posted yet.</p>
            ) : (
              teacherAnnouncements.map((ann) => (
                <article key={ann.id} className="p-4 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-label text-label-md text-[#0B3B36]">{ann.title}</h3>
                    {ann.createdAt && (
                      <span className="text-[11px] text-[#667370] shrink-0">{ann.createdAt}</span>
                    )}
                  </div>
                  <p className="text-body-sm text-[#556360]">{ann.message}</p>
                </article>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
