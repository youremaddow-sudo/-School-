import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ListPlus,
  Loader2,
  Printer,
  UserPlus,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { PortalAccount, StudentRecord } from '../types/erp';

interface StudentRegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultClassId?: string;
  initialMode?: 'single' | 'bulk';
  onGoToClasses?: () => void;
}

async function compressPhotoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a valid image.'));
      img.onload = () => {
        const maxDim = 320;
        let { width, height } = img;
        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height >= width && height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas compression unavailable in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 210000) {
          resolve(canvas.toDataURL('image/jpeg', 0.5));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function StudentRegistrationModal({
  isOpen,
  onClose,
  defaultClassId,
  initialMode = 'single',
  onGoToClasses,
}: StudentRegistrationModalProps) {
  const {
    role,
    userProfile,
    classes,
    registerStudent,
    bulkRegisterStudents,
    setCurrentPage,
  } = useErp();

  const isTeacher = role === 'teacher';
  const activeClasses = useMemo(
    () =>
      classes
        .filter((c) => !c.archived)
        .filter((c) => (!isTeacher ? true : c.id === userProfile?.classId)),
    [classes, isTeacher, userProfile?.classId]
  );

  const [mode, setMode] = useState<'single' | 'bulk'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'Female' | 'Male'>('Female');
  const [dob, setDob] = useState('');
  const [classId, setClassId] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianRelation, setGuardianRelation] = useState('Parent / Guardian');
  const [address, setAddress] = useState('');
  const [previousSchool, setPreviousSchool] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [createLogin, setCreateLogin] = useState(true);
  const [bulkText, setBulkText] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedSingle, setSavedSingle] = useState<{
    student: StudentRecord;
    account?: PortalAccount;
    loginError?: string;
  } | null>(null);
  const [savedBulk, setSavedBulk] = useState<{
    students: StudentRecord[];
    accounts: PortalAccount[];
    errors: { name: string; error: string }[];
    loginWarnings: { name: string; error: string }[];
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setErrorMsg(null);
    setSavedSingle(null);
    setSavedBulk(null);
    const preferred =
      isTeacher && userProfile?.classId
        ? userProfile.classId
        : defaultClassId && activeClasses.some((c) => c.id === defaultClassId)
        ? defaultClassId
        : activeClasses[0]?.id || '';
    setClassId(preferred);
  }, [isOpen, initialMode, defaultClassId, isTeacher, userProfile?.classId, activeClasses]);

  if (!isOpen) return null;

  const parsedBulkNames = bulkText
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[.)\-:]|[-*•])\s*/, '').trim())
    .filter((line) => line.length >= 2);

  const resetForm = () => {
    setFullName('');
    setGender('Female');
    setDob('');
    setGuardianName('');
    setGuardianPhone('');
    setGuardianRelation('Parent / Guardian');
    setAddress('');
    setPreviousSchool('');
    setAvatarUrl('');
    setBulkText('');
    setErrorMsg(null);
    setSavedSingle(null);
    setSavedBulk(null);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const dataUrl = await compressPhotoToDataUrl(file);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not process photo.');
    }
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!fullName.trim()) {
      setErrorMsg('Please enter the student full name.');
      return;
    }
    if (!classId) {
      setErrorMsg('Please select an active class and section.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await registerStudent({
        fullName,
        gender,
        dob,
        classId,
        guardianName,
        guardianPhone,
        guardianRelation,
        address,
        previousSchool,
        avatarUrl: avatarUrl || undefined,
        createLogin: role === 'admin' ? createLogin : false,
      });
      if (!res.ok || !res.student) {
        setErrorMsg(res.error || 'Could not save student to Firestore.');
        return;
      }
      setSavedSingle({
        student: res.student,
        account: res.account,
        loginError: res.loginError,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!classId) {
      setErrorMsg('Please select an active class and section.');
      return;
    }
    if (parsedBulkNames.length === 0) {
      setErrorMsg('Paste at least one student name (one per line).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await bulkRegisterStudents(classId, parsedBulkNames);
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not save students to Firestore.');
        return;
      }
      setSavedBulk({
        students: res.createdStudents,
        accounts: res.createdAccounts,
        errors: res.errors,
        loginWarnings: res.loginWarnings,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const selectedClassObj = activeClasses.find((c) => c.id === classId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] print:static print:bg-white print:p-0">
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E5E0D5] bg-[#FAF8F4] shadow-2xl print:max-h-none print:max-w-none print:border-0 print:bg-white print:shadow-none">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#E5E0D5] bg-[#0B3B36] px-6 py-4 text-white print:hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-[#E5C158]">
              {mode === 'bulk' ? <ListPlus className="h-5 w-5" /> : <UserPlus className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">Register Student</h2>
              <p className="text-xs text-white/75">
                {isTeacher
                  ? `Adding to your assigned class (${selectedClassObj?.name || userProfile?.subLabel || 'Class'})`
                  : 'Saves to Firestore, Attendance & Exam Sheets immediately'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-white/75 transition hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {/* Post-save: Single confirmation + printable login card */}
          {savedSingle ? (
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 print:hidden">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <div>
                  <p className="text-sm font-bold">Student saved in Firestore</p>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    {savedSingle.student.fullName} ({savedSingle.student.studentCode}) is now live in{' '}
                    <span className="font-semibold">{savedSingle.student.grade}</span>, Attendance, and Exam Sheets.
                  </p>
                </div>
              </div>

              {savedSingle.loginError && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 print:hidden">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div>
                    <p className="text-sm font-bold">Student saved, but automatic login was not created</p>
                    <p className="mt-0.5 text-xs text-amber-800">{savedSingle.loginError}</p>
                  </div>
                </div>
              )}

              {/* Printable Student Login Card */}
              <div className="mx-auto max-w-md rounded-2xl border-2 border-[#0B3B36] bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between border-b border-[#E5E0D5] pb-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-[#C9A227]">
                      Fatuga School Portal
                    </p>
                    <h3 className="text-lg font-extrabold text-[#0B3B36]">Student Login Card</h3>
                  </div>
                  {savedSingle.student.avatarUrl ? (
                    <img
                      src={savedSingle.student.avatarUrl}
                      alt={savedSingle.student.fullName}
                      className="h-12 w-12 rounded-xl border border-[#E5E0D5] object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B3B36] text-base font-bold text-[#E5C158]">
                      {savedSingle.student.fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Full Name</span>
                    <span className="font-bold text-slate-900">{savedSingle.student.fullName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Student ID</span>
                    <span className="font-mono font-semibold text-[#0B3B36]">
                      {savedSingle.student.studentCode}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Class & Shift</span>
                    <span className="font-semibold text-slate-900">
                      {savedSingle.student.grade} · {savedSingle.student.shift}
                    </span>
                  </div>
                </div>

                {savedSingle.account ? (
                  <div className="mt-4 rounded-xl border border-[#C9A227]/40 bg-[#FAF8F4] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#0B3B36]">
                      Portal Credentials
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-[11px] text-slate-500">6-Digit Username</p>
                        <p className="font-mono text-lg font-extrabold tracking-widest text-[#0B3B36]">
                          {savedSingle.account.username}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">Password</p>
                        <p className="font-mono text-lg font-extrabold tracking-wider text-[#0B3B36]">
                          {savedSingle.account.password}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 rounded-lg bg-slate-100 p-3 text-xs text-slate-600">
                    {isTeacher
                      ? 'Ask the Admin to generate a 6-digit login card on the Accounts & Logins page.'
                      : 'No Auth login was attached yet. You can create one anytime on Accounts & Logins.'}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 print:hidden">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#0B3B36] bg-white px-4 py-2.5 text-sm font-semibold text-[#0B3B36] transition hover:bg-[#0B3B36]/5"
                >
                  <Printer className="h-4 w-4" />
                  Print Login Card
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E5E0D5] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <UserPlus className="h-4 w-4" />
                  Register Another
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-[#0B3B36] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#092f2b]"
                >
                  Done
                </button>
              </div>
            </div>
          ) : savedBulk ? (
            /* Post-save: Bulk confirmation + printable cards */
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 print:hidden">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <div>
                  <p className="text-sm font-bold">
                    {savedBulk.students.length} student(s) saved in Firestore
                  </p>
                  <p className="mt-0.5 text-xs text-emerald-800">
                    All added students are now visible in their class roster, Attendance, and Exam Sheets.
                  </p>
                </div>
              </div>

              {(savedBulk.errors.length > 0 || savedBulk.loginWarnings.length > 0) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 print:hidden">
                  {savedBulk.errors.length > 0 && (
                    <p className="font-bold">
                      {savedBulk.errors.length} failed to save: {savedBulk.errors[0].error}
                    </p>
                  )}
                  {savedBulk.loginWarnings.length > 0 && (
                    <p className="mt-1">
                      {savedBulk.loginWarnings.length} login(s) were not created automatically:{' '}
                      {savedBulk.loginWarnings[0].error}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {savedBulk.students.map((stu) => {
                  const acc = savedBulk.accounts.find((a) => a.studentId === stu.id);
                  return (
                    <div key={stu.id} className="rounded-xl border border-[#0B3B36]/40 bg-white p-3.5 text-xs">
                      <p className="font-bold text-[#0B3B36]">{stu.fullName}</p>
                      <p className="font-mono text-slate-600">{stu.studentCode} · {stu.grade}</p>
                      {acc ? (
                        <p className="mt-1.5 rounded-lg bg-[#FAF8F4] px-2.5 py-1.5 font-mono text-[11px] font-bold text-[#0B3B36]">
                          User: {acc.username} &nbsp;|&nbsp; Pass: {acc.password}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-[11px] text-slate-500">Login pending in Accounts & Logins</p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2 print:hidden">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#0B3B36] bg-white px-4 py-2.5 text-sm font-semibold text-[#0B3B36] transition hover:bg-[#0B3B36]/5"
                >
                  <Printer className="h-4 w-4" />
                  Print Login Cards
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-[#0B3B36] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#092f2b]"
                >
                  Done
                </button>
              </div>
            </div>
          ) : activeClasses.length === 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center">
              <AlertCircle className="mx-auto h-9 w-9 text-amber-600" />
              <h3 className="mt-3 text-base font-bold text-slate-900">Create a class first</h3>
              <p className="mt-1 text-sm text-slate-600">
                {isTeacher
                  ? 'Your account does not have an active class assigned yet. Ask the Admin to assign a class.'
                  : 'A class must exist on the Classes page before students can be registered.'}
              </p>
              {!isTeacher && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onGoToClasses) onGoToClasses();
                    else setCurrentPage('classes');
                  }}
                  className="mt-4 rounded-xl bg-[#0B3B36] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#092f2b]"
                >
                  Go to Classes Page
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Mode switcher */}
              <div className="flex rounded-xl border border-[#E5E0D5] bg-white p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('single');
                    setErrorMsg(null);
                  }}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
                    mode === 'single' ? 'bg-[#0B3B36] text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <UserPlus className="h-4 w-4" />
                  Single Student
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('bulk');
                    setErrorMsg(null);
                  }}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
                    mode === 'bulk' ? 'bg-[#0B3B36] text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <ListPlus className="h-4 w-4" />
                  Paste a List of Names
                </button>
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {mode === 'single' ? (
                <form onSubmit={handleSingleSubmit} className="space-y-4">
                  {/* Optional photo row */}
                  <div className="flex items-center gap-4 rounded-xl border border-[#E5E0D5] bg-white p-3.5">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-[#0B3B36]/30 bg-[#FAF8F4]">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="Preview" className="h-full w-full object-cover" />
                      ) : (
                        <Camera className="h-6 w-6 text-[#0B3B36]/40" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-slate-900">Student Photo (Optional)</p>
                      <p className="text-xs text-slate-500">Compressed automatically before saving to Firestore.</p>
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="rounded-lg border border-[#E5E0D5] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#0B3B36] hover:bg-[#0B3B36]/5"
                        >
                          {avatarUrl ? 'Change Photo' : 'Upload Photo'}
                        </button>
                        {avatarUrl && (
                          <button
                            type="button"
                            onClick={() => setAvatarUrl('')}
                            className="text-xs font-medium text-red-600 hover:underline"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Full Name <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Amina Hassan Abdi"
                        className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36] focus:ring-2 focus:ring-[#0B3B36]/15"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Class & Section <span className="text-red-500">*</span>
                      </label>
                      <select
                        required
                        value={classId}
                        disabled={isTeacher}
                        onChange={(e) => setClassId(e.target.value)}
                        className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36] disabled:bg-slate-100"
                      >
                        {activeClasses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.shift})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Gender</label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value === 'Male' ? 'Male' : 'Female')}
                        className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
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
                        className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        Previous School (Optional)
                      </label>
                      <input
                        type="text"
                        value={previousSchool}
                        onChange={(e) => setPreviousSchool(e.target.value)}
                        placeholder="e.g. Jigjiga Primary School"
                        className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Guardian Name</label>
                      <input
                        type="text"
                        value={guardianName}
                        onChange={(e) => setGuardianName(e.target.value)}
                        placeholder="e.g. Hassan Abdi"
                        className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Guardian Phone</label>
                      <input
                        type="tel"
                        value={guardianPhone}
                        onChange={(e) => setGuardianPhone(e.target.value)}
                        placeholder="+251 91 000 0000"
                        className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Relationship</label>
                      <input
                        type="text"
                        value={guardianRelation}
                        onChange={(e) => setGuardianRelation(e.target.value)}
                        placeholder="Parent / Guardian"
                        className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">Address</label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Kebele / Neighborhood"
                        className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36]"
                      />
                    </div>
                  </div>

                  {role === 'admin' ? (
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#E5E0D5] bg-white p-3.5 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={createLogin}
                        onChange={(e) => setCreateLogin(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0B3B36] focus:ring-[#0B3B36]"
                      />
                      <span>
                        <strong className="text-slate-900">Automatically create 6-digit login card</strong>
                        <br />
                        Generates a unique 6-digit username & password in Accounts & Logins while keeping you signed in.
                      </span>
                    </label>
                  ) : (
                    <p className="rounded-xl border border-[#E5E0D5] bg-white p-3 text-xs text-slate-600">
                      This student will immediately appear in your class roster, attendance sheet, and exam sheets. Ask the Admin to issue their 6-digit login card from Accounts & Logins.
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-xl border border-[#E5E0D5] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#092f2b] disabled:opacity-60"
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                      {submitting ? 'Saving to Firestore...' : 'Save & Register'}
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleBulkSubmit} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Target Class & Section <span className="text-red-500">*</span>
                    </label>
                    <select
                      required
                      value={classId}
                      disabled={isTeacher}
                      onChange={(e) => setClassId(e.target.value)}
                      className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0B3B36] disabled:bg-slate-100"
                    >
                      {activeClasses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.shift})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-700">
                        Paste Student Names (one per line)
                      </label>
                      <span className="text-xs font-semibold text-[#0B3B36]">
                        {parsedBulkNames.length} name(s) detected
                      </span>
                    </div>
                    <textarea
                      rows={8}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={'Amina Hassan Abdi\nYusuf Ibrahim Ali\nFadumo Mohamed Farah'}
                      className="w-full rounded-xl border border-[#E5E0D5] bg-white px-3.5 py-3 font-sans text-sm leading-relaxed outline-none focus:border-[#0B3B36] focus:ring-2 focus:ring-[#0B3B36]/15"
                    />
                    <p className="mt-1.5 text-xs text-slate-500">
                      Leading numbers or bullets (e.g. &quot;1. &quot;) are stripped automatically. Each student gets a unique Student ID{role === 'admin' ? ' and 6-digit login card' : ''}.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-xl border border-[#E5E0D5] bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || parsedBulkNames.length === 0}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B36] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#092f2b] disabled:opacity-60"
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ListPlus className="h-4 w-4" />}
                      {submitting ? 'Registering...' : `Register ${parsedBulkNames.length} Student(s)`}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
