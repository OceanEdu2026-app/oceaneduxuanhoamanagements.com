import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import type { OceanTheme } from './themes';

export interface ExportColumn {
  key: string;
  label: string;
}

export interface ExportRow {
  id: string;
  cells: Record<string, string | number>;
}

export interface ExportPayload {
  title: string;
  subtitle?: string;
  filenameBase: string;
  columns: ExportColumn[];
  rows: ExportRow[];
  selectedColumnKeys: string[];
  selectedRowIds: string[];
  theme: OceanTheme;
}

function getFilteredData(payload: ExportPayload) {
  const activeCols = payload.columns.filter((c) => payload.selectedColumnKeys.includes(c.key));
  const cols = activeCols.length > 0 ? activeCols : payload.columns;
  const activeRows = payload.rows.filter((r) => payload.selectedRowIds.includes(r.id));
  const rows = activeRows.length > 0 ? activeRows : payload.rows;
  return { cols, rows };
}

/** Export Excel (.xlsx) preserving only selected rows & columns */
export function exportTableToExcel(payload: ExportPayload): void {
  const { cols, rows } = getFilteredData(payload);
  const aoa: (string | number)[][] = [
    [payload.title],
    [payload.subtitle || `Theme: ${payload.theme.name} | Exported ${new Date().toLocaleString('vi-VN')}`],
    [],
    cols.map((c) => c.label),
    ...rows.map((r) => cols.map((c) => r.cells[c.key] ?? '')),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = cols.map((c) => ({ wch: Math.max(14, c.label.length + 6) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'OceanEDU');
  XLSX.writeFile(wb, `${payload.filenameBase}.xlsx`);
}

/** Renders a crisp Canvas2D table matching the exact active Theme colors & font (works for PNG, JPG, and PDF with zero Tailwind oklch issues) */
function renderThemedTableCanvas(payload: ExportPayload): HTMLCanvasElement {
  const { cols, rows } = getFilteredData(payload);
  const { theme } = payload;

  const scale = 2;
  const paddingX = 28;
  const paddingY = 26;
  const headerBlockHeight = 64;
  const rowHeight = 32;
  const colWidths = cols.map((col) => {
    const maxLen = Math.max(
      col.label.length,
      ...rows.slice(0, 60).map((r) => String(r.cells[col.key] ?? '').length),
    );
    return Math.min(260, Math.max(96, maxLen * 7.5 + 24));
  });

  const tableWidth = colWidths.reduce((a, b) => a + b, 0);
  const width = Math.max(760, tableWidth + paddingX * 2);
  const height = paddingY * 2 + headerBlockHeight + (rows.length + 1) * rowHeight + 24;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  // Theme background
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, width, height);

  // Surface card
  ctx.fillStyle = theme.surface;
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.fillRect(paddingX - 10, paddingY - 10, width - (paddingX - 10) * 2, height - (paddingY - 10) * 2);
  ctx.strokeRect(paddingX - 10, paddingY - 10, width - (paddingX - 10) * 2, height - (paddingY - 10) * 2);

  // Title & Subtitle
  const fontName = theme.font.split(',')[0].replace(/"/g, '').trim() || 'sans-serif';
  ctx.fillStyle = theme.accent;
  ctx.font = `700 18px ${fontName}, sans-serif`;
  ctx.fillText(payload.title, paddingX, paddingY + 18);

  ctx.fillStyle = theme.muted;
  ctx.font = `400 11px ${fontName}, sans-serif`;
  ctx.fillText(
    payload.subtitle ||
      `Ocean EDU v1.1 · Giao diện: ${theme.name} · ${rows.length} dòng × ${cols.length} cột`,
    paddingX,
    paddingY + 38,
  );

  // Table header
  const tableTop = paddingY + headerBlockHeight;
  ctx.fillStyle = theme.accent;
  ctx.fillRect(paddingX, tableTop, tableWidth, rowHeight);

  ctx.fillStyle = theme.accentFg;
  ctx.font = `600 12px ${fontName}, sans-serif`;
  let curX = paddingX;
  cols.forEach((col, i) => {
    ctx.fillText(col.label.slice(0, 28), curX + 10, tableTop + 20);
    curX += colWidths[i];
  });

  // Table rows
  rows.forEach((row, rIdx) => {
    const y = tableTop + (rIdx + 1) * rowHeight;
    ctx.fillStyle = rIdx % 2 === 0 ? theme.surface : theme.surfaceAlt;
    ctx.fillRect(paddingX, y, tableWidth, rowHeight);

    ctx.strokeStyle = theme.border;
    ctx.beginPath();
    ctx.moveTo(paddingX, y + rowHeight);
    ctx.lineTo(paddingX + tableWidth, y + rowHeight);
    ctx.stroke();

    ctx.fillStyle = theme.text;
    ctx.font = `400 11.5px ${fontName}, sans-serif`;
    let x = paddingX;
    cols.forEach((col, cIdx) => {
      const val = String(row.cells[col.key] ?? '');
      const maxChars = Math.max(8, Math.floor((colWidths[cIdx] - 18) / 6.8));
      const text = val.length > maxChars ? `${val.slice(0, maxChars - 1)}…` : val;
      ctx.fillText(text, x + 10, y + 20);
      x += colWidths[cIdx];
    });
  });

  // Outer table border
  ctx.strokeStyle = theme.border;
  ctx.strokeRect(paddingX, tableTop, tableWidth, (rows.length + 1) * rowHeight);

  return canvas;
}

export function exportTableToImage(payload: ExportPayload, format: 'png' | 'jpg'): void {
  const canvas = renderThemedTableCanvas(payload);
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const dataUrl = canvas.toDataURL(mime, 0.94);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${payload.filenameBase}.${format}`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportTableToPdf(payload: ExportPayload): void {
  const canvas = renderThemedTableCanvas(payload);
  const imgData = canvas.toDataURL('image/png');
  const orientation = canvas.width >= canvas.height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'pt',
    format: 'a4',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 24;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2;

  const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
  const renderW = canvas.width * ratio;
  const renderH = canvas.height * ratio;

  pdf.addImage(imgData, 'PNG', margin, margin, renderW, renderH);
  pdf.save(`${payload.filenameBase}.pdf`);
}

export function printThemedTable(payload: ExportPayload): void {
  const { cols, rows } = getFilteredData(payload);
  const { theme } = payload;

  const esc = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const html = `<!doctype html>
  <html lang="vi">
  <head>
    <meta charset="utf-8" />
    <title>${esc(payload.title)}</title>
    <style>
      body { font-family: ${theme.font}; background: ${theme.bg}; color: ${theme.text}; margin: 24px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      h1 { color: ${theme.accent}; font-size: 20px; margin: 0 0 4px 0; }
      p { color: ${theme.muted}; font-size: 12px; margin: 0 0 16px 0; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; background: ${theme.surface}; }
      th { background: ${theme.accent}; color: ${theme.accentFg}; text-align: left; padding: 8px 10px; border: 1px solid ${theme.border}; }
      td { padding: 7px 10px; border: 1px solid ${theme.border}; }
      tr:nth-child(even) td { background: ${theme.surfaceAlt}; }
    </style>
  </head>
  <body>
    <h1>${esc(payload.title)}</h1>
    <p>${esc(payload.subtitle || `Ocean EDU v1.1 · Giao diện: ${theme.name}`)}</p>
    <table>
      <thead><tr>${cols.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead>
      <tbody>
        ${rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(r.cells[c.key] ?? '')}</td>`).join('')}</tr>`).join('')}
      </tbody>
    </table>
  </body>
  </html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => document.body.removeChild(iframe), 1200);
    }, 250);
  }
}
