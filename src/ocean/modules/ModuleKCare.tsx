import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  FolderClosed,
  HeartHandshake,
  Search,
  X,
} from 'lucide-react';
import { useOcean } from '../OceanContext';
import { ExportBar } from '../components/ExportBar';
import { getCurrentMonthStr, getTodayStr } from '../seedOceanData';
import type {
  CareTag,
  ClassProgram,
  OceanClass,
  StudentCareMonthRecord,
  WeeklyCareEntry,
} from '../types';

const CARE_TAGS: CareTag[] = ['Video', 'Reissue', 'Urgent', 'Comment group', 'Supported'];
const WEEKS: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];
const PROGRAM_GROUPS: { key: ClassProgram; label: string; border: string; headerBg: string }[] = [
  { key: 'KINDY', label: 'Khối KINDY', border: 'border-amber-400', headerBg: 'bg-amber-50 text-amber-900' },
  { key: 'KIDS', label: 'Khối KIDS', border: 'border-sky-500', headerBg: 'bg-sky-50 text-sky-900' },
  { key: 'TEENS', label: 'Khối TEENS', border: 'border-red-500', headerBg: 'bg-red-50 text-red-900' },
  { key: 'IELTS', label: 'Khối IELTS', border: 'border-emerald-500', headerBg: 'bg-emerald-50 text-emerald-900' },
  { key: 'Custom', label: 'Lớp Custom', border: 'border-purple-500', headerBg: 'bg-purple-50 text-purple-900' },
  { key: 'Unassigned', label: 'Lớp chưa vào nhóm', border: 'border-slate-400', headerBg: 'bg-slate-100 text-slate-800' },
];

function tagStyle(tag: CareTag, active: boolean): string {
  if (!active) {
    return 'bg-[var(--oe-surface)] text-[var(--oe-muted)] border-[var(--oe-border)] opacity-70 hover:opacity-100';
  }
  switch (tag) {
    case 'Video':
      return 'bg-sky-100 text-sky-900 border-sky-300 font-bold';
    case 'Reissue':
      return 'bg-amber-100 text-amber-900 border-amber-300 font-bold';
    case 'Urgent':
      return 'bg-red-600 text-white border-red-700 font-bold';
    case 'Comment group':
      return 'bg-purple-100 text-purple-900 border-purple-300 font-bold';
    case 'Supported':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300 font-bold';
  }
}

type CareRank = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';

function calculateCareRank(record?: StudentCareMonthRecord): { rank: CareRank; pct: number } {
  if (!record) return { rank: 'F', pct: 0 };
  let score = 0;
  let activeWeeks = 0;
  WEEKS.forEach((w) => {
    const entry = record.weeks[w];
    if (!entry) return;
    if (entry.tags.length > 0) activeWeeks += 1;
    if (entry.tags.includes('Video')) score += 16;
    if (entry.tags.includes('Comment group')) score += 10;
    if (entry.tags.includes('Supported')) score += 12;
    if (entry.tags.includes('Reissue')) score += entry.note.trim() ? 8 : -5;
    if (entry.tags.includes('Urgent')) score += entry.note.trim() ? 8 : -10;
  });
  score += activeWeeks * 5;
  const pct = Math.max(0, Math.min(100, score));
  if (pct >= 90) return { rank: 'S', pct };
  if (pct >= 75) return { rank: 'A', pct };
  if (pct >= 60) return { rank: 'B', pct };
  if (pct >= 40) return { rank: 'C', pct };
  if (pct >= 20) return { rank: 'D', pct };
  return { rank: 'F', pct };
}

function rankBadgeStyle(rank: CareRank): string {
  switch (rank) {
    case 'S':
      return 'bg-gradient-to-r from-amber-400 to-yellow-500 text-amber-950 border-amber-500 shadow-xs';
    case 'A':
      return 'bg-emerald-600 text-white border-emerald-700';
    case 'B':
      return 'bg-sky-600 text-white border-sky-700';
    case 'C':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'D':
      return 'bg-orange-100 text-orange-900 border-orange-300';
    case 'F':
      return 'bg-red-100 text-red-800 border-red-300';
  }
}

function createEmptyRecord(studentId: string, classId: string, month: string): StudentCareMonthRecord {
  const emptyWeek = (): WeeklyCareEntry => ({
    tags: [],
    note: '',
    updatedBy: '',
    updatedAt: '',
  });
  return {
    studentId,
    classId,
    month,
    weeks: { 1: emptyWeek(), 2: emptyWeek(), 3: emptyWeek(), 4: emptyWeek(), 5: emptyWeek() },
  };
}

export function ModuleKCare() {
  const {
    dataFile,
    classesFile,
    currentUser,
    can,
    updateDataFile,
    notify,
    focusTarget,
    setFocusTarget,
  } = useOcean();
  const canEdit = can('K', 'editTable');

  // Folder layout matching Module A: null = folder grid view; classId = inside class weekly care table
  const [openedClassId, setOpenedClassId] = useState<string | null>(
    focusTarget?.moduleId === 'K' && focusTarget.classId ? focusTarget.classId : null,
  );
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthStr());
  const [searchFolder, setSearchFolder] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [editingCell, setEditingCell] = useState<{
    studentId: string;
    studentName: string;
    classId: string;
    week: 1 | 2 | 3 | 4 | 5;
    tags: CareTag[];
    note: string;
  } | null>(null);

  const activeClass: OceanClass | null = useMemo(
    () => (openedClassId ? classesFile.classes.find((c) => c.id === openedClassId) || null : null),
    [classesFile.classes, openedClassId],
  );

  useEffect(() => {
    if (focusTarget?.moduleId !== 'K') return;
    if (focusTarget.classId) {
      setOpenedClassId(focusTarget.classId);
      if (focusTarget.studentId && canEdit) {
        const cls = classesFile.classes.find((c) => c.id === focusTarget.classId);
        const st = cls?.students.find((s) => s.id === focusTarget.studentId);
        if (cls && st) {
          const dayOfMonth = new Date().getDate();
          const week = Math.max(1, Math.min(5, Math.ceil(dayOfMonth / 7))) as 1 | 2 | 3 | 4 | 5;
          const existing = dataFile.careRecords[`${st.id}__${monthKey}`]?.weeks[week];
          setEditingCell({
            studentId: st.id,
            studentName: st.fullName,
            classId: cls.id,
            week,
            tags: existing?.tags ? [...existing.tags] : [],
            note: existing?.note || '',
          });
        }
      }
    }
    setFocusTarget(null);
  }, [canEdit, classesFile.classes, dataFile.careRecords, focusTarget, monthKey, setFocusTarget]);

  const openWeekEditor = (studentId: string, studentName: string, week: 1 | 2 | 3 | 4 | 5) => {
    if (!canEdit || !activeClass) return;
    const key = `${studentId}__${monthKey}`;
    const existing = dataFile.careRecords[key]?.weeks[week];
    setEditingCell({
      studentId,
      studentName,
      classId: activeClass.id,
      week,
      tags: existing ? [...existing.tags] : [],
      note: existing?.note || '',
    });
  };

  const toggleModalTag = (tag: CareTag) => {
    if (!editingCell) return;
    const exists = editingCell.tags.includes(tag);
    setEditingCell({
      ...editingCell,
      tags: exists ? editingCell.tags.filter((t) => t !== tag) : [...editingCell.tags, tag],
    });
  };

  const handleSaveCell = () => {
    if (!editingCell) return;
    const requiresNote =
      editingCell.tags.includes('Urgent') || editingCell.tags.includes('Reissue');
    if (requiresNote && !editingCell.note.trim()) {
      notify(
        'error',
        'Thẻ Reissue và Urgent bắt buộc phải nhập ghi chú chi tiết trước khi lưu!',
      );
      return;
    }

    const key = `${editingCell.studentId}__${monthKey}`;
    updateDataFile((prev) => {
      const base =
        prev.careRecords[key] ||
        createEmptyRecord(editingCell.studentId, editingCell.classId, monthKey);
      return {
        ...prev,
        careRecords: {
          ...prev.careRecords,
          [key]: {
            ...base,
            weeks: {
              1: base.weeks[1] || { tags: [], note: '', updatedBy: '', updatedAt: '' },
              2: base.weeks[2] || { tags: [], note: '', updatedBy: '', updatedAt: '' },
              3: base.weeks[3] || { tags: [], note: '', updatedBy: '', updatedAt: '' },
              4: base.weeks[4] || { tags: [], note: '', updatedBy: '', updatedAt: '' },
              5: base.weeks[5] || { tags: [], note: '', updatedBy: '', updatedAt: '' },
              [editingCell.week]: {
                tags: editingCell.tags,
                note: editingCell.note.trim(),
                updatedBy: currentUser?.displayName || 'CM',
                updatedAt: getTodayStr(),
              },
            },
          },
        },
      };
    });
    notify('success', `Đã lưu chăm sóc Tuần ${editingCell.week} cho ${editingCell.studentName}.`);
    setEditingCell(null);
  };

  // Active students + Stopped students (locked/disabled at bottom)
  const rows = useMemo(() => {
    if (!activeClass) return [];
    const active = activeClass.students.map((st) => {
      const key = `${st.id}__${monthKey}`;
      const record = dataFile.careRecords[key];
      const rating = calculateCareRank(record);
      return { student: st, record, rating, stopped: false };
    });
    const stopped = classesFile.stoppedStudents
      .filter((s) => s.fromClassId === activeClass.id)
      .map((s) => {
        const key = `${s.student.id}__${monthKey}`;
        const record = dataFile.careRecords[key];
        const rating = calculateCareRank(record);
        return { student: s.student, record, rating, stopped: true };
      });
    return [...active, ...stopped];
  }, [activeClass, classesFile.stoppedStudents, dataFile.careRecords, monthKey]);

  const exportColumns = [
    { key: 'code', label: 'Mã HV' },
    { key: 'name', label: 'Học viên' },
    { key: 'w1', label: 'Tuần 1' },
    { key: 'w2', label: 'Tuần 2' },
    { key: 'w3', label: 'Tuần 3' },
    { key: 'w4', label: 'Tuần 4' },
    { key: 'w5', label: 'Tuần 5' },
    { key: 'rank', label: 'Tỉ lệ % & Xếp hạng (F→S)' },
  ];

  const exportRows = useMemo(
    () =>
      rows.map((r) => {
        const fmtWeek = (w: 1 | 2 | 3 | 4 | 5) => {
          if (r.stopped) return 'Đã dừng (Khóa)';
          const entry = r.record?.weeks[w];
          if (!entry || entry.tags.length === 0) return 'None';
          return `${entry.tags.join(', ')}${entry.note ? ` (${entry.note})` : ''}`;
        };
        return {
          id: r.student.id,
          cells: {
            code: r.student.studentCode,
            name: r.stopped ? `${r.student.fullName} (Đã dừng)` : r.student.fullName,
            w1: fmtWeek(1),
            w2: fmtWeek(2),
            w3: fmtWeek(3),
            w4: fmtWeek(4),
            w5: fmtWeek(5),
            rank: r.stopped ? 'Khóa' : `${r.rating.pct}% — Hạng ${r.rating.rank}`,
          },
        };
      }),
    [rows],
  );

  // ==================== FOLDER VIEW (MATCHING MODULE A) ====================
  if (!activeClass) {
    const q = searchFolder.trim().toLowerCase();
    return (
      <div className="space-y-4">
        <div className="oe-surface p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-[var(--oe-accent)]" />
              Mục K – Chăm sóc học viên (Thư mục lớp)
            </h2>
            <p className="text-xs text-[var(--oe-muted)] mt-0.5">
              Chọn thư mục lớp bên dưới để mở bảng chăm sóc Tuần 1 đến Tuần 5 (5 hoạt động &amp; xếp hạng tự động F → S)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--oe-muted)]" />
              <input
                value={searchFolder}
                onChange={(e) => setSearchFolder(e.target.value)}
                placeholder="Tìm tên lớp, CM..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              />
            </div>
            <input
              type="month"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
            />
          </div>
        </div>

        {PROGRAM_GROUPS.map((grp) => {
          const groupClasses = classesFile.classes.filter(
            (c) =>
              c.program === grp.key &&
              (!q ||
                c.code.toLowerCase().includes(q) ||
                c.cmName.toLowerCase().includes(q)),
          );
          if (groupClasses.length === 0) return null;

          return (
            <section key={grp.key} className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--oe-muted)]">
                {grp.label} ({groupClasses.length} lớp)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {groupClasses.map((cls) => {
                  const caredCount = cls.students.filter((st) => {
                    const rec = dataFile.careRecords[`${st.id}__${monthKey}`];
                    return rec && WEEKS.some((w) => (rec.weeks[w]?.tags.length || 0) > 0);
                  }).length;

                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => {
                        setOpenedClassId(cls.id);
                        setSelectedIds([]);
                      }}
                      className={`oe-surface p-3.5 text-left border-t-4 ${grp.border} hover:shadow-md transition-all space-y-2`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FolderClosed className="w-4 h-4 text-[var(--oe-accent)] shrink-0" />
                          <span className="font-mono font-extrabold text-xs truncate">
                            {cls.code}
                          </span>
                        </div>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${grp.headerBg}`}>
                          {cls.students.length} HV
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--oe-muted)] truncate">
                        CM: <strong>{cls.cmName}</strong>
                      </p>
                      <div className="flex items-center justify-between text-[10px] pt-1 border-t border-[var(--oe-border)]">
                        <span className="text-[var(--oe-muted)]">Đã chăm sóc tháng {monthKey}:</span>
                        <span className="font-mono font-bold text-[var(--oe-accent)]">
                          {caredCount}/{cls.students.length} HV
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  // ==================== INSIDE CLASS: TUẦN 1 -> TUẦN 5 CARE GRID ====================
  return (
    <div className="space-y-4">
      <div className="oe-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setOpenedClassId(null)}
            className="px-2.5 py-1.5 text-xs font-semibold rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)] inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Thư mục lớp
          </button>
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-[var(--oe-accent)]" />
              Chăm sóc lớp {activeClass.code}
            </h2>
            <p className="text-xs text-[var(--oe-muted)]">
              CM: <strong>{activeClass.cmName}</strong> · Tuần 1 đến Tuần 5 · Mặc định None · Reissue &amp; Urgent bắt buộc ghi chú
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
          />

          <ExportBar
            moduleId="K"
            title={`THEO DÕI CHĂM SÓC HỌC VIÊN — ${activeClass.code}`}
            subtitle={`Tháng ${monthKey} · CM: ${activeClass.cmName}`}
            filenameBase={`ocean-cham-soc-${activeClass.code}-${monthKey}`}
            columns={exportColumns}
            rows={exportRows}
            selectedRowIds={selectedIds}
          />
        </div>
      </div>

      {/* Rank Legend */}
      <div className="oe-surface p-2.5 flex flex-wrap items-center gap-2 text-[11px]">
        <span className="font-bold text-[var(--oe-muted)] inline-flex items-center gap-1">
          <Award className="w-3.5 h-3.5" /> Xếp hạng tháng (F → S):
        </span>
        {(['F', 'D', 'C', 'B', 'A', 'S'] as CareRank[]).map((rk) => (
          <span key={rk} className={`px-2 py-0.5 rounded border font-bold ${rankBadgeStyle(rk)}`}>
            {rk}
          </span>
        ))}
        <span className="ml-auto text-[var(--oe-muted)]">
          5 hoạt động: Video · Reissue* · Urgent* · Comment group · Supported
        </span>
      </div>

      {can('K', 'viewTable') ? (
        <div className="oe-surface overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
                <th className="p-2 w-8 text-center">
                  <input
                    type="checkbox"
                    checked={rows.length > 0 && selectedIds.length === rows.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? rows.map((r) => r.student.id) : [])
                    }
                  />
                </th>
                <th className="p-2 min-w-[175px]">Học viên</th>
                {WEEKS.map((w) => (
                  <th key={w} className="p-2 min-w-[150px] border-l border-[var(--oe-border)]">
                    Tuần {w}
                  </th>
                ))}
                <th className="p-2 w-28 text-center border-l border-[var(--oe-border)]">
                  % &amp; Hạng
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oe-border)]">
              {rows.map(({ student, record, rating, stopped }) => (
                <tr
                  key={student.id}
                  className={`align-top ${
                    stopped ? 'bg-slate-100/80 text-slate-500' : 'hover:bg-[var(--oe-surface-alt)]/40'
                  }`}
                >
                  <td className="p-2 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(student.id)}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          prev.includes(student.id)
                            ? prev.filter((id) => id !== student.id)
                            : [...prev, student.id],
                        )
                      }
                    />
                  </td>
                  <td className="p-2">
                    <p className={`font-bold ${stopped ? 'line-through' : ''}`}>
                      {student.fullName}
                    </p>
                    <p className="text-[10px] text-[var(--oe-muted)]">
                      {student.englishName} · {student.parentPhone}
                      {stopped ? ' · Đã dừng (Khóa)' : ''}
                    </p>
                  </td>

                  {WEEKS.map((w) => {
                    const entry = record?.weeks[w];
                    const hasTags = entry && entry.tags.length > 0;
                    return (
                      <td key={w} className="p-1.5 border-l border-[var(--oe-border)]">
                        {stopped ? (
                          <div className="w-full min-h-[54px] p-2 rounded-lg border border-slate-300 bg-slate-200/70 text-[10px] text-slate-500 flex items-center justify-center font-semibold">
                            Khóa (Đã dừng)
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => openWeekEditor(student.id, student.fullName, w)}
                            className="w-full min-h-[54px] p-2 rounded-lg border border-dashed border-[var(--oe-border)] hover:border-[var(--oe-accent)] bg-[var(--oe-surface-alt)]/40 text-left space-y-1 transition-colors disabled:cursor-default"
                          >
                            {hasTags ? (
                              <>
                                <div className="flex flex-wrap gap-1">
                                  {entry.tags.map((t) => (
                                    <span
                                      key={t}
                                      className={`px-1.5 py-0.5 text-[10px] rounded border ${tagStyle(t, true)}`}
                                    >
                                      {t}
                                    </span>
                                  ))}
                                </div>
                                {entry.note && (
                                  <p className="text-[10px] text-[var(--oe-muted)] line-clamp-2">
                                    {entry.note}
                                  </p>
                                )}
                              </>
                            ) : (
                              <span className="text-[11px] text-[var(--oe-muted)]/75">
                                None
                              </span>
                            )}
                          </button>
                        )}
                      </td>
                    );
                  })}

                  <td className="p-2 text-center border-l border-[var(--oe-border)]">
                    {stopped ? (
                      <span className="text-[10px] font-semibold text-slate-500">Khóa</span>
                    ) : (
                      <span
                        className={`inline-flex flex-col items-center justify-center w-16 py-1.5 rounded-lg border font-bold ${rankBadgeStyle(
                          rating.rank,
                        )}`}
                      >
                        <span className="text-base leading-none">{rating.rank}</span>
                        <span className="text-[10px] font-mono opacity-85 mt-0.5">
                          {rating.pct}%
                        </span>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="oe-surface p-6 text-center text-xs text-[var(--oe-muted)]">
          Tài khoản không có quyền Xem bảng ở Mục K.
        </div>
      )}

      {/* Care Week Editor Modal */}
      {editingCell && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="oe-surface w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <div>
                <h3 className="text-sm font-bold">
                  Chăm sóc Tuần {editingCell.week} — {editingCell.studentName}
                </h3>
                <p className="text-[11px] text-[var(--oe-muted)]">
                  Lớp {activeClass.code} · Tháng {monthKey}
                </p>
              </div>
              <button type="button" onClick={() => setEditingCell(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="font-semibold">Chọn hoạt động chăm sóc (Bỏ chọn tất cả = None):</p>
              <div className="flex flex-wrap gap-1.5">
                {CARE_TAGS.map((tag) => {
                  const active = editingCell.tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleModalTag(tag)}
                      className={`px-2.5 py-1.5 rounded-md border text-xs transition-all ${tagStyle(tag, active)}`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {(editingCell.tags.includes('Urgent') || editingCell.tags.includes('Reissue')) && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 flex items-center gap-2 text-[11px]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Bắt buộc nhập ghi chú xử lý chi tiết khi chọn <strong>Reissue</strong> hoặc{' '}
                  <strong>Urgent</strong>!
                </span>
              </div>
            )}

            <div>
              <label className="block font-semibold mb-1">
                Ghi chú chăm sóc
                {(editingCell.tags.includes('Urgent') || editingCell.tags.includes('Reissue')) && (
                  <span className="text-red-600"> *</span>
                )}
              </label>
              <textarea
                rows={4}
                value={editingCell.note}
                onChange={(e) => setEditingCell({ ...editingCell, note: e.target.value })}
                placeholder="Nhập nội dung trao đổi phụ huynh, link video, phương án hỗ trợ..."
                className="w-full p-2.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="px-3.5 py-1.5 rounded border border-[var(--oe-border)]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveCell}
                className="px-4 py-1.5 font-semibold oe-accent-btn"
              >
                Lưu chăm sóc
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
