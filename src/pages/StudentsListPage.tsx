import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ClipboardPaste,
  Columns3,
  Download,
  Edit3,
  EyeOff,
  Plus,
  Redo2,
  Search,
  Trash2,
  Undo2,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import { StudentColumnDef, StudentRecord, StudentStatus, toClassId } from '../types/erp';
import { StudentRegistrationModal } from '../components/StudentRegistrationModal';
import {
  EditStudentModal,
  TransferStudentModal,
  WithdrawStudentModal,
} from '../components/StudentActionModals';

export function StudentsListPage() {
  const {
    role,
    userProfile,
    classes,
    students,
    setStudents,
    saveStudentToCloud,
    removeStudent,
    studentSheets,
    setStudentSheets,
    studentColumns,
    setStudentColumns,
    setSelectedStudentId,
    setCurrentPage,
    showToast,
  } = useErp();

  const isTeacher = role === 'teacher';
  const assignedClassId = userProfile?.classId || '';
  const activeClasses = useMemo(() => classes.filter((c) => !c.archived), [classes]);
  const assignedClassName =
    classes.find((c) => c.id === assignedClassId)?.name || userProfile?.subLabel || 'My Class';

  const [activeSheetId, setActiveSheetId] = useState<string>('sheet-all');
  const [search, setSearch] = useState('');
  const [shiftFilter, setShiftFilter] = useState<'All' | 'Morning' | 'Afternoon'>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | StudentStatus>('All');
  const [colMenuOpen, setColMenuOpen] = useState(false);

  const [undoStack, setUndoStack] = useState<StudentRecord[][]>([]);
  const [redoStack, setRedoStack] = useState<StudentRecord[][]>([]);

  const [editingCell, setEditingCell] = useState<{ studentId: string; colKey: string } | null>(null);
  const [editValue, setEditValue] = useState<string>('');

  const [newSheetOpen, setNewSheetOpen] = useState(false);
  const [newSheetName, setNewSheetName] = useState('');
  const [newSheetGrade, setNewSheetGrade] = useState('Grade 12-A');

  const [addColOpen, setAddColOpen] = useState(false);
  const [newColLabel, setNewColLabel] = useState('');

  const [regModalOpen, setRegModalOpen] = useState(false);
  const [regInitialMode, setRegInitialMode] = useState<'single' | 'bulk'>('single');
  const [editTarget, setEditTarget] = useState<StudentRecord | null>(null);
  const [transferTarget, setTransferTarget] = useState<StudentRecord | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<StudentRecord | null>(null);

  const [renameColKey, setRenameColKey] = useState<string | null>(null);
  const [renameColVal, setRenameColVal] = useState('');

  const isTeacherReadOnly = false;
  const hideFeeColumn = role === 'teacher';

  const commitStudentsChange = (updater: (prev: StudentRecord[]) => StudentRecord[]) => {
    setUndoStack((u) => [...u.slice(-19), students]);
    setRedoStack([]);
    setStudents(updater);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, students]);
    setUndoStack((u) => u.slice(0, -1));
    setStudents(prev);
    showToast('Undid last student sheet change.');
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, students]);
    setRedoStack((r) => r.slice(0, -1));
    setStudents(next);
    showToast('Redid student sheet change.');
  };

  const effectiveSheets = useMemo(() => {
    if (activeClasses.length === 0) return studentSheets;
    return [
      { id: 'sheet-all', name: 'All Classes', grade: 'All' },
      ...activeClasses.map((c) => ({ id: `sheet-${c.id}`, name: c.name, grade: c.name })),
    ];
  }, [activeClasses, studentSheets]);

  const activeSheet = effectiveSheets.find((s) => s.id === activeSheetId) || effectiveSheets[0];

  const visibleColumns = useMemo(() => {
    return studentColumns.filter((c) => {
      if (!c.visible) return false;
      if (hideFeeColumn && c.key === 'feeBalance') return false;
      return true;
    });
  }, [hideFeeColumn, studentColumns]);

  const filteredStudents = useMemo(() => {
    return students.filter((s) => {
      if (isTeacher && (s.classId || toClassId(s.grade)) !== assignedClassId) {
        return false;
      }
      if (!isTeacher && activeSheet && activeSheet.grade !== 'All' && s.grade !== activeSheet.grade && s.sheetId !== activeSheet.id) {
        return false;
      }
      if (shiftFilter !== 'All' && s.shift !== shiftFilter) return false;
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.studentCode.toLowerCase().includes(q) ||
          s.guardianName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [activeSheet, assignedClassId, isTeacher, search, shiftFilter, statusFilter, students]);

  const startCellEdit = (stu: StudentRecord, col: StudentColumnDef) => {
    if (isTeacherReadOnly) return;
    setEditingCell({ studentId: stu.id, colKey: col.key });
    if (col.isCustom) {
      setEditValue(stu.customFields[col.key] || '');
    } else {
      setEditValue(String((stu as unknown as Record<string, unknown>)[col.key] ?? ''));
    }
  };

  const commitCellEdit = () => {
    if (!editingCell) return;
    const { studentId, colKey } = editingCell;
    const colDef = studentColumns.find((c) => c.key === colKey);
    let updatedTarget: StudentRecord | null = null;
    commitStudentsChange((prev) =>
      prev.map((s) => {
        if (s.id !== studentId) return s;
        let next: StudentRecord;
        if (colDef?.isCustom) {
          next = { ...s, customFields: { ...s.customFields, [colKey]: editValue } };
        } else if (colKey === 'feeBalance') {
          next = { ...s, feeBalance: Math.max(0, Number(editValue) || 0) };
        } else if (colKey === 'grade' && isTeacher) {
          return s; // Teacher cannot move student to another class
        } else {
          next = { ...s, [colKey]: editValue };
        }
        updatedTarget = next;
        return next;
      })
    );
    if (updatedTarget) {
      void saveStudentToCloud(updatedTarget);
    }
    setEditingCell(null);
  };

  const moveColumn = (key: string, dir: -1 | 1) => {
    setStudentColumns((cols) => {
      const idx = cols.findIndex((c) => c.key === key);
      if (idx < 0) return cols;
      const target = idx + dir;
      if (target < 0 || target >= cols.length) return cols;
      const next = [...cols];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const handleAddSheet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSheetName.trim()) return;
    const id = `sheet-${Date.now()}`;
    setStudentSheets((prev) => [...prev, { id, name: newSheetName.trim(), grade: newSheetGrade }]);
    setActiveSheetId(id);
    setNewSheetName('');
    setNewSheetOpen(false);
    showToast(`Created class sheet "${newSheetName.trim()}".`);
  };

  const handleAddColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColLabel.trim()) return;
    const key = `custom_${Date.now()}`;
    setStudentColumns((prev) => [...prev, { key, label: newColLabel.trim(), visible: true, isCustom: true }]);
    setNewColLabel('');
    setAddColOpen(false);
    showToast(`Added custom column "${newColLabel.trim()}".`);
  };

  const handleOpenRegister = (mode: 'single' | 'bulk') => {
    setRegInitialMode(mode);
    setRegModalOpen(true);
  };

  const handleExportCsv = () => {
    const csv = [
      visibleColumns.map((c) => c.label).join(','),
      ...filteredStudents.map((s) =>
        visibleColumns
          .map((c) => {
            const val = c.isCustom
              ? s.customFields[c.key] || ''
              : String((s as unknown as Record<string, unknown>)[c.key] ?? '');
            return `"${val.replace(/"/g, '""')}"`;
          })
          .join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fatuga-students-${activeSheet?.name.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported student sheet as CSV.');
  };

  return (
    <div className="flex flex-col gap-5 animate-fade">
      {/* Header + Role Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-[#0B3B36]">4. Students Directory</h1>
          <p className="font-body text-body-md text-[#667370]">
            Spreadsheet-speed class sheets, customizable columns, inline editing, and bulk import
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isTeacher && (
            <span className="px-3 py-1.5 rounded bg-[#ECFDF5] border border-[#0F766E]/20 font-label text-label-sm text-[#0B3B36]">
              Assigned Class: {assignedClassName}
            </span>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenRegister('bulk')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#0B3B36] bg-white hover:bg-[#FAF8F4] font-label text-label-md text-[#0B3B36] cursor-pointer"
          >
            <ClipboardPaste className="w-4 h-4" />
            <span>Paste List</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenRegister('single')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#0B3B36] hover:bg-[#134E48] text-white font-label text-label-md cursor-pointer"
          >
            <UserPlus className="w-4 h-4 text-[#E6C96A]" />
            <span>{isTeacher ? `+ Register in ${assignedClassName}` : '+ Register Student'}</span>
          </button>
        </div>
      </div>

      {/* Sheet Tabs (Admin only — Teachers are locked to their single assigned class) */}
      {!isTeacher && (
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {effectiveSheets.map((sh) => {
          const active = sh.id === activeSheetId;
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
              {sh.name}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setNewSheetOpen(true)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-dashed border-[#C9A227] text-[#7A5C0A] bg-[#FAF8F4] hover:bg-[#F6EFE0] font-label text-label-md whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Sheet</span>
        </button>
      </div>
      )}

      {/* Toolbar */}
      <section className="bg-white rounded-md border border-[#E8E3D9] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#E8E3D9] flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F4]/70">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative w-64">
              <Search className="w-4 h-4 text-[#667370] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter students..."
                className="w-full pl-9 pr-3 py-1.5 rounded border border-[#E8E3D9] bg-white text-body-md"
              />
            </div>

            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value as 'All' | 'Morning' | 'Afternoon')}
              className="px-2.5 py-1.5 rounded border border-[#E8E3D9] bg-white font-label text-label-md"
            >
              <option value="All">All Shifts</option>
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | StudentStatus)}
              className="px-2.5 py-1.5 rounded border border-[#E8E3D9] bg-white font-label text-label-md"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Suspended">Suspended</option>
              <option value="Transferred">Transferred</option>
              <option value="Withdrawn">Withdrawn</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {!isTeacherReadOnly && (
              <>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoStack.length === 0}
                  title="Undo"
                  className="p-2 rounded border border-[#E8E3D9] bg-white disabled:opacity-40 hover:bg-[#FAF8F4] cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStack.length === 0}
                  title="Redo"
                  className="p-2 rounded border border-[#E8E3D9] bg-white disabled:opacity-40 hover:bg-[#FAF8F4] cursor-pointer"
                >
                  <Redo2 className="w-4 h-4" />
                </button>
              </>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setColMenuOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#E8E3D9] bg-white hover:bg-[#FAF8F4] font-label text-label-md cursor-pointer"
              >
                <Columns3 className="w-4 h-4" />
                <span>Columns</span>
              </button>

              {colMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 bg-white rounded-md border border-[#E8E3D9] shadow-lg p-3 z-30 flex flex-col gap-2">
                  <div className="flex items-center justify-between pb-1.5 border-b border-[#E8E3D9]">
                    <span className="font-label text-label-sm text-[#0B3B36]">Toggle Columns</span>
                    {!isTeacherReadOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setColMenuOpen(false);
                          setAddColOpen(true);
                        }}
                        className="font-label text-label-sm text-[#0F766E] hover:underline cursor-pointer"
                      >
                        + Add Column
                      </button>
                    )}
                  </div>
                  {studentColumns.map((col) => (
                    <label key={col.key} className="flex items-center justify-between gap-2 text-body-sm cursor-pointer">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={col.visible}
                          onChange={() =>
                            setStudentColumns((prev) =>
                              prev.map((c) => (c.key === col.key ? { ...c, visible: !c.visible } : c))
                            )
                          }
                        />
                        <span>{col.label}</span>
                      </span>
                      {col.isCustom && !isTeacherReadOnly && (
                        <button
                          type="button"
                          onClick={() =>
                            setStudentColumns((prev) => prev.filter((c) => c.key !== col.key))
                          }
                          className="text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#FAF8F4] border-b border-[#E8E3D9]">
              <tr>
                {visibleColumns.map((col) => (
                  <th key={col.key} className="px-4 py-3 font-label text-label-sm text-[#667370] group">
                    {renameColKey === col.key ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          autoFocus
                          value={renameColVal}
                          onChange={(e) => setRenameColVal(e.target.value)}
                          onBlur={() => {
                            if (renameColVal.trim()) {
                              setStudentColumns((prev) =>
                                prev.map((c) => (c.key === col.key ? { ...c, label: renameColVal.trim() } : c))
                              );
                            }
                            setRenameColKey(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              if (renameColVal.trim()) {
                                setStudentColumns((prev) =>
                                  prev.map((c) => (c.key === col.key ? { ...c, label: renameColVal.trim() } : c))
                                );
                              }
                              setRenameColKey(null);
                            }
                          }}
                          className="px-1.5 py-0.5 border border-[#0B3B36] rounded text-xs bg-white w-28"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span
                          onDoubleClick={() => {
                            if (!isTeacherReadOnly) {
                              setRenameColKey(col.key);
                              setRenameColVal(col.label);
                            }
                          }}
                          title={isTeacherReadOnly ? col.label : 'Double-click to rename'}
                          className="cursor-pointer"
                        >
                          {col.label}
                        </span>
                        {!isTeacherReadOnly && (
                          <span className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-0.5 transition-opacity">
                            <button type="button" onClick={() => moveColumn(col.key, -1)} title="Move Left" className="p-0.5 hover:text-[#0B3B36] cursor-pointer">
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button type="button" onClick={() => moveColumn(col.key, 1)} title="Move Right" className="p-0.5 hover:text-[#0B3B36] cursor-pointer">
                              <ArrowRight className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setStudentColumns((prev) =>
                                  prev.map((c) => (c.key === col.key ? { ...c, visible: false } : c))
                                )
                              }
                              title="Hide Column"
                              className="p-0.5 hover:text-[#DC2626] cursor-pointer"
                            >
                              <EyeOff className="w-3 h-3" />
                            </button>
                          </span>
                        )}
                      </div>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E3D9]">
              {filteredStudents.map((stu) => (
                <tr key={stu.id} className="hover:bg-[#FAF8F4]/70">
                  {visibleColumns.map((col) => {
                    const isEditing =
                      editingCell?.studentId === stu.id && editingCell?.colKey === col.key;

                    if (isEditing) {
                      return (
                        <td key={col.key} className="px-3 py-2">
                          <input
                            type="text"
                            autoFocus
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={commitCellEdit}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitCellEdit();
                              if (e.key === 'Escape') setEditingCell(null);
                            }}
                            className="w-full px-2 py-1 rounded border border-[#0B3B36] bg-white text-body-sm"
                          />
                        </td>
                      );
                    }

                    if (col.key === 'fullName') {
                      return (
                        <td key={col.key} className="px-4 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStudentId(stu.id);
                                setCurrentPage('profile');
                              }}
                              className="font-label text-label-md text-[#0B3B36] hover:underline cursor-pointer text-left"
                            >
                              {stu.fullName}
                            </button>
                            <div className="inline-flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditTarget(stu)}
                                title={`Edit ${stu.fullName}`}
                                className="p-1 text-[#94A3B8] hover:text-[#0B3B36] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {!isTeacher ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setTransferTarget(stu)}
                                    title={`Transfer ${stu.fullName}`}
                                    className="p-1 text-[#94A3B8] hover:text-[#0B3B36] cursor-pointer"
                                  >
                                    <ArrowLeftRight className="w-3.5 h-3.5" />
                                  </button>
                                  {stu.status !== 'Withdrawn' && (
                                    <button
                                      type="button"
                                      onClick={() => setWithdrawTarget(stu)}
                                      title={`Withdraw ${stu.fullName}`}
                                      className="p-1 text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                                    >
                                      <UserMinus className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void removeStudent(stu.id)}
                                  title={`Remove ${stu.fullName}`}
                                  className="p-1 text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      );
                    }

                    if (col.key === 'feeBalance') {
                      return (
                        <td
                          key={col.key}
                          onClick={() => startCellEdit(stu, col)}
                          className={`px-4 py-3 font-mono text-mono-md tabular-nums ${
                            stu.feeBalance > 0 ? 'text-[#DC2626] font-semibold' : 'text-[#16A34A]'
                          } ${!isTeacherReadOnly ? 'cursor-pointer hover:bg-[#FAF8F4]' : ''}`}
                        >
                          ETB {stu.feeBalance.toLocaleString()}
                        </td>
                      );
                    }

                    if (col.key === 'status') {
                      return (
                        <td key={col.key} onClick={() => startCellEdit(stu, col)} className="px-4 py-3 cursor-pointer">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                              stu.status === 'Active'
                                ? 'bg-[#DCFCE7] text-[#003914]'
                                : stu.status === 'Suspended'
                                ? 'bg-[#FEF3C7] text-[#472A00]'
                                : 'bg-[#FEE2E2] text-[#690005]'
                            }`}
                          >
                            {stu.status}
                          </span>
                        </td>
                      );
                    }

                    const rawVal = col.isCustom
                      ? stu.customFields[col.key] || '—'
                      : String((stu as unknown as Record<string, unknown>)[col.key] ?? '—');

                    return (
                      <td
                        key={col.key}
                        onClick={() => startCellEdit(stu, col)}
                        className={`px-4 py-3 text-body-sm ${
                          col.key === 'studentCode' ? 'font-mono text-[#556360]' : 'text-[#142320]'
                        } ${!isTeacherReadOnly ? 'cursor-pointer hover:bg-[#FAF8F4]' : ''}`}
                      >
                        {rawVal}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-[#E8E3D9] bg-[#FAF8F4] text-body-sm text-[#667370] flex items-center justify-between">
          <span>
            Showing {filteredStudents.length} student(s) ·{' '}
            {isTeacherReadOnly ? 'Read-only Teacher View' : 'Click any cell to edit inline'}
          </span>
          <span>Click any student name to open Profile</span>
        </div>
      </section>

      {/* New Sheet Modal */}
      {newSheetOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleAddSheet} className="w-full max-w-sm bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">+ New Class Sheet</h3>
              <button type="button" onClick={() => setNewSheetOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              required
              value={newSheetName}
              onChange={(e) => setNewSheetName(e.target.value)}
              placeholder="Sheet Name (e.g. Grade 12-A)"
              className="px-3 py-2 rounded border border-[#E8E3D9]"
            />
            <input
              type="text"
              required
              value={newSheetGrade}
              onChange={(e) => setNewSheetGrade(e.target.value)}
              placeholder="Class Filter (e.g. Grade 12-A)"
              className="px-3 py-2 rounded border border-[#E8E3D9]"
            />
            <button type="submit" className="py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer">
              Create Sheet
            </button>
          </form>
        </div>
      )}

      {/* Add Column Modal */}
      {addColOpen && (
        <div className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-4">
          <form onSubmit={handleAddColumn} className="w-full max-w-sm bg-white rounded-md border border-[#E8E3D9] p-5 flex flex-col gap-4">
            <div className="flex justify-between items-center">
              <h3 className="font-headline text-headline-md text-[#0B3B36]">+ Add Custom Column</h3>
              <button type="button" onClick={() => setAddColOpen(false)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <input
              type="text"
              required
              value={newColLabel}
              onChange={(e) => setNewColLabel(e.target.value)}
              placeholder="e.g., Bus Route or Blood Group"
              className="px-3 py-2 rounded border border-[#E8E3D9]"
            />
            <button type="submit" className="py-2 rounded bg-[#0B3B36] text-white font-label text-label-md cursor-pointer">
              Add Column
            </button>
          </form>
        </div>
      )}

      {/* Unified Student Registration Modal (Single + Paste List + Login Card) */}
      <StudentRegistrationModal
        isOpen={regModalOpen}
        onClose={() => setRegModalOpen(false)}
        defaultClassId={
          isTeacher
            ? assignedClassId
            : activeSheet?.grade && activeSheet.grade !== 'All'
            ? activeClasses.find((c) => c.name === activeSheet.grade)?.id
            : undefined
        }
        initialMode={regInitialMode}
      />
      <EditStudentModal student={editTarget} onClose={() => setEditTarget(null)} />
      <TransferStudentModal student={transferTarget} onClose={() => setTransferTarget(null)} />
      <WithdrawStudentModal student={withdrawTarget} onClose={() => setWithdrawTarget(null)} />
    </div>
  );
}
