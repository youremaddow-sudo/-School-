import React, { useMemo, useState } from 'react';
import {
  Download,
  FileBarChart2,
  Plus,
  Printer,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ErpRole } from '../types/erp';

type ReportKey = 'defaulters' | 'income' | 'attendance' | 'gradebook' | 'reportcard';

export function ReportsSettingsPage() {
  const {
    role,
    userProfile,
    classes,
    settings,
    setSettings,
    saveSettingsToCloud,
    feeLedger,
    transactions,
    attendanceRecords,
    gradebookSheets,
    students,
    auditLogs,
    showToast,
    addAuditLog,
  } = useErp();

  const isAdmin = role === 'admin';
  const isFinance = role === 'finance';
  const isTeacher = role === 'teacher';

  const allReportCards: { id: ReportKey; title: string; subtitle: string; roles: ErpRole[] }[] = [
    { id: 'defaulters', title: 'Fee Defaulters Report', subtitle: 'Unpaid & partial ETB balances', roles: ['admin', 'finance'] },
    { id: 'income', title: 'Monthly Income & Expense', subtitle: 'Cash inflows vs payroll & spending', roles: ['admin', 'finance'] },
    { id: 'attendance', title: 'Term Attendance Summary', subtitle: 'Weekly present & absent counts', roles: ['admin', 'teacher'] },
    { id: 'gradebook', title: 'Class Gradebook Summary', subtitle: 'Published & review term averages', roles: ['admin', 'teacher'] },
    { id: 'reportcard', title: 'Printable Student Report Card', subtitle: 'Official guardian transcript', roles: ['admin', 'teacher'] },
  ];
  const reportCards = allReportCards.filter((rc) => rc.roles.includes(role));

  const [mainTab, setMainTab] = useState<'reports' | 'settings'>('reports');
  const [selectedReport, setSelectedReport] = useState<ReportKey>(
    isTeacher ? 'attendance' : 'defaulters'
  );
  const [classFilter, setClassFilter] = useState<string>(userProfile?.classId || 'All');
  const [selectedStudentCardId, setSelectedStudentCardId] = useState<string>(students[0]?.id || '');
  const [newFeeTag, setNewFeeTag] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<ErpRole>('teacher');

  const cardStudent = students.find((s) => s.id === selectedStudentCardId) || students[0];
  const cardGradeSheet = useMemo(
    () => gradebookSheets.find((g) => g.rows.some((r) => r.studentId === cardStudent?.id)) || gradebookSheets[0],
    [cardStudent?.id, gradebookSheets]
  );

  const handleExportReport = () => {
    let csv = '';
    if (selectedReport === 'defaulters') {
      csv = [
        ['StudentID', 'Name', 'Grade', 'DueETB', 'Status'].join(','),
        ...feeLedger
          .filter((f) => f.dueAmount > 0)
          .map((f) => [f.studentCode, `"${f.studentName}"`, f.grade, f.dueAmount, f.status].join(',')),
      ].join('\n');
    } else {
      csv = [
        ['Date', 'Description', 'Category', 'Type', 'Amount'].join(','),
        ...transactions.map((t) => [t.date, `"${t.description}"`, t.category, t.type, t.amount].join(',')),
      ].join('\n');
    }
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fatuga-report-${selectedReport}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported report CSV.');
  };

  const handleAddFeeTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFeeTag.trim()) return;
    const next = { ...settings, feeTypes: [...settings.feeTypes, newFeeTag.trim()] };
    setSettings(next);
    void saveSettingsToCloud(next);
    setNewFeeTag('');
  };

  const handleAddSystemUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) return;
    const next = {
      ...settings,
      systemUsers: [
        ...settings.systemUsers,
        {
          id: `su-${Date.now()}`,
          name: newUserName.trim(),
          email: newUserEmail.trim(),
          role: newUserRole,
          active: true,
        },
      ],
    };
    setSettings(next);
    void saveSettingsToCloud(next);
    addAuditLog(`Added system user ${newUserName.trim()} (${newUserRole})`, 'Settings');
    setNewUserName('');
    setNewUserEmail('');
  };

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-[#0B3B36]">13. Reports &amp; Settings</h1>
          <p className="font-body text-body-md text-[#667370]">
            Executive financial &amp; academic reports, printable student report cards, school configuration, and audit logs
          </p>
        </div>

        {isAdmin && (
          <div className="inline-flex rounded border border-[#E8E3D9] bg-white p-0.5 no-print">
            <button
              type="button"
              onClick={() => setMainTab('reports')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded font-label text-label-md cursor-pointer ${
                mainTab === 'reports' ? 'bg-[#0B3B36] text-white' : 'text-[#556360]'
              }`}
            >
              <FileBarChart2 className="w-4 h-4" />
              <span>Reports</span>
            </button>
            <button
              type="button"
              onClick={() => setMainTab('settings')}
              className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded font-label text-label-md cursor-pointer ${
                mainTab === 'settings' ? 'bg-[#0B3B36] text-white' : 'text-[#556360]'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
          </div>
        )}
      </div>

      {(!isAdmin || mainTab === 'reports') ? (
        <div className="flex flex-col gap-6">
          {isFinance && (
            <p className="text-body-sm text-[#667370]">Showing Financial Reports only.</p>
          )}
          {/* 5 Report Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 no-print">
            {reportCards.map((rc) => {
              const active = selectedReport === rc.id;
              return (
                <button
                  key={rc.id}
                  type="button"
                  onClick={() => setSelectedReport(rc.id)}
                  className={`text-left p-4 rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B3B36] text-white border-[#0B3B36]'
                      : 'bg-white text-[#142320] border-[#E8E3D9] hover:bg-[#FAF8F4]'
                  }`}
                >
                  <p className={`font-label text-label-md ${active ? 'text-[#E6C96A]' : 'text-[#0B3B36]'}`}>
                    {rc.title}
                  </p>
                  <p className={`text-body-sm mt-1 ${active ? 'text-white/80' : 'text-[#667370]'}`}>
                    {rc.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Live Inline Report Preview */}
          <section className="bg-white rounded-md border border-[#E8E3D9] p-6 shadow-sm flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3D9] pb-4 no-print">
              <div className="flex items-center gap-3">
                <span className="font-headline text-headline-md text-[#0B3B36]">
                  {reportCards.find((r) => r.id === selectedReport)?.title}
                </span>
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] text-label-md"
                >
                  <option value="All">All Classes</option>
                  {classes.filter((c) => !c.archived).map((cls) => (
                    <option key={cls.id} value={cls.name}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportReport}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#E8E3D9] hover:bg-[#FAF8F4] font-label text-label-md cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Excel / CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#E6C96A]" />
                  <span>Print / PDF</span>
                </button>
              </div>
            </div>

            {selectedReport === 'defaulters' && (
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
                  <tr>
                    <th className="px-4 py-2.5 font-label text-label-sm">Student</th>
                    <th className="px-4 py-2.5 font-label text-label-sm">Grade</th>
                    <th className="px-4 py-2.5 font-label text-label-sm">Plan</th>
                    <th className="px-4 py-2.5 font-label text-label-sm text-right">Due (ETB)</th>
                    <th className="px-4 py-2.5 font-label text-label-sm">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E3D9]">
                  {feeLedger
                    .filter((f) => f.dueAmount > 0 && (classFilter === 'All' || f.grade === classFilter))
                    .map((f) => (
                      <tr key={f.id}>
                        <td className="px-4 py-2.5 font-label">{f.studentName}</td>
                        <td className="px-4 py-2.5 text-body-sm">{f.grade}</td>
                        <td className="px-4 py-2.5 text-body-sm text-[#667370]">{f.planLabel}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-[#DC2626] font-semibold">
                          ETB {f.dueAmount.toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-body-sm">{f.status}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}

            {selectedReport === 'income' && (
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
                  <tr>
                    <th className="px-4 py-2.5 font-label text-label-sm">Date</th>
                    <th className="px-4 py-2.5 font-label text-label-sm">Description</th>
                    <th className="px-4 py-2.5 font-label text-label-sm">Type</th>
                    <th className="px-4 py-2.5 font-label text-label-sm text-right">Amount (ETB)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E3D9]">
                  {transactions.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-2.5 text-body-sm">{t.date}</td>
                      <td className="px-4 py-2.5 font-label">{t.description}</td>
                      <td className="px-4 py-2.5 text-body-sm">{t.type}</td>
                      <td className={`px-4 py-2.5 text-right font-mono font-semibold ${t.type === 'Inflow' ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                        {t.type === 'Inflow' ? '+' : '-'}ETB {t.amount.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {selectedReport === 'attendance' && (
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
                  <tr>
                    <th className="px-4 py-2.5 font-label text-label-sm">Student</th>
                    <th className="px-4 py-2.5 font-label text-label-sm">Grade</th>
                    <th className="px-4 py-2.5 font-label text-label-sm">Mon–Fri Marks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E3D9]">
                  {attendanceRecords
                    .filter((a) => classFilter === 'All' || a.grade === classFilter)
                    .map((a) => (
                      <tr key={a.studentId}>
                        <td className="px-4 py-2.5 font-label">{a.fullName}</td>
                        <td className="px-4 py-2.5 text-body-sm">{a.grade}</td>
                        <td className="px-4 py-2.5 font-mono text-body-sm">
                          {Object.entries(a.marks)
                            .map(([d, m]) => `${d}:${m}`)
                            .join(' · ')}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}

            {selectedReport === 'gradebook' && (
              <div className="flex flex-col gap-3">
                {gradebookSheets.map((sh) => (
                  <div key={sh.id} className="p-4 rounded bg-[#FAF8F4] border border-[#E8E3D9] flex items-center justify-between">
                    <div>
                      <p className="font-headline text-headline-sm text-[#0B3B36]">{sh.className} · {sh.name}</p>
                      <p className="text-body-sm text-[#667370]">{sh.rows.length} students · {sh.subjects.length} subjects</p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#003914] font-label text-label-sm">{sh.stage}</span>
                  </div>
                ))}
              </div>
            )}

            {selectedReport === 'reportcard' && cardStudent && (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-3 no-print">
                  <span className="font-label text-label-sm">Select Student:</span>
                  <select
                    value={selectedStudentCardId}
                    onChange={(e) => setSelectedStudentCardId(e.target.value)}
                    className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4]"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.grade})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="p-6 rounded border-2 border-[#0B3B36] bg-[#FAF8F4]/40 flex flex-col gap-4">
                  <div className="flex justify-between items-start border-b border-[#E8E3D9] pb-4">
                    <div>
                      <h3 className="font-headline text-xl font-bold text-[#0B3B36]">{settings.schoolName}</h3>
                      <p className="text-body-sm text-[#667370]">{settings.location}</p>
                      <p className="font-label text-label-md mt-2">
                        Official Term 2 Academic Transcript · {settings.academicYear} ({settings.ethiopianYear})
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-headline font-bold text-[#0B3B36]">{cardStudent.fullName}</p>
                      <p className="font-mono text-body-sm text-[#0F766E]">{cardStudent.studentCode}</p>
                      <p className="text-body-sm text-[#667370]">{cardStudent.grade} · Att {cardStudent.attendancePct}%</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {cardGradeSheet?.subjects.map((sub) => {
                      const row = cardGradeSheet.rows.find((r) => r.studentId === cardStudent.id);
                      const score = row?.scores[sub.key] || String(Math.round(cardStudent.averageScore));
                      return (
                        <div key={sub.key} className="p-3 rounded bg-white border border-[#E8E3D9] flex justify-between items-center">
                          <span className="font-label text-body-sm">{sub.label}</span>
                          <span className="font-mono font-bold text-[#0B3B36]">{score}/100</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Settings Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-6 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-[#0B3B36]">School Profile &amp; Calendar</h2>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">School Name</span>
              <input
                type="text"
                value={settings.schoolName}
                onChange={(e) => setSettings({ ...settings, schoolName: e.target.value })}
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Campus Address</span>
              <input
                type="text"
                value={settings.location}
                onChange={(e) => setSettings({ ...settings, location: e.target.value })}
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Gregorian Year</span>
                <input
                  type="text"
                  value={settings.academicYear}
                  onChange={(e) => setSettings({ ...settings, academicYear: e.target.value })}
                  className="px-3 py-2 rounded border border-[#E8E3D9]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Ethiopian Calendar</span>
                <input
                  type="text"
                  value={settings.ethiopianYear}
                  onChange={(e) => setSettings({ ...settings, ethiopianYear: e.target.value })}
                  className="px-3 py-2 rounded border border-[#E8E3D9]"
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm">Pass Mark Threshold (%)</span>
              <input
                type="number"
                value={settings.passMark}
                onChange={(e) => setSettings({ ...settings, passMark: Number(e.target.value) })}
                className="w-28 px-3 py-2 rounded border border-[#E8E3D9] font-mono"
              />
            </label>
            <button
              type="button"
              onClick={() => void saveSettingsToCloud(settings)}
              className="w-fit px-4 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
            >
              Save Profile Settings
            </button>
          </section>

          <section className="lg:col-span-6 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <h2 className="font-headline text-headline-md text-[#0B3B36]">Fee Categories &amp; Tags</h2>
            <div className="flex flex-wrap gap-2">
              {settings.feeTypes.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF8F4] border border-[#E8E3D9] font-label text-label-sm text-[#0B3B36]"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...settings, feeTypes: settings.feeTypes.filter((t) => t !== tag) };
                      setSettings(next);
                      void saveSettingsToCloud(next);
                    }}
                    className="text-[#DC2626] cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <form onSubmit={handleAddFeeTag} className="flex gap-2">
              <input
                type="text"
                value={newFeeTag}
                onChange={(e) => setNewFeeTag(e.target.value)}
                placeholder="Add fee category (e.g. Exam Fee)"
                className="flex-1 px-3 py-2 rounded border border-[#E8E3D9]"
              />
              <button type="submit" className="px-4 py-2 rounded bg-[#0B3B36] text-white font-label cursor-pointer">
                <Plus className="w-4 h-4" />
              </button>
            </form>

            <h3 className="font-headline text-headline-sm text-[#0B3B36] pt-3 border-t border-[#E8E3D9]">
              System Users
            </h3>
            <div className="divide-y divide-[#E8E3D9]">
              {settings.systemUsers.map((u) => (
                <div key={u.id} className="py-2 flex items-center justify-between text-body-sm">
                  <div>
                    <p className="font-label text-[#142320]">{u.name}</p>
                    <p className="text-[12px] text-[#667370]">{u.email} · {u.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        systemUsers: prev.systemUsers.map((x) =>
                          x.id === u.id ? { ...x, active: !x.active } : x
                        ),
                      }))
                    }
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-sm cursor-pointer ${
                      u.active ? 'bg-[#DCFCE7] text-[#003914]' : 'bg-[#FEE2E2] text-[#690005]'
                    }`}
                  >
                    {u.active ? 'Active' : 'Disabled'}
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={handleAddSystemUser} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="Name"
                className="px-2.5 py-1.5 rounded border border-[#E8E3D9] text-body-sm"
              />
              <input
                type="email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="Email"
                className="px-2.5 py-1.5 rounded border border-[#E8E3D9] text-body-sm"
              />
              <div className="flex gap-1">
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as ErpRole)}
                  className="flex-1 px-2 py-1.5 rounded border border-[#E8E3D9] text-body-sm"
                >
                  <option value="teacher">Teacher</option>
                  <option value="finance">Finance</option>
                  <option value="admin">Admin</option>
                </select>
                <button type="submit" className="px-3 py-1.5 rounded bg-[#0B3B36] text-white text-label-sm cursor-pointer">
                  Add
                </button>
              </div>
            </form>
          </section>

          <section className="lg:col-span-12 bg-white rounded-md border border-[#E8E3D9] p-5">
            <h2 className="font-headline text-headline-md text-[#0B3B36] mb-3 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#C9A227]" />
              <span>System Audit Log</span>
            </h2>
            <div className="divide-y divide-[#E8E3D9]">
              {auditLogs.slice(0, 10).map((log) => (
                <div key={log.id} className="py-2 flex items-center justify-between text-body-sm">
                  <div>
                    <span className="px-2 py-0.5 rounded bg-[#FAF8F4] border border-[#E8E3D9] font-label text-[11px] text-[#0B3B36] mr-2">
                      {log.module}
                    </span>
                    <span>{log.action}</span>
                  </div>
                  <span className="text-[#667370]">{log.actor} · {log.timestamp}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
