import { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Filter,
  GraduationCap,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { useOcean } from '../OceanContext';
import { ExportBar } from '../components/ExportBar';
import { getTodayStr } from '../seedOceanData';
import type {
  ClassProgram,
  ExamFormat,
  ExamScoreRow,
  ExamSession,
  ExamShift,
} from '../types';

const SHIFTS: ExamShift[] = ['Sáng', 'Trưa', 'Chiều', 'Tối'];
const QUARTERS = ['Quý I', 'Quý II', 'Quý III', 'Quý IV'] as const;
const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/** v1.3 density rule: <=3 green, 4-6 yellow, >=7 red */
function dailyDensityTone(count: number): string {
  if (count >= 7) return 'bg-red-100 text-red-800 border-red-300';
  if (count >= 4) return 'bg-amber-100 text-amber-900 border-amber-300';
  return 'bg-emerald-100 text-emerald-800 border-emerald-300';
}

function getIsoDow(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  const js = new Date(y, (m || 1) - 1, d || 1).getDay();
  return js === 0 ? 7 : js;
}

function inferShiftFromStart(startTime: string): ExamShift {
  const h = Number((startTime || '09:00').split(':')[0]);
  if (h < 11) return 'Sáng';
  if (h < 14) return 'Trưa';
  if (h < 17) return 'Chiều';
  return 'Tối';
}

export function ModuleGExams() {
  const { dataFile, classesFile, currentUser, can, updateDataFile, notify } = useOcean();
  const isAdmin = currentUser?.role === 'Admin' && can('G', 'editTable');
  const todayIso = getTodayStr();

  // Filters (FET, Level, Program) + Reset
  const [fetFilter, setFetFilter] = useState('ALL');
  const [programFilter, setProgramFilter] = useState<'ALL' | ClassProgram>('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [activeExamId, setActiveExamId] = useState<string>(dataFile.exams[0]?.id || '');

  // Create Exam Modal state
  const [showCreate, setShowCreate] = useState(false);
  const [examFormat, setExamFormat] = useState<ExamFormat>('Theo lớp');
  const [examTitle, setExamTitle] = useState('');
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>(
    classesFile.classes[0] ? [classesFile.classes[0].id] : [],
  );

  // Mode 1 ("Theo lớp"): Interactive monthly calendar marking exam dates
  const [calMonth, setCalMonth] = useState(() => todayIso.slice(0, 7));
  const [pickedExamDates, setPickedExamDates] = useState<string[]>([todayIso]);

  // Mode 2 ("Chọn lọc"): Age range
  const [ageFrom, setAgeFrom] = useState<number>(6);
  const [ageTo, setAgeTo] = useState<number>(12);
  const [selectiveDate, setSelectiveDate] = useState(todayIso);
  const [selectiveFet, setSelectiveFet] = useState(
    dataFile.staff.find((s) => s.title === 'FET')?.fullName || 'Teacher Marco',
  );
  const [selectiveStart, setSelectiveStart] = useState('09:00');
  const [selectiveEnd, setSelectiveEnd] = useState('10:30');

  // Mode 3 ("BI-ANNUAL"): Quarter I–IV + date range + per-class up to 2 sessions
  const [biQuarter, setBiQuarter] = useState<(typeof QUARTERS)[number]>('Quý IV');
  const [biRangeStart, setBiRangeStart] = useState(todayIso);
  const [biRangeEnd, setBiRangeEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [biClassDates, setBiClassDates] = useState<Record<string, [string, string]>>({});

  // Derived filter options
  const allFets = useMemo(() => {
    const s = new Set<string>();
    dataFile.exams.forEach((e) => s.add(e.fetName));
    dataFile.staff.filter((st) => st.title === 'FET').forEach((st) => s.add(st.fullName));
    return Array.from(s).sort();
  }, [dataFile.exams, dataFile.staff]);

  const allLevels = useMemo(() => {
    const s = new Set<string>();
    dataFile.exams.forEach((e) => {
      if (e.level && e.level !== '—') s.add(e.level);
    });
    return Array.from(s).sort();
  }, [dataFile.exams]);

  const filteredExams = useMemo(
    () =>
      dataFile.exams.filter((ex) => {
        if (fetFilter !== 'ALL' && ex.fetName !== fetFilter) return false;
        if (programFilter !== 'ALL' && ex.program !== programFilter) return false;
        if (levelFilter !== 'ALL' && ex.level !== levelFilter) return false;
        return true;
      }),
    [dataFile.exams, fetFilter, levelFilter, programFilter],
  );

  // Unique sorted dates in filteredExams for the 4-shift timetable
  const examDates = useMemo(() => {
    const set = new Set<string>();
    filteredExams.forEach((e) => set.add(e.date));
    return Array.from(set).sort();
  }, [filteredExams]);

  const activeExam = useMemo(
    () =>
      filteredExams.find((e) => e.id === activeExamId) ||
      filteredExams[0] ||
      dataFile.exams[0] ||
      null,
    [activeExamId, dataFile.exams, filteredExams],
  );

  // Calendar grid for "Theo lớp" mode: highlights days that match selected classes' schedules in baby-blue
  const scheduleDowSet = useMemo(() => {
    const set = new Set<number>();
    classesFile.classes
      .filter((c) => selectedClassIds.includes(c.id))
      .forEach((c) => c.sessions.forEach((sl) => set.add(sl.dayOfWeek)));
    return set;
  }, [classesFile.classes, selectedClassIds]);

  const calendarCells = useMemo(() => {
    const [y, m] = calMonth.split('-').map(Number);
    if (!y || !m) return [];
    const first = new Date(y, m - 1, 1);
    const offset = first.getDay() === 0 ? 6 : first.getDay() - 1;
    const totalDays = new Date(y, m, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < offset; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) {
      cells.push(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    return cells;
  }, [calMonth]);

  const toggleClassPick = (clsId: string) => {
    setSelectedClassIds((prev) =>
      prev.includes(clsId) ? prev.filter((id) => id !== clsId) : [...prev, clsId],
    );
  };

  const toggleAllClasses = () => {
    if (selectedClassIds.length === classesFile.classes.length) {
      setSelectedClassIds([]);
    } else {
      setSelectedClassIds(classesFile.classes.map((c) => c.id));
    }
  };

  const togglePickedDate = (iso: string) => {
    setPickedExamDates((prev) =>
      prev.includes(iso) ? prev.filter((d) => d !== iso) : [...prev, iso].sort(),
    );
  };

  const handleCreateExam = () => {
    if (!isAdmin) return;
    const created: ExamSession[] = [];
    const yearNow = new Date().getFullYear();

    if (examFormat === 'Theo lớp') {
      const targetClasses = classesFile.classes.filter((c) => selectedClassIds.includes(c.id));
      if (targetClasses.length === 0 || pickedExamDates.length === 0) {
        notify('error', 'Vui lòng chọn ít nhất 1 lớp và 1 ngày thi trên lịch tháng.');
        return;
      }

      targetClasses.forEach((cls) => {
        pickedExamDates.forEach((dateIso, idx) => {
          const dow = getIsoDow(dateIso);
          const matchedSlot = cls.sessions.find((s) => s.dayOfWeek === dow) || cls.sessions[0];
          const st = matchedSlot?.startTime || '17:30';
          const en = matchedSlot?.endTime || '19:00';
          created.push({
            id: `ex_${Date.now()}_${cls.id}_${idx}`,
            title: `${examTitle.trim() || 'Kiểm tra định kỳ'} — ${cls.code}`,
            format: 'Theo lớp',
            program: cls.program,
            level: cls.level,
            classCodes: [cls.code],
            fetName: matchedSlot?.fetName || 'FET',
            date: dateIso,
            shift: inferShiftFromStart(st),
            startTime: st,
            endTime: en,
            room: cls.room || '—',
            scores: cls.students.map((stItem) => ({
              studentId: stItem.id,
              studentName: stItem.fullName,
              classCode: cls.code,
              didNotTake: false,
              listening: '',
              readingWriting: '',
              speaking: '',
              overall: '',
              evaluation: '',
            })),
          });
        });
      });
    } else if (examFormat === 'Chọn lọc (theo độ tuổi)') {
      const matchedStudents: ExamScoreRow[] = [];
      const classCodeSet = new Set<string>();
      classesFile.classes.forEach((cls) => {
        cls.students.forEach((stItem) => {
          const age = yearNow - stItem.birthYear;
          if (age >= ageFrom && age <= ageTo) {
            classCodeSet.add(cls.code);
            matchedStudents.push({
              studentId: stItem.id,
              studentName: stItem.fullName,
              classCode: cls.code,
              didNotTake: false,
              listening: '',
              readingWriting: '',
              speaking: '',
              overall: '',
              evaluation: '',
            });
          }
        });
      });

      if (matchedStudents.length === 0) {
        notify('warning', `Không tìm thấy học viên nào trong độ tuổi ${ageFrom}–${ageTo}.`);
        return;
      }

      created.push({
        id: `ex_age_${Date.now()}`,
        title: examTitle.trim() || `Kỳ thi chọn lọc (${ageFrom}–${ageTo} tuổi)`,
        format: 'Chọn lọc (theo độ tuổi)',
        program: 'Custom',
        level: `${ageFrom}-${ageTo}T`,
        classCodes: Array.from(classCodeSet).slice(0, 6),
        ageRange: `${ageFrom}-${ageTo} tuổi`,
        fetName: selectiveFet,
        date: selectiveDate,
        shift: inferShiftFromStart(selectiveStart),
        startTime: selectiveStart,
        endTime: selectiveEnd,
        room: 'Hội trường',
        scores: matchedStudents,
      });
    } else {
      // BI-ANNUAL: Quarter I–IV + date range; per class up to 2 sessions (earlier=Paper test, later=Speaking test)
      const targetClasses = classesFile.classes.filter((c) => selectedClassIds.includes(c.id));
      if (targetClasses.length === 0) {
        notify('error', 'Vui lòng chọn ít nhất 1 lớp cho kỳ thi BI-ANNUAL.');
        return;
      }

      targetClasses.forEach((cls) => {
        const pair = biClassDates[cls.id] || [biRangeStart, biRangeEnd];
        const validDates = pair
          .filter((d) => Boolean(d))
          .sort((a, b) => a.localeCompare(b));
        const uniqueDates = Array.from(new Set(validDates));

        uniqueDates.slice(0, 2).forEach((dateIso, idx) => {
          // Earlier session automatically becomes Paper test; later session automatically becomes Speaking test
          const subType: 'Paper test' | 'Speaking test' =
            idx === 0 ? 'Paper test' : 'Speaking test';
          const dow = getIsoDow(dateIso);
          const matchedSlot = cls.sessions.find((s) => s.dayOfWeek === dow) || cls.sessions[0];
          const st = matchedSlot?.startTime || '17:30';
          const en = matchedSlot?.endTime || '19:00';

          created.push({
            id: `ex_bi_${Date.now()}_${cls.id}_${idx}`,
            title: `${examTitle.trim() || `BI-ANNUAL ${biQuarter}/${yearNow}`} — ${subType} (${cls.code})`,
            format: 'BI-ANNUAL',
            subType,
            quarter: `${biQuarter}/${yearNow}`,
            program: cls.program,
            level: cls.level,
            classCodes: [cls.code],
            fetName: matchedSlot?.fetName || 'FET',
            date: dateIso,
            shift: inferShiftFromStart(st),
            startTime: st,
            endTime: en,
            room: cls.room || '—',
            scores: cls.students.map((stItem) => ({
              studentId: stItem.id,
              studentName: stItem.fullName,
              classCode: cls.code,
              didNotTake: false,
              listening: '',
              readingWriting: '',
              speaking: '',
              overall: '',
              evaluation: '',
            })),
          });
        });
      });
    }

    if (created.length === 0) return;

    updateDataFile((prev) => ({
      ...prev,
      exams: [...created, ...prev.exams],
    }));
    setActiveExamId(created[0].id);
    notify('success', `Đã tạo thành công ${created.length} ca thi (${examFormat}).`);
    setShowCreate(false);
    setExamTitle('');
  };

  const updateScoreRow = (
    examId: string,
    studentId: string,
    patch: Partial<ExamScoreRow>,
  ) => {
    if (!isAdmin) return;
    updateDataFile((prev) => ({
      ...prev,
      exams: prev.exams.map((ex) =>
        ex.id === examId
          ? {
              ...ex,
              scores: ex.scores.map((row) =>
                row.studentId === studentId ? { ...row, ...patch } : row,
              ),
            }
          : ex,
      ),
    }));
  };

  const handleDeleteExam = (examId: string) => {
    if (!isAdmin) return;
    updateDataFile((prev) => ({
      ...prev,
      exams: prev.exams.filter((e) => e.id !== examId),
    }));
    notify('info', 'Đã xóa ca thi khỏi danh sách.');
  };

  const exportColumns = [
    { key: 'studentName', label: 'Học viên' },
    { key: 'classCode', label: 'Lớp' },
    { key: 'status', label: 'Trạng thái' },
    { key: 'listening', label: 'Listening' },
    { key: 'rw', label: 'R&W' },
    { key: 'speaking', label: 'Speaking' },
    { key: 'overall', label: 'Tổng điểm' },
    { key: 'evaluation', label: 'Đánh giá' },
  ];

  const exportRows = useMemo(
    () =>
      (activeExam?.scores || []).map((s) => ({
        id: s.studentId,
        cells: {
          studentName: s.studentName,
          classCode: s.classCode,
          status: s.didNotTake ? 'Không thi' : 'Dự thi',
          listening: s.didNotTake ? '—' : s.listening,
          rw: s.didNotTake ? '—' : s.readingWriting,
          speaking: s.didNotTake ? '—' : s.speaking,
          overall: s.didNotTake ? '—' : s.overall,
          evaluation: s.evaluation,
        },
      })),
    [activeExam],
  );

  return (
    <div className="space-y-4">
      {/* Header & Filters */}
      <div className="oe-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-[var(--oe-accent)]" />
              Mục G – Kỳ thi (Exams)
            </h2>
            <p className="text-xs text-[var(--oe-muted)] mt-0.5">
              3 chế độ tạo kỳ thi (Theo lớp · Chọn lọc theo tuổi · BI-ANNUAL Quý I–IV tự tách Paper/Speaking) · Biểu đồ 4 ca &amp; bảng điểm gọn
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="px-3.5 py-1.5 text-xs font-bold oe-accent-btn inline-flex items-center gap-1.5"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                Tạo kỳ thi mới
              </button>
            )}
            <ExportBar
              moduleId="G"
              title={`BẢNG ĐIỂM KỲ THI — ${activeExam?.title || 'OCEAN EDU'}`}
              filenameBase={`ocean-ky-thi-${activeExam?.date || 'exam'}`}
              columns={exportColumns}
              rows={exportRows}
            />
          </div>
        </div>

        {/* Filters: FET, Level, Program + Reset button ("Bỏ lọc") */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--oe-border)] text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-[var(--oe-muted)]">
            <Filter className="w-3.5 h-3.5" /> Bộ lọc:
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
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value as 'ALL' | ClassProgram)}
            className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
          >
            <option value="ALL">Tất cả trình độ</option>
            <option value="KINDY">KINDY</option>
            <option value="KIDS">KIDS</option>
            <option value="TEENS">TEENS</option>
            <option value="IELTS">IELTS</option>
            <option value="Custom">Custom</option>
          </select>

          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
          >
            <option value="ALL">Tất cả cấp độ</option>
            {allLevels.map((lv) => (
              <option key={lv} value={lv}>
                Cấp {lv}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setFetFilter('ALL');
              setProgramFilter('ALL');
              setLevelFilter('ALL');
            }}
            className="px-2.5 py-1.5 rounded border border-red-300 text-red-600 hover:bg-red-50 font-semibold inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            Bỏ lọc
          </button>

          <div className="ml-auto flex flex-wrap items-center gap-1.5 text-[10px]">
            <span className="font-semibold text-[var(--oe-muted)]">Mật độ lớp/ngày:</span>
            <span className="px-1.5 py-0.5 rounded border bg-emerald-100 text-emerald-800 border-emerald-300 font-bold">
              ≤ 3 lớp (Xanh)
            </span>
            <span className="px-1.5 py-0.5 rounded border bg-amber-100 text-amber-900 border-amber-300 font-bold">
              4–6 lớp (Vàng)
            </span>
            <span className="px-1.5 py-0.5 rounded border bg-red-100 text-red-800 border-red-300 font-bold">
              ≥ 7 lớp (Đỏ)
            </span>
          </div>
        </div>
      </div>

      {/* 4-Shift Exam Timetable + Daily Density Warning */}
      <div className="oe-surface overflow-x-auto">
        <table className="w-full text-xs border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
              <th className="p-2.5 w-44">Ngày thi &amp; Mật độ</th>
              {SHIFTS.map((sh) => (
                <th key={sh} className="p-2.5 border-l border-[var(--oe-border)]">
                  Ca {sh}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--oe-border)]">
            {examDates.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-[var(--oe-muted)]">
                  Chưa có ca thi nào khớp bộ lọc.
                </td>
              </tr>
            ) : (
              examDates.map((d) => {
                const dayExams = filteredExams.filter((e) => e.date === d);
                return (
                  <tr key={d} className="align-top">
                    <td className="p-2.5 bg-[var(--oe-surface-alt)]/40">
                      <div className="font-mono font-bold">{d}</div>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded border text-[10px] font-bold ${dailyDensityTone(
                          dayExams.length,
                        )}`}
                      >
                        {dayExams.length} lớp thi
                      </span>
                    </td>
                    {SHIFTS.map((sh) => {
                      const shiftItems = dayExams.filter((e) => e.shift === sh);
                      return (
                        <td
                          key={sh}
                          className="p-1.5 border-l border-[var(--oe-border)] space-y-1.5"
                        >
                          {shiftItems.map((ex) => {
                            const selected = activeExam?.id === ex.id;
                            return (
                              <div
                                key={ex.id}
                                onClick={() => setActiveExamId(ex.id)}
                                className={`p-2 rounded-lg border cursor-pointer transition-all space-y-0.5 ${
                                  selected
                                    ? 'border-[var(--oe-accent)] bg-[var(--oe-accent-soft)] ring-1 ring-[var(--oe-accent)]'
                                    : 'border-[var(--oe-border)] bg-[var(--oe-surface)] hover:border-[var(--oe-accent)]/60'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-1">
                                  <span className="font-bold text-[11px] leading-tight">
                                    {ex.classCodes.join(', ')}
                                  </span>
                                  {isAdmin && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteExam(ex.id);
                                      }}
                                      className="text-slate-400 hover:text-red-600"
                                      title="Xóa ca thi"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  <span className="px-1.5 py-0.2 rounded bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] text-[9px] font-bold">
                                    {ex.subType || ex.format}
                                  </span>
                                  {ex.quarter && (
                                    <span className="px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 text-[9px] font-bold">
                                      {ex.quarter}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-[var(--oe-muted)]">
                                  {ex.startTime}–{ex.endTime} · FET: {ex.fetName}
                                </p>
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

      {/* Compact Score Entry Table for Active Exam */}
      {activeExam && can('G', 'viewTable') && (
        <div className="oe-surface p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--oe-border)] pb-2.5">
            <div>
              <h3 className="text-sm font-bold">{activeExam.title}</h3>
              <p className="text-[11px] text-[var(--oe-muted)]">
                Ngày thi: <strong className="font-mono">{activeExam.date}</strong> · Ca{' '}
                {activeExam.shift} ({activeExam.startTime}–{activeExam.endTime}) · FET:{' '}
                <strong>{activeExam.fetName}</strong> · {activeExam.scores.length} học viên
              </p>
            </div>
            <span className="text-[11px] text-[var(--oe-muted)]">
              {isAdmin
                ? 'Tích "Không thi" sẽ gạch ngang tên HV và khóa toàn bộ ô nhập điểm'
                : 'Chế độ xem bảng điểm'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
                  <th className="p-2 w-10 text-center">STT</th>
                  <th className="p-2 min-w-[170px]">Học viên</th>
                  <th className="p-2">Lớp</th>
                  <th className="p-2 text-center w-24">Không thi</th>
                  <th className="p-2 w-24">Listening</th>
                  <th className="p-2 w-24">R &amp; W</th>
                  <th className="p-2 w-24">Speaking</th>
                  <th className="p-2 w-24">Tổng điểm</th>
                  <th className="p-2 min-w-[200px]">Đánh giá / Nhận xét</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--oe-border)]">
                {activeExam.scores.map((row, idx) => {
                  const locked = !isAdmin || row.didNotTake;
                  return (
                    <tr
                      key={row.studentId}
                      className={row.didNotTake ? 'bg-slate-100/75 text-slate-500' : ''}
                    >
                      <td className="p-2 text-center font-mono">{idx + 1}</td>
                      <td className="p-2 font-bold">
                        <span className={row.didNotTake ? 'line-through text-red-600' : ''}>
                          {row.studentName}
                        </span>
                      </td>
                      <td className="p-2 font-mono text-[11px]">{row.classCode}</td>
                      <td className="p-2 text-center">
                        <input
                          type="checkbox"
                          disabled={!isAdmin}
                          checked={row.didNotTake}
                          onChange={(e) =>
                            updateScoreRow(activeExam.id, row.studentId, {
                              didNotTake: e.target.checked,
                            })
                          }
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          disabled={locked}
                          value={row.listening}
                          onChange={(e) =>
                            updateScoreRow(activeExam.id, row.studentId, {
                              listening: e.target.value,
                            })
                          }
                          placeholder={row.didNotTake ? 'Khóa' : '—'}
                          className="w-full px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          disabled={locked}
                          value={row.readingWriting}
                          onChange={(e) =>
                            updateScoreRow(activeExam.id, row.studentId, {
                              readingWriting: e.target.value,
                            })
                          }
                          placeholder={row.didNotTake ? 'Khóa' : '—'}
                          className="w-full px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          disabled={locked}
                          value={row.speaking}
                          onChange={(e) =>
                            updateScoreRow(activeExam.id, row.studentId, {
                              speaking: e.target.value,
                            })
                          }
                          placeholder={row.didNotTake ? 'Khóa' : '—'}
                          className="w-full px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          disabled={locked}
                          value={row.overall}
                          onChange={(e) =>
                            updateScoreRow(activeExam.id, row.studentId, {
                              overall: e.target.value,
                            })
                          }
                          placeholder={row.didNotTake ? 'Khóa' : '—'}
                          className="w-full px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono font-bold text-[var(--oe-accent)] disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          disabled={!isAdmin}
                          value={row.evaluation}
                          onChange={(e) =>
                            updateScoreRow(activeExam.id, row.studentId, {
                              evaluation: e.target.value,
                            })
                          }
                          placeholder="Nhận xét / lý do không thi..."
                          className="w-full px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] disabled:opacity-70"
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

      {/* Admin Create Exam Modal (3 Modes) */}
      {showCreate && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4 overflow-y-auto">
          <div className="oe-surface w-full max-w-3xl p-5 space-y-4 text-xs my-6">
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[var(--oe-accent)]" />
                Tạo kỳ thi mới (3 chế độ)
              </h3>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Selector */}
            <div className="grid grid-cols-3 gap-2">
              {(['Theo lớp', 'Chọn lọc (theo độ tuổi)', 'BI-ANNUAL'] as ExamFormat[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setExamFormat(m)}
                  className={`p-2.5 rounded-lg border font-bold text-center ${
                    examFormat === m
                      ? 'oe-accent-btn border-transparent'
                      : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div>
              <label className="block font-semibold mb-1">Tên kỳ thi</label>
              <input
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder={
                  examFormat === 'BI-ANNUAL'
                    ? `VD: BI-ANNUAL ${biQuarter}`
                    : 'VD: Kiểm tra cuối cấp / Cambridge Mock Test'
                }
                className="w-full px-3 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              />
            </div>

            {/* MODE 1: THEO LỚP */}
            {examFormat === 'Theo lớp' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Multi-class picker with "Chọn toàn bộ" */}
                <div className="p-3 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">
                      Chọn lớp ({selectedClassIds.length}/{classesFile.classes.length})
                    </span>
                    <button
                      type="button"
                      onClick={toggleAllClasses}
                      className="px-2 py-0.5 rounded bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] font-bold"
                    >
                      {selectedClassIds.length === classesFile.classes.length
                        ? 'Bỏ chọn hết'
                        : 'Chọn toàn bộ'}
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
                    {classesFile.classes.map((cls) => (
                      <label
                        key={cls.id}
                        className="flex items-center justify-between p-1.5 rounded hover:bg-[var(--oe-surface)] cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={selectedClassIds.includes(cls.id)}
                            onChange={() => toggleClassPick(cls.id)}
                          />
                          <span className="font-mono font-bold">{cls.code}</span>
                        </span>
                        <span className="text-[10px] text-[var(--oe-muted)]">
                          {cls.students.length} HV
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Interactive monthly calendar (baby-blue schedule days, red-bordered exam dates) */}
                <div className="p-3 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">Lịch tháng chọn ngày thi</span>
                    <input
                      type="month"
                      value={calMonth}
                      onChange={(e) => setCalMonth(e.target.value)}
                      className="px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)] font-mono text-[11px]"
                    />
                  </div>
                  <div className="flex items-center gap-3 text-[10px] text-[var(--oe-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 h-3 rounded bg-sky-100 border border-sky-300 inline-block" />
                      Ngày học của lớp
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 h-3 rounded border-2 border-red-500 inline-block" />
                      Ngày thi đã chọn ({pickedExamDates.length})
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-[var(--oe-muted)]">
                    {WEEKDAY_SHORT.map((w) => (
                      <div key={w}>{w}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {calendarCells.map((iso, idx) => {
                      if (!iso) return <div key={`e_${idx}`} />;
                      const dow = getIsoDow(iso);
                      const isClassDay = scheduleDowSet.has(dow);
                      const isPicked = pickedExamDates.includes(iso);
                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => togglePickedDate(iso)}
                          className={`py-1.5 rounded text-xs font-mono border transition-all ${
                            isClassDay
                              ? 'bg-sky-100 text-sky-900 border-sky-300 font-semibold'
                              : 'bg-[var(--oe-surface)] border-[var(--oe-border)]'
                          } ${isPicked ? 'ring-2 ring-red-500 border-red-500 font-extrabold' : ''}`}
                        >
                          {Number(iso.slice(8, 10))}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* MODE 2: CHỌN LỌC THEO ĐỘ TUỔI */}
            {examFormat === 'Chọn lọc (theo độ tuổi)' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/50">
                <div>
                  <label className="block font-semibold mb-1">Từ tuổi</label>
                  <input
                    type="number"
                    min={3}
                    max={25}
                    value={ageFrom}
                    onChange={(e) => setAgeFrom(Number(e.target.value) || 3)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Đến tuổi</label>
                  <input
                    type="number"
                    min={3}
                    max={25}
                    value={ageTo}
                    onChange={(e) => setAgeTo(Number(e.target.value) || 18)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Ngày thi</label>
                  <input
                    type="date"
                    value={selectiveDate}
                    onChange={(e) => setSelectiveDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">FET coi thi</label>
                  <select
                    value={selectiveFet}
                    onChange={(e) => setSelectiveFet(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                  >
                    {allFets.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Giờ bắt đầu</label>
                  <input
                    type="time"
                    value={selectiveStart}
                    onChange={(e) => setSelectiveStart(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Giờ kết thúc</label>
                  <input
                    type="time"
                    value={selectiveEnd}
                    onChange={(e) => setSelectiveEnd(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                  />
                </div>
              </div>
            )}

            {/* MODE 3: BI-ANNUAL */}
            {examFormat === 'BI-ANNUAL' && (
              <div className="space-y-3 p-3 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/50">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-semibold mb-1">Chọn Quý (I – IV)</label>
                    <select
                      value={biQuarter}
                      onChange={(e) => setBiQuarter(e.target.value as (typeof QUARTERS)[number])}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                    >
                      {QUARTERS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Từ ngày (Mặc định Buổi 1)</label>
                    <input
                      type="date"
                      value={biRangeStart}
                      onChange={(e) => setBiRangeStart(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Đến ngày (Mặc định Buổi 2)</label>
                    <input
                      type="date"
                      value={biRangeEnd}
                      onChange={(e) => setBiRangeEnd(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <p className="font-bold">
                    Chọn lớp &amp; 2 buổi thi (Buổi sớm tự gán <span className="text-sky-700">Paper test</span> · Buổi muộn tự gán <span className="text-purple-700">Speaking test</span>)
                  </p>
                  <button
                    type="button"
                    onClick={toggleAllClasses}
                    className="px-2 py-0.5 rounded bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] font-bold"
                  >
                    {selectedClassIds.length === classesFile.classes.length
                      ? 'Bỏ chọn hết'
                      : 'Chọn toàn bộ'}
                  </button>
                </div>

                <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                  {classesFile.classes.map((cls) => {
                    const checked = selectedClassIds.includes(cls.id);
                    const dates = biClassDates[cls.id] || [biRangeStart, biRangeEnd];
                    return (
                      <div
                        key={cls.id}
                        className="flex flex-wrap items-center gap-2 p-1.5 rounded bg-[var(--oe-surface)] border border-[var(--oe-border)]"
                      >
                        <label className="flex items-center gap-1.5 w-44 font-mono font-bold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleClassPick(cls.id)}
                          />
                          {cls.code}
                        </label>
                        {checked && (
                          <>
                            <span className="text-[10px] text-sky-700 font-bold">Buổi 1:</span>
                            <input
                              type="date"
                              value={dates[0]}
                              onChange={(e) =>
                                setBiClassDates((prev) => ({
                                  ...prev,
                                  [cls.id]: [e.target.value, dates[1]],
                                }))
                              }
                              className="px-1.5 py-0.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono text-[11px]"
                            />
                            <span className="text-[10px] text-purple-700 font-bold">Buổi 2:</span>
                            <input
                              type="date"
                              value={dates[1]}
                              onChange={(e) =>
                                setBiClassDates((prev) => ({
                                  ...prev,
                                  [cls.id]: [dates[0], e.target.value],
                                }))
                              }
                              className="px-1.5 py-0.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono text-[11px]"
                            />
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--oe-border)]">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-3.5 py-1.5 rounded border border-[var(--oe-border)]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleCreateExam}
                className="px-4 py-1.5 font-bold oe-accent-btn"
              >
                Khởi tạo lịch thi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
