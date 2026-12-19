import React, { useMemo, useState } from 'react';
import {
  CheckCheck,
  Download,
  Redo2,
  Search,
  Undo2,
  UserX,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { AttendanceMark, AttendanceRecord, toClassId } from '../types/erp';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const MARK_INFO: Record<AttendanceMark, { label: string; style: string }> = {
  P: { label: 'Present', style: 'bg-[#DCFCE7] text-[#003914] border-[#16A34A]/30' },
  A: { label: 'Absent', style: 'bg-[#FEE2E2] text-[#690005] border-[#DC2626]/30' },
  L: { label: 'Late', style: 'bg-[#FEF3C7] text-[#472A00] border-[#D97706]/30' },
  E: { label: 'Excused', style: 'bg-[#E0F2FE] text-[#003351] border-[#0284C7]/30' },
  LE: { label: 'Left Early', style: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]' },
};

export function AttendancePage() {
  const {
    role,
    userProfile,
    classes,
    students,
    attendanceRecords,
    setAttendanceRecords,
    saveAttendanceToCloud,
    attendanceCorrections,
    setAttendanceCorrections,
    showToast,
    addAuditLog,
  } = useErp();

  const isTeacher = role === 'teacher';
  const assignedClassId = userProfile?.classId || '';
  const activeClasses = useMemo(() => classes.filter((c) => !c.archived), [classes]);
  const assignedClassName =
    classes.find((c) => c.id === assignedClassId)?.name || userProfile?.subLabel || 'My Class';

  const [classFilter, setClassFilter] = useState<string>(isTeacher ? assignedClassName : 'All');
  const [weekLabel, setWeekLabel] = useState<string>('14–18 Dec 2026 (Tahsas 2019)');
  const [search, setSearch] = useState('');
  const [undoStack, setUndoStack] = useState<AttendanceRecord[][]>([]);
  const [redoStack, setRedoStack] = useState<AttendanceRecord[][]>([]);
  const [absentPopoverOpen, setAbsentPopoverOpen] = useState(false);

  const [cellPopover, setCellPopover] = useState<{
    studentId: string;
    studentName: string;
    day: string;
    current: AttendanceMark;
  } | null>(null);
  const [popTime, setPopTime] = useState('08:15');
  const [popReason, setPopReason] = useState('');

  const commitAttendance = (updater: (prev: AttendanceRecord[]) => AttendanceRecord[]) => {
    setUndoStack((u) => [...u.slice(-19), attendanceRecords]);
    setRedoStack([]);
    setAttendanceRecords(updater);
  };

  // Merge registered active students into attendance so new registrations always show up immediately
  const mergedAttendance = useMemo(() => {
    const byId = new Map<string, AttendanceRecord>();
    for (const r of attendanceRecords) byId.set(r.studentId, r);
    for (const s of students) {
      if (s.status === 'Withdrawn') continue;
      if (!byId.has(s.id)) {
        byId.set(s.id, {
          studentId: s.id,
          studentCode: s.studentCode,
          fullName: s.fullName,
          classId: s.classId || toClassId(s.grade),
          grade: s.grade,
          marks: {},
          meta: {},
        });
      }
    }
    return Array.from(byId.values());
  }, [attendanceRecords, students]);

  const filtered = useMemo(() => {
    return mergedAttendance.filter((r) => {
      if (isTeacher && (r.classId || toClassId(r.grade)) !== assignedClassId) return false;
      if (!isTeacher && classFilter !== 'All' && r.grade !== classFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return r.fullName.toLowerCase().includes(q) || r.studentCode.toLowerCase().includes(q);
      }
      return true;
    });
  }, [assignedClassId, classFilter, isTeacher, mergedAttendance, search]);

  const stats = useMemo(() => {
    let total = 0;
    let present = 0;
    let absentToday = 0;
    let late = 0;
    const absentNames: { name: string; grade: string }[] = [];

    for (const r of filtered) {
      for (const d of DAYS) {
        total++;
        const m = r.marks[d];
        if (m === 'P') present++;
        if (m === 'L') late++;
      }
      if (r.marks.Fri === 'A') {
        absentToday++;
        absentNames.push({ name: r.fullName, grade: r.grade });
      }
    }
    return {
      rate: total ? ((present / total) * 100).toFixed(1) : '100.0',
      absentToday,
      late,
      absentNames,
    };
  }, [filtered]);

  const applyCellMark = (nextMark: AttendanceMark) => {
    if (!cellPopover) return;
    const { studentId, studentName, day, current } = cellPopover;

    let updatedRec: AttendanceRecord | null = null;
    commitAttendance((prev) => {
      const exists = prev.some((r) => r.studentId === studentId);
      if (!exists) {
        const fallback = mergedAttendance.find((r) => r.studentId === studentId);
        if (!fallback) return prev;
        const created: AttendanceRecord = {
          ...fallback,
          marks: { ...fallback.marks, [day]: nextMark },
          meta: { ...fallback.meta, [day]: { time: popTime, reason: popReason } },
        };
        updatedRec = created;
        return [...prev, created];
      }
      return prev.map((r) => {
        if (r.studentId !== studentId) return r;
        const next: AttendanceRecord = {
          ...r,
          marks: { ...r.marks, [day]: nextMark },
          meta: {
            ...r.meta,
            [day]: { time: popTime, reason: popReason },
          },
        };
        updatedRec = next;
        return next;
      });
    });
    if (updatedRec) {
      void saveAttendanceToCloud(updatedRec);
    }

    if (current !== nextMark) {
      setAttendanceCorrections((prev) => [
        {
          id: `cor-${Date.now()}`,
          studentName,
          day,
          fromMark: current,
          toMark: nextMark,
          reason: popReason || 'Updated on attendance register',
          by: 'Current User',
          time: 'Just now',
        },
        ...prev,
      ]);
      addAuditLog(`Updated ${studentName} (${day}): ${current} -> ${nextMark}`, 'Attendance');
    }
    setCellPopover(null);
    setPopReason('');
  };

  const markAllPresent = (day: string) => {
    const changed: AttendanceRecord[] = [];
    commitAttendance((prev) =>
      prev.map((r) => {
        if (isTeacher && (r.classId || toClassId(r.grade)) !== assignedClassId) return r;
        if (!isTeacher && classFilter !== 'All' && r.grade !== classFilter) return r;
        const next: AttendanceRecord = { ...r, marks: { ...r.marks, [day]: 'P' } };
        changed.push(next);
        return next;
      })
    );
    changed.forEach((rec) => void saveAttendanceToCloud(rec));
    showToast(`Marked all visible students Present for ${day}.`);
  };

  const handleExport = () => {
    const csv = [
      ['StudentID', 'Name', 'Class', ...DAYS].join(','),
      ...filtered.map((r) =>
        [r.studentCode, `"${r.fullName}"`, r.grade, ...DAYS.map((d) => r.marks[d])].join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fatuga-attendance.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported attendance register as CSV.');
  };

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-[#0B3B36]">7. Daily Attendance</h1>
          <p className="font-body text-body-md text-[#667370]">
            One-click status register, batch Mark All Present, and live correction audit log
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isTeacher ? (
            <span className="px-3 py-2 rounded border border-[#0F766E]/20 bg-[#ECFDF5] font-label text-label-md text-[#0B3B36]">
              {assignedClassName}
            </span>
          ) : (
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 rounded border border-[#E8E3D9] bg-white font-label text-label-md"
            >
              <option value="All">All Classes</option>
              {activeClasses.map((cls) => (
                <option key={cls.id} value={cls.name}>
                  {cls.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={weekLabel}
            onChange={(e) => setWeekLabel(e.target.value)}
            className="px-3 py-2 rounded border border-[#E8E3D9] bg-white font-label text-label-md"
          >
            <option>14–18 Dec 2026 (Tahsas 2019)</option>
            <option>07–11 Dec 2026 (Hidar 2019)</option>
          </select>

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Weekly Present Rate</p>
          <p className="font-headline text-2xl font-bold text-[#0B3B36] tabular-nums mt-1">{stats.rate}%</p>
        </div>
        <div className="relative bg-white rounded-md border border-[#E8E3D9] p-4">
          <button
            type="button"
            onClick={() => setAbsentPopoverOpen((o) => !o)}
            className="w-full text-left cursor-pointer"
          >
            <p className="font-label text-label-sm text-[#667370] flex items-center justify-between">
              <span>Absent Today (Fri)</span>
              <UserX className="w-4 h-4 text-[#DC2626]" />
            </p>
            <p className="font-headline text-2xl font-bold text-[#DC2626] tabular-nums mt-1">
              {stats.absentToday}
            </p>
            <p className="text-[11px] text-[#0F766E] underline mt-0.5">Click to view list</p>
          </button>
          {absentPopoverOpen && (
            <div className="absolute left-0 top-full mt-2 w-64 bg-white rounded-md border border-[#E8E3D9] shadow-lg p-3 z-30">
              <div className="flex justify-between items-center pb-1.5 border-b border-[#E8E3D9] mb-2">
                <span className="font-label text-label-sm text-[#0B3B36]">Absent Today</span>
                <button type="button" onClick={() => setAbsentPopoverOpen(false)} className="cursor-pointer"><X className="w-3.5 h-3.5" /></button>
              </div>
              {stats.absentNames.length > 0 ? (
                stats.absentNames.map((a, idx) => (
                  <p key={idx} className="text-body-sm py-1">
                    <strong>{a.name}</strong> ({a.grade})
                  </p>
                ))
              ) : (
                <p className="text-body-sm text-[#667370]">Zero absences recorded today.</p>
              )}
            </div>
          )}
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Late Arrivals (Week)</p>
          <p className="font-headline text-2xl font-bold text-[#D97706] tabular-nums mt-1">{stats.late}</p>
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Corrections Logged</p>
          <p className="font-headline text-2xl font-bold text-[#0B3B36] tabular-nums mt-1">
            {attendanceCorrections.length}
          </p>
        </div>
      </div>

      {/* Attendance Grid */}
      <section className="bg-white rounded-md border border-[#E8E3D9] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#E8E3D9] flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F4]/70">
          <div className="relative w-72">
            <Search className="w-4 h-4 text-[#667370] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student..."
              className="w-full pl-9 pr-3 py-1.5 rounded border border-[#E8E3D9] bg-white text-body-md"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={() => {
                const prev = undoStack[undoStack.length - 1];
                setRedoStack((r) => [...r, attendanceRecords]);
                setUndoStack((u) => u.slice(0, -1));
                setAttendanceRecords(prev);
              }}
              className="p-2 rounded border border-[#E8E3D9] bg-white disabled:opacity-40 cursor-pointer"
              title="Undo"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={() => {
                const next = redoStack[redoStack.length - 1];
                setUndoStack((u) => [...u, attendanceRecords]);
                setRedoStack((r) => r.slice(0, -1));
                setAttendanceRecords(next);
              }}
              className="p-2 rounded border border-[#E8E3D9] bg-white disabled:opacity-40 cursor-pointer"
              title="Redo"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
              <tr>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Student</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Class</th>
                {DAYS.map((d) => (
                  <th key={d} className="px-3 py-3 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-label text-label-md text-[#0B3B36]">{d}</span>
                      <button
                        type="button"
                        onClick={() => markAllPresent(d)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#ECFDF5] text-[#0B3B36] hover:bg-[#D1FAE5] font-label text-[11px] cursor-pointer"
                      >
                        <CheckCheck className="w-3 h-3" />
                        <span>All P</span>
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3D9]">
              {filtered.map((rec) => (
                <tr key={rec.studentId} className="hover:bg-[#FAF8F4]/60">
                  <td className="px-4 py-3">
                    <p className="font-label text-label-md text-[#142320]">{rec.fullName}</p>
                    <p className="font-mono text-[12px] text-[#667370]">{rec.studentCode}</p>
                  </td>
                  <td className="px-4 py-3 text-body-sm text-[#556360]">{rec.grade}</td>
                  {DAYS.map((day) => {
                    const mark = rec.marks[day] as AttendanceMark | undefined;
                    const info = mark ? MARK_INFO[mark] : undefined;
                    return (
                      <td key={day} className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setPopReason(rec.meta[day]?.reason || '');
                            setPopTime(rec.meta[day]?.time || '08:15');
                            setCellPopover({
                              studentId: rec.studentId,
                              studentName: rec.fullName,
                              day,
                              current: mark || 'P',
                            });
                          }}
                          className={`w-10 h-8 rounded border font-label text-label-md cursor-pointer transition-transform hover:scale-105 ${
                            info ? info.style : 'bg-white text-slate-400 border-dashed border-[#CBD5E1]'
                          }`}
                          title={rec.meta[day]?.reason || info?.label || 'Click to mark'}
                        >
                          {mark || '·'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Correction Log */}
      <section className="bg-white rounded-md border border-[#E8E3D9] p-5">
        <h2 className="font-headline text-headline-md text-[#0B3B36] mb-3">Attendance Correction Log</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {attendanceCorrections.slice(0, 6).map((c) => (
            <div key={c.id} className="p-3 rounded bg-[#FAF8F4] border border-[#E8E3D9] flex items-start justify-between gap-2 text-body-sm">
              <div>
                <p className="font-label text-[#0B3B36]">
                  {c.studentName} ({c.day}: {c.fromMark} → {c.toMark})
                </p>
                <p className="text-[#556360] mt-0.5">{c.reason}</p>
              </div>
              <span className="text-[11px] text-[#667370] shrink-0">{c.by} · {c.time}</span>
            </div>
          ))}
        </div>
      </section>

      {/* One-Click Cell Status Modal */}
      {cellPopover && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-headline text-headline-sm text-[#0B3B36]">{cellPopover.studentName}</h3>
                <p className="text-body-sm text-[#667370]">{cellPopover.day} Attendance Status</p>
              </div>
              <button type="button" onClick={() => setCellPopover(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-body-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Time (optional)</span>
                <input
                  type="time"
                  value={popTime}
                  onChange={(e) => setPopTime(e.target.value)}
                  className="px-2.5 py-1.5 rounded border border-[#E8E3D9]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Reason / Note</span>
                <input
                  type="text"
                  value={popReason}
                  onChange={(e) => setPopReason(e.target.value)}
                  placeholder="Optional note"
                  className="px-2.5 py-1.5 rounded border border-[#E8E3D9]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {(Object.keys(MARK_INFO) as AttendanceMark[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => applyCellMark(code)}
                  className={`px-3 py-2 rounded border font-label text-label-md text-left flex items-center justify-between cursor-pointer ${MARK_INFO[code].style}`}
                >
                  <span>{MARK_INFO[code].label}</span>
                  <span className="font-mono font-bold">{code}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
