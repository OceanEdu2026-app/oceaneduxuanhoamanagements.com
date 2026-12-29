import React, { useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

interface ResponsiveTableFrameProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * On Desktop/PC: expands naturally.
 * On Tablet & Mobile (<lg): starts in a compact scrollable mini-frame with an Expand/Collapse toggle.
 */
export function ResponsiveTableFrame({
  title,
  children,
  className = '',
}: ResponsiveTableFrameProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`oe-surface overflow-hidden ${className}`}>
      <div className="flex lg:hidden items-center justify-between px-3 py-2 border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-xs">
        <span className="font-semibold truncate">{title || 'Khung bảng cuộn nhanh'}</span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="px-2 py-1 rounded border border-[var(--oe-border)] bg-[var(--oe-surface)] font-semibold inline-flex items-center gap-1 shrink-0"
        >
          {expanded ? (
            <>
              <Minimize2 className="w-3 h-3" /> Thu gọn
            </>
          ) : (
            <>
              <Maximize2 className="w-3 h-3" /> Mở rộng
            </>
          )}
        </button>
      </div>
      <div
        className={`overflow-x-auto ${
          expanded ? 'max-h-none' : 'max-h-[360px] overflow-y-auto lg:max-h-none lg:overflow-y-visible'
        }`}
      >
        {children}
      </div>
    </div>
  );
}
