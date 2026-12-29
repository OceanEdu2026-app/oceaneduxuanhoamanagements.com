import {
  ALL_MODULES,
  TEXTBOOK_CATALOG,
  createDefaultPermissions,
  createInitialSeedFiles,
} from './seedOceanData';
import type {
  AccountRole,
  ArchivedStudentRecord,
  AttendanceCode,
  AttendanceRecordMap,
  BookPaymentStatus,
  CareTag,
  ClassProgram,
  ClassSessionSlot,
  ClassStudent,
  ExamScoreRow,
  ExamSession,
  ExamShift,
  ModuleId,
  OceanClass,
  OceanClassesFile,
  OceanDataFile,
  OceanRemarksFile,
  RemarkLabel,
  RolePermissionMatrix,
  SessionOverride,
  SoaScheduleItem,
  SoaType,
  StaffBulletin,
  StaffProfile,
  StaffTitle,
  StudentBookProfile,
  StudentCareMonthRecord,
  StudentLevelBookEntry,
  StudentRemarkEntry,
  SystemChangeLog,
  TeacherMonthlyMeta,
  UserAccount,
  WarehouseDiscrepancy,
} from './types';

export const REAL_OCEAN_ASSETS = {
  classes: '/assets/aistudio/ocean-edu-classes_59c21bed.json',
  data: '/assets/aistudio/ocean-edu-data_1452c68c.json',
  remarks: '/assets/aistudio/ocean-edu-remarks_5ac6e56b.json',
} as const;

export const REAL_DATASET_TAG = '2026-12-14T14:09:04.963Z-v1.2';

interface RawScheduleSlot {
  dow?: number;
  start?: string;
  end?: string;
  fet?: string;
}

interface RawSessionChange {
  id?: string;
  action?: string;
  from?: string;
  date?: string;
  start?: string;
  end?: string;
  reason?: string;
  at?: string;
}

interface RawScheduleRevision {
  from?: string;
  slots?: RawScheduleSlot[];
}

interface RawLevelHistoryItem {
  gradeId?: string;
  number?: number | string;
  from?: string;
  to?: string | null;
  name?: string;
}

interface RawRemarkItem {
  id?: string;
  sessionKey?: string;
  sessionLabel?: string;
  text?: string;
  at?: string;
  by?: string;
  tag?: string;
}

interface RawCurriculumBook {
  status?: string;
  statusAt?: string;
  paidMonth?: string;
  orderHold?: {
    mode?: string;
    targetName?: string;
  };
}

interface RawCurriculumEntry {
  bookStatus?: string;
  bookStatusAt?: string;
  books?: RawCurriculumBook[];
  pecMode?: string;
  pecUser?: string;
  pecPass?: string;
}

interface RawCareDay {
  status?: string;
  note?: string;
  at?: string;
}

interface RawStudent {
  id: string;
  code?: string;
  name?: string;
  englishName?: string;
  gender?: string;
  dob?: string;
  phone?: string;
  phone2?: string;
  parentName?: string;
  ec?: string;
  status?: string;
  enroll?: string;
  scholarshipLessons?: number;
  joinedAt?: string;
  notes?: unknown[];
  transfers?: { from?: string; to?: string; at?: string; note?: string }[];
  transferNote?: string | null;
  trialOn?: string;
  trialStart?: string;
  photo?: string;
  homework?: Record<string, string>;
  curriculum?: Record<string, RawCurriculumEntry>;
  bookStatus?: string;
  pecMode?: string;
  pecUser?: string;
  pecPass?: string;
  remarks?: RawRemarkItem[];
  care?: Record<string, Record<string, RawCareDay>>;
}

interface RawClass {
  id: string;
  kind?: string;
  number?: number | string;
  gradeId?: string;
  schedule?: RawScheduleSlot[];
  fet?: string;
  cm?: string;
  ta?: string;
  createdAt?: string;
  cycleStart?: string;
  completed?: boolean;
  codeHold?: boolean;
  levelHistory?: RawLevelHistoryItem[];
  students?: RawStudent[];
  sessionChanges?: RawSessionChange[];
  scheduleRevisions?: RawScheduleRevision[];
  homeTrack?: string;
  customName?: string;
  customLevel?: string;
  updatedAt?: string;
  classCode?: string;
}

interface RawArchiveItem {
  id: string;
  code?: string;
  name?: string;
  englishName?: string;
  dob?: string;
  phone?: string;
  parentName?: string;
  ec?: string;
  enroll?: string;
  joinedAt?: string;
  lastClassName?: string;
  track?: string;
  reason?: string;
  archivedAt?: string;
  expiredAt?: string;
}

interface RawExamStudent {
  studentId?: string;
  name?: string;
  englishName?: string;
  code?: string;
  score?: string;
  review?: string;
  extra?: boolean;
  absent?: boolean;
}

interface RawExamEntry {
  classId?: string;
  className?: string;
  slotDow?: number;
  slotStart?: string;
  slotEnd?: string;
  examDate?: string;
  examDates?: string[];
  students?: RawExamStudent[];
}

interface RawExam {
  id: string;
  name?: string;
  type?: string;
  ageFrom?: string;
  ageTo?: string;
  createdAt?: string;
  entries?: RawExamEntry[];
}

interface RawPersonnel {
  id: string;
  name?: string;
  code?: string;
  position?: string;
  dob?: string;
  gender?: string;
}

interface RawSoaSlot {
  id: string;
  fet?: string;
  type?: string;
  date?: string;
  start?: string;
  end?: string;
  note?: string;
}

interface RawStaffBookItem {
  code?: string;
  soa?: Record<string, string | number>;
}

export interface RawOceanClassesFile {
  kind?: string;
  savedAt?: string;
  classes?: RawClass[];
  archive?: RawArchiveItem[];
  exams?: RawExam[];
  staffBook?: Record<string, RawStaffBookItem>;
  personnel?: RawPersonnel[];
  soaSlots?: RawSoaSlot[];
}

interface RawAnnouncement {
  id: string;
  at?: string;
  month?: string;
  text?: string;
  kind?: string;
  author?: string;
  images?: string[];
}

interface RawAccount {
  id: string;
  username?: string;
  password?: string;
  name?: string;
  role?: string;
}

export interface RawOceanDataFile {
  settings?: {
    theme?: string;
    title?: string;
    savedAt?: string;
    scriptUrl?: string;
    bookGap?: Record<string, number>;
    roleAccess?: Record<
      string,
      Record<string, { view?: boolean; export?: boolean; data?: boolean; edit?: boolean }>
    >;
  };
  announcements?: RawAnnouncement[];
  accounts?: RawAccount[];
  classes?: RawClass[];
  archive?: RawArchiveItem[];
  exams?: RawExam[];
  staffBook?: Record<string, RawStaffBookItem>;
  personnel?: RawPersonnel[];
  soaSlots?: RawSoaSlot[];
}

export interface RawOceanRemarksFile {
  kind?: string;
  savedAt?: string;
  students?: Record<string, { remarks?: RawRemarkItem[]; remarkAt?: string }>;
  archive?: Record<string, { remarks?: RawRemarkItem[]; remarkAt?: string }>;
}

const VALID_STAFF_TITLES = new Set<StaffTitle>([
  'CM',
  'EC',
  'FET',
  'BM',
  'BAM',
  'FBM',
  'TTL',
  'ATL',
  'BSA',
]);

function mapDow(dow?: number): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  if (dow === 0) return 7;
  if (dow && dow >= 1 && dow <= 6) return dow as 1 | 2 | 3 | 4 | 5 | 6;
  return 1;
}

function getIsoDowFromDate(dateStr: string): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return 1;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return mapDow(d.getDay());
}

function parseGradeId(
  gradeId?: string,
  homeTrack?: string,
): { program: ClassProgram; level: string; totalLessons: number } {
  const g = (gradeId || '').toLowerCase().trim();
  const trackUpper = (homeTrack || '').toUpperCase().trim();

  if (g.startsWith('pre-kindy-')) {
    const suf = g.replace('pre-kindy-', '').toUpperCase();
    return { program: 'KINDY', level: `Pre-${suf}`, totalLessons: 24 };
  }
  if (g.startsWith('kindy-')) {
    return { program: 'KINDY', level: g.replace('kindy-', '').toUpperCase(), totalLessons: 24 };
  }
  if (g.startsWith('pre-kids-')) {
    const suf = g.replace('pre-kids-', '').toUpperCase();
    return { program: 'KIDS', level: `Pre-${suf}`, totalLessons: 24 };
  }
  if (g.startsWith('kids-')) {
    return { program: 'KIDS', level: g.replace('kids-', '').toUpperCase(), totalLessons: 24 };
  }
  if (g.startsWith('teens-')) {
    return { program: 'TEENS', level: g.replace('teens-', '').toUpperCase(), totalLessons: 36 };
  }
  if (g === 'pre-ielts') {
    return {
      program: trackUpper === 'TEENS' ? 'TEENS' : 'IELTS',
      level: 'PRE',
      totalLessons: 36,
    };
  }
  if (g.startsWith('ielts-')) {
    const numRaw = g.replace('ielts-', '');
    const formatted =
      numRaw.length === 2 && /^\d+$/.test(numRaw) ? `${numRaw[0]}.${numRaw[1]}` : numRaw.toUpperCase();
    return {
      program: trackUpper === 'TEENS' ? 'TEENS' : 'IELTS',
      level: formatted,
      totalLessons: 36,
    };
  }

  if (trackUpper === 'KINDY') return { program: 'KINDY', level: '1A', totalLessons: 24 };
  if (trackUpper === 'KIDS') return { program: 'KIDS', level: '1A', totalLessons: 24 };
  if (trackUpper === 'TEENS') return { program: 'TEENS', level: '1A', totalLessons: 36 };
  if (trackUpper === 'IELTS') return { program: 'IELTS', level: '4.0', totalLessons: 36 };
  return { program: 'Custom', level: 'PRE', totalLessons: 24 };
}

function parseBirthYear(dob?: string): number {
  if (!dob) return 2017;
  const match = dob.match(/(19|20)\d{2}/);
  return match ? Number(match[0]) : 2017;
}

function cleanStr(val?: string | null, fallback = ''): string {
  const s = (val || '').trim();
  if (!s || s === '?' || s === '-') return fallback;
  return s;
}

function mapEnrollType(enroll?: string): ClassStudent['type'] {
  if (enroll === 'trial') return 'Trial';
  if (enroll === 'scholarship') return 'Học bổng';
  return 'Chính thức';
}

export function mapLegacyRemarkTag(tag?: string): RemarkLabel {
  switch ((tag || '').toLowerCase()) {
    case 'finished':
      return 'Homework finished';
    case 'incomplete':
      return 'Unfinished đỏ';
    case 'redo':
      return 'Unfinished xanh';
    case 'issue':
      return 'Issue';
    case 'test':
      return 'Test cam';
    case 'absent':
      return 'Absent';
    default:
      return 'Uncategorized';
  }
}

function mapHomeworkVal(val?: string): AttendanceCode {
  switch ((val || '').toLowerCase()) {
    case 'done':
      return 'DONE';
    case 'applied':
      return 'APPLIED';
    case 'test':
      return 'TEST';
    case 'miss':
      return 'MISS';
    case 'absent':
      return 'ABSENT';
    case 'none':
      return 'NONE';
    case 'moved':
      return 'MOVED';
    default:
      return 'Unavailable';
  }
}

function mapRemarkLabelToAttendance(label: RemarkLabel): AttendanceCode | null {
  switch (label) {
    case 'Homework finished':
      return 'DONE';
    case 'Test cam':
      return 'TEST';
    case 'Unfinished xanh':
      return 'MISS';
    case 'Absent':
      return 'ABSENT';
    case 'Issue':
    case 'Unfinished đỏ':
    case 'Uncategorized':
    default:
      return null;
  }
}

function mapBookStatus(status?: string, paidMonth?: string, currentMonth = '2026-12'): BookPaymentStatus {
  switch (status) {
    case 'issued-paid':
      if (paidMonth && paidMonth < currentMonth) return 'Đã đóng ở tháng trước';
      return 'Đã phát và đóng';
    case 'issued-unpaid':
      return 'Đã phát - Chưa thanh toán';
    case 'closed-unissued':
      return 'Đã đóng, chưa phát';
    case 'already-have':
      return 'Đã có';
    case 'not-bought':
    default:
      return 'Chưa mua';
  }
}

function estimateCompletedLessons(
  cycleStart: string | undefined,
  totalLessons: number,
  sessionsPerWeek: number,
  codeHold?: boolean,
  refIso = '2026-12-14',
): number {
  if (codeHold) return totalLessons;
  if (!cycleStart) return Math.min(8, totalLessons);
  const startMs = Date.parse(cycleStart);
  const refMs = Date.parse(refIso);
  if (Number.isNaN(startMs) || Number.isNaN(refMs) || refMs <= startMs) return 1;
  const weeks = (refMs - startMs) / (7 * 24 * 3600 * 1000);
  const perWeek = Math.max(1, sessionsPerWeek || 2);
  return Math.max(1, Math.min(totalLessons, Math.round(weeks * perWeek)));
}

function computeHoursDiff(start?: string, end?: string): number {
  if (!start || !end) return 1;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 1;
  const mins = eh * 60 + em - (sh * 60 + sm);
  return mins > 0 ? Math.round((mins / 60) * 100) / 100 : 1;
}

function inferShift(startTime?: string): ExamShift {
  const hour = Number((startTime || '09:00').split(':')[0]);
  if (hour < 11) return 'Sáng';
  if (hour < 14) return 'Trưa';
  if (hour < 17) return 'Chiều';
  return 'Tối';
}

function estimateSessionNumInMonth(dateStr: string): number {
  const day = Number(dateStr.slice(8, 10));
  if (Number.isNaN(day) || day < 1) return 1;
  return Math.max(1, Math.min(12, Math.ceil(day / 3)));
}

function findCatalogBook(program: ClassProgram, level: string) {
  const exact = TEXTBOOK_CATALOG.find(
    (b) => b.program === program && b.level.toUpperCase() === level.toUpperCase(),
  );
  if (exact) return exact;
  return (
    TEXTBOOK_CATALOG.find((b) => b.program === program) || {
      levelKey: `${program}_${level}`,
      program,
      level,
      bookTitle: `${program} ${level}`,
      unitPrice: 320000,
    }
  );
}

function mapLegacyRoleAccess(
  rawRoleAccess?: RawOceanDataFile['settings'] extends infer S
    ? S extends { roleAccess?: infer R }
      ? R
      : never
    : never,
): RolePermissionMatrix {
  const defaults = createDefaultPermissions();
  if (!rawRoleAccess) return defaults;

  const keyToModule: Record<string, ModuleId> = {
    classes: 'A',
    schedule: 'B',
    homework: 'C',
    feed: 'D',
    archive: 'E',
    curriculum: 'F',
    exam: 'G',
    staff: 'H',
    dictionary: 'I',
    personnel: 'J',
    care: 'K',
    remarks: 'L',
  };

  const roleMap: [string, Exclude<AccountRole, 'Admin'>][] = [
    ['commenter', 'Commenter'],
    ['guest', 'Guest'],
    ['bsa', 'BSA'],
  ];

  for (const [rawRole, targetRole] of roleMap) {
    const src = rawRoleAccess[rawRole];
    if (!src) continue;
    for (const [rawKey, modId] of Object.entries(keyToModule)) {
      const flag = src[rawKey];
      if (!flag) continue;
      defaults[targetRole][modId] = {
        view: Boolean(flag.view),
        exportPrint: Boolean(flag.export),
        viewTable: Boolean(flag.data),
        editTable: Boolean(flag.edit),
      };
    }
  }

  // Ensure all 12 modules exist
  for (const m of ALL_MODULES) {
    if (!defaults.Commenter[m.id]) {
      defaults.Commenter[m.id] = { view: true, exportPrint: true, viewTable: true, editTable: false };
    }
  }
  return defaults;
}

function classifyAnnouncementCategory(text: string): SystemChangeLog['category'] {
  const t = text.toLowerCase();
  if (t.includes('lên trình') || t.includes('lên cấp') || t.includes('khóa lớp')) return 'Lên cấp';
  if (t.includes('chuyển lớp') || t.includes('chuyển từ')) return 'Chuyển lớp';
  if (t.includes('dừng học') || t.includes('outdated') || t.includes('lưu trữ')) return 'Dừng học';
  if (t.includes('đổi lịch') || t.includes('nghỉ lễ') || t.includes('học bù') || t.includes('dời buổi')) {
    return 'Nghỉ lễ / Đổi buổi';
  }
  return 'Hệ thống';
}

function mapArchiveReason(reason?: string): ArchivedStudentRecord['reason'] {
  const r = (reason || '').toLowerCase();
  if (r.includes('trial') || r.includes('học thử')) return 'Hết hạn Trial';
  if (r.includes('học bổng') || r.includes('scholarship')) return 'Hết Học bổng';
  if (r.includes('dừng') || r.includes('stop')) return 'Dừng học (hết 7 ngày)';
  return 'Outdated';
}

function mapProgramFromTrack(track?: string, className?: string): ClassProgram {
  const combined = `${track || ''} ${className || ''}`.toUpperCase();
  if (combined.includes('KINDY')) return 'KINDY';
  if (combined.includes('KIDS')) return 'KIDS';
  if (combined.includes('TEENS')) return 'TEENS';
  if (combined.includes('IELTS')) return 'IELTS';
  return 'Custom';
}

function buildStudentNotes(st: RawStudent): string {
  const parts: string[] = [];
  const ec = cleanStr(st.ec);
  if (ec) parts.push(`EC: ${ec}`);
  if (st.transferNote) parts.push(st.transferNote);
  if (Array.isArray(st.notes) && st.notes.length > 0) {
    for (const n of st.notes) {
      if (typeof n === 'string' && n.trim()) parts.push(n.trim());
      else if (n && typeof n === 'object' && 'text' in n && typeof (n as { text?: unknown }).text === 'string') {
        parts.push(String((n as { text: string }).text).trim());
      }
    }
  }
  return parts.join(' · ');
}

export function isLegacyClassesJson(obj: Record<string, unknown>): boolean {
  return (
    obj.kind === 'ocean-edu-classes' ||
    (Array.isArray(obj.classes) &&
      !('stoppedStudents' in obj) &&
      (obj.classes.length === 0 ||
        typeof (obj.classes[0] as Record<string, unknown>)?.gradeId === 'string'))
  );
}

export function isLegacyDataJson(obj: Record<string, unknown>): boolean {
  return Boolean(
    obj.settings &&
      typeof obj.settings === 'object' &&
      'roleAccess' in (obj.settings as Record<string, unknown>),
  );
}

export function isLegacyRemarksJson(obj: Record<string, unknown>): boolean {
  return obj.kind === 'ocean-edu-remarks' || ('students' in obj && !('attendance' in obj));
}

export function convertLegacyRemarksIntoFile(
  rawRemarks: RawOceanRemarksFile,
  classes: OceanClass[],
  existingRemarksFile?: OceanRemarksFile,
): OceanRemarksFile {
  const studentToClass = new Map<string, string>();
  for (const cls of classes) {
    for (const st of cls.students) {
      studentToClass.set(st.id, cls.id);
    }
  }

  const remarks: Record<string, StudentRemarkEntry> = existingRemarksFile
    ? { ...existingRemarksFile.remarks }
    : {};
  const attendance: AttendanceRecordMap = existingRemarksFile
    ? { ...existingRemarksFile.attendance }
    : {};

  const studentMap = rawRemarks.students || {};
  for (const [studentId, entry] of Object.entries(studentMap)) {
    const classId = studentToClass.get(studentId);
    if (!classId || !Array.isArray(entry?.remarks)) continue;

    for (const r of entry.remarks) {
      const date = (r.sessionKey || r.at || '2026-12-14').slice(0, 10);
      const label = mapLegacyRemarkTag(r.tag);
      const sessionNum = estimateSessionNumInMonth(date);
      const key = `${classId}__${date}__${studentId}`;
      remarks[key] = {
        id: r.id || `rmk_${studentId}_${date}`,
        classId,
        studentId,
        date,
        sessionNum,
        label,
        contentHtml: (r.text || '').replace(/\r?\n/g, '<br>'),
        author: r.by || 'Admin Quang Đức',
        updatedAt: (r.at || date).slice(0, 10),
      };

      const attCode = mapRemarkLabelToAttendance(label);
      if (attCode) {
        const monthKey = date.slice(0, 7);
        const attKey = `${classId}__${monthKey}__${studentId}__${sessionNum}`;
        if (!attendance[attKey]) {
          attendance[attKey] = attCode;
        }
      }
    }
  }

  return {
    version: '1.1',
    updatedAt: rawRemarks.savedAt ? Date.parse(rawRemarks.savedAt) || Date.now() : Date.now(),
    attendance,
    remarks,
  };
}

export function convertLegacyBundle(params: {
  rawClasses?: RawOceanClassesFile | null;
  rawData?: RawOceanDataFile | null;
  rawRemarks?: RawOceanRemarksFile | null;
}): {
  dataFile: OceanDataFile;
  classesFile: OceanClassesFile;
  remarksFile: OceanRemarksFile;
} {
  const fallback = createInitialSeedFiles();
  const rawClasses = params.rawClasses || {};
  const rawData = params.rawData || {};
  const rawRemarks = params.rawRemarks || {};

  const savedTs =
    Date.parse(rawClasses.savedAt || rawData.settings?.savedAt || REAL_DATASET_TAG) || Date.now();
  const refMonth = (rawClasses.savedAt || REAL_DATASET_TAG).slice(0, 7) || '2026-12';

  const sourceClasses =
    Array.isArray(rawClasses.classes) && rawClasses.classes.length > 0
      ? rawClasses.classes
      : Array.isArray(rawData.classes) && rawData.classes.length > 0
        ? rawData.classes
        : [];

  const bookRecords: Record<string, StudentBookProfile> = {};
  const careRecords: Record<string, StudentCareMonthRecord> = {};
  const attendance: AttendanceRecordMap = {};
  const remarks: Record<string, StudentRemarkEntry> = {};

  const classById = new Map<string, OceanClass>();

  const classes: OceanClass[] = sourceClasses.map((rc) => {
    const parsedGrade = parseGradeId(rc.gradeId, rc.homeTrack);
    const latestHist =
      Array.isArray(rc.levelHistory) && rc.levelHistory.length > 0
        ? rc.levelHistory[rc.levelHistory.length - 1]
        : null;
    const prevHist =
      Array.isArray(rc.levelHistory) && rc.levelHistory.length > 1
        ? rc.levelHistory[rc.levelHistory.length - 2]
        : null;

    const code =
      latestHist?.name ||
      rc.customName ||
      `XH_${parsedGrade.program}${rc.number || ''}_${parsedGrade.level}`;

    const sessions: ClassSessionSlot[] = (rc.schedule || []).map((slot, idx) => ({
      id: `sl_${rc.id}_${idx + 1}`,
      dayOfWeek: mapDow(slot.dow),
      startTime: slot.start || '17:30',
      endTime: slot.end || '19:30',
      fetName: cleanStr(slot.fet, cleanStr(rc.fet, 'Chưa gán FET')),
    }));

    const sessionOverrides: SessionOverride[] = (rc.sessionChanges || []).map((sc, idx) => {
      const [origDate, origTime] = (sc.from || '').split('|');
      const matchedSlot =
        sessions.find((s) => s.startTime === origTime) || sessions[0];
      return {
        id: sc.id || `ovr_${rc.id}_${idx + 1}`,
        originalDate: origDate || '2026-11-24',
        slotId: matchedSlot?.id || `sl_${rc.id}_1`,
        mode: sc.action === 'custom' ? 'custom_makeup' : 'push_end',
        makeupDate: sc.action === 'custom' ? sc.date : undefined,
        makeupTime:
          sc.action === 'custom' && sc.start
            ? `${sc.start}${sc.end ? ` - ${sc.end}` : ''}`
            : undefined,
        reason: sc.reason || (sc.action === 'defer' ? 'Nghỉ lễ / Dời buổi' : 'Đổi lịch học bù'),
        createdAt: (sc.at || REAL_DATASET_TAG).slice(0, 10),
      };
    });

    // Extract FET change revision if available
    let teacherChangeDate: string | undefined;
    let previousFet: string | undefined;
    if (Array.isArray(rc.scheduleRevisions) && rc.scheduleRevisions.length >= 2) {
      const prevRev = rc.scheduleRevisions[rc.scheduleRevisions.length - 2];
      const currRev = rc.scheduleRevisions[rc.scheduleRevisions.length - 1];
      const oldFet = prevRev?.slots?.[0]?.fet;
      const newFet = currRev?.slots?.[0]?.fet;
      if (oldFet && newFet && oldFet !== newFet) {
        teacherChangeDate = currRev.from;
        previousFet = oldFet;
      }
    }

    const students: ClassStudent[] = (rc.students || []).map((st) => {
      // Extract student books
      if (st.curriculum && Object.keys(st.curriculum).length > 0) {
        const levels: StudentLevelBookEntry[] = Object.entries(st.curriculum)
          .slice(-4)
          .map(([currKey, currVal]) => {
            const [rawGid] = currKey.split('|');
            const gInfo = parseGradeId(rawGid, rc.homeTrack);
            const cat = findCatalogBook(gInfo.program, gInfo.level);
            const firstBook = currVal.books?.[0];
            const rawStatus = currVal.bookStatus || firstBook?.status || st.bookStatus;
            const paidMonth = firstBook?.paidMonth;
            const statusMonth = (paidMonth || currVal.bookStatusAt || refMonth).slice(0, 7);

            const holdBook = currVal.books?.find((b) => b.orderHold?.mode);
            const actionFlag = holdBook?.orderHold?.mode
              ? ('Lên tạm đơn / +1 từ' as const)
              : ('None' as const);

            const noteParts: string[] = [];
            if (paidMonth) noteParts.push(`Đóng tháng ${paidMonth}`);
            if (holdBook?.orderHold?.targetName) {
              noteParts.push(`Đơn ghép: ${holdBook.orderHold.targetName}`);
            }
            if (currVal.pecUser) {
              noteParts.push(
                `PEC: ${currVal.pecUser}${currVal.pecPass ? ` / ${currVal.pecPass}` : ''}`,
              );
            }

            return {
              level: gInfo.level,
              bookTitle: cat.bookTitle,
              unitPrice: cat.unitPrice,
              status: mapBookStatus(rawStatus, paidMonth, refMonth),
              onPec: Boolean(currVal.pecUser || currVal.pecMode === 'on' || st.pecUser),
              actionFlag,
              month: statusMonth,
              note: noteParts.join(' · '),
            };
          });

        bookRecords[st.id] = {
          studentId: st.id,
          classId: rc.id,
          levels,
        };
      }

      // Extract student homework -> attendance
      if (st.homework && Object.keys(st.homework).length > 0) {
        const monthBuckets: Record<string, [string, string][]> = {};
        for (const [sessKey, hwVal] of Object.entries(st.homework)) {
          const datePart = sessKey.slice(0, 10);
          const mKey = datePart.slice(0, 7);
          if (!monthBuckets[mKey]) monthBuckets[mKey] = [];
          monthBuckets[mKey].push([datePart, hwVal]);
        }
        for (const [mKey, pairs] of Object.entries(monthBuckets)) {
          pairs.sort((a, b) => a[0].localeCompare(b[0]));
          pairs.forEach(([datePart, hwVal]) => {
            const sessionNum = estimateSessionNumInMonth(datePart);
            attendance[`${rc.id}__${mKey}__${st.id}__${sessionNum}`] = mapHomeworkVal(hwVal);
          });
        }
      }

      // Extract student care records
      if (st.care && Object.keys(st.care).length > 0) {
        for (const [mKey, dayMap] of Object.entries(st.care)) {
          if (!dayMap || typeof dayMap !== 'object') continue;
          const weeks: StudentCareMonthRecord['weeks'] = {
            1: { tags: [], note: '', updatedBy: '', updatedAt: '' },
            2: { tags: [], note: '', updatedBy: '', updatedAt: '' },
            3: { tags: [], note: '', updatedBy: '', updatedAt: '' },
            4: { tags: [], note: '', updatedBy: '', updatedAt: '' },
            5: { tags: [], note: '', updatedBy: '', updatedAt: '' },
          };
          for (const [dateKey, info] of Object.entries(dayMap)) {
            if (!info) continue;
            const day = Number(dateKey.slice(8, 10)) || 1;
            const weekNum = Math.max(1, Math.min(5, Math.ceil(day / 7))) as 1 | 2 | 3 | 4 | 5;
            const tag: CareTag =
              info.status === 'reissue'
                ? 'Reissue'
                : info.status === 'urgent'
                  ? 'Urgent'
                  : info.status === 'video'
                    ? 'Video'
                    : 'Supported';
            const target = weeks[weekNum];
            if (!target.tags.includes(tag)) target.tags.push(tag);
            target.note = target.note
              ? `${target.note} | ${info.note || ''}`.trim()
              : info.note || '';
            target.updatedBy = cleanStr(rc.cm, 'CM');
            target.updatedAt = (info.at || dateKey).slice(0, 10);
          }
          careRecords[`${st.id}__${mKey}`] = {
            studentId: st.id,
            classId: rc.id,
            month: mKey,
            weeks,
          };
        }
      }

      // Extract embedded student remarks
      if (Array.isArray(st.remarks)) {
        for (const r of st.remarks) {
          const date = (r.sessionKey || r.at || '2026-12-14').slice(0, 10);
          const label = mapLegacyRemarkTag(r.tag);
          const sessionNum = estimateSessionNumInMonth(date);
          const key = `${rc.id}__${date}__${st.id}`;
          remarks[key] = {
            id: r.id || `rmk_${st.id}_${date}`,
            classId: rc.id,
            studentId: st.id,
            date,
            sessionNum,
            label,
            contentHtml: (r.text || '').replace(/\r?\n/g, '<br>'),
            author: r.by || 'Admin Quang Đức',
            updatedAt: (r.at || date).slice(0, 10),
          };
          const attCode = mapRemarkLabelToAttendance(label);
          if (attCode) {
            const mKey = date.slice(0, 7);
            const attKey = `${rc.id}__${mKey}__${st.id}__${sessionNum}`;
            if (!attendance[attKey]) attendance[attKey] = attCode;
          }
        }
      }

      const enrollType = mapEnrollType(st.enroll);
      const schLessons = Number(st.scholarshipLessons || 0);
      const rawGender = cleanStr(st.gender);
      const gender: ClassStudent['gender'] =
        rawGender === 'Nam' || rawGender === 'Nữ' ? rawGender : rawGender ? 'Khác' : '';
      const rawDob = cleanStr(st.dob);
      const dob = /^\d{4}-\d{2}-\d{2}$/.test(rawDob) ? rawDob : undefined;
      const transferHistory = Array.isArray(st.transfers)
        ? st.transfers.map((tr, ti) => ({
            id: `tr_${st.id}_${ti}`,
            fromClassCode: tr.from || '—',
            toClassCode: tr.to || code,
            date: (tr.at || '2026-11-01').slice(0, 10),
            note: tr.note || '',
          }))
        : [];

      return {
        id: st.id,
        studentCode: cleanStr(st.code, `OE-${st.id.slice(0, 6).toUpperCase()}`),
        fullName: cleanStr(st.name, 'Học viên'),
        englishName: cleanStr(st.englishName, '?'),
        gender,
        dob,
        birthYear: parseBirthYear(st.dob),
        parentName: cleanStr(st.parentName, ''),
        parentPhone: cleanStr(st.phone, '?'),
        parentPhone2: cleanStr(st.phone2, ''),
        firstEc: cleanStr(st.ec, '?'),
        photoUrl: cleanStr(st.photo, ''),
        type: enrollType,
        trialDate: enrollType === 'Trial' ? cleanStr(st.trialOn || st.trialStart, '') : undefined,
        scholarshipLessons: enrollType === 'Học bổng' ? schLessons || 12 : undefined,
        scholarshipRemaining: enrollType === 'Học bổng' ? Math.max(1, schLessons || 12) : undefined,
        joinedDate: (st.joinedAt || rc.cycleStart || '2026-10-15').slice(0, 10),
        note: buildStudentNotes(st),
        transferHistory,
      };
    });

    const mappedRevisions = Array.isArray(rc.scheduleRevisions)
      ? rc.scheduleRevisions.map((rev, rIdx) => ({
          effectiveDate: (rev.from || '2026-10-16').slice(0, 10),
          sessions: (rev.slots || []).map((slot, sIdx) => ({
            id: `rev_${rc.id}_${rIdx}_${sIdx}`,
            dayOfWeek: mapDow(slot.dow),
            startTime: slot.start || '17:30',
            endTime: slot.end || '19:30',
            fetName: cleanStr(slot.fet, '?'),
          })),
        }))
      : undefined;

    const oceanClass: OceanClass = {
      id: rc.id,
      code,
      classCode: cleanStr(rc.classCode, ''),
      classKind:
        rc.kind === 'add-in' ? 'add-in' : rc.kind === 'custom' ? 'custom' : 'starter',
      program: parsedGrade.program,
      classNumber: String(rc.number ?? ''),
      level: parsedGrade.level,
      room: cleanStr(rc.classCode, '?'),
      cmName: cleanStr(rc.cm, '?'),
      taName: cleanStr(rc.ta, '?'),
      completedLessons: estimateCompletedLessons(
        rc.cycleStart,
        parsedGrade.totalLessons,
        sessions.length,
        rc.codeHold,
      ),
      totalLessons: parsedGrade.totalLessons,
      cycleStartDate: rc.cycleStart ? rc.cycleStart.slice(0, 10) : undefined,
      previousLevelEndDate: prevHist?.to ? prevHist.to.slice(0, 10) : undefined,
      lockedForLevelUp: Boolean(rc.codeHold),
      previousLevelCode: prevHist?.name,
      teacherChangeDate,
      previousFet,
      sessions,
      scheduleRevisions: mappedRevisions,
      sessionOverrides,
      students,
      updatedAt: rc.updatedAt || rawClasses.savedAt || REAL_DATASET_TAG,
    };

    classById.set(oceanClass.id, oceanClass);
    return oceanClass;
  });

  // Merge standalone ocean-edu-remarks.json on top so latest remarks always win
  const mergedRemarksFile = convertLegacyRemarksIntoFile(rawRemarks, classes, {
    version: '1.1',
    updatedAt: savedTs,
    attendance,
    remarks,
  });

  // Archive students
  const sourceArchive =
    Array.isArray(rawClasses.archive) && rawClasses.archive.length > 0
      ? rawClasses.archive
      : Array.isArray(rawData.archive)
        ? rawData.archive
        : [];

  const archivedStudents: ArchivedStudentRecord[] = sourceArchive.map((ar) => ({
    id: `arc_${ar.id}`,
    student: {
      id: ar.id,
      studentCode: cleanStr(ar.code, '—'),
      fullName: cleanStr(ar.name, 'Học viên'),
      englishName: cleanStr(ar.englishName, '—'),
      birthYear: parseBirthYear(ar.dob),
      parentName: cleanStr(ar.parentName, 'Phụ huynh'),
      parentPhone: cleanStr(ar.phone, '—'),
      type: mapEnrollType(ar.enroll),
      joinedDate: (ar.joinedAt || '2026-08-01').slice(0, 10),
      note: cleanStr(ar.ec) ? `EC: ${cleanStr(ar.ec)}` : '',
    },
    lastClassCode: cleanStr(ar.lastClassName, '—'),
    program: mapProgramFromTrack(ar.track, ar.lastClassName),
    archivedDate: (ar.archivedAt || ar.expiredAt || '2026-10-24').slice(0, 10),
    reason: mapArchiveReason(ar.reason),
    note: cleanStr(ar.reason, 'Đã lưu trữ'),
  }));

  // Personnel
  const sourcePersonnel =
    Array.isArray(rawClasses.personnel) && rawClasses.personnel.length > 0
      ? rawClasses.personnel
      : Array.isArray(rawData.personnel)
        ? rawData.personnel
        : [];

  const staff: StaffProfile[] =
    sourcePersonnel.length > 0
      ? sourcePersonnel.map((p) => {
          const upperPos = (p.position || 'CM').toUpperCase() as StaffTitle;
          const title: StaffTitle = VALID_STAFF_TITLES.has(upperPos) ? upperPos : 'CM';
          const noteParts: string[] = [];
          if (p.gender) noteParts.push(`Giới tính: ${p.gender}`);
          if (p.dob) noteParts.push(`NS: ${p.dob}`);
          return {
            id: p.id,
            staffCode: cleanStr(p.code, '—'),
            fullName: cleanStr(p.name, 'Nhân sự'),
            title,
            phone: '—',
            email: '',
            branch: 'Ocean EDU XH',
            status: 'Active',
            note: noteParts.join(' · '),
          };
        })
      : fallback.dataFile.staff;

  // SOA entries
  const sourceSoa =
    Array.isArray(rawClasses.soaSlots) && rawClasses.soaSlots.length > 0
      ? rawClasses.soaSlots
      : Array.isArray(rawData.soaSlots)
        ? rawData.soaSlots
        : [];

  const soaEntries: SoaScheduleItem[] = sourceSoa.map((s) => {
    const type: SoaType =
      s.type === 'interview' ? 'Interview' : s.type === 'eb' ? 'Lớp EB' : 'Event';
    const date = s.date || '2026-12-01';
    const startTime = s.start || '16:30';
    const endTime = s.end || '17:30';
    return {
      id: s.id,
      type,
      title: type === 'Event' ? 'Sự kiện / Hoạt động chi nhánh' : type,
      fetName: cleanStr(s.fet, 'FET'),
      dayOfWeek: getIsoDowFromDate(date),
      date,
      startTime,
      endTime,
      hours: computeHoursDiff(startTime, endTime),
      note: cleanStr(s.note, ''),
    };
  });

  // Teacher monthly meta from staffBook
  const sourceStaffBook = rawClasses.staffBook || rawData.staffBook || {};
  const teacherHoursMeta: Record<string, TeacherMonthlyMeta> = {};
  for (const [fetName, info] of Object.entries(sourceStaffBook)) {
    const soaMap = info?.soa || {};
    for (const [mKey, hrs] of Object.entries(soaMap)) {
      teacherHoursMeta[`${fetName}__${mKey}`] = {
        staffCode: cleanStr(info.code, ''),
        soaHoursManual: Number(hrs) || 0,
        note: 'Dữ liệu từ Sổ công giáo viên',
      };
    }
  }

  // Exams
  const sourceExams =
    Array.isArray(rawClasses.exams) && rawClasses.exams.length > 0
      ? rawClasses.exams
      : Array.isArray(rawData.exams)
        ? rawData.exams
        : [];

  const exams: ExamSession[] = [];
  for (const ex of sourceExams) {
    const isBiAnnual = (ex.name || '').toUpperCase().includes('BIANUAL') || (ex.name || '').toUpperCase().includes('BI-ANNUAL');
    const format: ExamSession['format'] = isBiAnnual
      ? 'BI-ANNUAL'
      : ex.type === 'age'
        ? 'Chọn lọc (theo độ tuổi)'
        : 'Theo lớp';

    const entries = ex.entries || [];
    for (let idx = 0; idx < entries.length; idx++) {
      const en = entries[idx];
      const cls = en.classId ? classById.get(en.classId) : undefined;
      const scores: ExamScoreRow[] = (en.students || []).map((st) => ({
        studentId: st.studentId || `exst_${idx}`,
        studentName: cleanStr(st.name, 'Học viên'),
        classCode: en.className || cls?.code || '—',
        didNotTake: Boolean(st.absent),
        listening: '',
        readingWriting: '',
        speaking: '',
        overall: st.score || '',
        evaluation: st.review || '',
      }));

      exams.push({
        id: `${ex.id}_${en.classId || idx}`,
        title: `${ex.name || 'Kỳ thi'} — ${en.className || cls?.code || ''}`.trim(),
        format,
        subType: isBiAnnual ? 'Paper test' : undefined,
        quarter: isBiAnnual ? 'Q2/2026' : undefined,
        program: cls?.program || mapProgramFromTrack('', en.className),
        level: cls?.level || '—',
        classCodes: [en.className || cls?.code || '—'],
        ageRange: ex.ageFrom || ex.ageTo ? `${ex.ageFrom || ''}-${ex.ageTo || ''}` : undefined,
        fetName: cls?.sessions[0]?.fetName || 'FET',
        date: en.examDate || (ex.createdAt || '2026-11-01').slice(0, 10),
        shift: inferShift(en.slotStart),
        startTime: en.slotStart || '17:30',
        endTime: en.slotEnd || '19:30',
        room: cls?.room || '—',
        scores,
      });
    }
  }

  // Warehouse discrepancies from settings.bookGap
  const bookGap = rawData.settings?.bookGap || {};
  const warehouseDiscrepancies: WarehouseDiscrepancy[] = Object.entries(bookGap).map(
    ([bookTitle, diff], idx) => {
      const numericDiff = Number(diff) || 0;
      const stockEbm = Math.max(0, Math.abs(numericDiff) + 10);
      const stockWarehouse = Math.max(0, stockEbm + numericDiff);
      return {
        id: `wh_real_${idx + 1}`,
        bookTitle,
        levelKey: bookTitle.replace(/\s+/g, '_').toUpperCase(),
        stockWarehouse,
        stockEbm,
        note: numericDiff < 0 ? `Lệch kho ${numericDiff} quyển so với EBM` : `Dư ${numericDiff} quyển`,
      };
    },
  );

  // Announcements & Bulletins
  const rawAnn = Array.isArray(rawData.announcements) ? rawData.announcements : [];
  const bulletins: StaffBulletin[] = [];
  const announcements: SystemChangeLog[] = [];

  for (const item of rawAnn) {
    const dateStr = (item.at || REAL_DATASET_TAG).slice(0, 10);
    const monthStr = item.month || dateStr.slice(0, 7);
    if (item.kind === 'post') {
      const imgs = Array.isArray(item.images) ? item.images.filter(Boolean).slice(0, 4) : [];
      bulletins.push({
        id: item.id,
        title: (item.text || 'Thông báo nhân sự').slice(0, 120),
        content: item.text || '',
        author: item.author || 'Mai Quang Đức',
        createdAt: dateStr,
        imageUrl: imgs[0],
        images: imgs,
        pinned: true,
      });
    } else {
      announcements.push({
        id: item.id,
        month: monthStr,
        date: dateStr,
        category: classifyAnnouncementCategory(item.text || ''),
        title: (item.text || 'Cập nhật hệ thống').slice(0, 110),
        detail: item.text || '',
        actor: item.author || 'Hệ thống Ocean EDU',
      });
    }
  }

  // Accounts: keep canonical Admin 25040392 (Mai Quang Đức / Origin2003) + real staff accounts
  const accounts: UserAccount[] = [
    {
      id: 'acc_admin',
      username: '25040392',
      password: 'Origin2003',
      displayName: 'Mai Quang Đức',
      role: 'Admin',
      staffTitle: 'BM',
      active: true,
    },
  ];
  const staffByCode = new Map(staff.map((s) => [s.staffCode, s]));
  for (const acc of rawData.accounts || []) {
    const uname = (acc.username || '').trim();
    if (!uname || uname === '25040392' || uname.toLowerCase() === 'guest') continue;
    const role: AccountRole =
      acc.role === 'admin'
        ? 'Admin'
        : acc.role === 'commenter'
          ? 'Commenter'
          : acc.role === 'bsa'
            ? 'BSA'
            : 'Guest';
    const matchedStaff = staffByCode.get(uname);
    accounts.push({
      id: acc.id,
      username: uname,
      password: acc.password || '',
      displayName: acc.name || matchedStaff?.fullName || uname,
      role,
      staffTitle: matchedStaff?.title,
      active: true,
    });
  }

  const classesFile: OceanClassesFile = {
    version: '1.1',
    updatedAt: savedTs,
    classes: classes.length > 0 ? classes : fallback.classesFile.classes,
    stoppedStudents: [],
    archivedStudents,
  };

  const dataFile: OceanDataFile = {
    version: '1.1',
    updatedAt: savedTs,
    activeThemeId: 'default',
    accounts,
    permissions: mapLegacyRoleAccess(rawData.settings?.roleAccess),
    staff,
    announcements: announcements.length > 0 ? announcements : fallback.dataFile.announcements,
    bulletins: bulletins.length > 0 ? bulletins : fallback.dataFile.bulletins,
    proposals: [],
    handbookWebhookUrl: rawData.settings?.scriptUrl || '',
    textbookCatalog: TEXTBOOK_CATALOG,
    bookRecords,
    warehouseDiscrepancies:
      warehouseDiscrepancies.length > 0
        ? warehouseDiscrepancies
        : fallback.dataFile.warehouseDiscrepancies,
    exams,
    soaEntries,
    teacherHoursMeta,
    careRecords,
  };

  return {
    dataFile,
    classesFile,
    remarksFile: mergedRemarksFile,
  };
}

export async function fetchBundledRealOceanData(): Promise<{
  dataFile: OceanDataFile;
  classesFile: OceanClassesFile;
  remarksFile: OceanRemarksFile;
}> {
  const [classesRes, dataRes, remarksRes] = await Promise.all([
    fetch(REAL_OCEAN_ASSETS.classes),
    fetch(REAL_OCEAN_ASSETS.data),
    fetch(REAL_OCEAN_ASSETS.remarks),
  ]);

  if (!classesRes.ok || !dataRes.ok || !remarksRes.ok) {
    throw new Error('Không thể tải các tệp dữ liệu Ocean EDU đính kèm.');
  }

  const [rawClasses, rawData, rawRemarks] = (await Promise.all([
    classesRes.json(),
    dataRes.json(),
    remarksRes.json(),
  ])) as [RawOceanClassesFile, RawOceanDataFile, RawOceanRemarksFile];

  return convertLegacyBundle({ rawClasses, rawData, rawRemarks });
}
