import type {
  AcademicAlert,
  Assignment,
  AttendanceRecord,
  CourseGradeSummary,
  GradeEntry,
  LetterGrade,
  Student,
  StudentMetrics,
  WorkspaceSettings,
} from '../types';

export const DEFAULT_COURSES = [
  'Mathematics',
  'English Literature',
  'Biology',
  'World History',
  'Computer Science',
];

export const DEFAULT_SETTINGS: Omit<WorkspaceSettings, 'updatedByUid'> = {
  schoolName: 'Oakridge Preparatory Academy',
  academicTerm: 'Fall Semester 2026',
  courses: DEFAULT_COURSES,
  lowGradeThreshold: 70,
  lowAttendanceThreshold: 85,
  maxUnexcusedAbsences: 3,
  seededSampleData: false,
};

export function percentageToLetter(pct: number | null): LetterGrade {
  if (pct === null || Number.isNaN(pct)) return '—';
  if (pct >= 90) return 'A';
  if (pct >= 80) return 'B';
  if (pct >= 70) return 'C';
  if (pct >= 60) return 'D';
  return 'F';
}

export function formatPercentage(pct: number | null): string {
  if (pct === null || Number.isNaN(pct)) return '—';
  return `${pct.toFixed(1)}%`;
}

export function getGradeToneClass(pct: number | null): string {
  if (pct === null) return 'text-slate-400';
  if (pct >= 80) return 'text-emerald-700';
  if (pct >= 70) return 'text-amber-700';
  return 'text-red-700';
}

export function getAttendanceToneClass(rate: number | null): string {
  if (rate === null) return 'text-slate-400';
  if (rate >= 92) return 'text-emerald-700';
  if (rate >= 85) return 'text-amber-700';
  return 'text-red-700';
}

export function emailToInviteId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 128);
}

export function sanitizeDocId(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export function makeGradeEntryId(assignmentId: string, studentId: string): string {
  return sanitizeDocId(`${assignmentId}__${studentId}`);
}

export function makeAttendanceRecordId(date: string, studentId: string): string {
  return sanitizeDocId(`${date.replace(/-/g, '_')}__${studentId}`);
}

export function truncateStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getRecentSchoolDates(count: number): string[] {
  const dates: string[] = [];
  const cursor = new Date();
  while (dates.length < count) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      dates.push(`${y}-${m}-${d}`);
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return dates.reverse();
}

export function calculateStudentMetrics(
  student: Student,
  assignments: Assignment[],
  gradeEntries: GradeEntry[],
  attendanceRecords: AttendanceRecord[],
): StudentMetrics {
  const assignmentMap = new Map<string, Assignment>();
  for (const a of assignments) {
    assignmentMap.set(a.id, a);
  }

  const studentEntries = gradeEntries.filter((g) => g.studentId === student.id);

  // Build per-course totals
  const courseBuckets = new Map<
    string,
    { earned: number; possible: number; graded: number; missing: number }
  >();

  for (const c of student.courses) {
    courseBuckets.set(c, { earned: 0, possible: 0, graded: 0, missing: 0 });
  }

  for (const entry of studentEntries) {
    if (entry.status === 'excused') continue;
    const assignment = assignmentMap.get(entry.assignmentId);
    const courseName = assignment?.course || entry.course;
    const maxPts = assignment?.maxPoints ?? entry.maxPoints;
    const bucket = courseBuckets.get(courseName) || {
      earned: 0,
      possible: 0,
      graded: 0,
      missing: 0,
    };

    if (entry.status === 'missing') {
      bucket.possible += maxPts;
      bucket.missing += 1;
    } else {
      bucket.earned += entry.pointsEarned;
      bucket.possible += maxPts;
      bucket.graded += 1;
    }
    courseBuckets.set(courseName, bucket);
  }

  const courseSummaries: CourseGradeSummary[] = Array.from(courseBuckets.entries()).map(
    ([course, bucket]) => {
      const pct = bucket.possible > 0 ? (bucket.earned / bucket.possible) * 100 : null;
      return {
        course,
        earnedPoints: bucket.earned,
        possiblePoints: bucket.possible,
        percentage: pct,
        letter: percentageToLetter(pct),
        gradedCount: bucket.graded,
        missingCount: bucket.missing,
      };
    },
  );

  let totalEarned = 0;
  let totalPossible = 0;
  let gradedAssignmentsCount = 0;
  let missingAssignmentsCount = 0;

  for (const cs of courseSummaries) {
    totalEarned += cs.earnedPoints;
    totalPossible += cs.possiblePoints;
    gradedAssignmentsCount += cs.gradedCount;
    missingAssignmentsCount += cs.missingCount;
  }

  const overallPercentage = totalPossible > 0 ? (totalEarned / totalPossible) * 100 : null;
  const overallLetter = percentageToLetter(overallPercentage);

  // Attendance calculation
  const studentAttendance = attendanceRecords.filter((r) => r.studentId === student.id);
  let presentDays = 0;
  let lateDays = 0;
  let excusedDays = 0;
  let absentDays = 0;

  for (const r of studentAttendance) {
    if (r.status === 'present') presentDays += 1;
    else if (r.status === 'late') lateDays += 1;
    else if (r.status === 'excused') excusedDays += 1;
    else if (r.status === 'absent') absentDays += 1;
  }

  const attendanceTotalDays = studentAttendance.length;
  // Present + Late count as attended; Excused counts at 0.5 or neutral; standard school rate: (present + late) / (total - excused) or total
  const attendedDays = presentDays + lateDays;
  const attendanceRate =
    attendanceTotalDays > 0 ? (attendedDays / attendanceTotalDays) * 100 : null;

  return {
    studentId: student.id,
    overallPercentage,
    overallLetter,
    courseSummaries,
    gradedAssignmentsCount,
    missingAssignmentsCount,
    attendanceTotalDays,
    presentDays,
    lateDays,
    excusedDays,
    absentDays,
    attendanceRate,
  };
}

export function evaluateWorkspaceAlerts(
  students: Student[],
  metricsByStudent: Map<string, StudentMetrics>,
  settings: WorkspaceSettings,
): AcademicAlert[] {
  const alerts: AcademicAlert[] = [];

  for (const student of students) {
    if (student.enrollmentStatus !== 'active') continue;
    const metrics = metricsByStudent.get(student.id);
    if (!metrics) continue;
    const studentName = `${student.firstName} ${student.lastName}`;

    if (
      metrics.overallPercentage !== null &&
      metrics.overallPercentage < settings.lowGradeThreshold
    ) {
      const isFailing = metrics.overallPercentage < 60;
      alerts.push({
        id: `grade_${student.id}`,
        studentId: student.id,
        studentName,
        studentCode: student.studentCode,
        gradeLevel: student.gradeLevel,
        homeroom: student.homeroom,
        type: 'low_grade',
        severity: isFailing ? 'critical' : 'warning',
        headline: isFailing
          ? `Failing overall average (${metrics.overallLetter})`
          : `Overall grade below ${settings.lowGradeThreshold}% threshold`,
        detail: `Current cumulative average is ${metrics.overallPercentage.toFixed(1)}% (${metrics.overallLetter}) across ${metrics.gradedAssignmentsCount + metrics.missingAssignmentsCount} scored items.`,
        metricLabel: `${metrics.overallPercentage.toFixed(1)}% (${metrics.overallLetter})`,
      });
    }

    if (
      metrics.attendanceRate !== null &&
      metrics.attendanceTotalDays >= 3 &&
      metrics.attendanceRate < settings.lowAttendanceThreshold
    ) {
      alerts.push({
        id: `att_rate_${student.id}`,
        studentId: student.id,
        studentName,
        studentCode: student.studentCode,
        gradeLevel: student.gradeLevel,
        homeroom: student.homeroom,
        type: 'low_attendance',
        severity: metrics.attendanceRate < 75 ? 'critical' : 'warning',
        headline: `Attendance below ${settings.lowAttendanceThreshold}% target`,
        detail: `Attended ${metrics.presentDays + metrics.lateDays} of ${metrics.attendanceTotalDays} recorded school days (${metrics.absentDays} unexcused, ${metrics.lateDays} late).`,
        metricLabel: `${metrics.attendanceRate.toFixed(0)}% Attendance`,
      });
    }

    if (metrics.absentDays >= settings.maxUnexcusedAbsences) {
      alerts.push({
        id: `absences_${student.id}`,
        studentId: student.id,
        studentName,
        studentCode: student.studentCode,
        gradeLevel: student.gradeLevel,
        homeroom: student.homeroom,
        type: 'unexcused_absences',
        severity: 'critical',
        headline: `${metrics.absentDays} unexcused absences recorded`,
        detail: `Reached or exceeded the school limit of ${settings.maxUnexcusedAbsences} unexcused absences. Guardian outreach recommended.`,
        metricLabel: `${metrics.absentDays} Unexcused`,
      });
    }

    if (metrics.missingAssignmentsCount >= 2) {
      alerts.push({
        id: `missing_${student.id}`,
        studentId: student.id,
        studentName,
        studentCode: student.studentCode,
        gradeLevel: student.gradeLevel,
        homeroom: student.homeroom,
        type: 'missing_work',
        severity: 'warning',
        headline: `${metrics.missingAssignmentsCount} missing assignments`,
        detail: `Student has ${metrics.missingAssignmentsCount} assignments marked missing that are impacting their course average.`,
        metricLabel: `${metrics.missingAssignmentsCount} Missing`,
      });
    }
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return a.studentName.localeCompare(b.studentName);
  });
}
