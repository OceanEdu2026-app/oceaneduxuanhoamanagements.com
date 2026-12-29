import { useState } from 'react';
import { Columns3, Download, FileSpreadsheet, FileText, Image as ImageIcon, Printer } from 'lucide-react';
import { useOcean } from '../OceanContext';
import {
  exportTableToExcel,
  exportTableToImage,
  exportTableToPdf,
  printThemedTable,
  type ExportColumn,
  type ExportRow,
} from '../exportUtils';
import type { ModuleId } from '../types';

interface ExportBarProps {
  moduleId: ModuleId;
  title: string;
  subtitle?: string;
  filenameBase: string;
  columns: ExportColumn[];
  rows: ExportRow[];
  selectedRowIds?: string[];
}

export function ExportBar({
  moduleId,
  title,
  subtitle,
  filenameBase,
  columns,
  rows,
  selectedRowIds,
}: ExportBarProps) {
  const { activeTheme, can, notify } = useOcean();
  const [selectedCols, setSelectedCols] = useState<string[]>(() => columns.map((c) => c.key));
  const [showColPicker, setShowColPicker] = useState(false);

  if (!can(moduleId, 'exportPrint')) {
    return null;
  }

  const effectiveRowIds =
    selectedRowIds && selectedRowIds.length > 0 ? selectedRowIds : rows.map((r) => r.id);

  const buildPayload = () => ({
    title,
    subtitle,
    filenameBase,
    columns,
    rows,
    selectedColumnKeys: selectedCols.length > 0 ? selectedCols : columns.map((c) => c.key),
    selectedRowIds: effectiveRowIds,
    theme: activeTheme,
  });

  const toggleCol = (key: string) => {
    setSelectedCols((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  return (
    <div className="relative inline-flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => setShowColPicker((v) => !v)}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] whitespace-nowrap"
        title="Chọn cột muốn xuất"
      >
        <Columns3 className="w-3.5 h-3.5" />
        Cột ({selectedCols.length}/{columns.length})
      </button>

      <button
        type="button"
        onClick={() => {
          exportTableToExcel(buildPayload());
          notify('success', `Đã xuất Excel (${effectiveRowIds.length} dòng).`);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] whitespace-nowrap"
      >
        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
        Excel
      </button>

      <button
        type="button"
        onClick={() => {
          exportTableToPdf(buildPayload());
          notify('success', `Đã xuất PDF theo giao diện ${activeTheme.name}.`);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] whitespace-nowrap"
      >
        <FileText className="w-3.5 h-3.5 text-red-600" />
        PDF
      </button>

      <button
        type="button"
        onClick={() => {
          exportTableToImage(buildPayload(), 'png');
          notify('success', 'Đã xuất ảnh PNG theo giao diện hiện tại.');
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] whitespace-nowrap"
      >
        <ImageIcon className="w-3.5 h-3.5 text-sky-600" />
        PNG
      </button>

      <button
        type="button"
        onClick={() => {
          exportTableToImage(buildPayload(), 'jpg');
          notify('success', 'Đã xuất ảnh JPG theo giao diện hiện tại.');
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5 text-amber-600" />
        JPG
      </button>

      <button
        type="button"
        onClick={() => printThemedTable(buildPayload())}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface)] hover:bg-[var(--oe-surface-alt)] whitespace-nowrap"
      >
        <Printer className="w-3.5 h-3.5" />
        Print
      </button>

      {showColPicker && (
        <div className="absolute right-0 top-10 z-40 w-60 p-3 oe-surface shadow-lg space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold pb-1.5 border-b border-[var(--oe-border)]">
            <span>Chọn cột xuất file</span>
            <button
              type="button"
              onClick={() => setSelectedCols(columns.map((c) => c.key))}
              className="text-[11px] text-[var(--oe-accent)] hover:underline"
            >
              Tất cả
            </button>
          </div>
          <div className="max-h-48 overflow-y-auto space-y-1">
            {columns.map((col) => (
              <label
                key={col.key}
                className="flex items-center gap-2 text-xs py-0.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedCols.includes(col.key)}
                  onChange={() => toggleCol(col.key)}
                />
                <span className="truncate">{col.label}</span>
              </label>
            ))}
          </div>
          <p className="text-[11px] text-[var(--oe-muted)] pt-1 border-t border-[var(--oe-border)]">
            Đang chọn {effectiveRowIds.length}/{rows.length} hàng dữ liệu.
          </p>
        </div>
      )}
    </div>
  );
}
