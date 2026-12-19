import React, { useMemo } from 'react';
import {
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  Megaphone,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { SCHOOL_CLASS_OPTIONS, toClassId } from '../types/erp';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const MARK_BADGE: Record<string, { label: string; cls: string }> = {
  P: { label: 'Present', cls: 'bg-[#DCFCE7] text-[#003914]' },
  A: { label: 'Absent', cls: 'bg-[#FEE2E2] text-[#690005]' },
  L: { label: 'Late', cls: 'bg-[#FEF3C7] text-[#472A00]' },
  E: { label: 'Excused', cls: 'bg-[#E0F2FE] text-[#003351]' },
  LE: { label: 'Left Early', cls: 'bg-[#F1F5F9] text-[#475569]' },
};

export function StudentPortalPage() {
  const {
    userProfile,
    students,
    attendanceRecords,
    publishedMarks,
    timetableSlots,
    periods,
    announcements,
  } = useErp();

  const myStudentId = userProfile?.studentId || '';
  const myClassId = userProfile?.classId || 'grade-10-a';
  const myClassName =
    SCHOOL_CLASS_OPTIONS.find((c) => c.id === myClassId)?.name || userProfile?.subLabel || 'My Class';

  const student = useMemo(
    () => students.find((s) => s.id === myStudentId) || null,
    [myStudentId, students]
  );

  const myAttendance = useMemo(
    () => attendanceRecords.find((r) => r.studentId === myStudentId) || null,
    [attendanceRecords, myStudentId]
  );

  const myMarks = useMemo(
    () => publishedMarks.filter((m) => m.studentId === myStudentId),
    [myStudentId, publishedMarks]
  );

  const myTimetable = useMemo(
    () => timetableSlots.filter((t) => (t.classId || toClassId(t.className)) === myClassId),
    [myClassId, timetableSlots]
  );

  const myAnnouncements = useMemo(
    () =>
      announcements.filter(
        (a) =>
          a.audience === 'all' ||
          (a.audience === 'students' && (!a.classId || a.classId === myClassId))
      ),
    [announcements, myClassId]
  );

  const attendancePct = useMemo(() => {
    if (!myAttendance) return student?.attendancePct ?? null;
    const vals = DAYS.map((d) => myAttendance.marks[d]).filter(Boolean);
    if (vals.length === 0) return student?.attendancePct ?? null;
    const present = vals.filter((v) => v === 'P').length;
    return Math.round((present / vals.length) * 100);
  }, [myAttendance, student?.attendancePct]);

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Student Profile Header (Strictly Own Data, Read-Only) */}
      <section className="rounded-lg bg-white border border-[#E8E3D9] p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-[#0B3B36] text-[#E6C96A] flex items-center justify-center font-headline text-2xl font-bold border-2 border-[#C9A227]">
            {(student?.fullName || userProfile?.displayName || 'S')
              .split(' ')
              .map((p) => p[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-headline text-headline-lg text-[#0B3B36]">
                {student?.fullName || userProfile?.displayName || 'Student Portal'}
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ECFDF5] text-[#0B3B36] font-label text-label-sm">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                Read-Only
              </span>
            </div>
            <p className="font-mono text-mono-md text-[#0F766E] mt-0.5">
              {student?.studentCode || userProfile?.username || '—'} · {student?.grade || myClassName}
              {student?.shift ? ` · ${student.shift} Shift` : ''}
            </p>
            {student?.guardianName && (
              <p className="text-body-sm text-[#667370] mt-1 flex items-center gap-2 flex-wrap">
                <span>Guardian: {student.guardianName}</span>
                {student.guardianPhone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" />
                    {student.guardianPhone}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        <div className="flex gap-3">
          <div className="px-4 py-2.5 rounded-md bg-[#FAF8F4] border border-[#E8E3D9] text-center">
            <p className="font-label text-label-sm text-[#667370]">Attendance</p>
            <p className="font-headline text-xl font-bold text-[#0F766E] tabular-nums">
              {attendancePct !== null ? `${attendancePct}%` : '—'}
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-md bg-[#FAF8F4] border border-[#E8E3D9] text-center">
            <p className="font-label text-label-sm text-[#667370]">Published Terms</p>
            <p className="font-headline text-xl font-bold text-[#0B3B36] tabular-nums">
              {myMarks.length}
            </p>
          </div>
        </div>
      </section>

      {/* Own Attendance & Published Marks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white rounded-md border border-[#E8E3D9] overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center gap-2 bg-[#FAF8F4]">
            <ClipboardCheck className="w-4 h-4 text-[#0F766E]" />
            <h2 className="font-headline text-headline-sm text-[#0B3B36]">My Weekly Attendance</h2>
          </div>
          <div className="p-5">
            {myAttendance ? (
              <div className="grid grid-cols-5 gap-2">
                {DAYS.map((day) => {
                  const mark = myAttendance.marks[day] || '';
                  const info = MARK_BADGE[mark];
                  return (
                    <div
                      key={day}
                      className="rounded-md border border-[#E8E3D9] p-3 text-center bg-[#FAF8F4]/50"
                    >
                      <p className="font-label text-label-sm text-[#667370]">{day}</p>
                      <span
                        className={`mt-2 inline-block px-2 py-0.5 rounded-full font-label text-[11px] ${
                          info ? info.cls : 'bg-[#F1F5F9] text-[#64748B]'
                        }`}
                      >
                        {info ? info.label : '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-body-sm text-[#667370]">
                No attendance records published for your ID yet.
              </p>
            )}
          </div>
        </section>

        <section className="lg:col-span-6 bg-white rounded-md border border-[#E8E3D9] overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center gap-2 bg-[#FAF8F4]">
            <GraduationCap className="w-4 h-4 text-[#C9A227]" />
            <h2 className="font-headline text-headline-sm text-[#0B3B36]">My Published Marks</h2>
          </div>
          <div className="p-5 flex flex-col gap-4">
            {myMarks.length === 0 ? (
              <p className="text-body-sm text-[#667370]">
                No exam results have been published by the Admin yet.
              </p>
            ) : (
              myMarks.map((sheet) => (
                <div key={sheet.id} className="rounded border border-[#E8E3D9] overflow-hidden">
                  <div className="px-3.5 py-2 bg-[#FAF8F4] border-b border-[#E8E3D9] flex items-center justify-between">
                    <span className="font-label text-label-sm text-[#0B3B36]">
                      {sheet.sheetName} · {sheet.term}
                    </span>
                    {sheet.average !== undefined && (
                      <span className="font-mono text-xs font-semibold text-[#0F766E]">
                        Avg: {sheet.average}%
                      </span>
                    )}
                  </div>
                  <div className="divide-y divide-[#E8E3D9]">
                    {sheet.entries.map((entry, idx) => (
                      <div key={idx} className="px-3.5 py-2 flex items-center justify-between text-body-sm">
                        <span className="text-[#142320]">{entry.subject}</span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-semibold text-[#0B3B36]">
                            {entry.score || '—'}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#F6EFE0] text-[#7A5C0A] font-label text-[11px]">
                            {entry.gradeLetter}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Own Class Timetable + Announcements */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-white rounded-md border border-[#E8E3D9] overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center gap-2 bg-[#FAF8F4]">
            <CalendarDays className="w-4 h-4 text-[#0F766E]" />
            <h2 className="font-headline text-headline-sm text-[#0B3B36]">
              Weekly Class Timetable — {myClassName}
            </h2>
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
                      const slot = myTimetable.find((s) => s.day === day && s.periodId === period.id);
                      return (
                        <td key={day} className="px-3 py-2.5 align-top border-l border-[#E8E3D9]/60 min-w-[115px]">
                          {slot ? (
                            <div className="p-2 rounded bg-[#ECFDF5] border border-[#0F766E]/20">
                              <p className="font-label text-label-sm text-[#0B3B36]">{slot.subject}</p>
                              <p className="text-[11px] text-[#0F766E]">{slot.teacherName}</p>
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
            <h2 className="font-headline text-headline-sm text-[#0B3B36]">Announcements For You</h2>
          </div>
          <div className="divide-y divide-[#E8E3D9]">
            {myAnnouncements.length === 0 ? (
              <p className="p-5 text-body-sm text-[#667370]">No announcements right now.</p>
            ) : (
              myAnnouncements.map((ann) => (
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
