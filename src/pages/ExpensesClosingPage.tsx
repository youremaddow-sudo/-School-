import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Lock,
  MessageSquare,
  Plus,
  Printer,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { ExpenseItem } from '../types/erp';

export function ExpensesClosingPage() {
  const {
    openingCashBalance,
    availableCashBalance,
    salaries,
    paySalary,
    payAllPendingSalaries,
    expenses,
    createExpense,
    approveExpense,
    transactions,
    cashierClosedToday,
    closeCashierRegister,
    feeLedger,
    showToast,
  } = useErp();

  const [periodView, setPeriodView] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [workspaceTab, setWorkspaceTab] = useState<'salaries' | 'spending' | 'breakdown'>('salaries');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedClassBreakdown, setSelectedClassBreakdown] = useState<string>('Grade 10-A');

  const [payAllModalOpen, setPayAllModalOpen] = useState(false);
  const [newExpOpen, setNewExpOpen] = useState(false);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseItem['category']>('Utilities');
  const [expVendor, setExpVendor] = useState('');
  const [expAmount, setExpAmount] = useState('5000');
  const [expMethod, setExpMethod] = useState('Cash');

  const [countedCash, setCountedCash] = useState(String(availableCashBalance));
  const [closingNote, setClosingNote] = useState('Drawer balanced and sealed');

  const totals = useMemo(() => {
    const moneyIn = transactions.filter((t) => t.type === 'Inflow').reduce((s, t) => s + t.amount, 0);
    const salariesPaid = salaries.filter((s) => s.status === 'Paid').reduce((s, x) => s + x.netSalary, 0);
    const otherSpending = expenses.filter((e) => e.status === 'Approved').reduce((s, x) => s + x.amount, 0);
    const pendingSalaries = salaries.filter((s) => s.status === 'Pending');
    const pendingSalTotal = pendingSalaries.reduce((s, x) => s + x.netSalary, 0);
    return { moneyIn, salariesPaid, otherSpending, pendingSalaries, pendingSalTotal };
  }, [expenses, salaries, transactions]);

  const filteredExpenses = useMemo(() => {
    if (categoryFilter === 'All') return expenses;
    return expenses.filter((e) => e.category === categoryFilter);
  }, [categoryFilter, expenses]);

  const classFeeRows = useMemo(() => {
    return feeLedger.filter((f) => f.grade === selectedClassBreakdown);
  }, [feeLedger, selectedClassBreakdown]);

  const categorySummary = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions.filter((t) => t.type === 'Outflow')) {
      map.set(tx.category, (map.get(tx.category) || 0) + tx.amount);
    }
    return Array.from(map.entries());
  }, [transactions]);

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expTitle.trim() || !amt) return;
    createExpense({
      title: expTitle.trim(),
      category: expCategory,
      vendor: expVendor.trim() || 'Local Supplier',
      amount: amt,
      date: '17 Dec 2026',
      method: expMethod,
      requestedBy: 'Bursar Desk',
    });
    setExpTitle('');
    setExpVendor('');
    setNewExpOpen(false);
  };

  const handleExportCsv = () => {
    const csv = [
      ['Date', 'Description', 'Category', 'Type', 'Amount (ETB)', 'Method', 'Reference'].join(','),
      ...transactions.map((t) =>
        [t.date, `"${t.description}"`, t.category, t.type, t.amount, t.method, t.reference].join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fatuga-cash-ledger.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported cash transaction ledger.');
  };

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-[#0B3B36]">10. Expenses &amp; Cashier Closing</h1>
          <p className="font-body text-body-md text-[#667370]">
            Real-time ETB cash ledger, payroll &amp; expense approvals, and end-of-day register reconciliation
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="inline-flex rounded border border-[#E8E3D9] bg-white p-0.5">
            {(['weekly', 'monthly', 'yearly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriodView(p)}
                className={`px-3 py-1 rounded font-label text-label-sm capitalize cursor-pointer ${
                  periodView === p ? 'bg-[#0B3B36] text-white' : 'text-[#556360]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Excel / CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#E6C96A]" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* 4 School Cash & Balance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Opening Cash Balance</p>
          <p className="font-headline text-2xl font-bold text-[#142320] tabular-nums mt-1">
            ETB {openingCashBalance.toLocaleString()}
          </p>
          <p className="text-body-sm text-[#667370] mt-0.5">Vault + CBE Operating</p>
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">+ Money In ({periodView})</p>
          <p className="font-headline text-2xl font-bold text-[#16A34A] tabular-nums mt-1">
            +ETB {totals.moneyIn.toLocaleString()}
          </p>
          <p className="text-body-sm text-[#16A34A] mt-0.5">Fee receipts synced live</p>
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">- Salaries &amp; Spending</p>
          <p className="font-headline text-2xl font-bold text-[#DC2626] tabular-nums mt-1">
            -ETB {(totals.salariesPaid + totals.otherSpending).toLocaleString()}
          </p>
          <p className="text-body-sm text-[#667370] mt-0.5">
            Sal {totals.salariesPaid.toLocaleString()} · Exp {totals.otherSpending.toLocaleString()}
          </p>
        </div>
        <div className="bg-[#0B3B36] text-white rounded-md border border-[#0B3B36] p-4">
          <p className="font-label text-label-sm text-[#E6C96A]">Available Cash Balance</p>
          <p className="font-headline text-2xl font-bold tabular-nums mt-1">
            ETB {availableCashBalance.toLocaleString()}
          </p>
          <p className="text-body-sm text-white/80 mt-0.5">Live balance guard active</p>
        </div>
      </div>

      {/* Charts Row: Income vs Expenses + Class Collection % */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-md border border-[#E8E3D9] p-5">
          <h2 className="font-headline text-headline-md text-[#0B3B36] mb-3">Income vs Expenses Trend</h2>
          <svg viewBox="0 0 500 140" className="w-full h-36">
            <path d="M 20 110 L 110 85 L 200 72 L 290 50 L 380 42 L 470 28" fill="none" stroke="#0B3B36" strokeWidth="3" />
            <path d="M 20 120 L 110 108 L 200 98 L 290 92 L 380 86 L 470 78" fill="none" stroke="#C9A227" strokeWidth="2.5" strokeDasharray="4 4" />
            {['W1', 'W2', 'W3', 'W4', 'W5', 'W6'].map((lbl, i) => (
              <text key={lbl} x={20 + i * 90} y={135} textAnchor="middle" className="fill-[#667370] text-[11px]">
                {lbl}
              </text>
            ))}
          </svg>
        </section>

        <section className="lg:col-span-5 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-3">
          <h2 className="font-headline text-headline-md text-[#0B3B36]">Class Collection % (Click to Inspect)</h2>
          {[
            { cls: 'Grade 10-A', pct: 92 },
            { cls: 'Grade 11-A', pct: 96 },
            { cls: 'Grade 8-B', pct: 78 },
            { cls: 'Grade 9-A', pct: 84 },
          ].map((row) => (
            <button
              key={row.cls}
              type="button"
              onClick={() => setSelectedClassBreakdown(row.cls)}
              className={`text-left p-2 rounded border transition-colors cursor-pointer ${
                selectedClassBreakdown === row.cls
                  ? 'border-[#0B3B36] bg-[#FAF8F4]'
                  : 'border-transparent hover:bg-[#FAF8F4]'
              }`}
            >
              <div className="flex justify-between text-body-sm mb-1">
                <span className="font-label text-[#0B3B36]">{row.cls}</span>
                <span className="font-mono font-semibold">{row.pct}%</span>
              </div>
              <div className="h-2 rounded-full bg-[#E8E3D9] overflow-hidden">
                <div className="h-full bg-[#0B3B36]" style={{ width: `${row.pct}%` }} />
              </div>
            </button>
          ))}
        </section>
      </div>

      {/* Main Split: Workspace Tabs + Class Breakdown / Cashier Closing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-white rounded-md border border-[#E8E3D9] overflow-hidden">
          <div className="px-5 pt-4 border-b border-[#E8E3D9] flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F4]/70">
            <div className="flex items-center gap-5">
              {(
                [
                  ['salaries', `Salaries (${totals.pendingSalaries.length} Pending)`],
                  ['spending', 'Spending & Expenses'],
                  ['breakdown', 'Where the Money Went'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setWorkspaceTab(id)}
                  className={`pb-3 border-b-2 font-headline text-headline-sm cursor-pointer ${
                    workspaceTab === id
                      ? 'border-[#0B3B36] text-[#0B3B36]'
                      : 'border-transparent text-[#667370]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {workspaceTab === 'salaries' && totals.pendingSalaries.length > 0 && (
              <button
                type="button"
                onClick={() => setPayAllModalOpen(true)}
                className="mb-2 px-3 py-1.5 rounded bg-[#0B3B36] text-white font-label text-label-sm cursor-pointer"
              >
                Pay All Pending (ETB {totals.pendingSalTotal.toLocaleString()})
              </button>
            )}

            {workspaceTab === 'spending' && (
              <button
                type="button"
                onClick={() => setNewExpOpen(true)}
                className="mb-2 inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#0B3B36] text-white font-label text-label-sm cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#E6C96A]" />
                <span>+ New Expense</span>
              </button>
            )}
          </div>

          {workspaceTab === 'salaries' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
                  <tr>
                    <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Staff Member</th>
                    <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Method</th>
                    <th className="px-4 py-3 font-label text-label-sm text-[#667370] text-right">Net Salary</th>
                    <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Status</th>
                    <th className="px-4 py-3 font-label text-label-sm text-[#667370] text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E3D9]">
                  {salaries.map((sal) => (
                    <tr key={sal.id}>
                      <td className="px-4 py-3">
                        <p className="font-label text-label-md text-[#142320]">{sal.staffName}</p>
                        <p className="text-[12px] text-[#667370]">{sal.role} · {sal.department}</p>
                      </td>
                      <td className="px-4 py-3 text-body-sm">{sal.method}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        ETB {sal.netSalary.toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                            sal.status === 'Paid'
                              ? 'bg-[#DCFCE7] text-[#003914]'
                              : 'bg-[#FEF3C7] text-[#472A00]'
                          }`}
                        >
                          {sal.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {sal.status === 'Pending' ? (
                          <button
                            type="button"
                            onClick={() => paySalary(sal.id)}
                            className="px-3 py-1 rounded bg-[#0B3B36] text-white font-label text-label-sm cursor-pointer"
                          >
                            Pay
                          </button>
                        ) : (
                          <span className="text-[12px] text-[#667370]">{sal.paidDate}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {workspaceTab === 'spending' && (
            <div className="p-4 flex flex-col gap-4">
              <div className="flex flex-wrap gap-2">
                {['All', 'Utilities', 'Supplies', 'Maintenance', 'Transport'].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded font-label text-label-sm cursor-pointer ${
                      categoryFilter === cat ? 'bg-[#0B3B36] text-white' : 'bg-[#FAF8F4] text-[#556360]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="divide-y divide-[#E8E3D9]">
                {filteredExpenses.map((exp) => (
                  <div key={exp.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-label text-label-md text-[#142320]">{exp.title}</p>
                      <p className="text-body-sm text-[#667370]">
                        {exp.category} · {exp.vendor} · {exp.date}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold tabular-nums">
                        ETB {exp.amount.toLocaleString()}
                      </span>
                      {exp.status === 'Pending' ? (
                        <button
                          type="button"
                          onClick={() => approveExpense(exp.id)}
                          className="px-3 py-1 rounded bg-[#0B3B36] text-white font-label text-label-sm cursor-pointer"
                        >
                          Approve
                        </button>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#003914] font-label text-label-sm">
                          Approved
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {workspaceTab === 'breakdown' && (
            <div className="p-5 flex flex-col gap-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {categorySummary.map(([cat, amt]) => (
                  <div key={cat} className="p-3 rounded bg-[#FAF8F4] border border-[#E8E3D9]">
                    <p className="font-label text-label-sm text-[#667370]">{cat}</p>
                    <p className="font-headline text-lg font-bold text-[#0B3B36] tabular-nums mt-1">
                      ETB {amt.toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
              <div>
                <h3 className="font-headline text-headline-sm text-[#0B3B36] mb-2">Full Cash Transaction Log</h3>
                <div className="divide-y divide-[#E8E3D9]">
                  {transactions.map((t) => (
                    <div key={t.id} className="py-2.5 flex items-center justify-between text-body-sm">
                      <div>
                        <p className="font-label text-[#142320]">{t.description}</p>
                        <p className="text-[12px] text-[#667370]">
                          {t.date} · {t.method} · {t.reference}
                        </p>
                      </div>
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          t.type === 'Inflow' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                        }`}
                      >
                        {t.type === 'Inflow' ? '+' : '-'}ETB {t.amount.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right Side: Class Fee Breakdown + Daily Cashier Closing */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <section className="bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-3">
            <h2 className="font-headline text-headline-md text-[#0B3B36]">
              {selectedClassBreakdown} Fee Breakdown
            </h2>
            <div className="divide-y divide-[#E8E3D9]">
              {classFeeRows.map((row) => (
                <div key={row.id} className="py-2 flex items-center justify-between text-body-sm">
                  <div>
                    <p className="font-label text-[#142320]">{row.studentName}</p>
                    <p className="text-[11px] text-[#667370]">{row.status}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold">
                      ETB {row.dueAmount.toLocaleString()}
                    </span>
                    {row.dueAmount > 0 && (
                      <button
                        type="button"
                        onClick={() => showToast(`SMS fee reminder sent to guardian of ${row.studentName}.`)}
                        title="Send SMS Reminder"
                        className="p-1 rounded border border-[#E8E3D9] text-[#0F766E] cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-[#0B3B36] flex items-center gap-2">
                <Wallet className="w-5 h-5 text-[#C9A227]" />
                <span>Daily Cashier Closing</span>
              </h2>
              {cashierClosedToday && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#003914] font-label text-label-sm">
                  <Lock className="w-3 h-3" /> Closed
                </span>
              )}
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-[#667370]">Physical Counted Cash + Bank (ETB)</span>
              <input
                type="number"
                value={countedCash}
                onChange={(e) => setCountedCash(e.target.value)}
                className="px-3 py-2 rounded border border-[#E8E3D9] font-mono"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-[#667370]">Closing Remarks</span>
              <input
                type="text"
                value={closingNote}
                onChange={(e) => setClosingNote(e.target.value)}
                className="px-3 py-2 rounded border border-[#E8E3D9] text-body-sm"
              />
            </label>
            <button
              type="button"
              onClick={() => closeCashierRegister(Number(countedCash) || availableCashBalance, closingNote)}
              className="w-full py-2.5 rounded bg-[#0B3B36] hover:bg-[#134E48] text-white font-label text-label-md cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 text-[#E6C96A]" />
              <span>{cashierClosedToday ? 'Re-Verify & Lock Register' : 'Close Register Today'}</span>
            </button>
          </section>
        </div>
      </div>

      {/* Pay All Pending Salaries Confirmation Modal */}
      {payAllModalOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <h3 className="font-headline text-headline-md text-[#0B3B36]">Confirm Payroll Settlement</h3>
            <p className="text-body-md text-[#556360]">
              Disburse <strong>ETB {totals.pendingSalTotal.toLocaleString()}</strong> across{' '}
              <strong>{totals.pendingSalaries.length} pending staff salaries</strong>?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayAllModalOpen(false)}
                className="px-4 py-2 rounded border border-[#E8E3D9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  payAllPendingSalaries();
                  setPayAllModalOpen(false);
                }}
                className="px-4 py-2 rounded bg-[#0B3B36] text-white font-label cursor-pointer"
              >
                Confirm &amp; Pay All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Expense Modal */}
      {newExpOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateExpense} className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">Log New Expense</h3>
              <button type="button" onClick={() => setNewExpOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              required
              value={expTitle}
              onChange={(e) => setExpTitle(e.target.value)}
              placeholder="Expense description"
              className="px-3 py-2 rounded border border-[#E8E3D9]"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseItem['category'])}
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              >
                <option>Utilities</option>
                <option>Supplies</option>
                <option>Maintenance</option>
                <option>Transport</option>
                <option>Events</option>
              </select>
              <input
                type="number"
                required
                min={1}
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="Amount (ETB)"
                className="px-3 py-2 rounded border border-[#E8E3D9] font-mono"
              />
            </div>
            <input
              type="text"
              value={expVendor}
              onChange={(e) => setExpVendor(e.target.value)}
              placeholder="Vendor / Supplier"
              className="px-3 py-2 rounded border border-[#E8E3D9]"
            />
            <select
              value={expMethod}
              onChange={(e) => setExpMethod(e.target.value)}
              className="px-3 py-2 rounded border border-[#E8E3D9]"
            >
              <option>Cash</option>
              <option>CBE Transfer</option>
              <option>Telebirr</option>
            </select>
            <button type="submit" className="py-2 rounded bg-[#0B3B36] text-white font-label cursor-pointer">
              Submit Expense
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
