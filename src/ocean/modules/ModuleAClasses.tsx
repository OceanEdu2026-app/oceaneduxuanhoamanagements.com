import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  ArrowRightLeft,
  CalendarCheck2,
  CheckSquare,
  Download,
  Folder,
  LayoutGrid,
  List,
  Lock,
  Plus,
  Trash2,
  Unlock,
  Upload,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useOcean } from '../OceanContext';
import { ExportBar } from '../components/ExportBar';
import { getTodayStr } from '../seedOceanData';
import {
  BulkDeleteModal,
  BulkStopModal,
  BulkTransferModal,
  ClassFormModal,
  DAY_LABELS,
  DuplicateConflictModal,
  StudentProfileModal,
  computeRealTimeAge,
  isValueMissing,
  type DuplicateConflictItem,
} from './ModuleAModals';
import type {
  ClassKind,
  ClassProgram,
  ClassSessionSlot,
  ClassStudent,
  ModuleId,
  OceanClass,
  StudentEnrollmentType,
} from '../types';

const PROGRAM_ORDER: ClassProgram[] = [
  'KINDY',
  'KIDS',
  'TEENS',
  'IELTS',
  'Custom',
  'Unassigned',
];

const PROGRAM_STYLE: Record<
  ClassProgram,
  { label: string; border: string; headerBg: string; badge: string; defaultLessons: number }
> = {
  KINDY: {
    label: 'KINDY',
    border: 'border-amber-400',
    headerBg: 'bg-amber-400/20',
    badge: 'bg-amber-400 text-slate-950',
    defaultLessons: 24,
  },
  KIDS: {
    label: 'KIDS',
    border: 'border-sky-500',
    headerBg: 'bg-sky-500/15',
    badge: 'bg-sky-600 text-white',
    defaultLessons: 24,
  },
  TEENS: {
    label: 'TEENS',
    border: 'border-red-500',
    headerBg: 'bg-red-500/15',
    badge: 'bg-red-600 text-white',
    defaultLessons: 36,
  },
  IELTS: {
    label: 'IELTS',
    border: 'border-emerald-500',
    headerBg: 'bg-emerald-500/15',
    badge: 'bg-emerald-600 text-white',
    defaultLessons: 36,
  },
  Custom: {
    label: 'Custom',
    border: 'border-purple-500',
    headerBg: 'bg-purple-500/15',
    badge: 'bg-purple-600 text-white',
    defaultLessons: 24,
  },
  Unassigned: {
    label: 'Lớp chưa vào nhóm',
    border: 'border-slate-400 border-dashed',
    headerBg: 'bg-slate-400/15',
    badge: 'bg-slate-600 text-white',
    defaultLessons: 24,
  },
};

function addDays(days: number, fromIso?: string): string {
  const d = fromIso ? new Date(fromIso) : new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysRemaining(expiresAt: string): number {
  const now = new Date(getTodayStr()).getTime();
  const exp = new Date(expiresAt).getTime();
  return Math.max(0, Math.ceil((exp - now) / (1000 * 60 * 60 * 24)));
}

function isTrialPastDate(student: ClassStudent, todayStr: string): boolean {
  return Boolean(student.type === 'Trial' && student.trialDate && todayStr > student.trialDate);
}

function isRecentTransfer(transferredAt?: string): boolean {
  if (!transferredAt) return false;
  const diff = Date.now() - new Date(transferredAt).getTime();
  return diff >= 0 && diff <= 30 * 24 * 60 * 60 * 1000;
}

function isUpdatedWithinTwoDays(iso?: string): boolean {
  if (!iso) return false;
  const diffMs = Date.now() - new Date(iso).getTime();
  return diffMs >= 0 && diffMs <= 2 * 24 * 60 * 60 * 1000;
}

function mergeMissingStudentFields(existing: ClassStudent, incoming: Partial<ClassStudent>): ClassStudent {
  const pick = (cur?: string, next?: string) =>
    isValueMissing(cur) && !isValueMissing(next) ? (next as string).trim() : cur || '';

  return {
    ...existing,
    studentCode: pick(existing.studentCode, incoming.studentCode) || existing.studentCode,
    englishName: pick(existing.englishName, incoming.englishName) || '?',
    gender: (existing.gender || incoming.gender || '') as ClassStudent['gender'],
    dob: existing.dob || incoming.dob,
    birthYear: existing.birthYear || incoming.birthYear || 2017,
    parentName: pick(existing.parentName, incoming.parentName),
    parentPhone: pick(existing.parentPhone, incoming.parentPhone) || '?',
    parentPhone2: pick(existing.parentPhone2, incoming.parentPhone2),
    firstEc: pick(existing.firstEc, incoming.firstEc) || '?',
    note: existing.note || incoming.note || '',
  };
}

interface ModuleAClassesProps {
  onJumpToModule?: (moduleId: ModuleId, opts?: { classId?: string; studentId?: string }) => void;
}

export function ModuleAClasses({ onJumpToModule }: ModuleAClassesProps) {
  const {
    classesFile,
    dataFile,
    remarksFile,
    currentUser,
    can,
    updateClassesFile,
    updateDataFile,
    updateRemarksFile,
    addSystemLog,
    notify,
  } = useOcean();

  const canEdit = can('A', 'editTable');
  const isAdmin = currentUser?.role === 'Admin';
  // Hide "Xem chuyên cần" quick button for view-only roles such as BSA or Guest
  const canQuickOpenAttendance =
    can('C', 'view') && currentUser?.role !== 'BSA' && currentUser?.role !== 'Guest';

  const today = getTodayStr();

  const [viewMode, setViewMode] = useState<'cards' | 'list'>('cards');
  const [listSortBy, setListSortBy] = useState<'level' | 'classNumber'>('level');
  const [programFilter, setProgramFilter] = useState<'ALL' | ClassProgram>('ALL');
  const [search, setSearch] = useState('');
  const [selectedClassId, setSelectedClassId] = useState<string | null>(
    classesFile.classes[0]?.id || null,
  );

  // Multi-select classes mode ("Chọn nhiều")
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [checkedClassIds, setCheckedClassIds] = useState<string[]>([]);
  const [bulkCm, setBulkCm] = useState('');
  const [bulkTa, setBulkTa] = useState('');
  const [bulkFet, setBulkFet] = useState('');
  const [bulkFetChangeDate, setBulkFetChangeDate] = useState(today);

  // Create / Edit Class modal
  const [editingClass, setEditingClass] = useState<OceanClass | null>(null);
  const [showClassModal, setShowClassModal] = useState(false);

  // Admin unlock level-up modal
  const [unlockTarget, setUnlockTarget] = useState<OceanClass | null>(null);
  const [unlockNewCode, setUnlockNewCode] = useState('');
  const [unlockNewSystemCode, setUnlockNewSystemCode] = useState('');

  // Roster selections & modals
  const [checkedStudentIds, setCheckedStudentIds] = useState<string[]>([]);
  const [profileStudentId, setProfileStudentId] = useState<string | null>(null);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [showBulkTransfer, setShowBulkTransfer] = useState(false);
  const [showBulkStop, setShowBulkStop] = useState(false);
  const [showBulkDelete, setShowBulkDelete] = useState(false);

  // Add Student form state
  const [stCode, setStCode] = useState('');
  const [stName, setStName] = useState('');
  const [stEngName, setStEngName] = useState('');
  const [stGender, setStGender] = useState<ClassStudent['gender']>('');
  const [stDob, setStDob] = useState('');
  const [stParent, setStParent] = useState('');
  const [stPhone, setStPhone] = useState('');
  const [stPhone2, setStPhone2] = useState('');
  const [stEc, setStEc] = useState('');
  const [stType, setStType] = useState<StudentEnrollmentType>('Chính thức');
  const [stTrialDate, setStTrialDate] = useState(today);
  const [stScholarLessons, setStScholarLessons] = useState('12');

  // Duplicate Student conflict queue (used by BOTH single add and Excel import)
  const [conflictQueue, setConflictQueue] = useState<DuplicateConflictItem[]>([]);

  const cmStaff = useMemo(
    () =>
      dataFile.staff.filter(
        (s) => s.status === 'Active' && (s.title === 'CM' || s.title === 'BM' || s.title === 'BAM'),
      ),
    [dataFile.staff],
  );
  const taStaff = useMemo(
    () =>
      dataFile.staff.filter((s) => s.status === 'Active' && (s.title === 'ATL' || s.title === 'TTL')),
    [dataFile.staff],
  );
  const fetStaff = useMemo(
    () =>
      dataFile.staff.filter((s) => s.status === 'Active' && (s.title === 'FET' || s.title === 'FBM')),
    [dataFile.staff],
  );

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = classesFile.classes.filter((c) => {
      if (programFilter !== 'ALL' && c.program !== programFilter) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        (c.classCode || '').toLowerCase().includes(q) ||
        c.cmName.toLowerCase().includes(q) ||
        c.taName.toLowerCase().includes(q) ||
        c.sessions.some((s) => s.fetName.toLowerCase().includes(q)) ||
        c.students.some(
          (st) =>
            st.fullName.toLowerCase().includes(q) || st.studentCode.toLowerCase().includes(q),
        )
      );
    });
    return [...list].sort((a, b) => {
      if (listSortBy === 'classNumber') {
        return a.classNumber.localeCompare(b.classNumber, undefined, { numeric: true });
      }
      return `${a.program}_${a.level}_${a.classNumber}`.localeCompare(
        `${b.program}_${b.level}_${b.classNumber}`,
        undefined,
        { numeric: true },
      );
    });
  }, [classesFile.classes, listSortBy, programFilter, search]);

  const groupedClasses = useMemo(() => {
    const groups: { program: ClassProgram; items: OceanClass[] }[] = [];
    for (const prog of PROGRAM_ORDER) {
      const items = filteredClasses.filter((c) => c.program === prog);
      if (items.length > 0 || prog === 'Unassigned') {
        if (programFilter === 'ALL' || programFilter === prog) {
          if (items.length > 0 || (prog === 'Unassigned' && programFilter === 'Unassigned')) {
            groups.push({ program: prog, items });
          }
        }
      }
    }
    return groups;
  }, [filteredClasses, programFilter]);

  const activeClass = useMemo(
    () =>
      classesFile.classes.find((c) => c.id === selectedClassId) ||
      classesFile.classes[0] ||
      null,
    [classesFile.classes, selectedClassId],
  );

  // Separate numbered students (STT 1..20) vs expired Trial gray rows at bottom (no STT)
  const { numberedStudents, expiredTrialStudents } = useMemo(() => {
    if (!activeClass) return { numberedStudents: [], expiredTrialStudents: [] };
    const numbered: ClassStudent[] = [];
    const expiredTrials: ClassStudent[] = [];
    for (const st of activeClass.students) {
      if (isTrialPastDate(st, today)) {
        expiredTrials.push(st);
      } else {
        numbered.push(st);
      }
    }
    return { numberedStudents: numbered, expiredTrialStudents: expiredTrials };
  }, [activeClass, today]);

  const orderedRoster = useMemo(
    () => [
      ...numberedStudents.map((st, idx) => ({ student: st, stt: idx + 1, isExpiredTrial: false })),
      ...expiredTrialStudents.map((st) => ({ student: st, stt: null, isExpiredTrial: true })),
    ],
    [expiredTrialStudents, numberedStudents],
  );

  const selectedStudents = useMemo(() => {
    if (!activeClass) return [];
    return activeClass.students.filter((s) => checkedStudentIds.includes(s.id));
  }, [activeClass, checkedStudentIds]);

  const profileStudent = useMemo(() => {
    if (!activeClass || !profileStudentId) return null;
    return activeClass.students.find((s) => s.id === profileStudentId) || null;
  }, [activeClass, profileStudentId]);

  const allRemarksList = useMemo(
    () => Object.values(remarksFile.remarks),
    [remarksFile.remarks],
  );

  /* ==================== HELPER: FULL ATOMIC STUDENT TRANSFER ==================== */
  const executeTransferStudents = (
    studentList: ClassStudent[],
    sourceClass: OceanClass,
    destClassId: string,
    transferDate: string,
    incomingOverridesById?: Record<string, Partial<ClassStudent>>,
  ) => {
    const destClass = classesFile.classes.find((c) => c.id === destClassId);
    if (!destClass) return;

    const movingIds = new Set(studentList.map((s) => s.id));

    const updatedMovingStudents: ClassStudent[] = studentList.map((s) => {
      const merged = incomingOverridesById?.[s.id]
        ? mergeMissingStudentFields(s, incomingOverridesById[s.id])
        : s;
      const newHistEntry = {
        id: `tr_${Date.now()}_${s.id}`,
        fromClassCode: sourceClass.code,
        toClassCode: destClass.code,
        date: transferDate,
        note: `Chuyển lớp (${currentUser?.displayName || 'Staff'})`,
      };
      return {
        ...merged,
        transferredFromClass: sourceClass.code,
        transferredAt: transferDate,
        transferHistory: [newHistEntry, ...(merged.transferHistory || [])],
      };
    });

    // 1. Move students between classes
    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => {
        if (c.id === sourceClass.id) {
          return {
            ...c,
            students: c.students.filter((s) => !movingIds.has(s.id)),
            updatedAt: new Date().toISOString(),
          };
        }
        if (c.id === destClass.id) {
          return {
            ...c,
            students: [...c.students, ...updatedMovingStudents],
            updatedAt: new Date().toISOString(),
          };
        }
        return c;
      }),
    }));

    // 2. Migrate remarks & attendance keys to destination classId
    updateRemarksFile((prev) => {
      const nextRemarks = { ...prev.remarks };
      for (const [k, entry] of Object.entries(prev.remarks)) {
        if (entry.classId === sourceClass.id && movingIds.has(entry.studentId)) {
          delete nextRemarks[k];
          const newKey = `${destClass.id}__${entry.date}__${entry.studentId}`;
          nextRemarks[newKey] = { ...entry, classId: destClass.id };
        }
      }

      const nextAttendance = { ...prev.attendance };
      for (const [k, code] of Object.entries(prev.attendance)) {
        const parts = k.split('__');
        if (parts.length === 4 && parts[0] === sourceClass.id && movingIds.has(parts[2])) {
          delete nextAttendance[k];
          nextAttendance[`${destClass.id}__${parts[1]}__${parts[2]}__${parts[3]}`] = code;
        }
      }

      return { ...prev, remarks: nextRemarks, attendance: nextAttendance };
    });

    // 3. Migrate care records & book records classId to destination classId
    updateDataFile((prev) => {
      const nextCare = { ...prev.careRecords };
      for (const [k, rec] of Object.entries(prev.careRecords)) {
        if (movingIds.has(rec.studentId) && rec.classId === sourceClass.id) {
          nextCare[k] = { ...rec, classId: destClass.id };
        }
      }

      const nextBooks = { ...prev.bookRecords };
      for (const sid of movingIds) {
        if (nextBooks[sid]) {
          nextBooks[sid] = { ...nextBooks[sid], classId: destClass.id };
        }
      }

      return { ...prev, careRecords: nextCare, bookRecords: nextBooks };
    });

    addSystemLog(
      'Chuyển lớp',
      `Chuyển ${studentList.length} HV: ${sourceClass.code} → ${destClass.code}`,
      `Ngày ${transferDate} · HV: ${studentList.map((s) => s.fullName).join(', ')} (đã chuyển kèm nhận xét, chuyên cần, chăm sóc & giáo trình).`,
    );
  };

  /* ==================== CLASS CREATE / EDIT / UNLOCK / BULK ==================== */
  const handleSaveClassModal = (payload: {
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
  }) => {
    const defaultTotal = PROGRAM_STYLE[payload.program].defaultLessons;

    if (editingClass) {
      const prevRevs = editingClass.scheduleRevisions || [
        {
          effectiveDate: editingClass.cycleStartDate || today,
          sessions: editingClass.sessions,
        },
      ];
      const nextRevs = [
        ...prevRevs,
        {
          effectiveDate: payload.scheduleEffectiveDate,
          sessions: payload.sessions,
        },
      ];

      updateClassesFile((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === editingClass.id
            ? {
                ...c,
                classKind: payload.classKind,
                classCode: payload.classCode,
                room: payload.classCode,
                code: payload.code,
                program: payload.program,
                classNumber: payload.classNumber,
                level: payload.level,
                cmName: payload.cmName,
                taName: payload.taName,
                cycleStartDate: payload.cycleStartDate,
                totalLessons: defaultTotal,
                teacherChangeDate: payload.teacherChangeDate,
                previousFet: payload.previousFet,
                sessions: payload.sessions,
                scheduleRevisions: nextRevs,
                updatedAt: new Date().toISOString(),
              }
            : c,
        ),
      }));
      notify('success', `Đã cập nhật lớp ${payload.code} (Mã: ${payload.classCode}).`);
    } else {
      const newCls: OceanClass = {
        id: `cls_${Date.now()}`,
        code: payload.code,
        classCode: payload.classCode,
        classKind: payload.classKind,
        program: payload.program,
        classNumber: payload.classNumber,
        level: payload.level,
        room: payload.classCode,
        cmName: payload.cmName,
        taName: payload.taName,
        completedLessons: 0,
        totalLessons: defaultTotal,
        cycleStartDate: payload.cycleStartDate,
        lockedForLevelUp: false,
        sessions: payload.sessions,
        scheduleRevisions: [
          { effectiveDate: payload.cycleStartDate, sessions: payload.sessions },
        ],
        sessionOverrides: [],
        students: [],
        updatedAt: new Date().toISOString(),
      };
      updateClassesFile((prev) => ({ ...prev, classes: [newCls, ...prev.classes] }));
      setSelectedClassId(newCls.id);
      addSystemLog(
        'Hệ thống',
        `Tạo lớp mới ${payload.code} (${payload.classCode})`,
        `Loại: ${payload.classKind} · CM: ${payload.cmName} · PTL: ${payload.taName}`,
      );
      notify('success', `Đã tạo lớp ${payload.code}.`);
    }
    setShowClassModal(false);
    setEditingClass(null);
  };

  const handleIncrementLesson = (cls: OceanClass) => {
    if (!canEdit) return;
    if (cls.lockedForLevelUp) {
      notify('warning', 'Lớp đang bị khóa mã lớp sau khi lên cấp. Admin cần cập nhật mã lớp mới.');
      return;
    }
    const nextLessons = cls.completedLessons + 1;
    const reachedMax = nextLessons >= cls.totalLessons;

    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === cls.id
          ? {
              ...c,
              completedLessons: nextLessons,
              lockedForLevelUp: reachedMax ? true : c.lockedForLevelUp,
              previousLevelCode: reachedMax ? c.code : c.previousLevelCode,
              previousLevelEndDate: reachedMax ? today : c.previousLevelEndDate,
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    }));

    if (reachedMax) {
      addSystemLog(
        'Lên cấp',
        `Lớp ${cls.code} hoàn thành ${cls.totalLessons}/${cls.totalLessons} buổi — Đã khóa mã lớp`,
        `Chỉ thư mục lớp này bị khóa cho đến khi Admin cập nhật mã lớp mới.`,
      );
      notify(
        'warning',
        `Lớp ${cls.code} đạt ${cls.totalLessons} buổi! Đã tự động lên cấp & khóa thư mục chờ Admin đổi mã lớp.`,
      );
    } else {
      notify('info', `Cập nhật tiến độ ${cls.code}: ${nextLessons}/${cls.totalLessons} buổi.`);
    }
  };

  const handleAdminUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget || !isAdmin) return;
    const code = unlockNewCode.trim().toUpperCase();
    const sysCode = unlockNewSystemCode.trim();
    if (!code || !sysCode) {
      notify('error', 'Vui lòng nhập đầy đủ Tên lớp mới và Mã lớp hệ thống mới.');
      return;
    }
    const parts = code.split('_');
    const newLevel = parts[2] || unlockTarget.level;

    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === unlockTarget.id
          ? {
              ...c,
              code,
              classCode: sysCode,
              room: sysCode,
              level: newLevel,
              completedLessons: 0,
              cycleStartDate: today,
              lockedForLevelUp: false,
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    }));
    addSystemLog(
      'Lên cấp',
      `Admin mở khóa & đổi mã lớp ${unlockTarget.code} → ${code} (${sysCode})`,
      `Bắt đầu chu kỳ mới 0/${unlockTarget.totalLessons} buổi.`,
    );
    notify('success', `Đã mở khóa lớp với mã mới ${code} (${sysCode}).`);
    setUnlockTarget(null);
    setUnlockNewCode('');
    setUnlockNewSystemCode('');
  };

  const handleBulkAssignStaff = () => {
    if (!isAdmin || checkedClassIds.length === 0) return;
    if (bulkFet && !bulkFetChangeDate) {
      notify('error', 'Khi thay đổi FET hàng loạt, bắt buộc nhập Ngày đổi FET để tính công Mục H.');
      return;
    }
    if (!bulkCm && !bulkTa && !bulkFet) {
      notify('warning', 'Vui lòng chọn ít nhất 1 nhân sự (FET, CM hoặc PTL) để áp dụng.');
      return;
    }

    let updatedCount = 0;
    let skippedLockedCount = 0;

    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => {
        if (!checkedClassIds.includes(c.id)) return c;
        if (c.lockedForLevelUp) {
          skippedLockedCount += 1;
          return c;
        }
        updatedCount += 1;
        const nextSessions = bulkFet
          ? c.sessions.map((s) => ({ ...s, fetName: bulkFet }))
          : c.sessions;
        return {
          ...c,
          cmName: bulkCm || c.cmName,
          taName: bulkTa || c.taName,
          sessions: nextSessions,
          teacherChangeDate: bulkFet ? bulkFetChangeDate : c.teacherChangeDate,
          previousFet: bulkFet ? c.sessions[0]?.fetName : c.previousFet,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));

    notify(
      'success',
      `Đã cập nhật nhân sự cho ${updatedCount} lớp${
        skippedLockedCount > 0 ? ` (tự động bỏ qua ${skippedLockedCount} lớp đang khóa mã lớp)` : ''
      }.`,
    );
    setCheckedClassIds([]);
    setBulkCm('');
    setBulkTa('');
    setBulkFet('');
    setMultiSelectMode(false);
  };

  /* ==================== DUPLICATE DETECTION HELPER ==================== */
  const findStudentInOtherClass = (
    incoming: ClassStudent,
    currentClassId: string,
  ): { student: ClassStudent; cls: OceanClass } | null => {
    const normName = incoming.fullName.trim().toLowerCase();
    const normCode = incoming.studentCode.trim().toLowerCase();
    for (const c of classesFile.classes) {
      if (c.id === currentClassId) continue;
      for (const s of c.students) {
        const sameName = normName && s.fullName.trim().toLowerCase() === normName;
        const sameCode =
          normCode &&
          !isValueMissing(s.studentCode) &&
          s.studentCode.trim().toLowerCase() === normCode;
        if (sameName || sameCode) {
          return { student: s, cls: c };
        }
      }
    }
    return null;
  };

  /* ==================== ADD SINGLE STUDENT ==================== */
  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClass || !stName.trim()) return;
    if (stType !== 'Trial' && numberedStudents.length >= 20) {
      notify('error', 'Sĩ số học viên có STT đã đạt tối đa 20 học viên/lớp!');
      return;
    }
    if (stType === 'Trial' && !stTrialDate) {
      notify('error', 'Vui lòng chọn ngày của buổi học thử (Trial).');
      return;
    }

    const scholarCount = Math.min(24, Math.max(1, Number(stScholarLessons) || 12));
    const parsedYear = stDob ? Number(stDob.slice(0, 4)) : 2017;

    const newSt: ClassStudent = {
      id: `st_${Date.now()}`,
      studentCode: stCode.trim() || `OE-${Math.floor(2700 + Math.random() * 900)}`,
      fullName: stName.trim(),
      englishName: stEngName.trim() || '?',
      gender: stGender,
      dob: stDob || undefined,
      birthYear: parsedYear || 2017,
      parentName: stParent.trim(),
      parentPhone: stPhone.trim() || '?',
      parentPhone2: stPhone2.trim(),
      firstEc: stEc.trim() || '?',
      type: stType,
      trialDate: stType === 'Trial' ? stTrialDate : undefined,
      scholarshipLessons: stType === 'Học bổng' ? scholarCount : undefined,
      scholarshipRemaining: stType === 'Học bổng' ? scholarCount : undefined,
      joinedDate: today,
      note: '',
    };

    // Check duplicate in CURRENT class -> fill missing fields automatically
    const existingInSame = activeClass.students.find(
      (s) =>
        s.fullName.trim().toLowerCase() === newSt.fullName.toLowerCase() ||
        (!isValueMissing(newSt.studentCode) &&
          s.studentCode.trim().toLowerCase() === newSt.studentCode.toLowerCase()),
    );
    if (existingInSame) {
      const merged = mergeMissingStudentFields(existingInSame, newSt);
      updateClassesFile((prev) => ({
        ...prev,
        classes: prev.classes.map((c) =>
          c.id === activeClass.id
            ? {
                ...c,
                students: c.students.map((s) => (s.id === existingInSame.id ? merged : s)),
                updatedAt: new Date().toISOString(),
              }
            : c,
        ),
      }));
      setShowAddStudent(false);
      notify(
        'info',
        `Học viên ${existingInSame.fullName} đã có trong lớp — đã tự động điền bổ sung thông tin còn thiếu.`,
      );
      return;
    }

    // For official student: check duplicate in OTHER classes -> open Duplicate Conflict modal
    if (newSt.type === 'Chính thức') {
      const dupOther = findStudentInOtherClass(newSt, activeClass.id);
      if (dupOther) {
        setShowAddStudent(false);
        setConflictQueue([
          {
            incoming: newSt,
            existingStudent: dupOther.student,
            existingClass: dupOther.cls,
          },
        ]);
        return;
      }
    }

    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === activeClass.id
          ? { ...c, students: [...c.students, newSt], updatedAt: new Date().toISOString() }
          : c,
      ),
    }));

    setStCode('');
    setStName('');
    setStEngName('');
    setStGender('');
    setStDob('');
    setStParent('');
    setStPhone('');
    setStPhone2('');
    setStEc('');
    setShowAddStudent(false);
    notify('success', `Đã thêm học viên ${newSt.fullName} vào lớp ${activeClass.code}.`);
  };

  /* ==================== EXCEL TEMPLATE DOWNLOAD & ROW-6 IMPORT ==================== */
  const parseExcelDob = (raw: unknown): { dob?: string; birthYear: number } => {
    if (raw === null || raw === undefined || raw === '') {
      return { dob: undefined, birthYear: 2017 };
    }
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      if (raw >= 1950 && raw <= 2035 && Number.isInteger(raw)) {
        return { dob: undefined, birthYear: raw };
      }
      const parsed = XLSX.SSF.parse_date_code(raw);
      if (parsed && parsed.y >= 1950 && parsed.y <= 2035) {
        const yyyy = String(parsed.y);
        const mm = String(parsed.m).padStart(2, '0');
        const dd = String(parsed.d).padStart(2, '0');
        return { dob: `${yyyy}-${mm}-${dd}`, birthYear: parsed.y };
      }
      return { dob: undefined, birthYear: 2017 };
    }
    if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
      const y = raw.getFullYear();
      const m = String(raw.getMonth() + 1).padStart(2, '0');
      const d = String(raw.getDate()).padStart(2, '0');
      return { dob: `${y}-${m}-${d}`, birthYear: y };
    }
    const text = String(raw).trim();
    if (!text) return { dob: undefined, birthYear: 2017 };

    const isoMatch = text.match(/^((?:19|20)\d{2})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (isoMatch) {
      const y = Number(isoMatch[1]);
      const m = isoMatch[2].padStart(2, '0');
      const d = isoMatch[3].padStart(2, '0');
      return { dob: `${y}-${m}-${d}`, birthYear: y };
    }

    const dmyMatch = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})/);
    if (dmyMatch) {
      let dayNum = Number(dmyMatch[1]);
      let monthNum = Number(dmyMatch[2]);
      const y = Number(dmyMatch[3]);
      if (monthNum > 12 && dayNum <= 12) {
        [dayNum, monthNum] = [monthNum, dayNum];
      }
      const d = String(dayNum).padStart(2, '0');
      const m = String(monthNum).padStart(2, '0');
      return { dob: `${y}-${m}-${d}`, birthYear: y };
    }

    const yearMatch = text.match(/(19|20)\d{2}/);
    return { dob: undefined, birthYear: yearMatch ? Number(yearMatch[0]) : 2017 };
  };

  const handleDownloadExcelTemplate = () => {
    const emptyRow = () => Array<string | number>(19).fill('');
    const row1 = emptyRow();
    row1[0] = 'DANH SÁCH HỌC VIÊN LỚP - OCEAN EDU';
    const row2 = emptyRow();
    row2[0] =
      'Hệ thống đọc dữ liệu học viên từ HÀNG 6: C (Mã HV), D (Họ tên), F (English name), I (Giới tính), J (Ngày sinh), S (First EC).';

    const headerRow = emptyRow();
    headerRow[0] = 'STT';
    headerRow[2] = 'Mã HV';
    headerRow[3] = 'Họ tên';
    headerRow[5] = 'English name';
    headerRow[8] = 'Giới tính';
    headerRow[9] = 'Ngày sinh';
    headerRow[18] = 'First EC';

    const sampleRow = emptyRow();
    sampleRow[0] = 1;
    sampleRow[2] = '26_0012345';
    sampleRow[3] = 'Nguyễn Minh Anh';
    sampleRow[5] = 'Anna';
    sampleRow[8] = 'Nữ';
    sampleRow[9] = '14/05/2017';
    sampleRow[18] = 'Phương';

    const aoa = [row1, row2, emptyRow(), emptyRow(), headerRow, sampleRow];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'DanhSachHV');
    XLSX.writeFile(wb, 'mau-nhap-hoc-vien-ocean-edu.xlsx');
    notify(
      'info',
      'Đã tải file mẫu Excel (đọc từ hàng 6: cột C Mã HV, D Họ tên, F English name, I Giới tính, J Ngày sinh, S First EC).',
    );
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeClass) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const ref = sheet?.['!ref'];
      const decoded = ref ? XLSX.utils.decode_range(ref) : null;
      // Anchor matrix at A1 (r:0, c:0) so row index 5 is always Excel row 6 and column indices match A..S exactly
      const matrix = decoded
        ? XLSX.utils.sheet_to_json<unknown[]>(sheet, {
            header: 1,
            defval: '',
            range: { s: { r: 0, c: 0 }, e: { r: decoded.e.r, c: Math.max(decoded.e.c, 18) } },
          })
        : [];
      if (matrix.length < 6) {
        notify('warning', 'File Excel không có dữ liệu học viên từ hàng 6 trở đi.');
        e.target.value = '';
        return;
      }

      // Fixed column mapping (0-based): C=2, D=3, F=5, I=8, J=9, S=18
      const COL_CODE = 2; // Cột C - Mã HV
      const COL_NAME = 3; // Cột D - Họ tên
      const COL_ENG = 5; // Cột F - English name
      const COL_GENDER = 8; // Cột I - Giới tính
      const COL_DOB = 9; // Cột J - Ngày sinh
      const COL_EC = 18; // Cột S - First EC

      const dataRows = matrix.slice(5); // Tính học viên từ hàng số 6
      let updatedSameClass = 0;
      const toInsertDirectly: ClassStudent[] = [];
      const conflicts: DuplicateConflictItem[] = [];
      let workingStudents = [...activeClass.students];

      dataRows.forEach((row, idx) => {
        const cells = Array.isArray(row) ? row : [];
        const fullName = String(cells[COL_NAME] ?? '').trim();
        if (!fullName) return;

        const rawCode = String(cells[COL_CODE] ?? '').trim();
        const code = rawCode || '?';
        const eng = String(cells[COL_ENG] ?? '').trim() || '?';
        const rawG = String(cells[COL_GENDER] ?? '').trim().toLowerCase();
        const gender: ClassStudent['gender'] =
          rawG === 'm' || rawG === 'male' || rawG.includes('nam')
            ? 'Nam'
            : rawG === 'f' || rawG === 'female' || rawG.includes('nữ') || rawG.includes('nu')
              ? 'Nữ'
              : '';
        const { dob, birthYear } = parseExcelDob(cells[COL_DOB]);
        const ec = String(cells[COL_EC] ?? '').trim() || '?';
        const type: StudentEnrollmentType = 'Chính thức';

        const incoming: ClassStudent = {
          id: `st_imp_${Date.now()}_${idx}`,
          studentCode: code,
          fullName,
          englishName: eng,
          gender,
          dob,
          birthYear,
          parentName: '',
          parentPhone: '?',
          parentPhone2: '',
          firstEc: ec,
          type,
          joinedDate: today,
          note: '',
        };

        // 1) Already in THIS class -> auto-fill missing (? or - or empty) fields
        const sameIdx = workingStudents.findIndex(
          (s) =>
            s.fullName.trim().toLowerCase() === fullName.toLowerCase() ||
            (!isValueMissing(code) && s.studentCode.trim().toLowerCase() === code.toLowerCase()),
        );
        if (sameIdx >= 0) {
          workingStudents[sameIdx] = mergeMissingStudentFields(workingStudents[sameIdx], incoming);
          updatedSameClass += 1;
          return;
        }

        // 2) Official student matching another class -> queue Duplicate Conflict dialog
        const dupOther = findStudentInOtherClass(incoming, activeClass.id);
        if (dupOther) {
          conflicts.push({
            incoming,
            existingStudent: dupOther.student,
            existingClass: dupOther.cls,
          });
          return;
        }

        toInsertDirectly.push(incoming);
      });

      const currentNumberedCount = workingStudents.filter((s) => !isTrialPastDate(s, today)).length;
      const slotsLeft = Math.max(0, 20 - currentNumberedCount);
      const finalAdds = toInsertDirectly.slice(0, slotsLeft);

      if (updatedSameClass > 0 || finalAdds.length > 0) {
        updateClassesFile((prev) => ({
          ...prev,
          classes: prev.classes.map((c) =>
            c.id === activeClass.id
              ? {
                  ...c,
                  students: [...workingStudents, ...finalAdds],
                  updatedAt: new Date().toISOString(),
                }
              : c,
          ),
        }));
      }

      if (conflicts.length > 0) {
        setConflictQueue(conflicts);
      }

      notify(
        'success',
        `Nhập Excel hoàn tất: thêm mới ${finalAdds.length} HV, bổ sung thông tin thiếu cho ${updatedSameClass} HV${
          conflicts.length > 0 ? `, phát hiện ${conflicts.length} HV trùng ở lớp khác` : ''
        }.`,
      );
    } catch {
      notify('error', 'Không thể đọc file Excel. Vui lòng kiểm tra lại định dạng .xlsx, .xls hoặc .csv.');
    }
    e.target.value = '';
  };

  /* ==================== RESOLVE DUPLICATE CONFLICT ==================== */
  const activeConflict = conflictQueue[0] || null;

  const handleResolveConflictTransfer = () => {
    if (!activeConflict || !activeClass) return;
    if (numberedStudents.length >= 20) {
      notify('error', 'Lớp đích đã đủ 20 học viên có STT, không thể chuyển thêm.');
      return;
    }
    executeTransferStudents(
      [activeConflict.existingStudent],
      activeConflict.existingClass,
      activeClass.id,
      today,
      { [activeConflict.existingStudent.id]: activeConflict.incoming },
    );
    notify(
      'success',
      `Đã chuyển ${activeConflict.existingStudent.fullName} từ ${activeConflict.existingClass.code} sang ${activeClass.code} và cập nhật thông tin.`,
    );
    setConflictQueue((prev) => prev.slice(1));
  };

  const handleResolveConflictAddNew = () => {
    if (!activeConflict || !activeClass) return;
    if (numberedStudents.length >= 20) {
      notify('error', 'Lớp đã đủ 20 học viên có STT.');
      setConflictQueue((prev) => prev.slice(1));
      return;
    }
    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === activeClass.id
          ? {
              ...c,
              students: [...c.students, activeConflict.incoming],
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    }));
    notify('info', `Đã bỏ qua cảnh báo trùng và thêm mới ${activeConflict.incoming.fullName}.`);
    setConflictQueue((prev) => prev.slice(1));
  };

  /* ==================== BULK STOP / DELETE / RESTORE ==================== */
  const handleConfirmBulkStop = (reason: string, directToArchive: boolean) => {
    if (!activeClass || selectedStudents.length === 0) return;
    const stopIds = new Set(selectedStudents.map((s) => s.id));
    const exp = addDays(7);

    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === activeClass.id
          ? {
              ...c,
              students: c.students.filter((s) => !stopIds.has(s.id)),
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
      stoppedStudents: directToArchive
        ? prev.stoppedStudents
        : [
            ...selectedStudents.map((st) => ({
              id: `stop_${Date.now()}_${st.id}`,
              student: st,
              fromClassId: activeClass.id,
              fromClassCode: activeClass.code,
              cmName: activeClass.cmName,
              stoppedAt: today,
              expiresAt: exp,
              reason,
            })),
            ...prev.stoppedStudents,
          ],
      archivedStudents: directToArchive
        ? [
            ...selectedStudents.map((st) => ({
              id: `arc_${Date.now()}_${st.id}`,
              student: st,
              lastClassCode: activeClass.code,
              program: activeClass.program,
              archivedDate: today,
              reason: 'Dừng học (hết 7 ngày)' as const,
              note: reason,
            })),
            ...prev.archivedStudents,
          ]
        : prev.archivedStudents,
    }));

    addSystemLog(
      'Dừng học',
      `${selectedStudents.length} HV dừng học lớp ${activeClass.code}`,
      `Lý do: ${reason} · ${directToArchive ? 'Đã chuyển thẳng vào kho lưu trữ Mục E.' : `Đếm ngược 7 ngày đến ${exp}.`}`,
    );
    notify(
      'warning',
      directToArchive
        ? `Đã chuyển thẳng ${selectedStudents.length} HV vào kho lưu trữ Mục E.`
        : `Đã chuyển ${selectedStudents.length} HV vào bảng Đã dừng học (đếm ngược 7 ngày).`,
    );
    setCheckedStudentIds([]);
    setShowBulkStop(false);
  };

  const handleConfirmBulkDelete = () => {
    if (!activeClass || selectedStudents.length === 0) return;
    const delIds = new Set(selectedStudents.map((s) => s.id));

    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === activeClass.id
          ? {
              ...c,
              students: c.students.filter((s) => !delIds.has(s.id)),
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    }));

    addSystemLog(
      'Hệ thống',
      `Xóa hẳn ${selectedStudents.length} HV khỏi lớp ${activeClass.code}`,
      `Danh sách xóa: ${selectedStudents.map((s) => `${s.fullName} (${s.studentCode})`).join(', ')}.`,
    );
    notify('info', `Đã xóa hẳn ${selectedStudents.length} học viên khỏi dữ liệu lớp.`);
    setCheckedStudentIds([]);
    setShowBulkDelete(false);
  };

  const handleConvertTrialToOfficial = (st: ClassStudent) => {
    if (!activeClass || !canEdit) return;
    if (numberedStudents.length >= 20 && isTrialPastDate(st, today)) {
      notify('error', 'Sĩ số học viên có STT đã đạt tối đa 20!');
      return;
    }
    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === activeClass.id
          ? {
              ...c,
              students: c.students.map((s) =>
                s.id === st.id ? { ...s, type: 'Chính thức', trialDate: undefined } : s,
              ),
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    }));
    notify('success', `Đã chuyển ${st.fullName} từ Trial sang Chính thức.`);
  };

  const handleSaveStudentProfile = (updated: ClassStudent) => {
    if (!activeClass) return;
    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === activeClass.id
          ? {
              ...c,
              students: c.students.map((s) => (s.id === updated.id ? updated : s)),
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    }));
    notify('success', `Đã cập nhật hồ sơ học viên ${updated.fullName}.`);
  };

  const handleRestoreStopped = (stopId: string) => {
    const rec = classesFile.stoppedStudents.find((s) => s.id === stopId);
    if (!rec) return;
    updateClassesFile((prev) => ({
      ...prev,
      stoppedStudents: prev.stoppedStudents.filter((s) => s.id !== stopId),
      classes: prev.classes.map((c) =>
        c.id === rec.fromClassId ? { ...c, students: [...c.students, rec.student] } : c,
      ),
    }));
    notify('success', `Đã khôi phục ${rec.student.fullName} quay lại lớp ${rec.fromClassCode}.`);
  };

  // Export columns for active class roster
  const exportCols = [
    { key: 'stt', label: 'STT' },
    { key: 'code', label: 'Mã HV' },
    { key: 'fullName', label: 'Họ tên' },
    { key: 'englishName', label: 'English name' },
    { key: 'gender', label: 'Giới tính' },
    { key: 'dob', label: 'Ngày sinh' },
    { key: 'age', label: 'Tuổi' },
    { key: 'parentPhone', label: 'SĐT 1' },
    { key: 'firstEc', label: 'First EC' },
    { key: 'type', label: 'Loại HV' },
  ];

  const exportRows = orderedRoster.map(({ student: st, stt }) => ({
    id: st.id,
    cells: {
      stt: stt ?? 'Trial quá hạn',
      code: st.studentCode,
      fullName: st.fullName,
      englishName: st.englishName || '?',
      gender: st.gender || '?',
      dob: st.dob || st.birthYear,
      age: computeRealTimeAge(st.dob, st.birthYear),
      parentPhone: st.parentPhone || '?',
      firstEc: st.firstEc || '?',
      type:
        st.type === 'Học bổng'
          ? `Học viên 1 tháng (${st.scholarshipRemaining ?? st.scholarshipLessons ?? 12}b)`
          : st.type === 'Trial'
            ? `Trial (${st.trialDate || '—'})`
            : 'Chính thức',
    },
  }));

  const renderClassCard = (cls: OceanClass) => {
    const st = PROGRAM_STYLE[cls.program] || PROGRAM_STYLE.Unassigned;
    const isSelected = cls.id === activeClass?.id;
    const isChecked = checkedClassIds.includes(cls.id);
    const activeCount = cls.students.filter((s) => !isTrialPastDate(s, today)).length;
    const overCapacityWarn = activeCount > 17;

    return (
      <div
        key={cls.id}
        onClick={() => {
          setSelectedClassId(cls.id);
          setCheckedStudentIds([]);
        }}
        className={`oe-surface border-2 cursor-pointer transition-all overflow-hidden flex flex-col justify-between ${st.border} ${
          isSelected ? 'ring-2 ring-offset-1 ring-[var(--oe-accent)]' : ''
        } ${cls.lockedForLevelUp ? 'opacity-90' : ''}`}
      >
        <div>
          <div className={`px-3 py-2 flex items-center justify-between gap-2 ${st.headerBg}`}>
            <div className="flex items-center gap-1.5 min-w-0">
              {isAdmin && multiSelectMode && (
                <input
                  type="checkbox"
                  disabled={cls.lockedForLevelUp}
                  checked={isChecked && !cls.lockedForLevelUp}
                  title={
                    cls.lockedForLevelUp
                      ? 'Lớp đang khóa mã lớp (tự động bỏ qua khi gán hàng loạt)'
                      : 'Chọn lớp này'
                  }
                  onClick={(e) => e.stopPropagation()}
                  onChange={() =>
                    setCheckedClassIds((prev) =>
                      prev.includes(cls.id)
                        ? prev.filter((id) => id !== cls.id)
                        : [...prev, cls.id],
                    )
                  }
                />
              )}
              <Folder className="w-4 h-4 shrink-0" />
              <span className="font-mono text-xs font-bold truncate">{cls.code}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {overCapacityWarn && (
                <span
                  className="w-5 h-5 rounded-full bg-red-600 text-white text-xs font-extrabold inline-flex items-center justify-center"
                  title={`Cảnh báo sĩ số > 17 (${activeCount}/20 HV)!`}
                >
                  !
                </span>
              )}
              {cls.lockedForLevelUp && (
                <span title="Lớp đã khóa mã lớp chờ Admin cập nhật mã mới">
                  <Lock className="w-3.5 h-3.5 text-red-600" />
                </span>
              )}
            </div>
          </div>

          <div className="p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-1 flex-wrap">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${st.badge}`}>
                  {cls.program === 'Unassigned' ? 'Chưa nhóm' : cls.program}
                </span>
                {isUpdatedWithinTwoDays(cls.updatedAt) && (
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-600 text-white border-2 border-red-600 leading-none"
                    title="Lớp vừa được chỉnh sửa (tự ẩn sau 2 ngày)"
                  >
                    (Updated)
                  </span>
                )}
              </div>
              <span className="font-mono tabular-nums font-semibold">
                {activeCount}/20 HV
              </span>
            </div>

            <p className="text-[var(--oe-muted)] truncate">
              CM: <strong className="text-[var(--oe-text)]">{cls.cmName || '?'}</strong> · PTL:{' '}
              <strong className="text-[var(--oe-text)]">{cls.taName || '?'}</strong>
            </p>
            <p className="text-[11px] text-[var(--oe-muted)] truncate font-mono">
              Mã: {cls.classCode || cls.room || '?'} ·{' '}
              {cls.sessions.map((s) => `${DAY_LABELS[s.dayOfWeek]}`).join('·')}
            </p>
            <div className="pt-1 border-t border-[var(--oe-border)] flex items-center justify-between text-[11px]">
              <span className="font-mono tabular-nums">
                Tiến độ: <strong>{cls.completedLessons}/{cls.totalLessons}</strong>b
              </span>
              {cls.lockedForLevelUp ? (
                <span className="text-[10px] font-bold text-red-600">Khóa mã lớp</span>
              ) : (
                <span className="text-[10px] text-[var(--oe-muted)] truncate max-w-[115px]">
                  {cls.sessions[0]?.fetName || '?'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Quick "Xem chuyên cần" button right beneath each class card (hidden for view-only/BSA) */}
        {canQuickOpenAttendance && onJumpToModule && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onJumpToModule('C', { classId: cls.id });
            }}
            className="w-full py-1.5 px-3 border-t border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-accent-soft)] text-[11px] font-semibold text-[var(--oe-accent)] flex items-center justify-center gap-1.5 transition-colors"
          >
            <CalendarCheck2 className="w-3.5 h-3.5" />
            Xem chuyên cần
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="oe-surface p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên lớp, mã lớp, CM, FET, HV..."
            className="px-3 py-1.5 text-xs rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] w-56 focus:outline-none focus:border-[var(--oe-accent)]"
          />

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] overflow-x-auto">
            {(['ALL', 'KINDY', 'KIDS', 'TEENS', 'IELTS', 'Custom', 'Unassigned'] as const).map(
              (p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setProgramFilter(p)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded whitespace-nowrap ${
                    programFilter === p
                      ? 'oe-accent-btn'
                      : 'text-[var(--oe-muted)] hover:text-[var(--oe-text)]'
                  }`}
                >
                  {p === 'ALL'
                    ? `Tất cả (${classesFile.classes.length})`
                    : p === 'Unassigned'
                      ? 'Chưa vào nhóm'
                      : p}
                </button>
              ),
            )}
          </div>

          <div className="inline-flex items-center rounded-lg border border-[var(--oe-border)] overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`p-1.5 ${viewMode === 'cards' ? 'oe-accent-btn' : 'bg-[var(--oe-surface)] text-[var(--oe-muted)]'}`}
              title="Dạng thẻ thư mục (mặc định)"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 ${viewMode === 'list' ? 'oe-accent-btn' : 'bg-[var(--oe-surface)] text-[var(--oe-muted)]'}`}
              title="Dạng danh sách"
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          <select
            value={listSortBy}
            onChange={(e) => setListSortBy(e.target.value as 'level' | 'classNumber')}
            className="px-2 py-1.5 text-xs rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)]"
            title="Sắp xếp theo trình độ hoặc số lớp"
          >
            <option value="level">Xếp theo trình độ</option>
            <option value="classNumber">Xếp theo số lớp</option>
          </select>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMultiSelectMode((v) => !v);
                setCheckedClassIds([]);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 ${
                multiSelectMode
                  ? 'border-[var(--oe-accent)] bg-[var(--oe-accent-soft)] text-[var(--oe-accent)]'
                  : 'border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              {multiSelectMode ? `Đang chọn nhiều (${checkedClassIds.length})` : 'Chọn nhiều'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingClass(null);
                setShowClassModal(true);
              }}
              className="px-3.5 py-1.5 text-xs font-semibold oe-accent-btn inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Tạo lớp mới
            </button>
          </div>
        )}
      </div>

      {/* Bulk Assign Staff Toolbar (when "Chọn nhiều" active) */}
      {isAdmin && multiSelectMode && (
        <div className="oe-surface p-3.5 border-2 border-[var(--oe-accent)] space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold flex items-center gap-1.5">
              <CheckSquare className="w-4 h-4 text-[var(--oe-accent)]" />
              Gán nhân sự hàng loạt — Đang chọn <strong>{checkedClassIds.length}</strong> lớp
              (tự động bỏ qua các lớp đang bị khóa mã lớp)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setCheckedClassIds(
                    filteredClasses.filter((c) => !c.lockedForLevelUp).map((c) => c.id),
                  )
                }
                className="text-[11px] font-semibold text-[var(--oe-accent)] hover:underline"
              >
                Chọn tất cả lớp mở
              </button>
              <button
                type="button"
                onClick={() => setCheckedClassIds([])}
                className="text-[11px] text-[var(--oe-muted)] hover:underline"
              >
                Bỏ chọn
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkFet}
              onChange={(e) => setBulkFet(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
            >
              <option value="">-- Đổi FET giảng dạy --</option>
              {fetStaff.map((s) => (
                <option key={s.id} value={s.fullName}>
                  {s.fullName}
                </option>
              ))}
            </select>
            {bulkFet && (
              <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-amber-50 border border-amber-300 text-amber-950 font-semibold">
                <span>Ngày đổi FET*:</span>
                <input
                  type="date"
                  required
                  value={bulkFetChangeDate}
                  onChange={(e) => setBulkFetChangeDate(e.target.value)}
                  className="px-1.5 py-0.5 rounded border border-amber-400 bg-white font-mono"
                />
              </label>
            )}
            <select
              value={bulkCm}
              onChange={(e) => setBulkCm(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
            >
              <option value="">-- Đổi CM --</option>
              {cmStaff.map((s) => (
                <option key={s.id} value={s.fullName}>
                  {s.fullName}
                </option>
              ))}
            </select>
            <select
              value={bulkTa}
              onChange={(e) => setBulkTa(e.target.value)}
              className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
            >
              <option value="">-- Đổi PTL (TA) --</option>
              {[...taStaff, ...cmStaff].map((s) => (
                <option key={s.id} value={s.fullName}>
                  {s.fullName} ({s.title})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={checkedClassIds.length === 0}
              onClick={handleBulkAssignStaff}
              className="px-3.5 py-1.5 font-semibold oe-accent-btn disabled:opacity-40"
            >
              Áp dụng ({checkedClassIds.length})
            </button>
          </div>
        </div>
      )}

      {/* Folder Cards (Grouped by color track + "Lớp chưa vào nhóm") OR List View */}
      {viewMode === 'cards' ? (
        <div className="space-y-4">
          {groupedClasses.map((grp) => {
            const meta = PROGRAM_STYLE[grp.program];
            return (
              <div key={grp.program} className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${meta.badge}`}>
                    {meta.label}
                  </span>
                  <span className="text-xs text-[var(--oe-muted)] font-mono">
                    {grp.items.length} lớp
                  </span>
                </div>
                {grp.items.length === 0 ? (
                  <div className="oe-surface p-4 text-xs text-[var(--oe-muted)] italic">
                    Hiện chưa có lớp nào trong mục &ldquo;{meta.label}&rdquo;.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                    {grp.items.map(renderClassCard)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="oe-surface overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--oe-surface-alt)] border-b border-[var(--oe-border)]">
                {isAdmin && multiSelectMode && <th className="py-2.5 px-3 w-8" />}
                <th className="py-2.5 px-3 font-semibold">Tên lớp &amp; Mã lớp</th>
                <th className="py-2.5 px-3 font-semibold">Nhóm</th>
                <th className="py-2.5 px-3 font-semibold">CM / PTL</th>
                <th className="py-2.5 px-3 font-semibold">Lịch &amp; FET theo buổi</th>
                <th className="py-2.5 px-3 font-semibold text-right">Sĩ số</th>
                <th className="py-2.5 px-3 font-semibold text-right">Buổi</th>
                <th className="py-2.5 px-3 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--oe-border)]">
              {filteredClasses.map((cls) => {
                const activeCount = cls.students.filter((s) => !isTrialPastDate(s, today)).length;
                const st = PROGRAM_STYLE[cls.program] || PROGRAM_STYLE.Unassigned;
                return (
                  <tr
                    key={cls.id}
                    onClick={() => {
                      setSelectedClassId(cls.id);
                      setCheckedStudentIds([]);
                    }}
                    className={`cursor-pointer hover:bg-[var(--oe-surface-alt)] ${
                      cls.id === activeClass?.id ? 'bg-[var(--oe-surface-alt)]' : ''
                    }`}
                  >
                    {isAdmin && multiSelectMode && (
                      <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          disabled={cls.lockedForLevelUp}
                          checked={checkedClassIds.includes(cls.id) && !cls.lockedForLevelUp}
                          onChange={() =>
                            setCheckedClassIds((prev) =>
                              prev.includes(cls.id)
                                ? prev.filter((id) => id !== cls.id)
                                : [...prev, cls.id],
                            )
                          }
                        />
                      </td>
                    )}
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono font-bold">{cls.code}</span>
                        {isUpdatedWithinTwoDays(cls.updatedAt) && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-600 text-white border border-red-600">
                            (Updated)
                          </span>
                        )}
                        {cls.lockedForLevelUp && (
                          <Lock className="w-3.5 h-3.5 text-red-600 inline" />
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-[var(--oe-muted)]">
                        {cls.classCode || cls.room || '?'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${st.badge}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      {cls.cmName || '?'} ·{' '}
                      <span className="text-[var(--oe-muted)]">{cls.taName || '?'}</span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      {cls.sessions
                        .map((s) => `${DAY_LABELS[s.dayOfWeek]} ${s.startTime} (${s.fetName || '?'})`)
                        .join(' | ')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <span className={activeCount > 17 ? 'text-red-600 font-bold' : ''}>
                        {activeCount}/20 {activeCount > 17 ? '!' : ''}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {cls.completedLessons}/{cls.totalLessons}
                    </td>
                    <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                      {canQuickOpenAttendance && onJumpToModule && (
                        <button
                          type="button"
                          onClick={() => onJumpToModule('C', { classId: cls.id })}
                          className="px-2 py-1 rounded border border-[var(--oe-border)] hover:bg-[var(--oe-accent-soft)] text-[11px] font-semibold text-[var(--oe-accent)]"
                        >
                          Xem chuyên cần
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* PC 3/4 + 1/4 Split: Active Class Roster (3/4) + Stopped Students 7-day Countdown (1/4) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-9 oe-surface overflow-hidden">
          {!activeClass ? (
            <div className="p-8 text-center text-sm text-[var(--oe-muted)]">
              Chọn một lớp ở trên để xem danh sách học viên và lịch học.
            </div>
          ) : (
            <>
              {/* Active Class Detail Header */}
              <div className="p-4 border-b border-[var(--oe-border)] flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[var(--oe-surface-alt)]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold font-mono">{activeClass.code}</h3>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        (PROGRAM_STYLE[activeClass.program] || PROGRAM_STYLE.Unassigned).badge
                      }`}
                    >
                      {(PROGRAM_STYLE[activeClass.program] || PROGRAM_STYLE.Unassigned).label}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-[var(--oe-surface)] border border-[var(--oe-border)]">
                      Mã lớp: {activeClass.classCode || activeClass.room || '?'}
                    </span>
                    {numberedStudents.length > 17 && (
                      <span className="text-xs font-bold text-red-600 inline-flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Sĩ số &gt; 17 ({numberedStudents.length}/20)
                      </span>
                    )}
                    {activeClass.lockedForLevelUp && (
                      <span className="text-xs font-bold text-red-600 inline-flex items-center gap-1">
                        <Lock className="w-3.5 h-3.5" />
                        Lớp đang khóa mã lớp (chờ Admin cập nhật mã mới)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--oe-muted)] mt-1">
                    CM: <strong>{activeClass.cmName || '?'}</strong> · PTL(TA):{' '}
                    <strong>{activeClass.taName || '?'}</strong> · Bắt đầu cấp:{' '}
                    <strong className="font-mono">{activeClass.cycleStartDate || '—'}</strong> ·
                    Tiến độ:{' '}
                    <strong className="font-mono">
                      {activeClass.completedLessons}/{activeClass.totalLessons}
                    </strong>{' '}
                    buổi
                  </p>
                  <p className="text-[11px] text-[var(--oe-muted)] font-mono mt-0.5">
                    Lịch &amp; FET:{' '}
                    {activeClass.sessions
                      .map(
                        (s) =>
                          `${DAY_LABELS[s.dayOfWeek]} ${s.startTime}-${s.endTime} (${s.fetName || '?'})`,
                      )
                      .join(' · ')}
                    {activeClass.teacherChangeDate && (
                      <span className="ml-2 text-amber-700 font-semibold">
                        (Đổi FET từ {activeClass.teacherChangeDate})
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canQuickOpenAttendance && onJumpToModule && (
                    <button
                      type="button"
                      onClick={() => onJumpToModule('C', { classId: activeClass.id })}
                      className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--oe-accent)] text-[var(--oe-accent)] bg-[var(--oe-surface)] hover:bg-[var(--oe-accent-soft)] inline-flex items-center gap-1"
                    >
                      <CalendarCheck2 className="w-3.5 h-3.5" />
                      Xem chuyên cần
                    </button>
                  )}
                  {activeClass.lockedForLevelUp ? (
                    isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setUnlockTarget(activeClass);
                          setUnlockNewCode(activeClass.code);
                          setUnlockNewSystemCode(activeClass.classCode || '');
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-red-600 text-white hover:bg-red-700 rounded-lg inline-flex items-center gap-1.5"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Mở khóa &amp; Đổi mã lớp
                      </button>
                    )
                  ) : (
                    isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClass(activeClass);
                            setShowClassModal(true);
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)]"
                        >
                          Sửa lớp / Lịch cố định
                        </button>
                        <button
                          type="button"
                          onClick={() => handleIncrementLesson(activeClass)}
                          className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-amber-500 text-amber-700 bg-amber-50 hover:bg-amber-100"
                          title="Cộng 1 buổi đã học (tự lên cấp & khóa khi đủ 24/36 buổi)"
                        >
                          +1 buổi ({activeClass.completedLessons}/{activeClass.totalLessons})
                        </button>
                      </>
                    )
                  )}
                </div>
              </div>

              {/* Roster sub-toolbar */}
              <div className="px-4 py-3 border-b border-[var(--oe-border)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {canEdit && !activeClass.lockedForLevelUp && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowAddStudent(true)}
                        className="px-3 py-1.5 text-xs font-semibold oe-accent-btn inline-flex items-center gap-1.5"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Thêm HV
                      </button>
                      <label
                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1.5 cursor-pointer"
                        title="Đọc học viên từ hàng 6: C (Mã HV), D (Họ tên), F (English name), I (Giới tính), J (Ngày sinh), S (First EC)"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Nhập Excel (từ hàng 6)
                        <input
                          type="file"
                          accept=".xlsx,.xls,.csv"
                          onChange={(e) => void handleExcelImport(e)}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={handleDownloadExcelTemplate}
                        className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] inline-flex items-center gap-1"
                        title="Tải file mẫu Excel chuẩn cột (Hàng 6: C, D, F, I, J, S)"
                      >
                        <Download className="w-3.5 h-3.5" />
                        File mẫu
                      </button>
                    </>
                  )}
                </div>

                <ExportBar
                  moduleId="A"
                  title={`Danh sách học viên lớp ${activeClass.code}`}
                  subtitle={`Mã lớp: ${activeClass.classCode || activeClass.room || '?'} · CM: ${activeClass.cmName} · Sĩ số: ${numberedStudents.length}/20`}
                  filenameBase={`lop-${activeClass.code}`}
                  columns={exportCols}
                  rows={exportRows}
                  selectedRowIds={checkedStudentIds}
                />
              </div>

              {/* Bulk Student Action Bar (when >= 1 students checked) */}
              {canEdit && !activeClass.lockedForLevelUp && selectedStudents.length > 0 && (
                <div className="px-4 py-2.5 border-b border-[var(--oe-border)] bg-[var(--oe-accent-soft)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[var(--oe-accent)]">
                    Đang tích chọn {selectedStudents.length} học viên:
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBulkTransfer(true)}
                      className="px-3 py-1.5 rounded font-semibold oe-accent-btn inline-flex items-center gap-1.5"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      Chuyển lớp ({selectedStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBulkStop(true)}
                      className="px-3 py-1.5 rounded font-semibold bg-amber-600 text-white hover:bg-amber-700 inline-flex items-center gap-1.5"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      Dừng học ({selectedStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBulkDelete(true)}
                      className="px-3 py-1.5 rounded font-semibold bg-red-600 text-white hover:bg-red-700 inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa học viên ({selectedStudents.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setCheckedStudentIds([])}
                      className="px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                </div>
              )}

              {/* Students Table (Update 1.2 Full Columns) */}
              {can('A', 'viewTable') ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[var(--oe-surface-alt)] border-b border-[var(--oe-border)]">
                        <th className="py-2.5 px-2.5 w-8 text-center">
                          <input
                            type="checkbox"
                            checked={
                              activeClass.students.length > 0 &&
                              checkedStudentIds.length === activeClass.students.length
                            }
                            onChange={(e) =>
                              setCheckedStudentIds(
                                e.target.checked ? activeClass.students.map((s) => s.id) : [],
                              )
                            }
                          />
                        </th>
                        <th className="py-2.5 px-2 font-semibold w-10 text-center">STT</th>
                        <th className="py-2.5 px-2.5 font-semibold">Mã HV</th>
                        <th className="py-2.5 px-2.5 font-semibold min-w-[175px]">
                          Họ tên (bấm xem hồ sơ)
                        </th>
                        <th className="py-2.5 px-2.5 font-semibold">English name</th>
                        <th className="py-2.5 px-2 font-semibold">Giới tính</th>
                        <th className="py-2.5 px-2.5 font-semibold">Ngày sinh</th>
                        <th className="py-2.5 px-2 font-semibold text-center">Tuổi</th>
                        <th className="py-2.5 px-2.5 font-semibold">SĐT 1</th>
                        <th className="py-2.5 px-2.5 font-semibold">First EC</th>
                        <th className="py-2.5 px-2.5 font-semibold">Loại</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--oe-border)]">
                      {orderedRoster.length === 0 ? (
                        <tr>
                          <td colSpan={11} className="py-8 text-center text-[var(--oe-muted)]">
                            Lớp chưa có học viên.
                          </td>
                        </tr>
                      ) : (
                        orderedRoster.map(({ student: st, stt, isExpiredTrial }) => {
                          const trialExpireDate = st.trialDate ? addDays(7, st.trialDate) : '';
                          const trialDaysLeft = trialExpireDate ? daysRemaining(trialExpireDate) : 0;
                          const showRedTransfer =
                            Boolean(st.transferredFromClass) && isRecentTransfer(st.transferredAt);

                          return (
                            <tr
                              key={st.id}
                              className={
                                isExpiredTrial
                                  ? 'bg-slate-200/70 text-slate-500'
                                  : 'hover:bg-[var(--oe-surface-alt)]/60'
                              }
                            >
                              <td className="py-2.5 px-2.5 text-center">
                                <input
                                  type="checkbox"
                                  checked={checkedStudentIds.includes(st.id)}
                                  onChange={() =>
                                    setCheckedStudentIds((prev) =>
                                      prev.includes(st.id)
                                        ? prev.filter((id) => id !== st.id)
                                        : [...prev, st.id],
                                    )
                                  }
                                />
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono font-bold">
                                {stt !== null ? stt : '—'}
                              </td>
                              <td className="py-2.5 px-2.5 font-mono text-[var(--oe-muted)] whitespace-nowrap">
                                {st.studentCode}
                              </td>
                              <td className="py-2.5 px-2.5">
                                <button
                                  type="button"
                                  onClick={() => setProfileStudentId(st.id)}
                                  className={`font-semibold text-left hover:underline ${
                                    isExpiredTrial ? 'text-slate-600' : 'text-[var(--oe-accent)]'
                                  }`}
                                >
                                  {st.fullName}
                                </button>
                                {showRedTransfer && (
                                  <p className="text-[11px] font-semibold text-red-600 mt-0.5">
                                    Chuyển lớp từ {st.transferredFromClass}
                                  </p>
                                )}
                                {isExpiredTrial && (
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[10px] font-semibold text-slate-600">
                                      Quá ngày Trial ({st.trialDate}) · Còn {trialDaysLeft}/7 ngày
                                      vào Mục E
                                    </span>
                                    {canEdit && !activeClass.lockedForLevelUp && (
                                      <button
                                        type="button"
                                        onClick={() => handleConvertTrialToOfficial(st)}
                                        className="text-[10px] font-bold text-emerald-700 hover:underline"
                                      >
                                        [Lên Chính thức]
                                      </button>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-2.5">{st.englishName || '?'}</td>
                              <td className="py-2.5 px-2 whitespace-nowrap">{st.gender || '?'}</td>
                              <td className="py-2.5 px-2.5 font-mono whitespace-nowrap">
                                {st.dob || st.birthYear}
                              </td>
                              <td className="py-2.5 px-2 text-center font-mono font-semibold">
                                {computeRealTimeAge(st.dob, st.birthYear)}
                              </td>
                              <td className="py-2.5 px-2.5 font-mono whitespace-nowrap">
                                {st.parentPhone || '?'}
                              </td>
                              <td className="py-2.5 px-2.5 whitespace-nowrap">
                                {st.firstEc || '?'}
                              </td>
                              <td className="py-2.5 px-2.5 whitespace-nowrap">
                                {st.type === 'Học bổng' ? (
                                  <span className="px-2 py-0.5 rounded bg-amber-300 text-amber-950 font-bold text-[10px]">
                                    Học viên 1 tháng ({st.scholarshipRemaining ?? st.scholarshipLessons ?? 12}b)
                                  </span>
                                ) : st.type === 'Trial' ? (
                                  <span
                                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                      isExpiredTrial
                                        ? 'bg-slate-300 text-slate-700'
                                        : 'bg-sky-100 text-sky-900'
                                    }`}
                                  >
                                    Trial ({st.trialDate || '—'})
                                  </span>
                                ) : (
                                  <span className="text-[11px] font-medium text-emerald-700">
                                    Chính thức
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-[var(--oe-muted)]">
                  Tài khoản hiện tại không có quyền xem bảng học viên ở Mục A.
                </div>
              )}
            </>
          )}
        </div>

        {/* Right 1/4: Stopped Students 7-Day Countdown Table */}
        <div className="xl:col-span-3 oe-surface p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
            <h3 className="text-xs font-bold flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-600" />
              Đã dừng học (Đếm ngược 7 ngày)
            </h3>
            <span className="font-mono text-xs font-bold text-amber-600">
              {classesFile.stoppedStudents.length}
            </span>
          </div>

          {classesFile.stoppedStudents.length === 0 ? (
            <p className="text-xs text-[var(--oe-muted)] py-4 text-center">
              Không có học viên nào đang chờ lưu trữ.
            </p>
          ) : (
            <div className="space-y-2.5">
              {classesFile.stoppedStudents.map((item) => {
                const left = daysRemaining(item.expiresAt);
                return (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-lg border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">{item.student.fullName}</span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[10px] font-bold">
                        Còn {left} ngày
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--oe-muted)] font-mono">
                      Lớp: {item.fromClassCode} · Dừng: {item.stoppedAt}
                    </p>
                    <p className="text-[11px] text-[var(--oe-muted)]">{item.reason}</p>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => handleRestoreStopped(item.id)}
                        className="mt-1 text-[11px] font-semibold text-[var(--oe-accent)] hover:underline"
                      >
                        Khôi phục về lớp cũ
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ==================== CREATE / EDIT CLASS MODAL ==================== */}
      {showClassModal && (
        <ClassFormModal
          open={showClassModal}
          editingClass={editingClass}
          cmStaff={cmStaff}
          taStaff={taStaff}
          fetStaff={fetStaff}
          onClose={() => {
            setShowClassModal(false);
            setEditingClass(null);
          }}
          onSave={handleSaveClassModal}
        />
      )}

      {/* ==================== ADMIN UNLOCK LEVEL-UP MODAL ==================== */}
      {unlockTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAdminUnlock}
            className="oe-surface w-full max-w-md p-5 space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <h3 className="text-sm font-bold flex items-center gap-1.5 text-red-600">
                <Unlock className="w-4 h-4" />
                Mở khóa mã lớp — {unlockTarget.code}
              </h3>
              <button type="button" onClick={() => setUnlockTarget(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[var(--oe-muted)]">
              Lớp đã hoàn thành chu kỳ ({unlockTarget.totalLessons} buổi). Nhập Tên lớp mới và Mã
              lớp hệ thống mới để mở khóa thư mục lớp này:
            </p>
            <div>
              <label className="block font-semibold mb-1">Tên lớp mới (XH_...)</label>
              <input
                type="text"
                required
                value={unlockNewCode}
                onChange={(e) => setUnlockNewCode(e.target.value)}
                placeholder="VD: XH_KIDS3_5A"
                className="w-full px-3 py-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Mã lớp hệ thống mới *</label>
              <input
                type="text"
                required
                value={unlockNewSystemCode}
                onChange={(e) => setUnlockNewSystemCode(e.target.value)}
                placeholder="VD: XH-289012"
                className="w-full px-3 py-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setUnlockTarget(null)}
                className="px-3 py-1.5 rounded border border-[var(--oe-border)]"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 font-semibold bg-red-600 text-white rounded hover:bg-red-700"
              >
                Mở khóa lớp
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== ADD STUDENT MODAL ==================== */}
      {showAddStudent && activeClass && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddStudent}
            className="oe-surface w-full max-w-lg p-5 space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <h3 className="text-sm font-bold">Thêm học viên vào {activeClass.code}</h3>
              <button type="button" onClick={() => setShowAddStudent(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Mã học viên</label>
                <input
                  type="text"
                  value={stCode}
                  onChange={(e) => setStCode(e.target.value)}
                  placeholder="Tự sinh nếu để trống"
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Họ và tên *</label>
                <input
                  type="text"
                  required
                  value={stName}
                  onChange={(e) => setStName(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">English name</label>
                <input
                  type="text"
                  value={stEngName}
                  onChange={(e) => setStEngName(e.target.value)}
                  placeholder="VD: Anna"
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Giới tính</label>
                  <select
                    value={stGender || ''}
                    onChange={(e) => setStGender(e.target.value as ClassStudent['gender'])}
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
                    value={stDob}
                    onChange={(e) => setStDob(e.target.value)}
                    className="w-full px-1.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">SĐT 1</label>
                <input
                  type="text"
                  value={stPhone}
                  onChange={(e) => setStPhone(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">SĐT 2</label>
                <input
                  type="text"
                  value={stPhone2}
                  onChange={(e) => setStPhone2(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Tên phụ huynh</label>
                <input
                  type="text"
                  value={stParent}
                  onChange={(e) => setStParent(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">First EC</label>
                <input
                  type="text"
                  value={stEc}
                  onChange={(e) => setStEc(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                />
              </div>
              <div className="col-span-2 grid grid-cols-2 gap-3 pt-1 border-t border-[var(--oe-border)]">
                <div>
                  <label className="block font-semibold mb-1">Phân loại học viên</label>
                  <select
                    value={stType}
                    onChange={(e) => setStType(e.target.value as StudentEnrollmentType)}
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
                  >
                    <option value="Chính thức">Chính thức (có STT)</option>
                    <option value="Trial">Trial (1 buổi học thử)</option>
                    <option value="Học bổng">Học bổng — Học viên 1 tháng (1–24 buổi)</option>
                  </select>
                </div>
                {stType === 'Trial' && (
                  <div>
                    <label className="block font-semibold mb-1">Ngày buổi học thử *</label>
                    <input
                      type="date"
                      required
                      value={stTrialDate}
                      onChange={(e) => setStTrialDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                    />
                  </div>
                )}
                {stType === 'Học bổng' && (
                  <div>
                    <label className="block font-semibold mb-1">Số buổi học bổng (1–24)</label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={stScholarLessons}
                      onChange={(e) => setStScholarLessons(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddStudent(false)}
                className="px-3.5 py-1.5 rounded border border-[var(--oe-border)]"
              >
                Hủy
              </button>
              <button type="submit" className="px-4 py-1.5 font-semibold oe-accent-btn">
                Lưu học viên
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ==================== STUDENT SUMMARY & FULL PROFILE MODAL ==================== */}
      {profileStudent && activeClass && (
        <StudentProfileModal
          key={profileStudent.id}
          student={profileStudent}
          activeClass={activeClass}
          remarks={allRemarksList}
          canEdit={canEdit && !activeClass.lockedForLevelUp}
          canOpenCare={can('K', 'view') && Boolean(onJumpToModule)}
          canOpenRemarks={can('L', 'view') && Boolean(onJumpToModule)}
          onClose={() => setProfileStudentId(null)}
          onSaveProfile={handleSaveStudentProfile}
          onJumpCare={(cid, sid) => onJumpToModule?.('K', { classId: cid, studentId: sid })}
          onJumpRemarks={(cid, sid) => onJumpToModule?.('L', { classId: cid, studentId: sid })}
        />
      )}

      {/* ==================== DUPLICATE STUDENT CONFLICT MODAL ==================== */}
      <DuplicateConflictModal
        conflict={activeConflict}
        remainingCount={conflictQueue.length}
        targetClassCode={activeClass?.code || ''}
        onTransferAndMerge={handleResolveConflictTransfer}
        onSkipAndAddNew={handleResolveConflictAddNew}
        onCancelAll={() => setConflictQueue([])}
      />

      {/* ==================== BULK TRANSFER MODAL ==================== */}
      {showBulkTransfer && activeClass && (
        <BulkTransferModal
          students={selectedStudents}
          sourceClass={activeClass}
          allClasses={classesFile.classes}
          onClose={() => setShowBulkTransfer(false)}
          onCopied={() => notify('success', 'Đã sao chép bản tin đề xuất chuyển lớp!')}
          onConfirm={(destClassId, transferDate) => {
            executeTransferStudents(selectedStudents, activeClass, destClassId, transferDate);
            const dest = classesFile.classes.find((c) => c.id === destClassId);
            notify(
              'success',
              `Đã chuyển ${selectedStudents.length} HV sang ${dest?.code || 'lớp mới'} kèm toàn bộ hồ sơ.`,
            );
            setCheckedStudentIds([]);
            setShowBulkTransfer(false);
          }}
        />
      )}

      {/* ==================== BULK STOP STUDENT MODAL ==================== */}
      {showBulkStop && activeClass && (
        <BulkStopModal
          students={selectedStudents}
          classCode={activeClass.code}
          onClose={() => setShowBulkStop(false)}
          onConfirm={handleConfirmBulkStop}
        />
      )}

      {/* ==================== BULK DELETE STUDENT MODAL ==================== */}
      {showBulkDelete && activeClass && (
        <BulkDeleteModal
          students={selectedStudents}
          classCode={activeClass.code}
          onClose={() => setShowBulkDelete(false)}
          onConfirm={handleConfirmBulkDelete}
        />
      )}
    </div>
  );
}
