import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  Camera,
  Copy,
  Edit3,
  HeartHandshake,
  MessageSquareHeart,
  Phone,
  Plus,
  Save,
  Trash2,
  User,
  UserMinus,
  X,
} from 'lucide-react';
import { renderFormattedRemark } from './ModuleLRemarks';
import { getCurrentMonthStr, getTodayStr } from '../seedOceanData';
import type {
  ClassKind,
  ClassProgram,
  ClassSessionSlot,
  ClassStudent,
  OceanClass,
  StaffProfile,
  StudentEnrollmentType,
  StudentRemarkEntry,
} from '../types';

export const DAY_LABELS: Record<number, string> = {
  1: 'T2',
  2: 'T3',
  3: 'T4',
  4: 'T5',
  5: 'T6',
  6: 'T7',
  7: 'CN',
};

export const LEVEL_OPTIONS_BY_PROGRAM: Record<ClassProgram, string[]> = {
  KINDY: ['Pre-A', 'Pre-B', '1A', '1B', '2A', '2B', '3A', '3B'],
  KIDS: ['Pre-A', 'Pre-B', '1A', '1B', '2A', '2B', '3A', '3B', '4A', '4B', '5A', '5B'],
  // Update 1.2: TEENS can also choose IELTS levels!
  TEENS: [
    '1A',
    '1B',
    '2A',
    '2B',
    '3A',
    '3B',
    'Pre-IELTS',
    '4.0',
    '4.5',
    '5.0',
    '5.5',
    '6.0',
    '6.5',
  ],
  IELTS: ['Pre-IELTS', '4.0', '4.5', '5.0', '5.5', '6.0', '6.5', '7.0'],
  Custom: ['PRE', '1A', '1B', '2A', '2B', 'Custom'],
  Unassigned: ['1A', '1B', '2A', '2B', 'PRE'],
};

export function computeRealTimeAge(dob?: string, birthYear?: number): number | string {
  const now = new Date();
  if (dob && /^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    const [y, m, d] = dob.split('-').map(Number);
    let age = now.getFullYear() - y;
    const hasHadBirthday =
      now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d);
    if (!hasHadBirthday) age -= 1;
    return age >= 0 && age <= 90 ? age : '—';
  }
  if (birthYear && birthYear > 1950 && birthYear <= now.getFullYear()) {
    return now.getFullYear() - birthYear;
  }
  return '—';
}

export function isValueMissing(val?: string | null): boolean {
  const s = (val || '').trim();
  return !s || s === '?' || s === '-';
}

/* ==================== 1. CREATE / EDIT CLASS MODAL ==================== */

interface ClassFormModalProps {
  open: boolean;
  editingClass: OceanClass | null;
  cmStaff: StaffProfile[];
  taStaff: StaffProfile[];
  fetStaff: StaffProfile[];
  onClose: () => void;
  onSave: (payload: {
    classKind: ClassKind;
    classCode: string;
    code: string;
    program: ClassProgram;
    classNumber: string;
    level: string;
    cmName: string;
    taName: string;
    cycleStartDate: string;
    scheduleEffectiveDate: string;
    teacherChangeDate?: string;
    previousFet?: string;
    sessions: ClassSessionSlot[];
  }) => void;
}

export function ClassFormModal({
  open,
  editingClass,
  cmStaff,
  taStaff,
  fetStaff,
  onClose,
  onSave,
}: ClassFormModalProps) {
  const [classKind, setClassKind] = useState<ClassKind>(editingClass?.classKind || 'starter');
  const [classCode, setClassCode] = useState(
    editingClass?.classCode || editingClass?.room || '',
  );
  const [program, setProgram] = useState<ClassProgram>(editingClass?.program || 'KIDS');
  const [classNumber, setClassNumber] = useState(editingClass?.classNumber || '05');
  const [level, setLevel] = useState(editingClass?.level || '1A');
  const [customClassName, setCustomClassName] = useState(editingClass?.code || '');
  const [cmName, setCmName] = useState(
    editingClass?.cmName && editingClass.cmName !== '?' ? editingClass.cmName : '',
  );
  const [taName, setTaName] = useState(
    editingClass?.taName && editingClass.taName !== '?' ? editingClass.taName : '',
  );
  const [cycleStartDate, setCycleStartDate] = useState(
    editingClass?.cycleStartDate || getTodayStr(),
  );
  const [scheduleEffectiveDate, setScheduleEffectiveDate] = useState(getTodayStr());
  const [teacherChangeDate, setTeacherChangeDate] = useState(
    editingClass?.teacherChangeDate || getTodayStr(),
  );
  const [sessions, setSessions] = useState<ClassSessionSlot[]>(
    editingClass?.sessions?.length
      ? editingClass.sessions.map((s) => ({ ...s }))
      : [
          {
            id: `sl_${Date.now()}_1`,
            dayOfWeek: 2,
            startTime: '17:30',
            endTime: '19:30',
            fetName: fetStaff[0]?.fullName || '',
          },
          {
            id: `sl_${Date.now()}_2`,
            dayOfWeek: 4,
            startTime: '17:30',
            endTime: '19:30',
            fetName: fetStaff[1]?.fullName || fetStaff[0]?.fullName || '',
          },
        ],
  );
  const [formError, setFormError] = useState('');

  if (!open) return null;

  const autoCode =
    classKind === 'custom' && customClassName.trim()
      ? customClassName.trim()
      : `XH_${
          program === 'Custom'
            ? 'CUSTOM'
            : program === 'Unassigned'
              ? 'UNGROUPED'
              : program
        }${classNumber.trim().toUpperCase()}_${level.trim().toUpperCase()}`;

  // Detect whether FET changed compared to existing class
  const originalFetSignature = editingClass
    ? editingClass.sessions.map((s) => `${s.dayOfWeek}:${s.fetName}`).join('|')
    : '';
  const currentFetSignature = sessions
    .map((s) => `${s.dayOfWeek}:${s.fetName || '?'}`)
    .join('|');
  const fetChanged = Boolean(editingClass && originalFetSignature !== currentFetSignature);

  const originalSchedSignature = editingClass
    ? editingClass.sessions.map((s) => `${s.dayOfWeek}:${s.startTime}-${s.endTime}`).join('|')
    : '';
  const currentSchedSignature = sessions
    .map((s) => `${s.dayOfWeek}:${s.startTime}-${s.endTime}`)
    .join('|');
  const scheduleChanged = Boolean(
    editingClass && originalSchedSignature !== currentSchedSignature,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!classCode.trim()) {
      setFormError('Mã lớp hệ thống là trường bắt buộc (ví dụ: XH-273251).');
      return;
    }
    if (sessions.length === 0 || sessions.length > 7) {
      setFormError('Lịch học phải có từ 1 đến tối đa 7 buổi/tuần.');
      return;
    }
    if (
      editingClass?.previousLevelEndDate &&
      cycleStartDate &&
      cycleStartDate < editingClass.previousLevelEndDate
    ) {
      setFormError(
        `Ngày bắt đầu cấp độ đang mở (${cycleStartDate}) phải từ ngày kết thúc cấp trước (${editingClass.previousLevelEndDate}) trở đi.`,
      );
      return;
    }
    if (fetChanged && !teacherChangeDate) {
      setFormError('Vui lòng nhập Ngày đổi FET để tính chính xác giờ dạy sang Mục H.');
      return;
    }

    const normalizedSessions = sessions.map((s) => ({
      ...s,
      fetName: s.fetName.trim() || '?',
    }));

    onSave({
      classKind,
      classCode: classCode.trim(),
      code: autoCode,
      program,
      classNumber: classNumber.trim().toUpperCase(),
      level: level.trim().toUpperCase(),
      cmName: cmName.trim() || '?',
      taName: taName.trim() || '?',
      cycleStartDate,
      scheduleEffectiveDate: scheduleChanged ? scheduleEffectiveDate : cycleStartDate,
      teacherChangeDate: fetChanged ? teacherChangeDate : editingClass?.teacherChangeDate,
      previousFet: fetChanged
        ? editingClass?.sessions[0]?.fetName
        : editingClass?.previousFet,
      sessions: normalizedSessions,
    });
  };

  const levelOptions = LEVEL_OPTIONS_BY_PROGRAM[program];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="oe-surface w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[var(--oe-border)] flex items-center justify-between bg-[var(--oe-surface-alt)]">
          <h3 className="text-sm font-bold">
            {editingClass
              ? `Chỉnh sửa lớp ${editingClass.code}`
              : 'Tạo lớp mới (Update 1.2)'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--oe-surface)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {formError && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-800 font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Class Kind & Mandatory Class Code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Loại lớp</label>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['starter', 'Khởi điểm'],
                    ['add-in', 'Add-in'],
                    ['custom', 'Custom'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setClassKind(val)}
                    className={`py-1.5 px-2 rounded border font-semibold ${
                      classKind === val
                        ? 'oe-accent-btn border-transparent'
                        : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold mb-1">
                Mã lớp hệ thống <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                placeholder="VD: XH-273251"
                className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
              />
            </div>
          </div>

          {/* Program, Number, Level */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">Trình độ / Nhóm</label>
              <select
                value={program}
                onChange={(e) => {
                  const next = e.target.value as ClassProgram;
                  setProgram(next);
                  const opts = LEVEL_OPTIONS_BY_PROGRAM[next];
                  if (!opts.includes(level)) setLevel(opts[0] || '1A');
                }}
                className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              >
                <option value="KINDY">KINDY (Vàng)</option>
                <option value="KIDS">KIDS (Xanh dương)</option>
                <option value="TEENS">TEENS (Đỏ · hỗ trợ cấp IELTS)</option>
                <option value="IELTS">IELTS (Xanh lá)</option>
                <option value="Custom">Custom (Tím)</option>
                <option value="Unassigned">Lớp chưa vào nhóm</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">Số lớp</label>
              <input
                type="text"
                value={classNumber}
                onChange={(e) => setClassNumber(e.target.value)}
                placeholder="01, 14..."
                className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">
                Cấp độ {program === 'TEENS' ? '(gồm cả IELTS)' : ''}
              </label>
              {program === 'Custom' || program === 'Unassigned' ? (
                <input
                  type="text"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  placeholder="1A, PRE, 4.0..."
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                />
              ) : (
                <select
                  value={levelOptions.includes(level) ? level : levelOptions[0]}
                  onChange={(e) => setLevel(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                >
                  {levelOptions.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {classKind === 'custom' && (
            <div>
              <label className="block font-semibold mb-1">Tên lớp Custom (tùy chỉnh)</label>
              <input
                type="text"
                value={customClassName}
                onChange={(e) => setCustomClassName(e.target.value)}
                placeholder="VD: XH_CUSTOM_BRIDGE01"
                className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
              />
            </div>
          )}

          <div className="px-3 py-2 rounded bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] flex flex-wrap items-center justify-between gap-2">
            <span>
              Tên lớp hiển thị:{' '}
              <strong className="font-mono text-[var(--oe-accent)]">{autoCode}</strong>
            </span>
            <span className="text-[11px] text-[var(--oe-muted)]">
              Mã lớp: <strong className="font-mono">{classCode.trim() || '(bắt buộc)'}</strong>
            </span>
          </div>

          {/* CM, PTL/TA, Cycle Start Date */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">CM phụ trách (bỏ trống = ?)</label>
              <select
                value={cmName}
                onChange={(e) => setCmName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              >
                <option value="">? (Chưa phân công)</option>
                {cmStaff.map((s) => (
                  <option key={s.id} value={s.fullName}>
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">PTL / TA (bỏ trống = ?)</label>
              <select
                value={taName}
                onChange={(e) => setTaName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              >
                <option value="">? (Chưa phân công)</option>
                {[...taStaff, ...cmStaff].map((s) => (
                  <option key={s.id} value={s.fullName}>
                    {s.fullName} ({s.title})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Ngày bắt đầu cấp đang mở</label>
              <input
                type="date"
                value={cycleStartDate}
                min={editingClass?.previousLevelEndDate || undefined}
                onChange={(e) => setCycleStartDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
              />
              {editingClass?.previousLevelEndDate && (
                <p className="text-[10px] text-[var(--oe-muted)] mt-0.5">
                  Tối thiểu từ: {editingClass.previousLevelEndDate}
                </p>
              )}
            </div>
          </div>

          {/* Sessions (up to 7 per week, per-session FET) */}
          <div className="space-y-2 pt-1 border-t border-[var(--oe-border)]">
            <div className="flex items-center justify-between">
              <label className="font-bold">
                Lịch học cố định &amp; FET theo từng buổi ({sessions.length}/7 buổi/tuần)
              </label>
              <button
                type="button"
                disabled={sessions.length >= 7}
                onClick={() =>
                  setSessions((prev) =>
                    prev.length >= 7
                      ? prev
                      : [
                          ...prev,
                          {
                            id: `sl_${Date.now()}_${prev.length + 1}`,
                            dayOfWeek: ((prev.length % 7) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7,
                            startTime: '17:30',
                            endTime: '19:30',
                            fetName: '',
                          },
                        ],
                  )
                }
                className="px-2 py-1 rounded border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)] disabled:opacity-40 inline-flex items-center gap-1 font-semibold"
              >
                <Plus className="w-3 h-3" /> Thêm buổi
              </button>
            </div>

            {sessions.map((slot, idx) => (
              <div
                key={slot.id}
                className="grid grid-cols-12 gap-2 items-center p-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/50"
              >
                <select
                  value={slot.dayOfWeek}
                  onChange={(e) =>
                    setSessions((prev) =>
                      prev.map((s, i) =>
                        i === idx
                          ? { ...s, dayOfWeek: Number(e.target.value) as ClassSessionSlot['dayOfWeek'] }
                          : s,
                      ),
                    )
                  }
                  className="col-span-2 px-1.5 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {DAY_LABELS[d]}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={slot.startTime}
                  onChange={(e) =>
                    setSessions((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, startTime: e.target.value } : s)),
                    )
                  }
                  className="col-span-2 px-1.5 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)] font-mono"
                />
                <input
                  type="time"
                  value={slot.endTime}
                  onChange={(e) =>
                    setSessions((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, endTime: e.target.value } : s)),
                    )
                  }
                  className="col-span-2 px-1.5 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)] font-mono"
                />
                <select
                  value={slot.fetName === '?' ? '' : slot.fetName}
                  onChange={(e) =>
                    setSessions((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, fetName: e.target.value } : s)),
                    )
                  }
                  className="col-span-5 px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                >
                  <option value="">? (Chưa chọn FET)</option>
                  {fetStaff.map((f) => (
                    <option key={f.id} value={f.fullName}>
                      {f.fullName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={sessions.length <= 1}
                  onClick={() => setSessions((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 text-red-600 hover:bg-red-50 rounded p-1 disabled:opacity-30 flex justify-center"
                  title="Xóa buổi"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Effective date when editing fixed schedule or changing FET */}
          {(scheduleChanged || fetChanged) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-amber-50 border border-amber-300 text-amber-950">
              {scheduleChanged && (
                <div>
                  <label className="block font-bold mb-1">
                    Ngày áp dụng lịch học cố định mới
                  </label>
                  <input
                    type="date"
                    value={scheduleEffectiveDate}
                    onChange={(e) => setScheduleEffectiveDate(e.target.value)}
                    className="w-full px-2 py-1 rounded border border-amber-400 bg-white font-mono"
                  />
                  <p className="text-[10px] mt-0.5">
                    Lịch cũ vẫn được lưu lại trong lịch sử để không mất dữ liệu trước ngày này.
                  </p>
                </div>
              )}
              {fetChanged && (
                <div>
                  <label className="block font-bold mb-1">
                    Ngày đổi FET <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={teacherChangeDate}
                    onChange={(e) => setTeacherChangeDate(e.target.value)}
                    className="w-full px-2 py-1 rounded border border-amber-400 bg-white font-mono"
                  />
                  <p className="text-[10px] mt-0.5">
                    Bắt buộc để tính tách giờ dạy chính xác sang Mục H (Công giáo viên).
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-[var(--oe-border)] flex justify-end gap-2 bg-[var(--oe-surface-alt)]">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs rounded border border-[var(--oe-border)]"
          >
            Hủy
          </button>
          <button type="submit" className="px-4 py-1.5 text-xs font-semibold oe-accent-btn">
            {editingClass ? 'Lưu thay đổi lớp' : 'Tạo lớp mới'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ==================== 2. STUDENT SUMMARY & FULL PROFILE MODAL ==================== */

interface StudentProfileModalProps {
  student: ClassStudent | null;
  activeClass: OceanClass | null;
  remarks: StudentRemarkEntry[];
  canEdit: boolean;
  canOpenCare: boolean;
  canOpenRemarks: boolean;
  onClose: () => void;
  onSaveProfile: (updated: ClassStudent) => void;
  onJumpCare: (classId: string, studentId: string) => void;
  onJumpRemarks: (classId: string, studentId: string) => void;
}

export function StudentProfileModal({
  student,
  activeClass,
  remarks,
  canEdit,
  canOpenCare,
  canOpenRemarks,
  onClose,
  onSaveProfile,
  onJumpCare,
  onJumpRemarks,
}: StudentProfileModalProps) {
  const [fullMode, setFullMode] = useState(false);
  const [draft, setDraft] = useState<ClassStudent | null>(student ? { ...student } : null);

  const currentMonth = getCurrentMonthStr();
  const monthlyRemarks = useMemo(() => {
    if (!student) return [];
    const thisMonth = remarks.filter(
      (r) => r.studentId === student.id && r.date.startsWith(currentMonth),
    );
    if (thisMonth.length > 0) return thisMonth.sort((a, b) => b.date.localeCompare(a.date));
    return remarks
      .filter((r) => r.studentId === student.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 6);
  }, [currentMonth, remarks, student]);

  if (!student || !activeClass || !draft) return null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((prev) => (prev ? { ...prev, photoUrl: reader.result as string } : prev));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="oe-surface w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--oe-border)] flex items-center justify-between bg-[var(--oe-surface-alt)]">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-[var(--oe-accent)]" />
            <h3 className="text-sm font-bold">
              {fullMode ? `Hồ sơ đầy đủ — ${student.fullName}` : `Tóm tắt học viên — ${student.fullName}`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--oe-surface)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Header summary bar with Avatar + Quick Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <div className="relative shrink-0">
              {draft.photoUrl ? (
                <img
                  src={draft.photoUrl}
                  alt={draft.fullName}
                  className="w-20 h-20 rounded-xl object-cover border border-[var(--oe-border)]"
                />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] flex items-center justify-center text-2xl font-bold text-[var(--oe-accent)]">
                  {draft.fullName.charAt(0).toUpperCase()}
                </div>
              )}
              {fullMode && canEdit && (
                <label className="absolute -bottom-1.5 -right-1.5 p-1.5 rounded-full oe-accent-btn cursor-pointer shadow">
                  <Camera className="w-3.5 h-3.5" />
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-base font-bold">{student.fullName}</h4>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--oe-surface-alt)] border border-[var(--oe-border)]">
                  {student.studentCode}
                </span>
                <span className="font-mono text-[11px] font-bold text-[var(--oe-accent)]">
                  {activeClass.code}
                </span>
              </div>
              <p className="text-[var(--oe-muted)]">
                English Name: <strong>{student.englishName || '?'}</strong> · Giới tính:{' '}
                <strong>{student.gender || '?'}</strong> · Ngày sinh:{' '}
                <strong>{student.dob || student.birthYear}</strong> (Tuổi:{' '}
                <strong>{computeRealTimeAge(student.dob, student.birthYear)}</strong>)
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
                  SĐT 1: <strong className="font-mono">{student.parentPhone || '?'}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  SĐT 2: <strong className="font-mono">{student.parentPhone2 || '—'}</strong>
                </span>
                <span>
                  Phụ huynh: <strong>{student.parentName || '—'}</strong>
                </span>
                <span>
                  First EC: <strong>{student.firstEc || '?'}</strong>
                </span>
              </div>

              {/* Quick buttons: Full profile, Care (Mục K), Remarks (Mục L) */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFullMode((v) => !v)}
                  className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)] font-semibold inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
                  {fullMode ? 'Xem tóm tắt' : 'Mở hồ sơ đầy đủ'}
                </button>
                {canOpenCare && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpCare(activeClass.id, student.id);
                    }}
                    className="px-2.5 py-1.5 rounded border border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 font-semibold inline-flex items-center gap-1.5"
                  >
                    <HeartHandshake className="w-3.5 h-3.5" />
                    Tương tác (Mục K)
                  </button>
                )}
                {canOpenRemarks && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpRemarks(activeClass.id, student.id);
                    }}
                    className="px-2.5 py-1.5 rounded border border-sky-400 bg-sky-50 text-sky-900 hover:bg-sky-100 font-semibold inline-flex items-center gap-1.5"
                  >
                    <MessageSquareHeart className="w-3.5 h-3.5" />
                    Nhận xét (Mục L)
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Full Profile Edit Form OR Summary History & Remarks */}
          {fullMode ? (
            <div className="space-y-3 pt-3 border-t border-[var(--oe-border)]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Họ tên</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.fullName}
                    onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Mã học viên</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.studentCode}
                    onChange={(e) => setDraft({ ...draft, studentCode: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">English Name</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.englishName}
                    onChange={(e) => setDraft({ ...draft, englishName: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold mb-1">Giới tính</label>
                    <select
                      disabled={!canEdit}
                      value={draft.gender || ''}
                      onChange={(e) =>
                        setDraft({ ...draft, gender: e.target.value as ClassStudent['gender'] })
                      }
                      className="w-full px-2 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                    >
                      <option value="">?</option>
                      <option value="Nam">Nam</option>
                      <option value="Nữ">Nữ</option>
                      <option value="Khác">Khác</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Ngày sinh</label>
                    <input
                      type="date"
                      disabled={!canEdit}
                      value={draft.dob || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          dob: e.target.value,
                          birthYear: e.target.value
                            ? Number(e.target.value.slice(0, 4))
                            : draft.birthYear,
                        })
                      }
                      className="w-full px-2 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold mb-1">SĐT 1</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.parentPhone}
                    onChange={(e) => setDraft({ ...draft, parentPhone: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SĐT 2</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.parentPhone2 || ''}
                    onChange={(e) => setDraft({ ...draft, parentPhone2: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tên phụ huynh</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.parentName}
                    onChange={(e) => setDraft({ ...draft, parentName: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">First EC</label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={draft.firstEc || ''}
                    onChange={(e) => setDraft({ ...draft, firstEc: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Phân loại học viên</label>
                  <select
                    disabled={!canEdit}
                    value={draft.type}
                    onChange={(e) => {
                      const nextType = e.target.value as StudentEnrollmentType;
                      setDraft({
                        ...draft,
                        type: nextType,
                        trialDate: nextType === 'Trial' ? draft.trialDate || getTodayStr() : undefined,
                        scholarshipLessons:
                          nextType === 'Học bổng' ? draft.scholarshipLessons || 12 : undefined,
                        scholarshipRemaining:
                          nextType === 'Học bổng' ? draft.scholarshipRemaining || 12 : undefined,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                  >
                    <option value="Chính thức">Chính thức</option>
                    <option value="Trial">Trial (1 buổi học thử)</option>
                    <option value="Học bổng">Học bổng (1–24 buổi)</option>
                  </select>
                </div>
                {draft.type === 'Trial' && (
                  <div>
                    <label className="block font-semibold mb-1">Ngày học thử (1 buổi)</label>
                    <input
                      type="date"
                      disabled={!canEdit}
                      value={draft.trialDate || getTodayStr()}
                      onChange={(e) => setDraft({ ...draft, trialDate: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                    />
                  </div>
                )}
                {draft.type === 'Học bổng' && (
                  <div>
                    <label className="block font-semibold mb-1">Số buổi học bổng (1–24)</label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      disabled={!canEdit}
                      value={draft.scholarshipLessons || 12}
                      onChange={(e) => {
                        const n = Math.min(24, Math.max(1, Number(e.target.value) || 1));
                        setDraft({ ...draft, scholarshipLessons: n, scholarshipRemaining: n });
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold mb-1">Ghi chú hồ sơ</label>
                <textarea
                  rows={2}
                  disabled={!canEdit}
                  value={draft.note}
                  onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                  className="w-full p-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>

              {canEdit && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveProfile(draft);
                      setFullMode(false);
                    }}
                    className="px-4 py-1.5 font-semibold oe-accent-btn inline-flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" /> Lưu hồ sơ đầy đủ
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[var(--oe-border)]">
              {/* Transfer history */}
              <div className="space-y-2">
                <h5 className="font-bold flex items-center gap-1.5">
                  <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
                  Lịch sử chuyển lớp
                </h5>
                {student.transferHistory && student.transferHistory.length > 0 ? (
                  <div className="space-y-1.5">
                    {student.transferHistory.map((tr) => (
                      <div
                        key={tr.id}
                        className="p-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                      >
                        <p className="font-mono font-semibold">
                          {tr.fromClassCode} → {tr.toClassCode}
                        </p>
                        <p className="text-[11px] text-[var(--oe-muted)]">
                          Ngày {tr.date}
                          {tr.note ? ` · ${tr.note}` : ''}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[var(--oe-muted)] italic">Chưa có lịch sử chuyển lớp.</p>
                )}
              </div>

              {/* Monthly remarks */}
              <div className="space-y-2">
                <h5 className="font-bold flex items-center gap-1.5">
                  <MessageSquareHeart className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
                  Nhận xét gần đây ({monthlyRemarks.length})
                </h5>
                {monthlyRemarks.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {monthlyRemarks.map((r) => (
                      <div
                        key={r.id}
                        className="p-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                      >
                        <div className="flex items-center justify-between text-[10px] text-[var(--oe-muted)] mb-1">
                          <span className="font-mono font-bold">{r.date}</span>
                          <span className="font-semibold text-[var(--oe-accent)]">{r.label}</span>
                        </div>
                        <div className="leading-relaxed">
                          {renderFormattedRemark(r.contentHtml)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[var(--oe-muted)] italic">Chưa có nhận xét trong tháng.</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. DUPLICATE STUDENT CONFLICT MODAL ==================== */

export interface DuplicateConflictItem {
  incoming: ClassStudent;
  existingStudent: ClassStudent;
  existingClass: OceanClass;
}

interface DuplicateConflictModalProps {
  conflict: DuplicateConflictItem | null;
  remainingCount: number;
  targetClassCode: string;
  onTransferAndMerge: () => void;
  onSkipAndAddNew: () => void;
  onCancelAll: () => void;
}

export function DuplicateConflictModal({
  conflict,
  remainingCount,
  targetClassCode,
  onTransferAndMerge,
  onSkipAndAddNew,
  onCancelAll,
}: DuplicateConflictModalProps) {
  if (!conflict) return null;
  const { incoming, existingStudent, existingClass } = conflict;

  return (
    <div className="fixed inset-0 z-[60] bg-slate-900/60 flex items-center justify-center p-4">
      <div className="oe-surface w-full max-w-xl p-5 space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
          <h3 className="text-sm font-bold text-amber-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Trùng học viên với lớp khác {remainingCount > 1 ? `(còn ${remainingCount} TH)` : ''}
          </h3>
          <button type="button" onClick={onCancelAll} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[var(--oe-muted)]">
          Học viên <strong>{incoming.fullName}</strong> ({incoming.studentCode}) trùng họ tên hoặc
          mã học viên với hồ sơ đang theo học ở lớp{' '}
          <strong className="font-mono text-[var(--oe-accent)]">{existingClass.code}</strong>:
        </p>

        <div className="p-3 rounded-lg border border-amber-300 bg-amber-50/70 space-y-1.5 text-slate-900">
          <div className="flex items-center justify-between">
            <span className="font-bold text-sm">{existingStudent.fullName}</span>
            <span className="font-mono px-2 py-0.5 rounded bg-white border border-amber-300 font-bold">
              Lớp hiện tại: {existingClass.code}
            </span>
          </div>
          <p>
            Mã HV: <strong className="font-mono">{existingStudent.studentCode}</strong> · English
            Name: <strong>{existingStudent.englishName || '?'}</strong> · Giới tính:{' '}
            <strong>{existingStudent.gender || '?'}</strong>
          </p>
          <p>
            Ngày sinh: <strong>{existingStudent.dob || existingStudent.birthYear}</strong> · SĐT 1:{' '}
            <strong className="font-mono">{existingStudent.parentPhone || '?'}</strong> · First EC:{' '}
            <strong>{existingStudent.firstEc || '?'}</strong>
          </p>
          <p className="text-[11px] text-slate-600">
            CM lớp cũ: {existingClass.cmName} · Sĩ số lớp cũ: {existingClass.students.length}/20
          </p>
        </div>

        <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onSkipAndAddNew}
            className="px-3.5 py-2 rounded border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)] font-semibold"
          >
            Bỏ qua và tiếp tục thêm
          </button>
          <button
            type="button"
            onClick={onTransferAndMerge}
            className="px-4 py-2 font-semibold oe-accent-btn inline-flex items-center justify-center gap-1.5"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Chuyển học viên vào {targetClassCode} &amp; cập nhật thông tin
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== 4. BULK TRANSFER MODAL ==================== */

interface BulkTransferModalProps {
  students: ClassStudent[];
  sourceClass: OceanClass | null;
  allClasses: OceanClass[];
  onClose: () => void;
  onConfirm: (destClassId: string, transferDate: string) => void;
  onCopied: () => void;
}

export function BulkTransferModal({
  students,
  sourceClass,
  allClasses,
  onClose,
  onConfirm,
  onCopied,
}: BulkTransferModalProps) {
  const candidates = useMemo(
    () => allClasses.filter((c) => c.id !== sourceClass?.id && !c.lockedForLevelUp),
    [allClasses, sourceClass?.id],
  );
  const [destId, setDestId] = useState(candidates[0]?.id || '');
  const [transferDate, setTransferDate] = useState(getTodayStr());

  if (!sourceClass || students.length === 0) return null;

  const destClass = candidates.find((c) => c.id === destId) || null;
  const levelMismatch = Boolean(
    destClass && (destClass.program !== sourceClass.program || destClass.level !== sourceClass.level),
  );

  const bulletinText = `[BẢN TIN ĐỀ XUẤT CHUYỂN LỚP - OCEAN EDU]
• Ngày chuyển áp dụng: ${transferDate}
• Lớp hiện tại: ${sourceClass.code} (${sourceClass.program} ${sourceClass.level} · CM: ${sourceClass.cmName})
• Chuyển sang lớp: ${destClass ? `${destClass.code} (${destClass.program} ${destClass.level} · CM: ${destClass.cmName})` : '[CHỌN LỚP ĐÍCH]'}
• Danh sách học viên (${students.length} HV):
${students.map((s, i) => `  ${i + 1}. ${s.fullName} (${s.englishName || '?'}) — Mã: ${s.studentCode} — SĐT: ${s.parentPhone || '?'}`).join('\n')}${
    levelMismatch
      ? `\n• Lưu ý: Chuyển lệch trình độ (${sourceClass.program} ${sourceClass.level} → ${destClass?.program} ${destClass?.level}).`
      : ''
  }
Kính nhờ Admin/Học vụ xác nhận chuyển lớp giúp em ạ!`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="oe-surface w-full max-w-xl p-5 space-y-3.5 text-xs">
        <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
          <h3 className="text-sm font-bold flex items-center gap-1.5">
            <ArrowRightLeft className="w-4 h-4 text-[var(--oe-accent)]" />
            Chuyển lớp ({students.length} học viên)
          </h3>
          <button type="button" onClick={onClose} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold mb-1">Chọn lớp đích</label>
            <select
              value={destId}
              onChange={(e) => setDestId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
            >
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} ({c.program} {c.level} · {c.students.length}/20 HV)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
              Tự chọn ngày chuyển lớp
            </label>
            <input
              type="date"
              value={transferDate}
              onChange={(e) => setTransferDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
            />
          </div>
        </div>

        {levelMismatch && destClass && (
          <div className="p-2.5 rounded-lg bg-red-50 border border-red-300 text-red-800 font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Cảnh báo lệch trình độ: {sourceClass.program} {sourceClass.level} →{' '}
              {destClass.program} {destClass.level}. Vui lòng kiểm tra kỹ trước khi xác nhận!
            </span>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold">Bản tin đề xuất chuyển lớp (sẵn sàng sao chép):</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(bulletinText);
                onCopied();
              }}
              className="px-2.5 py-1 rounded border border-[var(--oe-border)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1 font-semibold"
            >
              <Copy className="w-3 h-3" /> Sao chép bản tin
            </button>
          </div>
          <textarea
            rows={7}
            readOnly
            value={bulletinText}
            className="w-full p-2.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono text-[11px]"
          />
        </div>

        <p className="text-[11px] text-[var(--oe-muted)]">
          Toàn bộ hồ sơ (nhận xét, chăm sóc, chuyên cần, ảnh, giáo trình hiện tại) sẽ được chuyển
          sang lớp đích và gắn ghi chú đỏ <strong>&ldquo;Chuyển lớp từ {sourceClass.code}&rdquo;</strong>{' '}
          (tự ẩn sau 1 tháng).
        </p>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded border border-[var(--oe-border)]"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={!destId}
            onClick={() => onConfirm(destId, transferDate)}
            className="px-4 py-1.5 font-semibold oe-accent-btn disabled:opacity-50"
          >
            Xác nhận chuyển {students.length} HV
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== 5. BULK STOP / DELETE STUDENT MODALS ==================== */

interface BulkStopModalProps {
  students: ClassStudent[];
  classCode: string;
  onClose: () => void;
  onConfirm: (reason: string, directToArchive: boolean) => void;
}

export function BulkStopModal({ students, classCode, onClose, onConfirm }: BulkStopModalProps) {
  const [reason, setReason] = useState('');
  const [directToArchive, setDirectToArchive] = useState(false);

  if (students.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!reason.trim()) return;
          onConfirm(reason.trim(), directToArchive);
        }}
        className="oe-surface w-full max-w-md p-5 space-y-3.5 text-xs"
      >
        <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
          <h3 className="text-sm font-bold text-amber-700 flex items-center gap-1.5">
            <UserMinus className="w-4 h-4" />
            Dừng học ({students.length} HV — {classCode})
          </h3>
          <button type="button" onClick={onClose} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[var(--oe-muted)]">
          Học viên sẽ rời khỏi danh sách có STT ngay lập tức:{' '}
          <strong>{students.map((s) => s.fullName).join(', ')}</strong>.
        </p>

        <div>
          <label className="block font-semibold mb-1">
            Lý do giải trình <span className="text-red-600">*</span>
          </label>
          <textarea
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Nhập bắt buộc lý do dừng học (bảo lưu, chuyển nơi ở, hết học phí...)"
            className="w-full p-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer select-none p-2 rounded bg-[var(--oe-surface-alt)] border border-[var(--oe-border)]">
          <input
            type="checkbox"
            checked={directToArchive}
            onChange={(e) => setDirectToArchive(e.target.checked)}
          />
          <span>
            Chuyển thẳng vào kho lưu trữ <strong>Mục E</strong> (bỏ qua bảng đếm ngược 7 ngày)
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded border border-[var(--oe-border)]"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={!reason.trim()}
            className="px-4 py-1.5 font-semibold bg-amber-600 text-white rounded hover:bg-amber-700 disabled:opacity-50"
          >
            Xác nhận dừng học
          </button>
        </div>
      </form>
    </div>
  );
}

interface BulkDeleteModalProps {
  students: ClassStudent[];
  classCode: string;
  onClose: () => void;
  onConfirm: () => void;
}

export function BulkDeleteModal({ students, classCode, onClose, onConfirm }: BulkDeleteModalProps) {
  if (students.length === 0) return null;
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="oe-surface w-full max-w-md p-5 space-y-3.5 text-xs">
        <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
          <h3 className="text-sm font-bold text-red-600 flex items-center gap-1.5">
            <Trash2 className="w-4 h-4" />
            Xóa hẳn {students.length} học viên khỏi {classCode}?
          </h3>
          <button type="button" onClick={onClose} className="p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-[var(--oe-muted)]">
          Học viên bị xóa sẽ biến mất hoàn toàn khỏi dữ liệu lớp để bạn có thể nhập lại mã học viên
          này về sau mà không bị báo trùng:
        </p>
        <p className="font-semibold p-2 rounded bg-red-50 border border-red-200 text-red-900">
          {students.map((s) => `${s.fullName} (${s.studentCode})`).join(', ')}
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded border border-[var(--oe-border)]"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-1.5 font-semibold bg-red-600 text-white rounded hover:bg-red-700"
          >
            Xác nhận xóa hẳn
          </button>
        </div>
      </div>
    </div>
  );
}
