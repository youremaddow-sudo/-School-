import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  MinusCircle,
  Plus,
  Printer,
  Settings2,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { TimetableSlot, toClassId } from '../types/erp';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const SUBJECTS = ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Somali', 'Arabic', 'History'];

export function ClassesTimetablePage() {
  const {
    role,
    classes,
    portalAccounts,
    periods,
    setPeriods,
    timetableSlots,
    setTimetableSlots,
    saveTimetableSlotToCloud,
    deleteTimetableSlotFromCloud,
    staff,
    showToast,
    addAuditLog,
  } = useErp();

  const liveClassNames = useMemo(
    () => classes.filter((c) => !c.archived).map((c) => c.name),
    [classes]
  );

  const [viewMode, setViewMode] = useState<'classes' | 'teachers'>('classes');
  const [selectedDay, setSelectedDay] = useState<string>('Mon');
  const [selectedClassRaw, setSelectedClass] = useState<string>('');
  const selectedClass = liveClassNames.includes(selectedClassRaw)
    ? selectedClassRaw
    : liveClassNames[0] || '';

  const [editingCell, setEditingCell] = useState<{
    day: string;
    periodId: string;
    className: string;
    teacherId?: string;
    teacherName?: string;
  } | null>(null);
  const [formSubject, setFormSubject] = useState('Mathematics');
  const [formTeacherId, setFormTeacherId] = useState('stf-2');
  const [formRoom, setFormRoom] = useState('Rm 201');

  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copyFromDay, setCopyFromDay] = useState('Mon');
  const [copyToDay, setCopyToDay] = useState('Wed');

  const [manageOpen, setManageOpen] = useState(false);

  const isTeacherReadOnly = role !== 'admin';

  const teachersList = useMemo(
    () => staff.filter((s) => s.role.toLowerCase().includes('teacher') || s.role.toLowerCase().includes('math') || s.role.toLowerCase().includes('bio') || s.role.toLowerCase().includes('head')),
    [staff]
  );

  // Detect conflicts: same teacherId + same day + same periodId in >1 class
  const conflictSlotIds = useMemo(() => {
    const map = new Map<string, TimetableSlot[]>();
    for (const s of timetableSlots) {
      const k = `${s.day}__${s.periodId}__${s.teacherId}`;
      const list = map.get(k) || [];
      list.push(s);
      map.set(k, list);
    }
    const conflicts = new Set<string>();
    const descriptions: string[] = [];
    map.forEach((list) => {
      if (list.length > 1) {
        list.forEach((item) => conflicts.add(item.id));
        descriptions.push(
          `${list[0].teacherName} double-booked on ${list[0].day} (${list[0].periodId}): ${list
            .map((l) => l.className)
            .join(' & ')}`
        );
      }
    });
    return { ids: conflicts, descriptions };
  }, [timetableSlots]);

  const openCellEditor = (day: string, periodId: string, className: string, teacherId?: string) => {
    if (isTeacherReadOnly) return;
    const existing = timetableSlots.find(
      (s) => s.day === day && s.periodId === periodId && (className ? s.className === className : s.teacherId === teacherId)
    );
    setFormSubject(existing?.subject || SUBJECTS[0]);
    setFormTeacherId(existing?.teacherId || teacherId || teachersList[0]?.id || 'stf-2');
    setFormRoom(existing?.room || 'Rm 201');
    setEditingCell({
      day,
      periodId,
      className: existing?.className || className || selectedClass,
      teacherId,
    });
  };

  const saveCell = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell) return;
    const teacher = staff.find((s) => s.id === formTeacherId) || teachersList[0];
    const teacherName = teacher ? teacher.fullName : 'TBA';
    const matchedTeacherAccount = portalAccounts.find(
      (a) => a.roleType === 'teacher' && a.fullName.toLowerCase() === teacherName.toLowerCase()
    );
    const matchedClassObj = classes.find((c) => c.name === editingCell.className);

    const newSlot: TimetableSlot = {
      id: `tt-${Date.now()}`,
      day: editingCell.day,
      periodId: editingCell.periodId,
      classId: matchedClassObj?.id || toClassId(editingCell.className),
      className: editingCell.className,
      subject: formSubject,
      teacherId: formTeacherId,
      teacherUid: matchedTeacherAccount?.uid || matchedClassObj?.teacherUid || undefined,
      teacherName,
      room: formRoom,
    };

    setTimetableSlots((prev) => {
      const filtered = prev.filter(
        (s) =>
          !(
            s.day === editingCell.day &&
            s.periodId === editingCell.periodId &&
            s.className === editingCell.className
          )
      );
      return [...filtered, newSlot];
    });
    void saveTimetableSlotToCloud(newSlot);
    addAuditLog(`Assigned ${formSubject} (${teacherName}) to ${editingCell.className}`, 'Timetable');
    showToast(`Saved ${formSubject} for ${editingCell.className} (${editingCell.day} ${editingCell.periodId}).`);
    setEditingCell(null);
  };

  const clearCell = () => {
    if (!editingCell) return;
    const toRemove = timetableSlots.filter(
      (s) =>
        s.day === editingCell.day &&
        s.periodId === editingCell.periodId &&
        s.className === editingCell.className
    );
    setTimetableSlots((prev) =>
      prev.filter(
        (s) =>
          !(
            s.day === editingCell.day &&
            s.periodId === editingCell.periodId &&
            s.className === editingCell.className
          )
      )
    );
    toRemove.forEach((s) => void deleteTimetableSlotFromCloud(s.id));
    setEditingCell(null);
    showToast('Cleared timetable slot.');
  };

  const handleAddPeriod = () => {
    const nextIdx = periods.length + 1;
    setPeriods((prev) => [
      ...prev,
      { id: `P${nextIdx}`, label: `Period ${nextIdx}`, timeRange: '12:20 - 13:05' },
    ]);
    showToast(`Added Period ${nextIdx}.`);
  };

  const handleRemovePeriod = () => {
    if (periods.length <= 1) return;
    const removed = periods[periods.length - 1];
    setPeriods((prev) => prev.slice(0, -1));
    setTimetableSlots((prev) => prev.filter((s) => s.periodId !== removed.id));
    showToast(`Removed ${removed.label}.`);
  };

  const handleCopyDay = (e: React.FormEvent) => {
    e.preventDefault();
    if (copyFromDay === copyToDay) return;
    const source = timetableSlots.filter((s) => s.day === copyFromDay);
    setTimetableSlots((prev) => [
      ...prev.filter((s) => s.day !== copyToDay),
      ...source.map((s, idx) => ({ ...s, id: `tt-cp-${Date.now()}-${idx}`, day: copyToDay })),
    ]);
    showToast(`Copied ${copyFromDay} schedule (${source.length} slots) to ${copyToDay}.`);
    setCopyModalOpen(false);
  };

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-[#0B3B36]">6. Classes &amp; Timetable</h1>
          <p className="font-body text-body-md text-[#667370]">
            Synced Teachers &amp; Classes master grid with live double-booking conflict alerts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {!isTeacherReadOnly && (
            <>
              <button
                type="button"
                onClick={() => setCopyModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md text-[#0B3B36] cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Copy Day</span>
              </button>
              <button
                type="button"
                onClick={() => setManageOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md text-[#0B3B36] cursor-pointer"
              >
                <Settings2 className="w-4 h-4" />
                <span>Manage Periods</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#E6C96A]" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Live Conflict Detection Banner */}
      {conflictSlotIds.descriptions.length > 0 && (
        <div className="p-4 rounded-md border border-[#DC2626]/30 bg-[#FEE2E2] text-[#690005] flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-label text-label-md">Timetable Conflict Detected ({conflictSlotIds.descriptions.length})</p>
            <p className="font-body text-body-sm mt-0.5">{conflictSlotIds.descriptions.join(' · ')}</p>
          </div>
        </div>
      )}

      {/* Controls Bar */}
      <div className="bg-white rounded-md border border-[#E8E3D9] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('classes')}
            className={`px-3.5 py-1.5 rounded font-label text-label-md cursor-pointer ${
              viewMode === 'classes' ? 'bg-[#0B3B36] text-white' : 'bg-[#FAF8F4] text-[#556360]'
            }`}
          >
            Classes Schedule
          </button>
          <button
            type="button"
            onClick={() => setViewMode('teachers')}
            className={`px-3.5 py-1.5 rounded font-label text-label-md cursor-pointer ${
              viewMode === 'teachers' ? 'bg-[#0B3B36] text-white' : 'bg-[#FAF8F4] text-[#556360]'
            }`}
          >
            Teachers Schedule
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {viewMode === 'classes' ? (
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-white font-label text-label-md text-[#0B3B36]"
            >
              {liveClassNames.length === 0 ? (
                <option value="">No classes yet</option>
              ) : (
                liveClassNames.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))
              )}
            </select>
          ) : (
            <div className="flex items-center gap-1">
              {DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDay(d)}
                  className={`px-3 py-1 rounded font-label text-label-sm cursor-pointer ${
                    selectedDay === d ? 'bg-[#C9A227] text-[#0B3B36]' : 'bg-[#FAF8F4] text-[#556360]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          )}

          {!isTeacherReadOnly && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleAddPeriod}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E8E3D9] hover:bg-[#FAF8F4] font-label text-label-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Period</span>
              </button>
              <button
                type="button"
                onClick={handleRemovePeriod}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E8E3D9] hover:bg-[#FAF8F4] font-label text-label-sm cursor-pointer"
              >
                <MinusCircle className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Master Grid */}
      <section className="bg-white rounded-md border border-[#E8E3D9] overflow-x-auto shadow-sm">
        {viewMode === 'classes' ? (
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
              <tr>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370] w-40">Period &amp; Time</th>
                {DAYS.map((day) => (
                  <th key={day} className="px-4 py-3 font-label text-label-sm text-[#0B3B36]">
                    {day} ({selectedClass})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3D9]">
              {periods.map((period) => (
                <tr key={period.id}>
                  <td className="px-4 py-3 bg-[#FAF8F4]/50">
                    <p className="font-label text-label-md text-[#0B3B36]">{period.label}</p>
                    <input
                      type="text"
                      disabled={isTeacherReadOnly}
                      value={period.timeRange}
                      onChange={(e) =>
                        setPeriods((prev) =>
                          prev.map((p) => (p.id === period.id ? { ...p, timeRange: e.target.value } : p))
                        )
                      }
                      className="mt-0.5 w-28 font-mono text-xs text-[#667370] bg-transparent border-b border-transparent focus:border-[#0B3B36] focus:outline-none"
                    />
                  </td>
                  {DAYS.map((day) => {
                    const slot = timetableSlots.find(
                      (s) => s.day === day && s.periodId === period.id && s.className === selectedClass
                    );
                    const isConflict = slot ? conflictSlotIds.ids.has(slot.id) : false;
                    return (
                      <td
                        key={day}
                        onClick={() => openCellEditor(day, period.id, selectedClass)}
                        className={`p-2 align-top border-l border-[#E8E3D9] ${
                          !isTeacherReadOnly ? 'cursor-pointer hover:bg-[#FAF8F4]' : ''
                        }`}
                      >
                        {slot ? (
                          <div
                            className={`p-2.5 rounded border ${
                              isConflict
                                ? 'bg-[#FEE2E2] border-[#DC2626] text-[#690005]'
                                : 'bg-[#ECFDF5]/60 border-[#0B3B36]/20 text-[#0B3B36]'
                            }`}
                          >
                            <p className="font-label text-label-md">{slot.subject}</p>
                            <p className="text-[12px] text-[#556360] mt-0.5">{slot.teacherName}</p>
                            <span className="inline-block mt-1 font-mono text-[11px] px-1.5 py-0.5 rounded bg-white border border-[#E8E3D9]">
                              {slot.room}
                            </span>
                          </div>
                        ) : (
                          <div className="h-16 rounded border border-dashed border-[#E8E3D9] flex items-center justify-center text-[12px] text-[#667370]">
                            {isTeacherReadOnly ? '—' : '+ Assign'}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
              <tr>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370] w-48">Teacher ({selectedDay})</th>
                {periods.map((p) => (
                  <th key={p.id} className="px-4 py-3 font-label text-label-sm text-[#0B3B36]">
                    {p.label}
                    <span className="block font-mono text-[11px] text-[#667370]">{p.timeRange}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3D9]">
              {teachersList.map((teacher) => (
                <tr key={teacher.id}>
                  <td className="px-4 py-3 bg-[#FAF8F4]/50">
                    <p className="font-label text-label-md text-[#0B3B36]">{teacher.fullName}</p>
                    <p className="text-[12px] text-[#667370]">{teacher.role}</p>
                  </td>
                  {periods.map((p) => {
                    const matches = timetableSlots.filter(
                      (s) => s.day === selectedDay && s.periodId === p.id && s.teacherId === teacher.id
                    );
                    const hasConflict = matches.length > 1;
                    return (
                      <td
                        key={p.id}
                        onClick={() => openCellEditor(selectedDay, p.id, matches[0]?.className || selectedClass, teacher.id)}
                        className={`p-2 border-l border-[#E8E3D9] align-top ${
                          !isTeacherReadOnly ? 'cursor-pointer hover:bg-[#FAF8F4]' : ''
                        }`}
                      >
                        {matches.length > 0 ? (
                          <div className="flex flex-col gap-1">
                            {matches.map((slot) => (
                              <div
                                key={slot.id}
                                className={`p-2 rounded border ${
                                  hasConflict
                                    ? 'bg-[#FEE2E2] border-[#DC2626] text-[#690005]'
                                    : 'bg-[#FAF8F4] border-[#E8E3D9] text-[#0B3B36]'
                                }`}
                              >
                                <p className="font-label text-label-sm">{slot.className}</p>
                                <p className="text-[12px]">{slot.subject}</p>
                                <p className="font-mono text-[11px] text-[#667370]">{slot.room}</p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="h-14 flex items-center justify-center text-[12px] text-[#667370]">Free</div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Cell Assignment Modal */}
      {editingCell && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form onSubmit={saveCell} className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">
                Assign {editingCell.day} · {editingCell.periodId}
              </h3>
              <button type="button" onClick={() => setEditingCell(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Class</span>
              <select
                value={editingCell.className}
                onChange={(e) => setEditingCell({ ...editingCell, className: e.target.value })}
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              >
                {liveClassNames.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Subject</span>
              <select
                value={formSubject}
                onChange={(e) => setFormSubject(e.target.value)}
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              >
                {SUBJECTS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Teacher</span>
              <select
                value={formTeacherId}
                onChange={(e) => setFormTeacherId(e.target.value)}
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              >
                {teachersList.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Classroom / Lab</span>
              <input
                type="text"
                value={formRoom}
                onChange={(e) => setFormRoom(e.target.value)}
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              />
            </label>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={clearCell}
                className="px-3 py-2 rounded border border-[#FEE2E2] text-[#DC2626] font-label text-label-md cursor-pointer"
              >
                Clear Slot
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditingCell(null)} className="px-3 py-2 rounded border border-[#E8E3D9] cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer">
                  Save Slot
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Copy Day Modal */}
      {copyModalOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCopyDay} className="w-full max-w-sm bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">Copy Day Schedule</h3>
              <button type="button" onClick={() => setCopyModalOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Copy From</span>
              <select value={copyFromDay} onChange={(e) => setCopyFromDay(e.target.value)} className="px-3 py-2 rounded border border-[#E8E3D9]">
                {DAYS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md">Copy To</span>
              <select value={copyToDay} onChange={(e) => setCopyToDay(e.target.value)} className="px-3 py-2 rounded border border-[#E8E3D9]">
                {DAYS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </label>
            <button type="submit" className="py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer">
              Copy Schedule
            </button>
          </form>
        </div>
      )}

      {/* Manage Periods Modal */}
      {manageOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">Manage Bell Schedule</h3>
              <button type="button" onClick={() => setManageOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex flex-col gap-2">
              {periods.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3">
                  <span className="font-label text-label-md w-24">{p.label}</span>
                  <input
                    type="text"
                    value={p.timeRange}
                    onChange={(e) =>
                      setPeriods((prev) =>
                        prev.map((item) => (item.id === p.id ? { ...item, timeRange: e.target.value } : item))
                      )
                    }
                    className="flex-1 px-3 py-1.5 rounded border border-[#E8E3D9] font-mono text-body-sm"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setManageOpen(false)}
              className="py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
