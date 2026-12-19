import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Plus,
  Printer,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { StaffMember } from '../types/erp';

export function StaffHrPage() {
  const {
    role,
    staff,
    setStaff,
    addStaffMember,
    softDeleteStaff,
    leaveRequests,
    setLeaveRequests,
    saveLeaveRequestToCloud,
    salaries,
    paySalary,
    showToast,
  } = useErp();

  const [tab, setTab] = useState<'staff' | 'leave' | 'payroll' | 'roles'>('staff');
  const [search, setSearch] = useState('');
  const [drawerStaffId, setDrawerStaffId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const [subModalLeaveId, setSubModalLeaveId] = useState<string | null>(null);
  const [subTeacherName, setSubTeacherName] = useState('');
  const [payslipStaffId, setPayslipStaffId] = useState<string | null>(null);

  const [newStaffForm, setNewStaffForm] = useState({
    fullName: '',
    role: 'Mathematics Teacher',
    department: 'Academics',
    phone: '+251 915 ',
    email: '',
    shift: 'Morning' as StaffMember['shift'],
    salary: '17500',
    qualifications: 'B.Sc Degree',
  });

  const isTeacherRestricted = role === 'teacher';

  const filteredStaff = useMemo(() => {
    if (!search.trim()) return staff;
    const q = search.toLowerCase();
    return staff.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q)
    );
  }, [search, staff]);

  const drawerStaff = staff.find((s) => s.id === drawerStaffId) || null;
  const payslipSalary = salaries.find((s) => s.id === payslipStaffId) || null;

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffForm.fullName.trim()) return;
    addStaffMember({
      staffCode: `STF-0${30 + staff.length}`,
      fullName: newStaffForm.fullName.trim(),
      role: newStaffForm.role,
      department: newStaffForm.department,
      phone: newStaffForm.phone,
      email: newStaffForm.email || `${newStaffForm.fullName.toLowerCase().replace(/\s+/g, '.')}@fatugaschool.edu.et`,
      shift: newStaffForm.shift,
      salary: Number(newStaffForm.salary) || 16000,
      status: 'Active',
      todayAttendance: 'Present',
      qualifications: newStaffForm.qualifications,
      joinedDate: 'Dec 2026',
    });
    setNewStaffForm({ ...newStaffForm, fullName: '', email: '' });
    setAddOpen(false);
  };

  const approveLeaveWithSub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subModalLeaveId) return;
    const target = leaveRequests.find((l) => l.id === subModalLeaveId);
    if (!target) return;
    const updated = { ...target, status: 'Approved' as const, substituteName: subTeacherName.trim() || 'TBA' };
    setLeaveRequests((prev) => prev.map((l) => (l.id === subModalLeaveId ? updated : l)));
    void saveLeaveRequestToCloud(updated);
    showToast(`Leave approved & substitute (${updated.substituteName}) assigned.`);
    setSubModalLeaveId(null);
  };

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-[#0B3B36]">11. Staff &amp; HR</h1>
          <p className="font-body text-body-md text-[#667370]">
            Teacher &amp; staff directory, leave &amp; substitute scheduling, ETB payroll, and role access matrix
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isTeacherRestricted && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#E6C96A]" />
              <span>+ Add Staff</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Total Staff</p>
          <p className="font-headline text-2xl font-bold text-[#0B3B36] tabular-nums mt-1">{staff.length}</p>
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Present Today</p>
          <p className="font-headline text-2xl font-bold text-[#16A34A] tabular-nums mt-1">
            {staff.filter((s) => s.todayAttendance === 'Present').length} / {staff.length}
          </p>
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Pending Leave Requests</p>
          <p className="font-headline text-2xl font-bold text-[#D97706] tabular-nums mt-1">
            {leaveRequests.filter((l) => l.status === 'Pending').length}
          </p>
        </div>
        <div className="bg-white rounded-md border border-[#E8E3D9] p-4">
          <p className="font-label text-label-sm text-[#667370]">Monthly Payroll</p>
          <p className="font-headline text-2xl font-bold text-[#0B3B36] tabular-nums mt-1">
            {isTeacherRestricted
              ? 'Restricted'
              : `ETB ${salaries.reduce((s, x) => s + x.netSalary, 0).toLocaleString()}`}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-4 border-b border-[#E8E3D9]">
        {(
          [
            ['staff', 'Staff Roster'],
            ['leave', 'Attendance & Leave'],
            ...(!isTeacherRestricted ? [['payroll', 'Payroll'] as const] : []),
            ['roles', 'Roles & Access'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`pb-3 border-b-2 font-headline text-headline-sm cursor-pointer ${
              tab === id ? 'border-[#0B3B36] text-[#0B3B36]' : 'border-transparent text-[#667370]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'staff' && (
        <section className="bg-white rounded-md border border-[#E8E3D9] overflow-hidden shadow-sm">
          <div className="p-4 border-b border-[#E8E3D9] bg-[#FAF8F4]/70">
            <div className="relative w-72">
              <Search className="w-4 h-4 text-[#667370] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search staff name or department..."
                className="w-full pl-9 pr-3 py-1.5 rounded border border-[#E8E3D9] bg-white text-body-md"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
                <tr>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Staff</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Role / Dept</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Shift</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Today</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370] text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3D9]">
                {filteredStaff.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAF8F4]/70">
                    <td className="px-4 py-3">
                      <p className="font-label text-label-md text-[#142320]">{s.fullName}</p>
                      <p className="font-mono text-[12px] text-[#667370]">{s.staffCode} · {s.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-body-sm">
                      {s.role} <span className="text-[#667370]">({s.department})</span>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={isTeacherRestricted}
                        value={s.shift}
                        onChange={(e) =>
                          setStaff((prev) =>
                            prev.map((m) =>
                              m.id === s.id ? { ...m, shift: e.target.value as StaffMember['shift'] } : m
                            )
                          )
                        }
                        className="px-2 py-1 rounded border border-[#E8E3D9] bg-white text-body-sm"
                      >
                        <option>Morning</option>
                        <option>Afternoon</option>
                        <option>Full Day</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                          s.todayAttendance === 'Present'
                            ? 'bg-[#DCFCE7] text-[#003914]'
                            : s.todayAttendance === 'Late'
                            ? 'bg-[#FEF3C7] text-[#472A00]'
                            : 'bg-[#FEE2E2] text-[#690005]'
                        }`}
                      >
                        {s.todayAttendance}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDrawerStaffId(s.id)}
                          className="px-3 py-1 rounded border border-[#E8E3D9] hover:border-[#0B3B36] font-label text-label-sm cursor-pointer"
                        >
                          Inspect
                        </button>
                        {role === 'admin' && (
                          <button
                            type="button"
                            onClick={() => void softDeleteStaff(s.id)}
                            title="Move to Recycle Bin"
                            className="p-1.5 rounded border border-[#FEE2E2] hover:bg-[#FEE2E2]/50 text-[#DC2626] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'leave' && (
        <section className="bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
          <h2 className="font-headline text-headline-md text-[#0B3B36]">Leave Requests &amp; Substitute Coverage</h2>
          <div className="divide-y divide-[#E8E3D9]">
            {leaveRequests.map((lv) => (
              <div key={lv.id} className="py-3 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-label text-label-md text-[#142320]">
                    {lv.staffName} · <span className="text-[#0F766E]">{lv.dates} ({lv.days}d)</span>
                  </p>
                  <p className="text-body-sm text-[#667370]">
                    {lv.role} · Reason: {lv.reason}
                    {lv.substituteName && ` · Substitute: ${lv.substituteName}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {lv.status === 'Pending' && !isTeacherRestricted ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setSubModalLeaveId(lv.id)}
                        className="px-3 py-1.5 rounded bg-[#0B3B36] text-white font-label text-label-sm cursor-pointer"
                      >
                        Approve &amp; Assign Sub
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const updated = { ...lv, status: 'Rejected' as const };
                          setLeaveRequests((prev) => prev.map((x) => (x.id === lv.id ? updated : x)));
                          void saveLeaveRequestToCloud(updated);
                        }}
                        className="px-3 py-1.5 rounded border border-[#FEE2E2] text-[#DC2626] font-label text-label-sm cursor-pointer"
                      >
                        Reject
                      </button>
                    </>
                  ) : (
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                        lv.status === 'Approved'
                          ? 'bg-[#DCFCE7] text-[#003914]'
                          : lv.status === 'Rejected'
                          ? 'bg-[#FEE2E2] text-[#690005]'
                          : 'bg-[#FEF3C7] text-[#472A00]'
                      }`}
                    >
                      {lv.status}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'payroll' && !isTeacherRestricted && (
        <section className="bg-white rounded-md border border-[#E8E3D9] overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
              <tr>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Staff Member</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Method</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370] text-right">Net ETB</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Status</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3D9]">
              {salaries.map((sal) => (
                <tr key={sal.id}>
                  <td className="px-4 py-3">
                    <p className="font-label text-label-md text-[#142320]">{sal.staffName}</p>
                    <p className="text-[12px] text-[#667370]">{sal.role}</p>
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
                  <td className="px-4 py-3 text-right flex justify-end gap-2">
                    {sal.status === 'Pending' && (
                      <button
                        type="button"
                        onClick={() => paySalary(sal.id)}
                        className="px-3 py-1 rounded bg-[#0B3B36] text-white font-label text-label-sm cursor-pointer"
                      >
                        Mark Paid
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPayslipStaffId(sal.id)}
                      className="px-3 py-1 rounded border border-[#E8E3D9] font-label text-label-sm cursor-pointer"
                    >
                      Payslip
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === 'roles' && (
        <section className="bg-white rounded-md border border-[#E8E3D9] p-5 overflow-x-auto">
          <h2 className="font-headline text-headline-md text-[#0B3B36] mb-3">Role Access Control Matrix</h2>
          <table className="w-full text-left border-collapse text-body-sm">
            <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
              <tr>
                <th className="px-4 py-2.5 font-label">Module</th>
                <th className="px-4 py-2.5 font-label text-center">Director (Admin)</th>
                <th className="px-4 py-2.5 font-label text-center">Teacher</th>
                <th className="px-4 py-2.5 font-label text-center">Accountant</th>
                <th className="px-4 py-2.5 font-label text-center">Parent / Student</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3D9]">
              {[
                ['Admissions & Enrollment', 'Full', 'None', 'None', 'None'],
                ['Students Directory', 'Full Edit', 'Read-only (No Fees)', 'View + Fees', 'Own Profile'],
                ['Attendance & Gradebook', 'Approve & Publish', 'Mark & Draft', 'None', 'View Published'],
                ['Fees, Expenses & Payroll', 'Full Approval', 'Restricted', 'Full Operations', 'Own Receipts'],
                ['Accounts & Logins', 'Admin Only', 'Restricted', 'Restricted', 'None'],
              ].map((row) => (
                <tr key={row[0]}>
                  <td className="px-4 py-2.5 font-label text-[#142320]">{row[0]}</td>
                  {row.slice(1).map((cell, i) => (
                    <td key={i} className="px-4 py-2.5 text-center text-[#556360]">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Staff Details Drawer */}
      {drawerStaff && (
        <div className="fixed inset-0 bg-black/45 z-50 flex justify-end">
          <div className="w-full max-w-md bg-white h-full p-6 flex flex-col justify-between shadow-2xl">
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-[#E8E3D9] pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-[#0B3B36] text-[#E6C96A] flex items-center justify-center font-headline font-bold">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-headline text-headline-md text-[#0B3B36]">{drawerStaff.fullName}</h3>
                    <p className="text-body-sm text-[#667370]">{drawerStaff.role}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setDrawerStaffId(null)} className="cursor-pointer"><X className="w-5 h-5" /></button>
              </div>
              <div className="flex flex-col gap-2 text-body-md">
                <p><span className="text-[#667370]">Staff ID:</span> <span className="font-mono">{drawerStaff.staffCode}</span></p>
                <p><span className="text-[#667370]">Department:</span> {drawerStaff.department}</p>
                <p><span className="text-[#667370]">Phone:</span> <span className="font-mono">{drawerStaff.phone}</span></p>
                <p><span className="text-[#667370]">Email:</span> {drawerStaff.email}</p>
                <p><span className="text-[#667370]">Qualifications:</span> {drawerStaff.qualifications}</p>
                <p><span className="text-[#667370]">Joined:</span> {drawerStaff.joinedDate}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDrawerStaffId(null)}
              className="py-2 rounded bg-[#0B3B36] text-white font-label cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Add Staff Modal */}
      {addOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleAddStaff} className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h3 className="font-headline text-headline-md text-[#0B3B36] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#C9A227]" />
                <span>Add Staff Member</span>
              </h3>
              <button type="button" onClick={() => setAddOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              required
              value={newStaffForm.fullName}
              onChange={(e) => setNewStaffForm({ ...newStaffForm, fullName: e.target.value })}
              placeholder="Full Name"
              className="px-3 py-2 rounded border border-[#E8E3D9]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newStaffForm.role}
                onChange={(e) => setNewStaffForm({ ...newStaffForm, role: e.target.value })}
                placeholder="Role (e.g. Teacher)"
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              />
              <input
                type="text"
                value={newStaffForm.department}
                onChange={(e) => setNewStaffForm({ ...newStaffForm, department: e.target.value })}
                placeholder="Department"
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={newStaffForm.phone}
                onChange={(e) => setNewStaffForm({ ...newStaffForm, phone: e.target.value })}
                placeholder="Phone"
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              />
              <input
                type="number"
                value={newStaffForm.salary}
                onChange={(e) => setNewStaffForm({ ...newStaffForm, salary: e.target.value })}
                placeholder="Monthly ETB"
                className="px-3 py-2 rounded border border-[#E8E3D9] font-mono"
              />
            </div>
            <button type="submit" className="py-2 rounded bg-[#0B3B36] text-white font-label cursor-pointer">
              Save &amp; Sync Roster
            </button>
          </form>
        </div>
      )}

      {/* Assign Substitute Modal */}
      {subModalLeaveId && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form onSubmit={approveLeaveWithSub} className="w-full max-w-sm bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <h3 className="font-headline text-headline-md text-[#0B3B36]">Assign Substitute Teacher</h3>
            <select
              value={subTeacherName}
              onChange={(e) => setSubTeacherName(e.target.value)}
              className="px-3 py-2 rounded border border-[#E8E3D9]"
            >
              {staff.map((s) => (
                <option key={s.id} value={s.fullName}>
                  {s.fullName} ({s.role})
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSubModalLeaveId(null)} className="px-3 py-2 rounded border border-[#E8E3D9] cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded bg-[#0B3B36] text-white font-label cursor-pointer">
                Confirm
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Payslip Modal */}
      {payslipSalary && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] p-6 flex flex-col gap-4">
            <div className="flex justify-between items-center border-b border-[#E8E3D9] pb-3">
              <div>
                <h3 className="font-headline text-headline-md text-[#0B3B36]">Official Staff Payslip</h3>
                <p className="text-body-sm text-[#667370]">Fatuga School · December 2026 (Tahsas 2019)</p>
              </div>
              <button type="button" onClick={() => setPayslipStaffId(null)} className="cursor-pointer no-print"><X className="w-4 h-4" /></button>
            </div>
            <div className="text-body-sm flex flex-col gap-2">
              <div className="flex justify-between"><span>Employee:</span><strong>{payslipSalary.staffName}</strong></div>
              <div className="flex justify-between"><span>Role:</span><span>{payslipSalary.role}</span></div>
              <div className="flex justify-between"><span>Disbursement:</span><span>{payslipSalary.method}</span></div>
              <div className="flex justify-between pt-2 border-t border-[#E8E3D9] font-headline text-base text-[#0B3B36]">
                <span>Net Pay</span>
                <span className="tabular-nums">ETB {payslipSalary.netSalary.toLocaleString()}.00</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0B3B36] text-white font-label cursor-pointer">
                <Printer className="w-4 h-4 text-[#E6C96A]" />
                <span>Print Payslip</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
