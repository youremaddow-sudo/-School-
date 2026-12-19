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
import { HALIMA_PORTRAIT_URL, LANGUAGE_COPY } from '../data/seedData';
import { AppPage } from '../types/erp';

type ChartRange = 'weekly' | 'monthly' | 'yearly';

const FINANCIAL_SERIES: Record<
  ChartRange,
  { labels: string[]; collected: number[]; expenses: number[] }
> = {
  weekly: {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    collected: [185000, 240000, 198000, 312000, 275000, 140000],
    expenses: [92000, 110000, 84000, 134000, 128000, 56000],
  },
  monthly: {
    labels: ['Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit'],
    collected: [1420000, 1680000, 2110000, 2840500, 2490000, 2650000],
    expenses: [890000, 940000, 1120000, 1390000, 1180000, 1240000],
  },
  yearly: {
    labels: ['2022', '2023', '2024', '2025', '2026', '2027P'],
    collected: [6200000, 7450000, 8820000, 10200000, 11840000, 13100000],
    expenses: [4900000, 5600000, 6100000, 7250000, 8100000, 8650000],
  },
};

export function AdminDashboardPage() {
  const {
    language,
    students,
    applications,
    feeLedger,
    expenses,
    leaveRequests,
    gradebookSheets,
    postAnnouncement,
    setCurrentPage,
    setSelectedStudentId,
    showToast,
    addAuditLog,
  } = useErp();

  const [chartRange, setChartRange] = useState<ChartRange>('monthly');
  const [hoverIdx, setHoverIdx] = useState<number | null>(3);
  const [announceOpen, setAnnounceOpen] = useState<boolean>(false);
  const [announceAudience, setAnnounceAudience] = useState<string>('All Parents & Guardians');
  const [announceTitle, setAnnounceTitle] = useState<string>('Term 2 Mid-Term Reports & Fee Reminder');
  const [announceMessage, setAnnounceMessage] = useState<string>(
    'Assalamu Alaikum / Dear Families, Term 2 mid-term marks are now published on the parent portal. Please settle any remaining balance before 25 Dec.'
  );

  const copy = LANGUAGE_COPY[language];

  const totalCollected = useMemo(
    () => 2831050 + feeLedger.reduce((sum, f) => sum + f.paidAmount, 0),
    [feeLedger]
  );
  const unpaidTotal = useMemo(
    () => feeLedger.reduce((sum, f) => sum + f.dueAmount, 0) + 305550,
    [feeLedger]
  );

  const pendingDecisionItems: {
    id: string;
    title: string;
    subtitle: string;
    badge: string;
    target: AppPage;
  }[] = [
    {
      id: 'dec-adm',
      title: `${applications.filter((a) => a.status === 'New' || a.status === 'Under Review').length} Applications Awaiting Review`,
      subtitle: 'Nasra Ahmed (89/100) & Bilal Hassan ready for placement decision',
      badge: 'Admissions',
      target: 'admissions',
    },
    {
      id: 'dec-gb',
      title: `${gradebookSheets.filter((g) => g.stage === 'Review').length} Gradebook Sheet Pending Principal Approval`,
      subtitle: 'Grade 8-B Term 2 Mid-Term submitted for publishing',
      badge: 'Academics',
      target: 'gradebook',
    },
    {
      id: 'dec-exp',
      title: `${expenses.filter((e) => e.status === 'Pending').length} Expense Request Pending Approval`,
      subtitle: 'Backup Generator Alternator Service · ETB 14,500',
      badge: 'Finance',
      target: 'expenses',
    },
    {
      id: 'dec-lv',
      title: `${leaveRequests.filter((l) => l.status === 'Pending').length} Staff Leave Requests Pending`,
      subtitle: 'Kebede Tadesse & Amina Farah need substitute coverage',
      badge: 'Staff & HR',
      target: 'staff',
    },
    {
      id: 'dec-fee',
      title: '64 Unpaid Fee Accounts Overdue',
      subtitle: `ETB ${unpaidTotal.toLocaleString()} outstanding across Grades 7–12`,
      badge: 'Fees',
      target: 'fees',
    },
  ];

  const series = FINANCIAL_SERIES[chartRange];
  const maxVal = Math.max(...series.collected) * 1.1;
  const chartW = 540;
  const chartH = 190;
  const padX = 24;
  const padY = 20;

  const toCoords = (vals: number[]) =>
    vals.map((v, i) => {
      const x = padX + (i * (chartW - padX * 2)) / (vals.length - 1);
      const y = chartH - padY - ((v / maxVal) * (chartH - padY * 2));
      return { x, y, v };
    });

  const colPoints = toCoords(series.collected);
  const expPoints = toCoords(series.expenses);
  const colPath = colPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const expPath = expPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${colPath} L ${colPoints[colPoints.length - 1].x} ${chartH - padY} L ${colPoints[0].x} ${chartH - padY} Z`;

  const atRiskStudents = students.filter((s) => s.attendancePct < 90 || s.feeBalance > 3000);

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const audMap: Record<string, { audience: 'all' | 'teachers' | 'students' | 'finance'; classId?: string }> = {
      'All Parents & Guardians': { audience: 'students' },
      'Grade 10-A Students': { audience: 'students', classId: 'grade-10-a' },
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
              <span>17 Dec 2026 · 08 Tahsas 2019 EC · Term 2</span>
            </div>
            <h1 className="font-headline text-2xl lg:text-3xl font-bold tracking-tight">
              {copy.dashboardTitle}
            </h1>
            <p className="font-body text-body-md text-white/80">
              Fatuga School Executive Command · Jigjiga Campus Overview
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

        {/* 4 Hero KPIs */}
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
            <p className="font-headline text-2xl font-bold tabular-nums mt-1">{1420 + students.length}</p>
            <p className="text-body-sm text-[#A7F3D0] mt-0.5">+18 this term · 98.4% active</p>
          </button>

          <button
            type="button"
            onClick={() => setCurrentPage('attendance')}
            className="text-left p-4 rounded-md bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-white/75 text-label-md">
              <span>Today&apos;s Attendance</span>
              <ClipboardCheck className="w-4 h-4 text-[#E6C96A]" />
            </div>
            <p className="font-headline text-2xl font-bold tabular-nums mt-1">94.6%</p>
            <p className="text-body-sm text-[#A7F3D0] mt-0.5">1,351 present · 48 absent</p>
          </button>

          <button
            type="button"
            onClick={() => setCurrentPage('fees')}
            className="text-left p-4 rounded-md bg-white/10 hover:bg-white/15 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-white/75 text-label-md">
              <span>Collected Term 2</span>
              <Wallet className="w-4 h-4 text-[#E6C96A]" />
            </div>
            <p className="font-headline text-2xl font-bold tabular-nums mt-1">
              ETB {totalCollected.toLocaleString()}
            </p>
            <p className="text-body-sm text-[#FDE68A] mt-0.5">89.9% of target collected</p>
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
              {pendingDecisionItems.length} Items
            </p>
            <p className="text-body-sm text-white/80 mt-0.5">Admissions, Payroll &amp; Leave</p>
          </button>
        </div>
      </section>

      {/* Quick Actions Strip */}
      <section className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-md border border-[#E8E3D9] p-4">
        <span className="font-headline text-headline-sm text-[#0B3B36]">{copy.quickActions}</span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage('fees')}
            className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F1EDE4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            + Record Fee Payment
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
            onClick={() => setCurrentPage('gradebook')}
            className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F1EDE4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            Review Gradebooks
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('expenses')}
            className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F1EDE4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            Daily Cashier Closing
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('accounts')}
            className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] hover:bg-[#F1EDE4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            Print Login Cards
          </button>
        </div>
      </section>

      {/* Main Grid: Decisions + School Pulse */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Needs Your Decision */}
        <section className="lg:col-span-7 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-[#0B3B36]">Needs Your Decision</h2>
              <p className="font-body text-body-sm text-[#667370]">
                Priority action queue requiring director or bursar sign-off
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#7A5C0A] font-label text-label-sm">
              {pendingDecisionItems.length} Open
            </span>
          </div>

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
        </section>

        {/* School Pulse SVG Gauge */}
        <section className="lg:col-span-5 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-headline-md text-[#0B3B36]">School Pulse Index</h2>
              <p className="font-body text-body-sm text-[#667370]">Composite operational health score</p>
            </div>
            <span className="inline-flex items-center gap-1 text-[#16A34A] font-label text-label-sm">
              <TrendingUp className="w-4 h-4" />
              +3.2 pts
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
                d="M 25 110 A 85 85 0 0 1 182 72"
                fill="none"
                stroke="#0B3B36"
                strokeWidth="16"
                strokeLinecap="round"
                className="animate-draw"
              />
              <text x="110" y="92" textAnchor="middle" className="fill-[#0B3B36] font-headline text-3xl font-bold">
                91
              </text>
              <text x="110" y="114" textAnchor="middle" className="fill-[#667370] text-xs font-semibold">
                EXCELLENT / 100
              </text>
            </svg>
          </div>

          <div className="flex flex-col gap-2.5">
            {[
              { label: 'Attendance Consistency', pct: 95, color: 'bg-[#0B3B36]' },
              { label: 'Fee Collection Rate', pct: 90, color: 'bg-[#C9A227]' },
              { label: 'Gradebook Submission', pct: 88, color: 'bg-[#0F766E]' },
            ].map((bar) => (
              <div key={bar.label} className="flex flex-col gap-1">
                <div className="flex justify-between text-body-sm">
                  <span className="text-[#556360]">{bar.label}</span>
                  <span className="font-semibold tabular-nums text-[#142320]">{bar.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[#FAF8F4] border border-[#E8E3D9] overflow-hidden">
                  <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${bar.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Financial Health SVG Chart + Tuition Collection Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-[#0B3B36]">Financial Health (ETB)</h2>
              <p className="font-body text-body-sm text-[#667370]">Tuition inflow vs operating disbursements</p>
            </div>
            <div className="inline-flex rounded border border-[#E8E3D9] bg-[#FAF8F4] p-0.5">
              {(['weekly', 'monthly', 'yearly'] as ChartRange[]).map((rng) => (
                <button
                  key={rng}
                  type="button"
                  onClick={() => {
                    setChartRange(rng);
                    setHoverIdx(3);
                  }}
                  className={`px-3 py-1 rounded font-label text-label-sm capitalize cursor-pointer ${
                    chartRange === rng ? 'bg-[#0B3B36] text-white' : 'text-[#556360]'
                  }`}
                >
                  {rng}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-52 overflow-visible">
              <defs>
                <linearGradient id="dashAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0B3B36" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#0B3B36" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[0.25, 0.5, 0.75].map((ratio) => (
                <line
                  key={ratio}
                  x1={padX}
                  x2={chartW - padX}
                  y1={padY + ratio * (chartH - padY * 2)}
                  y2={padY + ratio * (chartH - padY * 2)}
                  stroke="#E8E3D9"
                  strokeDasharray="4 4"
                />
              ))}
              <path d={areaPath} fill="url(#dashAreaGrad)" />
              <path d={colPath} fill="none" stroke="#0B3B36" strokeWidth="3" className="animate-draw" />
              <path d={expPath} fill="none" stroke="#C9A227" strokeWidth="2.5" strokeDasharray="5 4" />
              {colPoints.map((pt, idx) => (
                <g key={series.labels[idx]}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoverIdx === idx ? 6 : 4}
                    fill={hoverIdx === idx ? '#C9A227' : '#0B3B36'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverIdx(idx)}
                  />
                  <text
                    x={pt.x}
                    y={chartH - 3}
                    textAnchor="middle"
                    className="fill-[#667370] text-[11px]"
                  >
                    {series.labels[idx]}
                  </text>
                </g>
              ))}
            </svg>
            {hoverIdx !== null && series.collected[hoverIdx] !== undefined && (
              <div className="mt-2 px-3 py-2 rounded bg-[#FAF8F4] border border-[#E8E3D9] flex flex-wrap items-center justify-between gap-4 text-body-sm">
                <span className="font-label text-[#0B3B36]">{series.labels[hoverIdx]} Summary</span>
                <div className="flex items-center gap-4 tabular-nums">
                  <span className="text-[#0B3B36] font-semibold">
                    Collected: ETB {series.collected[hoverIdx].toLocaleString()}
                  </span>
                  <span className="text-[#7A5C0A] font-semibold">
                    Expenses: ETB {series.expenses[hoverIdx].toLocaleString()}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Tuition Collection Mix */}
        <section className="lg:col-span-4 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-md text-[#0B3B36]">Collection Channels</h2>
            <p className="font-body text-body-sm text-[#667370]">Payment channel breakdown (Term 2)</p>
          </div>
          <div className="flex items-center justify-center">
            <svg viewBox="0 0 160 160" className="w-40 h-40">
              <circle cx="80" cy="80" r="56" fill="none" stroke="#E8E3D9" strokeWidth="22" />
              <circle
                cx="80"
                cy="80"
                r="56"
                fill="none"
                stroke="#0B3B36"
                strokeWidth="22"
                strokeDasharray="169 352"
                transform="rotate(-90 80 80)"
              />
              <circle
                cx="80"
                cy="80"
                r="56"
                fill="none"
                stroke="#0F766E"
                strokeWidth="22"
                strokeDasharray="120 352"
                strokeDashoffset="-169"
                transform="rotate(-90 80 80)"
              />
              <circle
                cx="80"
                cy="80"
                r="56"
                fill="none"
                stroke="#C9A227"
                strokeWidth="22"
                strokeDasharray="63 352"
                strokeDashoffset="-289"
                transform="rotate(-90 80 80)"
              />
              <text x="80" y="77" textAnchor="middle" className="fill-[#0B3B36] font-headline text-lg font-bold">
                89.9%
              </text>
              <text x="80" y="95" textAnchor="middle" className="fill-[#667370] text-[10px]">
                COLLECTED
              </text>
            </svg>
          </div>
          <div className="flex flex-col gap-2 text-body-sm">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#0B3B36]" />Telebirr Mobile Money</span>
              <span className="font-semibold tabular-nums">48%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#0F766E]" />CBE Bank Transfer</span>
              <span className="font-semibold tabular-nums">34%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-[#C9A227]" />School Cash Drawer</span>
              <span className="font-semibold tabular-nums">18%</span>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: Class Leaderboard + At-Risk Students */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-[#0B3B36]">Class Leaderboard</h2>
            <button
              type="button"
              onClick={() => setCurrentPage('gradebook')}
              className="font-label text-label-md text-[#0F766E] hover:underline cursor-pointer"
            >
              Open Gradebook
            </button>
          </div>
          <div className="divide-y divide-[#E8E3D9]">
            {[
              { cls: 'Grade 10-A', teacher: 'Selamawit K.', avg: '89.1%', att: '96.4%' },
              { cls: 'Grade 11-A', teacher: 'Yusuf Hassan', avg: '87.8%', att: '95.8%' },
              { cls: 'Grade 8-B', teacher: 'Amina Farah', avg: '84.2%', att: '94.1%' },
              { cls: 'Grade 9-A', teacher: 'Mohamed Ali', avg: '81.6%', att: '92.0%' },
            ].map((row, idx) => (
              <div key={row.cls} className="py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#F6EFE0] text-[#7A5C0A] font-label text-label-sm flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="font-label text-label-md text-[#142320]">{row.cls}</p>
                    <p className="font-body text-body-sm text-[#667370]">Homeroom: {row.teacher}</p>
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-label text-label-md text-[#0B3B36]">{row.avg} Avg</p>
                  <p className="font-body text-body-sm text-[#667370]">{row.att} Attendance</p>
                </div>
              </div>
            ))}
          </div>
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
          <div className="divide-y divide-[#E8E3D9]">
            {atRiskStudents.map((stu) => (
              <div key={stu.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {stu.avatarUrl ? (
                    <img
                      src={HALIMA_PORTRAIT_URL}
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
        </section>
      </div>

      {/* Send Announcement Modal */}
      {announceOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSendAnnouncement}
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
                  <option>Grade 10-A Students</option>
                  <option>All Teaching Staff</option>
                  <option>Finance Office</option>
                  <option>Everyone (School-Wide)</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Subject</span>
                <input
                  type="text"
                  required
                  value={announceTitle}
                  onChange={(e) => setAnnounceTitle(e.target.value)}
                  className="px-3 py-2 rounded border border-[#E8E3D9] text-body-md"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Message (Portal + SMS)</span>
                <textarea
                  rows={4}
                  required
                  value={announceMessage}
                  onChange={(e) => setAnnounceMessage(e.target.value)}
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
