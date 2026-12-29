import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Plus,
  RotateCcw,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useOcean } from '../OceanContext';
import { ExportBar } from '../components/ExportBar';
import { getTodayStr } from '../seedOceanData';
import type { ClassProgram, OceanClass, SessionOverride, SoaType } from '../types';

const DAYS: { dow: 1 | 2 | 3 | 4 | 5 | 6 | 7; label: string; short: string }[] = [
  { dow: 1, label: 'Thứ 2', short: 'T2' },
  { dow: 2, label: 'Thứ 3', short: 'T3' },
  { dow: 3, label: 'Thứ 4', short: 'T4' },
  { dow: 4, label: 'Thứ 5', short: 'T5' },
  { dow: 5, label: 'Thứ 6', short: 'T6' },
  { dow: 6, label: 'Thứ 7', short: 'T7' },
  { dow: 7, label: 'Chủ nhật', short: 'CN' },
];

const SOA_TYPES: SoaType[] = ['Interview', 'Event', 'Lớp EB'];

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function calcDurationHours(start: string, end: string): number {
  const diff = toMinutes(end) - toMinutes(start);
  return diff > 0 ? Math.round((diff / 60) * 100) / 100 : 1;
}

function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getMondayOfDate(isoDate: string): Date {
  const [y, m, day] = isoDate.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, day || 1);
  const jsDow = d.getDay(); // 0=Sun..6=Sat
  const diff = jsDow === 0 ? -6 : 1 - jsDow;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(base: Date, delta: number): Date {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + delta);
  return d;
}

function formatShortDdMm(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}`;
}

function programCardClasses(program: ClassProgram): string {
  switch (program) {
    case 'KINDY':
      return 'border-amber-400 bg-amber-50/90 text-amber-950';
    case 'KIDS':
      return 'border-sky-500 bg-sky-50/90 text-sky-950';
    case 'TEENS':
      return 'border-red-500 bg-red-50/90 text-red-950';
    case 'IELTS':
      return 'border-emerald-500 bg-emerald-50/90 text-emerald-950';
    case 'Custom':
      return 'border-purple-500 bg-purple-50/90 text-purple-950';
    default:
      return 'border-slate-400 bg-slate-50 text-slate-900';
  }
}

function getSessionBand(startTime: string): 'Sáng' | 'Chiều' | 'Tối' {
  const mins = toMinutes(startTime);
  if (mins < 12 * 60) return 'Sáng';
  if (mins < 17 * 60) return 'Chiều';
  return 'Tối';
}

interface TimetableCard {
  kind: 'class' | 'soa';
  id: string;
  dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  dateIso: string;
  startTime: string;
  endTime: string;
  timeRange: string;
  title: string;
  program?: ClassProgram;
  fetName: string;
  cmName?: string;
  taName?: string;
  room?: string;
  classId?: string;
  slotId?: string;
  soaType?: SoaType;
  soaId?: string;
  note?: string;
  override?: SessionOverride;
  hours: number;
}

export function ModuleBSchedule() {
  const {
    classesFile,
    dataFile,
    currentUser,
    can,
    updateClassesFile,
    updateDataFile,
    addSystemLog,
    notify,
  } = useOcean();

  const isAdmin = currentUser?.role === 'Admin' && can('B', 'editTable');
  const todayIso = getTodayStr();
  const currentMonday = useMemo(() => getMondayOfDate(todayIso), [todayIso]);

  // Week navigation (0 = current week, negative = past weeks, positive = future weeks)
  const [weekOffset, setWeekOffset] = useState<number>(0);

  const weekStart = useMemo(() => addDays(currentMonday, weekOffset * 7), [currentMonday, weekOffset]);
  const weekDates = useMemo(() => {
    const map: Record<1 | 2 | 3 | 4 | 5 | 6 | 7, string> = {
      1: toIsoDate(addDays(weekStart, 0)),
      2: toIsoDate(addDays(weekStart, 1)),
      3: toIsoDate(addDays(weekStart, 2)),
      4: toIsoDate(addDays(weekStart, 3)),
      5: toIsoDate(addDays(weekStart, 4)),
      6: toIsoDate(addDays(weekStart, 5)),
      7: toIsoDate(addDays(weekStart, 6)),
    };
    return map;
  }, [weekStart]);

  const weekStartIso = weekDates[1];
  const weekEndIso = weekDates[7];

  // Quick dropdown options for current + 8 past weeks + 2 upcoming weeks
  const weekOptions = useMemo(() => {
    const opts: { offset: number; label: string }[] = [];
    for (let o = 2; o >= -10; o -= 1) {
      const m = addDays(currentMonday, o * 7);
      const s = addDays(m, 6);
      const tag = o === 0 ? ' (Tuần hiện tại)' : o < 0 ? ` (${Math.abs(o)} tuần trước)` : ` (+${o} tuần)`;
      opts.push({
        offset: o,
        label: `${formatShortDdMm(toIsoDate(m))} – ${formatShortDdMm(toIsoDate(s))}${tag}`,
      });
    }
    return opts;
  }, [currentMonday]);

  // Combined filters: FET, CM, TA
  const [fetFilter, setFetFilter] = useState<string>('ALL');
  const [cmFilter, setCmFilter] = useState<string>('ALL');
  const [taFilter, setTaFilter] = useState<string>('ALL');

  // Override detail popover (hover or click/tap on red !)
  const [inspectOverride, setInspectOverride] = useState<{
    classCode: string;
    oldSchedule: string;
    newSchedule: string;
    reason: string;
    mode: SessionOverride['mode'];
  } | null>(null);

  // Admin Cancel/Reschedule modal
  const [overrideTarget, setOverrideTarget] = useState<{
    cls: OceanClass;
    slotId: string;
    dateIso: string;
    timeRange: string;
  } | null>(null);
  const [overrideMode, setOverrideMode] = useState<'push_end' | 'custom_makeup'>('push_end');
  const [makeupDate, setMakeupDate] = useState(todayIso);
  const [makeupStart, setMakeupStart] = useState('16:30');
  const [makeupEnd, setMakeupEnd] = useState('18:00');
  const [overrideReason, setOverrideReason] = useState('');

  // Admin SOA Multi-date Monthly Calendar modal
  const [showSoaModal, setShowSoaModal] = useState(false);
  const [soaType, setSoaType] = useState<SoaType>('Interview');
  const [soaTitle, setSoaTitle] = useState('');
  const [soaFet, setSoaFet] = useState(
    dataFile.staff.find((s) => s.title === 'FET')?.fullName || 'Teacher Marco',
  );
  const [soaNote, setSoaNote] = useState('');
  const [soaCalMonth, setSoaCalMonth] = useState(() => todayIso.slice(0, 7)); // YYYY-MM
  // Map of selected ISO dates -> custom { start, end } (default 16:30 - 17:30 / 4:30 P.M–5:30 P.M)
  const [soaSelectedDates, setSoaSelectedDates] = useState<
    Record<string, { start: string; end: string }>
  >({
    [todayIso]: { start: '16:30', end: '17:30' },
  });

  // Collect filter lists
  const { allFets, allCms, allTas } = useMemo(() => {
    const fets = new Set<string>();
    const cms = new Set<string>();
    const tas = new Set<string>();
    dataFile.staff.forEach((s) => {
      if (s.title === 'FET' || s.title === 'FBM') fets.add(s.fullName);
      if (s.title === 'CM') cms.add(s.fullName);
      if (s.title === 'ATL' || s.title === 'TTL') tas.add(s.fullName);
    });
    classesFile.classes.forEach((c) => {
      if (c.cmName && c.cmName !== '?') cms.add(c.cmName);
      if (c.taName && c.taName !== '?') tas.add(c.taName);
      c.sessions.forEach((s) => {
        if (s.fetName && s.fetName !== '?') fets.add(s.fetName);
      });
    });
    dataFile.soaEntries.forEach((soa) => {
      if (soa.fetName) fets.add(soa.fetName);
    });
    return {
      allFets: Array.from(fets).sort(),
      allCms: Array.from(cms).sort(),
      allTas: Array.from(tas).sort(),
    };
  }, [classesFile.classes, dataFile.soaEntries, dataFile.staff]);

  // Build all cards for the selected week
  const allWeekCards = useMemo<TimetableCard[]>(() => {
    const list: TimetableCard[] = [];

    classesFile.classes.forEach((cls) => {
      if (cmFilter !== 'ALL' && cls.cmName !== cmFilter) return;
      if (taFilter !== 'ALL' && cls.taName !== taFilter) return;

      cls.sessions.forEach((slot) => {
        const sessionDateIso = weekDates[slot.dayOfWeek];
        // Respect teacherChangeDate milestone if viewing past week
        const activeFet =
          cls.teacherChangeDate && cls.previousFet && sessionDateIso < cls.teacherChangeDate
            ? cls.previousFet
            : slot.fetName;

        if (fetFilter !== 'ALL' && activeFet !== fetFilter) return;

        // Match override for this exact date or latest slot override within this week
        const matchedOverride = cls.sessionOverrides.find(
          (o) =>
            o.slotId === slot.id &&
            (o.originalDate === sessionDateIso ||
              (o.originalDate >= weekStartIso && o.originalDate <= weekEndIso)),
        );

        list.push({
          kind: 'class',
          id: `${cls.id}_${slot.id}_${sessionDateIso}`,
          dayOfWeek: slot.dayOfWeek,
          dateIso: sessionDateIso,
          startTime: slot.startTime,
          endTime: slot.endTime,
          timeRange: `${slot.startTime} – ${slot.endTime}`,
          title: cls.code,
          program: cls.program,
          fetName: activeFet,
          cmName: cls.cmName,
          taName: cls.taName,
          room: cls.room,
          classId: cls.id,
          slotId: slot.id,
          override: matchedOverride,
          hours: calcDurationHours(slot.startTime, slot.endTime),
        });
      });

      // Also show custom makeup sessions moved INTO this selected week!
      cls.sessionOverrides.forEach((ovr) => {
        if (
          ovr.mode === 'custom_makeup' &&
          ovr.makeupDate &&
          ovr.makeupDate >= weekStartIso &&
          ovr.makeupDate <= weekEndIso
        ) {
          const origSlot = cls.sessions.find((s) => s.id === ovr.slotId) || cls.sessions[0];
          const activeFet = origSlot?.fetName || 'FET';
          if (fetFilter !== 'ALL' && activeFet !== fetFilter) return;

          const [y, m, d] = ovr.makeupDate.split('-').map(Number);
          const jsDow = new Date(y, (m || 1) - 1, d || 1).getDay();
          const isoDow = (jsDow === 0 ? 7 : jsDow) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
          const parts = (ovr.makeupTime || '16:30 - 18:00').split('-').map((x) => x.trim());
          const st = parts[0] || '16:30';
          const en = parts[1] || '18:00';

          list.push({
            kind: 'class',
            id: `makeup_${cls.id}_${ovr.id}`,
            dayOfWeek: isoDow,
            dateIso: ovr.makeupDate,
            startTime: st,
            endTime: en,
            timeRange: `${st} – ${en}`,
            title: `${cls.code} (Bù)`,
            program: cls.program,
            fetName: activeFet,
            cmName: cls.cmName,
            taName: cls.taName,
            room: cls.room,
            classId: cls.id,
            slotId: ovr.slotId,
            override: ovr,
            hours: calcDurationHours(st, en),
          });
        }
      });
    });

    // Add SOA cards that fall within this selected week (NOT added to teaching hours!)
    dataFile.soaEntries.forEach((soa) => {
      if (soa.date < weekStartIso || soa.date > weekEndIso) return;
      if (fetFilter !== 'ALL' && soa.fetName !== fetFilter) return;
      if (cmFilter !== 'ALL' || taFilter !== 'ALL') return;

      list.push({
        kind: 'soa',
        id: soa.id,
        soaId: soa.id,
        dayOfWeek: soa.dayOfWeek,
        dateIso: soa.date,
        startTime: soa.startTime,
        endTime: soa.endTime,
        timeRange: `${soa.startTime} – ${soa.endTime}`,
        title: soa.title || soa.type,
        soaType: soa.type,
        fetName: soa.fetName,
        note: soa.note,
        hours: soa.hours,
      });
    });

    return list;
  }, [
    classesFile.classes,
    cmFilter,
    dataFile.soaEntries,
    fetFilter,
    taFilter,
    weekDates,
    weekEndIso,
    weekStartIso,
  ]);

  // Unified sorted rows with empty gap separator rows between non-adjacent time slots
  const unifiedRows = useMemo(() => {
    const slotMap = new Map<string, { startTime: string; endTime: string; range: string }>();
    allWeekCards.forEach((c) => {
      if (!slotMap.has(c.timeRange)) {
        slotMap.set(c.timeRange, {
          startTime: c.startTime,
          endTime: c.endTime,
          range: c.timeRange,
        });
      }
    });

    const sorted = Array.from(slotMap.values()).sort((a, b) => {
      const diff = toMinutes(a.startTime) - toMinutes(b.startTime);
      return diff !== 0 ? diff : toMinutes(a.endTime) - toMinutes(b.endTime);
    });

    const rows: (
      | { type: 'slot'; startTime: string; endTime: string; range: string; band: 'Sáng' | 'Chiều' | 'Tối' }
      | { type: 'gap'; id: string; label: string }
    )[] = [];

    sorted.forEach((slot, idx) => {
      const band = getSessionBand(slot.startTime);
      if (idx > 0) {
        const prev = sorted[idx - 1];
        const prevEnd = toMinutes(prev.endTime);
        const currStart = toMinutes(slot.startTime);
        // Insert an empty visual gap row whenever time slots are non-adjacent (gap > 15 min) or cross band
        if (currStart - prevEnd > 15) {
          const prevBand = getSessionBand(prev.startTime);
          rows.push({
            type: 'gap',
            id: `gap_${prev.range}_${slot.range}`,
            label:
              prevBand !== band
                ? `— Chuyển buổi: ${prevBand} → ${band} —`
                : `Khoảng trống (${prev.endTime} – ${slot.startTime})`,
          });
        }
      }
      rows.push({ type: 'slot', ...slot, band });
    });

    return rows;
  }, [allWeekCards]);

  // Single-FET weekly summary stats (Teaching ONLY — SOA listed separately, never summed into teaching!)
  const singleFetStats = useMemo(() => {
    if (fetFilter === 'ALL') return null;
    const teachingCards = allWeekCards.filter(
      (c) => c.kind === 'class' && c.override?.mode !== 'push_end',
    );
    const soaCards = allWeekCards.filter((c) => c.kind === 'soa');
    const teachingHours = teachingCards.reduce((sum, c) => sum + c.hours, 0);
    const soaHours = soaCards.reduce((sum, c) => sum + c.hours, 0);
    return {
      fetName: fetFilter,
      teachingSessions: teachingCards.length,
      teachingHours,
      soaSessions: soaCards.length,
      soaHours,
    };
  }, [allWeekCards, fetFilter]);

  const handleSaveOverride = () => {
    if (!overrideTarget || !isAdmin) return;
    // Per v1.3 spec: if reason left blank, automatically save as "none"
    const normalizedReason = overrideReason.trim() || 'none';

    const newOverride: SessionOverride = {
      id: `ovr_${Date.now()}`,
      originalDate: overrideTarget.dateIso,
      slotId: overrideTarget.slotId,
      mode: overrideMode,
      makeupDate: overrideMode === 'custom_makeup' ? makeupDate : undefined,
      makeupTime: overrideMode === 'custom_makeup' ? `${makeupStart} - ${makeupEnd}` : undefined,
      reason: normalizedReason,
      createdAt: todayIso,
    };

    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === overrideTarget.cls.id
          ? {
              ...c,
              sessionOverrides: [
                ...c.sessionOverrides.filter(
                  (o) =>
                    !(
                      o.slotId === overrideTarget.slotId &&
                      o.originalDate === overrideTarget.dateIso
                    ),
                ),
                newOverride,
              ],
            }
          : c,
      ),
    }));

    addSystemLog(
      'Nghỉ lễ / Đổi buổi',
      `${overrideMode === 'push_end' ? 'Lùi buổi về cuối khóa' : 'Đổi lịch học bù'} — ${overrideTarget.cls.code}`,
      `Buổi gốc: ${overrideTarget.dateIso} (${overrideTarget.timeRange})${
        overrideMode === 'custom_makeup'
          ? ` → Lịch mới: ${makeupDate} (${makeupStart}–${makeupEnd})`
          : ' → Dời xuống cuối khóa'
      }. Lý do: ${normalizedReason}`,
    );
    notify('success', `Đã lưu điều chỉnh buổi học cho ${overrideTarget.cls.code} (Lý do: ${normalizedReason}).`);
    setOverrideTarget(null);
    setOverrideReason('');
  };

  const handleRemoveOverride = (classId: string, overrideId: string) => {
    if (!isAdmin) return;
    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId
          ? { ...c, sessionOverrides: c.sessionOverrides.filter((o) => o.id !== overrideId) }
          : c,
      ),
    }));
    notify('info', 'Đã khôi phục buổi học về lịch gốc.');
  };

  // Monthly calendar days helper for SOA multi-date picker
  const soaCalendarCells = useMemo(() => {
    const [y, m] = soaCalMonth.split('-').map(Number);
    if (!y || !m) return [];
    const first = new Date(y, m - 1, 1);
    const startOffset = first.getDay() === 0 ? 6 : first.getDay() - 1; // Mon=0..Sun=6
    const daysInMonth = new Date(y, m, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < startOffset; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [soaCalMonth]);

  const toggleSoaDate = (iso: string) => {
    setSoaSelectedDates((prev) => {
      if (prev[iso]) {
        const next = { ...prev };
        delete next[iso];
        return next;
      }
      // Default 4:30 P.M – 5:30 P.M (16:30 - 17:30)
      return { ...prev, [iso]: { start: '16:30', end: '17:30' } };
    });
  };

  const handleSaveMultiSoa = () => {
    if (!isAdmin) return;
    const entries = Object.entries(soaSelectedDates).sort((a, b) => a[0].localeCompare(b[0]));
    if (entries.length === 0) {
      notify('error', 'Vui lòng chọn ít nhất 1 ngày trên lịch tháng.');
      return;
    }

    const created = entries.map(([dateIso, slot], idx) => {
      const [y, m, d] = dateIso.split('-').map(Number);
      const jsDow = new Date(y, (m || 1) - 1, d || 1).getDay();
      const isoDow = (jsDow === 0 ? 7 : jsDow) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
      return {
        id: `soa_${Date.now()}_${idx}`,
        type: soaType,
        title: soaTitle.trim() || soaType,
        fetName: soaFet,
        dayOfWeek: isoDow,
        date: dateIso,
        startTime: slot.start,
        endTime: slot.end,
        hours: calcDurationHours(slot.start, slot.end),
        note: soaNote.trim(),
      };
    });

    updateDataFile((prev) => ({
      ...prev,
      soaEntries: [...created, ...prev.soaEntries],
    }));

    notify(
      'success',
      `Đã thêm ${created.length} thẻ lịch SOA (${soaType}) cho ${soaFet}. Không cộng vào giờ Teaching.`,
    );
    setShowSoaModal(false);
    setSoaTitle('');
    setSoaNote('');
  };

  const handleDeleteSoa = (soaId: string) => {
    if (!isAdmin) return;
    updateDataFile((prev) => ({
      ...prev,
      soaEntries: prev.soaEntries.filter((s) => s.id !== soaId),
    }));
    notify('info', 'Đã xóa thẻ lịch SOA.');
  };

  const exportColumns = [
    { key: 'day', label: 'Thứ / Ngày' },
    { key: 'time', label: 'Khung giờ' },
    { key: 'type', label: 'Loại' },
    { key: 'title', label: 'Lớp / Hoạt động' },
    { key: 'fet', label: 'FET' },
    { key: 'cm', label: 'CM' },
    { key: 'ta', label: 'TA' },
    { key: 'status', label: 'Trạng thái / Lý do' },
  ];

  const exportRows = useMemo(
    () =>
      allWeekCards.map((c) => ({
        id: c.id,
        cells: {
          day: `${DAYS.find((d) => d.dow === c.dayOfWeek)?.label || ''} (${formatShortDdMm(c.dateIso)})`,
          time: c.timeRange,
          type: c.kind === 'soa' ? `SOA (${c.soaType})` : c.program || 'Lớp',
          title: c.title,
          fet: c.fetName,
          cm: c.cmName || '—',
          ta: c.taName || '—',
          status: c.override
            ? `${c.override.mode === 'push_end' ? 'Lùi cuối khóa' : `Đổi sang ${c.override.makeupDate} ${c.override.makeupTime || ''}`} — Lý do: ${c.override.reason}`
            : c.note || 'Bình thường',
        },
      })),
    [allWeekCards],
  );

  return (
    <div className="space-y-4">
      {/* Header & Week Switcher */}
      <div className="oe-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[var(--oe-accent)]" />
              Mục B – Lịch các lớp (Thời khóa biểu tuần)
            </h2>
            <p className="text-xs text-[var(--oe-muted)] mt-0.5">
              Bảng thời khóa biểu thống nhất Sáng · Chiều · Tối theo tuần (Tuần hiện tại &amp; xem lại tuần quá khứ).
              {isAdmin && ' Bấm vào thẻ lớp để Lùi cuối khóa / Đổi buổi.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setSoaCalMonth(weekStartIso.slice(0, 7));
                  setSoaSelectedDates({ [todayIso]: { start: '16:30', end: '17:30' } });
                  setShowSoaModal(true);
                }}
                className="px-3 py-1.5 text-xs font-bold rounded-md border-2 border-red-500 bg-white text-red-600 hover:bg-red-50 inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm lịch SOA
              </button>
            )}
            <ExportBar
              moduleId="B"
              title={`THỜI KHÓA BIỂU TUẦN (${formatShortDdMm(weekStartIso)} – ${formatShortDdMm(weekEndIso)})`}
              filenameBase={`ocean-tkb-${weekStartIso}`}
              columns={exportColumns}
              rows={exportRows}
            />
          </div>
        </div>

        {/* Week Navigation + Combined FET/CM/TA Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[var(--oe-border)] text-xs">
          {/* Week Picker */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWeekOffset((v) => v - 1)}
              className="p-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)]"
              title="Tuần trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              value={weekOffset}
              onChange={(e) => setWeekOffset(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-semibold"
            >
              {weekOptions.map((o) => (
                <option key={o.offset} value={o.offset}>
                  {o.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setWeekOffset((v) => v + 1)}
              className="p-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)]"
              title="Tuần sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            {weekOffset !== 0 && (
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="px-2.5 py-1.5 rounded border border-[var(--oe-accent)] text-[var(--oe-accent)] font-semibold inline-flex items-center gap-1 hover:bg-[var(--oe-accent-soft)]"
              >
                <RotateCcw className="w-3 h-3" />
                Tuần này
              </button>
            )}
          </div>

          {/* Combined FET + CM + TA Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[var(--oe-muted)] font-semibold">
              <Filter className="w-3.5 h-3.5" /> Lọc:
            </span>
            <select
              value={fetFilter}
              onChange={(e) => setFetFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
            >
              <option value="ALL">Tất cả FET</option>
              {allFets.map((f) => (
                <option key={f} value={f}>
                  FET: {f}
                </option>
              ))}
            </select>

            <select
              value={cmFilter}
              onChange={(e) => setCmFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
            >
              <option value="ALL">Tất cả CM</option>
              {allCms.map((c) => (
                <option key={c} value={c}>
                  CM: {c}
                </option>
              ))}
            </select>

            <select
              value={taFilter}
              onChange={(e) => setTaFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
            >
              <option value="ALL">Tất cả TA</option>
              {allTas.map((t) => (
                <option key={t} value={t}>
                  TA: {t}
                </option>
              ))}
            </select>

            {(fetFilter !== 'ALL' || cmFilter !== 'ALL' || taFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setFetFilter('ALL');
                  setCmFilter('ALL');
                  setTaFilter('ALL');
                }}
                className="px-2.5 py-1.5 rounded border border-red-300 text-red-600 hover:bg-red-50 font-semibold"
              >
                Bỏ lọc
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated Single-FET Weekly Summary Card */}
      {singleFetStats && (
        <div className="oe-surface p-4 border-l-4 border-[var(--oe-accent)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] flex items-center justify-center">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-[var(--oe-muted)] uppercase">
                Thống kê tuần ({formatShortDdMm(weekStartIso)} – {formatShortDdMm(weekEndIso)})
              </p>
              <h3 className="text-sm font-bold">{singleFetStats.fetName}</h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3.5 py-2 rounded-lg bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] text-center">
              <p className="text-[10px] font-semibold uppercase">Buổi dạy (Teaching)</p>
              <p className="text-lg font-extrabold font-mono leading-tight">
                {singleFetStats.teachingSessions} buổi
              </p>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-center">
              <p className="text-[10px] font-semibold uppercase">Tổng giờ Teaching</p>
              <p className="text-lg font-extrabold font-mono leading-tight">
                {singleFetStats.teachingHours.toFixed(1)} giờ
              </p>
            </div>
            <div className="px-3.5 py-2 rounded-lg bg-white border-2 border-red-300 text-red-600 text-center">
              <p className="text-[10px] font-semibold uppercase">Giờ SOA (tách riêng)</p>
              <p className="text-lg font-extrabold font-mono leading-tight">
                {singleFetStats.soaHours.toFixed(1)} giờ ({singleFetStats.soaSessions} mục)
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Unified Weekly Timetable (Morning + Afternoon + Evening in 1 single table) */}
      {can('B', 'viewTable') ? (
        <div className="oe-surface overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[980px]">
            <thead>
              <tr className="bg-[var(--oe-surface-alt)] border-b border-[var(--oe-border)]">
                <th className="p-2.5 w-36 text-left border-r border-[var(--oe-border)]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
                    Khung giờ
                  </span>
                </th>
                {DAYS.map((d) => {
                  const dateIso = weekDates[d.dow];
                  const isToday = dateIso === todayIso;
                  return (
                    <th
                      key={d.dow}
                      className={`p-2 text-center border-r last:border-r-0 border-[var(--oe-border)] ${
                        isToday ? 'bg-[var(--oe-accent-soft)] text-[var(--oe-accent)]' : ''
                      }`}
                    >
                      <div className="font-bold">{d.label}</div>
                      <div className="text-[11px] font-mono opacity-80">
                        {formatShortDdMm(dateIso)}
                        {isToday ? ' · Hôm nay' : ''}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {unifiedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[var(--oe-muted)]">
                    Không có lịch học hoặc lịch SOA nào phù hợp bộ lọc trong tuần này.
                  </td>
                </tr>
              ) : (
                unifiedRows.map((row) => {
                  if (row.type === 'gap') {
                    return (
                      <tr key={row.id} className="bg-[var(--oe-surface-alt)]/55 border-y border-[var(--oe-border)]">
                        <td
                          colSpan={8}
                          className="py-1.5 px-3 text-center text-[10px] font-semibold tracking-wide text-[var(--oe-muted)]"
                        >
                          {row.label}
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr
                      key={row.range}
                      className="border-b border-[var(--oe-border)] align-top hover:bg-[var(--oe-surface-alt)]/25"
                    >
                      <td className="p-2.5 border-r border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/40">
                        <div className="font-mono font-bold text-[var(--oe-accent)]">
                          {row.range}
                        </div>
                        <span className="inline-block mt-1 px-1.5 py-0.5 text-[10px] rounded bg-[var(--oe-surface)] border border-[var(--oe-border)] font-semibold">
                          Buổi {row.band}
                        </span>
                      </td>

                      {DAYS.map((d) => {
                        const cellCards = allWeekCards.filter(
                          (c) => c.dayOfWeek === d.dow && c.timeRange === row.range,
                        );
                        return (
                          <td
                            key={d.dow}
                            className="p-1.5 border-r last:border-r-0 border-[var(--oe-border)] min-w-[125px] space-y-1.5"
                          >
                            {cellCards.map((card) => {
                              if (card.kind === 'soa') {
                                return (
                                  <div
                                    key={card.id}
                                    className="relative p-2 rounded-lg border-2 border-red-500 bg-white text-red-600 shadow-xs space-y-0.5"
                                  >
                                    <div className="flex items-start justify-between gap-1">
                                      <span className="text-[10px] font-extrabold uppercase tracking-wide">
                                        SOA · {card.soaType}
                                      </span>
                                      {isAdmin && card.soaId && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteSoa(card.soaId!)}
                                          className="text-red-400 hover:text-red-700"
                                          title="Xóa thẻ SOA"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                    <p className="font-bold text-[11px] leading-tight text-red-700">
                                      {card.title}
                                    </p>
                                    <p className="text-[10px] text-red-600/90 font-semibold">
                                      FET: {card.fetName} ({card.hours}h)
                                    </p>
                                    {card.note && (
                                      <p className="text-[10px] text-red-500 italic line-clamp-2">
                                        {card.note}
                                      </p>
                                    )}
                                  </div>
                                );
                              }

                              const hasOvr = Boolean(card.override);
                              const oldDesc = `${formatShortDdMm(card.override?.originalDate || card.dateIso)} (${card.timeRange})`;
                              const newDesc =
                                card.override?.mode === 'push_end'
                                  ? 'Lùi xuống cuối khóa'
                                  : `${formatShortDdMm(card.override?.makeupDate || '')} (${card.override?.makeupTime || ''})`;

                              return (
                                <div
                                  key={card.id}
                                  onClick={() => {
                                    if (!isAdmin || !card.classId || !card.slotId) return;
                                    const cls = classesFile.classes.find((c) => c.id === card.classId);
                                    if (!cls) return;
                                    setOverrideTarget({
                                      cls,
                                      slotId: card.slotId,
                                      dateIso: card.dateIso,
                                      timeRange: card.timeRange,
                                    });
                                    setOverrideMode(card.override?.mode || 'push_end');
                                    setMakeupDate(card.override?.makeupDate || card.dateIso);
                                    setOverrideReason(
                                      card.override?.reason === 'none'
                                        ? ''
                                        : card.override?.reason || '',
                                    );
                                  }}
                                  className={`relative p-2 rounded-lg border-2 shadow-xs space-y-0.5 transition-all ${programCardClasses(
                                    card.program || 'Custom',
                                  )} ${isAdmin ? 'cursor-pointer hover:brightness-95' : ''} ${
                                    card.override?.mode === 'push_end' ? 'opacity-70 line-through' : ''
                                  }`}
                                >
                                  {/* Red ! corner badge for cancelled/moved sessions */}
                                  {hasOvr && card.override && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setInspectOverride({
                                          classCode: card.title,
                                          oldSchedule: oldDesc,
                                          newSchedule: newDesc,
                                          reason: card.override!.reason || 'none',
                                          mode: card.override!.mode,
                                        });
                                      }}
                                      title={`Lịch cũ: ${oldDesc} | Lịch mới: ${newDesc} | Lý do: ${card.override.reason || 'none'}`}
                                      className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-red-600 text-white font-extrabold text-[11px] flex items-center justify-center shadow ring-2 ring-white no-underline"
                                      style={{ textDecoration: 'none' }}
                                    >
                                      !
                                    </button>
                                  )}

                                  <p className="font-extrabold text-[11px] leading-tight pr-3">
                                    {card.title}
                                  </p>
                                  <p className="text-[10px] font-semibold">FET: {card.fetName}</p>
                                  <p className="text-[10px] opacity-80">
                                    CM: {card.cmName || '—'} · TA: {card.taName || '—'}
                                  </p>
                                  {card.override && (
                                    <div className="pt-0.5 text-[9px] font-bold text-red-700 flex items-center justify-between gap-1">
                                      <span>
                                        {card.override.mode === 'push_end'
                                          ? 'Dời cuối khóa'
                                          : `Đổi → ${formatShortDdMm(card.override.makeupDate || '')}`}
                                      </span>
                                      {isAdmin && card.classId && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleRemoveOverride(card.classId!, card.override!.id);
                                          }}
                                          className="underline text-slate-600 hover:text-red-700"
                                        >
                                          Gỡ
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="oe-surface p-6 text-center text-xs text-[var(--oe-muted)]">
          Tài khoản không có quyền Xem bảng ở Mục B.
        </div>
      )}

      {/* Override Inspect Popover Modal (tap/click on red !) */}
      {inspectOverride && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="oe-surface w-full max-w-sm p-4 space-y-3 text-xs border-2 border-red-500">
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2">
              <h3 className="font-bold text-red-600 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                Chi tiết Hủy / Đổi buổi — {inspectOverride.classCode}
              </h3>
              <button type="button" onClick={() => setInspectOverride(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <p>
                <strong>Lịch cũ:</strong> <span className="font-mono">{inspectOverride.oldSchedule}</span>
              </p>
              <p>
                <strong>Lịch mới:</strong>{' '}
                <span className="font-mono text-red-600 font-semibold">{inspectOverride.newSchedule}</span>
              </p>
              <p>
                <strong>Lý do:</strong> {inspectOverride.reason}
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setInspectOverride(null)}
                className="px-3.5 py-1.5 oe-accent-btn font-semibold"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Cancel / Reschedule Session Modal */}
      {overrideTarget && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="oe-surface w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <div>
                <h3 className="text-sm font-bold">
                  Hủy / Đổi buổi học — {overrideTarget.cls.code}
                </h3>
                <p className="text-[11px] text-[var(--oe-muted)]">
                  Buổi gốc: {overrideTarget.dateIso} ({overrideTarget.timeRange})
                </p>
              </div>
              <button type="button" onClick={() => setOverrideTarget(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOverrideMode('push_end')}
                className={`p-2.5 rounded-lg border text-left font-semibold ${
                  overrideMode === 'push_end'
                    ? 'border-red-500 bg-red-50 text-red-800'
                    : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)]'
                }`}
              >
                Lùi về cuối khóa
                <span className="block text-[10px] font-normal opacity-80 mt-0.5">
                  Hủy buổi này, dời thêm 1 buổi cuối khóa
                </span>
              </button>
              <button
                type="button"
                onClick={() => setOverrideMode('custom_makeup')}
                className={`p-2.5 rounded-lg border text-left font-semibold ${
                  overrideMode === 'custom_makeup'
                    ? 'border-[var(--oe-accent)] bg-[var(--oe-accent-soft)] text-[var(--oe-accent)]'
                    : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)]'
                }`}
              >
                Custom (Đổi ngày/giờ)
                <span className="block text-[10px] font-normal opacity-80 mt-0.5">
                  Chọn ngày học bù &amp; khung giờ mới
                </span>
              </button>
            </div>

            {overrideMode === 'custom_makeup' && (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Ngày học bù</label>
                  <input
                    type="date"
                    value={makeupDate}
                    onChange={(e) => setMakeupDate(e.target.value)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Giờ bắt đầu</label>
                  <input
                    type="time"
                    value={makeupStart}
                    onChange={(e) => setMakeupStart(e.target.value)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Giờ kết thúc</label>
                  <input
                    type="time"
                    value={makeupEnd}
                    onChange={(e) => setMakeupEnd(e.target.value)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block font-semibold mb-1">
                Lý do hủy / đổi lịch{' '}
                <span className="text-[10px] font-normal text-[var(--oe-muted)]">
                  (Bỏ trống sẽ tự lưu là &ldquo;none&rdquo;)
                </span>
              </label>
              <textarea
                rows={3}
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="VD: Nghỉ lễ 20/11, giáo viên bận coi thi..."
                className="w-full p-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="px-3.5 py-1.5 rounded border border-[var(--oe-border)]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveOverride}
                className="px-4 py-1.5 font-semibold oe-accent-btn"
              >
                Xác nhận điều chỉnh
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Add SOA Modal with Multi-Date Monthly Calendar & Per-Date Time Slots */}
      {showSoaModal && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="oe-surface w-full max-w-2xl p-5 space-y-4 text-xs my-6 border-2 border-red-400">
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-red-600">
                  Thêm lịch SOA văn phòng (Chọn nhiều ngày trên lịch tháng)
                </h3>
                <p className="text-[11px] text-[var(--oe-muted)]">
                  Thẻ nền trắng chữ đỏ · Mặc định 4:30 P.M – 5:30 P.M (16:30–17:30) · Không cộng dồn vào giờ Teaching
                </p>
              </div>
              <button type="button" onClick={() => setShowSoaModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">Loại SOA</label>
                <select
                  value={soaType}
                  onChange={(e) => setSoaType(e.target.value as SoaType)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                >
                  {SOA_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Giáo viên (FET)</label>
                <select
                  value={soaFet}
                  onChange={(e) => setSoaFet(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                >
                  {allFets.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Tiêu đề hoạt động</label>
                <input
                  value={soaTitle}
                  onChange={(e) => setSoaTitle(e.target.value)}
                  placeholder={`VD: ${soaType} chi nhánh`}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Monthly calendar multi-date picker */}
              <div className="p-3 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold">Chọn các ngày SOA:</span>
                  <input
                    type="month"
                    value={soaCalMonth}
                    onChange={(e) => setSoaCalMonth(e.target.value)}
                    className="px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)] font-mono text-[11px]"
                  />
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[var(--oe-muted)]">
                  {DAYS.map((d) => (
                    <div key={d.dow}>{d.short}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {soaCalendarCells.map((iso, idx) => {
                    if (!iso) return <div key={`empty_${idx}`} />;
                    const selected = Boolean(soaSelectedDates[iso]);
                    const dayNum = Number(iso.slice(8, 10));
                    return (
                      <button
                        key={iso}
                        type="button"
                        onClick={() => toggleSoaDate(iso)}
                        className={`py-1.5 rounded text-xs font-mono font-semibold border transition-colors ${
                          selected
                            ? 'bg-red-600 text-white border-red-700 shadow-xs'
                            : 'bg-[var(--oe-surface)] border-[var(--oe-border)] hover:border-red-400'
                        }`}
                      >
                        {dayNum}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Per-date custom time slots */}
              <div className="p-3 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/50 space-y-2 max-h-[270px] overflow-y-auto">
                <p className="font-bold">
                  Khung giờ từng ngày đã chọn ({Object.keys(soaSelectedDates).length} ngày):
                </p>
                {Object.keys(soaSelectedDates).length === 0 ? (
                  <p className="text-[11px] text-[var(--oe-muted)] italic">
                    Nhấp vào các ngày trên lịch bên trái để thêm.
                  </p>
                ) : (
                  Object.entries(soaSelectedDates)
                    .sort((a, b) => a[0].localeCompare(b[0]))
                    .map(([iso, times]) => (
                      <div
                        key={iso}
                        className="flex items-center gap-1.5 p-1.5 rounded bg-[var(--oe-surface)] border border-[var(--oe-border)]"
                      >
                        <span className="font-mono font-bold text-red-600 w-20 shrink-0">
                          {formatShortDdMm(iso)}
                        </span>
                        <input
                          type="time"
                          value={times.start}
                          onChange={(e) =>
                            setSoaSelectedDates((prev) => ({
                              ...prev,
                              [iso]: { ...prev[iso], start: e.target.value },
                            }))
                          }
                          className="px-1.5 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono text-[11px]"
                        />
                        <span>–</span>
                        <input
                          type="time"
                          value={times.end}
                          onChange={(e) =>
                            setSoaSelectedDates((prev) => ({
                              ...prev,
                              [iso]: { ...prev[iso], end: e.target.value },
                            }))
                          }
                          className="px-1.5 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => toggleSoaDate(iso)}
                          className="ml-auto text-slate-400 hover:text-red-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                )}
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">Ghi chú SOA</label>
              <input
                value={soaNote}
                onChange={(e) => setSoaNote(e.target.value)}
                placeholder="Ghi chú địa điểm, số lượng HV test..."
                className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSoaModal(false)}
                className="px-3.5 py-1.5 rounded border border-[var(--oe-border)]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveMultiSoa}
                className="px-4 py-1.5 font-bold rounded-md bg-red-600 text-white hover:bg-red-700"
              >
                Lưu {Object.keys(soaSelectedDates).length} thẻ SOA
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
