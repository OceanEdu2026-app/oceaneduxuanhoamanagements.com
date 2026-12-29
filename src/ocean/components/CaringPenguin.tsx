import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, GripHorizontal, Sparkles, X } from 'lucide-react';
import { useOcean } from '../OceanContext';
import { getTodayStr } from '../seedOceanData';
import { REMARK_LABELS } from '../modules/ModuleLRemarks';
import type { RemarkLabel } from '../types';

/** 8-bit Pixel Art Caring Penguin SVG */
function PixelPenguinSvg({ className = 'w-11 h-11' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges" aria-label="Caring Penguin">
      <rect x="5" y="1" width="6" height="1" fill="#0f172a" />
      <rect x="4" y="2" width="8" height="2" fill="#0f172a" />
      <rect x="3" y="4" width="10" height="7" fill="#0f172a" />
      <rect x="4" y="11" width="8" height="2" fill="#0f172a" />
      <rect x="5" y="3" width="2" height="2" fill="#ffffff" />
      <rect x="9" y="3" width="2" height="2" fill="#ffffff" />
      <rect x="5" y="6" width="6" height="6" fill="#ffffff" />
      <rect x="5" y="4" width="1" height="1" fill="#020617" />
      <rect x="10" y="4" width="1" height="1" fill="#020617" />
      <rect x="7" y="5" width="2" height="1" fill="#f97316" />
      <rect x="4" y="6" width="8" height="1" fill="#0ea5e9" />
      <rect x="10" y="7" width="1" height="2" fill="#38bdf8" />
      <rect x="2" y="6" width="1" height="4" fill="#1e293b" />
      <rect x="13" y="6" width="1" height="4" fill="#1e293b" />
      <rect x="4" y="13" width="3" height="2" fill="#f97316" />
      <rect x="9" y="13" width="3" height="2" fill="#f97316" />
      <rect x="13" y="2" width="1" height="1" fill="#ef4444" />
      <rect x="15" y="2" width="1" height="1" fill="#ef4444" />
      <rect x="13" y="3" width="3" height="1" fill="#ef4444" />
      <rect x="14" y="4" width="1" height="1" fill="#ef4444" />
    </svg>
  );
}

function getSafeRandomPosition() {
  if (typeof window === 'undefined') return { x: 260, y: 420 };
  const padX = 110;
  const padY = 140;
  const maxW = Math.max(240, window.innerWidth - 260);
  const maxH = Math.max(240, window.innerHeight - 200);
  return {
    x: Math.round(padX + Math.random() * Math.max(40, maxW - padX)),
    y: Math.round(padY + Math.random() * Math.max(40, maxH - padY)),
  };
}

export function CaringPenguin() {
  const {
    classesFile,
    remarksFile,
    currentUser,
    penguinEnabled,
    can,
    updateRemarksFile,
    syncRemarkToAttendance,
    notify,
  } = useOcean();

  const [pos, setPos] = useState<{ x: number; y: number }>(() => getSafeRandomPosition());
  const [showBubble, setShowBubble] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedClassId, setSelectedClassId] = useState(classesFile.classes[0]?.id || '');
  const [batchSize, setBatchSize] = useState<number>(5);
  const [focusedStudentId, setFocusedStudentId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { label: RemarkLabel; text: string }>
  >({});

  // Dragging & triple-tap tracking
  const dragRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ dragging: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const tapTimesRef = useRef<number[]>([]);

  const today = getTodayStr();
  const canRemark = can('L', 'editTable');

  const isDuringClassHours = useMemo(() => {
    const h = new Date().getHours();
    return h >= 8 && h <= 21;
  }, []);

  // Re-clamp position on window resize so penguin never gets stuck off-screen or in corner
  useEffect(() => {
    const onResize = () => {
      setPos((p) => ({
        x: Math.max(24, Math.min(window.innerWidth - 200, p.x)),
        y: Math.max(100, Math.min(window.innerHeight - 110, p.y)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const dailyStats = useMemo(() => {
    const totalStudents = classesFile.classes.reduce((acc, c) => acc + c.students.length, 0);
    let doneCount = 0;
    classesFile.classes.forEach((cls) => {
      cls.students.forEach((st) => {
        if (remarksFile.remarks[`${cls.id}__${today}__${st.id}`]) {
          doneCount += 1;
        }
      });
    });
    const pct = totalStudents > 0 ? Math.round((doneCount / totalStudents) * 100) : 0;
    return { totalStudents, doneCount, pct };
  }, [classesFile.classes, remarksFile.remarks, today]);

  const activeClass = useMemo(
    () => classesFile.classes.find((c) => c.id === selectedClassId) || classesFile.classes[0] || null,
    [classesFile.classes, selectedClassId],
  );

  const quickBatchStudents = useMemo(() => {
    if (!activeClass) return [];
    const sorted = [...activeClass.students].sort((a, b) => {
      if (focusedStudentId === a.id) return -1;
      if (focusedStudentId === b.id) return 1;
      const aDone = Boolean(remarksFile.remarks[`${activeClass.id}__${today}__${a.id}`]);
      const bDone = Boolean(remarksFile.remarks[`${activeClass.id}__${today}__${b.id}`]);
      return Number(aDone) - Number(bDone);
    });
    return sorted.slice(0, Math.min(10, Math.max(3, batchSize)));
  }, [activeClass, batchSize, focusedStudentId, remarksFile.remarks, today]);

  if (!currentUser || !penguinEnabled || !can('L', 'view')) return null;

  const summonNextPendingStudent = () => {
    for (const cls of classesFile.classes) {
      const nextSt = cls.students.find(
        (st) => !remarksFile.remarks[`${cls.id}__${today}__${st.id}`],
      );
      if (nextSt) {
        setSelectedClassId(cls.id);
        setFocusedStudentId(nextSt.id);
        setModalOpen(true);
        setShowBubble(false);
        notify(
          'info',
          `Caring Penguin gọi học viên tiếp theo: ${nextSt.fullName} (${cls.code})!`,
        );
        return;
      }
    }
    notify('success', 'Tuyệt vời! Toàn bộ học viên hôm nay đều đã có nhận xét!');
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    const nextX = Math.max(16, Math.min(window.innerWidth - 190, dragRef.current.origX + dx));
    const nextY = Math.max(90, Math.min(window.innerHeight - 90, dragRef.current.origY + dy));
    setPos({ x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (wasMoved) return;

    // Detect triple-tap within 650ms
    const now = Date.now();
    const recent = [...tapTimesRef.current.filter((t) => now - t < 650), now];
    tapTimesRef.current = recent;

    if (recent.length >= 3) {
      tapTimesRef.current = [];
      summonNextPendingStudent();
    } else {
      setShowBubble((v) => !v);
    }
  };

  const handleSaveQuickBatch = () => {
    if (!activeClass || !canRemark) return;
    let savedCount = 0;
    const sessionNum = Math.max(1, Math.min(12, activeClass.completedLessons % 12 || 1));

    updateRemarksFile((prev) => {
      const nextRemarks = { ...prev.remarks };
      quickBatchStudents.forEach((st) => {
        const draft = drafts[st.id];
        if (!draft || (!draft.text.trim() && draft.label === 'Uncategorized')) return;
        const key = `${activeClass.id}__${today}__${st.id}`;
        nextRemarks[key] = {
          id: `rmk_peng_${Date.now()}_${st.id}`,
          classId: activeClass.id,
          studentId: st.id,
          date: today,
          sessionNum,
          label: draft.label,
          contentHtml:
            draft.text.trim() ||
            `<b>${st.englishName || st.fullName}</b> tham gia lớp học tích cực hôm nay.`,
          author: `${currentUser.displayName} (Caring Penguin)`,
          updatedAt: today,
        };
        savedCount += 1;
      });
      return { ...prev, remarks: nextRemarks };
    });

    quickBatchStudents.forEach((st) => {
      const draft = drafts[st.id];
      if (!draft || (!draft.text.trim() && draft.label === 'Uncategorized')) return;
      syncRemarkToAttendance(activeClass.id, st.id, today, sessionNum, draft.label);
    });

    if (savedCount === 0) {
      notify('info', 'Hãy chọn nhãn hoặc nhập nhận xét nhanh cho ít nhất 1 học viên.');
      return;
    }

    notify(
      'success',
      `Caring Penguin đã lưu nhanh ${savedCount} nhận xét & đồng bộ chuyên cần Mục C!`,
    );
    setDrafts({});
    setFocusedStudentId(null);
    setModalOpen(false);
  };

  return (
    <>
      {/* Draggable Floating Mascot */}
      <div
        style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
        className="fixed z-40 flex flex-col items-end gap-2 print:hidden select-none touch-none"
      >
        {showBubble && (
          <div className="oe-surface p-3 w-[250px] shadow-xl border-2 border-[var(--oe-accent)] text-xs relative">
            <button
              type="button"
              onClick={() => setShowBubble(false)}
              className="absolute right-1.5 top-1.5 p-0.5 text-[var(--oe-muted)] hover:text-[var(--oe-text)]"
              title="Đóng bong bóng"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <p className="font-bold text-[var(--oe-accent)] pr-4 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              Caring Penguin 8-bit
            </p>
            <p className="mt-1 leading-snug text-[11px]">
              {isDuringClassHours
                ? 'Đang trong giờ học! Kéo thả tự do hoặc chạm nhanh 3 lần để gọi HV tiếp theo.'
                : 'Kéo thả vị trí tự do · Chạm nhanh 3 lần để gọi học viên tiếp theo cần nhận xét.'}
            </p>
            <div className="mt-2">
              <div className="flex justify-between text-[11px] font-mono mb-0.5">
                <span>Tiến độ ngày:</span>
                <strong>
                  {dailyStats.doneCount}/{dailyStats.totalStudents} ({dailyStats.pct}%)
                </strong>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--oe-surface-alt)] overflow-hidden">
                <div
                  className="h-full bg-[var(--oe-accent)] transition-all"
                  style={{ width: `${dailyStats.pct}%` }}
                />
              </div>
            </div>
            {canRemark && (
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setFocusedStudentId(null);
                    setModalOpen(true);
                    setShowBubble(false);
                  }}
                  className="py-1.5 text-[11px] font-bold oe-accent-btn"
                >
                  Nhận xét lớp
                </button>
                <button
                  type="button"
                  onClick={summonNextPendingStudent}
                  className="py-1.5 text-[11px] font-bold rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:bg-[var(--oe-surface)]"
                >
                  Gọi HV tiếp
                </button>
              </div>
            )}
          </div>
        )}

        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="cursor-grab active:cursor-grabbing flex items-center gap-2 px-3 py-1.5 rounded-full oe-surface shadow-lg border-2 border-[var(--oe-accent)] hover:scale-105 transition-transform"
          title="Kéo thả để di chuyển · Chạm nhanh 3 lần gọi HV tiếp theo"
        >
          <div className="animate-penguin-hop">
            <PixelPenguinSvg className="w-9 h-9" />
          </div>
          <div className="text-left pr-1">
            <p className="text-[11px] font-bold leading-none flex items-center gap-1">
              Penguin <GripHorizontal className="w-3 h-3 text-[var(--oe-muted)]" />
            </p>
            <p className="text-[10px] font-mono text-[var(--oe-accent)] mt-0.5">
              {dailyStats.doneCount}/{dailyStats.totalStudents} ({dailyStats.pct}%)
            </p>
          </div>
        </div>
      </div>

      {/* Quick Remark Modal (Mini Popup — only closes via X / Đóng) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="oe-surface w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[var(--oe-border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <PixelPenguinSvg className="w-9 h-9" />
                <div>
                  <h3 className="text-sm font-bold">
                    Caring Penguin — Nhận xét nhanh theo lớp ({today})
                  </h3>
                  <p className="text-[11px] text-[var(--oe-muted)]">
                    Hoàn thành ngày: <strong>{dailyStats.doneCount}/{dailyStats.totalStudents} HV ({dailyStats.pct}%)</strong> · Chọn nhanh 3–10 học viên mỗi lượt
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded hover:bg-[var(--oe-surface-alt)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <label className="font-semibold">Lớp:</label>
                <select
                  value={activeClass?.id || ''}
                  onChange={(e) => {
                    setSelectedClassId(e.target.value);
                    setFocusedStudentId(null);
                    setDrafts({});
                  }}
                  className="px-2.5 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                >
                  {classesFile.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} ({c.students.length} HV)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <label className="font-semibold">Số HV mỗi đợt (3–10):</label>
                <input
                  type="range"
                  min={3}
                  max={10}
                  value={batchSize}
                  onChange={(e) => setBatchSize(Number(e.target.value))}
                />
                <span className="font-mono font-bold text-[var(--oe-accent)]">{batchSize} HV</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-2.5 text-xs">
              {quickBatchStudents.map((st) => {
                const alreadyDone = Boolean(
                  activeClass && remarksFile.remarks[`${activeClass.id}__${today}__${st.id}`],
                );
                const isFocused = focusedStudentId === st.id;
                const curr = drafts[st.id] || {
                  label: 'Homework finished' as RemarkLabel,
                  text: '',
                };
                return (
                  <div
                    key={st.id}
                    className={`p-3 rounded-lg border grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center ${
                      isFocused
                        ? 'border-[var(--oe-accent)] bg-[var(--oe-accent-soft)]'
                        : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/50'
                    }`}
                  >
                    <div className="md:col-span-3">
                      <p className="font-bold flex items-center gap-1">
                        {st.fullName}
                        {alreadyDone && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        )}
                      </p>
                      <p className="text-[11px] text-[var(--oe-muted)]">
                        {st.englishName}
                        {isFocused && ' · Đang gọi'}
                      </p>
                    </div>
                    <div className="md:col-span-3">
                      <select
                        value={curr.label}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [st.id]: { ...curr, label: e.target.value as RemarkLabel },
                          }))
                        }
                        className="w-full px-2 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)] font-semibold"
                      >
                        {REMARK_LABELS.map((r) => (
                          <option key={r.label} value={r.label}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="md:col-span-6">
                      <input
                        value={curr.text}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [st.id]: { ...curr, text: e.target.value },
                          }))
                        }
                        placeholder={`Nhận xét nhanh cho ${st.englishName || st.fullName}...`}
                        className="w-full px-2.5 py-1.5 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--oe-border)] flex items-center justify-between">
              <span className="text-[11px] text-[var(--oe-muted)]">
                Chỉ đóng bằng nút Đóng / X · Tự động đồng bộ chuyên cần Mục C
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs rounded border border-[var(--oe-border)]"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handleSaveQuickBatch}
                  className="px-4 py-1.5 text-xs font-semibold oe-accent-btn"
                >
                  Lưu đợt nhận xét nhanh
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
