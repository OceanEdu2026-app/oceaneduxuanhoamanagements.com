import { useEffect, useMemo, useState } from 'react';
import { Printer, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatPercentage, getTodayIsoDate, percentageToLetter } from '../lib/academic';
import type { GuardianContacts } from '../types';

interface ReportCardModalProps {
  studentId: string | null;
  onClose: () => void;
}

export function ReportCardModal({ studentId, onClose }: ReportCardModalProps) {
  const {
    students,
    assignments,
    gradeEntries,
    metricsByStudent,
    settings,
    staffProfile,
    fetchGuardianContacts,
  } = useWorkspace();

  const student = useMemo(
    () => students.find((s) => s.id === studentId) || null,
    [studentId, students],
  );
  const metrics = student ? metricsByStudent.get(student.id) : undefined;

  const [contacts, setContacts] = useState<GuardianContacts | null>(null);
  const [remarks, setRemarks] = useState('');
  const [includeAssignments, setIncludeAssignments] = useState(true);

  useEffect(() => {
    if (!student) return;
    setRemarks(student.advisorNote || '');
    let cancelled = false;
    fetchGuardianContacts(student.id).then((c) => {
      if (!cancelled) setContacts(c);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchGuardianContacts, student]);

  const studentAssignmentRows = useMemo(() => {
    if (!student) return [];
    const entryByAsgn = new Map(
      gradeEntries.filter((g) => g.studentId === student.id).map((g) => [g.assignmentId, g]),
    );
    return assignments
      .filter((a) => student.courses.includes(a.course) || entryByAsgn.has(a.id))
      .map((a) => {
        const entry = entryByAsgn.get(a.id);
        const pct =
          entry && entry.status === 'graded' && a.maxPoints > 0
            ? (entry.pointsEarned / a.maxPoints) * 100
            : entry?.status === 'missing'
              ? 0
              : null;
        return {
          assignment: a,
          entry,
          pct,
          letter: entry?.status === 'excused' ? 'EX' : percentageToLetter(pct),
        };
      })
      .sort((a, b) => a.assignment.course.localeCompare(b.assignment.course));
  }, [assignments, gradeEntries, student]);

  if (!student || !metrics) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-start justify-center p-4 sm:p-6 overflow-y-auto print-only-root">
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-xl overflow-hidden my-auto print-only-root">
        {/* Modal Controls Bar (Hidden in Print) */}
        <div className="no-print px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Printable Student Report Card Preview
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Customize teacher remarks below before printing or saving to PDF
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={includeAssignments}
                onChange={(e) => setIncludeAssignments(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Include item scores
            </label>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg"
              aria-label="Close report card preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Academic Sheet */}
        <div className="p-8 sm:p-10 bg-white text-slate-900 space-y-8">
          {/* School Masthead */}
          <div className="pb-6 border-b-2 border-slate-900 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Official Academic Progress Report
              </p>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
                {settings.schoolName}
              </h1>
              <p className="text-xs text-slate-600 mt-1">{settings.academicTerm}</p>
            </div>
            <div className="sm:text-right text-xs text-slate-600 space-y-0.5">
              <p>
                Issued: <span className="font-mono font-medium text-slate-900">{getTodayIsoDate()}</span>
              </p>
              <p>Prepared by: {staffProfile?.displayName || 'School Faculty'}</p>
            </div>
          </div>

          {/* Student & Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 pb-6 border-b border-slate-200">
            <div className="sm:col-span-7 space-y-1.5 text-xs">
              <p className="text-base font-bold text-slate-900">
                {student.firstName} {student.lastName}
              </p>
              <p className="text-slate-600">
                Student ID: <span className="font-mono text-slate-900">{student.studentCode}</span> ·{' '}
                {student.gradeLevel} · {student.homeroom}
              </p>
              {contacts?.primaryGuardianName && (
                <p className="text-slate-600 pt-1">
                  Guardian: <span className="text-slate-900 font-medium">{contacts.primaryGuardianName}</span>
                  {contacts.primaryPhone ? ` · ${contacts.primaryPhone}` : ''}
                  {contacts.primaryEmail ? ` · ${contacts.primaryEmail}` : ''}
                </p>
              )}
              {contacts?.homeAddress && (
                <p className="text-slate-500">{contacts.homeAddress}</p>
              )}
            </div>

            <div className="sm:col-span-5 grid grid-cols-2 border border-slate-200 rounded-lg divide-x divide-slate-200">
              <div className="p-3.5">
                <p className="text-[11px] font-medium text-slate-500">Cumulative Grade</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatPercentage(metrics.overallPercentage)}
                </p>
                <p className="text-xs font-mono font-semibold text-indigo-700">
                  Letter Grade: {metrics.overallLetter}
                </p>
              </div>
              <div className="p-3.5">
                <p className="text-[11px] font-medium text-slate-500">Attendance Rate</p>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatPercentage(metrics.attendanceRate)}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-600">
                  {metrics.presentDays}P · {metrics.lateDays}L · {metrics.absentDays}A
                </p>
              </div>
            </div>
          </div>

          {/* Course Summary Table */}
          <div className="print-break-inside-avoid">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Course Performance Summary</h2>
            <table className="w-full text-left border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                  <th className="py-2 px-3 font-semibold">Course</th>
                  <th className="py-2 px-3 font-semibold text-right">Graded</th>
                  <th className="py-2 px-3 font-semibold text-right">Missing</th>
                  <th className="py-2 px-3 font-semibold text-right">Points</th>
                  <th className="py-2 px-3 font-semibold text-right">Percentage</th>
                  <th className="py-2 px-3 font-semibold text-right">Letter</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {metrics.courseSummaries.map((cs) => (
                  <tr key={cs.course}>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{cs.course}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {cs.gradedCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {cs.missingCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {cs.possiblePoints > 0 ? `${cs.earnedPoints} / ${cs.possiblePoints}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatPercentage(cs.percentage)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {cs.letter}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[11px] text-slate-500 mt-2">
              Grading Scale: A (90–100%) · B (80–89%) · C (70–79%) · D (60–69%) · F (Below 60%)
            </p>
          </div>

          {/* Attendance Breakdown */}
          <div className="print-break-inside-avoid">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Attendance Summary</h2>
            <div className="grid grid-cols-5 border border-slate-300 rounded-md divide-x divide-slate-300 text-center">
              <div className="py-2.5 px-2">
                <p className="text-[11px] text-slate-500">Days Logged</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {metrics.attendanceTotalDays}
                </p>
              </div>
              <div className="py-2.5 px-2">
                <p className="text-[11px] text-slate-500">Present</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {metrics.presentDays}
                </p>
              </div>
              <div className="py-2.5 px-2">
                <p className="text-[11px] text-slate-500">Late</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {metrics.lateDays}
                </p>
              </div>
              <div className="py-2.5 px-2">
                <p className="text-[11px] text-slate-500">Excused</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {metrics.excusedDays}
                </p>
              </div>
              <div className="py-2.5 px-2">
                <p className="text-[11px] text-slate-500">Unexcused</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {metrics.absentDays}
                </p>
              </div>
            </div>
          </div>

          {/* Optional Assignment Details */}
          {includeAssignments && studentAssignmentRows.length > 0 && (
            <div className="print-break-inside-avoid">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Assignment Breakdown</h2>
              <table className="w-full text-left border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                    <th className="py-2 px-3 font-semibold">Course</th>
                    <th className="py-2 px-3 font-semibold">Assignment</th>
                    <th className="py-2 px-3 font-semibold">Due</th>
                    <th className="py-2 px-3 font-semibold text-right">Score</th>
                    <th className="py-2 px-3 font-semibold text-right">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {studentAssignmentRows.map(({ assignment, entry, pct, letter }) => (
                    <tr key={assignment.id}>
                      <td className="py-2 px-3 text-slate-700">{assignment.course}</td>
                      <td className="py-2 px-3 font-medium text-slate-900">
                        {assignment.title}{' '}
                        <span className="text-slate-500 font-normal">({assignment.category})</span>
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums text-slate-600">
                        {assignment.dueDate}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-800">
                        {!entry
                          ? '—'
                          : entry.status === 'missing'
                            ? `0 / ${assignment.maxPoints} (Missing)`
                            : entry.status === 'excused'
                              ? 'Excused'
                              : `${entry.pointsEarned} / ${assignment.maxPoints}`}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {pct !== null ? `${Math.round(pct)}% ${letter}` : letter}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Teacher / Advisor Remarks */}
          <div className="print-break-inside-avoid">
            <h2 className="text-sm font-bold text-slate-900 mb-2">Advisor &amp; Teacher Remarks</h2>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Add personalized academic comments for parent/guardian review..."
              className="no-print w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
            />
            <div className="hidden print:block border border-slate-300 rounded-md p-3.5 min-h-[72px] text-xs leading-relaxed text-slate-800 whitespace-pre-wrap">
              {remarks.trim() || 'No additional remarks recorded for this term.'}
            </div>
          </div>

          {/* Signature Block */}
          <div className="pt-8 grid grid-cols-2 gap-12 print-break-inside-avoid">
            <div>
              <div className="border-b border-slate-400 h-8" />
              <p className="text-[11px] text-slate-600 mt-1.5">
                Faculty / Administrator Signature &amp; Date
              </p>
            </div>
            <div>
              <div className="border-b border-slate-400 h-8" />
              <p className="text-[11px] text-slate-600 mt-1.5">
                Parent / Guardian Acknowledgment Signature
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
