import { useMemo, useState } from 'react';
import { AlertTriangle, FileText, MessageSquare, Phone, Printer, Search } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatPercentage,
  getAttendanceToneClass,
  getGradeToneClass,
} from '../lib/academic';
import type { AlertType } from '../types';

interface AlertsViewProps {
  onSelectStudent: (studentId: string, initialTab?: 'overview' | 'contacts' | 'logs') => void;
  onOpenReportCard: (studentId: string) => void;
}

export function AlertsView({ onSelectStudent, onOpenReportCard }: AlertsViewProps) {
  const { alerts, students, metricsByStudent, settings } = useWorkspace();
  const [filter, setFilter] = useState<'all' | 'grades' | 'attendance' | 'missing'>('all');
  const [reportSearch, setReportSearch] = useState('');

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (filter === 'all') return true;
      if (filter === 'grades') return a.type === 'low_grade';
      if (filter === 'attendance')
        return a.type === 'low_attendance' || a.type === 'unexcused_absences';
      if (filter === 'missing') return a.type === 'missing_work';
      return true;
    });
  }, [alerts, filter]);

  const alertTypeLabel = (type: AlertType): string => {
    if (type === 'low_grade') return 'Low Grade';
    if (type === 'low_attendance') return 'Low Attendance';
    if (type === 'unexcused_absences') return 'Unexcused Absences';
    return 'Missing Work';
  };

  const filteredReportStudents = useMemo(() => {
    const q = reportSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (!q) return true;
      return (
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.gradeLevel.toLowerCase().includes(q)
      );
    });
  }, [reportSearch, students]);

  return (
    <div className="space-y-8">
      {/* Automated Alerts Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Automated Low-Grade &amp; Absence Alerts
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active rules: Average &lt; {settings.lowGradeThreshold}% · Attendance &lt;{' '}
              {settings.lowAttendanceThreshold}% · Unexcused absences &ge;{' '}
              {settings.maxUnexcusedAbsences}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(
              [
                { id: 'all', label: `All (${alerts.length})` },
                {
                  id: 'grades',
                  label: `Grades (${alerts.filter((a) => a.type === 'low_grade').length})`,
                },
                {
                  id: 'attendance',
                  label: `Attendance (${alerts.filter((a) => a.type === 'low_attendance' || a.type === 'unexcused_absences').length})`,
                },
                {
                  id: 'missing',
                  label: `Missing (${alerts.filter((a) => a.type === 'missing_work').length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredAlerts.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-emerald-700">No alerts in this category</p>
              <p className="text-xs text-slate-500 mt-1">
                All active students are currently above configured thresholds.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center flex-wrap gap-2 text-sm">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          alert.severity === 'critical' ? 'text-red-600' : 'text-amber-600'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => onSelectStudent(alert.studentId, 'overview')}
                        className="font-semibold text-slate-900 hover:text-indigo-600 text-left"
                      >
                        {alert.studentName}
                      </button>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-mono text-slate-500">{alert.studentCode}</span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-500">
                        {alert.gradeLevel} ({alert.homeroom})
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span
                        className={`text-xs font-semibold ${
                          alert.severity === 'critical' ? 'text-red-700' : 'text-amber-700'
                        }`}
                      >
                        {alert.severity === 'critical' ? 'Critical' : 'Warning'} ·{' '}
                        {alertTypeLabel(alert.type)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 font-medium mt-1 pl-6">{alert.headline}</p>
                    <p className="text-xs text-slate-500 mt-0.5 pl-6">{alert.detail}</p>
                  </div>

                  <div className="flex items-center gap-4 pl-6 lg:pl-0 shrink-0">
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums whitespace-nowrap ${
                        alert.severity === 'critical' ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {alert.metricLabel}
                    </span>
                    <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(alert.studentId, 'contacts')}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 whitespace-nowrap"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        Guardian
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectStudent(alert.studentId, 'logs')}
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Log Contact
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReportCard(alert.studentId)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Report
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Printable Report Cards Directory */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Printable Student Report Cards</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Select any student to inspect course percentages, attendance totals, add remarks, and
              print or save as PDF
            </p>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={reportSearch}
              onChange={(e) => setReportSearch(e.target.value)}
              placeholder="Find student report card..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500 w-56"
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Grade &amp; Homeroom</th>
                  <th className="py-3 px-4 text-right">Term Grade</th>
                  <th className="py-3 px-4 text-right">Attendance</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredReportStudents.map((st) => {
                  const m = metricsByStudent.get(st.id);
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-900 block">
                          {st.firstName} {st.lastName}
                        </span>
                        <span className="text-xs font-mono text-slate-500">{st.studentCode}</span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {st.gradeLevel} · {st.homeroom}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums text-xs font-semibold ${getGradeToneClass(m?.overallPercentage ?? null)}`}
                      >
                        {formatPercentage(m?.overallPercentage ?? null)} {m?.overallLetter ?? ''}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums text-xs ${getAttendanceToneClass(m?.attendanceRate ?? null)}`}
                      >
                        {formatPercentage(m?.attendanceRate ?? null)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenReportCard(st.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Preview &amp; Print
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
