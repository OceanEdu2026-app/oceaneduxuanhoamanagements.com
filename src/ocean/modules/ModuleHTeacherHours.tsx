import { useMemo, useState } from 'react';
import { Clock3, Edit3, LayoutGrid, ShieldCheck, Table2, UserCog, X } from 'lucide-react';
import { useOcean } from '../OceanContext';
import { ExportBar } from '../components/ExportBar';
import { getCurrentMonthStr } from '../seedOceanData';

function parseDurationHours(start: string, end: string): number {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if (Number.isNaN(sh) || Number.isNaN(eh)) return 1.5;
  return Math.max(0.5, (eh * 60 + em - (sh * 60 + sm)) / 60);
}

function getDatesInMonthForWeekday(monthKey: string, dayOfWeek: number): string[] {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return [];
  const res: string[] = [];
  const d = new Date(y, m - 1, 1);
  while (d.getMonth() === m - 1) {
    const jsDow = d.getDay();
    const isoDow = jsDow === 0 ? 7 : jsDow;
    if (isoDow === dayOfWeek) {
      res.push(
        `${y}-${String(m).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      );
    }
    d.setDate(d.getDate() + 1);
  }
  return res;
}

export function ModuleHTeacherHours() {
  const { dataFile, classesFile, currentUser, can, updateDataFile, notify } = useOcean();
  const isAdmin = currentUser?.role === 'Admin' && can('H', 'editTable');

  const [monthKey, setMonthKey] = useState(getCurrentMonthStr());
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Admin "Sửa thông tin" modal state
  const [editModal, setEditModal] = useState<{
    fetName: string;
    staffCode: string;
    soaHoursManual: number;
    note: string;
  } | null>(null);

  const teacherRows = useMemo(() => {
    const map = new Map<
      string,
      {
        fetName: string;
        staffCode: string;
        teachingSessions: number;
        teachingHours: number;
        soaAutoHours: number;
        soaManualHours: number;
        classBreakdown: string[];
        note: string;
      }
    >();

    const ensure = (fetName: string) => {
      if (!map.has(fetName)) {
        const staffObj = dataFile.staff.find((s) => s.fullName === fetName);
        const metaKey = `${fetName}__${monthKey}`;
        const meta = dataFile.teacherHoursMeta[metaKey];
        map.set(fetName, {
          fetName,
          staffCode: meta?.staffCode || staffObj?.staffCode || 'OE-FET',
          teachingSessions: 0,
          teachingHours: 0,
          soaAutoHours: 0,
          soaManualHours: meta?.soaHoursManual ?? 0,
          classBreakdown: [],
          note: meta?.note || '',
        });
      }
      return map.get(fetName)!;
    };

    dataFile.staff
      .filter((s) => s.title === 'FET' || s.title === 'FBM')
      .forEach((s) => ensure(s.fullName));

    // Auto-aggregate Teaching hours per FET split accurately by teacherChangeDate
    classesFile.classes.forEach((cls) => {
      const perFetSessionsInClass = new Map<string, { sessions: number; hours: number }>();

      cls.sessions.forEach((slot) => {
        const hrs = parseDurationHours(slot.startTime, slot.endTime);
        const dates = getDatesInMonthForWeekday(monthKey, slot.dayOfWeek);

        dates.forEach((isoDate) => {
          const assignedFet =
            cls.teacherChangeDate && cls.previousFet && isoDate < cls.teacherChangeDate
              ? cls.previousFet
              : slot.fetName;

          const entry = ensure(assignedFet);
          entry.teachingSessions += 1;
          entry.teachingHours += hrs;

          const sub = perFetSessionsInClass.get(assignedFet) || { sessions: 0, hours: 0 };
          sub.sessions += 1;
          sub.hours += hrs;
          perFetSessionsInClass.set(assignedFet, sub);
        });
      });

      perFetSessionsInClass.forEach((val, fet) => {
        const entry = ensure(fet);
        const milestoneTag =
          cls.teacherChangeDate && cls.previousFet ? ` [đổi GV ${cls.teacherChangeDate}]` : '';
        entry.classBreakdown.push(
          `${cls.code}: ${val.sessions}b (${val.hours.toFixed(1)}h)${milestoneTag}`,
        );
      });
    });

    // SOA hours from Module B (kept completely separate from Teaching hours)
    dataFile.soaEntries.forEach((soa) => {
      if (soa.date.startsWith(monthKey)) {
        const entry = ensure(soa.fetName);
        entry.soaAutoHours += soa.hours;
      }
    });

    return Array.from(map.values()).sort((a, b) => b.teachingHours - a.teachingHours);
  }, [classesFile.classes, dataFile.soaEntries, dataFile.staff, dataFile.teacherHoursMeta, monthKey]);

  const handleSaveEditModal = () => {
    if (!editModal || !isAdmin) return;
    const key = `${editModal.fetName}__${monthKey}`;
    updateDataFile((prev) => ({
      ...prev,
      teacherHoursMeta: {
        ...prev.teacherHoursMeta,
        [key]: {
          staffCode: editModal.staffCode.trim() || 'OE-FET',
          soaHoursManual: Number(editModal.soaHoursManual) || 0,
          note: editModal.note.trim(),
        },
      },
    }));
    notify('success', `Đã cập nhật Mã NS & giờ SOA tháng ${monthKey} cho ${editModal.fetName}.`);
    setEditModal(null);
  };

  const totals = useMemo(
    () =>
      teacherRows.reduce(
        (acc, r) => ({
          sessions: acc.sessions + r.teachingSessions,
          teaching: acc.teaching + r.teachingHours,
          soa: acc.soa + r.soaAutoHours + r.soaManualHours,
        }),
        { sessions: 0, teaching: 0, soa: 0 },
      ),
    [teacherRows],
  );

  const exportColumns = [
    { key: 'staffCode', label: 'Mã nhân sự' },
    { key: 'fetName', label: 'Giáo viên (FET)' },
    { key: 'sessions', label: 'Số buổi dạy' },
    { key: 'teachingHours', label: 'Giờ Teaching' },
    { key: 'soaTotal', label: 'Giờ SOA tháng' },
    { key: 'totalHours', label: 'Tổng công (giờ)' },
    { key: 'breakdown', label: 'Chi tiết lớp & mốc đổi GV' },
    { key: 'note', label: 'Ghi chú' },
  ];

  const exportRows = useMemo(
    () =>
      teacherRows.map((r) => ({
        id: r.fetName,
        cells: {
          staffCode: r.staffCode,
          fetName: r.fetName,
          sessions: r.teachingSessions,
          teachingHours: r.teachingHours.toFixed(1),
          soaTotal: (r.soaAutoHours + r.soaManualHours).toFixed(1),
          totalHours: (r.teachingHours + r.soaAutoHours + r.soaManualHours).toFixed(1),
          breakdown: r.classBreakdown.join(' ; '),
          note: r.note,
        },
      })),
    [teacherRows],
  );

  return (
    <div className="space-y-4">
      <div className="oe-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold flex items-center gap-2">
            <Clock3 className="w-4 h-4 text-[var(--oe-accent)]" />
            Mục H – Công giáo viên
          </h2>
          <p className="text-xs text-[var(--oe-muted)] mt-0.5">
            Tự động tổng hợp giờ Teaching từng FET (tách chính xác theo mốc đổi giáo viên) &amp; giờ SOA riêng biệt từng tháng
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
          />

          <div className="inline-flex rounded-md border border-[var(--oe-border)] overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1.5 font-semibold inline-flex items-center gap-1 ${
                viewMode === 'cards' ? 'oe-accent-btn' : 'bg-[var(--oe-surface-alt)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Thẻ FET
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 font-semibold inline-flex items-center gap-1 ${
                viewMode === 'table' ? 'oe-accent-btn' : 'bg-[var(--oe-surface-alt)]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Bảng
            </button>
          </div>

          <ExportBar
            moduleId="H"
            title={`BẢNG CHẤM CÔNG GIÁO VIÊN (FET) — THÁNG ${monthKey}`}
            filenameBase={`ocean-cong-giao-vien-${monthKey}`}
            columns={exportColumns}
            rows={exportRows}
            selectedRowIds={selectedIds}
          />
        </div>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="oe-surface p-4">
          <p className="text-xs text-[var(--oe-muted)]">Tổng giờ Teaching tháng {monthKey}</p>
          <p className="text-xl font-bold font-mono text-[var(--oe-accent)] mt-1">
            {totals.teaching.toFixed(1)} giờ
          </p>
          <p className="text-[11px] text-[var(--oe-muted)]">{totals.sessions} buổi đứng lớp</p>
        </div>
        <div className="oe-surface p-4">
          <p className="text-xs text-[var(--oe-muted)]">Tổng giờ SOA (Lịch Mục B + Thủ công)</p>
          <p className="text-xl font-bold font-mono text-red-600 mt-1">
            {totals.soa.toFixed(1)} giờ
          </p>
          <p className="text-[11px] text-[var(--oe-muted)]">Interview, Event, Lớp EB</p>
        </div>
        <div className="oe-surface p-4">
          <p className="text-xs text-[var(--oe-muted)]">Tổng công thanh toán</p>
          <p className="text-xl font-bold font-mono text-emerald-600 mt-1">
            {(totals.teaching + totals.soa).toFixed(1)} giờ
          </p>
          <p className="text-[11px] text-[var(--oe-muted)] flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            {isAdmin ? 'Admin: bấm "Sửa thông tin" trên từng thẻ FET' : 'Chế độ chỉ xem'}
          </p>
        </div>
      </div>

      {/* Separate Card Per FET (default) or Table View */}
      {!can('H', 'viewTable') ? (
        <div className="oe-surface p-6 text-center text-xs text-[var(--oe-muted)]">
          Tài khoản không có quyền Xem bảng ở Mục H.
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {teacherRows.map((r) => {
            const totalSoa = r.soaAutoHours + r.soaManualHours;
            return (
              <div
                key={r.fetName}
                className="oe-surface p-4 flex flex-col justify-between gap-3 border-t-4 border-[var(--oe-accent)]"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-xl bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] flex items-center justify-center shrink-0">
                        <UserCog className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold leading-tight">{r.fetName}</h3>
                        <p className="text-[11px] font-mono text-[var(--oe-muted)] mt-0.5">
                          Mã NS: <strong className="text-[var(--oe-text)]">{r.staffCode}</strong>
                        </p>
                      </div>
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditModal({
                            fetName: r.fetName,
                            staffCode: r.staffCode,
                            soaHoursManual: r.soaManualHours,
                            note: r.note,
                          })
                        }
                        className="px-2.5 py-1 text-[11px] font-bold rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:border-[var(--oe-accent)] hover:text-[var(--oe-accent)] inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        Sửa thông tin
                      </button>
                    )}
                  </div>

                  {/* Teaching vs SOA metrics */}
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="p-2.5 rounded-lg bg-[var(--oe-accent-soft)]/70 border border-[var(--oe-border)]">
                      <p className="text-[10px] font-semibold uppercase text-[var(--oe-muted)]">
                        Giờ Teaching ({r.teachingSessions} buổi)
                      </p>
                      <p className="text-lg font-extrabold font-mono text-[var(--oe-accent)] mt-0.5">
                        {r.teachingHours.toFixed(1)}h
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-red-50/75 border border-red-200">
                      <p className="text-[10px] font-semibold uppercase text-red-700">
                        Giờ SOA tháng {monthKey}
                      </p>
                      <p className="text-lg font-extrabold font-mono text-red-600 mt-0.5">
                        {totalSoa.toFixed(1)}h
                      </p>
                      <p className="text-[9px] text-red-600/80">
                        Lịch: {r.soaAutoHours.toFixed(1)}h · Thủ công: {r.soaManualHours.toFixed(1)}h
                      </p>
                    </div>
                  </div>

                  {/* Class Breakdown */}
                  <div className="text-[11px] space-y-1">
                    <p className="font-bold text-[var(--oe-muted)]">Chi tiết lớp &amp; mốc đổi GV:</p>
                    {r.classBreakdown.length > 0 ? (
                      <div className="max-h-24 overflow-y-auto space-y-0.5 pr-1 text-[var(--oe-muted)]">
                        {r.classBreakdown.map((line, i) => (
                          <div key={i} className="font-mono text-[10px]">
                            • {line}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] italic text-[var(--oe-muted)]">
                        Chưa có lớp đứng chính trong tháng {monthKey}.
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--oe-border)] flex items-center justify-between text-xs">
                  <span className="text-[11px] text-[var(--oe-muted)] truncate max-w-[65%]">
                    {r.note || '—'}
                  </span>
                  <span className="font-mono font-extrabold text-emerald-700">
                    Tổng: {(r.teachingHours + totalSoa).toFixed(1)}h
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="oe-surface overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
                <th className="p-2.5 w-9 text-center">
                  <input
                    type="checkbox"
                    checked={teacherRows.length > 0 && selectedIds.length === teacherRows.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? teacherRows.map((r) => r.fetName) : [])
                    }
                  />
                </th>
                <th className="p-2.5">Mã NS</th>
                <th className="p-2.5">Giáo viên (FET)</th>
                <th className="p-2.5 text-right">Buổi</th>
                <th className="p-2.5 text-right">Giờ Teaching</th>
                <th className="p-2.5 text-right">Giờ SOA</th>
                <th className="p-2.5 text-right">Tổng giờ</th>
                <th className="p-2.5">Ghi chú</th>
                {isAdmin && <th className="p-2.5 text-right">Sửa</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oe-border)]">
              {teacherRows.map((r) => {
                const totalSoa = r.soaAutoHours + r.soaManualHours;
                return (
                  <tr key={r.fetName} className="hover:bg-[var(--oe-surface-alt)]/40">
                    <td className="p-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.fetName)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(r.fetName)
                              ? prev.filter((id) => id !== r.fetName)
                              : [...prev, r.fetName],
                          )
                        }
                      />
                    </td>
                    <td className="p-2.5 font-mono font-semibold">{r.staffCode}</td>
                    <td className="p-2.5 font-bold">{r.fetName}</td>
                    <td className="p-2.5 text-right font-mono">{r.teachingSessions}</td>
                    <td className="p-2.5 text-right font-mono font-bold text-[var(--oe-accent)]">
                      {r.teachingHours.toFixed(1)}h
                    </td>
                    <td className="p-2.5 text-right font-mono font-bold text-red-600">
                      {totalSoa.toFixed(1)}h
                    </td>
                    <td className="p-2.5 text-right font-mono font-extrabold text-emerald-700">
                      {(r.teachingHours + totalSoa).toFixed(1)}h
                    </td>
                    <td className="p-2.5 text-[var(--oe-muted)]">{r.note || '—'}</td>
                    {isAdmin && (
                      <td className="p-2.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setEditModal({
                              fetName: r.fetName,
                              staffCode: r.staffCode,
                              soaHoursManual: r.soaManualHours,
                              note: r.note,
                            })
                          }
                          className="px-2.5 py-1 rounded border border-[var(--oe-border)] hover:border-[var(--oe-accent)] font-semibold"
                        >
                          Sửa thông tin
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Admin Edit FET Info Modal */}
      {editModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="oe-surface w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <div>
                <h3 className="text-sm font-bold">Sửa thông tin công — {editModal.fetName}</h3>
                <p className="text-[11px] text-[var(--oe-muted)]">Tháng {monthKey}</p>
              </div>
              <button type="button" onClick={() => setEditModal(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">Mã nhân sự</label>
                <input
                  value={editModal.staffCode}
                  onChange={(e) => setEditModal({ ...editModal, staffCode: e.target.value })}
                  className="w-full px-3 py-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">
                  Số giờ SOA nhập thủ công tháng {monthKey} (giờ)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={editModal.soaHoursManual}
                  onChange={(e) =>
                    setEditModal({
                      ...editModal,
                      soaHoursManual: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Ghi chú</label>
                <input
                  value={editModal.note}
                  onChange={(e) => setEditModal({ ...editModal, note: e.target.value })}
                  placeholder="VD: Interview, Event chi nhánh, lớp EB..."
                  className="w-full px-3 py-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditModal(null)}
                className="px-3.5 py-1.5 rounded border border-[var(--oe-border)]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveEditModal}
                className="px-4 py-1.5 font-bold oe-accent-btn"
              >
                Lưu thông tin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
