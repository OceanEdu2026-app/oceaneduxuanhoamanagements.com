export type AccountRole = 'Admin' | 'Commenter' | 'Guest' | 'BSA';

export type ModuleId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L';

export type PermissionAction = 'view' | 'exportPrint' | 'viewTable' | 'editTable';

export interface ModulePermissionFlags {
  view: boolean;
  exportPrint: boolean;
  viewTable: boolean;
  editTable: boolean;
}

export type RolePermissionMatrix = Record<
  Exclude<AccountRole, 'Admin'>,
  Record<ModuleId, ModulePermissionFlags>
>;

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  displayName: string;
  role: AccountRole;
  staffTitle?: StaffTitle;
  active: boolean;
}

export type StaffTitle =
  | 'CM'
  | 'EC'
  | 'FET'
  | 'BM'
  | 'BAM'
  | 'FBM'
  | 'TTL'
  | 'ATL'
  | 'BSA';

export interface StaffProfile {
  id: string;
  staffCode: string;
  fullName: string;
  title: StaffTitle;
  phone: string;
  email: string;
  branch: string;
  status: 'Active' | 'Inactive';
  note: string;
}

export type ClassProgram = 'KINDY' | 'KIDS' | 'TEENS' | 'IELTS' | 'Custom' | 'Unassigned';

export type ClassKind = 'starter' | 'add-in' | 'custom';

export interface ClassSessionSlot {
  id: string;
  dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6 | 7; // 1=Mon ... 7=Sun
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  fetName: string;
}

export interface ScheduleRevision {
  effectiveDate: string; // YYYY-MM-DD
  sessions: ClassSessionSlot[];
}

export interface SessionOverride {
  id: string;
  originalDate: string; // YYYY-MM-DD
  slotId: string;
  mode: 'push_end' | 'custom_makeup';
  makeupDate?: string;
  makeupTime?: string;
  reason: string;
  createdAt: string;
}

export type StudentEnrollmentType = 'Chính thức' | 'Trial' | 'Học bổng';

export interface StudentTransferRecord {
  id: string;
  fromClassCode: string;
  toClassCode: string;
  date: string; // YYYY-MM-DD
  note?: string;
}

export interface ClassStudent {
  id: string;
  studentCode: string;
  fullName: string;
  englishName: string;
  gender?: 'Nam' | 'Nữ' | 'Khác' | '';
  dob?: string; // YYYY-MM-DD
  birthYear: number;
  parentName: string;
  parentPhone: string;
  parentPhone2?: string;
  firstEc?: string;
  photoUrl?: string;
  type: StudentEnrollmentType;
  trialDate?: string; // YYYY-MM-DD (1 trial session)
  scholarshipLessons?: number; // 1-24
  scholarshipRemaining?: number;
  joinedDate: string;
  note: string;
  transferHistory?: StudentTransferRecord[];
  transferredFromClass?: string;
  transferredAt?: string; // YYYY-MM-DD (red badge auto-hides after 1 month)
}

export interface OceanClass {
  id: string;
  code: string; // XH_[Program][Number]_[Level]
  classCode?: string; // Mandatory system class code e.g. XH-273251
  classKind?: ClassKind;
  program: ClassProgram;
  classNumber: string;
  level: string;
  room: string;
  cmName: string;
  taName: string; // PTL (TA)
  completedLessons: number;
  totalLessons: number; // 24 KINDY/KIDS, 36 TEENS/IELTS
  cycleStartDate?: string; // YYYY-MM-DD
  previousLevelEndDate?: string; // YYYY-MM-DD
  lockedForLevelUp: boolean;
  previousLevelCode?: string;
  teacherChangeDate?: string; // YYYY-MM-DD
  previousFet?: string;
  sessions: ClassSessionSlot[];
  scheduleRevisions?: ScheduleRevision[];
  sessionOverrides: SessionOverride[];
  students: ClassStudent[];
  updatedAt?: string; // ISO timestamp for 2-day (Updated) badge
}

export interface StoppedStudentRecord {
  id: string;
  student: ClassStudent;
  fromClassId: string;
  fromClassCode: string;
  cmName: string;
  stoppedAt: string; // ISO date
  expiresAt: string; // ISO date (+7 days)
  reason: string;
}

export interface ArchivedStudentRecord {
  id: string;
  student: ClassStudent;
  lastClassCode: string;
  program: ClassProgram;
  archivedDate: string;
  reason: 'Dừng học (hết 7 ngày)' | 'Hết hạn Trial' | 'Hết Học bổng' | 'Outdated';
  note: string;
}

export type SoaType = 'Interview' | 'Event' | 'Lớp EB';

export interface SoaScheduleItem {
  id: string;
  type: SoaType;
  title: string;
  fetName: string;
  dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  hours: number;
  note: string;
}

export type AttendanceCode =
  | 'DONE'
  | 'APPLIED'
  | 'TEST'
  | 'MISS'
  | 'ABSENT'
  | 'NONE'
  | 'MOVED'
  | 'Unavailable';

export interface AttendanceRecordMap {
  // key: `${classId}__${monthKey}__${studentId}__${sessionNum}`
  [key: string]: AttendanceCode;
}

export interface SystemChangeLog {
  id: string;
  month: string; // YYYY-MM
  date: string; // YYYY-MM-DD
  category: 'Lên cấp' | 'Chuyển lớp' | 'Dừng học' | 'Nghỉ lễ / Đổi buổi' | 'Hệ thống';
  title: string;
  detail: string;
  actor: string;
}

export interface StaffBulletin {
  id: string;
  title: string;
  content: string;
  author: string;
  createdAt: string;
  imageUrl?: string;
  images?: string[];
  pinned?: boolean;
}

export interface StaffProposal {
  id: string;
  type: 'Add học viên' | 'Chuyển lớp' | 'Khác';
  title: string;
  content: string;
  submittedBy: string;
  createdAt: string;
  status: 'Chờ duyệt' | 'Đã duyệt' | 'Từ chối';
}

export type BookPaymentStatus =
  | 'Chưa mua'
  | 'Đã phát và đóng'
  | 'Đã đóng, chưa phát'
  | 'Đã phát - Chưa thanh toán'
  | 'Đã có'
  | 'Đã đóng ở tháng trước';

export type BookActionFlag = 'None' | 'Lên tạm đơn / +1 từ' | 'Không mua';

export interface TextbookCatalogItem {
  levelKey: string; // e.g., KINDY_1A, KIDS_2B
  program: ClassProgram;
  level: string;
  bookTitle: string;
  unitPrice: number; // VND
}

export interface StudentLevelBookEntry {
  level: string;
  bookTitle: string;
  unitPrice: number;
  status: BookPaymentStatus;
  onPec: boolean;
  actionFlag: BookActionFlag;
  month: string; // YYYY-MM
  note: string;
}

export interface StudentBookProfile {
  studentId: string;
  classId: string;
  levels: StudentLevelBookEntry[]; // up to 4 most recent levels
}

export interface WarehouseDiscrepancy {
  id: string;
  bookTitle: string;
  levelKey: string;
  stockWarehouse: number;
  stockEbm: number;
  note: string;
}

export type ExamFormat = 'Theo lớp' | 'Chọn lọc (theo độ tuổi)' | 'BI-ANNUAL';
export type ExamShift = 'Sáng' | 'Trưa' | 'Chiều' | 'Tối';

export interface ExamScoreRow {
  studentId: string;
  studentName: string;
  classCode: string;
  didNotTake: boolean; // Không thi
  listening: string;
  readingWriting: string;
  speaking: string;
  overall: string;
  evaluation: string;
}

export interface ExamSession {
  id: string;
  title: string;
  format: ExamFormat;
  subType?: 'Paper test' | 'Speaking test';
  quarter?: string;
  program: ClassProgram;
  level: string;
  classCodes: string[];
  ageRange?: string;
  fetName: string;
  date: string; // YYYY-MM-DD
  shift: ExamShift;
  startTime: string;
  endTime: string;
  room: string;
  scores: ExamScoreRow[];
}

export interface TeacherMonthlyMeta {
  // key: `${fetName}__${monthKey}`
  staffCode: string;
  soaHoursManual: number;
  note: string;
}

export type CareTag = 'Video' | 'Reissue' | 'Urgent' | 'Comment group' | 'Supported';

export interface WeeklyCareEntry {
  tags: CareTag[];
  note: string;
  updatedBy: string;
  updatedAt: string;
}

export interface StudentCareMonthRecord {
  // key: `${studentId}__${monthKey}`
  studentId: string;
  classId: string;
  month: string;
  weeks: Record<1 | 2 | 3 | 4 | 5, WeeklyCareEntry>;
}

export type RemarkLabel =
  | 'Homework finished'
  | 'Unfinished xanh'
  | 'Issue'
  | 'Unfinished đỏ'
  | 'Test cam'
  | 'Absent'
  | 'Uncategorized';

export interface StudentRemarkEntry {
  id: string;
  classId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  sessionNum: number;
  label: RemarkLabel;
  contentHtml: string; // supports <b>, <i>, <u>, <br>
  author: string;
  updatedAt: string;
}

/** 3 Independent Local JSON Files (Timestamp-safe sync) */
export interface OceanDataFile {
  version: '1.1';
  updatedAt: number;
  activeThemeId: string;
  accounts: UserAccount[];
  permissions: RolePermissionMatrix;
  staff: StaffProfile[];
  announcements: SystemChangeLog[];
  bulletins: StaffBulletin[];
  proposals: StaffProposal[];
  handbookWebhookUrl: string;
  textbookCatalog: TextbookCatalogItem[];
  bookRecords: Record<string, StudentBookProfile>;
  warehouseDiscrepancies: WarehouseDiscrepancy[];
  exams: ExamSession[];
  soaEntries: SoaScheduleItem[];
  teacherHoursMeta: Record<string, TeacherMonthlyMeta>;
  careRecords: Record<string, StudentCareMonthRecord>;
}

export interface OceanClassesFile {
  version: '1.1';
  updatedAt: number;
  classes: OceanClass[];
  stoppedStudents: StoppedStudentRecord[];
  archivedStudents: ArchivedStudentRecord[];
}

export interface OceanRemarksFile {
  version: '1.1';
  updatedAt: number;
  attendance: AttendanceRecordMap;
  remarks: Record<string, StudentRemarkEntry>; // key: `${classId}__${date}__${studentId}`
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
}
