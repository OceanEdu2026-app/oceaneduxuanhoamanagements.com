import { useMemo, useState } from 'react';
import { Download, Lock, Plus, Search, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatPercentage,
  getGradeToneClass,
  getTodayIsoDate,
  percentageToLetter,
} from '../lib/academic';
import { exportGradebookCsv } from '../lib/csv';
import type { Assignment, AssignmentCategory, GradeEntry, GradeStatus } from '../types';

interface GradebookViewProps {
  onSelectStudent: (studentId: string) => void;
}

const CATEGORIES: AssignmentCategory[] = [
  'Homework',
  'Quiz',
  'Exam',
  'Project',
  'Participation',
];

export function GradebookView({ onSelectStudent }: GradebookViewProps) {
  const {
    students,
    assignments,
    gradeEntries,
    metricsByStudent,
    settings,
    canEditGrades,
    staffProfile,
    addAssignment,
    deleteAssignment,
    saveGradeEntry,
    notify,
  } = useWorkspace();

  const [courseFilter, setCourseFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [draftCells, setDraftCells] = useState<Record<string, string>>({});
  const [savingCell, setSavingCell] = useState<string | null>(null);
  const [showNewAssignment, setShowNewAssignment] = useState(false);

  // New assignment form state
  const [newCourse, setNewCourse] = useState(settings.courses[0] || 'Mathematics');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<AssignmentCategory>('Homework');
  const [newMaxPoints, setNewMaxPoints] = useState('100');
  const [newDueDate, setNewDueDate] = useState(getTodayIsoDate());
  const [submittingAssignment, setSubmittingAssignment] = useState(false);

  const activeStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (s.enrollmentStatus !== 'active') return false;
      if (courseFilter !== 'ALL' && !s.courses.includes(courseFilter)) return false;
      if (!q) return true;
      return (
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.homeroom.toLowerCase().includes(q)
      );
    });
  }, [courseFilter, searchQuery, students]);

  const visibleAssignments = useMemo(() => {
    return courseFilter === 'ALL'
      ? assignments
      : assignments.filter((a) => a.course === courseFilter);
  }, [assignments, courseFilter]);

  const entryLookup = useMemo(() => {
    const map = new Map<string, GradeEntry>();
    for (const g of gradeEntries) {
      map.set(`${g.assignmentId}__${g.studentId}`, g);
    }
    return map;
  }, [gradeEntries]);

  const commitCellValue = async (
    studentId: string,
    assignment: Assignment,
    rawValue: string,
  ) => {
    if (!canEditGrades) return;
    const cellKey = `${assignment.id}__${studentId}`;
    const trimmed = rawValue.trim().toUpperCase();
    const existing = entryLookup.get(cellKey);

    // Clear draft state regardless
    setDraftCells((prev) => {
      const next = { ...prev };
      delete next[cellKey];
      return next;
    });

    if (trimmed === '') {
      return;
    }

    let status: GradeStatus = 'graded';
    let pointsEarned = 0;

    if (trimmed === 'M' || trimmed === 'MISSING') {
      status = 'missing';
      pointsEarned = 0;
    } else if (trimmed === 'E' || trimmed === 'EX' || trimmed === 'EXCUSED') {
      status = 'excused';
      pointsEarned = 0;
    } else {
      const parsed = Number(trimmed);
      if (Number.isNaN(parsed) || parsed < 0 || parsed > 1000) {
        notify('error', 'Enter a valid numeric score (0–1000), "M" for missing, or "E" for excused.');
        return;
      }
      pointsEarned = Math.round(parsed * 10) / 10;
    }

    // Avoid no-op Firestore writes
    if (
      existing &&
      existing.status === status &&
      (status !== 'graded' || existing.pointsEarned === pointsEarned)
    ) {
      return;
    }

    setSavingCell(cellKey);
    try {
      await saveGradeEntry({
        studentId,
        assignment,
        pointsEarned,
        status,
        comment: existing?.comment || '',
        existingEntry: existing,
      });
    } finally {
      setSavingCell(null);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const pts = Number(newMaxPoints);
    if (Number.isNaN(pts) || pts < 1 || pts > 1000) {
      notify('error', 'Max points must be between 1 and 1000.');
      return;
    }

    setSubmittingAssignment(true);
    try {
      await addAssignment({
        course: newCourse,
        title: newTitle.trim(),
        category: newCategory,
        maxPoints: pts,
        dueDate: newDueDate,
      });
      setNewTitle('');
      setShowNewAssignment(false);
    } finally {
      setSubmittingAssignment(false);
    }
  };

  const getCourseAverageForStudent = (studentId: string): { pct: number | null; letter: string } => {
    const m = metricsByStudent.get(studentId);
    if (!m) return { pct: null, letter: '—' };
    if (courseFilter === 'ALL') {
      return { pct: m.overallPercentage, letter: m.overallLetter };
    }
    const cs = m.courseSummaries.find((c) => c.course === courseFilter);
    return { pct: cs?.percentage ?? null, letter: cs?.letter ?? '—' };
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter students..."
              className="pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 focus:bg-white w-56"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setCourseFilter('ALL')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                courseFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Courses
            </button>
            {settings.courses.map((course) => (
              <button
                key={course}
                type="button"
                onClick={() => setCourseFilter(course)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  courseFilter === course
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {course}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {!canEditGrades && (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 mr-1 whitespace-nowrap">
              <Lock className="w-3.5 h-3.5" />
              Read-only ({staffProfile?.role})
            </span>
          )}
          <button
            type="button"
            onClick={() =>
              exportGradebookCsv(
                activeStudents,
                assignments,
                gradeEntries,
                metricsByStudent,
                courseFilter,
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {canEditGrades && (
            <button
              type="button"
              onClick={() => {
                if (courseFilter !== 'ALL') setNewCourse(courseFilter);
                setShowNewAssignment(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Assignment
            </button>
          )}
        </div>
      </div>

      {/* Inline Entry Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
        <span>
          Scale: A (90–100%) · B (80–89%) · C (70–79%) · D (60–69%) · F (&lt;60%)
        </span>
        {canEditGrades && (
          <span>
            Tip: Click any score cell to edit points, or enter <strong className="font-mono text-slate-700">M</strong> (Missing) / <strong className="font-mono text-slate-700">E</strong> (Excused) and press Enter.
          </span>
        )}
      </div>

      {/* Gradebook Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {visibleAssignments.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No assignments in {courseFilter === 'ALL' ? 'this workspace' : courseFilter} yet
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Create an assignment to begin recording student percentage and letter grades.
            </p>
            {canEditGrades && (
              <button
                type="button"
                onClick={() => setShowNewAssignment(true)}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Add First Assignment
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                  <th className="py-3 px-4 font-semibold sticky left-0 bg-slate-50 z-10 min-w-[210px] border-r border-slate-200">
                    Student
                  </th>
                  <th className="py-3 px-3 font-semibold text-right min-w-[110px] border-r border-slate-200">
                    {courseFilter === 'ALL' ? 'Overall' : 'Course Avg'}
                  </th>
                  {visibleAssignments.map((asgn) => (
                    <th
                      key={asgn.id}
                      className="py-2.5 px-3 font-medium min-w-[148px] border-r border-slate-200 last:border-r-0 align-top"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p
                            className="text-xs font-semibold text-slate-900 truncate max-w-[125px]"
                            title={asgn.title}
                          >
                            {asgn.title}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 whitespace-nowrap">
                            {asgn.course.split(' ')[0]} · {asgn.category}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                            /{asgn.maxPoints} pts · {asgn.dueDate.slice(5)}
                          </p>
                        </div>
                        {canEditGrades &&
                          (staffProfile?.role === 'admin' ||
                            asgn.createdByUid === staffProfile?.uid) && (
                            <button
                              type="button"
                              onClick={() => void deleteAssignment(asgn.id)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0"
                              title="Delete assignment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 text-sm">
                {activeStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={visibleAssignments.length + 2}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      No matching students enrolled in this filter.
                    </td>
                  </tr>
                ) : (
                  activeStudents.map((st) => {
                    const avg = getCourseAverageForStudent(st.id);
                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4 sticky left-0 bg-white border-r border-slate-200">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(st.id)}
                            className="font-medium text-slate-900 hover:text-indigo-600 text-left block truncate max-w-[180px]"
                          >
                            {st.firstName} {st.lastName}
                          </button>
                          <span className="text-xs text-slate-500 font-mono">
                            {st.studentCode} · {st.gradeLevel}
                          </span>
                        </td>

                        <td className="py-2.5 px-3 text-right border-r border-slate-200 bg-slate-50/40">
                          <span
                            className={`font-mono tabular-nums text-xs font-semibold ${getGradeToneClass(avg.pct)}`}
                          >
                            {formatPercentage(avg.pct)}
                          </span>
                          <span className="ml-1.5 font-mono text-xs font-bold text-slate-700">
                            {avg.letter}
                          </span>
                        </td>

                        {visibleAssignments.map((asgn) => {
                          const cellKey = `${asgn.id}__${st.id}`;
                          const entry = entryLookup.get(cellKey);
                          const displayVal =
                            draftCells[cellKey] !== undefined
                              ? draftCells[cellKey]
                              : !entry
                                ? ''
                                : entry.status === 'missing'
                                  ? 'M'
                                  : entry.status === 'excused'
                                    ? 'E'
                                    : String(entry.pointsEarned);

                          const pct =
                            entry && entry.status === 'graded' && asgn.maxPoints > 0
                              ? (entry.pointsEarned / asgn.maxPoints) * 100
                              : null;

                          const cellColorClass =
                            entry?.status === 'missing'
                              ? 'text-red-700 font-semibold'
                              : entry?.status === 'excused'
                                ? 'text-slate-400'
                                : pct !== null
                                  ? getGradeToneClass(pct)
                                  : 'text-slate-700';

                          return (
                            <td
                              key={asgn.id}
                              className="py-2 px-2.5 border-r border-slate-200 last:border-r-0"
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <input
                                  type="text"
                                  disabled={!canEditGrades || savingCell === cellKey}
                                  value={displayVal}
                                  placeholder="—"
                                  aria-label={`${st.firstName} ${st.lastName} score for ${asgn.title}`}
                                  onChange={(e) =>
                                    setDraftCells((prev) => ({
                                      ...prev,
                                      [cellKey]: e.target.value,
                                    }))
                                  }
                                  onBlur={(e) =>
                                    void commitCellValue(st.id, asgn, e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.currentTarget.blur();
                                    } else if (e.key === 'Escape') {
                                      setDraftCells((prev) => {
                                        const next = { ...prev };
                                        delete next[cellKey];
                                        return next;
                                      });
                                      e.currentTarget.blur();
                                    }
                                  }}
                                  className={`w-16 px-2 py-1 text-right text-xs font-mono tabular-nums rounded border border-transparent hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:outline-none bg-transparent disabled:cursor-default ${cellColorClass}`}
                                />
                                <span className="text-[11px] font-mono tabular-nums text-slate-400 min-w-[44px] text-right">
                                  {savingCell === cellKey
                                    ? '...'
                                    : entry?.status === 'missing'
                                      ? '0% F'
                                      : entry?.status === 'excused'
                                        ? 'EX'
                                        : pct !== null
                                          ? `${Math.round(pct)}% ${percentageToLetter(pct)}`
                                          : ''}
                                </span>
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Assignment Modal */}
      {showNewAssignment && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">New Gradebook Assignment</h3>
              <button
                type="button"
                onClick={() => setShowNewAssignment(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateAssignment(e)} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Course</label>
                <select
                  value={newCourse}
                  onChange={(e) => setNewCourse(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-indigo-500"
                >
                  {settings.courses.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Assignment Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Chapter 5 Unit Exam"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as AssignmentCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-indigo-500"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Max Points
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    required
                    value={newMaxPoints}
                    onChange={(e) => setNewMaxPoints(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
                <input
                  type="date"
                  required
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewAssignment(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingAssignment}
                  className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg"
                >
                  {submittingAssignment ? 'Creating...' : 'Create Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
