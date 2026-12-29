import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  CheckSquare,
  Eye,
  FolderClosed,
  Italic,
  Layers,
  MessageSquareText,
  Search,
  Underline,
  X,
} from 'lucide-react';
import { useOcean } from '../OceanContext';
import { ExportBar } from '../components/ExportBar';
import { getCurrentMonthStr, getTodayStr } from '../seedOceanData';
import type { ClassProgram, OceanClass, RemarkLabel, StudentRemarkEntry } from '../types';

export const REMARK_LABELS: {
  label: RemarkLabel;
  short: string;
  badgeClass: string;
  syncInfo: string;
}[] = [
  {
    label: 'Homework finished',
    short: 'Homework finished (Xanh lá)',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-400',
    syncInfo: 'Tự chấm DONE (100%) ở Mục C',
  },
  {
    label: 'Test cam',
    short: 'Test (Cam · bắt buộc nội dung)',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-400',
    syncInfo: 'Tự chấm TEST (100%) ở Mục C',
  },
  {
    label: 'Unfinished xanh',
    short: 'Unfinished xanh (Chưa đủ/Làm lại)',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-400',
    syncInfo: 'Tự chấm MISS (50%) ở Mục C',
  },
  {
    label: 'Absent',
    short: 'Absent (Xám · ghi chú tùy chọn)',
    badgeClass: 'bg-slate-200 text-slate-800 border-slate-400',
    syncInfo: 'Tự chấm ABSENT (0%) ở Mục C',
  },
  {
    label: 'Issue',
    short: 'Issue (Vàng · chỉ lưu nhận xét)',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-400',
    syncInfo: 'Không ghi đè chuyên cần Mục C',
  },
  {
    label: 'Unfinished đỏ',
    short: 'Unfinished đỏ (Chưa làm BTVN)',
    badgeClass: 'bg-red-100 text-red-900 border-red-400',
    syncInfo: 'Không ghi đè chuyên cần Mục C',
  },
  {
    label: 'Uncategorized',
    short: 'Uncategorized (Trắng · mặc định)',
    badgeClass: 'bg-white text-slate-600 border-slate-300',
    syncInfo: 'Chưa nhận xét · Khóa ô nhập nội dung',
  },
];

const PROGRAM_GROUPS: { key: ClassProgram; label: string; border: string; pill: string }[] = [
  { key: 'KINDY', label: 'Khối KINDY', border: 'border-amber-400', pill: 'bg-amber-50 text-amber-900' },
  { key: 'KIDS', label: 'Khối KIDS', border: 'border-sky-500', pill: 'bg-sky-50 text-sky-900' },
  { key: 'TEENS', label: 'Khối TEENS', border: 'border-red-500', pill: 'bg-red-50 text-red-900' },
  { key: 'IELTS', label: 'Khối IELTS', border: 'border-emerald-500', pill: 'bg-emerald-50 text-emerald-900' },
  { key: 'Custom', label: 'Lớp Custom', border: 'border-purple-500', pill: 'bg-purple-50 text-purple-900' },
  { key: 'Unassigned', label: 'Lớp chưa vào nhóm', border: 'border-slate-400', pill: 'bg-slate-100 text-slate-800' },
];

function getLabelMeta(label: RemarkLabel) {
  return REMARK_LABELS.find((l) => l.label === label) || REMARK_LABELS[6];
}

/** Safe React renderer for <b>, <i>, <u>, <br> without dangerouslySetInnerHTML */
export function renderFormattedRemark(html: string): React.ReactNode {
  const lines = html.replace(/\r?\n/g, '<br>').split(/<br\s*\/?>/i);
  return lines.map((line, lineIdx) => {
    const tokens = line.split(/(<\/?(?:b|i|u)>)/gi);
    let bold = false;
    let italic = false;
    let underline = false;

    return (
      <React.Fragment key={lineIdx}>
        {tokens.map((tok, tIdx) => {
          const low = tok.toLowerCase();
          if (low === '<b>') {
            bold = true;
            return null;
          }
          if (low === '</b>') {
            bold = false;
            return null;
          }
          if (low === '<i>') {
            italic = true;
            return null;
          }
          if (low === '</i>') {
            italic = false;
            return null;
          }
          if (low === '<u>') {
            underline = true;
            return null;
          }
          if (low === '</u>') {
            underline = false;
            return null;
          }
          if (!tok) return null;
          return (
            <span
              key={tIdx}
              className={`${bold ? 'font-bold' : ''} ${italic ? 'italic' : ''} ${underline ? 'underline' : ''}`}
            >
              {tok}
            </span>
          );
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

function buildClassDatesInMonth(cls: OceanClass | null, monthKey: string): { date: string; sessionNum: number }[] {
  if (!cls) return [];
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return [];
  const out: { date: string; sessionNum: number }[] = [];
  const d = new Date(y, m - 1, 1);
  let seq = 1;
  while (d.getMonth() === m - 1) {
    const jsDow = d.getDay();
    const isoDow = jsDow === 0 ? 7 : jsDow;
    const slots = cls.sessions.filter((s) => s.dayOfWeek === isoDow);
    if (slots.length > 0) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      slots.forEach(() => {
        out.push({ date: iso, sessionNum: seq });
        seq += 1;
      });
    }
    d.setDate(d.getDate() + 1);
  }
  return out;
}

export function ModuleLRemarks() {
  const {
    classesFile,
    remarksFile,
    currentUser,
    can,
    updateRemarksFile,
    syncRemarkToAttendance,
    notify,
    focusTarget,
    setFocusTarget,
  } = useOcean();

  const isAdmin = currentUser?.role === 'Admin';
  const canEdit = can('L', 'editTable');

  // Role-based default UI: Admin starts in folder/editor workspace; non-Admin starts in Monthly Summary view
  const [viewMode, setViewMode] = useState<'admin_folders' | 'monthly_summary'>(
    isAdmin ? 'admin_folders' : 'monthly_summary',
  );

  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthStr());
  const [searchText, setSearchText] = useState('');

  // Admin folder navigation
  const [openedClassId, setOpenedClassId] = useState<string | null>(
    focusTarget?.moduleId === 'L' && focusTarget.classId ? focusTarget.classId : null,
  );
  const [selectedDate, setSelectedDate] = useState<string>(getTodayStr());

  // Multi-select students for "Gán chung"
  const [checkedStudentIds, setCheckedStudentIds] = useState<string[]>([]);

  // Per-student or Bulk ("Gán chung") editor modal
  const [editorState, setEditorState] = useState<{
    mode: 'single' | 'bulk';
    studentIds: string[];
    title: string;
    label: RemarkLabel;
    content: string;
  } | null>(null);
  const editorTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Non-Admin "Xem chi tiết" modal
  const [detailModal, setDetailModal] = useState<{
    entry: StudentRemarkEntry;
    classCode: string;
    studentName: string;
    englishName: string;
  } | null>(null);

  const activeClass = useMemo(
    () => (openedClassId ? classesFile.classes.find((c) => c.id === openedClassId) || null : null),
    [classesFile.classes, openedClassId],
  );

  const classMonthDates = useMemo(
    () => buildClassDatesInMonth(activeClass, monthKey),
    [activeClass, monthKey],
  );

  // When opening a class or changing month, snap selectedDate to a real session date in that month if needed
  useEffect(() => {
    if (!activeClass) return;
    if (!selectedDate.startsWith(monthKey)) {
      if (classMonthDates.length > 0) {
        setSelectedDate(classMonthDates[classMonthDates.length - 1].date);
      } else {
        setSelectedDate(`${monthKey}-01`);
      }
    }
  }, [activeClass, classMonthDates, monthKey, selectedDate]);

  useEffect(() => {
    if (focusTarget?.moduleId !== 'L') return;
    if (focusTarget.classId) {
      setViewMode('admin_folders');
      setOpenedClassId(focusTarget.classId);
    }
    setFocusTarget(null);
  }, [focusTarget, setFocusTarget]);

  const activeSessionNum = useMemo(() => {
    const matched = classMonthDates.find((d) => d.date === selectedDate);
    if (matched) return matched.sessionNum;
    const day = Number(selectedDate.slice(8, 10)) || 1;
    return Math.max(1, Math.min(12, Math.ceil(day / 3)));
  }, [classMonthDates, selectedDate]);

  const applyFormatTag = (tag: 'b' | 'i' | 'u') => {
    if (!editorState || editorState.label === 'Uncategorized') return;
    const ta = editorTextareaRef.current;
    if (!ta) {
      setEditorState({
        ...editorState,
        content: `${editorState.content}<${tag}></${tag}>`,
      });
      return;
    }
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = editorState.content.slice(start, end) || 'văn bản';
    const next =
      editorState.content.slice(0, start) +
      `<${tag}>${selected}</${tag}>` +
      editorState.content.slice(end);
    setEditorState({ ...editorState, content: next });
  };

  const handleSaveRemark = () => {
    if (!editorState || !activeClass || !canEdit) return;
    const trimmed = editorState.content.trim();

    // Validation rules:
    // - Test cam: mandatory remark text!
    // - Absent: optional remark text
    // - Uncategorized: locks content (saves empty)
    if (editorState.label === 'Test cam' && !trimmed) {
      notify('error', 'Nhãn Test (Cam) bắt buộc phải nhập nội dung nhận xét trước khi lưu!');
      return;
    }

    const finalHtml =
      editorState.label === 'Uncategorized' ? '' : trimmed.replace(/\r?\n/g, '<br>');

    updateRemarksFile((prev) => {
      const nextRemarks = { ...prev.remarks };
      editorState.studentIds.forEach((stId) => {
        const key = `${activeClass.id}__${selectedDate}__${stId}`;
        nextRemarks[key] = {
          id: `rmk_${stId}_${selectedDate}`,
          classId: activeClass.id,
          studentId: stId,
          date: selectedDate,
          sessionNum: activeSessionNum,
          label: editorState.label,
          contentHtml: finalHtml,
          author: currentUser?.displayName || 'Admin',
          updatedAt: getTodayStr(),
        };
      });
      return { ...prev, remarks: nextRemarks };
    });

    // Auto-sync Module C attendance according to exact v1.3 mapping!
    // Homework finished -> DONE, Test cam -> TEST, Unfinished xanh -> MISS, Absent -> ABSENT
    // Issue / Unfinished đỏ / Uncategorized -> null (DOES NOT overwrite Module C!)
    editorState.studentIds.forEach((stId) => {
      syncRemarkToAttendance(
        activeClass.id,
        stId,
        selectedDate,
        activeSessionNum,
        editorState.label,
      );
    });

    notify(
      'success',
      `Đã lưu nhận xét (${editorState.label}) cho ${editorState.studentIds.length} học viên.`,
    );
    setEditorState(null);
    setCheckedStudentIds([]);
  };

  // Monthly Summary Data (for Non-Admin roles OR Admin preview): grouped by Class -> Date, HIDING unremarked/Uncategorized cards!
  const monthlySummaryGroups = useMemo(() => {
    const classMap = new Map<string, OceanClass>(classesFile.classes.map((c) => [c.id, c]));
    const byClassDate = new Map<
      string,
      {
        classId: string;
        classCode: string;
        program: ClassProgram;
        date: string;
        items: { entry: StudentRemarkEntry; studentName: string; englishName: string }[];
      }
    >();

    const q = searchText.trim().toLowerCase();

    Object.values(remarksFile.remarks).forEach((entry) => {
      if (!entry.date.startsWith(monthKey)) return;
      // Hide unremarked / Uncategorized cards in Monthly Summary view!
      if (entry.label === 'Uncategorized') return;
      if (!entry.contentHtml.trim() && entry.label !== 'Absent') return;

      const cls = classMap.get(entry.classId);
      if (!cls) return;
      const st = cls.students.find((s) => s.id === entry.studentId);
      const studentName = st?.fullName || 'Học viên';
      const englishName = st?.englishName || '';

      if (
        q &&
        !cls.code.toLowerCase().includes(q) &&
        !studentName.toLowerCase().includes(q) &&
        !entry.contentHtml.toLowerCase().includes(q)
      ) {
        return;
      }

      const groupKey = `${cls.id}__${entry.date}`;
      if (!byClassDate.has(groupKey)) {
        byClassDate.set(groupKey, {
          classId: cls.id,
          classCode: cls.code,
          program: cls.program,
          date: entry.date,
          items: [],
        });
      }
      byClassDate.get(groupKey)!.items.push({ entry, studentName, englishName });
    });

    return Array.from(byClassDate.values()).sort((a, b) => {
      const d = b.date.localeCompare(a.date);
      return d !== 0 ? d : a.classCode.localeCompare(b.classCode);
    });
  }, [classesFile.classes, monthKey, remarksFile.remarks, searchText]);

  const exportColumns = [
    { key: 'date', label: 'Ngày học' },
    { key: 'cls', label: 'Lớp' },
    { key: 'student', label: 'Học viên' },
    { key: 'label', label: 'Nhãn' },
    { key: 'content', label: 'Nội dung nhận xét' },
    { key: 'author', label: 'Người nhận xét' },
  ];

  const exportRows = useMemo(
    () =>
      monthlySummaryGroups.flatMap((g) =>
        g.items.map((it) => ({
          id: it.entry.id,
          cells: {
            date: g.date,
            cls: g.classCode,
            student: it.studentName,
            label: it.entry.label,
            content: it.entry.contentHtml.replace(/<[^>]+>/g, ' ').trim(),
            author: it.entry.author,
          },
        })),
      ),
    [monthlySummaryGroups],
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="oe-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <MessageSquareText className="w-4 h-4 text-[var(--oe-accent)]" />
            Mục L – Nhận xét học viên
          </h2>
          <p className="text-xs text-[var(--oe-muted)] mt-0.5">
            Tự động lưu lên đám mây (Cloud) · Đồng bộ chuyên cần Mục C theo 6+1 nhãn màu
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
          />

          {(isAdmin || canEdit) && (
            <div className="inline-flex rounded-md border border-[var(--oe-border)] overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setViewMode('admin_folders')}
                className={`px-3 py-1.5 font-semibold inline-flex items-center gap-1 ${
                  viewMode === 'admin_folders' ? 'oe-accent-btn' : 'bg-[var(--oe-surface-alt)]'
                }`}
              >
                <FolderClosed className="w-3.5 h-3.5" />
                Thư mục lớp (Nhập NX)
              </button>
              <button
                type="button"
                onClick={() => setViewMode('monthly_summary')}
                className={`px-3 py-1.5 font-semibold inline-flex items-center gap-1 ${
                  viewMode === 'monthly_summary' ? 'oe-accent-btn' : 'bg-[var(--oe-surface-alt)]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Tổng hợp tháng
              </button>
            </div>
          )}

          <ExportBar
            moduleId="L"
            title={`TỔNG HỢP NHẬN XÉT HỌC VIÊN — THÁNG ${monthKey}`}
            filenameBase={`ocean-nhan-xet-${monthKey}`}
            columns={exportColumns}
            rows={exportRows}
          />
        </div>
      </div>

      {/* 6+1 Labels & Auto-Sync Reference Strip */}
      <div className="oe-surface p-2.5 flex flex-wrap items-center gap-1.5 text-[10px]">
        {REMARK_LABELS.map((item) => (
          <span
            key={item.label}
            title={item.syncInfo}
            className={`px-2 py-0.5 rounded border font-bold ${item.badgeClass}`}
          >
            {item.label}
            <span className="font-normal opacity-80 ml-1">({item.syncInfo})</span>
          </span>
        ))}
      </div>

      {/* ==================== VIEW A: NON-ADMIN MONTHLY SUMMARY (HIDES UNREMARKED) ==================== */}
      {viewMode === 'monthly_summary' ? (
        <div className="space-y-4">
          <div className="oe-surface p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--oe-muted)]" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Tìm theo lớp, tên học viên, nội dung nhận xét..."
                className="w-full pl-8 pr-3 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              />
            </div>
            <span className="text-[11px] text-[var(--oe-muted)]">
              Hiển thị các nhận xét đã lưu trong tháng <strong>{monthKey}</strong> (tự ẩn thẻ chưa nhận xét)
            </span>
          </div>

          {monthlySummaryGroups.length === 0 ? (
            <div className="oe-surface p-8 text-center text-xs text-[var(--oe-muted)]">
              Chưa có nhận xét nào được lưu trong tháng {monthKey}.
            </div>
          ) : (
            monthlySummaryGroups.map((grp) => (
              <section key={`${grp.classId}_${grp.date}`} className="oe-surface p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--oe-border)] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-sm text-[var(--oe-accent)]">
                      {grp.classCode}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] font-mono text-[11px] font-bold">
                      Ngày {grp.date}
                    </span>
                  </div>
                  <span className="text-[11px] text-[var(--oe-muted)]">
                    {grp.items.length} học viên đã có nhận xét
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {grp.items.map(({ entry, studentName, englishName }) => {
                    const meta = getLabelMeta(entry.label);
                    return (
                      <div
                        key={entry.id}
                        className="p-3 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/55 flex flex-col justify-between gap-2 text-xs"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold">{studentName}</p>
                              {englishName && (
                                <p className="text-[10px] text-[var(--oe-muted)]">{englishName}</p>
                              )}
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${meta.badgeClass}`}
                            >
                              {entry.label}
                            </span>
                          </div>
                          <div className="text-[11px] line-clamp-3 leading-relaxed">
                            {entry.contentHtml ? (
                              renderFormattedRemark(entry.contentHtml)
                            ) : (
                              <span className="italic text-[var(--oe-muted)]">(Không có ghi chú thêm)</span>
                            )}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-[var(--oe-border)] flex items-center justify-between text-[10px]">
                          <span className="text-[var(--oe-muted)]">Bởi: {entry.author}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDetailModal({
                                entry,
                                classCode: grp.classCode,
                                studentName,
                                englishName,
                              })
                            }
                            className="px-2.5 py-1 rounded oe-accent-btn font-semibold inline-flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            Xem chi tiết
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      ) : !activeClass ? (
        /* ==================== VIEW B1: ADMIN CLASS FOLDER CARDS ==================== */
        <div className="space-y-4">
          <div className="oe-surface p-3 flex items-center justify-between gap-2 text-xs">
            <div className="relative flex-1 max-w-md">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--oe-muted)]" />
              <input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Tìm thư mục lớp..."
                className="w-full pl-8 pr-3 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              />
            </div>
            <span className="text-[11px] text-[var(--oe-muted)]">
              Chọn thư mục lớp để chấm nhận xét từng buổi học trong tháng {monthKey}
            </span>
          </div>

          {PROGRAM_GROUPS.map((grp) => {
            const q = searchText.trim().toLowerCase();
            const list = classesFile.classes.filter(
              (c) =>
                c.program === grp.key &&
                (!q || c.code.toLowerCase().includes(q) || c.cmName.toLowerCase().includes(q)),
            );
            if (list.length === 0) return null;

            return (
              <section key={grp.key} className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--oe-muted)]">
                  {grp.label} ({list.length} lớp)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {list.map((cls) => {
                    const monthRemarksCount = Object.values(remarksFile.remarks).filter(
                      (r) =>
                        r.classId === cls.id &&
                        r.date.startsWith(monthKey) &&
                        r.label !== 'Uncategorized',
                    ).length;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          setOpenedClassId(cls.id);
                          setCheckedStudentIds([]);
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
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${grp.pill}`}>
                            {cls.students.length} HV
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--oe-muted)] truncate">
                          CM: <strong>{cls.cmName}</strong>
                        </p>
                        <div className="pt-1 border-t border-[var(--oe-border)] flex justify-between text-[10px]">
                          <span className="text-[var(--oe-muted)]">Nhận xét tháng {monthKey}:</span>
                          <span className="font-mono font-bold text-[var(--oe-accent)]">
                            {monthRemarksCount} lượt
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
      ) : (
        /* ==================== VIEW B2: ADMIN INSIDE CLASS — PICK DATE & WRITE/BULK REMARKS ==================== */
        <div className="space-y-4">
          <div className="oe-surface p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setOpenedClassId(null);
                    setCheckedStudentIds([]);
                  }}
                  className="px-2.5 py-1.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-semibold inline-flex items-center gap-1"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Thư mục lớp
                </button>
                <div>
                  <h3 className="text-sm font-extrabold">
                    Nhận xét lớp {activeClass.code} ({activeClass.students.length} HV)
                  </h3>
                  <p className="text-[11px] text-[var(--oe-muted)]">
                    Ngày đang chọn: <strong className="font-mono">{selectedDate}</strong> (Buổi {activeSessionNum})
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    if (e.target.value.slice(0, 7) !== monthKey) {
                      setMonthKey(e.target.value.slice(0, 7));
                    }
                  }}
                  className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                />

                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (checkedStudentIds.length === activeClass.students.length) {
                          setCheckedStudentIds([]);
                        } else {
                          setCheckedStudentIds(activeClass.students.map((s) => s.id));
                        }
                      }}
                      className="px-3 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-semibold inline-flex items-center gap-1"
                    >
                      <CheckSquare className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
                      {checkedStudentIds.length === activeClass.students.length
                        ? 'Bỏ chọn toàn bộ'
                        : 'Chọn toàn bộ'}
                    </button>

                    <button
                      type="button"
                      disabled={checkedStudentIds.length === 0}
                      onClick={() =>
                        setEditorState({
                          mode: 'bulk',
                          studentIds: [...checkedStudentIds],
                          title: `Gán chung cho ${checkedStudentIds.length} học viên (${activeClass.code})`,
                          label: 'Homework finished',
                          content: '',
                        })
                      }
                      className="px-3.5 py-1.5 font-bold oe-accent-btn disabled:opacity-50"
                    >
                      Gán chung ({checkedStudentIds.length})
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Quick session date pills in the selected month */}
            {classMonthDates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--oe-border)]">
                <span className="text-[11px] font-semibold text-[var(--oe-muted)]">
                  Các buổi học tháng {monthKey}:
                </span>
                {classMonthDates.map((d) => {
                  const active = d.date === selectedDate;
                  return (
                    <button
                      key={`${d.date}_${d.sessionNum}`}
                      type="button"
                      onClick={() => setSelectedDate(d.date)}
                      className={`px-2 py-1 rounded border font-mono text-[11px] font-semibold ${
                        active
                          ? 'oe-accent-btn border-transparent'
                          : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:border-[var(--oe-accent)]'
                      }`}
                    >
                      B{d.sessionNum} · {d.date.slice(8, 10)}/{d.date.slice(5, 7)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Student cards for this class & date */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {activeClass.students.map((st) => {
              const key = `${activeClass.id}__${selectedDate}__${st.id}`;
              const existing = remarksFile.remarks[key];
              const label: RemarkLabel = existing?.label || 'Uncategorized';
              const meta = getLabelMeta(label);
              const checked = checkedStudentIds.includes(st.id);

              return (
                <div
                  key={st.id}
                  className={`oe-surface p-3.5 space-y-2.5 text-xs border-2 transition-all ${
                    checked ? 'border-[var(--oe-accent)]' : 'border-[var(--oe-border)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-start gap-2 cursor-pointer">
                      {canEdit && (
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCheckedStudentIds((prev) =>
                              prev.includes(st.id)
                                ? prev.filter((id) => id !== st.id)
                                : [...prev, st.id],
                            )
                          }
                          className="mt-0.5"
                        />
                      )}
                      <div>
                        <p className="font-bold">{st.fullName}</p>
                        <p className="text-[10px] text-[var(--oe-muted)] font-mono">
                          {st.englishName} · {st.studentCode}
                        </p>
                      </div>
                    </label>

                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${meta.badgeClass}`}
                    >
                      {label}
                    </span>
                  </div>

                  <div className="min-h-[54px] p-2.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] text-[11px] leading-relaxed">
                    {existing && existing.contentHtml ? (
                      renderFormattedRemark(existing.contentHtml)
                    ) : (
                      <span className="italic text-[var(--oe-muted)]">
                        {label === 'Uncategorized'
                          ? 'Chưa nhận xét (Uncategorized)'
                          : 'Không có ghi chú thêm'}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-[var(--oe-muted)]">
                      {existing ? `Cập nhật: ${existing.updatedAt} (${existing.author})` : 'Chưa lưu'}
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditorState({
                            mode: 'single',
                            studentIds: [st.id],
                            title: `Nhận xét: ${st.fullName} (${st.englishName})`,
                            label,
                            content: existing
                              ? existing.contentHtml.replace(/<br\s*\/?>/gi, '\n')
                              : '',
                          })
                        }
                        className="px-3 py-1 rounded oe-accent-btn font-semibold"
                      >
                        Viết / Sửa NX
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== SINGLE / BULK REMARK EDITOR MODAL ==================== */}
      {editorState && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="oe-surface w-full max-w-lg p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <div>
                <h3 className="text-sm font-bold">{editorState.title}</h3>
                <p className="text-[11px] text-[var(--oe-muted)]">
                  Ngày {selectedDate} (Buổi {activeSessionNum}) ·{' '}
                  {getLabelMeta(editorState.label).syncInfo}
                </p>
              </div>
              <button type="button" onClick={() => setEditorState(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 6+1 Label Picker */}
            <div className="space-y-1.5">
              <p className="font-semibold">Chọn nhãn phân loại (6+1 nhãn):</p>
              <div className="flex flex-wrap gap-1.5">
                {REMARK_LABELS.map((item) => {
                  const active = editorState.label === item.label;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() =>
                        setEditorState({
                          ...editorState,
                          label: item.label,
                          content: item.label === 'Uncategorized' ? '' : editorState.content,
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-md border font-bold text-[11px] transition-all ${
                        item.badgeClass
                      } ${active ? 'ring-2 ring-[var(--oe-accent)] scale-[1.02]' : 'opacity-75 hover:opacity-100'}`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Formatting Toolbar (B / I / U) + Line-break Preserving Editor */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-semibold">
                  Nội dung nhận xét
                  {editorState.label === 'Test cam' && <span className="text-red-600"> * (Bắt buộc)</span>}
                  {editorState.label === 'Absent' && (
                    <span className="text-[var(--oe-muted)] font-normal"> (Tùy chọn)</span>
                  )}
                  {editorState.label === 'Uncategorized' && (
                    <span className="text-red-600 font-normal"> (Đã khóa vì nhãn Uncategorized)</span>
                  )}
                </label>

                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={editorState.label === 'Uncategorized'}
                    onClick={() => applyFormatTag('b')}
                    className="p-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)] disabled:opacity-40"
                    title="In đậm (B)"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={editorState.label === 'Uncategorized'}
                    onClick={() => applyFormatTag('i')}
                    className="p-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)] disabled:opacity-40"
                    title="In nghiêng (I)"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={editorState.label === 'Uncategorized'}
                    onClick={() => applyFormatTag('u')}
                    className="p-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)] disabled:opacity-40"
                    title="Gạch chân (U)"
                  >
                    <Underline className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <textarea
                ref={editorTextareaRef}
                rows={5}
                disabled={editorState.label === 'Uncategorized'}
                value={editorState.content}
                onChange={(e) => setEditorState({ ...editorState, content: e.target.value })}
                placeholder={
                  editorState.label === 'Uncategorized'
                    ? 'Hãy chọn 1 trong 6 nhãn màu bên trên để mở khóa nhập nội dung nhận xét...'
                    : 'Nhập nhận xét buổi học (nhấn Enter để giữ xuống dòng, chọn chữ rồi bấm B / I / U để định dạng)...'
                }
                className="w-full p-3 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] disabled:opacity-55 disabled:cursor-not-allowed"
              />

              {editorState.content.trim() && editorState.label !== 'Uncategorized' && (
                <div className="p-2.5 rounded-lg border border-dashed border-[var(--oe-border)] bg-[var(--oe-surface)]">
                  <p className="text-[10px] font-bold text-[var(--oe-muted)] uppercase mb-1">
                    Xem trước hiển thị:
                  </p>
                  <div className="leading-relaxed">
                    {renderFormattedRemark(editorState.content)}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--oe-border)]">
              <button
                type="button"
                onClick={() => setEditorState(null)}
                className="px-3.5 py-1.5 rounded border border-[var(--oe-border)]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveRemark}
                className="px-4 py-1.5 font-bold oe-accent-btn"
              >
                Lưu nhận xét
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== NON-ADMIN DETAIL MODAL ("Xem chi tiết") ==================== */}
      {detailModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="oe-surface w-full max-w-lg p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-2 border-b border-[var(--oe-border)] pb-3">
              <div>
                <h3 className="text-sm font-extrabold">
                  {detailModal.studentName}{' '}
                  {detailModal.englishName ? `(${detailModal.englishName})` : ''}
                </h3>
                <p className="text-[11px] text-[var(--oe-muted)] mt-0.5">
                  Lớp <strong className="font-mono">{detailModal.classCode}</strong> · Ngày{' '}
                  <strong className="font-mono">{detailModal.entry.date}</strong> · Người nhận xét:{' '}
                  <strong>{detailModal.entry.author}</strong>
                </p>
              </div>
              <button type="button" onClick={() => setDetailModal(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <span
                className={`inline-block px-2.5 py-1 rounded border font-bold ${
                  getLabelMeta(detailModal.entry.label).badgeClass
                }`}
              >
                {detailModal.entry.label}
              </span>
            </div>

            <div className="p-3.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] text-xs leading-relaxed whitespace-pre-wrap">
              {detailModal.entry.contentHtml ? (
                renderFormattedRemark(detailModal.entry.contentHtml)
              ) : (
                <span className="italic text-[var(--oe-muted)]">(Không có nội dung ghi chú thêm)</span>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="px-4 py-1.5 font-semibold oe-accent-btn"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
