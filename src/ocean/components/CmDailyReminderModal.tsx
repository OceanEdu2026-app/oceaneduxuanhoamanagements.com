import { useMemo } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, GraduationCap, UserMinus } from 'lucide-react';
import { useOcean } from '../OceanContext';
import { getTodayStr } from '../seedOceanData';

export function CmDailyReminderModal() {
  const { showCmReminder, confirmCmReminder, currentUser, classesFile, dataFile } = useOcean();

  const items = useMemo(() => {
    const today = getTodayStr();
    const isAdmin = currentUser?.role === 'Admin';
    const userName = currentUser?.displayName || '';

    const nearLevelUp = classesFile.classes.filter((cls) => {
      const relevant = isAdmin || cls.cmName === userName;
      return relevant && (cls.lockedForLevelUp || cls.totalLessons - cls.completedLessons <= 3);
    });

    const upcomingExams = dataFile.exams.filter((ex) => ex.date >= today).slice(0, 6);

    const stoppedCountdown = classesFile.stoppedStudents.filter(
      (st) => isAdmin || st.cmName === userName,
    );

    return { nearLevelUp, upcomingExams, stoppedCountdown };
  }, [classesFile.classes, classesFile.stoppedStudents, currentUser, dataFile.exams]);

  if (!showCmReminder) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/60 flex items-center justify-center p-4">
      <div className="oe-surface w-full max-w-2xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-amber-500/15 border-b border-[var(--oe-border)] flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <h3 className="text-base font-bold">
              Nhắc việc bắt buộc hằng ngày cho CM phụ trách ({getTodayStr()})
            </h3>
            <p className="text-xs text-[var(--oe-muted)]">
              Vui lòng rà soát các lớp sắp lên cấp, lịch thi và học viên dừng học, sau đó bấm
              Confirm để tiếp tục.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5 max-h-[65vh] overflow-y-auto text-xs">
          {/* Classes approaching level-up */}
          <div>
            <p className="font-semibold flex items-center gap-1.5 text-sm mb-2">
              <GraduationCap className="w-4 h-4 text-[var(--oe-accent)]" />
              Lớp sắp lên cấp / Đang khóa chờ mã mới ({items.nearLevelUp.length})
            </p>
            {items.nearLevelUp.length === 0 ? (
              <p className="text-[var(--oe-muted)]">Không có lớp nào sắp lên cấp hôm nay.</p>
            ) : (
              <div className="space-y-1.5">
                {items.nearLevelUp.map((cls) => (
                  <div
                    key={cls.id}
                    className="p-2.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="font-mono font-bold">{cls.code}</span>
                      <span className="text-[var(--oe-muted)]"> · CM: {cls.cmName}</span>
                    </div>
                    <span
                      className={`font-mono font-semibold ${
                        cls.lockedForLevelUp ? 'text-red-600' : 'text-amber-600'
                      }`}
                    >
                      {cls.lockedForLevelUp
                        ? 'ĐÃ KHÓA — Chờ Admin đổi mã lớp'
                        : `${cls.completedLessons}/${cls.totalLessons} buổi`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Exams */}
          <div>
            <p className="font-semibold flex items-center gap-1.5 text-sm mb-2">
              <CalendarClock className="w-4 h-4 text-emerald-600" />
              Lịch thi sắp diễn ra ({items.upcomingExams.length})
            </p>
            {items.upcomingExams.length === 0 ? (
              <p className="text-[var(--oe-muted)]">Chưa có đợt thi nào trong tuần tới.</p>
            ) : (
              <div className="space-y-1.5">
                {items.upcomingExams.map((ex) => (
                  <div
                    key={ex.id}
                    className="p-2.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="font-semibold">{ex.title}</span>
                      <span className="text-[var(--oe-muted)]"> · {ex.fetName}</span>
                    </div>
                    <span className="font-mono text-[var(--oe-accent)] font-semibold">
                      {ex.date} · {ex.shift} ({ex.startTime})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Stopped students 7-day countdown */}
          <div>
            <p className="font-semibold flex items-center gap-1.5 text-sm mb-2">
              <UserMinus className="w-4 h-4 text-red-600" />
              Học viên dừng học (Đếm ngược 7 ngày trước lưu trữ) ({items.stoppedCountdown.length})
            </p>
            {items.stoppedCountdown.length === 0 ? (
              <p className="text-[var(--oe-muted)]">Không có học viên nào đang trong thời gian chờ lưu trữ.</p>
            ) : (
              <div className="space-y-1.5">
                {items.stoppedCountdown.map((st) => (
                  <div
                    key={st.id}
                    className="p-2.5 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)] flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="font-semibold">{st.student.fullName}</span>
                      <span className="text-[var(--oe-muted)]">
                        {' '}
                        · Lớp {st.fromClassCode} · {st.reason}
                      </span>
                    </div>
                    <span className="font-mono text-red-600 font-semibold whitespace-nowrap">
                      Chuyển lưu trữ: {st.expiresAt}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[var(--oe-border)] bg-[var(--oe-surface-alt)] flex items-center justify-between gap-4">
          <span className="text-[11px] text-[var(--oe-muted)]">
            Thông báo này hiển thị bắt buộc 1 lần/ngày cho CM phụ trách.
          </span>
          <button
            type="button"
            onClick={confirmCmReminder}
            className="px-5 py-2 text-xs font-bold oe-accent-btn inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            Tôi đã xác nhận (Confirm)
          </button>
        </div>
      </div>
    </div>
  );
}
