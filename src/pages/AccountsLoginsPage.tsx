import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Copy,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { PortalAccount } from '../types/erp';

function sixDigits() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function AccountsLoginsPage() {
  const {
    classes,
    portalAccounts,
    createPortalAccount,
    togglePortalAccountStatus,
    assignPortalAccountClass,
    updatePortalAccountUsername,
    resetPortalAccountPassword,
    students,
    setCurrentPage,
    showToast,
  } = useErp();

  const activeClasses = useMemo(() => classes.filter((c) => !c.archived), [classes]);

  const [roleTab, setRoleTab] = useState<'teacher' | 'finance' | 'student'>('teacher');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newRoleType, setNewRoleType] = useState<'teacher' | 'finance' | 'student'>('teacher');
  const [newClassId, setNewClassId] = useState<string>('');
  const [newStudentId, setNewStudentId] = useState<string>('');
  const [newUsername, setNewUsername] = useState(sixDigits());
  const [newPassword, setNewPassword] = useState(sixDigits());

  const [editUsernameAcc, setEditUsernameAcc] = useState<PortalAccount | null>(null);
  const [editUsernameVal, setEditUsernameVal] = useState('');

  const [resetAcc, setResetAcc] = useState<PortalAccount | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const [printModalOpen, setPrintModalOpen] = useState(false);
  const [printSingleId, setPrintSingleId] = useState<string | null>(null);

  const teacherCount = portalAccounts.filter((a) => a.roleType === 'teacher').length;
  const financeCount = portalAccounts.filter((a) => a.roleType === 'finance').length;
  const studentCount = portalAccounts.filter((a) => a.roleType === 'student').length;

  const filteredAccounts = useMemo(() => {
    return portalAccounts.filter((a) => {
      if (a.roleType !== roleTab) return false;
      if (classFilter !== 'All' && a.classId !== classFilter && !a.subLabel.includes(classFilter)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          a.fullName.toLowerCase().includes(q) ||
          a.username.includes(q) ||
          a.subLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [classFilter, portalAccounts, roleTab, search]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyCreds = (acc: PortalAccount) => {
    void navigator.clipboard?.writeText(
      `Role: ${acc.roleType.toUpperCase()}\nName: ${acc.fullName}\nUsername: ${acc.username}\nPassword: ${acc.password}`
    );
    showToast(`Copied 6-digit credentials for ${acc.fullName}.`);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newName.trim()) {
      setCreateError('Full name is required.');
      return;
    }
    const effectiveClassId = newClassId || activeClasses[0]?.id || '';
    if (newRoleType !== 'finance' && !effectiveClassId) {
      setCreateError('Create a class on the Classes page first before assigning a teacher or student.');
      return;
    }
    const clsObj = activeClasses.find((c) => c.id === effectiveClassId);
    const subLabel = newRoleType === 'finance' ? 'Finance & Bursar Office' : clsObj?.name || effectiveClassId;

    setCreating(true);
    try {
      const res = await createPortalAccount({
        fullName: newName.trim(),
        roleType: newRoleType,
        username: newUsername,
        password: newPassword,
        classId: newRoleType === 'finance' ? '' : effectiveClassId,
        studentId: newRoleType === 'student' ? newStudentId || undefined : undefined,
        subLabel,
      });
      if (!res.ok) {
        setCreateError(res.error || 'Could not create account.');
        return;
      }
      setRoleTab(newRoleType);
      setNewName('');
      setNewStudentId('');
      setNewUsername(sixDigits());
      setNewPassword(sixDigits());
      setCreateOpen(false);
    } finally {
      setCreating(false);
    }
  };

  const saveEditUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUsernameAcc || !/^\d{6}$/.test(editUsernameVal)) {
      showToast('Username must be exactly 6 digits.', 'warning');
      return;
    }
    await updatePortalAccountUsername(editUsernameAcc, editUsernameVal);
    setEditUsernameAcc(null);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetAcc) return;
    if (resetPasswordVal.trim().length < 6) {
      showToast('New password must be at least 6 characters.', 'warning');
      return;
    }
    setResetBusy(true);
    try {
      const res = await resetPortalAccountPassword(resetAcc, resetPasswordVal.trim());
      if (res.ok) {
        setResetAcc(null);
        setResetPasswordVal('');
      }
    } finally {
      setResetBusy(false);
    }
  };

  const cardsToPrint = printSingleId
    ? portalAccounts.filter((a) => a.id === printSingleId)
    : filteredAccounts;

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Page Title + Admin Only Badge */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-headline text-2xl font-bold tracking-tight text-[#0B3B36]">
              14. Accounts &amp; Logins
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0B3B36] text-[#E6C96A] font-label text-label-sm">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Only
            </span>
          </div>
          <p className="font-body text-body-sm text-[#667370]">
            Create real Firebase logins for Teachers, Finance &amp; Students using a secondary browser session (you stay signed in)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setPrintSingleId(null);
              setPrintModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] text-[#0B3B36] font-label text-label-md cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#7A5C0A]" />
            <span>Print Login Cards</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCreateError(null);
              setNewRoleType(roleTab);
              setNewClassId(activeClasses[0]?.id || '');
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#0B3B36] hover:bg-[#134E48] text-white font-label text-label-md cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4 text-[#E6C96A]" />
            <span>Create Login</span>
          </button>
        </div>
      </div>

      {/* Main Card */}
      <section className="bg-white rounded-md border border-[#E8E3D9] shadow-sm overflow-hidden">
        <div className="px-5 pt-4 border-b border-[#E8E3D9] flex flex-wrap items-center justify-between gap-4 bg-[#FAF8F4]/60">
          <div className="flex items-center gap-6 overflow-x-auto">
            <button
              type="button"
              onClick={() => setRoleTab('teacher')}
              className={`pb-3 border-b-2 font-headline text-headline-sm cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                roleTab === 'teacher'
                  ? 'border-[#0B3B36] text-[#0B3B36]'
                  : 'border-transparent text-[#667370]'
              }`}
            >
              <Briefcase className="w-4 h-4" />
              <span>Teachers</span>
              <span className="px-2 py-0.5 rounded-full bg-[#F6EFE0] text-[#7A5C0A] font-label text-label-sm tabular-nums">
                {teacherCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setRoleTab('finance')}
              className={`pb-3 border-b-2 font-headline text-headline-sm cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                roleTab === 'finance'
                  ? 'border-[#0B3B36] text-[#0B3B36]'
                  : 'border-transparent text-[#667370]'
              }`}
            >
              <Wallet className="w-4 h-4" />
              <span>Finance</span>
              <span className="px-2 py-0.5 rounded-full bg-[#F6EFE0] text-[#7A5C0A] font-label text-label-sm tabular-nums">
                {financeCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setRoleTab('student')}
              className={`pb-3 border-b-2 font-headline text-headline-sm cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                roleTab === 'student'
                  ? 'border-[#0B3B36] text-[#0B3B36]'
                  : 'border-transparent text-[#667370]'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>Students / Parents</span>
              <span className="px-2 py-0.5 rounded-full bg-[#F6EFE0] text-[#7A5C0A] font-label text-label-sm tabular-nums">
                {studentCount}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#667370] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or 6-digit ID..."
                className="pl-9 pr-3 py-1.5 rounded border border-[#E8E3D9] bg-white text-body-sm"
              />
            </div>
            {roleTab !== 'finance' && (
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-1.5 rounded border border-[#E8E3D9] bg-white text-label-md"
              >
                <option value="All">All Classes</option>
                {activeClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
              <tr>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Person</th>
                {roleTab !== 'finance' && (
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">
                    {roleTab === 'teacher' ? 'Assigned Class (One Only)' : 'Student Class'}
                  </th>
                )}
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">6-Digit Username</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Password</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Status</th>
                <th className="px-4 py-3 font-label text-label-sm text-[#667370] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3D9]">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[#667370] font-body text-body-sm">
                    No {roleTab} accounts yet. Click <strong>Create Login</strong> to issue real credentials.
                  </td>
                </tr>
              ) : (
                filteredAccounts.map((acc) => {
                  const isRevealed = revealedIds.has(acc.id);
                  return (
                    <tr key={acc.id} className="hover:bg-[#FAF8F4]/60">
                      <td className="px-4 py-3">
                        <p className="font-label text-label-md text-[#142320]">{acc.fullName}</p>
                        <p className="text-[12px] text-[#667370]">
                          {acc.subLabel} · Last login: {acc.lastLogin}
                        </p>
                        {acc.uid && (
                          <p className="text-[11px] font-mono text-[#0F766E]">
                            {acc.username}@fatuga.app · Cloud Active
                          </p>
                        )}
                      </td>
                      {roleTab !== 'finance' && (
                        <td className="px-4 py-3">
                          {activeClasses.length === 0 ? (
                            <span className="text-xs text-amber-700 font-medium">{acc.subLabel || 'No classes yet'}</span>
                          ) : (
                            <select
                              aria-label={`Assign class for ${acc.fullName}`}
                              value={acc.classId || ''}
                              onChange={(e) => void assignPortalAccountClass(acc, e.target.value)}
                              className="px-2.5 py-1 rounded border border-[#E8E3D9] bg-white font-label text-label-sm text-[#0B3B36]"
                            >
                              {!acc.classId && <option value="">Select class...</option>}
                              {activeClasses.map((cls) => (
                                <option key={cls.id} value={cls.id}>
                                  {cls.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                      )}
                      <td className="px-4 py-3 font-mono font-semibold text-[#0B3B36]">
                        <div className="flex items-center gap-2">
                          <span>{acc.username}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setEditUsernameAcc(acc);
                              setEditUsernameVal(acc.username);
                            }}
                            className="text-[11px] font-label text-[#0F766E] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <div className="flex items-center gap-2">
                          <span>{isRevealed ? acc.password : '••••••'}</span>
                          <button
                            type="button"
                            onClick={() => toggleReveal(acc.id)}
                            className="text-[#556360] hover:text-[#0B3B36] cursor-pointer"
                            aria-label="Toggle password"
                          >
                            {isRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => void togglePortalAccountStatus(acc)}
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm cursor-pointer ${
                            acc.status === 'Active'
                              ? 'bg-[#DCFCE7] text-[#003914]'
                              : 'bg-[#FEE2E2] text-[#690005]'
                          }`}
                        >
                          {acc.status}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyCreds(acc)}
                            className="p-1.5 rounded border border-[#E8E3D9] hover:bg-[#FAF8F4] cursor-pointer"
                            title="Copy Credentials"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setResetAcc(acc);
                              setResetPasswordVal(sixDigits());
                            }}
                            className="px-2.5 py-1 rounded border border-[#E8E3D9] hover:bg-[#FAF8F4] font-label text-label-sm cursor-pointer"
                          >
                            Reset Password
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPrintSingleId(acc.id);
                              setPrintModalOpen(true);
                            }}
                            className="p-1.5 rounded border border-[#E8E3D9] hover:bg-[#FAF8F4] cursor-pointer"
                            title="Print Login Card"
                          >
                            <Printer className="w-3.5 h-3.5 text-[#7A5C0A]" />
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
      </section>

      {/* Create Login Modal */}
      {createOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-headline text-headline-md text-[#0B3B36] flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#C9A227]" />
                <span>Create 6-Digit Portal Login</span>
              </h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {createError && (
              <div
                role="alert"
                className="p-2.5 rounded border border-[#DC2626]/30 bg-[#FEE2E2] text-[#7F1D1D] text-body-sm break-words select-text"
              >
                {createError}
              </div>
            )}

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-[#475569]">Full Name</span>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Halima Warsame"
                className="px-3 py-2 rounded border border-[#E8E3D9]"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-[#475569]">Account Role</span>
                <select
                  value={newRoleType}
                  onChange={(e) => setNewRoleType(e.target.value as 'teacher' | 'finance' | 'student')}
                  className="px-3 py-2 rounded border border-[#E8E3D9] bg-white"
                >
                  <option value="teacher">Teacher (1 class)</option>
                  <option value="finance">Finance (Fees &amp; Cash)</option>
                  <option value="student">Student / Parent</option>
                </select>
              </label>

              {newRoleType !== 'finance' ? (
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-[#475569]">Assigned Class</span>
                  {activeClasses.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCreateOpen(false);
                        setCurrentPage('classes');
                      }}
                      className="px-3 py-2 rounded border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-900 text-left cursor-pointer"
                    >
                      Create a class first →
                    </button>
                  ) : (
                    <select
                      value={newClassId || activeClasses[0]?.id || ''}
                      onChange={(e) => setNewClassId(e.target.value)}
                      className="px-3 py-2 rounded border border-[#E8E3D9] bg-white"
                    >
                      {activeClasses.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  )}
                </label>
              ) : (
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-[#475569]">Scope</span>
                  <div className="px-3 py-2 rounded border border-[#E8E3D9] bg-[#FAF8F4] text-body-sm text-[#667370]">
                    Finance Only
                  </div>
                </div>
              )}
            </div>

            {newRoleType === 'student' && students.length > 0 && (
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-[#475569]">Link Existing Student Record (optional)</span>
                <select
                  value={newStudentId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setNewStudentId(id);
                    const match = students.find((s) => s.id === id);
                    if (match) {
                      setNewName(match.fullName);
                      const cls = activeClasses.find((c) => c.id === match.classId || c.name === match.grade);
                      if (cls) setNewClassId(cls.id);
                    }
                  }}
                  className="px-3 py-2 rounded border border-[#E8E3D9] bg-white"
                >
                  <option value="">Create new student link</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} · {s.grade} ({s.studentCode})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">6-Digit Username</span>
                <div className="flex gap-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full px-3 py-2 rounded border border-[#E8E3D9] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setNewUsername(sixDigits())}
                    className="p-2 rounded border border-[#E8E3D9] cursor-pointer"
                    title="Regenerate"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm">Password (6+ chars)</span>
                <div className="flex gap-1">
                  <input
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded border border-[#E8E3D9] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setNewPassword(sixDigits())}
                    className="p-2 rounded border border-[#E8E3D9] cursor-pointer"
                    title="Regenerate"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </label>
            </div>

            <p className="text-[11px] text-[#667370]">
              Internal auth email: <span className="font-mono">{newUsername || '000000'}@fatuga.app</span>. Created via a secondary browser Firebase app so your Admin session remains active.
            </p>

            <button
              type="submit"
              disabled={creating}
              className="py-2 rounded bg-[#0B3B36] hover:bg-[#134E48] text-white font-label disabled:opacity-60 cursor-pointer"
            >
              {creating ? 'Creating Firebase Account...' : 'Create Real Credentials'}
            </button>
          </form>
        </div>
      )}

      {/* Edit Username Modal */}
      {editUsernameAcc && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void saveEditUsername(e)}
            className="w-full max-w-xs bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-3"
          >
            <h3 className="font-headline text-headline-sm text-[#0B3B36]">Edit Display Username</h3>
            <p className="text-[12px] text-[#667370]">
              Updates the 6-digit login username and account email.
            </p>
            <input
              type="text"
              maxLength={6}
              value={editUsernameVal}
              onChange={(e) => setEditUsernameVal(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="px-3 py-2 rounded border border-[#E8E3D9] font-mono text-center text-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditUsernameAcc(null)}
                className="px-3 py-1.5 rounded border border-[#E8E3D9] cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="px-3 py-1.5 rounded bg-[#0B3B36] text-white font-label cursor-pointer">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetAcc && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleResetPassword(e)}
            className="w-full max-w-sm bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-3"
          >
            <h3 className="font-headline text-headline-sm text-[#0B3B36]">Reset Password</h3>
            <p className="text-body-sm text-[#556360]">
              Set a new password (at least 6 characters) for <strong>{resetAcc.fullName}</strong> ({resetAcc.username}).
            </p>
            <div className="flex gap-1.5">
              <input
                type="text"
                required
                minLength={6}
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                placeholder="New password"
                className="flex-1 px-3 py-2 rounded border border-[#E8E3D9] font-mono text-body-sm"
              />
              <button
                type="button"
                onClick={() => setResetPasswordVal(sixDigits())}
                className="p-2 rounded border border-[#E8E3D9] cursor-pointer"
                title="Generate 6-digit password"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResetAcc(null)}
                className="px-3 py-1.5 rounded border border-[#E8E3D9] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetBusy}
                className="px-3 py-1.5 rounded bg-[#0B3B36] text-white font-label disabled:opacity-60 cursor-pointer"
              >
                {resetBusy ? 'Updating...' : 'Save New Password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Print Login Cards Modal */}
      {printModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-white rounded-md border border-[#E8E3D9] max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center justify-between bg-[#FAF8F4] no-print">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">
                Printable Portal Login Cards ({cardsToPrint.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B3B36] text-white font-label text-label-sm cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#E6C96A]" />
                  <span>Print Now</span>
                </button>
                <button type="button" onClick={() => setPrintModalOpen(false)} className="cursor-pointer">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
              {cardsToPrint.map((card) => (
                <div
                  key={card.id}
                  className="p-4 rounded-md border-2 border-[#0B3B36] bg-[#FAF8F4]/50 flex flex-col gap-2"
                >
                  <div className="flex justify-between items-center border-b border-[#E8E3D9] pb-2">
                    <span className="font-headline font-bold text-[#0B3B36]">Fatuga School Portal</span>
                    <span className="px-2 py-0.5 rounded bg-[#0B3B36] text-[#E6C96A] text-[11px] font-label uppercase">
                      {card.roleType}
                    </span>
                  </div>
                  <p className="font-headline text-headline-sm text-[#142320]">{card.fullName}</p>
                  <p className="text-body-sm text-[#667370]">{card.subLabel}</p>
                  <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-sm">
                    <div className="p-2 rounded bg-white border border-[#E8E3D9]">
                      <span className="block text-[10px] text-[#667370] uppercase">Username</span>
                      <strong>{card.username}</strong>
                    </div>
                    <div className="p-2 rounded bg-white border border-[#E8E3D9]">
                      <span className="block text-[10px] text-[#667370] uppercase">Password</span>
                      <strong>{card.password}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
