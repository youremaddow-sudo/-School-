import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  MessageSquare,
  Plus,
  Search,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { AdmissionApplication, ApplicationStatus } from '../types/erp';

const STATUS_STYLE: Record<ApplicationStatus, string> = {
  New: 'bg-[#E0F2FE] text-[#003351]',
  'Under Review': 'bg-[#FEF3C7] text-[#472A00]',
  Accepted: 'bg-[#DCFCE7] text-[#003914]',
  Waitlisted: 'bg-[#F1F5F9] text-[#475569]',
  Rejected: 'bg-[#FEE2E2] text-[#690005]',
};

export function AdmissionsPage() {
  const { classes, userProfile, applications, setApplications, saveApplicationToCloud, enrollApplication, showToast, addAuditLog } = useErp();

  const activeClasses = useMemo(() => classes.filter((c) => !c.archived), [classes]);
  const [statusFilter, setStatusFilter] = useState<'All' | ApplicationStatus>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAppId, setSelectedAppId] = useState<string>(applications[0]?.id || '');

  // Modals / Drawers
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerStep, setDrawerStep] = useState(1);
  const [newForm, setNewForm] = useState({
    applicantName: '',
    dob: '',
    gender: 'Female' as 'Female' | 'Male',
    gradeApplying: activeClasses[0]?.name || '',
    shift: 'Morning' as 'Morning' | 'Afternoon',
    previousSchool: '',
    guardianName: '',
    guardianPhone: '+251 ',
    address: '',
    testScore: 0,
  });

  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [enrollGrade, setEnrollGrade] = useState('');
  const [enrollShift, setEnrollShift] = useState<'Morning' | 'Afternoon'>('Morning');

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const counts = useMemo(() => {
    return {
      All: applications.length,
      New: applications.filter((a) => a.status === 'New').length,
      'Under Review': applications.filter((a) => a.status === 'Under Review').length,
      Accepted: applications.filter((a) => a.status === 'Accepted').length,
      Waitlisted: applications.filter((a) => a.status === 'Waitlisted').length,
      Rejected: applications.filter((a) => a.status === 'Rejected').length,
    };
  }, [applications]);

  const filteredApps = useMemo(() => {
    return applications.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          a.applicantName.toLowerCase().includes(q) ||
          a.refCode.toLowerCase().includes(q) ||
          a.guardianName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [applications, searchTerm, statusFilter]);

  const selectedApp = applications.find((a) => a.id === selectedAppId) || filteredApps[0] || applications[0];

  const updateSelected = (patch: Partial<AdmissionApplication>) => {
    if (!selectedApp) return;
    const updated: AdmissionApplication = { ...selectedApp, ...patch };
    setApplications((prev) => prev.map((a) => (a.id === selectedApp.id ? updated : a)));
    void saveApplicationToCloud(updated);
  };

  const toggleDoc = (docKey: keyof AdmissionApplication['docs']) => {
    if (!selectedApp) return;
    updateSelected({
      docs: {
        ...selectedApp.docs,
        [docKey]: !selectedApp.docs[docKey],
      },
    });
  };

  const handleOpenEnroll = () => {
    if (!selectedApp) return;
    setEnrollGrade(selectedApp.gradeApplying);
    setEnrollShift(selectedApp.shift);
    setEnrollModalOpen(true);
  };

  const confirmEnroll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp) return;
    enrollApplication(selectedApp.id, enrollGrade, enrollShift);
    setEnrollModalOpen(false);
  };

  const confirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApp || !rejectReason.trim()) return;
    const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    updateSelected({
      status: 'Rejected',
      rejectionReason: rejectReason.trim(),
      history: [
        { date: todayLabel, note: `Rejected: ${rejectReason.trim()}`, actor: userProfile?.displayName || 'Admin' },
        ...selectedApp.history,
      ],
    });
    addAuditLog(`Rejected admission ${selectedApp.applicantName}`, 'Admissions');
    showToast(`Application ${selectedApp.refCode} marked as Rejected.`);
    setRejectReason('');
    setRejectModalOpen(false);
  };

  const handleCreateApplication = (e: React.FormEvent) => {
    e.preventDefault();
    const id = `app-${Date.now()}`;
    const todayLabel = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const refCode = `ADM-${new Date().getFullYear()}-${String(101 + applications.length).padStart(3, '0')}`;
    const created: AdmissionApplication = {
      id,
      refCode,
      applicantName: newForm.applicantName || 'New Applicant',
      dob: newForm.dob,
      gender: newForm.gender,
      gradeApplying: newForm.gradeApplying || activeClasses[0]?.name || 'Unassigned',
      shift: newForm.shift,
      previousSchool: newForm.previousSchool || '',
      guardianName: newForm.guardianName || '',
      guardianPhone: newForm.guardianPhone,
      address: newForm.address,
      submittedDate: todayLabel,
      status: 'New',
      testScore: Number(newForm.testScore) || 0,
      notes: '',
      docs: { birthCert: false, reportCard: false, immunization: false, photos: false },
      history: [{ date: todayLabel, note: 'Submitted new application', actor: userProfile?.displayName || 'Admin' }],
    };
    setApplications((prev) => [created, ...prev]);
    void saveApplicationToCloud(created);
    setSelectedAppId(id);
    setDrawerOpen(false);
    setDrawerStep(1);
    addAuditLog(`Created admission application ${created.applicantName} (${refCode})`, 'Admissions');
    showToast(`Application ${refCode} for ${created.applicantName} saved.`);
  };

  const handleExportCsv = () => {
    const csv = [
      ['RefCode', 'Applicant', 'Grade', 'Shift', 'Guardian', 'Phone', 'TestScore', 'Status'].join(','),
      ...filteredApps.map((a) =>
        [a.refCode, `"${a.applicantName}"`, a.gradeApplying, a.shift, `"${a.guardianName}"`, a.guardianPhone, a.testScore, a.status].join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fatuga-admissions.csv';
    link.click();
    URL.revokeObjectURL(url);
    showToast('Exported filtered admissions list as CSV.');
  };

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-[#0B3B36]">3. Admissions Pipeline</h1>
          <p className="font-body text-body-md text-[#667370]">
            Track entrance applications, verify documents, and auto-enroll accepted students
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setDrawerStep(1);
              setDrawerOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#0B3B36] hover:bg-[#134E48] text-white font-label text-label-md cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#E6C96A]" />
            <span>+ New Application</span>
          </button>
        </div>
      </div>

      {/* 5 Clickable Status Filter Cards + Seat Capacity */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {(['All', 'New', 'Under Review', 'Accepted', 'Waitlisted'] as const).map((st) => {
          const active = statusFilter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`text-left p-4 rounded-md border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B3B36] text-white border-[#0B3B36]'
                  : 'bg-white text-[#142320] border-[#E8E3D9] hover:bg-[#FAF8F4]'
              }`}
            >
              <p className={`font-label text-label-sm ${active ? 'text-[#E6C96A]' : 'text-[#667370]'}`}>{st}</p>
              <p className="font-headline text-2xl font-bold tabular-nums mt-1">{counts[st]}</p>
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-md border border-[#E8E3D9] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="font-label text-label-md text-[#0B3B36]">Available Campus Seats (Term 2):</span>
          <span className="font-mono text-mono-md text-[#0F766E]">42 seats open across Grades 8–11</span>
        </div>
        <div className="w-full sm:w-72 h-2.5 rounded-full bg-[#FAF8F4] border border-[#E8E3D9] overflow-hidden">
          <div className="h-full bg-[#0B3B36]" style={{ width: '86%' }} />
        </div>
      </div>

      {/* Main Split: Table + Details Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white rounded-md border border-[#E8E3D9] overflow-hidden">
          <div className="p-4 border-b border-[#E8E3D9] flex items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#667370] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search applicant, ID, or guardian..."
                className="w-full pl-9 pr-3 py-1.5 rounded border border-[#E8E3D9] bg-[#FAF8F4] text-body-md"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
                <tr>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Applicant</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Grade</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Score</th>
                  <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E3D9]">
                {filteredApps.map((app) => {
                  const isSel = selectedApp?.id === app.id;
                  return (
                    <tr
                      key={app.id}
                      onClick={() => setSelectedAppId(app.id)}
                      className={`cursor-pointer transition-colors ${
                        isSel ? 'bg-[#ECFDF5]/60' : 'hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <p className="font-label text-label-md text-[#142320]">{app.applicantName}</p>
                        <p className="font-mono text-[12px] text-[#667370]">
                          {app.refCode} · {app.guardianName}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-body text-body-sm">
                        {app.gradeApplying} ({app.shift})
                      </td>
                      <td className="px-4 py-3 font-mono text-mono-md tabular-nums font-semibold">
                        {app.testScore}/100
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${STATUS_STYLE[app.status]}`}
                        >
                          {app.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Application Details Panel */}
        {selectedApp && (
          <aside className="lg:col-span-5 bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2 border-b border-[#E8E3D9] pb-3">
              <div>
                <p className="font-mono text-mono-md text-[#0F766E]">{selectedApp.refCode}</p>
                <h2 className="font-headline text-headline-md text-[#0B3B36]">{selectedApp.applicantName}</h2>
                <p className="font-body text-body-sm text-[#667370]">
                  {selectedApp.gradeApplying} · {selectedApp.shift} · {selectedApp.previousSchool}
                </p>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${STATUS_STYLE[selectedApp.status]}`}
              >
                {selectedApp.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-body-sm bg-[#FAF8F4] p-3 rounded border border-[#E8E3D9]">
              <div>
                <span className="text-[#667370] block">Guardian</span>
                <span className="font-semibold text-[#142320]">{selectedApp.guardianName}</span>
              </div>
              <div>
                <span className="text-[#667370] block">Phone</span>
                <span className="font-mono text-[#142320]">{selectedApp.guardianPhone}</span>
              </div>
              <div>
                <span className="text-[#667370] block">Entrance Score</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={selectedApp.testScore}
                  onChange={(e) => updateSelected({ testScore: Number(e.target.value) })}
                  className="w-20 mt-0.5 px-2 py-0.5 rounded border border-[#E8E3D9] bg-white font-mono text-mono-md"
                />
              </div>
              <div>
                <span className="text-[#667370] block">Address</span>
                <span className="text-[#142320]">{selectedApp.address}</span>
              </div>
            </div>

            {/* Document Checklist */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-[#0B3B36] flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4" />
                  Document Checklist
                </span>
                <button
                  type="button"
                  onClick={() =>
                    showToast(`SMS reminder sent to ${selectedApp.guardianName} (${selectedApp.guardianPhone}).`)
                  }
                  className="inline-flex items-center gap-1 font-label text-label-sm text-[#0F766E] hover:underline cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Request Missing Docs
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-body-sm">
                {(
                  [
                    ['birthCert', 'Birth Certificate'],
                    ['reportCard', 'Report Card'],
                    ['immunization', 'Immunization Card'],
                    ['photos', '2 Passport Photos'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2 p-2 rounded border border-[#E8E3D9] cursor-pointer hover:bg-[#FAF8F4]"
                  >
                    <input
                      type="checkbox"
                      checked={selectedApp.docs[key]}
                      onChange={() => toggleDoc(key)}
                      className="rounded text-[#0B3B36]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-[#0B3B36]">Reviewer Notes</span>
              <textarea
                rows={2}
                value={selectedApp.notes}
                onChange={(e) => updateSelected({ notes: e.target.value })}
                className="px-3 py-2 rounded border border-[#E8E3D9] text-body-sm"
              />
            </label>

            {selectedApp.rejectionReason && (
              <div className="p-2.5 rounded bg-[#FEE2E2] text-[#690005] text-body-sm">
                Rejection reason: {selectedApp.rejectionReason}
              </div>
            )}

            {/* Decision Buttons */}
            {selectedApp.status !== 'Accepted' && selectedApp.status !== 'Rejected' && (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleOpenEnroll}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#0B3B36] hover:bg-[#134E48] text-white font-label text-label-md cursor-pointer"
                >
                  <UserCheck className="w-4 h-4 text-[#E6C96A]" />
                  <span>Accept &amp; Enroll</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateSelected({ status: 'Waitlisted' })}
                  className="px-3 py-2 rounded border border-[#E8E3D9] hover:bg-[#FAF8F4] font-label text-label-md cursor-pointer"
                >
                  Waitlist
                </button>
                <button
                  type="button"
                  onClick={() => setRejectModalOpen(true)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded border border-[#FEE2E2] bg-[#FEE2E2]/50 text-[#DC2626] font-label text-label-md cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject</span>
                </button>
              </div>
            )}

            {/* History Log */}
            <div className="pt-3 border-t border-[#E8E3D9] flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-[#667370]">Status History</span>
              {selectedApp.history.map((h, i) => (
                <div key={i} className="text-body-sm text-[#556360] flex justify-between gap-2">
                  <span>{h.note}</span>
                  <span className="text-[11px] text-[#667370] shrink-0">{h.date}</span>
                </div>
              ))}
            </div>
          </aside>
        )}
      </div>

      {/* 4-Step New Application Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex justify-end">
          <form
            onSubmit={handleCreateApplication}
            className="w-full max-w-md bg-white h-full flex flex-col justify-between shadow-2xl border-l border-[#E8E3D9]"
          >
            <div className="p-5 border-b border-[#E8E3D9] flex items-center justify-between bg-[#FAF8F4]">
              <div>
                <h3 className="font-headline text-headline-md text-[#0B3B36]">New Admission Application</h3>
                <p className="font-body text-body-sm text-[#667370]">Step {drawerStep} of 4</p>
              </div>
              <button type="button" onClick={() => setDrawerOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex-1 overflow-y-auto flex flex-col gap-4">
              {drawerStep === 1 && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Student Full Name</span>
                    <input
                      type="text"
                      required
                      value={newForm.applicantName}
                      onChange={(e) => setNewForm({ ...newForm, applicantName: e.target.value })}
                      placeholder="e.g., Hodan Abdi Farah"
                      className="px-3 py-2 rounded border border-[#E8E3D9]"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md">Date of Birth</span>
                      <input
                        type="date"
                        value={newForm.dob}
                        onChange={(e) => setNewForm({ ...newForm, dob: e.target.value })}
                        className="px-3 py-2 rounded border border-[#E8E3D9]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md">Gender</span>
                      <select
                        value={newForm.gender}
                        onChange={(e) => setNewForm({ ...newForm, gender: e.target.value as 'Female' | 'Male' })}
                        className="px-3 py-2 rounded border border-[#E8E3D9]"
                      >
                        <option value="Female">Female</option>
                        <option value="Male">Male</option>
                      </select>
                    </label>
                  </div>
                </>
              )}

              {drawerStep === 2 && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Applying Grade</span>
                    <select
                      value={newForm.gradeApplying}
                      onChange={(e) => setNewForm({ ...newForm, gradeApplying: e.target.value })}
                      className="px-3 py-2 rounded border border-[#E8E3D9]"
                    >
                      <option>Grade 8-B</option>
                      <option>Grade 9-A</option>
                      <option>Grade 10-A</option>
                      <option>Grade 11-A</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Preferred Shift</span>
                    <select
                      value={newForm.shift}
                      onChange={(e) => setNewForm({ ...newForm, shift: e.target.value as 'Morning' | 'Afternoon' })}
                      className="px-3 py-2 rounded border border-[#E8E3D9]"
                    >
                      <option value="Morning">Morning</option>
                      <option value="Afternoon">Afternoon</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Previous School</span>
                    <input
                      type="text"
                      value={newForm.previousSchool}
                      onChange={(e) => setNewForm({ ...newForm, previousSchool: e.target.value })}
                      placeholder="Jigjiga Model Primary"
                      className="px-3 py-2 rounded border border-[#E8E3D9]"
                    />
                  </label>
                </>
              )}

              {drawerStep === 3 && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Parent / Guardian Name</span>
                    <input
                      type="text"
                      required
                      value={newForm.guardianName}
                      onChange={(e) => setNewForm({ ...newForm, guardianName: e.target.value })}
                      placeholder="e.g., Abdi Farah"
                      className="px-3 py-2 rounded border border-[#E8E3D9]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Guardian Phone (+251)</span>
                    <input
                      type="text"
                      required
                      value={newForm.guardianPhone}
                      onChange={(e) => setNewForm({ ...newForm, guardianPhone: e.target.value })}
                      className="px-3 py-2 rounded border border-[#E8E3D9]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Kebele / Address</span>
                    <input
                      type="text"
                      value={newForm.address}
                      onChange={(e) => setNewForm({ ...newForm, address: e.target.value })}
                      className="px-3 py-2 rounded border border-[#E8E3D9]"
                    />
                  </label>
                </>
              )}

              {drawerStep === 4 && (
                <>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md">Entrance Test Score (out of 100)</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newForm.testScore}
                      onChange={(e) => setNewForm({ ...newForm, testScore: Number(e.target.value) })}
                      className="px-3 py-2 rounded border border-[#E8E3D9]"
                    />
                  </label>
                  <div className="p-4 rounded bg-[#FAF8F4] border border-[#E8E3D9] text-body-sm flex flex-col gap-1">
                    <span className="font-label text-[#0B3B36]">Application Summary</span>
                    <p>Applicant: {newForm.applicantName || '—'}</p>
                    <p>Placement: {newForm.gradeApplying} ({newForm.shift})</p>
                    <p>Guardian: {newForm.guardianName || '—'} · {newForm.guardianPhone}</p>
                  </div>
                </>
              )}
            </div>

            <div className="p-4 border-t border-[#E8E3D9] flex justify-between bg-[#FAF8F4]">
              <button
                type="button"
                disabled={drawerStep === 1}
                onClick={() => setDrawerStep((s) => Math.max(1, s - 1))}
                className="px-4 py-2 rounded border border-[#E8E3D9] bg-white disabled:opacity-40 font-label text-label-md cursor-pointer"
              >
                Back
              </button>
              {drawerStep < 4 ? (
                <button
                  type="button"
                  onClick={() => setDrawerStep((s) => Math.min(4, s + 1))}
                  className="px-4 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
                >
                  Next Step
                </button>
              ) : (
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#E6C96A]" />
                  <span>Submit Application</span>
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Accept & Enroll Modal */}
      {enrollModalOpen && selectedApp && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={confirmEnroll}
            className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center justify-between bg-[#FAF8F4]">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">Accept &amp; Enroll Student</h3>
              <button type="button" onClick={() => setEnrollModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <p className="font-body text-body-sm text-[#556360]">
                Enrolling <strong>{selectedApp.applicantName}</strong> will automatically create their Student ID,
                Term 2 Tuition Invoice (ETB 4,500), and 6-digit Student Portal Login.
              </p>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Assign Class / Section</span>
                <select
                  value={enrollGrade}
                  onChange={(e) => setEnrollGrade(e.target.value)}
                  className="px-3 py-2 rounded border border-[#E8E3D9]"
                >
                  <option>Grade 8-B</option>
                  <option>Grade 9-A</option>
                  <option>Grade 10-A</option>
                  <option>Grade 11-A</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md">Shift</span>
                <select
                  value={enrollShift}
                  onChange={(e) => setEnrollShift(e.target.value as 'Morning' | 'Afternoon')}
                  className="px-3 py-2 rounded border border-[#E8E3D9]"
                >
                  <option value="Morning">Morning</option>
                  <option value="Afternoon">Afternoon</option>
                </select>
              </label>
            </div>
            <div className="px-5 py-3 border-t border-[#E8E3D9] flex justify-end gap-2 bg-[#FAF8F4]">
              <button
                type="button"
                onClick={() => setEnrollModalOpen(false)}
                className="px-4 py-2 rounded border border-[#E8E3D9] bg-white font-label text-label-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer"
              >
                Confirm &amp; Enroll
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Modal */}
      {rejectModalOpen && selectedApp && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={confirmReject}
            className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] shadow-xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#E8E3D9] flex items-center justify-between bg-[#FAF8F4]">
              <h3 className="font-headline text-headline-md text-[#DC2626]">Reject Application</h3>
              <button type="button" onClick={() => setRejectModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-3">
              <p className="font-body text-body-sm text-[#556360]">
                Provide a reason for rejecting <strong>{selectedApp.applicantName}</strong>.
              </p>
              <textarea
                rows={3}
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Grade 10 morning capacity reached; suggested Grade 10 afternoon or next intake."
                className="px-3 py-2 rounded border border-[#E8E3D9] text-body-md"
              />
            </div>
            <div className="px-5 py-3 border-t border-[#E8E3D9] flex justify-end gap-2 bg-[#FAF8F4]">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="px-4 py-2 rounded border border-[#E8E3D9] bg-white font-label text-label-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#DC2626] text-white font-label text-label-md cursor-pointer"
              >
                Reject Application
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
