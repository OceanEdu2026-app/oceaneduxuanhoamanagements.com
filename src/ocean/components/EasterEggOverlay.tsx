import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertOctagon, X } from 'lucide-react';

interface RoamingDuck {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface MultiplyingErrorBox {
  id: number;
  x: number;
  y: number;
  code: string;
}

export interface EasterEggState {
  backwards: boolean;
  fallGlitch: boolean;
  ducks: RoamingDuck[];
  errorBoxes: MultiplyingErrorBox[];
  escCount: number;
}

export function useEasterEggHotkey(): {
  eggs: EasterEggState;
  clearAllEggs: () => void;
  dismissErrorBox: (id: number) => void;
} {
  const [backwards, setBackwards] = useState(false);
  const [fallGlitch, setFallGlitch] = useState(false);
  const [ducks, setDucks] = useState<RoamingDuck[]>([]);
  const [errorBoxes, setErrorBoxes] = useState<MultiplyingErrorBox[]>([]);
  const [escCount, setEscCount] = useState(0);

  const escTimesRef = useRef<number[]>([]);
  const errorTimerRef = useRef<number | null>(null);
  const errorEndTimerRef = useRef<number | null>(null);

  const clearAllEggs = useCallback(() => {
    setBackwards(false);
    setFallGlitch(false);
    setDucks([]);
    setErrorBoxes([]);
    setEscCount(0);
    escTimesRef.current = [];
    if (errorTimerRef.current) window.clearInterval(errorTimerRef.current);
    if (errorEndTimerRef.current) window.clearTimeout(errorEndTimerRef.current);
  }, []);

  const triggerErrorStorm = useCallback(() => {
    if (errorTimerRef.current) window.clearInterval(errorTimerRef.current);
    if (errorEndTimerRef.current) window.clearTimeout(errorEndTimerRef.current);

    const spawnOne = () => {
      const w = Math.max(300, window.innerWidth - 310);
      const h = Math.max(200, window.innerHeight - 170);
      setErrorBoxes((prev) => {
        if (prev.length >= 24) return prev;
        return [
          ...prev,
          {
            id: Date.now() + Math.random(),
            x: Math.round(30 + Math.random() * w),
            y: Math.round(70 + Math.random() * h),
            code: `0x11${Math.floor(10 + Math.random() * 89)}`,
          },
        ];
      });
    };

    spawnOne();
    errorTimerRef.current = window.setInterval(spawnOne, 2400);
    // Automatically stops multiplying & clears after 30 seconds
    errorEndTimerRef.current = window.setTimeout(() => {
      if (errorTimerRef.current) window.clearInterval(errorTimerRef.current);
      setErrorBoxes([]);
    }, 30000);
  }, []);

  // Keyboard listener: Shift + BACKWARDS / DUCK / ERROR / FALL, and Esc x3 to clear all
  useEffect(() => {
    let buffer = '';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const now = Date.now();
        const recent = [...escTimesRef.current.filter((t) => now - t < 2000), now];
        escTimesRef.current = recent;
        setEscCount(recent.length);
        if (recent.length >= 3) {
          clearAllEggs();
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!e.shiftKey || e.key.length !== 1) return;

      buffer = (buffer + e.key.toUpperCase()).slice(-12);

      if (buffer.endsWith('BACKWARDS')) {
        setBackwards((v) => !v);
        buffer = '';
      } else if (buffer.endsWith('DUCK')) {
        setDucks((prev) => {
          if (prev.length >= 20) return prev; // Max 20 ducks
          const angle = Math.random() * Math.PI * 2;
          const speed = 2.1 + Math.random() * 1.4;
          return [
            ...prev,
            {
              id: Date.now() + Math.random(),
              x: Math.round(60 + Math.random() * Math.max(200, window.innerWidth - 140)),
              y: Math.round(120 + Math.random() * Math.max(150, window.innerHeight - 200)),
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
            },
          ];
        });
        buffer = '';
      } else if (buffer.endsWith('ERROR')) {
        triggerErrorStorm();
        buffer = '';
      } else if (buffer.endsWith('FALL')) {
        setFallGlitch((v) => !v);
        buffer = '';
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearAllEggs, triggerErrorStorm]);

  // Animate roaming ducks
  useEffect(() => {
    if (ducks.length === 0) return;
    const timer = window.setInterval(() => {
      setDucks((prev) =>
        prev.map((d) => {
          let nx = d.x + d.vx * 3;
          let ny = d.y + d.vy * 3;
          let vx = d.vx;
          let vy = d.vy;
          const maxX = Math.max(200, window.innerWidth - 60);
          const maxY = Math.max(200, window.innerHeight - 60);
          if (nx < 10 || nx > maxX) vx = -vx;
          if (ny < 70 || ny > maxY) vy = -vy;
          nx = Math.max(10, Math.min(maxX, nx));
          ny = Math.max(70, Math.min(maxY, ny));
          return { ...d, x: nx, y: ny, vx, vy };
        }),
      );
    }, 60);
    return () => window.clearInterval(timer);
  }, [ducks.length]);

  const dismissErrorBox = useCallback((id: number) => {
    setErrorBoxes((prev) => prev.filter((b) => b.id !== id));
  }, []);

  return {
    eggs: { backwards, fallGlitch, ducks, errorBoxes, escCount },
    clearAllEggs,
    dismissErrorBox,
  };
}

export function EasterEggOverlay({
  eggs,
  onClearAll,
  onDismissError,
}: {
  eggs: EasterEggState;
  onClearAll: () => void;
  onDismissError: (id: number) => void;
}) {
  const hasAny =
    eggs.backwards || eggs.fallGlitch || eggs.ducks.length > 0 || eggs.errorBoxes.length > 0;
  if (!hasAny) return null;

  return (
    <>
      {/* Active Easter Egg Control Pill (Esc x3 hint) */}
      <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[75] px-3.5 py-1.5 rounded-full bg-slate-900/95 text-white text-[11px] font-semibold shadow-xl flex items-center gap-2.5 print:hidden">
        <span>
          Easter Egg đang bật
          {eggs.ducks.length > 0 ? ` · ${eggs.ducks.length}/20 vịt` : ''}
          {eggs.errorBoxes.length > 0 ? ` · ${eggs.errorBoxes.length} khung lỗi (30s)` : ''}
          {eggs.fallGlitch ? ' · Glitch Menu' : ''}
          {eggs.backwards ? ' · Lật ngược' : ''}
        </span>
        <span className="font-mono text-amber-300">
          Nhấn Esc 3 lần ({eggs.escCount}/3)
        </span>
        <button
          type="button"
          onClick={onClearAll}
          className="px-2 py-0.5 rounded bg-white text-slate-900 font-bold"
        >
          Tắt hết
        </button>
      </div>

      {/* Roaming Ducks (up to 20) */}
      {eggs.ducks.map((duck) => (
        <div
          key={duck.id}
          style={{
            left: `${duck.x}px`,
            top: `${duck.y}px`,
            transform: duck.vx < 0 ? 'scaleX(-1)' : undefined,
          }}
          className="fixed z-[65] pointer-events-none select-none print:hidden"
        >
          <div className="animate-duck-waddle">
            <svg viewBox="0 0 16 16" className="w-11 h-11 drop-shadow" shapeRendering="crispEdges">
              <rect x="6" y="2" width="5" height="4" fill="#facc15" />
              <rect x="11" y="4" width="3" height="2" fill="#f97316" />
              <rect x="9" y="3" width="1" height="1" fill="#0f172a" />
              <rect x="3" y="6" width="9" height="5" fill="#facc15" />
              <rect x="2" y="5" width="2" height="2" fill="#eab308" />
              <rect x="5" y="11" width="2" height="2" fill="#f97316" />
              <rect x="8" y="11" width="2" height="2" fill="#f97316" />
            </svg>
          </div>
        </div>
      ))}

      {/* Multiplying Error Boxes (30s storm) */}
      {eggs.errorBoxes.map((box) => (
        <div
          key={box.id}
          style={{ left: `${box.x}px`, top: `${box.y}px` }}
          className="fixed z-[72] w-72 rounded-md border-2 border-red-600 bg-slate-100 text-slate-900 shadow-2xl overflow-hidden text-xs print:hidden"
        >
          <div className="bg-red-600 text-white px-2.5 py-1 flex items-center justify-between font-bold text-[11px]">
            <span className="inline-flex items-center gap-1">
              <AlertOctagon className="w-3.5 h-3.5" />
              OceanEDU_Error_{box.code}
            </span>
            <button
              type="button"
              onClick={() => onDismissError(box.id)}
              className="hover:bg-red-700 rounded p-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="p-3 space-y-2">
            <p className="font-medium">
              Phát hiện Easter Egg <span className="font-mono">Shift+ERROR</span>! Hộp thoại tự tắt
              sau 30 giây hoặc bấm <strong>Esc 3 lần</strong>.
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onDismissError(box.id)}
                className="px-3 py-0.5 text-[11px] font-bold border border-slate-400 bg-white hover:bg-slate-200 rounded"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      ))}
    </>
  );
}
