import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CalendarDays,
  CheckCircle2,
  FileText,
  GraduationCap,
  Phone,
  ShieldAlert,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';

export function StudentProfilePage() {
  const {
    role,
    classes,
    students,
    selectedStudentId,
    setSelectedStudentId,
    gradebookSheets,
    timetableSlots,
    periods,
    feeLedger,
    receipts,
    setSelectedReceiptId,
    setCurrentPage,
    transferStudent,
    withdrawStudent,
  } = useErp();

  const [tab, setTab] = useState<'overview' | 'academics' | 'family' | 'history'>('overview');
  const [attRange, setAttRange] = useState<'weekly' | 'monthly'>('weekly');
  const [actionModal, setActionModal] = useState<'transfer' | 'withdraw' | null>(null);
  const [targetClassId, setTargetClassId] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  const activeClasses = useMemo(() => classes.filter((c) => !c.archived), [classes]);

  const student =
    students.find((s) => s.id === selectedStudentId) ||
    students[0];

  // Published subject marks from Gradebook
  const publishedMarks = useMemo(() => {
    if (!student) return [];
    const published = gradebookSheets.filter((g) => g.stage === 'Published');
    const entries: { subject: string; score: string; gradeLetter: string; sheetName: string }[] = [];
    for (const sh of published) {
      const row = sh.rows.find((r) => r.studentId === student.id);
      if (row) {
        for (const sub of sh.subjects) {
          const val = row.scores[sub.key] || '—';
          const num = Number(val);
          const letter = isNaN(num)
            ? val
            : num >= 90
            ? 'A'
            : num >= 80
            ? 'B'
            : num >= 65
            ? 'C'
            : num >= 50
            ? 'D'
            : 'F';
          entries.push({ subject: sub.label, score: val, gradeLetter: letter, sheetName: sh.name });
        }
      }
    }
    return entries;
  }, [gradebookSheets, student]);

  const todaySchedule = useMemo(() => {
    if (!student) return [];
    const slots = timetableSlots.filter((t) => t.className === student.grade && t.day === 'Mon');
    return periods.map((p) => {
      const slot = slots.find((s) => s.periodId === p.id);
      return { period: p, slot };
    });
  }, [periods, student, timetableSlots]);

  if (!student) {
    return (
      <div className="bg-white rounded-md border border-[#E8E3D9] p-10 text-center text-[#667370]">
        No student record selected yet. Register a student from the Students or Classes page.
      </div>
    );
  }

  const ledgerItem = feeLedger.find((f) => f.studentId === student.id);
  const latestReceipt = receipts.find((r) => r.studentId === student.id) || receipts[0];

  const attendanceBars: { label: string; pct: number }[] =
    attRange === 'weekly'
      ? [
          { label: 'Mon', pct: student.attendancePct },
          { label: 'Tue', pct: student.attendancePct },
          { label: 'Wed', pct: student.attendancePct },
          { label: 'Thu', pct: student.attendancePct },
          { label: 'Fri', pct: student.attendancePct },
        ]
      : [{ label: 'Current Term', pct: student.attendancePct }];

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetClassId) return;
    setSubmittingAction(true);
    const res = await transferStudent(student.id, targetClassId);
    setSubmittingAction(false);
    if (res.ok) setActionModal(null);
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAction(true);
    const res = await withdrawStudent(student.id, withdrawReason || 'Parent requested clearance');
    setSubmittingAction(false);
    if (res.ok) {
      setWithdrawReason('');
      setActionModal(null);
    }
  };

  const showFeeInfo = role === 'admin';

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Top Inspect Student Selector (Admin only) */}
      {role === 'admin' && (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="flex items-center gap-2">
            <span className="font-label text-label-sm text-[#667370]">Inspect Student:</span>
            <select
              value={student.id}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-white font-label text-label-md text-[#0B3B36]"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} · {s.grade}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Identity Card */}
      <section className="bg-white rounded-lg border border-[#E8E3D9] p-6 flex flex-wrap items-center justify-between gap-6 shadow-sm">
        <div className="flex items-center gap-5">
          {student.avatarUrl ? (
            <img
              src={student.avatarUrl}
              alt={student.fullName}
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-full object-cover border-2 border-[#C9A227]"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-[#0B3B36] text-[#E6C96A] flex items-center justify-center font-headline text-2xl font-bold border-2 border-[#C9A227]">
              {student.fullName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </div>
          )}

          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-headline text-headline-lg text-[#0B3B36]">{student.fullName}</h1>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                  student.status === 'Active'
                    ? 'bg-[#DCFCE7] text-[#003914]'
                    : 'bg-[#FEE2E2] text-[#690005]'
                }`}
              >
                {student.status}
              </span>
            </div>
            <p className="font-mono text-mono-md text-[#0F766E] mt-0.5">
              {student.studentCode} · {student.grade} · {student.shift} Shift
            </p>
            <p className="font-body text-body-sm text-[#667370] mt-1 flex items-center gap-3 flex-wrap">
              <span>Guardian: {student.guardianName}</span>
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5" />
                {student.guardianPhone}
              </span>
              <span>{student.address}</span>
            </p>
          </div>
        </div>

        {role === 'admin' && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const firstOther = activeClasses.find((c) => c.id !== student.classId);
                setTargetClassId(firstOther?.id || '');
                setActionModal('transfer');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md text-[#0B3B36] cursor-pointer"
            >
              <ArrowRightLeft className="w-4 h-4" />
              <span>Transfer Class</span>
            </button>
            <button
              type="button"
              onClick={() => setActionModal('withdraw')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#FEE2E2] bg-[#FEE2E2]/50 text-[#DC2626] font-label text-label-md cursor-pointer"
            >
              <ShieldAlert className="w-4 h-4" />
              <span>Withdraw</span>
            </button>
          </div>
        )}
      </section>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Attendance (Term 2)</p>
          <p className="font-headline text-2xl font-bold text-[#0B3B36] tabular-nums mt-1">
            {student.attendancePct}%
          </p>
          <p className="text-body-sm text-[#16A34A] mt-0.5">On track · Punctual</p>
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Term Average</p>
          <p className="font-headline text-2xl font-bold text-[#0B3B36] tabular-nums mt-1">
            {student.averageScore}%
          </p>
          <p className="text-body-sm text-[#667370] mt-0.5">
            {publishedMarks.length > 0 ? 'Synced from Published Gradebook' : 'Term 1 baseline'}
          </p>
        </div>
        {showFeeInfo && (
          <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
            <p className="font-label text-label-sm text-[#667370]">Fee Balance</p>
            <p
              className={`font-headline text-2xl font-bold tabular-nums mt-1 ${
                (ledgerItem?.dueAmount ?? student.feeBalance) > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
              }`}
            >
              ETB {(ledgerItem?.dueAmount ?? student.feeBalance).toLocaleString()}
            </p>
            <p className="text-body-sm text-[#667370] mt-0.5">
              {ledgerItem?.status || (student.feeBalance === 0 ? 'Paid' : 'Pending')}
            </p>
          </div>
        )}
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Published Subjects</p>
          <p className="font-headline text-2xl font-bold text-[#0B3B36] tabular-nums mt-1">{publishedMarks.length}</p>
          <p className="text-body-sm text-[#0F766E] mt-0.5">{student.status}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E8E3D9]">
        {(
          [
            ['overview', 'Overview'],
            ['academics', 'Subject Marks'],
            ['family', 'Family & Documents'],
            ['history', 'History Log'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2.5 border-b-2 font-label text-label-md cursor-pointer transition-colors ${
              tab === id
                ? 'border-[#0B3B36] text-[#0B3B36]'
                : 'border-transparent text-[#667370] hover:text-[#0B3B36]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Subject Marks Summary */}
          <section className="lg:col-span-7 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-[#0B3B36] flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-[#C9A227]" />
                <span>Published Subject Marks</span>
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#003914] font-label text-label-sm">
                Published
              </span>
            </div>

            {publishedMarks.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {publishedMarks.map((m) => (
                  <div key={m.subject} className="p-3 rounded bg-[#FAF8F4] border border-[#E8E3D9]">
                    <p className="font-label text-label-sm text-[#667370]">{m.subject}</p>
                    <div className="flex items-baseline justify-between mt-1">
                      <span className="font-headline text-xl font-bold text-[#0B3B36] tabular-nums">
                        {m.score}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E8E3D9] font-mono text-xs font-semibold text-[#0F766E]">
                        {m.gradeLetter}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-body-md text-[#667370]">
                Term 2 Mid-Term gradebook for {student.grade} is currently under review and will appear once published.
              </p>
            )}

            {/* Attendance Breakdown Bar Chart */}
            <div className="pt-4 border-t border-[#E8E3D9] flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="font-headline text-headline-sm text-[#0B3B36]">Attendance Breakdown</h3>
                <div className="inline-flex rounded border border-[#E8E3D9] bg-[#FAF8F4] p-0.5">
                  {(['weekly', 'monthly'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAttRange(r)}
                      className={`px-2.5 py-0.5 rounded font-label text-label-sm capitalize cursor-pointer ${
                        attRange === r ? 'bg-[#0B3B36] text-white' : 'text-[#556360]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-5 gap-3 items-end h-28 pt-2">
                {attendanceBars.map((b) => (
                  <div key={b.label} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className="font-mono text-[11px] text-[#0B3B36]">{b.pct}%</span>
                    <div className="w-full max-w-[36px] bg-[#FAF8F4] rounded-t border border-[#E8E3D9] h-20 flex items-end overflow-hidden">
                      <div className="w-full bg-[#0B3B36]" style={{ height: `${b.pct}%` }} />
                    </div>
                    <span className="font-label text-[11px] text-[#667370]">{b.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Right Column: Payment Status + Today's Timetable */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            {showFeeInfo && (
              <section className="bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-headline text-headline-md text-[#0B3B36] flex items-center gap-2">
                    <Wallet className="w-5 h-5 text-[#C9A227]" />
                    <span>Tuition &amp; Receipt</span>
                  </h2>
                  <span className="font-mono text-mono-md text-[#0F766E]">
                    {latestReceipt?.receiptNo || 'No receipt yet'}
                  </span>
                </div>
                <div className="p-3 rounded bg-[#FAF8F4] border border-[#E8E3D9] text-body-sm flex flex-col gap-1">
                  <div className="flex justify-between">
                    <span className="text-[#667370]">Plan</span>
                    <span className="font-semibold">{ledgerItem?.planLabel || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#667370]">Paid So Far</span>
                    <span className="font-semibold tabular-nums text-[#16A34A]">
                      ETB {(ledgerItem?.paidAmount ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#667370]">Remaining Balance</span>
                    <span className="font-semibold tabular-nums text-[#DC2626]">
                      ETB {(ledgerItem?.dueAmount ?? student.feeBalance).toLocaleString()}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (latestReceipt) setSelectedReceiptId(latestReceipt.id);
                    setCurrentPage('fees');
                  }}
                  className="w-full py-2 rounded bg-[#0B3B36] hover:bg-[#134E48] text-white font-label text-label-md cursor-pointer"
                >
                  Open Fees &amp; Official Receipt
                </button>
              </section>
            )}

            <section className="bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-[#0B3B36] flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-[#C9A227]" />
                  <span>Today&apos;s Timetable</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setCurrentPage(role === 'teacher' ? 'teacher_home' : 'timetable')}
                  className="font-label text-label-sm text-[#0F766E] hover:underline cursor-pointer"
                >
                  Full Week
                </button>
              </div>
              <div className="divide-y divide-[#E8E3D9]">
                {todaySchedule.map(({ period, slot }) => (
                  <div key={period.id} className="py-2 flex items-center justify-between text-body-sm">
                    <div>
                      <p className="font-label text-[#142320]">{slot ? slot.subject : 'Study Hall'}</p>
                      <p className="text-[12px] text-[#667370]">
                        {slot ? `${slot.teacherName} · ${slot.room}` : 'Supervised Prep'}
                      </p>
                    </div>
                    <span className="font-mono text-xs text-[#667370]">{period.timeRange}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'academics' && (
        <section className="bg-white rounded-md border border-[#E8E3D9] p-5">
          <h2 className="font-headline text-headline-md text-[#0B3B36] mb-4">Academic Subject Marks</h2>
          {publishedMarks.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
                <tr>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Subject</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Assessment</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370] text-right">Score</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3D9]">
                {publishedMarks.map((m) => (
                  <tr key={m.subject}>
                    <td className="px-4 py-3 font-label text-[#142320]">{m.subject}</td>
                    <td className="px-4 py-3 text-body-sm text-[#667370]">{m.sheetName}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold">{m.score} / 100</td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#003914] font-label text-label-sm">
                        {m.gradeLetter}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-body-md text-[#667370]">No published gradebook scores yet for {student.grade}.</p>
          )}
        </section>
      )}

      {tab === 'family' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-3">
            <h2 className="font-headline text-headline-md text-[#0B3B36] flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#C9A227]" />
              <span>Family &amp; Emergency Contact</span>
            </h2>
            <div className="text-body-md flex flex-col gap-2">
              <p><span className="text-[#667370]">Primary Guardian:</span> <strong>{student.guardianName}</strong></p>
              <p><span className="text-[#667370]">Relationship:</span> {student.guardianRelation}</p>
              <p><span className="text-[#667370]">Phone:</span> <span className="font-mono">{student.guardianPhone}</span></p>
              <p><span className="text-[#667370]">Residence:</span> {student.address}</p>
            </div>
          </section>

          <section className="bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-3">
            <h2 className="font-headline text-headline-md text-[#0B3B36] flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#C9A227]" />
              <span>Verified Documents</span>
            </h2>
            <div className="divide-y divide-[#E8E3D9]">
              {student.documents.map((d, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between text-body-sm">
                  <span>{d.name}</span>
                  <span className="inline-flex items-center gap-1 text-[#16A34A] font-label">
                    <CheckCircle2 className="w-4 h-4" />
                    Verified · {d.date}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'history' && (
        <section className="bg-white rounded-md border border-[#E8E3D9] p-5">
          <h2 className="font-headline text-headline-md text-[#0B3B36] mb-3">Student Activity Log</h2>
          <div className="divide-y divide-[#E8E3D9]">
            {student.history.map((h, i) => (
              <div key={i} className="py-2.5 flex items-center justify-between text-body-sm">
                <span>{h.event}</span>
                <span className="text-[#667370]">{h.date} · {h.by}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Transfer / Withdraw Modal */}
      {actionModal && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={actionModal === 'transfer' ? handleTransfer : handleWithdraw}
            className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">
                {actionModal === 'transfer' ? 'Transfer Student Class' : 'Withdraw Student'}
              </h3>
              <button type="button" onClick={() => setActionModal(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            {actionModal === 'transfer' ? (
              <select
                value={targetClassId}
                onChange={(e) => setTargetClassId(e.target.value)}
                className="px-3 py-2 rounded border border-[#E8E3D9] bg-white"
              >
                {activeClasses.filter((c) => c.id !== student.classId).length === 0 ? (
                  <option value="">No other active classes</option>
                ) : (
                  activeClasses
                    .filter((c) => c.id !== student.classId)
                    .map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} ({cls.shift})
                      </option>
                    ))
                )}
              </select>
            ) : (
              <textarea
                rows={3}
                required
                value={withdrawReason}
                onChange={(e) => setWithdrawReason(e.target.value)}
                placeholder="Reason for withdrawal / transfer clearance..."
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              />
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActionModal(null)} className="px-4 py-2 rounded border border-[#E8E3D9] cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingAction || (actionModal === 'transfer' && !targetClassId)}
                className={`px-4 py-2 rounded text-white font-label cursor-pointer disabled:opacity-60 ${
                  actionModal === 'transfer' ? 'bg-[#0B3B36]' : 'bg-[#DC2626]'
                }`}
              >
                {submittingAction ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
