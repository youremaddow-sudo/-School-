import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { GradebookSheet, GradebookStage, toClassId } from '../types/erp';

const STAGES: GradebookStage[] = ['Draft', 'Review', 'Approved', 'Published'];

export function ExamsGradebookPage() {
  const {
    classes,
    gradebookSheets,
    setGradebookSheets,
    saveGradeSheetToCloud,
    softDeleteGradeSheet,
    role,
    userProfile,
    students,
    showToast,
    addAuditLog,
  } = useErp();

  const isTeacher = role === 'teacher';
  const assignedClassId = userProfile?.classId || '';
  const activeClasses = useMemo(() => classes.filter((c) => !c.archived), [classes]);
  const assignedClassName =
    classes.find((c) => c.id === assignedClassId)?.name || userProfile?.subLabel || 'My Class';

  const visibleSheets = useMemo(() => {
    if (!isTeacher) return gradebookSheets;
    return gradebookSheets.filter((s) => (s.classId || toClassId(s.className)) === assignedClassId);
  }, [assignedClassId, gradebookSheets, isTeacher]);

  const [activeSheetId, setActiveSheetId] = useState<string>(visibleSheets[0]?.id || gradebookSheets[0]?.id || '');
  const [showTotal, setShowTotal] = useState(true);
  const [showAverage, setShowAverage] = useState(true);
  const [undoStack, setUndoStack] = useState<GradebookSheet[][]>([]);
  const [redoStack, setRedoStack] = useState<GradebookSheet[][]>([]);

  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [pasteStudentsText, setPasteStudentsText] = useState('Amina Yusuf Ali\nHassan Warsame Duale');

  const [newSheetOpen, setNewSheetOpen] = useState(false);
  const [newSheetName, setNewSheetName] = useState('Term Final Exam');
  const [newSheetClass, setNewSheetClass] = useState(isTeacher ? assignedClassName : activeClasses[0]?.name || '');

  const rawActiveSheet =
    visibleSheets.find((s) => s.id === activeSheetId) ||
    visibleSheets[0] || {
      id: `gb-${assignedClassId || 'empty'}`,
      name: 'No Sheet Yet',
      classId: assignedClassId || activeClasses[0]?.id || '',
      className: isTeacher ? assignedClassName : activeClasses[0]?.name || 'No Class',
      term: 'Term 2 · 2026/27',
      stage: 'Draft' as GradebookStage,
      subjects: [
        { key: 'math', label: 'Mathematics', maxScore: 100 },
        { key: 'eng', label: 'English', maxScore: 100 },
        { key: 'sci', label: 'Science', maxScore: 100 },
      ],
      rows: [],
    };

  // Ensure any newly registered student in this class appears immediately in the grade sheet
  const activeSheet = useMemo(() => {
    const cid = rawActiveSheet.classId || toClassId(rawActiveSheet.className);
    const existingIds = new Set(rawActiveSheet.rows.map((r) => r.studentId));
    const missing = students
      .filter((s) => s.status !== 'Withdrawn' && (s.classId || toClassId(s.grade)) === cid && !existingIds.has(s.id))
      .map((s) => ({
        studentId: s.id,
        studentCode: s.studentCode,
        fullName: s.fullName,
        scores: Object.fromEntries(rawActiveSheet.subjects.map((sub) => [sub.key, ''])),
      }));
    if (missing.length === 0) return rawActiveSheet;
    return { ...rawActiveSheet, rows: [...rawActiveSheet.rows, ...missing] };
  }, [rawActiveSheet, students]);

  const commitSheets = (updater: (prev: GradebookSheet[]) => GradebookSheet[]) => {
    setUndoStack((u) => [...u.slice(-19), gradebookSheets]);
    setRedoStack([]);
    setGradebookSheets(updater);
  };

  const computeRowStats = (scores: Record<string, string>, subjectKeys: string[]) => {
    let sum = 0;
    let count = 0;
    for (const k of subjectKeys) {
      const val = Number(scores[k]);
      if (!isNaN(val) && scores[k] !== '' && scores[k] !== 'EX' && scores[k] !== 'AB') {
        sum += val;
        count++;
      }
    }
    return {
      total: sum,
      average: count > 0 ? (sum / count).toFixed(1) : '—',
    };
  };

  const updateScore = (studentId: string, subKey: string, value: string) => {
    commitSheets((prev) =>
      prev.map((sh) =>
        sh.id !== activeSheet.id
          ? sh
          : {
              ...sh,
              rows: sh.rows.map((r) =>
                r.studentId === studentId ? { ...r, scores: { ...r.scores, [subKey]: value } } : r
              ),
            }
      )
    );
  };

  const updateSubjectLabel = (subKey: string, label: string) => {
    commitSheets((prev) =>
      prev.map((sh) =>
        sh.id !== activeSheet.id
          ? sh
          : {
              ...sh,
              subjects: sh.subjects.map((sub) => (sub.key === subKey ? { ...sub, label } : sub)),
            }
      )
    );
  };

  const setStage = (stage: GradebookStage) => {
    if (role === 'teacher' && (stage === 'Approved' || stage === 'Published')) {
      showToast('Only Admin / Principal can Approve or Publish gradebooks.', 'warning');
      return;
    }
    const updatedSheet: GradebookSheet = { ...activeSheet, stage };
    commitSheets((prev) =>
      prev.map((sh) => (sh.id === activeSheet.id ? updatedSheet : sh))
    );
    void saveGradeSheetToCloud(updatedSheet);
    addAuditLog(`Set ${activeSheet.className} ${activeSheet.name} stage to ${stage}`, 'Exams & Gradebook');
    showToast(
      stage === 'Published'
        ? `Published! Marks are now live on Student Profiles.`
        : `Gradebook stage updated to ${stage}.`
    );
  };

  const duplicateSheet = () => {
    const id = `gb-${Date.now()}`;
    const copy: GradebookSheet = {
      ...activeSheet,
      id,
      name: `${activeSheet.name} (Copy)`,
      stage: 'Draft',
    };
    commitSheets((prev) => [...prev, copy]);
    setActiveSheetId(id);
    showToast('Duplicated gradebook sheet.');
  };

  const deleteCurrentSheet = () => {
    if (!activeSheet.id || activeSheet.id.startsWith('gb-empty')) return;
    void softDeleteGradeSheet(activeSheet.id).then((res) => {
      if (res.ok) {
        const remaining = visibleSheets.filter((s) => s.id !== activeSheet.id);
        setActiveSheetId(remaining[0]?.id || '');
      }
    });
  };

  const handleAddStudents = (e: React.FormEvent) => {
    e.preventDefault();
    const names = pasteStudentsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;

    const newRows = names.map((fullName, i) => ({
      studentId: `stu-gb-${Date.now()}-${i}`,
      studentCode: `FTG-2026-0${500 + i}`,
      fullName,
      scores: Object.fromEntries(activeSheet.subjects.map((sub) => [sub.key, ''])),
    }));

    commitSheets((prev) =>
      prev.map((sh) =>
        sh.id === activeSheet.id ? { ...sh, rows: [...sh.rows, ...newRows] } : sh
      )
    );
    setPasteModalOpen(false);
    showToast(`Added ${newRows.length} student(s) to ${activeSheet.name}.`);
  };

  const handleCreateSheet = (e: React.FormEvent) => {
    e.preventDefault();
    const id = `gb-${Date.now()}`;
    const targetClassName = isTeacher ? assignedClassName : newSheetClass || activeClasses[0]?.name || '';
    const targetClassId = isTeacher
      ? assignedClassId
      : activeClasses.find((c) => c.name === targetClassName)?.id || toClassId(targetClassName);
    if (!targetClassId) {
      showToast('Create a class first before creating an exam sheet.', 'error');
      return;
    }
    const classRoster = students.filter(
      (s) => s.status !== 'Withdrawn' && (s.classId || toClassId(s.grade)) === targetClassId
    );
    const created: GradebookSheet = {
      id,
      name: newSheetName.trim(),
      classId: targetClassId,
      className: targetClassName,
      term: 'Term 2 · 2026/27',
      stage: 'Draft',
      subjects: activeSheet.subjects,
      rows:
        classRoster.length > 0
          ? classRoster.map((s) => ({
              studentId: s.id,
              studentCode: s.studentCode,
              fullName: s.fullName,
              scores: Object.fromEntries(activeSheet.subjects.map((sub) => [sub.key, ''])),
            }))
          : activeSheet.rows.map((r) => ({
              ...r,
              scores: Object.fromEntries(activeSheet.subjects.map((s) => [s.key, ''])),
            })),
    };
    commitSheets((prev) => [...prev, created]);
    void saveGradeSheetToCloud(created);
    setActiveSheetId(id);
    setNewSheetOpen(false);
    showToast(`Created sheet "${created.name}" for ${targetClassName}.`);
  };

  const handleExportCsv = () => {
    const headers = ['StudentID', 'Name', ...activeSheet.subjects.map((s) => s.label), 'Total', 'Average'];
    const keys = activeSheet.subjects.map((s) => s.key);
    const csv = [
      headers.join(','),
      ...activeSheet.rows.map((r) => {
        const st = computeRowStats(r.scores, keys);
        return [r.studentCode, `"${r.fullName}"`, ...keys.map((k) => r.scores[k] || ''), st.total, st.average].join(',');
      }),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gradebook-${activeSheet.className.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported gradebook CSV.');
  };

  const subjectKeys = useMemo(() => activeSheet.subjects.map((s) => s.key), [activeSheet.subjects]);

  return (
    <div className="flex flex-col gap-6 animate-fade">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-[#0B3B36]">8. Exams &amp; Gradebook</h1>
          <p className="font-body text-body-md text-[#667370]">
            Spreadsheet grading with Draft → Review → Approved → Published workflow syncing directly to Student Profiles
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPasteModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            <ClipboardPaste className="w-4 h-4" />
            <span>+ Add Students</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Sheet Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {visibleSheets.map((sh) => {
            const active = sh.id === activeSheet.id;
            return (
              <button
                key={sh.id}
                type="button"
                onClick={() => setActiveSheetId(sh.id)}
                className={`px-3.5 py-1.5 rounded-md border font-label text-label-md whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#0B3B36] text-white border-[#0B3B36]'
                    : 'bg-white text-[#556360] border-[#E8E3D9] hover:bg-[#FAF8F4]'
                }`}
              >
                {sh.className} · {sh.name}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setNewSheetOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-dashed border-[#C9A227] text-[#7A5C0A] bg-[#FAF8F4] font-label text-label-md cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Sheet</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={duplicateSheet}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-sm cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </button>
          {visibleSheets.length > 0 && (
            <button
              type="button"
              onClick={deleteCurrentSheet}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#FEE2E2] bg-white text-[#DC2626] font-label text-label-sm cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Stage Workflow Bar */}
      <section className="bg-white rounded-md border border-[#E8E3D9] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-label text-label-sm text-[#667370] mr-1">Publishing Workflow:</span>
          {STAGES.map((st, idx) => {
            const active = activeSheet.stage === st;
            const lockedForTeacher = isTeacher && (st === 'Approved' || st === 'Published');
            return (
              <React.Fragment key={st}>
                <button
                  type="button"
                  disabled={lockedForTeacher}
                  onClick={() => setStage(st)}
                  title={lockedForTeacher ? 'Only Admin can Approve or Publish results' : st}
                  className={`px-3 py-1 rounded-full font-label text-label-sm transition-colors ${
                    active
                      ? st === 'Published'
                        ? 'bg-[#16A34A] text-white'
                        : 'bg-[#0B3B36] text-[#E6C96A]'
                      : lockedForTeacher
                      ? 'bg-[#F1F5F9] text-[#94A3B8] border border-[#E2E8F0] cursor-not-allowed'
                      : 'bg-[#FAF8F4] text-[#556360] border border-[#E8E3D9] hover:border-[#0B3B36] cursor-pointer'
                  }`}
                >
                  {active && <CheckCircle2 className="w-3 h-3 inline mr-1" />}
                  {st}
                </button>
                {idx < STAGES.length - 1 && <span className="text-[#CBD5E1]">›</span>}
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-body-sm cursor-pointer">
            <input type="checkbox" checked={showTotal} onChange={(e) => setShowTotal(e.target.checked)} />
            <span>Total</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-body-sm cursor-pointer">
            <input type="checkbox" checked={showAverage} onChange={(e) => setShowAverage(e.target.checked)} />
            <span>Average</span>
          </label>
          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={() => {
              const prev = undoStack[undoStack.length - 1];
              setRedoStack((r) => [...r, gradebookSheets]);
              setUndoStack((u) => u.slice(0, -1));
              setGradebookSheets(prev);
            }}
            className="p-1.5 rounded border border-[#E8E3D9] disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={() => {
              const next = redoStack[redoStack.length - 1];
              setUndoStack((u) => [...u, gradebookSheets]);
              setRedoStack((r) => r.slice(0, -1));
              setGradebookSheets(next);
            }}
            className="p-1.5 rounded border border-[#E8E3D9] disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Spreadsheet Matrix */}
      <section className="bg-white rounded-md border border-[#E8E3D9] shadow-sm overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
            <tr>
              <th className="px-4 py-3 font-label text-label-sm text-[#667370]">Student</th>
              {activeSheet.subjects.map((sub) => (
                <th key={sub.key} className="px-3 py-3 text-center">
                  <input
                    type="text"
                    value={sub.label}
                    onChange={(e) => updateSubjectLabel(sub.key, e.target.value)}
                    className="w-20 text-center bg-transparent font-label text-label-sm text-[#0B3B36] border-b border-transparent focus:border-[#0B3B36] focus:outline-none"
                  />
                </th>
              ))}
              {showTotal && <th className="px-4 py-3 font-label text-label-sm text-[#0B3B36] text-right">Total</th>}
              {showAverage && <th className="px-4 py-3 font-label text-label-sm text-[#0B3B36] text-right">Avg %</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E8E3D9]">
            {activeSheet.rows.map((row) => {
              const st = computeRowStats(row.scores, subjectKeys);
              return (
                <tr key={row.studentId} className="hover:bg-[#FAF8F4]/50">
                  <td className="px-4 py-2.5">
                    <p className="font-label text-label-md text-[#142320]">{row.fullName}</p>
                    <p className="font-mono text-[11px] text-[#667370]">{row.studentCode}</p>
                  </td>
                  {activeSheet.subjects.map((sub) => {
                    const val = row.scores[sub.key] || '';
                    const num = Number(val);
                    const tone =
                      val === 'EX' || val === 'AB'
                        ? 'bg-[#FEF3C7] text-[#472A00]'
                        : val !== '' && !isNaN(num) && num < 50
                        ? 'bg-[#FEE2E2] text-[#690005]'
                        : 'bg-white text-[#142320]';
                    return (
                      <td key={sub.key} className="px-2 py-2 text-center">
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => updateScore(row.studentId, sub.key, e.target.value)}
                          placeholder="—"
                          className={`w-16 px-2 py-1 rounded border border-[#E8E3D9] text-center font-mono text-mono-md tabular-nums focus:border-[#0B3B36] focus:outline-none ${tone}`}
                        />
                      </td>
                    );
                  })}
                  {showTotal && (
                    <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0B3B36]">
                      {st.total}
                    </td>
                  )}
                  {showAverage && (
                    <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-[#0F766E]">
                      {st.average}%
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Paste Students Modal */}
      {pasteModalOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleAddStudents} className="w-full max-w-md bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">Add Students to Sheet</h3>
              <button type="button" onClick={() => setPasteModalOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <textarea
              rows={4}
              value={pasteStudentsText}
              onChange={(e) => setPasteStudentsText(e.target.value)}
              placeholder="One student name per line"
              className="px-3 py-2 rounded border border-[#E8E3D9] text-body-md"
            />
            <button type="submit" className="py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer">
              Add to Gradebook
            </button>
          </form>
        </div>
      )}

      {/* New Sheet Modal */}
      {newSheetOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateSheet} className="w-full max-w-sm bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">New Gradebook Sheet</h3>
              <button type="button" onClick={() => setNewSheetOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              required
              value={newSheetName}
              onChange={(e) => setNewSheetName(e.target.value)}
              placeholder="Exam Name"
              className="px-3 py-2 rounded border border-[#E8E3D9]"
            />
            {isTeacher ? (
              <div className="px-3 py-2 rounded border border-[#E8E3D9] bg-[#FAF8F4] text-body-sm text-[#0B3B36]">
                Assigned Class: <strong>{assignedClassName}</strong>
              </div>
            ) : (
              <select
                value={newSheetClass || activeClasses[0]?.name || ''}
                onChange={(e) => setNewSheetClass(e.target.value)}
                className="px-3 py-2 rounded border border-[#E8E3D9] bg-white"
              >
                {activeClasses.length === 0 ? (
                  <option value="">No classes created yet</option>
                ) : (
                  activeClasses.map((cls) => (
                    <option key={cls.id} value={cls.name}>
                      {cls.name}
                    </option>
                  ))
                )}
              </select>
            )}
            <button type="submit" className="py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer">
              Create Sheet
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
