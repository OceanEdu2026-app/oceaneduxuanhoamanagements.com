import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Database,
  FileText,
  Plus,
  UserCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatPercentage,
  getAttendanceToneClass,
  getGradeToneClass,
  getTodayIsoDate,
  percentageToLetter,
} from '../lib/academic';
import type { NavigationView } from '../types';

interface DashboardViewProps {
  onNavigate: (view: NavigationView) => void;
  onSelectStudent: (studentId: string, initialTab?: 'overview' | 'contacts' | 'logs') => void;
  onOpenReportCard: (studentId: string) => void;
  onOpenAddStudent: () => void;
}

export function DashboardView({
  onNavigate,
  onSelectStudent,
  onOpenReportCard,
  onOpenAddStudent,
}: DashboardViewProps) {
  const {
    students,
    assignments,
    attendanceRecords,
    metricsByStudent,
    alerts,
    settings,
    dataLoading,
    canManageStaff,
    canManageStudents,
    loadSampleWorkspace,
  } = useWorkspace();

  const [seeding, setSeeding] = useState(false);
  const today = getTodayIsoDate();

  const summary = useMemo(() => {
    const activeStudents = students.filter((s) => s.enrollmentStatus === 'active');
    let gradeSum = 0;
    let gradeCount = 0;
    let attSum = 0;
    let attCount = 0;

    const letterCounts: Record<'A' | 'B' | 'C' | 'D' | 'F', number> = {
      A: 0,
      B: 0,
      C: 0,
      D: 0,
      F: 0,
    };

    for (const s of activeStudents) {
      const m = metricsByStudent.get(s.id);
      if (!m) continue;
      if (m.overallPercentage !== null) {
        gradeSum += m.overallPercentage;
        gradeCount += 1;
        if (m.overallLetter !== '—') {
          letterCounts[m.overallLetter] += 1;
        }
      }
      if (m.attendanceRate !== null) {
        attSum += m.attendanceRate;
        attCount += 1;
      }
    }

    const avgGrade = gradeCount > 0 ? gradeSum / gradeCount : null;
    const avgAttendance = attCount > 0 ? attSum / attCount : null;

    const todayRecords = attendanceRecords.filter((r) => r.date === today);
    const todayPresentOrLate = todayRecords.filter(
      (r) => r.status === 'present' || r.status === 'late',
    ).length;

    const gradeChartData = [
      { letter: 'A (90–100)', count: letterCounts.A, fill: '#4f46e5' },
      { letter: 'B (80–89)', count: letterCounts.B, fill: '#6366f1' },
      { letter: 'C (70–79)', count: letterCounts.C, fill: '#64748b' },
      { letter: 'D (60–69)', count: letterCounts.D, fill: '#d97706' },
      { letter: 'F (<60)', count: letterCounts.F, fill: '#dc2626' },
    ];

    // Daily attendance rates across recorded dates (last 7 distinct dates)
    const dateGroups = new Map<string, { attended: number; total: number }>();
    for (const rec of attendanceRecords) {
      const g = dateGroups.get(rec.date) || { attended: 0, total: 0 };
      g.total += 1;
      if (rec.status === 'present' || rec.status === 'late') g.attended += 1;
      dateGroups.set(rec.date, g);
    }

    const attendanceTrend = Array.from(dateGroups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-7)
      .map(([date, stats]) => ({
        date: date.slice(5),
        rate: stats.total > 0 ? Math.round((stats.attended / stats.total) * 100) : 0,
        recorded: stats.total,
      }));

    return {
      activeCount: activeStudents.length,
      totalCount: students.length,
      avgGrade,
      avgLetter: percentageToLetter(avgGrade),
      avgAttendance,
      todayMarkedCount: todayRecords.length,
      todayPresentOrLate,
      criticalAlerts: alerts.filter((a) => a.severity === 'critical').length,
      warningAlerts: alerts.filter((a) => a.severity === 'warning').length,
      gradeChartData,
      attendanceTrend,
    };
  }, [alerts, attendanceRecords, metricsByStudent, students, today]);

  const handleLoadSample = async () => {
    setSeeding(true);
    try {
      await loadSampleWorkspace();
    } finally {
      setSeeding(false);
    }
  };

  if (dataLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="p-5 animate-pulse">
              <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
              <div className="h-7 w-20 bg-slate-200 rounded mb-2" />
              <div className="h-3 w-32 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-72 bg-white border border-slate-200 rounded-xl p-6 animate-pulse" />
          <div className="h-72 bg-white border border-slate-200 rounded-xl p-6 animate-pulse" />
        </div>
      </div>
    );
  }

  if (students.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 max-w-3xl">
        <p className="text-xs font-medium text-indigo-600 mb-2">
          {settings.schoolName} · {settings.academicTerm}
        </p>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Your school ledger is ready for students
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed mt-3 max-w-xl">
          Add your first student manually, import an existing roster via CSV, or populate a compact
          8-student starter school dataset to explore gradebooks, daily roll call, guardian contact
          logs, automated risk alerts, and printable report cards right away.
        </p>

        <div className="flex flex-wrap items-center gap-3 mt-6">
          {canManageStaff && !settings.seededSampleData && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleLoadSample()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Loading Sample School Roster...' : 'Load Sample Roster (8 Students)'}
            </button>
          )}
          {canManageStudents && (
            <button
              type="button"
              onClick={onOpenAddStudent}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add First Student
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4-column flat KPI strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active Students</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {summary.activeCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.totalCount} total enrolled · {assignments.length} assignments
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">School Grade Average</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span
              className={`text-2xl font-bold font-mono tabular-nums ${getGradeToneClass(summary.avgGrade)}`}
            >
              {formatPercentage(summary.avgGrade)}
            </span>
            <span className="text-sm font-semibold font-mono text-slate-600">
              {summary.avgLetter}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Alert below {settings.lowGradeThreshold}% ({percentageToLetter(settings.lowGradeThreshold - 1)})
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Cumulative Attendance</p>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${getAttendanceToneClass(summary.avgAttendance)}`}
          >
            {formatPercentage(summary.avgAttendance)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Today ({today}): {summary.todayMarkedCount > 0 ? `${summary.todayPresentOrLate}/${summary.todayMarkedCount} present` : 'Not marked yet'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Active Risk Alerts</p>
          <p
            className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
              alerts.length > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {alerts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.criticalAlerts} critical · {summary.warningAlerts} warning
          </p>
        </div>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Grade Distribution (A–F)</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Current cumulative standing across active students
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('gradebook')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0"
            >
              Open Gradebook
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-56 w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={summary.gradeChartData}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="letter"
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" name="Students" radius={[4, 4, 0, 0]} maxBarSize={42}>
                  {summary.gradeChartData.map((entry) => (
                    <Cell key={entry.letter} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Recent Daily Attendance</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Percentage present or late over the last 7 recorded days
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0"
            >
              Take Roll Call
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {summary.attendanceTrend.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <UserCheck className="w-6 h-6 text-slate-400 mb-2" />
              <p className="text-sm font-medium text-slate-700">No attendance logged yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Record today&apos;s roll call to see daily attendance trends.
              </p>
            </div>
          ) : (
            <div className="h-56 w-full mt-auto">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={summary.attendanceTrend}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: '#475569', fontSize: 11 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v: number) => `${v}%`}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0}%`, 'Attended']}
                    cursor={{ fill: '#f1f5f9' }}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="rate"
                    name="Attendance %"
                    fill="#4f46e5"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={38}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Attention Needed Queue & Top Roster Snapshot */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Automated Risk Alerts</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Flagged automatically from grades below {settings.lowGradeThreshold}% or attendance
                below {settings.lowAttendanceThreshold}%
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('alerts')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0"
            >
              View All ({alerts.length})
            </button>
          </div>

          {alerts.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-emerald-700">All students in good standing</p>
              <p className="text-xs text-slate-500 mt-1">
                No students currently breach low-grade or chronic-absence thresholds.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {alerts.slice(0, 6).map((alert) => (
                <div
                  key={alert.id}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          alert.severity === 'critical' ? 'text-red-600' : 'text-amber-600'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => onSelectStudent(alert.studentId, 'overview')}
                        className="font-semibold text-slate-900 hover:text-indigo-600 truncate text-left"
                      >
                        {alert.studentName}
                      </button>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs font-mono text-slate-500">{alert.studentCode}</span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-500">{alert.gradeLevel}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 pl-6">{alert.headline}</p>
                  </div>

                  <div className="flex items-center gap-4 pl-6 sm:pl-0 shrink-0">
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums whitespace-nowrap ${
                        alert.severity === 'critical' ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {alert.metricLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectStudent(alert.studentId, 'logs')}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap"
                    >
                      Log Outreach
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Student Standing Snapshot</h2>
              <p className="text-xs text-slate-500 mt-0.5">Quick jump to profiles &amp; report cards</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0"
            >
              Full Roster
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Student</th>
                  <th className="py-2.5 px-3 text-right">Grade</th>
                  <th className="py-2.5 px-3 text-right">Attend.</th>
                  <th className="py-2.5 px-4 text-right">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {students.slice(0, 8).map((st) => {
                  const m = metricsByStudent.get(st.id);
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(st.id, 'overview')}
                          className="font-medium text-slate-900 hover:text-indigo-600 text-left block truncate max-w-[160px]"
                        >
                          {st.firstName} {st.lastName}
                        </button>
                        <span className="text-xs text-slate-500">
                          {st.gradeLevel} · {st.homeroom}
                        </span>
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums text-xs font-semibold ${getGradeToneClass(m?.overallPercentage ?? null)}`}
                      >
                        {formatPercentage(m?.overallPercentage ?? null)} {m?.overallLetter ?? ''}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums text-xs ${getAttendanceToneClass(m?.attendanceRate ?? null)}`}
                      >
                        {formatPercentage(m?.attendanceRate ?? null)}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenReportCard(st.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600 whitespace-nowrap"
                          title="Preview printable report card"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Card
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
