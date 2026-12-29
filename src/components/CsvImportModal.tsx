import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, Upload, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { parseStudentRosterCsv, SAMPLE_IMPORT_CSV } from '../lib/csv';

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
}

export function CsvImportModal({ open, onClose }: CsvImportModalProps) {
  const { settings, importStudentsBatch } = useWorkspace();
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);

  const parsedRows = useMemo(
    () => (csvText.trim() ? parseStudentRosterCsv(csvText, settings.courses) : []),
    [csvText, settings.courses],
  );

  const validCount = useMemo(
    () => parsedRows.filter((r) => r.errors.length === 0).length,
    [parsedRows],
  );
  const errorCount = parsedRows.length - validCount;

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (validCount === 0) return;
    setImporting(true);
    try {
      await importStudentsBatch(parsedRows);
      setCsvText('');
      onClose();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl my-8 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Import Student Roster (CSV)</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Supports student profile columns plus optional primary guardian contact details
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" />
              Choose .csv File
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={() => setCsvText(SAMPLE_IMPORT_CSV)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Insert Sample CSV Template
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              CSV Content (Headers: studentCode, firstName, lastName, gradeLevel, homeroom, courses,
              guardianName, guardianPhone, guardianEmail)
            </label>
            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Paste CSV rows here or select a .csv file above..."
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
            />
          </div>

          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">
                  Validation Preview ({parsedRows.length} rows detected)
                </span>
                <span className="font-mono tabular-nums text-slate-600">
                  <strong className="text-emerald-700">{validCount}</strong> valid ·{' '}
                  <strong className={errorCount > 0 ? 'text-red-700' : 'text-slate-500'}>
                    {errorCount}
                  </strong>{' '}
                  with errors
                </span>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-56">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-3">Row</th>
                      <th className="py-2 px-3">Code</th>
                      <th className="py-2 px-3">Student</th>
                      <th className="py-2 px-3">Placement</th>
                      <th className="py-2 px-3">Primary Guardian</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {parsedRows.map((row) => (
                      <tr key={row.rowIndex}>
                        <td className="py-2 px-3 font-mono text-slate-500">{row.rowIndex}</td>
                        <td className="py-2 px-3 font-mono text-slate-800">{row.studentCode}</td>
                        <td className="py-2 px-3 font-medium text-slate-900">
                          {row.firstName} {row.lastName}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {row.gradeLevel} · {row.homeroom}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {row.primaryGuardianName || '—'}
                        </td>
                        <td className="py-2 px-3">
                          {row.errors.length === 0 ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                              <AlertCircle className="w-3.5 h-3.5" />
                              {row.errors.join(', ')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={importing || validCount === 0}
            onClick={() => void handleImport()}
            className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 rounded-lg"
          >
            {importing ? 'Importing...' : `Import ${validCount} Valid Students`}
          </button>
        </div>
      </div>
    </div>
  );
}
