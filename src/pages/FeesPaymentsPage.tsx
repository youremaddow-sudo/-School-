import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  MessageSquare,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';

export function FeesPaymentsPage() {
  const {
    role,
    feeLedger,
    receipts,
    selectedReceiptId,
    setSelectedReceiptId,
    recordFeePayment,
    softDeletePayment,
    setSelectedStudentId,
    setCurrentPage,
    showToast,
  } = useErp();

  const [filterStatus, setFilterStatus] = useState<'All' | 'Unpaid' | 'Partial'>('All');
  const [search, setSearch] = useState('');
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payStudentId, setPayStudentId] = useState(feeLedger[0]?.studentId || '');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Telebirr (Mobile Money)');
  const [payReference, setPayReference] = useState('');
  const [payNote, setPayNote] = useState('Tuition Payment');

  const summary = useMemo(() => {
    const collected = feeLedger.reduce((s, f) => s + f.paidAmount, 0);
    const unpaid = feeLedger.reduce((s, f) => s + f.dueAmount, 0);
    const scholarships = feeLedger.reduce((s, f) => s + f.discount, 0);
    const fines = feeLedger.reduce((s, f) => s + f.fine, 0);
    return { collected, unpaid, scholarships, fines };
  }, [feeLedger]);

  const filteredLedger = useMemo(() => {
    return feeLedger.filter((f) => {
      if (filterStatus !== 'All' && f.status !== filterStatus) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          f.studentName.toLowerCase().includes(q) ||
          f.studentCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [feeLedger, filterStatus, search]);

  const activeReceipt =
    receipts.find((r) => r.id === selectedReceiptId) || receipts[0];

  const openPayForStudent = (studentId: string, dueAmount: number) => {
    setPayStudentId(studentId);
    setPayAmount(String(dueAmount > 0 ? dueAmount : 4500));
    setPayModalOpen(true);
  };

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(payAmount);
    if (!amt || amt <= 0) return;
    recordFeePayment({
      studentId: payStudentId,
      amount: amt,
      method: payMethod,
      reference: payReference,
      note: payNote,
    });
    setPayModalOpen(false);
  };

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-[#0B3B36]">9. Fees &amp; Payments</h1>
          <p className="font-body text-body-md text-[#667370]">
            Fee structures, installments, partial payments, scholarships, fines, and numbered ETB receipts
          </p>
        </div>
        <button
          type="button"
          disabled={feeLedger.length === 0}
          onClick={() => {
            const target = feeLedger.find((f) => f.dueAmount > 0) || feeLedger[0];
            if (target) openPayForStudent(target.studentId, target.dueAmount);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0B3B36] hover:bg-[#134E48] text-white font-label text-label-lg disabled:opacity-50 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#E6C96A]" />
          <span>+ Record Payment</span>
        </button>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-md text-[#667370]">Collected (Term 2)</p>
          <p className="font-headline text-headline-md text-[#0F766E] tabular-nums mt-1">
            ETB {summary.collected.toLocaleString()}
          </p>
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-md text-[#667370]">Unpaid Balance</p>
          <p className="font-headline text-headline-md text-[#DC2626] tabular-nums mt-1">
            ETB {summary.unpaid.toLocaleString()}
          </p>
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-md text-[#667370]">Scholarships &amp; Discounts</p>
          <p className="font-headline text-headline-md text-[#142320] tabular-nums mt-1">
            ETB {summary.scholarships.toLocaleString()}
          </p>
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-md text-[#667370]">Late Fines Applied</p>
          <p className="font-headline text-headline-md text-[#472A00] tabular-nums mt-1">
            ETB {summary.fines.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Main Split: Ledger + Receipt Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-white rounded-md border border-[#E8E3D9] overflow-hidden shadow-sm">
          <div className="px-5 py-4 border-b border-[#E8E3D9] flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-headline text-headline-md text-[#0B3B36]">Student Fee Ledger &amp; Unpaid List</h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#667370] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student..."
                  className="pl-8 pr-2.5 py-1 rounded border border-[#E8E3D9] bg-[#FAF8F4] text-body-sm"
                />
              </div>
              {(['All', 'Unpaid', 'Partial'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterStatus(tab)}
                  className={`px-2.5 py-1 rounded font-label text-label-sm cursor-pointer ${
                    filterStatus === tab
                      ? 'bg-[#CCFBF1] text-[#003733]'
                      : 'bg-[#FAF8F4] text-[#667370]'
                  }`}
                >
                  {tab === 'Unpaid' ? `Unpaid (${feeLedger.filter((f) => f.status === 'Unpaid').length})` : tab}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
                <tr>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Student</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Structure / Plan</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370] text-right">Due (ETB)</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Method</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Status</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370] text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3D9]">
                {filteredLedger.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF8F4]/70">
                    <td className="px-4 py-3">
                      {role === 'admin' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStudentId(item.studentId);
                            setCurrentPage('profile');
                          }}
                          className="font-body text-body-md font-semibold text-[#142320] hover:text-[#0F766E] cursor-pointer text-left"
                        >
                          {item.studentName}
                        </button>
                      ) : (
                        <span className="font-body text-body-md font-semibold text-[#142320] block">
                          {item.studentName}
                        </span>
                      )}
                      <p className="font-mono text-[12px] text-[#667370]">
                        {item.studentCode} · {item.grade}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-body text-body-sm text-[#556360]">{item.planLabel}</td>
                    <td
                      className={`px-4 py-3 text-right font-semibold tabular-nums ${
                        item.status === 'Unpaid'
                          ? 'text-[#DC2626]'
                          : item.status === 'Partial'
                          ? 'text-[#D97706]'
                          : 'text-[#142320]'
                      }`}
                    >
                      ETB {item.dueAmount.toLocaleString()}.00
                    </td>
                    <td className="px-4 py-3 font-body text-body-sm text-[#556360]">{item.lastMethod}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                          item.status === 'Paid'
                            ? 'bg-[#DCFCE7] text-[#003914]'
                            : item.status === 'Partial'
                            ? 'bg-[#FEF3C7] text-[#472A00]'
                            : 'bg-[#FEE2E2] text-[#690005]'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.dueAmount > 0 ? (
                        <button
                          type="button"
                          onClick={() => openPayForStudent(item.studentId, item.dueAmount)}
                          className="px-2.5 py-1 rounded bg-[#0B3B36] text-white font-label text-label-sm cursor-pointer"
                        >
                          Pay
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const match = receipts.find((r) => r.studentId === item.studentId);
                            if (match) setSelectedReceiptId(match.id);
                          }}
                          className="px-2.5 py-1 rounded border border-[#E8E3D9] font-label text-label-sm text-[#0B3B36] cursor-pointer"
                        >
                          Receipt
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Official Receipt Preview */}
        {activeReceipt && (
          <aside className="lg:col-span-4 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#E8E3D9] pb-3">
              <div>
                <p className="font-label text-label-sm text-[#667370]">Official Receipt Preview</p>
                <p className="font-mono text-mono-md text-[#0F766E] font-semibold">
                  {activeReceipt.receiptNo}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#003914] font-label text-label-sm">
                <CheckCircle2 className="w-3 h-3" />
                Verified
              </span>
            </div>

            <div className="flex flex-col gap-2 text-body-sm">
              <div className="flex justify-between">
                <span className="text-[#667370]">Student:</span>
                <span className="font-semibold">{activeReceipt.studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667370]">Student ID:</span>
                <span className="font-mono">{activeReceipt.studentCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667370]">Payment Method:</span>
                <span>{activeReceipt.method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667370]">Date:</span>
                <span>{activeReceipt.dateLabel}</span>
              </div>
            </div>

            <div className="p-3 rounded bg-[#FAF8F4] border border-[#E8E3D9] flex flex-col gap-1.5 text-body-sm">
              <div className="flex justify-between">
                <span>{activeReceipt.lineItem}</span>
                <span className="tabular-nums">ETB {activeReceipt.amount.toLocaleString()}.00</span>
              </div>
              <div className="flex justify-between text-[#667370]">
                <span>Sibling / Merit Discount</span>
                <span className="tabular-nums">ETB {activeReceipt.discount.toLocaleString()}.00</span>
              </div>
              <div className="flex justify-between font-label text-label-lg text-[#142320] pt-2 border-t border-[#E8E3D9]">
                <span>Total Paid</span>
                <span className="tabular-nums text-[#0F766E]">
                  ETB {activeReceipt.amount.toLocaleString()}.00
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  showToast(`SMS receipt ${activeReceipt.receiptNo} sent to guardian of ${activeReceipt.studentName}.`)
                }
                className="inline-flex items-center justify-center gap-1.5 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-[#E6C96A]" />
                <span>SMS Receipt</span>
              </button>
            </div>
            {(role === 'admin' || role === 'finance') && (
              <button
                type="button"
                onClick={() => void softDeletePayment(activeReceipt.id)}
                className="no-print inline-flex items-center justify-center gap-1.5 py-1.5 rounded border border-[#FEE2E2] bg-white hover:bg-[#FEE2E2]/50 text-[#DC2626] font-label text-label-sm cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Move Receipt to Recycle Bin</span>
              </button>
            )}
          </aside>
        )}
      </div>

      {/* Record Payment Modal */}
      {payModalOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePaySubmit}
            className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] overflow-hidden shadow-xl"
          >
            <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center justify-between bg-[#FAF8F4]">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">Record Fee Payment</h3>
              <button type="button" onClick={() => setPayModalOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Student</span>
                <select
                  value={payStudentId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setPayStudentId(id);
                    const found = feeLedger.find((f) => f.studentId === id);
                    if (found && found.dueAmount > 0) setPayAmount(String(found.dueAmount));
                  }}
                  className="px-3 py-2 rounded border border-[#E8E3D9]"
                >
                  {feeLedger.map((f) => (
                    <option key={f.studentId} value={f.studentId}>
                      {f.studentName} (Due: ETB {f.dueAmount.toLocaleString()})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Amount (ETB)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    className="px-3 py-2 rounded border border-[#E8E3D9] font-mono"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md">Method</span>
                  <select
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    className="px-3 py-2 rounded border border-[#E8E3D9]"
                  >
                    <option>Telebirr (Mobile Money)</option>
                    <option>CBE Bank Transfer</option>
                    <option>Cash</option>
                    <option>CBE Birr</option>
                  </select>
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Transaction Reference</span>
                <input
                  type="text"
                  value={payReference}
                  onChange={(e) => setPayReference(e.target.value)}
                  className="px-3 py-2 rounded border border-[#E8E3D9] font-mono"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Receipt Description</span>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="px-3 py-2 rounded border border-[#E8E3D9]"
                />
              </label>
            </div>
            <div className="px-5 py-3 border-t border-[#E8E3D9] flex justify-end gap-2 bg-[#FAF8F4]">
              <button
                type="button"
                onClick={() => setPayModalOpen(false)}
                className="px-4 py-2 rounded border border-[#E8E3D9] bg-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
              >
                Issue Official Receipt
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
