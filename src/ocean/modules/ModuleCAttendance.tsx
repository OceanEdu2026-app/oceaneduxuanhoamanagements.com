import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { ArrowRightLeft, ClipboardCheck, FileSpreadsheet, Info } from 'lucide-react';
import { useOcean } from '../OceanContext';
import { ExportBar } from '../components/ExportBar';
import { getCurrentMonthStr } from '../seedOceanData';
import type { AttendanceCode, ClassStudent, OceanClass } from '../types';

const STATUS_OPTIONS: AttendanceCode[] = [
  'DONE',
  'APPLIED',
  'TEST',
  'MISS',
  'ABSENT',
  'NONE',
  'MOVED',
];

function statusWeight(code?: AttendanceCode): number | null {
  switch (code) {
    case 'DONE':
    case 'APPLIED':
    case 'TEST':
      return 1;
    case 'MISS':
      return 0.5;
    case 'ABSENT':
    case 'NONE':
      return 0;
    case 'MOVED':
    case 'Unavailable':
    default:
      return null;
  }
}

function statusPillClass(code?: AttendanceCode): string {
  switch (code) {
    case 'DONE':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'APPLIED':
      return 'bg-teal-100 text-teal-900 border-teal-300';
    case 'TEST':
      return 'bg-orange-100 text-orange-900 border-orange-300';
    case 'MISS':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'ABSENT':
      return 'bg-red-100 text-red-900 border-red-300';
    case 'NONE':
      return 'bg-slate-100 text-slate-700 border-slate-300';
    case 'MOVED':
      return 'bg-purple-100 text-purple-900 border-purple-300';
    case 'Unavailable':
      return 'bg-slate-200 text-slate-500 border-slate-300';
    default:
      return 'bg-[var(--oe-surface)] text-[var(--oe-muted)] border-[var(--oe-border)]';
  }
}

interface MonthSessionCol {
  sessionNum: number; // 1-based index within the month
  dateIso: string; // YYYY-MM-DD
  shortLabel: string; // dd/MM
  timeLabel: string; // HH:mm
  slotIndexSameDay: number;
}

/** Generate every individual class session in monthKey (YYYY-MM), supporting 2+ sessions on the same day */
function buildMonthSessions(cls: OceanClass | null, monthKey: string): MonthSessionCol[] {
  if (!cls) return [];
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return [];

  const cols: MonthSessionCol[] = [];
  const d = new Date(y, m - 1, 1);
  let seq = 1;

  while (d.getMonth() === m - 1) {
    const jsDow = d.getDay();
    const isoDow = jsDow === 0 ? 7 : jsDow;
    const dateIso = `${y}-${String(m).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const matchingSlots = cls.sessions
      .filter((s) => s.dayOfWeek === isoDow)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    matchingSlots.forEach((slot, idx) => {
      cols.push({
        sessionNum: seq,
        dateIso,
        shortLabel: `${String(d.getDate()).padStart(2, '0')}/${String(m).padStart(2, '0')}`,
        timeLabel: slot.startTime,
        slotIndexSameDay: idx + 1,
      });
      seq += 1;
    });

    d.setDate(d.getDate() + 1);
  }

  // Fallback to 8 sessions if class has no schedule slots yet
  if (cols.length === 0) {
    for (let i = 1; i <= 8; i += 1) {
      cols.push({
        sessionNum: i,
        dateIso: `${monthKey}-${String(Math.min(28, i * 3)).padStart(2, '0')}`,
        shortLabel: `B${i}`,
        timeLabel: '',
        slotIndexSameDay: 1,
      });
    }
  }
  return cols;
}

interface AttendanceStudentRow {
  student: ClassStudent;
  rowKind: 'active' | 'transferred_out' | 'stopped';
  transferDate?: string;
  transferredToClassCode?: string;
  transferredToClassId?: string;
  rate: number | null;
  scoredCount: number;
}

export function ModuleCAttendance() {
  const {
    classesFile,
    remarksFile,
    can,
    updateRemarksFile,
    notify,
    focusTarget,
    setFocusTarget,
  } = useOcean();

  const canEdit = can('C', 'editTable');
  const [selectedClassId, setSelectedClassId] = useState<string>(
    focusTarget?.moduleId === 'C' && focusTarget.classId
      ? focusTarget.classId
      : classesFile.classes[0]?.id || '',
  );
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthStr());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const excelInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (focusTarget?.moduleId === 'C' && focusTarget.classId) {
      setSelectedClassId(focusTarget.classId);
      setFocusTarget(null);
    }
  }, [focusTarget, setFocusTarget]);

  const activeClass = useMemo(
    () => classesFile.classes.find((c) => c.id === selectedClassId) || classesFile.classes[0] || null,
    [classesFile.classes, selectedClassId],
  );

  const monthSessions = useMemo(
    () => buildMonthSessions(activeClass, monthKey),
    [activeClass, monthKey],
  );

  const getCellCode = (studentId: string, sessionNum: number): AttendanceCode | '' => {
    if (!activeClass) return '';
    return remarksFile.attendance[`${activeClass.id}__${monthKey}__${studentId}__${sessionNum}`] || '';
  };

  const setCellCode = (studentId: string, sessionNum: number, val: AttendanceCode | '') => {
    if (!activeClass || !canEdit) return;
    const key = `${activeClass.id}__${monthKey}__${studentId}__${sessionNum}`;
    updateRemarksFile((prev) => {
      const next = { ...prev.attendance };
      if (!val) {
        delete next[key];
      } else {
        next[key] = val;
      }
      return { ...prev, attendance: next };
    });
  };

  // Build unified student rows: Active -> Transferred-out (in transfer month ONLY) -> Stopped (bottom, Unavailable)
  const studentRows = useMemo<AttendanceStudentRow[]>(() => {
    if (!activeClass) return [];

    const calcRate = (
      studentId: string,
      transferCutoffDate?: string,
    ): { rate: number | null; scoredCount: number } => {
      let sum = 0;
      let count = 0;
      monthSessions.forEach((col) => {
        if (transferCutoffDate && col.dateIso >= transferCutoffDate) return;
        const code =
          remarksFile.attendance[`${activeClass.id}__${monthKey}__${studentId}__${col.sessionNum}`];
        const w = statusWeight(code);
        if (w !== null) {
          sum += w;
          count += 1;
        }
      });
      return { rate: count > 0 ? Math.round((sum / count) * 100) : null, scoredCount: count };
    };

    const activeRows: AttendanceStudentRow[] = activeClass.students.map((st) => {
      const { rate, scoredCount } = calcRate(st.id);
      return { student: st, rowKind: 'active', rate, scoredCount };
    });

    // Find students who transferred OUT of activeClass during this exact monthKey!
    // (Starting next month, their transfer month < monthKey so they are automatically removed from old class!)
    const transferredOutRows: AttendanceStudentRow[] = [];
    classesFile.classes.forEach((otherCls) => {
      if (otherCls.id === activeClass.id) return;
      otherCls.students.forEach((st) => {
        const matchedTransfer = (st.transferHistory || []).find(
          (tr) => tr.fromClassCode === activeClass.code && tr.date.startsWith(monthKey),
        );
        const fallbackTransfer =
          !matchedTransfer &&
          st.transferredFromClass === activeClass.code &&
          st.transferredAt &&
          st.transferredAt.startsWith(monthKey)
            ? { date: st.transferredAt, toClassCode: otherCls.code }
            : null;

        const trInfo = matchedTransfer || fallbackTransfer;
        if (trInfo) {
          const { rate, scoredCount } = calcRate(st.id, trInfo.date);
          transferredOutRows.push({
            student: st,
            rowKind: 'transferred_out',
            transferDate: trInfo.date,
            transferredToClassCode: trInfo.toClassCode || otherCls.code,
            transferredToClassId: otherCls.id,
            rate,
            scoredCount,
          });
        }
      });
    });

    // Stopped students from activeClass (pushed to bottom, all cells disabled Unavailable)
    const stoppedRows: AttendanceStudentRow[] = classesFile.stoppedStudents
      .filter((s) => s.fromClassId === activeClass.id)
      .map((s) => ({
        student: s.student,
        rowKind: 'stopped',
        rate: null,
        scoredCount: 0,
      }));

    return [...activeRows, ...transferredOutRows, ...stoppedRows];
  }, [activeClass, classesFile.classes, classesFile.stoppedStudents, monthKey, monthSessions, remarksFile.attendance]);

  // 5 distribution buckets below table: 100%, >90%, 40%-80%, <40%, <20%
  const distribution = useMemo(() => {
    const scored = studentRows.filter((r) => r.rowKind !== 'stopped' && r.rate !== null);
    const total = scored.length;
    const eq100 = scored.filter((r) => (r.rate ?? 0) === 100).length;
    const gt90 = scored.filter((r) => (r.rate ?? 0) > 90).length;
    const mid40to80 = scored.filter((r) => (r.rate ?? 0) >= 40 && (r.rate ?? 0) <= 80).length;
    const lt40 = scored.filter((r) => (r.rate ?? 0) < 40).length;
    const lt20 = scored.filter((r) => (r.rate ?? 0) < 20).length;
    const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
    return { total, eq100, gt90, mid40to80, lt40, lt20, pct };
  }, [studentRows]);

  // Excel import: reads from row 2 (index 1) using header: 1, without wiping empty cells!
  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeClass || !canEdit) return;

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });

      if (rawRows.length < 2) {
        notify('warning', 'File Excel không có dữ liệu từ dòng 2 trở đi.');
        return;
      }

      const validCodes = new Set<string>(STATUS_OPTIONS);
      let updatedCells = 0;
      const patch: Record<string, AttendanceCode> = {};

      // Start reading from row 2 (index 1)
      for (let r = 1; r < rawRows.length; r += 1) {
        const row = rawRows[r] as unknown[];
        if (!Array.isArray(row) || row.length < 2) continue;

        // Match student by code (col 0) or fullName (col 1) or englishName
        const col0 = String(row[0] ?? '').trim().toLowerCase();
        const col1 = String(row[1] ?? '').trim().toLowerCase();
        const matched = activeClass.students.find(
          (st) =>
            (col0 && (st.studentCode.toLowerCase() === col0 || st.fullName.toLowerCase() === col0)) ||
            (col1 && (st.fullName.toLowerCase() === col1 || st.studentCode.toLowerCase() === col1)),
        );
        if (!matched) continue;

        // Determine where session columns begin (col index 2 if col0=code & col1=name, else col 1)
        const startCol = col0 && col1 && matched.fullName.toLowerCase() === col1 ? 2 : 1;

        for (let c = 0; c < monthSessions.length; c += 1) {
          const rawVal = String(row[startCol + c] ?? '').trim().toUpperCase();
          // Preserve existing cells when Excel cell is empty!
          if (!rawVal) continue;
          if (validCodes.has(rawVal)) {
            const sNum = monthSessions[c].sessionNum;
            patch[`${activeClass.id}__${monthKey}__${matched.id}__${sNum}`] =
              rawVal as AttendanceCode;
            updatedCells += 1;
          }
        }
      }

      if (updatedCells === 0) {
        notify(
          'warning',
          'Không khớp được ô chuyên cần nào từ dòng 2 (kiểm tra Mã HV / Họ tên và mã DONE, APPLIED, TEST, MISS, ABSENT, NONE).',
        );
        return;
      }

      updateRemarksFile((prev) => ({
        ...prev,
        attendance: { ...prev.attendance, ...patch },
      }));
      notify(
        'success',
        `Đã nhập ${updatedCells} ô chuyên cần tháng ${monthKey} từ Excel (giữ nguyên các ô trống).`,
      );
    } catch {
      notify('error', 'Không thể đọc tệp Excel chuyên cần.');
    }
  };

  const exportColumns = useMemo(
    () => [
      { key: 'code', label: 'Mã HV' },
      { key: 'name', label: 'Họ tên học viên' },
      ...monthSessions.map((s) => ({
        key: `s${s.sessionNum}`,
        label: `B${s.sessionNum} (${s.shortLabel})`,
      })),
      { key: 'rate', label: 'Tỉ lệ %' },
    ],
    [monthSessions],
  );

  const exportRows = useMemo(
    () =>
      studentRows.map((row) => {
        const cells: Record<string, string | number> = {
          code: row.student.studentCode,
          name:
            row.rowKind === 'stopped'
              ? `${row.student.fullName} (Đã dừng)`
              : row.rowKind === 'transferred_out'
                ? `${row.student.fullName} (Chuyển → ${row.transferredToClassCode})`
                : row.student.fullName,
          rate: row.rowKind === 'stopped' ? 'Unavailable' : row.rate !== null ? `${row.rate}%` : '—',
        };
        monthSessions.forEach((s) => {
          if (row.rowKind === 'stopped') {
            cells[`s${s.sessionNum}`] = 'Unavailable';
          } else if (row.rowKind === 'transferred_out' && row.transferDate && s.dateIso >= row.transferDate) {
            cells[`s${s.sessionNum}`] = 'MOVED';
          } else {
            cells[`s${s.sessionNum}`] = getCellCode(row.student.id, s.sessionNum) || '-';
          }
        });
        return { id: `${row.rowKind}_${row.student.id}`, cells };
      }),
    [monthSessions, studentRows, remarksFile.attendance, activeClass, monthKey],
  );

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="oe-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-[var(--oe-accent)]" />
            Mục C – Theo dõi chuyên cần
          </h2>
          <p className="text-xs text-[var(--oe-muted)] mt-0.5">
            Tách từng buổi học thực tế trong tháng (hỗ trợ 2 buổi/ngày) · Liên thông trực tiếp Mục A &amp; tự đồng bộ nhãn từ Mục L
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
          />

          <select
            value={activeClass?.id || ''}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              setSelectedIds([]);
            }}
            className="px-2.5 py-1.5 text-xs rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-semibold"
          >
            {classesFile.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} ({c.students.length} HV)
              </option>
            ))}
          </select>

          {canEdit && (
            <>
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => void handleExcelImport(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => excelInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-semibold rounded-md border border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 inline-flex items-center gap-1.5"
                title="Đọc từ dòng 2, khớp buổi học và giữ nguyên các ô trống"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Nhập Excel (từ dòng 2)
              </button>
            </>
          )}

          <ExportBar
            moduleId="C"
            title={`BẢNG CHUYÊN CẦN LỚP ${activeClass?.code || ''} — THÁNG ${monthKey}`}
            filenameBase={`ocean-chuyen-can-${activeClass?.code || 'lop'}-${monthKey}`}
            columns={exportColumns}
            rows={exportRows}
            selectedRowIds={selectedIds}
          />
        </div>
      </div>

      {/* Weight Legend */}
      <div className="oe-surface p-2.5 flex flex-wrap items-center gap-2 text-[11px]">
        <span className="font-bold text-[var(--oe-muted)] inline-flex items-center gap-1">
          <Info className="w-3.5 h-3.5" /> Trọng số:
        </span>
        <span className="px-2 py-0.5 rounded border bg-emerald-100 text-emerald-900 border-emerald-300 font-bold">
          DONE / APPLIED / TEST = 100%
        </span>
        <span className="px-2 py-0.5 rounded border bg-amber-100 text-amber-900 border-amber-300 font-bold">
          MISS = 50%
        </span>
        <span className="px-2 py-0.5 rounded border bg-red-100 text-red-900 border-red-300 font-bold">
          ABSENT / NONE = 0%
        </span>
        <span className="px-2 py-0.5 rounded border bg-purple-100 text-purple-900 border-purple-300 font-bold">
          MOVED = Không tính %
        </span>
        <span className="ml-auto text-[var(--oe-muted)]">
          Cảnh báo hàng: <strong className="text-emerald-700">&gt;80% Xanh</strong> ·{' '}
          <strong className="text-red-600">&lt;50% Đỏ</strong>
        </span>
      </div>

      {/* Attendance Table */}
      {can('C', 'viewTable') ? (
        <div className="oe-surface overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
                <th className="p-2 w-8 text-center">
                  <input
                    type="checkbox"
                    checked={studentRows.length > 0 && selectedIds.length === studentRows.length}
                    onChange={(e) =>
                      setSelectedIds(
                        e.target.checked
                          ? studentRows.map((r) => `${r.rowKind}_${r.student.id}`)
                          : [],
                      )
                    }
                  />
                </th>
                <th className="p-2 w-10 text-center">STT</th>
                <th className="p-2 min-w-[190px]">Học viên</th>
                {monthSessions.map((s) => (
                  <th
                    key={s.sessionNum}
                    className="p-1.5 text-center min-w-[84px] border-l border-[var(--oe-border)]"
                  >
                    <div className="font-bold">B{s.sessionNum}</div>
                    <div className="text-[10px] font-mono text-[var(--oe-muted)]">
                      {s.shortLabel}
                      {s.timeLabel ? ` · ${s.timeLabel}` : ''}
                    </div>
                  </th>
                ))}
                <th className="p-2 text-center w-24 border-l border-[var(--oe-border)]">Tỉ lệ %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oe-border)]">
              {studentRows.map((row, idx) => {
                const rowId = `${row.rowKind}_${row.student.id}`;
                const isStopped = row.rowKind === 'stopped';
                const isTransferred = row.rowKind === 'transferred_out';
                const rowBg = isStopped
                  ? 'bg-slate-100/80 text-slate-500'
                  : row.rate !== null && row.rate > 80
                    ? 'bg-emerald-50/55'
                    : row.rate !== null && row.rate < 50
                      ? 'bg-red-50/65'
                      : '';

                return (
                  <tr key={rowId} className={rowBg}>
                    <td className="p-2 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(rowId)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(rowId) ? prev.filter((x) => x !== rowId) : [...prev, rowId],
                          )
                        }
                      />
                    </td>
                    <td className="p-2 text-center font-mono text-[11px]">{idx + 1}</td>
                    <td className="p-2">
                      <div className="font-bold flex items-center gap-1.5 flex-wrap">
                        <span className={isStopped ? 'line-through' : ''}>
                          {row.student.fullName}
                        </span>
                        {isStopped && (
                          <span className="px-1.5 py-0.5 text-[10px] rounded bg-slate-200 text-slate-700 font-semibold">
                            Đã dừng
                          </span>
                        )}
                        {isTransferred && row.transferredToClassCode && (
                          <button
                            type="button"
                            onClick={() => {
                              if (row.transferredToClassId) {
                                setSelectedClassId(row.transferredToClassId);
                              }
                            }}
                            className="px-1.5 py-0.5 text-[10px] rounded bg-purple-100 text-purple-800 border border-purple-300 font-bold inline-flex items-center gap-0.5 hover:bg-purple-200"
                            title={`Chuyển sang ${row.transferredToClassCode} ngày ${row.transferDate}`}
                          >
                            <ArrowRightLeft className="w-2.5 h-2.5" />
                            → {row.transferredToClassCode}
                          </button>
                        )}
                      </div>
                      <p className="text-[10px] text-[var(--oe-muted)] font-mono">
                        {row.student.studentCode} · {row.student.englishName}
                      </p>
                    </td>

                    {monthSessions.map((col) => {
                      if (isStopped) {
                        return (
                          <td
                            key={col.sessionNum}
                            className="p-1.5 text-center border-l border-[var(--oe-border)]"
                          >
                            <span className="inline-block w-full py-1 px-1 rounded text-[10px] font-semibold border bg-slate-200 text-slate-500 border-slate-300">
                              Unavailable
                            </span>
                          </td>
                        );
                      }

                      const lockedMoved =
                        isTransferred && Boolean(row.transferDate && col.dateIso >= row.transferDate);
                      const val = lockedMoved ? 'MOVED' : getCellCode(row.student.id, col.sessionNum);

                      return (
                        <td
                          key={col.sessionNum}
                          className="p-1 text-center border-l border-[var(--oe-border)]"
                        >
                          {lockedMoved ? (
                            <span className="inline-block w-full py-1 rounded text-[10px] font-bold border bg-purple-100 text-purple-900 border-purple-300">
                              MOVED
                            </span>
                          ) : (
                            <select
                              disabled={!canEdit}
                              value={val}
                              onChange={(e) =>
                                setCellCode(
                                  row.student.id,
                                  col.sessionNum,
                                  e.target.value as AttendanceCode | '',
                                )
                              }
                              className={`w-full px-1 py-1 text-[10px] font-bold rounded border text-center disabled:opacity-80 ${statusPillClass(
                                val || undefined,
                              )}`}
                            >
                              <option value="">—</option>
                              {STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                      );
                    })}

                    <td className="p-2 text-center border-l border-[var(--oe-border)]">
                      {isStopped ? (
                        <span className="text-[10px] font-semibold text-slate-500">Unavailable</span>
                      ) : row.rate === null ? (
                        <span className="text-[11px] text-[var(--oe-muted)]">—</span>
                      ) : (
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-mono font-bold text-xs border ${
                            row.rate > 80
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : row.rate < 50
                                ? 'bg-red-600 text-white border-red-700'
                                : 'bg-amber-100 text-amber-900 border-amber-300'
                          }`}
                        >
                          {row.rate}%
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="oe-surface p-6 text-center text-xs text-[var(--oe-muted)]">
          Tài khoản không có quyền Xem bảng ở Mục C.
        </div>
      )}

      {/* 5 Distribution Buckets below table (100%, >90%, 40%-80%, <40%, <20%) */}
      <div className="oe-surface p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <h3 className="font-bold">Phân bổ tỉ lệ chuyên cần lớp {activeClass?.code}</h3>
          <span className="text-[var(--oe-muted)]">
            Tổng HV đã có dữ liệu: <strong>{distribution.total}</strong>
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
          <div className="p-3 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900">
            <p className="text-[11px] font-bold">Đạt 100%</p>
            <p className="text-xl font-extrabold font-mono mt-0.5">{distribution.eq100}</p>
            <p className="text-[10px] opacity-80">{distribution.pct(distribution.eq100)}% sĩ số</p>
          </div>
          <div className="p-3 rounded-lg border border-teal-300 bg-teal-50 text-teal-900">
            <p className="text-[11px] font-bold">&gt; 90%</p>
            <p className="text-xl font-extrabold font-mono mt-0.5">{distribution.gt90}</p>
            <p className="text-[10px] opacity-80">{distribution.pct(distribution.gt90)}% sĩ số</p>
          </div>
          <div className="p-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900">
            <p className="text-[11px] font-bold">40% – 80%</p>
            <p className="text-xl font-extrabold font-mono mt-0.5">{distribution.mid40to80}</p>
            <p className="text-[10px] opacity-80">{distribution.pct(distribution.mid40to80)}% sĩ số</p>
          </div>
          <div className="p-3 rounded-lg border border-orange-300 bg-orange-50 text-orange-900">
            <p className="text-[11px] font-bold">&lt; 40%</p>
            <p className="text-xl font-extrabold font-mono mt-0.5">{distribution.lt40}</p>
            <p className="text-[10px] opacity-80">{distribution.pct(distribution.lt40)}% sĩ số</p>
          </div>
          <div className="p-3 rounded-lg border border-red-300 bg-red-50 text-red-900">
            <p className="text-[11px] font-bold">&lt; 20%</p>
            <p className="text-xl font-extrabold font-mono mt-0.5">{distribution.lt20}</p>
            <p className="text-[10px] opacity-80">{distribution.pct(distribution.lt20)}% sĩ số</p>
          </div>
        </div>
      </div>
    </div>
  );
}
