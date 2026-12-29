import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  CalendarArrowUp,
  Check,
  Copy,
  MessageSquareText,
  MoreVertical,
  Plus,
  ReceiptText,
  Warehouse,
} from 'lucide-react';
import { useOcean } from '../OceanContext';
import { ExportBar } from '../components/ExportBar';
import { getCurrentMonthStr } from '../seedOceanData';
import type {
  BookActionFlag,
  BookPaymentStatus,
  ClassProgram,
  StudentLevelBookEntry,
} from '../types';

const BOOK_STATUSES: BookPaymentStatus[] = [
  'Chưa mua',
  'Đã phát và đóng',
  'Đã đóng, chưa phát',
  'Đã phát - Chưa thanh toán',
  'Đã có',
  'Đã đóng ở tháng trước',
];

function getStatusClasses(status: BookPaymentStatus): string {
  switch (status) {
    case 'Chưa mua':
      return 'bg-pink-100 text-pink-900 border-pink-300';
    case 'Đã phát và đóng':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'Đã đóng, chưa phát':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'Đã phát - Chưa thanh toán':
      return 'bg-red-100 text-red-900 border-red-300';
    case 'Đã có':
      return 'bg-purple-100 text-purple-900 border-purple-300';
    case 'Đã đóng ở tháng trước':
      return 'bg-blue-900 text-white border-blue-950';
  }
}

function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')}đ`;
}

export function ModuleFTextbooks() {
  const { dataFile, classesFile, can, updateDataFile, addSystemLog, notify } = useOcean();
  const canEdit = can('F', 'editTable');

  const [selectedClassId, setSelectedClassId] = useState<string>('ALL');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthStr());
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [subSection, setSubSection] = useState<'students' | 'revenue' | 'warehouse'>('students');

  // New warehouse discrepancy row
  const [newWhTitle, setNewWhTitle] = useState('');
  const [newWhLevel, setNewWhLevel] = useState('');
  const [newWhStock, setNewWhStock] = useState(0);
  const [newWhEbm, setNewWhEbm] = useState(0);
  const [newWhNote, setNewWhNote] = useState('');

  const findCatalogMatch = (program: ClassProgram, level: string) => {
    const exact = dataFile.textbookCatalog.find(
      (c) => c.program === program && c.level.toLowerCase() === level.toLowerCase(),
    );
    if (exact) return exact;
    const byProg = dataFile.textbookCatalog.find((c) => c.program === program);
    return (
      byProg || {
        levelKey: `${program}_${level}`,
        program,
        level,
        bookTitle: `Giáo trình ${program} ${level}`,
        unitPrice: 300000,
      }
    );
  };

  // Build normalized rows for all active students
  const studentRows = useMemo(() => {
    return classesFile.classes
      .filter((cls) => selectedClassId === 'ALL' || cls.id === selectedClassId)
      .flatMap((cls) =>
        cls.students.map((st) => {
          const existing = dataFile.bookRecords[st.id];
          const catalog = findCatalogMatch(cls.program, cls.level);
          const levels: StudentLevelBookEntry[] =
            existing && existing.levels.length > 0
              ? existing.levels.slice(-4)
              : [
                  {
                    level: cls.level,
                    bookTitle: catalog.bookTitle,
                    unitPrice: catalog.unitPrice,
                    status: 'Chưa mua',
                    onPec: false,
                    actionFlag: 'None',
                    month: selectedMonth,
                    note: '',
                  },
                ];
          return {
            student: st,
            cls,
            levels,
            currentLevelEntry: levels[levels.length - 1],
          };
        }),
      );
  }, [classesFile.classes, dataFile.bookRecords, dataFile.textbookCatalog, selectedClassId, selectedMonth]);

  // Helper to update a specific level entry for a student
  const upsertLevelEntry = (
    studentId: string,
    classId: string,
    baseLevels: StudentLevelBookEntry[],
    levelIndex: number,
    patch: Partial<StudentLevelBookEntry>,
  ) => {
    if (!canEdit) return;
    const nextLevels = baseLevels.map((lv, idx) => (idx === levelIndex ? { ...lv, ...patch } : lv));
    updateDataFile((prev) => ({
      ...prev,
      bookRecords: {
        ...prev.bookRecords,
        [studentId]: {
          studentId,
          classId,
          levels: nextLevels.slice(-4),
        },
      },
    }));
  };

  const addHistoryLevelForStudent = (
    studentId: string,
    classId: string,
    program: ClassProgram,
    baseLevels: StudentLevelBookEntry[],
  ) => {
    if (!canEdit) return;
    const catalogChoices = dataFile.textbookCatalog.filter((c) => c.program === program);
    const nextCatalog =
      catalogChoices[baseLevels.length % Math.max(1, catalogChoices.length)] ||
      findCatalogMatch(program, 'NEXT');

    const nextEntry: StudentLevelBookEntry = {
      level: nextCatalog.level,
      bookTitle: nextCatalog.bookTitle,
      unitPrice: nextCatalog.unitPrice,
      status: 'Chưa mua',
      onPec: false,
      actionFlag: 'None',
      month: selectedMonth,
      note: '',
    };
    updateDataFile((prev) => ({
      ...prev,
      bookRecords: {
        ...prev.bookRecords,
        [studentId]: {
          studentId,
          classId,
          levels: [...baseLevels, nextEntry].slice(-4),
        },
      },
    }));
    notify('success', `Đã thêm cấp độ ${nextCatalog.level} vào lịch sử 4 cấp độ gần nhất.`);
  };

  // Rollover statuses from previous months into "Đã đóng ở tháng trước"
  const handleMonthRollover = () => {
    if (!canEdit) return;
    let converted = 0;
    updateDataFile((prev) => {
      const nextRecords = { ...prev.bookRecords };
      Object.keys(nextRecords).forEach((sid) => {
        const prof = nextRecords[sid];
        nextRecords[sid] = {
          ...prof,
          levels: prof.levels.map((lv) => {
            if (
              lv.month < selectedMonth &&
              (lv.status === 'Đã phát và đóng' || lv.status === 'Đã đóng, chưa phát')
            ) {
              converted += 1;
              return { ...lv, status: 'Đã đóng ở tháng trước' as const };
            }
            return lv;
          }),
        };
      });
      return { ...prev, bookRecords: nextRecords };
    });
    if (converted > 0) {
      addSystemLog(
        'Hệ thống',
        `Chuyển tháng giáo trình (${selectedMonth})`,
        `Đã tự động chuyển ${converted} lượt đóng tiền các tháng trước sang trạng thái "Đã đóng ở tháng trước".`,
      );
      notify('success', `Đã chuyển ${converted} mục sang trạng thái "Đã đóng ở tháng trước".`);
    } else {
      notify('info', 'Không có mục đóng tiền tháng cũ nào cần chuyển trạng thái.');
    }
  };

  // Debtors right panel
  const debtList = useMemo(() => {
    return studentRows
      .flatMap((row) =>
        row.levels
          .filter(
            (lv) =>
              lv.actionFlag !== 'Không mua' &&
              (lv.status === 'Đã phát - Chưa thanh toán' || lv.status === 'Chưa mua'),
          )
          .map((lv) => ({
            id: `${row.student.id}_${lv.level}`,
            studentName: row.student.fullName,
            englishName: row.student.englishName,
            parentPhone: row.student.parentPhone,
            classCode: row.cls.code,
            cmName: row.cls.cmName,
            level: lv.level,
            bookTitle: lv.bookTitle,
            unitPrice: lv.unitPrice,
            status: lv.status,
          })),
      )
      .sort((a, b) =>
        a.status === 'Đã phát - Chưa thanh toán' && b.status !== 'Đã phát - Chưa thanh toán'
          ? -1
          : 1,
      );
  }, [studentRows]);

  // Monthly Book Revenue & Per-CM Revenue (counting paid in selectedMonth)
  const revenueStats = useMemo(() => {
    const byCm = new Map<
      string,
      { cmName: string; paidCount: number; paidAmount: number; unpaidAmount: number; onPecCount: number }
    >();
    let totalPaid = 0;
    let totalPaidBooks = 0;
    let totalUnpaid = 0;

    studentRows.forEach((row) => {
      const cm = row.cls.cmName || 'Chưa gán CM';
      if (!byCm.has(cm)) {
        byCm.set(cm, { cmName: cm, paidCount: 0, paidAmount: 0, unpaidAmount: 0, onPecCount: 0 });
      }
      const bucket = byCm.get(cm)!;
      row.levels.forEach((lv) => {
        if (lv.onPec) bucket.onPecCount += 1;
        const inMonth = lv.month === selectedMonth;
        if (
          inMonth &&
          (lv.status === 'Đã phát và đóng' || lv.status === 'Đã đóng, chưa phát')
        ) {
          bucket.paidCount += 1;
          bucket.paidAmount += lv.unitPrice;
          totalPaid += lv.unitPrice;
          totalPaidBooks += 1;
        }
        if (lv.status === 'Đã phát - Chưa thanh toán' && lv.actionFlag !== 'Không mua') {
          bucket.unpaidAmount += lv.unitPrice;
          totalUnpaid += lv.unitPrice;
        }
      });
    });

    return {
      totalPaid,
      totalPaidBooks,
      totalUnpaid,
      cmRows: Array.from(byCm.values()).sort((a, b) => b.paidAmount - a.paidAmount),
    };
  }, [selectedMonth, studentRows]);

  // Batch fee-transfer message
  const transferMessage = useMemo(() => {
    const chosen =
      selectedRowIds.length > 0
        ? studentRows.filter((r) => selectedRowIds.includes(r.student.id))
        : studentRows.filter(
            (r) =>
              r.currentLevelEntry.status === 'Đã phát - Chưa thanh toán' ||
              r.currentLevelEntry.status === 'Chưa mua',
          );

    const lines = [
      `[OCEAN EDU] ĐỀ NGHỊ CHUYỂN PHÍ GIÁO TRÌNH THÁNG ${selectedMonth}`,
      '--------------------------------------------------',
      ...chosen.map((r, i) => {
        const lv = r.currentLevelEntry;
        return `${i + 1}. ${r.student.fullName} (${r.student.studentCode}) — Lớp ${r.cls.code} | ${lv.bookTitle} (${lv.level}) | ${formatVnd(lv.unitPrice)} | ${lv.status}${lv.actionFlag !== 'None' ? ` [${lv.actionFlag}]` : ''}`;
      }),
      '--------------------------------------------------',
      `Tổng cộng (${chosen.length} bộ): ${formatVnd(chosen.reduce((s, r) => s + r.currentLevelEntry.unitPrice, 0))}`,
    ];
    return lines.join('\n');
  }, [selectedMonth, selectedRowIds, studentRows]);

  const exportColumns = [
    { key: 'code', label: 'Mã HV' },
    { key: 'name', label: 'Học viên' },
    { key: 'classCode', label: 'Lớp' },
    { key: 'cm', label: 'CM' },
    { key: 'level', label: 'Cấp độ hiện tại' },
    { key: 'book', label: 'Giáo trình' },
    { key: 'price', label: 'Đơn giá' },
    { key: 'status', label: 'Trạng thái' },
    { key: 'pec', label: 'on PEC' },
    { key: 'flag', label: 'Ghi chú xử lý' },
  ];

  const exportRows = useMemo(
    () =>
      studentRows.map((r) => ({
        id: r.student.id,
        cells: {
          code: r.student.studentCode,
          name: r.student.fullName,
          classCode: r.cls.code,
          cm: r.cls.cmName,
          level: r.currentLevelEntry.level,
          book: r.currentLevelEntry.bookTitle,
          price: formatVnd(r.currentLevelEntry.unitPrice),
          status: r.currentLevelEntry.status,
          pec: r.currentLevelEntry.onPec ? 'Đã lên PEC' : 'Chưa',
          flag: r.currentLevelEntry.actionFlag,
        },
      })),
    [studentRows],
  );

  const handleAddDiscrepancy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWhTitle.trim()) return;
    updateDataFile((prev) => ({
      ...prev,
      warehouseDiscrepancies: [
        {
          id: `wh_${Date.now()}`,
          bookTitle: newWhTitle.trim(),
          levelKey: newWhLevel.trim() || 'CUSTOM',
          stockWarehouse: Number(newWhStock),
          stockEbm: Number(newWhEbm),
          note: newWhNote.trim(),
        },
        ...prev.warehouseDiscrepancies,
      ],
    }));
    setNewWhTitle('');
    setNewWhLevel('');
    setNewWhStock(0);
    setNewWhEbm(0);
    setNewWhNote('');
    notify('success', 'Đã thêm dòng đối chiếu kho / EBM.');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="oe-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4 text-[var(--oe-accent)]" />
            Mục F – Xác nhận giáo trình &amp; Doanh số sách
          </h2>
          <p className="text-xs text-[var(--oe-muted)] mt-0.5">
            Ánh xạ giáo trình &amp; đơn giá tự động, lịch sử 4 cấp độ gần nhất, 6 trạng thái màu, on PEC, doanh số sách theo CM &amp; đối chiếu kho EBM
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTransferModal(true)}
            className="px-3 py-1.5 text-xs font-semibold rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1.5"
          >
            <MessageSquareText className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
            Tạo mẫu chuyển phí ({selectedRowIds.length || 'Nợ'})
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={handleMonthRollover}
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-blue-900 text-white hover:bg-blue-950 inline-flex items-center gap-1.5"
              title="Tự động chuyển các lượt đã đóng tháng trước sang trạng thái Đã đóng ở tháng trước"
            >
              <CalendarArrowUp className="w-3.5 h-3.5" />
              Chuyển sang tháng mới
            </button>
          )}

          <ExportBar
            moduleId="F"
            title="XÁC NHẬN GIÁO TRÌNH & DOANH SỐ SÁCH"
            subtitle={`Tháng ${selectedMonth}`}
            filenameBase={`ocean-giao-trinh-${selectedMonth}`}
            columns={exportColumns}
            rows={exportRows}
            selectedRowIds={selectedRowIds}
          />
        </div>
      </div>

      {/* Sub-tabs + Filter bar */}
      <div className="oe-surface p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubSection('students')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
              subSection === 'students' ? 'oe-accent-btn' : ''
            }`}
          >
            Bảng giáo trình HV ({studentRows.length})
          </button>
          <button
            type="button"
            onClick={() => setSubSection('revenue')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1 ${
              subSection === 'revenue' ? 'oe-accent-btn' : ''
            }`}
          >
            <ReceiptText className="w-3.5 h-3.5" />
            Doanh số sách &amp; theo CM
          </button>
          <button
            type="button"
            onClick={() => setSubSection('warehouse')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1 ${
              subSection === 'warehouse' ? 'oe-accent-btn' : ''
            }`}
          >
            <Warehouse className="w-3.5 h-3.5" />
            Lệch kho / EBM ({dataFile.warehouseDiscrepancies.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="font-semibold text-[var(--oe-muted)]">Tháng doanh số:</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
          />

          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
          >
            <option value="ALL">Tất cả các lớp</option>
            {classesFile.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} ({c.cmName})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main PC 3/4 + 1/4 split */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 items-start">
        <div className="xl:col-span-3 space-y-4">
          {subSection === 'students' && (
            <>
              {/* Legend of 6 exact status colors */}
              <div className="oe-surface p-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold text-[var(--oe-muted)] mr-1">6 trạng thái:</span>
                {BOOK_STATUSES.map((st) => (
                  <span
                    key={st}
                    className={`px-2 py-0.5 rounded border font-semibold ${getStatusClasses(st)}`}
                  >
                    {st}
                  </span>
                ))}
              </div>

              {can('F', 'viewTable') ? (
                <div className="oe-surface overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
                        <th className="p-2.5 w-9 text-center">
                          <input
                            type="checkbox"
                            checked={
                              studentRows.length > 0 &&
                              selectedRowIds.length === studentRows.length
                            }
                            onChange={(e) =>
                              setSelectedRowIds(
                                e.target.checked ? studentRows.map((r) => r.student.id) : [],
                              )
                            }
                          />
                        </th>
                        <th className="p-2.5 min-w-[160px]">Học viên / Lớp</th>
                        <th className="p-2.5 min-w-[540px]">
                          Lịch sử đăng ký giáo trình (tối đa 4 cấp độ gần nhất)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--oe-border)]">
                      {studentRows.map((row) => (
                        <tr key={row.student.id} className="align-top hover:bg-[var(--oe-surface-alt)]/40">
                          <td className="p-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={selectedRowIds.includes(row.student.id)}
                              onChange={() =>
                                setSelectedRowIds((prev) =>
                                  prev.includes(row.student.id)
                                    ? prev.filter((id) => id !== row.student.id)
                                    : [...prev, row.student.id],
                                )
                              }
                            />
                          </td>
                          <td className="p-2.5">
                            <p className="font-bold">{row.student.fullName}</p>
                            <p className="text-[11px] font-mono text-[var(--oe-accent)]">
                              {row.cls.code}
                            </p>
                            <p className="text-[11px] text-[var(--oe-muted)]">
                              {row.student.studentCode} · CM: {row.cls.cmName}
                            </p>
                            {canEdit && row.levels.length < 4 && (
                              <button
                                type="button"
                                onClick={() =>
                                  addHistoryLevelForStudent(
                                    row.student.id,
                                    row.cls.id,
                                    row.cls.program,
                                    row.levels,
                                  )
                                }
                                className="mt-1.5 px-2 py-0.5 text-[11px] font-semibold rounded border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                Thêm cấp độ ({row.levels.length}/4)
                              </button>
                            )}
                          </td>
                          <td className="p-2.5">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {row.levels.map((lv, lvIdx) => {
                                const menuKey = `${row.student.id}_${lvIdx}`;
                                return (
                                  <div
                                    key={`${lv.level}_${lvIdx}`}
                                    className="p-2.5 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/50 space-y-1.5 relative"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-[var(--oe-accent-soft)] text-[var(--oe-accent)]">
                                            LV {lv.level}
                                          </span>
                                          <span className="text-[11px] font-bold truncate">
                                            {lv.bookTitle}
                                          </span>
                                        </div>
                                        <p className="text-[11px] font-mono text-[var(--oe-muted)] mt-0.5">
                                          {formatVnd(lv.unitPrice)} · Tháng {lv.month}
                                        </p>
                                      </div>

                                      {canEdit && (
                                        <div className="relative">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setOpenMenuKey(openMenuKey === menuKey ? null : menuKey)
                                            }
                                            className="p-1 rounded hover:bg-[var(--oe-surface)]"
                                            title="Tùy chọn 3 chấm"
                                          >
                                            <MoreVertical className="w-3.5 h-3.5" />
                                          </button>
                                          {openMenuKey === menuKey && (
                                            <div className="absolute right-0 top-7 z-30 w-44 oe-surface shadow-lg p-1 text-[11px] space-y-0.5">
                                              {(
                                                [
                                                  'Lên tạm đơn / +1 từ',
                                                  'Không mua',
                                                  'None',
                                                ] as BookActionFlag[]
                                              ).map((flag) => (
                                                <button
                                                  key={flag}
                                                  type="button"
                                                  onClick={() => {
                                                    upsertLevelEntry(
                                                      row.student.id,
                                                      row.cls.id,
                                                      row.levels,
                                                      lvIdx,
                                                      { actionFlag: flag },
                                                    );
                                                    setOpenMenuKey(null);
                                                  }}
                                                  className={`w-full text-left px-2 py-1.5 rounded hover:bg-[var(--oe-surface-alt)] flex items-center justify-between ${
                                                    lv.actionFlag === flag ? 'font-bold text-[var(--oe-accent)]' : ''
                                                  }`}
                                                >
                                                  <span>{flag}</span>
                                                  {lv.actionFlag === flag && <Check className="w-3 h-3" />}
                                                </button>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                      <select
                                        disabled={!canEdit}
                                        value={lv.status}
                                        onChange={(e) =>
                                          upsertLevelEntry(
                                            row.student.id,
                                            row.cls.id,
                                            row.levels,
                                            lvIdx,
                                            {
                                              status: e.target.value as BookPaymentStatus,
                                              month: selectedMonth,
                                            },
                                          )
                                        }
                                        className={`px-2 py-1 text-[11px] font-semibold rounded border cursor-pointer disabled:cursor-default ${getStatusClasses(lv.status)}`}
                                      >
                                        {BOOK_STATUSES.map((st) => (
                                          <option
                                            key={st}
                                            value={st}
                                            className="bg-white text-slate-900"
                                          >
                                            {st}
                                          </option>
                                        ))}
                                      </select>

                                      <label className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer">
                                        <input
                                          type="checkbox"
                                          disabled={!canEdit}
                                          checked={lv.onPec}
                                          onChange={(e) =>
                                            upsertLevelEntry(
                                              row.student.id,
                                              row.cls.id,
                                              row.levels,
                                              lvIdx,
                                              { onPec: e.target.checked },
                                            )
                                          }
                                        />
                                        on PEC
                                      </label>

                                      {lv.actionFlag !== 'None' && (
                                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-800 text-white">
                                          {lv.actionFlag}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="oe-surface p-6 text-center text-xs text-[var(--oe-muted)]">
                  Tài khoản không có quyền Xem bảng tại Mục F.
                </div>
              )}
            </>
          )}

          {subSection === 'revenue' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="oe-surface p-4">
                  <p className="text-xs text-[var(--oe-muted)]">Doanh số sách tháng {selectedMonth}</p>
                  <p className="text-xl font-bold text-emerald-600 font-mono mt-1">
                    {formatVnd(revenueStats.totalPaid)}
                  </p>
                  <p className="text-[11px] text-[var(--oe-muted)] mt-0.5">
                    {revenueStats.totalPaidBooks} bộ đã xác nhận đóng tiền
                  </p>
                </div>
                <div className="oe-surface p-4">
                  <p className="text-xs text-[var(--oe-muted)]">Công nợ sách đã phát chưa đóng</p>
                  <p className="text-xl font-bold text-red-600 font-mono mt-1">
                    {formatVnd(revenueStats.totalUnpaid)}
                  </p>
                  <p className="text-[11px] text-[var(--oe-muted)] mt-0.5">
                    Cần CM nhắc phụ huynh chuyển phí
                  </p>
                </div>
                <div className="oe-surface p-4">
                  <p className="text-xs text-[var(--oe-muted)]">Số CM ghi nhận doanh số (từ Tháng 12)</p>
                  <p className="text-xl font-bold text-[var(--oe-accent)] font-mono mt-1">
                    {revenueStats.cmRows.length} CM
                  </p>
                  <p className="text-[11px] text-[var(--oe-muted)] mt-0.5">
                    Tự động quy đổi theo lớp CM phụ trách
                  </p>
                </div>
              </div>

              <div className="oe-surface overflow-x-auto">
                <div className="p-3.5 border-b border-[var(--oe-border)] flex items-center justify-between">
                  <h3 className="text-sm font-bold">
                    Báo cáo Doanh số sách theo từng CM — Tháng {selectedMonth}
                  </h3>
                  <span className="text-[11px] text-[var(--oe-muted)]">
                    Áp dụng quy chuẩn tính doanh số CM từ tháng 12
                  </span>
                </div>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
                      <th className="p-2.5">CM phụ trách</th>
                      <th className="p-2.5 text-right">Số bộ đã đóng</th>
                      <th className="p-2.5 text-right">Doanh số thực thu</th>
                      <th className="p-2.5 text-right">Còn nợ chưa đóng</th>
                      <th className="p-2.5 text-right">Lượt tích on PEC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--oe-border)]">
                    {revenueStats.cmRows.map((cm) => (
                      <tr key={cm.cmName}>
                        <td className="p-2.5 font-semibold">{cm.cmName}</td>
                        <td className="p-2.5 text-right font-mono">{cm.paidCount}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-emerald-700">
                          {formatVnd(cm.paidAmount)}
                        </td>
                        <td className="p-2.5 text-right font-mono text-red-600">
                          {formatVnd(cm.unpaidAmount)}
                        </td>
                        <td className="p-2.5 text-right font-mono">{cm.onPecCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subSection === 'warehouse' && (
            <div className="space-y-3">
              {canEdit && (
                <form
                  onSubmit={handleAddDiscrepancy}
                  className="oe-surface p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-end text-xs"
                >
                  <div className="md:col-span-4">
                    <label className="block text-[11px] font-semibold mb-1">Tên giáo trình</label>
                    <input
                      value={newWhTitle}
                      onChange={(e) => setNewWhTitle(e.target.value)}
                      placeholder="VD: Challenge Kids 2A Pack"
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">Mã cấp độ</label>
                    <input
                      value={newWhLevel}
                      onChange={(e) => setNewWhLevel(e.target.value)}
                      placeholder="KIDS_2A"
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-[11px] font-semibold mb-1">Tồn kho</label>
                    <input
                      type="number"
                      value={newWhStock}
                      onChange={(e) => setNewWhStock(Number(e.target.value))}
                      className="w-full px-2 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-[11px] font-semibold mb-1">EBM</label>
                    <input
                      type="number"
                      value={newWhEbm}
                      onChange={(e) => setNewWhEbm(Number(e.target.value))}
                      className="w-full px-2 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">Ghi chú</label>
                    <input
                      value={newWhNote}
                      onChange={(e) => setNewWhNote(e.target.value)}
                      placeholder="Lý do chênh lệch"
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="submit"
                      className="w-full py-1.5 font-semibold oe-accent-btn inline-flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm dòng
                    </button>
                  </div>
                </form>
              )}

              <div className="oe-surface overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
                      <th className="p-2.5">Mã cấp độ</th>
                      <th className="p-2.5">Tên giáo trình</th>
                      <th className="p-2.5 text-right">Thực tế kho</th>
                      <th className="p-2.5 text-right">Số liệu EBM</th>
                      <th className="p-2.5 text-right">Độ lệch</th>
                      <th className="p-2.5">Ghi chú xử lý</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--oe-border)]">
                    {dataFile.warehouseDiscrepancies.map((item) => {
                      const diff = item.stockWarehouse - item.stockEbm;
                      return (
                        <tr key={item.id}>
                          <td className="p-2.5 font-mono font-semibold">{item.levelKey}</td>
                          <td className="p-2.5 font-semibold">{item.bookTitle}</td>
                          <td className="p-2.5 text-right">
                            <input
                              type="number"
                              disabled={!canEdit}
                              value={item.stockWarehouse}
                              onChange={(e) =>
                                updateDataFile((prev) => ({
                                  ...prev,
                                  warehouseDiscrepancies: prev.warehouseDiscrepancies.map((w) =>
                                    w.id === item.id
                                      ? { ...w, stockWarehouse: Number(e.target.value) }
                                      : w,
                                  ),
                                }))
                              }
                              className="w-16 text-right px-1.5 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                            />
                          </td>
                          <td className="p-2.5 text-right">
                            <input
                              type="number"
                              disabled={!canEdit}
                              value={item.stockEbm}
                              onChange={(e) =>
                                updateDataFile((prev) => ({
                                  ...prev,
                                  warehouseDiscrepancies: prev.warehouseDiscrepancies.map((w) =>
                                    w.id === item.id
                                      ? { ...w, stockEbm: Number(e.target.value) }
                                      : w,
                                  ),
                                }))
                              }
                              className="w-16 text-right px-1.5 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                            />
                          </td>
                          <td className="p-2.5 text-right font-mono font-bold">
                            <span
                              className={`px-2 py-0.5 rounded ${
                                diff === 0
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : diff < 0
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {diff > 0 ? `+${diff}` : diff}
                            </span>
                          </td>
                          <td className="p-2.5">
                            <input
                              disabled={!canEdit}
                              value={item.note}
                              onChange={(e) =>
                                updateDataFile((prev) => ({
                                  ...prev,
                                  warehouseDiscrepancies: prev.warehouseDiscrepancies.map((w) =>
                                    w.id === item.id ? { ...w, note: e.target.value } : w,
                                  ),
                                }))
                              }
                              className="w-full px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right 1/4 Panel: Học viên còn nợ sách */}
        <aside className="xl:col-span-1 oe-surface p-4 space-y-3 sticky top-20">
          <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
            <h3 className="text-xs font-bold flex items-center gap-1.5 text-red-600">
              <AlertTriangle className="w-4 h-4" />
              Học viên còn nợ sách ({debtList.length})
            </h3>
          </div>

          <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
            {debtList.map((debt) => (
              <div
                key={debt.id}
                className="p-2.5 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/70 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold truncate">{debt.studentName}</span>
                  <span className="font-mono font-bold text-red-600 shrink-0">
                    {formatVnd(debt.unitPrice)}
                  </span>
                </div>
                <p className="text-[11px] font-mono text-[var(--oe-muted)]">
                  {debt.classCode} · LV {debt.level}
                </p>
                <p className="text-[11px] truncate">{debt.bookTitle}</p>
                <div className="flex items-center justify-between pt-1">
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${getStatusClasses(debt.status)}`}
                  >
                    {debt.status}
                  </span>
                  <span className="text-[10px] font-mono text-[var(--oe-muted)]">
                    {debt.parentPhone}
                  </span>
                </div>
              </div>
            ))}
            {debtList.length === 0 && (
              <p className="text-xs text-[var(--oe-muted)] text-center py-6">
                Không có học viên nào còn nợ sách!
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* Batch Fee-Transfer Message Generator Modal */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="oe-surface w-full max-w-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">
                Mẫu tin nhắn chuyển phí giáo trình hàng loạt
              </h3>
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="text-xs text-[var(--oe-muted)] hover:underline"
              >
                Đóng
              </button>
            </div>
            <textarea
              readOnly
              rows={11}
              value={transferMessage}
              className="w-full p-3 text-xs font-mono rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(transferMessage);
                  setCopiedMsg(true);
                  notify('success', 'Đã sao chép mẫu tin nhắn chuyển phí vào bộ nhớ tạm.');
                  window.setTimeout(() => setCopiedMsg(false), 2000);
                }}
                className="px-4 py-2 text-xs font-semibold oe-accent-btn inline-flex items-center gap-1.5"
              >
                {copiedMsg ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedMsg ? 'Đã sao chép!' : 'Sao chép mẫu tin nhắn'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
