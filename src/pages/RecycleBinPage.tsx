import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  GraduationCap,
  RotateCcw,
  ShieldCheck,
  Table2,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';

type BinCategory = 'all' | 'students' | 'staff' | 'classes' | 'sheets' | 'payments';

interface BinEntry {
  id: string;
  category: Exclude<BinCategory, 'all'>;
  categoryLabel: string;
  title: string;
  subtitle: string;
  deletedAt: string;
  deletedBy: string;
  onRestore: () => Promise<{ ok: boolean; error?: string }>;
  onDeleteForever: () => Promise<{ ok: boolean; error?: string }>;
}

const CATEGORY_STYLE: Record<Exclude<BinCategory, 'all'>, string> = {
  students: 'bg-[#ECFDF5] text-[#0B3B36] border-[#0B3B36]/20',
  staff: 'bg-[#FEF3C7] text-[#7A5C0A] border-[#C9A227]/30',
  classes: 'bg-[#E0F2FE] text-[#003351] border-[#0369A1]/20',
  sheets: 'bg-[#F3E8FF] text-[#581C87] border-[#7E22CE]/20',
  payments: 'bg-[#FEE2E2] text-[#7F1D1D] border-[#DC2626]/20',
};

export function RecycleBinPage() {
  const {
    role,
    deletedStudents,
    deletedStaff,
    deletedClasses,
    deletedGradeSheets,
    deletedPayments,
    restoreStudent,
    permanentlyDeleteStudent,
    restoreStaff,
    permanentlyDeleteStaff,
    restoreClass,
    permanentlyDeleteClass,
    restoreGradeSheet,
    permanentlyDeleteGradeSheet,
    restorePayment,
    permanentlyDeletePayment,
  } = useErp();

  const [tab, setTab] = useState<BinCategory>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<BinEntry | null>(null);

  const allEntries = useMemo<BinEntry[]>(() => {
    const items: BinEntry[] = [
      ...deletedStudents.map((s) => ({
        id: `stu:${s.id}`,
        category: 'students' as const,
        categoryLabel: 'Student',
        title: s.fullName,
        subtitle: `${s.studentCode} · ${s.grade}`,
        deletedAt: s.deletedAt || '—',
        deletedBy: s.deletedBy || '—',
        onRestore: () => restoreStudent(s.id),
        onDeleteForever: () => permanentlyDeleteStudent(s.id),
      })),
      ...deletedStaff.map((t) => ({
        id: `stf:${t.id}`,
        category: 'staff' as const,
        categoryLabel: 'Teacher / Staff',
        title: t.fullName,
        subtitle: `${t.staffCode} · ${t.role}`,
        deletedAt: t.deletedAt || '—',
        deletedBy: t.deletedBy || '—',
        onRestore: () => restoreStaff(t.id),
        onDeleteForever: () => permanentlyDeleteStaff(t.id),
      })),
      ...deletedClasses.map((c) => ({
        id: `cls:${c.id}`,
        category: 'classes' as const,
        categoryLabel: 'Class',
        title: c.name,
        subtitle: `${c.levelType} · ${c.shift} Shift`,
        deletedAt: c.deletedAt || '—',
        deletedBy: c.deletedBy || '—',
        onRestore: () => restoreClass(c.id),
        onDeleteForever: () => permanentlyDeleteClass(c.id),
      })),
      ...deletedGradeSheets.map((g) => ({
        id: `gb:${g.id}`,
        category: 'sheets' as const,
        categoryLabel: 'Grade Sheet',
        title: g.name,
        subtitle: `${g.className} · ${g.term}`,
        deletedAt: g.deletedAt || '—',
        deletedBy: g.deletedBy || '—',
        onRestore: () => restoreGradeSheet(g.id),
        onDeleteForever: () => permanentlyDeleteGradeSheet(g.id),
      })),
      ...deletedPayments.map((p) => ({
        id: `pay:${p.id}`,
        category: 'payments' as const,
        categoryLabel: 'Payment',
        title: `${p.receiptNo} · ${p.studentName}`,
        subtitle: `ETB ${p.amount.toLocaleString()} · ${p.method}`,
        deletedAt: p.deletedAt || '—',
        deletedBy: p.deletedBy || '—',
        onRestore: () => restorePayment(p.id),
        onDeleteForever: () => permanentlyDeletePayment(p.id),
      })),
    ];
    return items;
  }, [
    deletedClasses,
    deletedGradeSheets,
    deletedPayments,
    deletedStaff,
    deletedStudents,
    permanentlyDeleteClass,
    permanentlyDeleteGradeSheet,
    permanentlyDeletePayment,
    permanentlyDeleteStaff,
    permanentlyDeleteStudent,
    restoreClass,
    restoreGradeSheet,
    restorePayment,
    restoreStaff,
    restoreStudent,
  ]);

  const filtered = useMemo(() => {
    if (tab === 'all') return allEntries;
    return allEntries.filter((e) => e.category === tab);
  }, [allEntries, tab]);

  if (role !== 'admin') {
    return (
      <div className="rounded-md border border-[#FEE2E2] bg-[#FEE2E2]/50 p-10 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-[#DC2626]" />
        <h2 className="mt-3 font-headline text-headline-md text-[#7F1D1D]">Admin Access Only</h2>
        <p className="mt-1 font-body text-body-sm text-[#7F1D1D]">
          Only the School Admin can restore or permanently delete records from the Recycle Bin.
        </p>
      </div>
    );
  }

  const tabs: { id: BinCategory; label: string; count: number; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'all', label: 'All Deleted', count: allEntries.length, icon: Trash2 },
    { id: 'students', label: 'Students', count: deletedStudents.length, icon: GraduationCap },
    { id: 'staff', label: 'Teachers & Staff', count: deletedStaff.length, icon: Briefcase },
    { id: 'classes', label: 'Classes', count: deletedClasses.length, icon: BookOpen },
    { id: 'sheets', label: 'Grade Sheets', count: deletedGradeSheets.length, icon: Table2 },
    { id: 'payments', label: 'Payments', count: deletedPayments.length, icon: Wallet },
  ];

  const handleRestore = async (entry: BinEntry) => {
    setBusyId(entry.id);
    try {
      await entry.onRestore();
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDeleteForever = async () => {
    if (!confirmTarget) return;
    setBusyId(confirmTarget.id);
    try {
      await confirmTarget.onDeleteForever();
      setConfirmTarget(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-headline text-2xl font-bold tracking-tight text-[#0B3B36]">
              Recycle Bin
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0B3B36] text-[#E6C96A] font-label text-label-sm">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Only
            </span>
          </div>
          <p className="font-body text-body-sm text-[#667370]">
            Deleted students, teachers, classes, grade sheets, and payments are kept safely here so you can restore them anytime.
          </p>
        </div>

        <div className="px-4 py-2 rounded-md border border-[#E8E3D9] bg-white text-right">
          <p className="font-label text-label-sm text-[#667370]">Total in Bin</p>
          <p className="font-headline text-xl font-bold text-[#0B3B36] tabular-nums">{allEntries.length}</p>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="bg-white rounded-md border border-[#E8E3D9] shadow-sm overflow-hidden">
        <div className="px-5 pt-4 border-b border-[#E8E3D9] flex items-center gap-5 overflow-x-auto bg-[#FAF8F4]/60">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`pb-3 border-b-2 font-headline text-headline-sm cursor-pointer flex items-center gap-2 whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#0B3B36] text-[#0B3B36]'
                    : 'border-transparent text-[#667370] hover:text-[#0B3B36]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full font-label text-label-sm tabular-nums ${
                    active ? 'bg-[#0B3B36] text-[#E6C96A]' : 'bg-[#F6EFE0] text-[#7A5C0A]'
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
              <tr>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Record</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Type</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Deleted At</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Deleted By</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3D9]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center">
                    <Trash2 className="mx-auto h-8 w-8 text-[#0B3B36]/25" />
                    <p className="mt-2 font-label text-label-md text-[#0B3B36]">Recycle Bin is empty</p>
                    <p className="mt-0.5 font-body text-body-sm text-[#667370]">
                      Records deleted from Classes, Students, Staff, Gradebook, or Fees will appear here for recovery.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => {
                  const busy = busyId === entry.id;
                  return (
                    <tr key={entry.id} className="hover:bg-[#FAF8F4]/70">
                      <td className="px-4 py-3">
                        <p className="font-label text-label-md text-[#142320]">{entry.title}</p>
                        <p className="text-[12px] text-[#667370]">{entry.subtitle}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full border font-label text-label-sm ${CATEGORY_STYLE[entry.category]}`}
                        >
                          {entry.categoryLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px] text-[#556360]">{entry.deletedAt}</td>
                      <td className="px-4 py-3 text-body-sm text-[#556360]">{entry.deletedBy}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRestore(entry)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B3B36] hover:bg-[#134E48] text-white font-label text-label-sm disabled:opacity-60 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-[#E6C96A]" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmTarget(entry)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#FEE2E2] bg-white hover:bg-[#FEE2E2]/50 text-[#DC2626] font-label text-label-sm disabled:opacity-60 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete Forever</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Permanent Delete Confirmation Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center justify-between bg-[#FEE2E2]/40">
              <h3 className="font-headline text-headline-md text-[#7F1D1D] flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-[#DC2626]" />
                <span>Delete Permanently?</span>
              </h3>
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="text-[#667370] hover:text-[#142320] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-3 text-body-sm text-[#556360]">
              <p>
                You are about to permanently remove <strong className="text-[#142320]">{confirmTarget.title}</strong> ({confirmTarget.categoryLabel}) from Fatuga School.
              </p>
              <p className="text-[#DC2626] font-medium">
                This action cannot be undone and the record cannot be restored later.
              </p>
            </div>
            <div className="px-5 py-3 border-t border-[#E8E3D9] bg-[#FAF8F4] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="px-4 py-2 rounded border border-[#E8E3D9] bg-white font-label text-label-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === confirmTarget.id}
                onClick={() => void handleConfirmDeleteForever()}
                className="px-4 py-2 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white font-label text-label-md disabled:opacity-60 cursor-pointer"
              >
                {busyId === confirmTarget.id ? 'Deleting...' : 'Delete Forever'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
