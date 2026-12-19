import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeftRight, Loader2, Pencil, UserMinus, X } from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { StudentRecord } from '../types/erp';

interface EditStudentModalProps {
  student: StudentRecord | null;
  onClose: () => void;
}

export function EditStudentModal({ student, onClose }: EditStudentModalProps) {
  const { editStudent } = useErp();
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'Female' | 'Male'>('Female');
  const [dob, setDob] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('');
  const [address, setAddress] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    setFullName(student.fullName);
    setGender(student.gender);
    setDob(student.dob || '');
    setGuardianName(student.guardianName || '');
    setGuardianPhone(student.guardianPhone || '');
    setGuardianRelation(student.guardianRelation || 'Parent / Guardian');
    setAddress(student.address || '');
    setPreviousSchool(student.previousSchool || '');
    setErr(null);
  }, [student]);

  if (!student) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!fullName.trim()) {
      setErr('Full name is required.');
      return;
    }
    setSaving(true);
    const res = await editStudent(student.id, {
      fullName,
      gender,
      dob,
      guardianName,
      guardianPhone,
      guardianRelation,
      address,
      previousSchool,
    });
    setSaving(false);
    if (res.ok) onClose();
    else setErr(res.error || 'Could not update student.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-2xl border border-[#E5E0D5] bg-[#FAF8F4] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5E0D5] bg-[#0B3B36] px-5 py-4 text-white rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <Pencil className="h-4 w-4 text-[#E5C158]" />
            <h3 className="text-base font-bold">Edit Student — {student.studentCode}</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-white/75 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3.5 p-5">
          {err && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {err}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3B36]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value === 'Male' ? 'Male' : 'Female')}
                className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3B36]"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Birth Date</label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3B36]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Guardian Name</label>
              <input
                type="text"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3B36]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Guardian Phone</label>
              <input
                type="tel"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3B36]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Previous School</label>
              <input
                type="text"
                value={previousSchool}
                onChange={(e) => setPreviousSchool(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3B36]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2 text-sm outline-none focus:border-[#0B3B36]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface TransferStudentModalProps {
  student: StudentRecord | null;
  onClose: () => void;
}

export function TransferStudentModal({ student, onClose }: TransferStudentModalProps) {
  const { classes, transferStudent } = useErp();
  const activeTargets = classes.filter((c) => !c.archived && c.id !== student?.classId);
  const [targetClassId, setTargetClassId] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    setTargetClassId(activeTargets[0]?.id || '');
    setNote('');
    setErr(null);
  }, [student]);

  if (!student) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (!targetClassId) {
      setErr('Choose a destination class.');
      return;
    }
    setSaving(true);
    const res = await transferStudent(student.id, targetClassId, note);
    setSaving(false);
    if (res.ok) onClose();
    else setErr(res.error || 'Transfer failed.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E0D5] bg-[#FAF8F4] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5E0D5] bg-[#0B3B36] px-5 py-4 text-white rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <ArrowLeftRight className="h-4 w-4 text-[#E5C158]" />
            <h3 className="text-base font-bold">Transfer Student</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-white/75 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <p className="text-sm text-slate-700">
            Moving <strong>{student.fullName}</strong> from <strong>{student.grade}</strong>. Full registration and transfer history is preserved in Firestore.
          </p>
          {err && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {err}
            </div>
          )}
          {activeTargets.length === 0 ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              Create another active class first to transfer this student.
            </p>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">New Class & Section</label>
                <select
                  value={targetClassId}
                  onChange={(e) => setTargetClassId(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                >
                  {activeTargets.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.shift})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Transfer Note (Optional)</label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Parent requested morning shift"
                  className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                />
              </div>
            </>
          )}
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || activeTargets.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Transfer
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface WithdrawStudentModalProps {
  student: StudentRecord | null;
  onClose: () => void;
}

export function WithdrawStudentModal({ student, onClose }: WithdrawStudentModalProps) {
  const { withdrawStudent } = useErp();
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!student) return;
    setReason('');
    setErr(null);
  }, [student]);

  if (!student) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    const res = await withdrawStudent(student.id, reason);
    setSaving(false);
    if (res.ok) onClose();
    else setErr(res.error || 'Could not withdraw student.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E0D5] bg-[#FAF8F4] shadow-2xl">
        <div className="flex items-center justify-between border-b border-red-200 bg-red-800 px-5 py-4 text-white rounded-t-2xl">
          <div className="flex items-center gap-2.5">
            <UserMinus className="h-4 w-4" />
            <h3 className="text-base font-bold">Withdraw Student</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-white/75 hover:bg-white/10">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <p className="text-sm text-slate-700">
            Mark <strong>{student.fullName}</strong> as <strong>Withdrawn</strong>. Their record and history will be preserved safely in Firestore (not deleted).
          </p>
          {err && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {err}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Reason for Withdrawal</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Family relocating to another city"
              className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3 py-2.5 text-sm outline-none focus:border-red-700"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E5E0D5] bg-white px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Withdrawal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
