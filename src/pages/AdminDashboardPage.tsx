import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Megaphone,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { LANGUAGE_COPY } from '../data/seedData';
import { AppPage, toClassId } from '../types/erp';

type ChartRange = 'inflow' | 'outflow' | 'net';

export function AdminDashboardPage() {
  const {
    language,
    classes,
    students,
    applications,
    feeLedger,
    receipts,
    expenses,
    transactions,
    leaveRequests,
    gradebookSheets,
    attendanceRecords,
    postAnnouncement,
    setCurrentPage,
    setSelectedStudentId,
  } = useErp();

  const [chartRange, setChartRange] = useState<ChartRange>('inflow');
  const [announceOpen, setAnnounceOpen] = useState<boolean>(false);
  const [announceAudience, setAnnounceAudience] = useState<string>('All Parents & Guardians');
  const [announceClassId, setAnnounceClassId] = useState<string>('');
  const [announceTitle, setAnnounceTitle] = useState<string>('');
  const [announceMessage, setAnnounceMessage] = useState<string>('');

  const copy = LANGUAGE_COPY[language];
  const activeClasses = useMemo(() => classes.filter((c) => !c.archived), [classes]);

  const totalCollected = useMemo(
    () => feeLedger.reduce((sum, f) => sum + f.paidAmount, 0),
    [feeLedger]
  );
  const totalExpectedFees = useMemo(
    () => feeLedger.reduce((sum, f) => sum + f.totalFee, 0),
    [feeLedger]
  );
  const unpaidTotal = useMemo(
    () => feeLedger.reduce((sum, f) => sum + f.dueAmount, 0),
    [feeLedger]
  );
  const collectionPct = useMemo(
    () => (totalExpectedFees > 0 ? Math.round((totalCollected / totalExpectedFees) * 100) : 0),
    [totalCollected, totalExpectedFees]
  );

  // Live attendance average across all attendance records
  const attendanceStats = useMemo(() => {
    let totalMarks = 0;
    let presentCount = 0;
    let absentCount = 0;
    for (const rec of attendanceRecords) {
      for (const val of Object.values(rec.marks || {})) {
        if (!val) continue;
        totalMarks++;
        if (val === 'P') presentCount++;
        if (val === 'A') absentCount++;
      }
    }
    const pct = totalMarks > 0 ? Math.round((presentCount / totalMarks) * 1000) / 10 : null;
    return { totalMarks, presentCount, absentCount, pct };
  }, [attendanceRecords]);

  // Live gradebook submission rate
  const gradebookPct = useMemo(() => {
    if (gradebookSheets.length === 0) return 0;
    const submitted = gradebookSheets.filter((g) => g.stage !== 'Draft').length;
    return Math.round((submitted / gradebookSheets.length) * 100);
  }, [gradebookSheets]);

  // Composite pulse score computed strictly from real records
  const pulseScore = useMemo(() => {
    const parts: number[] = [];
    if (attendanceStats.pct !== null) parts.push(attendanceStats.pct);
    if (totalExpectedFees > 0) parts.push(collectionPct);
    if (gradebookSheets.length > 0) parts.push(gradebookPct);
    if (parts.length === 0) return 0;
    return Math.round(parts.reduce((a, b) => a + b, 0) / parts.length);
  }, [attendanceStats.pct, collectionPct, gradebookPct, gradebookSheets.length, totalExpectedFees]);

  const pendingApps = applications.filter((a) => a.status === 'New' || a.status === 'Under Review');
  const pendingSheets = gradebookSheets.filter((g) => g.stage === 'Review');
  const pendingExpenses = expenses.filter((e) => e.status === 'Pending');
  const pendingLeaves = leaveRequests.filter((l) => l.status === 'Pending');
  const overdueAccounts = feeLedger.filter((f) => f.dueAmount > 0);

  const pendingDecisionItems = useMemo(() => {
    const items: {
      id: string;
      title: string;
      subtitle: string;
      badge: string;
      target: AppPage;
    }[] = [];
    if (pendingApps.length > 0) {
      items.push({
        id: 'dec-adm',
        title: `${pendingApps.length} Application${pendingApps.length === 1 ? '' : 's'} Awaiting Review`,
        subtitle: pendingApps.slice(0, 2).map((a) => a.applicantName).join(', '),
        badge: 'Admissions',
        target: 'admissions',
      });
    }
    if (pendingSheets.length > 0) {
      items.push({
        id: 'dec-gb',
        title: `${pendingSheets.length} Gradebook Sheet${pendingSheets.length === 1 ? '' : 's'} Pending Approval`,
        subtitle: pendingSheets.slice(0, 2).map((g) => `${g.className} · ${g.name}`).join(', '),
        badge: 'Academics',
        target: 'gradebook',
      });
    }
    if (pendingExpenses.length > 0) {
      const sum = pendingExpenses.reduce((s, e) => s + e.amount, 0);
      items.push({
        id: 'dec-exp',
        title: `${pendingExpenses.length} Expense Request${pendingExpenses.length === 1 ? '' : 's'} Pending`,
        subtitle: `Total pending: ETB ${sum.toLocaleString()}`,
        badge: 'Finance',
        target: 'expenses',
      });
    }
    if (pendingLeaves.length > 0) {
      items.push({
        id: 'dec-lv',
        title: `${pendingLeaves.length} Staff Leave Request${pendingLeaves.length === 1 ? '' : 's'} Pending`,
        subtitle: pendingLeaves.slice(0, 2).map((l) => l.staffName).join(', '),
        badge: 'Staff & HR',
        target: 'staff',
      });
    }
    if (overdueAccounts.length > 0) {
      items.push({
        id: 'dec-fee',
        title: `${overdueAccounts.length} Unpaid Fee Account${overdueAccounts.length === 1 ? '' : 's'}`,
        subtitle: `ETB ${unpaidTotal.toLocaleString()} outstanding`,
        badge: 'Fees',
        target: 'fees',
      });
    }
    return items;
  }, [overdueAccounts.length, pendingApps, pendingExpenses, pendingLeaves, pendingSheets, unpaidTotal]);

  // Live financial totals by recent transaction date / category
  const totalInflow = useMemo(
    () => transactions.filter((t) => t.type === 'Inflow').reduce((s, t) => s + t.amount, 0),
    [transactions]
  );
  const totalOutflow = useMemo(
    () => transactions.filter((t) => t.type === 'Outflow').reduce((s, t) => s + t.amount, 0),
    [transactions]
  );

  const txBars = useMemo(() => {
    const filtered =
      chartRange === 'inflow'
        ? transactions.filter((t) => t.type === 'Inflow')
        : chartRange === 'outflow'
        ? transactions.filter((t) => t.type === 'Outflow')
        : transactions;
    const byCat = new Map<string, number>();
    for (const tx of filtered) {
      const signed = chartRange === 'net' && tx.type === 'Outflow' ? -tx.amount : tx.amount;
      byCat.set(tx.category, (byCat.get(tx.category) || 0) + signed);
    }
    return Array.from(byCat.entries())
      .map(([label, value]) => ({ label, value }))
      .slice(0, 6);
  }, [chartRange, transactions]);

  const maxBarAbs = Math.max(1, ...txBars.map((b) => Math.abs(b.value)));

  // Live payment channel breakdown from actual receipts
  const channelMix = useMemo(() => {
    if (receipts.length === 0) return [];
    const counts = new Map<string, number>();
    let totalAmt = 0;
    for (const r of receipts) {
      const base = r.method.split(' (')[0] || r.method || 'Other';
      counts.set(base, (counts.get(base) || 0) + r.amount);
      totalAmt += r.amount;
    }
    const colors = ['#0B3B36', '#0F766E', '#C9A227', '#64748B'];
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([label, amount], idx) => ({
        label,
        amount,
        pct: totalAmt > 0 ? Math.round((amount / totalAmt) * 100) : 0,
        color: colors[idx % colors.length],
      }));
  }, [receipts]);

  // Live class leaderboard from actual classes, students, and grade sheets
  const classSummary = useMemo(() => {
    return activeClasses
      .map((cls) => {
        const clsStudents = students.filter(
          (s) => s.status !== 'Withdrawn' && (s.classId || toClassId(s.grade)) === cls.id
        );
        const avgAtt =
          clsStudents.length > 0
            ? Math.round((clsStudents.reduce((s, x) => s + x.attendancePct, 0) / clsStudents.length) * 10) / 10
            : null;
        const avgScore =
          clsStudents.length > 0 && clsStudents.some((x) => x.averageScore > 0)
            ? Math.round((clsStudents.reduce((s, x) => s + x.averageScore, 0) / clsStudents.length) * 10) / 10
            : null;
        return {
          id: cls.id,
          cls: cls.name,
          teacher: cls.teacherName || 'Unassigned',
          count: clsStudents.length,
          avgAtt,
          avgScore,
        };
      })
      .sort((a, b) => (b.avgScore || 0) - (a.avgScore || 0))
      .slice(0, 6);
  }, [activeClasses, students]);

  const atRiskStudents = students.filter((s) => s.attendancePct < 90 || s.feeBalance > 0).slice(0, 6);
  const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const audMap: Record<string, { audience: 'all' | 'teachers' | 'students' | 'finance'; classId?: string }> = {
      'All Parents & Guardians': { audience: 'students' },
      'Specific Class Students': { audience: 'students', classId: announceClassId || undefined },
      'All Teaching Staff': { audience: 'teachers' },
      'Finance Office': { audience: 'finance' },
      'Everyone (School-Wide)': { audience: 'all' },
    };
    const cfg = audMap[announceAudience] || { audience: 'all' };
    const ok = await postAnnouncement({
      title: announceTitle,
      message: announceMessage,
      audience: cfg.audience,
      classId: cfg.classId,
    });
    if (ok) {
      setAnnounceTitle('');
      setAnnounceMessage('');
      setAnnounceOpen(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Executive Emerald Hero Banner */}
      <section className="rounded-lg bg-[#0B3B36] text-white p-6 lg:p-8 border border-[#134E48] shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#134E48] text-[#E6C96A] font-label text-label-sm w-fit">
              <Calendar className="w-3.5 h-3.5" />
              <span>{todayLabel} · Live Cloud Data</span>
            </div>
            <h1 className="font-headline text-2xl lg:text-3xl font-bold tracking-tight">
              {copy.dashboardTitle}
            </h1>
            <p className="font-body text-body-md text-white/80">
              Fatuga School Executive Command · Real-time Overview
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage('admissions')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#C9A227] text-[#0B3B36] font-label text-label-md hover:bg-[#E6C96A] cursor-pointer transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ New Admission</span>
            </button>
            <button
              type="button"
              onClick={() => setAnnounceOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#134E48] text-white border border-white/15 font-label text-label-md hover:bg-[#19615A] cursor-pointer transition-colors"
            >
              <Megaphone className="w-4 h-4 text-[#E6C96A]" />
              <span>Send Announcement</span>
            </button>
          </div>
        </div>

        {/* 4 Live Hero KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 pt-6 border-t border-white/15">
          <button
            type="button"
            onClick={() => setCurrentPage('students')}
            className="text-left p-4 rounded-md bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-white/75 text-label-md">
              <span>Students Enrolled</span>
              <Users className="w-4 h-4 text-[#E6C96A]" />
            </div>
            <p className="font-headline text-2xl font-bold tabular-nums mt-1">{students.length}</p>
            <p className="text-body-sm text-[#A7F3D0] mt-0.5">
              {students.filter((s) => s.status === 'Active').length} active across {activeClasses.length} classes
            </p>
          </button>

          <button
            type="button"
            onClick={() => setCurrentPage('attendance')}
            className="text-left p-4 rounded-md bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-white/75 text-label-md">
              <span>Attendance Rate</span>
              <ClipboardCheck className="w-4 h-4 text-[#E6C96A]" />
            </div>
            <p className="font-headline text-2xl font-bold tabular-nums mt-1">
              {attendanceStats.pct !== null ? `${attendanceStats.pct}%` : '—'}
            </p>
            <p className="text-body-sm text-[#A7F3D0] mt-0.5">
              {attendanceStats.totalMarks > 0
                ? `${attendanceStats.presentCount} present · ${attendanceStats.absentCount} absent`
                : 'No attendance marked yet'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setCurrentPage('fees')}
            className="text-left p-4 rounded-md bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-white/75 text-label-md">
              <span>Fees Collected</span>
              <Wallet className="w-4 h-4 text-[#E6C96A]" />
            </div>
            <p className="font-headline text-2xl font-bold tabular-nums mt-1">
              ETB {totalCollected.toLocaleString()}
            </p>
            <p className="text-body-sm text-[#FDE68A] mt-0.5">
              {totalExpectedFees > 0 ? `${collectionPct}% of ETB ${totalExpectedFees.toLocaleString()}` : 'No fees recorded yet'}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setCurrentPage('expenses')}
            className="text-left p-4 rounded-md bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-white/75 text-label-md">
              <span>Pending Approvals</span>
              <AlertCircle className="w-4 h-4 text-[#E6C96A]" />
            </div>
            <p className="font-headline text-2xl font-bold tabular-nums mt-1">
              {pendingDecisionItems.length} {pendingDecisionItems.length === 1 ? 'Item' : 'Items'}
            </p>
            <p className="text-body-sm text-white/80 mt-0.5">Admissions, Grades, Finance &amp; HR</p>
          </button>
        </div>
      </section>

      {/* Quick Actions Strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-md border border-[#E8E3D9] p-4">
        <span className="font-headline text-headline-sm text-[#0B3B36]">{copy.quickActions}</span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage('classes')}
            className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F1EDE4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            Manage Classes
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('students')}
            className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F1EDE4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            + Register Student
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('attendance')}
            className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F1EDE4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            Take Daily Attendance
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('fees')}
            className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F1EDE4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            + Record Fee Payment
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('accounts')}
            className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F1EDE4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            Manage Logins
          </button>
        </div>
      </section>

      {/* Main Grid: Decisions + School Pulse */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-[#0B3B36]">Needs Your Decision</h2>
              <p className="font-body text-body-sm text-[#667370]">
                Live action queue requiring administrator sign-off
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#7A5C0A] font-label text-label-sm">
              {pendingDecisionItems.length} Open
            </span>
          </div>

          {pendingDecisionItems.length === 0 ? (
            <div className="py-10 text-center text-[#667370] text-body-sm border border-dashed border-[#E8E3D9] rounded-md">
              All clear. No pending approvals right now.
            </div>
          ) : (
            <div className="divide-y divide-[#E8E3D9]">
              {pendingDecisionItems.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-[#FAF8F4] border border-[#E8E3D9] font-label text-label-sm text-[#0B3B36]">
                        {item.badge}
                      </span>
                      <p className="font-label text-label-lg text-[#142320] truncate">{item.title}</p>
                    </div>
                    <p className="font-body text-body-sm text-[#667370] mt-0.5 truncate">{item.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurrentPage(item.target)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#E8E3D9] hover:border-[#0B3B36] text-[#0B3B36] font-label text-label-md shrink-0 cursor-pointer"
                  >
                    <span>Review</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-[#0B3B36]">School Pulse Index</h2>
              <p className="font-body text-body-sm text-[#667370]">Live composite from your cloud records</p>
            </div>
            <span className="inline-flex items-center gap-1 text-[#0F766E] font-label text-label-sm">
              <TrendingUp className="w-4 h-4" />
              Live
            </span>
          </div>

          <div className="flex items-center justify-center py-2">
            <svg viewBox="0 0 220 130" className="w-56 h-32">
              <path
                d="M 25 110 A 85 85 0 0 1 195 110"
                fill="none"
                stroke="#E8E3D9"
                strokeWidth="16"
                strokeLinecap="round"
              />
              <path
                d="M 25 110 A 85 85 0 0 1 195 110"
                fill="none"
                stroke="#0B3B36"
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={`${Math.round((pulseScore / 100) * 267)} 267`}
              />
              <text x="110" y="92" textAnchor="middle" className="fill-[#0B3B36] font-headline text-3xl font-bold">
                {pulseScore}
              </text>
              <text x="110" y="114" textAnchor="middle" className="fill-[#667370] text-xs font-semibold">
                {pulseScore >= 85 ? 'EXCELLENT' : pulseScore >= 60 ? 'ON TRACK' : pulseScore > 0 ? 'STARTING' : 'NO DATA YET'} / 100
              </text>
            </svg>
          </div>

          <div className="flex flex-col gap-2.5">
            {[
              { label: 'Attendance Consistency', pct: attendanceStats.pct ?? 0, color: 'bg-[#0B3B36]' },
              { label: 'Fee Collection Rate', pct: collectionPct, color: 'bg-[#C9A227]' },
              { label: 'Gradebook Submission', pct: gradebookPct, color: 'bg-[#0F766E]' },
            ].map((bar) => (
              <div key={bar.label} className="flex flex-col gap-1">
                <div className="flex justify-between text-body-sm">
                  <span className="text-[#556360]">{bar.label}</span>
                  <span className="font-semibold tabular-nums text-[#142320]">{bar.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#FAF8F4] border border-[#E8E3D9] overflow-hidden">
                  <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${Math.min(100, bar.pct)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Live Financial Summary + Payment Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-[#0B3B36]">Financial Health (ETB)</h2>
              <p className="font-body text-body-sm text-[#667370]">
                Inflow: ETB {totalInflow.toLocaleString()} · Outflow: ETB {totalOutflow.toLocaleString()}
              </p>
            </div>
            <div className="inline-flex rounded border border-[#E8E3D9] bg-[#FAF8F4] p-0.5">
              {(['inflow', 'outflow', 'net'] as ChartRange[]).map((rng) => (
                <button
                  key={rng}
                  type="button"
                  onClick={() => setChartRange(rng)}
                  className={`px-3 py-1 rounded font-label text-label-sm capitalize cursor-pointer ${
                    chartRange === rng ? 'bg-[#0B3B36] text-white' : 'text-[#556360]'
                  }`}
                >
                  {rng}
                </button>
              ))}
            </div>
          </div>

          {txBars.length === 0 ? (
            <div className="py-12 text-center text-body-sm text-[#667370] border border-dashed border-[#E8E3D9] rounded-md">
              No financial transactions recorded yet. Record fee payments or expenses to populate this chart.
            </div>
          ) : (
            <div className="flex flex-col gap-3 pt-2">
              {txBars.map((bar) => (
                <div key={bar.label} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-body-sm">
                    <span className="font-label text-[#142320]">{bar.label}</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        bar.value < 0 ? 'text-[#DC2626]' : 'text-[#0B3B36]'
                      }`}
                    >
                      ETB {bar.value.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-3 rounded bg-[#FAF8F4] border border-[#E8E3D9] overflow-hidden">
                    <div
                      className={`h-full rounded ${bar.value < 0 ? 'bg-[#DC2626]' : 'bg-[#0B3B36]'}`}
                      style={{ width: `${Math.max(4, Math.round((Math.abs(bar.value) / maxBarAbs) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-4 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-md text-[#0B3B36]">Collection Channels</h2>
            <p className="font-body text-body-sm text-[#667370]">Live breakdown from issued receipts</p>
          </div>

          {channelMix.length === 0 ? (
            <div className="py-10 text-center text-body-sm text-[#667370] border border-dashed border-[#E8E3D9] rounded-md">
              No receipts issued yet.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {channelMix.map((ch) => (
                <div key={ch.label} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-body-sm">
                    <span className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: ch.color }} />
                      {ch.label}
                    </span>
                    <span className="font-semibold tabular-nums">{ch.pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[#FAF8F4] border border-[#E8E3D9] overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${ch.pct}%`, backgroundColor: ch.color }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Row: Class Summary + Follow-Up */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-[#0B3B36]">Class Overview</h2>
            <button
              type="button"
              onClick={() => setCurrentPage('classes')}
              className="font-label text-label-md text-[#0F766E] hover:underline cursor-pointer"
            >
              Manage Classes
            </button>
          </div>

          {classSummary.length === 0 ? (
            <p className="py-6 text-center text-body-sm text-[#667370]">
              No classes created yet. Add your first class on the Classes page.
            </p>
          ) : (
            <div className="divide-y divide-[#E8E3D9]">
              {classSummary.map((row, idx) => (
                <div key={row.id} className="py-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#F6EFE0] text-[#7A5C0A] font-label text-label-sm flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-label text-label-md text-[#142320]">{row.cls}</p>
                      <p className="font-body text-body-sm text-[#667370]">
                        Teacher: {row.teacher} · {row.count} students
                      </p>
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-label text-label-md text-[#0B3B36]">
                      {row.avgScore !== null ? `${row.avgScore}% Avg` : '—'}
                    </p>
                    <p className="font-body text-body-sm text-[#667370]">
                      {row.avgAtt !== null ? `${row.avgAtt}% Att` : '—'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-[#0B3B36]">Students Requiring Follow-Up</h2>
            <button
              type="button"
              onClick={() => setCurrentPage('students')}
              className="font-label text-label-md text-[#0F766E] hover:underline cursor-pointer"
            >
              View Directory
            </button>
          </div>

          {atRiskStudents.length === 0 ? (
            <p className="py-6 text-center text-body-sm text-[#667370]">
              No students flagged for attendance or fee follow-up.
            </p>
          ) : (
            <div className="divide-y divide-[#E8E3D9]">
              {atRiskStudents.map((stu) => (
                <div key={stu.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {stu.avatarUrl ? (
                      <img
                        src={stu.avatarUrl}
                        alt={stu.fullName}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-[#E8E3D9]"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[#FAF8F4] border border-[#E8E3D9] flex items-center justify-center font-label text-label-sm text-[#0B3B36]">
                        {stu.fullName
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </div>
                    )}
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStudentId(stu.id);
                          setCurrentPage('profile');
                        }}
                        className="font-label text-label-md text-[#142320] hover:text-[#0F766E] truncate block cursor-pointer"
                      >
                        {stu.fullName}
                      </button>
                      <p className="font-body text-body-sm text-[#667370]">
                        {stu.grade} · Att {stu.attendancePct}% · Balance ETB {stu.feeBalance.toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(stu.id);
                      setCurrentPage('profile');
                    }}
                    className="px-2.5 py-1 rounded border border-[#E8E3D9] hover:border-[#0B3B36] font-label text-label-sm text-[#0B3B36] cursor-pointer shrink-0"
                  >
                    Open Profile
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Send Announcement Modal */}
      {announceOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleSendAnnouncement(e)}
            className="w-full max-w-lg bg-white rounded-md border border-[#E8E3D9] shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center justify-between bg-[#FAF8F4]">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">Send School Announcement</h3>
              <button
                type="button"
                onClick={() => setAnnounceOpen(false)}
                className="text-[#667370] hover:text-[#0B3B36] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Target Audience</span>
                <select
                  value={announceAudience}
                  onChange={(e) => setAnnounceAudience(e.target.value)}
                  className="px-3 py-2 rounded border border-[#E8E3D9] bg-white text-body-md"
                >
                  <option>All Parents &amp; Guardians</option>
                  {activeClasses.length > 0 && <option>Specific Class Students</option>}
                  <option>All Teaching Staff</option>
                  <option>Finance Office</option>
                  <option>Everyone (School-Wide)</option>
                </select>
              </label>
              {announceAudience === 'Specific Class Students' && (
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Select Class</span>
                  <select
                    value={announceClassId || activeClasses[0]?.id || ''}
                    onChange={(e) => setAnnounceClassId(e.target.value)}
                    className="px-3 py-2 rounded border border-[#E8E3D9] bg-white text-body-md"
                  >
                    {activeClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Subject</span>
                <input
                  type="text"
                  required
                  value={announceTitle}
                  onChange={(e) => setAnnounceTitle(e.target.value)}
                  placeholder="Enter announcement title..."
                  className="px-3 py-2 rounded border border-[#E8E3D9] text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Message</span>
                <textarea
                  rows={4}
                  required
                  value={announceMessage}
                  onChange={(e) => setAnnounceMessage(e.target.value)}
                  placeholder="Write your announcement message..."
                  className="px-3 py-2 rounded border border-[#E8E3D9] text-body-md"
                />
              </label>
            </div>
            <div className="px-5 py-3 border-t border-[#E8E3D9] flex justify-end gap-2 bg-[#FAF8F4]">
              <button
                type="button"
                onClick={() => setAnnounceOpen(false)}
                className="px-4 py-2 rounded border border-[#E8E3D9] bg-white font-label text-label-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-[#E6C96A]" />
                <span>Send Broadcast</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
