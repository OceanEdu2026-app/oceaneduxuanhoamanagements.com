import type {
  ModuleId,
  ModulePermissionFlags,
  OceanClassesFile,
  OceanDataFile,
  OceanRemarksFile,
  RolePermissionMatrix,
  TextbookCatalogItem,
} from './types';

export const ALL_MODULES: { id: ModuleId; shortName: string; title: string }[] = [
  { id: 'A', shortName: 'Quản lý lớp', title: 'Mục A – Quản lý lớp (Class Infos)' },
  { id: 'B', shortName: 'Lịch các lớp', title: 'Mục B – Lịch các lớp (Thời khóa biểu)' },
  { id: 'C', shortName: 'Chuyên cần', title: 'Mục C – Theo dõi chuyên cần' },
  { id: 'D', shortName: 'Thông báo', title: 'Mục D – Thông báo & Đề xuất' },
  { id: 'E', shortName: 'Thư viện HV', title: 'Mục E – Thư viện học viên' },
  { id: 'F', shortName: 'Giáo trình & Sách', title: 'Mục F – Xác nhận giáo trình & Doanh số sách' },
  { id: 'G', shortName: 'Kỳ thi', title: 'Mục G – Kỳ thi (Exams)' },
  { id: 'H', shortName: 'Công giáo viên', title: 'Mục H – Công giáo viên' },
  { id: 'I', shortName: 'Dictionary', title: 'Mục I – Dictionary (Meta thử nghiệm)' },
  { id: 'J', shortName: 'Nhân sự', title: 'Mục J – Quản lý nhân sự' },
  { id: 'K', shortName: 'Chăm sóc HV', title: 'Mục K – Chăm sóc học viên' },
  { id: 'L', shortName: 'Nhận xét HV', title: 'Mục L – Nhận xét học viên' },
];

export const TEXTBOOK_CATALOG: TextbookCatalogItem[] = [
  { levelKey: 'KINDY_Pre-A', program: 'KINDY', level: 'Pre-A', bookTitle: 'Pre-Kindy A (SB + WB)', unitPrice: 265000 },
  { levelKey: 'KINDY_Pre-B', program: 'KINDY', level: 'Pre-B', bookTitle: 'Pre-Kindy B (SB + WB)', unitPrice: 265000 },
  { levelKey: 'KINDY_1A', program: 'KINDY', level: '1A', bookTitle: 'Discover Kindy 1A (SB + WB)', unitPrice: 285000 },
  { levelKey: 'KINDY_1B', program: 'KINDY', level: '1B', bookTitle: 'Discover Kindy 1B (SB + WB)', unitPrice: 285000 },
  { levelKey: 'KINDY_2A', program: 'KINDY', level: '2A', bookTitle: 'Discover Kindy 2A (SB + WB)', unitPrice: 295000 },
  { levelKey: 'KINDY_2B', program: 'KINDY', level: '2B', bookTitle: 'Discover Kindy 2B (SB + WB)', unitPrice: 295000 },
  { levelKey: 'KINDY_3A', program: 'KINDY', level: '3A', bookTitle: 'Discover Kindy 3A (SB + WB)', unitPrice: 305000 },
  { levelKey: 'KINDY_3B', program: 'KINDY', level: '3B', bookTitle: 'Discover Kindy 3B (SB + WB)', unitPrice: 305000 },
  { levelKey: 'KIDS_Pre-A', program: 'KIDS', level: 'Pre-A', bookTitle: 'Pre-Kids A Pack', unitPrice: 300000 },
  { levelKey: 'KIDS_Pre-B', program: 'KIDS', level: 'Pre-B', bookTitle: 'Pre-Kids B Pack', unitPrice: 300000 },
  { levelKey: 'KIDS_1A', program: 'KIDS', level: '1A', bookTitle: 'English Code 1A', unitPrice: 320000 },
  { levelKey: 'KIDS_1B', program: 'KIDS', level: '1B', bookTitle: 'English Code 1B', unitPrice: 320000 },
  { levelKey: 'KIDS_2A', program: 'KIDS', level: '2A', bookTitle: 'English Code 2A', unitPrice: 335000 },
  { levelKey: 'KIDS_2B', program: 'KIDS', level: '2B', bookTitle: 'English Code 2B', unitPrice: 335000 },
  { levelKey: 'KIDS_3A', program: 'KIDS', level: '3A', bookTitle: 'English Code 3A', unitPrice: 345000 },
  { levelKey: 'KIDS_3B', program: 'KIDS', level: '3B', bookTitle: 'English Code 3B', unitPrice: 345000 },
  { levelKey: 'KIDS_4A', program: 'KIDS', level: '4A', bookTitle: 'English Code 4A', unitPrice: 355000 },
  { levelKey: 'KIDS_4B', program: 'KIDS', level: '4B', bookTitle: 'English Code 4B', unitPrice: 355000 },
  { levelKey: 'KIDS_5A', program: 'KIDS', level: '5A', bookTitle: 'English Code 5A', unitPrice: 365000 },
  { levelKey: 'KIDS_5B', program: 'KIDS', level: '5B', bookTitle: 'English Code 5B', unitPrice: 365000 },
  { levelKey: 'TEENS_1A', program: 'TEENS', level: '1A', bookTitle: 'FOCUS 1 Coursebook + Workbook', unitPrice: 380000 },
  { levelKey: 'TEENS_1B', program: 'TEENS', level: '1B', bookTitle: 'FOCUS 1 Coursebook + Workbook', unitPrice: 380000 },
  { levelKey: 'TEENS_2A', program: 'TEENS', level: '2A', bookTitle: 'FOCUS 2 Coursebook + Workbook', unitPrice: 390000 },
  { levelKey: 'TEENS_2B', program: 'TEENS', level: '2B', bookTitle: 'FOCUS 2 Coursebook + Workbook', unitPrice: 390000 },
  { levelKey: 'TEENS_3A', program: 'TEENS', level: '3A', bookTitle: 'FOCUS 3 Coursebook + Workbook', unitPrice: 410000 },
  { levelKey: 'TEENS_4.0', program: 'TEENS', level: '4.0', bookTitle: 'IELTS Foundation 4.0 Bundle', unitPrice: 460000 },
  { levelKey: 'IELTS_4.0', program: 'IELTS', level: '4.0', bookTitle: 'IELTS Foundation 4.0 Bundle', unitPrice: 460000 },
  { levelKey: 'IELTS_4.5', program: 'IELTS', level: '4.5', bookTitle: 'IELTS Foundation 4.5 Bundle', unitPrice: 480000 },
  { levelKey: 'IELTS_5.5', program: 'IELTS', level: '5.5', bookTitle: 'IELTS Intensive 5.5 Bundle', unitPrice: 520000 },
  { levelKey: 'IELTS_6.5', program: 'IELTS', level: '6.5', bookTitle: 'IELTS Mastery 6.5+ Bundle', unitPrice: 550000 },
  { levelKey: 'Custom_PRE', program: 'Custom', level: 'PRE', bookTitle: 'Ocean Bridge Custom Material', unitPrice: 260000 },
];

function makePerm(
  view: boolean,
  exportPrint: boolean,
  viewTable: boolean,
  editTable: boolean,
): ModulePermissionFlags {
  return { view, exportPrint, viewTable, editTable };
}

export function createDefaultPermissions(): RolePermissionMatrix {
  const bsaAllowed: ModuleId[] = ['A', 'F', 'J', 'K', 'L'];
  const commenterEditable: ModuleId[] = ['C', 'D', 'K', 'L'];

  const Commenter = {} as Record<ModuleId, ModulePermissionFlags>;
  const Guest = {} as Record<ModuleId, ModulePermissionFlags>;
  const BSA = {} as Record<ModuleId, ModulePermissionFlags>;

  for (const m of ALL_MODULES) {
    Commenter[m.id] = makePerm(true, true, true, commenterEditable.includes(m.id));
    Guest[m.id] = makePerm(true, false, true, false);
    const isBsaOpen = bsaAllowed.includes(m.id);
    BSA[m.id] = makePerm(isBsaOpen, false, isBsaOpen, false);
  }

  return { Commenter, Guest, BSA };
}

export function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getCurrentMonthStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createInitialSeedFiles(): {
  dataFile: OceanDataFile;
  classesFile: OceanClassesFile;
  remarksFile: OceanRemarksFile;
} {
  const now = Date.now();
  const today = getTodayStr();
  const month = getCurrentMonthStr();

  const classesFile: OceanClassesFile = {
    version: '1.1',
    updatedAt: now,
    classes: [
      {
        id: 'cls_kindy_01',
        code: 'XH_KINDY01_1B',
        program: 'KINDY',
        classNumber: '01',
        level: '1B',
        room: 'P.101',
        cmName: 'Nguyễn Thùy Linh',
        taName: 'Trần Minh Anh',
        completedLessons: 22,
        totalLessons: 24,
        lockedForLevelUp: false,
        updatedAt: new Date().toISOString(),
        sessions: [
          { id: 'sl_k1_1', dayOfWeek: 2, startTime: '17:45', endTime: '19:15', fetName: 'Teacher Marco' },
          { id: 'sl_k1_2', dayOfWeek: 4, startTime: '17:45', endTime: '19:15', fetName: 'Teacher Sarah' },
        ],
        sessionOverrides: [],
        students: [
          { id: 'st_01', studentCode: 'OE-2601', fullName: 'Phạm Gia Bảo', englishName: 'Leo', birthYear: 2021, parentName: 'Chị Hương', parentPhone: '0912 345 601', type: 'Chính thức', joinedDate: '2026-09-02', note: 'Năng nổ, phát âm tốt' },
          { id: 'st_02', studentCode: 'OE-2602', fullName: 'Lê Ngọc Diệp', englishName: 'Lily', birthYear: 2021, parentName: 'Anh Tuấn', parentPhone: '0912 345 602', type: 'Chính thức', joinedDate: '2026-09-02', note: '' },
          { id: 'st_03', studentCode: 'OE-2603', fullName: 'Vũ Hoàng Khang', englishName: 'Kevin', birthYear: 2020, parentName: 'Chị Mai', parentPhone: '0912 345 603', type: 'Trial', joinedDate: '2026-12-01', note: 'Học thử 2 buổi' },
          { id: 'st_04', studentCode: 'OE-2604', fullName: 'Đỗ Minh Châu', englishName: 'Chloe', birthYear: 2021, parentName: 'Chị Lan', parentPhone: '0912 345 604', type: 'Học bổng', scholarshipLessons: 12, scholarshipRemaining: 8, joinedDate: '2026-10-15', note: 'Học bổng 12 buổi' },
        ],
      },
      {
        id: 'cls_kids_04',
        code: 'XH_KIDS04_2B',
        program: 'KIDS',
        classNumber: '04',
        level: '2B',
        room: 'P.202',
        cmName: 'Nguyễn Thùy Linh',
        taName: 'Phạm Đức Duy',
        completedLessons: 15,
        totalLessons: 24,
        lockedForLevelUp: false,
        teacherChangeDate: `${month}-10`,
        previousFet: 'Teacher Daniel',
        sessions: [
          { id: 'sl_kd4_1', dayOfWeek: 3, startTime: '18:00', endTime: '19:30', fetName: 'Teacher Marco' },
          { id: 'sl_kd4_2', dayOfWeek: 6, startTime: '08:30', endTime: '10:00', fetName: 'Teacher Marco' },
        ],
        sessionOverrides: [
          {
            id: 'ovr_1',
            originalDate: addDaysIso(2),
            slotId: 'sl_kd4_1',
            mode: 'custom_makeup',
            makeupDate: addDaysIso(4),
            makeupTime: '15:30 - 17:00',
            reason: 'Đổi lịch do giáo viên bận coi thi BI-ANNUAL',
            createdAt: today,
          },
        ],
        students: [
          { id: 'st_05', studentCode: 'OE-2605', fullName: 'Trần Khánh Vy', englishName: 'Vivian', birthYear: 2017, parentName: 'Chị Thảo', parentPhone: '0988 112 301', type: 'Chính thức', joinedDate: '2026-08-12', note: '' },
          { id: 'st_06', studentCode: 'OE-2606', fullName: 'Nguyễn Hải Đăng', englishName: 'Henry', birthYear: 2017, parentName: 'Anh Long', parentPhone: '0988 112 302', type: 'Chính thức', joinedDate: '2026-08-12', note: 'Cần nhắc làm BTVN' },
          { id: 'st_07', studentCode: 'OE-2607', fullName: 'Bùi Nhật Minh', englishName: 'Max', birthYear: 2016, parentName: 'Chị Hà', parentPhone: '0988 112 303', type: 'Chính thức', joinedDate: '2026-08-15', note: '' },
          { id: 'st_08', studentCode: 'OE-2608', fullName: 'Hoàng Bảo Trâm', englishName: 'Bella', birthYear: 2017, parentName: 'Chị Nga', parentPhone: '0988 112 304', type: 'Chính thức', joinedDate: '2026-08-20', note: '' },
          { id: 'st_09', studentCode: 'OE-2609', fullName: 'Đặng Quốc Anh', englishName: 'Alex', birthYear: 2016, parentName: 'Anh Hùng', parentPhone: '0988 112 305', type: 'Chính thức', joinedDate: '2026-08-20', note: '' },
          { id: 'st_10', studentCode: 'OE-2610', fullName: 'Phan Thanh Trúc', englishName: 'Tracy', birthYear: 2017, parentName: 'Chị Vân', parentPhone: '0988 112 306', type: 'Chính thức', joinedDate: '2026-08-22', note: '' },
          { id: 'st_11', studentCode: 'OE-2611', fullName: 'Ngô Tiến Đạt', englishName: 'David', birthYear: 2017, parentName: 'Anh Nam', parentPhone: '0988 112 307', type: 'Chính thức', joinedDate: '2026-09-01', note: '' },
          { id: 'st_12', studentCode: 'OE-2612', fullName: 'Lý Phương Thảo', englishName: 'Tina', birthYear: 2016, parentName: 'Chị Yến', parentPhone: '0988 112 308', type: 'Chính thức', joinedDate: '2026-09-01', note: '' },
          { id: 'st_13', studentCode: 'OE-2613', fullName: 'Tạ Minh Quân', englishName: 'Lucas', birthYear: 2017, parentName: 'Anh Dũng', parentPhone: '0988 112 309', type: 'Chính thức', joinedDate: '2026-09-04', note: '' },
          { id: 'st_14', studentCode: 'OE-2614', fullName: 'Đinh Ngọc Hân', englishName: 'Hannah', birthYear: 2017, parentName: 'Chị Nhung', parentPhone: '0988 112 310', type: 'Chính thức', joinedDate: '2026-09-05', note: '' },
          { id: 'st_15', studentCode: 'OE-2615', fullName: 'Mai Đức Anh', englishName: 'Dylan', birthYear: 2016, parentName: 'Anh Sơn', parentPhone: '0988 112 311', type: 'Chính thức', joinedDate: '2026-09-05', note: '' },
          { id: 'st_16', studentCode: 'OE-2616', fullName: 'Võ Gia Hân', englishName: 'Grace', birthYear: 2017, parentName: 'Chị Phương', parentPhone: '0988 112 312', type: 'Chính thức', joinedDate: '2026-09-10', note: '' },
          { id: 'st_17', studentCode: 'OE-2617', fullName: 'Chu Bảo Nam', englishName: 'Ben', birthYear: 2017, parentName: 'Anh Khánh', parentPhone: '0988 112 313', type: 'Chính thức', joinedDate: '2026-09-12', note: '' },
          { id: 'st_18', studentCode: 'OE-2618', fullName: 'Cao Tường Vy', englishName: 'Vicky', birthYear: 2017, parentName: 'Chị Hằng', parentPhone: '0988 112 314', type: 'Chính thức', joinedDate: '2026-09-12', note: '' },
          { id: 'st_19', studentCode: 'OE-2619', fullName: 'Dương Minh Trí', englishName: 'Tommy', birthYear: 2016, parentName: 'Anh Hải', parentPhone: '0988 112 315', type: 'Chính thức', joinedDate: '2026-09-14', note: '' },
          { id: 'st_20', studentCode: 'OE-2620', fullName: 'Lương Khánh Linh', englishName: 'Kelly', birthYear: 2017, parentName: 'Chị Trang', parentPhone: '0988 112 316', type: 'Chính thức', joinedDate: '2026-09-18', note: '' },
          { id: 'st_21', studentCode: 'OE-2621', fullName: 'Trịnh Gia Huy', englishName: 'Harry', birthYear: 2017, parentName: 'Anh Phong', parentPhone: '0988 112 317', type: 'Học bổng', scholarshipLessons: 16, scholarshipRemaining: 10, joinedDate: '2026-10-01', note: '' },
          { id: 'st_22', studentCode: 'OE-2622', fullName: 'Hà Bảo Ngọc', englishName: 'Ruby', birthYear: 2017, parentName: 'Chị Ngọc', parentPhone: '0988 112 318', type: 'Trial', joinedDate: '2026-12-05', note: 'Lớp đã >17 HV' },
        ],
      },
      {
        id: 'cls_teens_02',
        code: 'XH_TEENS02_2A',
        program: 'TEENS',
        classNumber: '02',
        level: '2A',
        room: 'P.301',
        cmName: 'Lê Hoàng Yến',
        taName: 'Trần Minh Anh',
        completedLessons: 34,
        totalLessons: 36,
        lockedForLevelUp: false,
        sessions: [
          { id: 'sl_t2_1', dayOfWeek: 1, startTime: '18:00', endTime: '19:30', fetName: 'Teacher Sarah' },
          { id: 'sl_t2_2', dayOfWeek: 5, startTime: '18:00', endTime: '19:30', fetName: 'Teacher Sarah' },
        ],
        sessionOverrides: [],
        students: [
          { id: 'st_23', studentCode: 'OE-2623', fullName: 'Nguyễn Minh Khôi', englishName: 'Kevin N.', birthYear: 2013, parentName: 'Anh Minh', parentPhone: '0903 551 101', type: 'Chính thức', joinedDate: '2026-07-01', note: 'Mục tiêu IELTS Teens' },
          { id: 'st_24', studentCode: 'OE-2624', fullName: 'Trần Thảo Nguyên', englishName: 'Nancy', birthYear: 2013, parentName: 'Chị Oanh', parentPhone: '0903 551 102', type: 'Chính thức', joinedDate: '2026-07-01', note: '' },
          { id: 'st_25', studentCode: 'OE-2625', fullName: 'Phạm Bảo Long', englishName: 'Brian', birthYear: 2012, parentName: 'Anh Kiên', parentPhone: '0903 551 103', type: 'Chính thức', joinedDate: '2026-07-08', note: 'Hay nghỉ buổi Thứ 6' },
        ],
      },
      {
        id: 'cls_ielts_01',
        code: 'XH_IELTS01_5.5',
        program: 'IELTS',
        classNumber: '01',
        level: '5.5',
        room: 'P.401',
        cmName: 'Lê Hoàng Yến',
        taName: 'Nguyễn Gia Kiệt',
        completedLessons: 18,
        totalLessons: 36,
        lockedForLevelUp: false,
        sessions: [
          { id: 'sl_ie1_1', dayOfWeek: 2, startTime: '19:30', endTime: '21:00', fetName: 'Teacher Daniel' },
          { id: 'sl_ie1_2', dayOfWeek: 6, startTime: '14:00', endTime: '15:30', fetName: 'Teacher Daniel' },
          { id: 'sl_ie1_3', dayOfWeek: 7, startTime: '09:00', endTime: '10:30', fetName: 'Teacher Marco' },
        ],
        sessionOverrides: [],
        students: [
          { id: 'st_26', studentCode: 'OE-2626', fullName: 'Đào Nhật Anh', englishName: 'Nathan', birthYear: 2010, parentName: 'Anh Hải', parentPhone: '0977 881 201', type: 'Chính thức', joinedDate: '2026-08-01', note: 'Target 6.5' },
          { id: 'st_27', studentCode: 'OE-2627', fullName: 'Vũ Phương Linh', englishName: 'Lina', birthYear: 2009, parentName: 'Chị Loan', parentPhone: '0977 881 202', type: 'Chính thức', joinedDate: '2026-08-01', note: '' },
        ],
      },
      {
        id: 'cls_custom_01',
        code: 'XH_CUSTOM01_PRE',
        program: 'Custom',
        classNumber: '01',
        level: 'PRE',
        room: 'P.105',
        cmName: 'Nguyễn Thùy Linh',
        taName: 'Phạm Đức Duy',
        completedLessons: 24,
        totalLessons: 24,
        lockedForLevelUp: true,
        previousLevelCode: 'XH_CUSTOM01_PRE',
        sessions: [
          { id: 'sl_cu1_1', dayOfWeek: 7, startTime: '15:30', endTime: '17:00', fetName: 'Teacher Sarah' },
        ],
        sessionOverrides: [],
        students: [
          { id: 'st_28', studentCode: 'OE-2628', fullName: 'Hoàng Gia Khánh', englishName: 'Ken', birthYear: 2018, parentName: 'Chị Dung', parentPhone: '0911 220 330', type: 'Chính thức', joinedDate: '2026-09-10', note: 'Chờ Admin cập nhật mã lớp mới' },
        ],
      },
    ],
    stoppedStudents: [
      {
        id: 'stop_01',
        student: {
          id: 'st_90',
          studentCode: 'OE-2590',
          fullName: 'Trương Quốc Bảo',
          englishName: 'Bill',
          birthYear: 2016,
          parentName: 'Chị Hạnh',
          parentPhone: '0909 110 229',
          type: 'Chính thức',
          joinedDate: '2026-04-01',
          note: 'Bảo lưu do chuyển trường',
        },
        fromClassId: 'cls_kids_04',
        fromClassCode: 'XH_KIDS04_2B',
        cmName: 'Nguyễn Thùy Linh',
        stoppedAt: addDaysIso(-3),
        expiresAt: addDaysIso(4),
        reason: 'Phụ huynh xin bảo lưu lịch học kỳ 2',
      },
    ],
    archivedStudents: [
      {
        id: 'arc_01',
        student: {
          id: 'st_88',
          studentCode: 'OE-2540',
          fullName: 'Lê Minh Tuấn',
          englishName: 'Tony',
          birthYear: 2015,
          parentName: 'Anh Phát',
          parentPhone: '0908 334 556',
          type: 'Trial',
          joinedDate: '2026-08-05',
          note: 'Đã học thử 2 buổi, chưa đăng ký',
        },
        lastClassCode: 'XH_KIDS04_2B',
        program: 'KIDS',
        archivedDate: '2026-10-12',
        reason: 'Hết hạn Trial',
        note: 'Liên hệ lại dịp khóa mùa xuân',
      },
    ],
  };

  const dataFile: OceanDataFile = {
    version: '1.1',
    updatedAt: now,
    activeThemeId: 'default',
    accounts: [
      {
        id: 'acc_admin',
        username: '25040392',
        password: 'Origin2003',
        displayName: 'Mai Quang Đức',
        role: 'Admin',
        staffTitle: 'BM',
        active: true,
      },
    ],
    permissions: createDefaultPermissions(),
    staff: [
      { id: 'sf_01', staffCode: '25040392', fullName: 'Mai Quang Đức', title: 'BM', phone: '0901 000 111', email: 'duc.mq@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Quản trị hệ thống (Admin)' },
      { id: 'sf_02', staffCode: 'OE-CM01', fullName: 'Nguyễn Thùy Linh', title: 'CM', phone: '0901 222 333', email: 'linh.cm@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Phụ trách khối KINDY & KIDS' },
      { id: 'sf_03', staffCode: 'OE-CM02', fullName: 'Lê Hoàng Yến', title: 'CM', phone: '0901 222 444', email: 'yen.cm@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Phụ trách khối TEENS & IELTS' },
      { id: 'sf_04', staffCode: 'OE-FET01', fullName: 'Teacher Marco', title: 'FET', phone: '0933 101 201', email: 'marco.fet@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Full-time Philippines' },
      { id: 'sf_05', staffCode: 'OE-FET02', fullName: 'Teacher Sarah', title: 'FET', phone: '0933 101 202', email: 'sarah.fet@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Chuyên Kids & Teens' },
      { id: 'sf_06', staffCode: 'OE-FET03', fullName: 'Teacher Daniel', title: 'FET', phone: '0933 101 203', email: 'daniel.fet@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Chuyên IELTS' },
      { id: 'sf_07', staffCode: 'OE-TA01', fullName: 'Trần Minh Anh', title: 'ATL', phone: '0914 555 001', email: 'anh.ta@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Trợ giảng PTL' },
      { id: 'sf_08', staffCode: 'OE-TA02', fullName: 'Phạm Đức Duy', title: 'TTL', phone: '0914 555 002', email: 'duy.ta@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Trưởng nhóm TA' },
      { id: 'sf_09', staffCode: 'OE-TA03', fullName: 'Nguyễn Gia Kiệt', title: 'ATL', phone: '0914 555 003', email: 'kiet.ta@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'TA IELTS' },
      { id: 'sf_10', staffCode: 'OE-EC01', fullName: 'Vũ Ngọc Mai', title: 'EC', phone: '0982 777 888', email: 'mai.ec@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Tư vấn tuyển sinh' },
      { id: 'sf_11', staffCode: 'OE-BSA01', fullName: 'Đỗ Hải Nam', title: 'BSA', phone: '0966 444 555', email: 'nam.bsa@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Hỗ trợ vận hành & kho sách' },
      { id: 'sf_12', staffCode: 'OE-BAM01', fullName: 'Hoàng Lan Anh', title: 'BAM', phone: '0971 333 999', email: 'lananh.bam@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Học vụ chi nhánh' },
      { id: 'sf_13', staffCode: 'OE-FBM01', fullName: 'Teacher Robert', title: 'FBM', phone: '0933 888 999', email: 'robert.fbm@ocean.edu.vn', branch: 'Ocean EDU XH', status: 'Active', note: 'Foreign Branch Manager' },
    ],
    announcements: [
      {
        id: 'ann_1',
        month,
        date: today,
        category: 'Lên cấp',
        title: 'Lớp XH_CUSTOM01_PRE hoàn thành 24/24 buổi và đã khóa tự động',
        detail: 'Hệ thống đã tự động khóa thư mục lớp sau khi đạt 24 buổi. Admin vui lòng cập nhật mã lớp mới để mở khóa.',
        actor: 'Hệ thống v1.1',
      },
      {
        id: 'ann_2',
        month,
        date: addDaysIso(-1),
        category: 'Nghỉ lễ / Đổi buổi',
        title: 'Đổi lịch buổi Thứ 4 lớp XH_KIDS04_2B sang lịch bù',
        detail: 'Teacher Marco bận coi thi BI-ANNUAL; đã tạo lịch bù vào 15:30 – 17:00 và gắn dấu ! cảnh báo trên thời khóa biểu.',
        actor: 'Mai Quang Đức',
      },
    ],
    bulletins: [
      {
        id: 'bul_1',
        title: 'Lịch họp giao ban đầu tuần & Chốt sổ giáo trình tháng 12',
        content: 'Các bạn CM vui lòng kiểm tra toàn bộ trạng thái on PEC và danh sách học viên nợ sách tại Mục F trước 17:00 Thứ 6 tuần này để khớp kho EBM.',
        author: 'Mai Quang Đức',
        createdAt: today,
        pinned: true,
      },
    ],
    proposals: [
      {
        id: 'prop_1',
        type: 'Chuyển lớp',
        title: 'Đề xuất chuyển bé Vũ Hoàng Khang từ Trial lên Chính thức',
        content: 'Phụ huynh bé Kevin hài lòng sau 2 buổi học thử và muốn đăng ký khóa KINDY 1B chính thức.',
        submittedBy: 'Nguyễn Thùy Linh',
        createdAt: today,
        status: 'Chờ duyệt',
      },
    ],
    handbookWebhookUrl: '',
    textbookCatalog: TEXTBOOK_CATALOG,
    bookRecords: {
      st_01: {
        studentId: 'st_01',
        classId: 'cls_kindy_01',
        levels: [
          { level: '1A', bookTitle: 'Discover Kindy 1A (SB + WB)', unitPrice: 285000, status: 'Đã phát và đóng', onPec: true, actionFlag: 'None', month: '2026-09', note: '' },
          { level: '1B', bookTitle: 'Discover Kindy 1B (SB + WB)', unitPrice: 285000, status: 'Đã phát và đóng', onPec: true, actionFlag: 'None', month, note: '' },
        ],
      },
      st_02: {
        studentId: 'st_02',
        classId: 'cls_kindy_01',
        levels: [
          { level: '1A', bookTitle: 'Discover Kindy 1A (SB + WB)', unitPrice: 285000, status: 'Đã phát và đóng', onPec: true, actionFlag: 'None', month: '2026-09', note: '' },
          { level: '1B', bookTitle: 'Discover Kindy 1B (SB + WB)', unitPrice: 285000, status: 'Đã đóng, chưa phát', onPec: true, actionFlag: 'None', month, note: 'Đợi phụ huynh lên nhận' },
        ],
      },
      st_05: {
        studentId: 'st_05',
        classId: 'cls_kids_04',
        levels: [
          { level: '1B', bookTitle: 'Challenge Kids 1B Pack', unitPrice: 320000, status: 'Đã phát và đóng', onPec: true, actionFlag: 'None', month: '2026-07', note: '' },
          { level: '2A', bookTitle: 'Challenge Kids 2A Pack', unitPrice: 335000, status: 'Đã đóng ở tháng trước', onPec: true, actionFlag: 'None', month: '2026-11', note: '' },
          { level: '2B', bookTitle: 'Challenge Kids 2B Pack', unitPrice: 335000, status: 'Đã phát - Chưa thanh toán', onPec: false, actionFlag: 'Lên tạm đơn / +1 từ', month, note: 'Nhắc PH chuyển khoản' },
        ],
      },
      st_06: {
        studentId: 'st_06',
        classId: 'cls_kids_04',
        levels: [
          { level: '2A', bookTitle: 'Challenge Kids 2A Pack', unitPrice: 335000, status: 'Đã có', onPec: true, actionFlag: 'None', month: '2026-10', note: 'Dùng sách của anh trai' },
          { level: '2B', bookTitle: 'Challenge Kids 2B Pack', unitPrice: 335000, status: 'Chưa mua', onPec: false, actionFlag: 'None', month, note: '' },
        ],
      },
      st_23: {
        studentId: 'st_23',
        classId: 'cls_teens_02',
        levels: [
          { level: '1A', bookTitle: 'Focus Teens 1A (Full Kit)', unitPrice: 380000, status: 'Đã phát và đóng', onPec: true, actionFlag: 'None', month: '2026-08', note: '' },
          { level: '2A', bookTitle: 'Focus Teens 2A (Full Kit)', unitPrice: 390000, status: 'Đã phát và đóng', onPec: true, actionFlag: 'None', month, note: '' },
        ],
      },
      st_26: {
        studentId: 'st_26',
        classId: 'cls_ielts_01',
        levels: [
          { level: '4.5', bookTitle: 'IELTS Foundation 4.5 Bundle', unitPrice: 480000, status: 'Đã phát và đóng', onPec: true, actionFlag: 'None', month: '2026-09', note: '' },
          { level: '5.5', bookTitle: 'IELTS Intensive 5.5 Bundle', unitPrice: 520000, status: 'Đã phát - Chưa thanh toán', onPec: false, actionFlag: 'None', month, note: 'Hẹn đóng thứ 7' },
        ],
      },
    },
    warehouseDiscrepancies: [
      { id: 'wh_1', bookTitle: 'Discover Kindy 1B (SB + WB)', levelKey: 'KINDY_1B', stockWarehouse: 14, stockEbm: 14, note: 'Khớp số liệu' },
      { id: 'wh_2', bookTitle: 'Challenge Kids 2B Pack', levelKey: 'KIDS_2B', stockWarehouse: 9, stockEbm: 11, note: 'Thiếu 2 bộ chưa nhập phiếu xuất' },
      { id: 'wh_3', bookTitle: 'IELTS Intensive 5.5 Bundle', levelKey: 'IELTS_5.5', stockWarehouse: 6, stockEbm: 5, note: 'Dư 1 bộ từ đợt hoàn trả' },
    ],
    exams: [
      {
        id: 'ex_biannual_paper',
        title: 'BI-ANNUAL Q4 — Paper Test (KIDS 2B)',
        format: 'BI-ANNUAL',
        subType: 'Paper test',
        quarter: 'Q4/2026',
        program: 'KIDS',
        level: '2B',
        classCodes: ['XH_KIDS04_2B'],
        fetName: 'Teacher Marco',
        date: addDaysIso(3),
        shift: 'Chiều',
        startTime: '14:00',
        endTime: '15:30',
        room: 'P.202',
        scores: [
          { studentId: 'st_05', studentName: 'Trần Khánh Vy', classCode: 'XH_KIDS04_2B', didNotTake: false, listening: '9.0', readingWriting: '8.5', speaking: '9.0', overall: '8.8', evaluation: 'Xuất sắc' },
          { studentId: 'st_06', studentName: 'Nguyễn Hải Đăng', classCode: 'XH_KIDS04_2B', didNotTake: false, listening: '7.5', readingWriting: '7.0', speaking: '8.0', overall: '7.5', evaluation: 'Khá, cần luyện viết' },
          { studentId: 'st_07', studentName: 'Bùi Nhật Minh', classCode: 'XH_KIDS04_2B', didNotTake: true, listening: '', readingWriting: '', speaking: '', overall: '', evaluation: 'Không thi (Xin phép nghỉ ốm)' },
        ],
      },
      {
        id: 'ex_biannual_speaking',
        title: 'BI-ANNUAL Q4 — Speaking Test (KIDS 2B)',
        format: 'BI-ANNUAL',
        subType: 'Speaking test',
        quarter: 'Q4/2026',
        program: 'KIDS',
        level: '2B',
        classCodes: ['XH_KIDS04_2B'],
        fetName: 'Teacher Sarah',
        date: addDaysIso(4),
        shift: 'Sáng',
        startTime: '09:00',
        endTime: '10:30',
        room: 'P.205',
        scores: [
          { studentId: 'st_05', studentName: 'Trần Khánh Vy', classCode: 'XH_KIDS04_2B', didNotTake: false, listening: '', readingWriting: '', speaking: '9.5', overall: '9.5', evaluation: 'Phản xạ tự nhiên' },
        ],
      },
    ],
    soaEntries: [
      {
        id: 'soa_1',
        type: 'Interview',
        title: 'Placement Test đầu vào HV mới',
        fetName: 'Teacher Marco',
        dayOfWeek: 4,
        date: addDaysIso(1),
        startTime: '15:30',
        endTime: '16:30',
        hours: 1,
        note: '3 bé đăng ký test KIDS',
      },
      {
        id: 'soa_2',
        type: 'Event',
        title: 'Christmas English Festival Prep',
        fetName: 'Teacher Sarah',
        dayOfWeek: 6,
        date: addDaysIso(3),
        startTime: '10:15',
        endTime: '11:45',
        hours: 1.5,
        note: 'Chuẩn bị sân khấu Noel',
      },
      {
        id: 'soa_3',
        type: 'Lớp EB',
        title: 'Lớp EB Liên kết Tiểu học',
        fetName: 'Teacher Daniel',
        dayOfWeek: 3,
        date: today,
        startTime: '09:00',
        endTime: '11:00',
        hours: 2,
        note: '2 tiết khối 4',
      },
    ],
    teacherHoursMeta: {
      [`Teacher Marco__${month}`]: { staffCode: 'OE-FET01', soaHoursManual: 3.5, note: 'Coi thi + Interview' },
      [`Teacher Sarah__${month}`]: { staffCode: 'OE-FET02', soaHoursManual: 2.0, note: 'Event Noel' },
      [`Teacher Daniel__${month}`]: { staffCode: 'OE-FET03', soaHoursManual: 4.0, note: 'Lớp EB liên kết' },
    },
    careRecords: {
      [`st_01__${month}`]: {
        studentId: 'st_01',
        classId: 'cls_kindy_01',
        month,
        weeks: {
          1: { tags: ['Video', 'Comment group'], note: 'Gửi video phát âm chữ cái', updatedBy: 'Nguyễn Thùy Linh', updatedAt: today },
          2: { tags: ['Supported', 'Comment group'], note: 'PH phản hồi tốt', updatedBy: 'Nguyễn Thùy Linh', updatedAt: today },
          3: { tags: ['Video', 'Supported'], note: 'Quay clip hội thoại cặp', updatedBy: 'Nguyễn Thùy Linh', updatedAt: today },
          4: { tags: [], note: '', updatedBy: '', updatedAt: '' },
          5: { tags: [], note: '', updatedBy: '', updatedAt: '' },
        },
      },
      [`st_06__${month}`]: {
        studentId: 'st_06',
        classId: 'cls_kids_04',
        month,
        weeks: {
          1: { tags: ['Urgent'], note: 'Bé quên làm BTVN 2 buổi liên tiếp, đã gọi trao đổi với anh Long.', updatedBy: 'Nguyễn Thùy Linh', updatedAt: today },
          2: { tags: ['Reissue', 'Supported'], note: 'Cấp lại phiếu bài tập bổ trợ ngữ pháp.', updatedBy: 'Nguyễn Thùy Linh', updatedAt: today },
          3: { tags: [], note: '', updatedBy: '', updatedAt: '' },
          4: { tags: [], note: '', updatedBy: '', updatedAt: '' },
          5: { tags: [], note: '', updatedBy: '', updatedAt: '' },
        },
      },
    },
  };

  const remarksFile: OceanRemarksFile = {
    version: '1.1',
    updatedAt: now,
    attendance: {
      [`cls_kindy_01__${month}__st_01__1`]: 'DONE',
      [`cls_kindy_01__${month}__st_01__2`]: 'DONE',
      [`cls_kindy_01__${month}__st_01__3`]: 'TEST',
      [`cls_kindy_01__${month}__st_01__4`]: 'APPLIED',
      [`cls_kindy_01__${month}__st_02__1`]: 'DONE',
      [`cls_kindy_01__${month}__st_02__2`]: 'MISS',
      [`cls_kindy_01__${month}__st_02__3`]: 'DONE',
      [`cls_kindy_01__${month}__st_02__4`]: 'DONE',
      [`cls_kindy_01__${month}__st_03__1`]: 'DONE',
      [`cls_kindy_01__${month}__st_03__2`]: 'ABSENT',
      [`cls_kindy_01__${month}__st_03__3`]: 'ABSENT',
      [`cls_kindy_01__${month}__st_03__4`]: 'NONE',
      [`cls_kindy_01__${month}__st_04__1`]: 'DONE',
      [`cls_kindy_01__${month}__st_04__2`]: 'DONE',
      [`cls_kindy_01__${month}__st_04__3`]: 'MISS',
      [`cls_kindy_01__${month}__st_04__4`]: 'DONE',
      [`cls_kids_04__${month}__st_05__1`]: 'DONE',
      [`cls_kids_04__${month}__st_05__2`]: 'DONE',
      [`cls_kids_04__${month}__st_05__3`]: 'TEST',
      [`cls_kids_04__${month}__st_06__1`]: 'DONE',
      [`cls_kids_04__${month}__st_06__2`]: 'ABSENT',
      [`cls_kids_04__${month}__st_06__3`]: 'MISS',
    },
    remarks: {
      [`cls_kindy_01__${today}__st_01`]: {
        id: `rmk_1`,
        classId: 'cls_kindy_01',
        studentId: 'st_01',
        date: today,
        sessionNum: 4,
        label: 'Homework finished',
        contentHtml: '<b>Leo</b> hoàn thành đầy đủ BTVN, đọc to rõ các từ vựng chủ đề <i>Animals</i>.',
        author: 'Nguyễn Thùy Linh',
        updatedAt: today,
      },
      [`cls_kids_04__${today}__st_06`]: {
        id: `rmk_2`,
        classId: 'cls_kids_04',
        studentId: 'st_06',
        date: today,
        sessionNum: 3,
        label: 'Unfinished đỏ',
        contentHtml: '<u>Henry</u> chưa hoàn thành bài tập trang 24–25, đã nhắc ở lại 10 phút ôn bài cùng TA.',
        author: 'Nguyễn Thùy Linh',
        updatedAt: today,
      },
    },
  };

  return { dataFile, classesFile, remarksFile };
}
