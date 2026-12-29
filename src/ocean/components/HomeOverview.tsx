import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Bell,
  BookA,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FolderKanban,
  GraduationCap,
  HeartHandshake,
  Library,
  Megaphone,
  MessageSquareHeart,
  Sparkles,
  Users2,
} from 'lucide-react';
import { ALL_MODULES, useOcean } from '../OceanContext';
import { getCurrentMonthStr } from '../seedOceanData';
import type { ModuleId } from '../types';

const MODULE_META: Record<
  ModuleId,
  { icon: React.ComponentType<{ className?: string }>; desc: string; color: string }
> = {
  A: {
    icon: FolderKanban,
    desc: 'Thư mục thẻ 5 màu, List theo cấp/số lớp, tem (Updated) 2 ngày, tự lên cấp & dừng học',
    color: 'text-amber-600 bg-amber-50 border-amber-200',
  },
  B: {
    icon: CalendarDays,
    desc: 'Thời khóa biểu 1 bảng Sáng–Chiều–Tối, khoảng trống giờ, dấu ! đỏ & thẻ trắng chữ đỏ SOA',
    color: 'text-sky-600 bg-sky-50 border-sky-200',
  },
  C: {
    icon: CheckCircle2,
    desc: 'Điểm danh từng buổi trong tháng, tô màu >80% xanh / <50% đỏ & khóa Unavailable',
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
  },
  D: {
    icon: Megaphone,
    desc: 'Bảng tin nhân sự (phóng to ảnh) & form đề xuất gửi thẳng lên Google Sheet',
    color: 'text-rose-600 bg-rose-50 border-rose-200',
  },
  E: {
    icon: Library,
    desc: '2 thư mục lớn Official & Học viên cũ/kết thúc, lọc đa điều kiện & khôi phục',
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
  },
  F: {
    icon: BookOpenCheck,
    desc: 'Giáo trình 4 cấp độ, 6 trạng thái màu, doanh số theo CM từ T12, lệch kho/nợ sách',
    color: 'text-pink-600 bg-pink-50 border-pink-200',
  },
  G: {
    icon: GraduationCap,
    desc: 'Thư mục đợt thi (Theo lớp, Chọn lọc, BI-ANNUAL), TKB 4 ca & bảng điểm Không thi',
    color: 'text-purple-600 bg-purple-50 border-purple-200',
  },
  H: {
    icon: Clock3,
    desc: 'Thẻ tổng hợp giờ dạy Teaching & giờ SOA theo tháng của từng FET',
    color: 'text-cyan-600 bg-cyan-50 border-cyan-200',
  },
  I: {
    icon: BookA,
    desc: 'Từ điển Anh–Việt gợi ý tự động, IPA, CEFR A1–C2, dịch câu & phát âm',
    color: 'text-violet-600 bg-violet-50 border-violet-200',
  },
  J: {
    icon: Users2,
    desc: 'Hồ sơ 9 chức vụ chuyển đổi linh hoạt giữa Dạng bảng & Dạng danh sách',
    color: 'text-teal-600 bg-teal-50 border-teal-200',
  },
  K: {
    icon: HeartHandshake,
    desc: 'Thư mục lớp theo tháng, tương tác Tuần 1–4 & xếp hạng tự động F → S',
    color: 'text-orange-600 bg-orange-50 border-orange-200',
  },
  L: {
    icon: MessageSquareHeart,
    desc: 'Nhận xét theo lớp/buổi (Admin) & thẻ ghi chú thu gọn theo lớp/ngày + Caring Penguin',
    color: 'text-blue-600 bg-blue-50 border-blue-200',
  },
};

export function HomeOverview({ onSelectModule }: { onSelectModule: (id: ModuleId) => void }) {
  const { classesFile, dataFile, can, activeTheme } = useOcean();
  const [logMonth, setLogMonth] = useState<string>(getCurrentMonthStr());

  // 1. Official students added by month chart data
  const monthlyOfficialChart = useMemo(() => {
    const counts = new Map<string, number>();
    classesFile.classes.forEach((cls) => {
      cls.students.forEach((st) => {
        if (st.type === 'Chính thức' && st.joinedDate) {
          const mk = st.joinedDate.slice(0, 7);
          counts.set(mk, (counts.get(mk) || 0) + 1);
        }
      });
    });
    const sorted = Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, count]) => ({
        month: month.replace(/^20(\d{2})-/, 'T').replace('-', '/'),
        fullMonth: month,
        count,
      }));
    return sorted.length > 0
      ? sorted
      : [{ month: 'Hiện tại', fullMonth: getCurrentMonthStr(), count: 0 }];
  }, [classesFile.classes]);

  // 2. Student enrollment breakdown: Chính thức / Trial / Học bổng / Dừng học
  const studentStats = useMemo(() => {
    let official = 0;
    let trial = 0;
    let scholarship = 0;
    classesFile.classes.forEach((cls) => {
      cls.students.forEach((s) => {
        if (s.type === 'Chính thức') official += 1;
        else if (s.type === 'Trial') trial += 1;
        else if (s.type === 'Học bổng') scholarship += 1;
      });
    });
    return {
      official,
      trial,
      scholarship,
      stopped: classesFile.stoppedStudents.length,
      totalActive: official + trial + scholarship,
    };
  }, [classesFile.classes, classesFile.stoppedStudents.length]);

  // 3. Class size distribution buckets (<15, 15-17, >17)
  const classSizeBuckets = useMemo(() => {
    let under15 = 0;
    let mid15to17 = 0;
    let over17 = 0;
    classesFile.classes.forEach((c) => {
      const n = c.students.length;
      if (n < 15) under15 += 1;
      else if (n <= 17) mid15to17 += 1;
      else over17 += 1;
    });
    return { under15, mid15to17, over17, total: classesFile.classes.length };
  }, [classesFile.classes]);

  // 4. Monthly change announcements
  const monthOptions = useMemo(() => {
    const s = new Set<string>([getCurrentMonthStr()]);
    dataFile.announcements.forEach((a) => s.add(a.month));
    return Array.from(s).sort().reverse();
  }, [dataFile.announcements]);

  const monthLogs = useMemo(
    () =>
      dataFile.announcements
        .filter((a) => logMonth === 'ALL' || a.month === logMonth)
        .slice(0, 6),
    [dataFile.announcements, logMonth],
  );

  // 5. Smart automatic badges on Menu cards
  const hasNewBookRegistration = useMemo(() => {
    const hasLocked = classesFile.classes.some((c) => c.lockedForLevelUp);
    const hasUnbought = Object.values(dataFile.bookRecords).some((p) =>
      p.levels.some((lv) => lv.status === 'Chưa mua' && lv.actionFlag !== 'Không mua'),
    );
    return hasLocked || hasUnbought;
  }, [classesFile.classes, dataFile.bookRecords]);

  const lockedClassCount = classesFile.classes.filter((c) => c.lockedForLevelUp).length;
  const pendingProposals = dataFile.proposals.filter((p) => p.status === 'Chờ duyệt').length;

  // Permission-filtered modules: hide modules without view access!
  const visibleModules = useMemo(
    () => ALL_MODULES.filter((m) => can(m.id, 'view')),
    [can],
  );

  return (
    <div className="space-y-5">
      {/* ==================== TOP DASHBOARD DATA AREA ==================== */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Chart: Official Students Added by Month */}
          <div className="lg:col-span-5 oe-surface p-4 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-bold">Học viên chính thức thêm mới theo tháng</h2>
                <p className="text-[11px] text-[var(--oe-muted)]">
                  Thống kê tự động từ danh sách lớp hiện tại ({studentStats.official} HV chính thức)
                </p>
              </div>
              <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded bg-[var(--oe-accent-soft)] text-[var(--oe-accent)]">
                CLOUD v1.4
              </span>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyOfficialChart} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={activeTheme.border} vertical={false} />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: activeTheme.muted }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: activeTheme.muted }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: activeTheme.surface,
                      borderColor: activeTheme.border,
                      color: activeTheme.text,
                      fontSize: '12px',
                      borderRadius: activeTheme.radius,
                    }}
                    formatter={(val) => [`${val} học viên`, 'Chính thức mới']}
                  />
                  <Bar dataKey="count" fill={activeTheme.accent} radius={[6, 6, 0, 0]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Stats Table: Trial / Chính thức / Học bổng / Dừng học + Class Size Buckets */}
          <div className="lg:col-span-3 flex flex-col gap-3">
            <div className="oe-surface p-4 flex-1">
              <h3 className="text-xs font-bold mb-2.5">Phân loại học viên</h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)]">
                  <p className="text-[11px] text-[var(--oe-muted)]">Chính thức</p>
                  <p className="text-lg font-bold font-mono text-emerald-600 tabular-nums">
                    {studentStats.official}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)]">
                  <p className="text-[11px] text-[var(--oe-muted)]">Trial</p>
                  <p className="text-lg font-bold font-mono text-amber-600 tabular-nums">
                    {studentStats.trial}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)]">
                  <p className="text-[11px] text-[var(--oe-muted)]">Học bổng</p>
                  <p className="text-lg font-bold font-mono text-purple-600 tabular-nums">
                    {studentStats.scholarship}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)]">
                  <p className="text-[11px] text-[var(--oe-muted)]">Dừng học (7d)</p>
                  <p className="text-lg font-bold font-mono text-red-600 tabular-nums">
                    {studentStats.stopped}
                  </p>
                </div>
              </div>
            </div>

            <div className="oe-surface p-3.5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold">Phân nhóm sĩ số lớp</h3>
                <span className="text-[11px] font-mono text-[var(--oe-muted)]">
                  {classSizeBuckets.total} lớp
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
                <div className="p-2 rounded border border-emerald-200 bg-emerald-50 text-emerald-900">
                  <p className="text-[10px] font-semibold">&lt;15 HV</p>
                  <p className="text-base font-bold font-mono">{classSizeBuckets.under15}</p>
                </div>
                <div className="p-2 rounded border border-amber-200 bg-amber-50 text-amber-900">
                  <p className="text-[10px] font-semibold">15–17 HV</p>
                  <p className="text-base font-bold font-mono">{classSizeBuckets.mid15to17}</p>
                </div>
                <div className="p-2 rounded border border-red-200 bg-red-50 text-red-900">
                  <p className="text-[10px] font-semibold">&gt;17 HV (!)</p>
                  <p className="text-base font-bold font-mono">{classSizeBuckets.over17}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Monthly System Change Announcements Panel */}
          <div className="lg:col-span-4 oe-surface p-4 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-bold flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-[var(--oe-accent)]" />
                Thông báo thay đổi dữ liệu
              </h3>
              <select
                value={logMonth}
                onChange={(e) => setLogMonth(e.target.value)}
                className="px-2 py-1 text-[11px] rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] font-mono"
              >
                <option value="ALL">Tất cả</option>
                {monthOptions.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto max-h-56 divide-y divide-[var(--oe-border)] text-xs">
              {monthLogs.map((log) => (
                <div key={log.id} className="py-2 first:pt-0">
                  <div className="flex items-center justify-between gap-2 text-[10px] text-[var(--oe-muted)]">
                    <span className="font-bold text-[var(--oe-accent)]">{log.category}</span>
                    <span className="font-mono">{log.date}</span>
                  </div>
                  <p className="font-semibold leading-snug mt-0.5">{log.title}</p>
                  <p className="text-[11px] text-[var(--oe-muted)] line-clamp-1">{log.detail}</p>
                </div>
              ))}
              {monthLogs.length === 0 && (
                <p className="py-6 text-center text-[var(--oe-muted)]">
                  Chưa có thông báo thay đổi trong tháng này.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== COMPACT MENU A - L (4 COLS WIDE / 2 COLS NARROW) ==================== */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[var(--oe-accent)]" />
            Menu phân hệ vận hành ({visibleModules.length}/{ALL_MODULES.length} mục được cấp quyền)
          </h2>
          <span className="text-[11px] text-[var(--oe-muted)] hidden sm:inline">
            Các mục bị tắt quyền Xem được tự động ẩn theo Ma trận phân quyền
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {visibleModules.map((mod) => {
            const meta = MODULE_META[mod.id];
            const Icon = meta.icon;

            // Automatic v1.1 alert badges
            let alertBadge: { text: string; cls: string } | null = null;
            if (mod.id === 'F' && hasNewBookRegistration) {
              alertBadge = {
                text: 'Đăng ký mới',
                cls: 'bg-pink-600 text-white border-pink-700 animate-pulse',
              };
            } else if (mod.id === 'I') {
              alertBadge = {
                text: 'Bản meta thử nghiệm',
                cls: 'bg-purple-100 text-purple-800 border-purple-300',
              };
            } else if (mod.id === 'A' && lockedClassCount > 0) {
              alertBadge = {
                text: `${lockedClassCount} lớp khóa`,
                cls: 'bg-amber-100 text-amber-900 border-amber-300',
              };
            } else if (mod.id === 'D' && pendingProposals > 0) {
              alertBadge = {
                text: `${pendingProposals} đề xuất`,
                cls: 'bg-red-100 text-red-800 border-red-300',
              };
            }

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectModule(mod.id)}
                className="oe-surface oe-menu-card p-3.5 text-left flex flex-col gap-2 hover:-translate-y-0.5 hover:border-[var(--oe-accent)] transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`p-1.5 rounded-lg border shrink-0 ${meta.color}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="font-mono text-xs font-extrabold px-1.5 py-0.5 rounded bg-[var(--oe-accent-soft)] text-[var(--oe-accent)]">
                      Mục {mod.id}
                    </span>
                  </div>
                  {alertBadge && (
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-bold rounded border leading-tight text-right ${alertBadge.cls}`}
                    >
                      {alertBadge.text}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-xs sm:text-sm font-bold leading-snug">{mod.shortName}</h3>
                  <p className="text-[11px] text-[var(--oe-muted)] mt-0.5 line-clamp-2 leading-relaxed">
                    {meta.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
