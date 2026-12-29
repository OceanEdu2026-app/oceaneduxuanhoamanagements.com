import type {
  Assignment,
  AttendanceRecord,
  GradeEntry,
  Student,
  StudentMetrics,
} from '../types';
import { formatPercentage, truncateStr } from './academic';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\r\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** RFC-4180 CSV parser supporting quoted commas and escaped quotes. */
export function parseCsvText(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const text = input.replace(/^\uFEFF/, ''); // strip BOM if present

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((v) => v.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((v) => v.length > 0)) {
    rows.push(row);
  }
  return rows;
}

export interface ParsedStudentCsvRow {
  rowIndex: number;
  studentCode: string;
  firstName: string;
  lastName: string;
  gradeLevel: string;
  homeroom: string;
  courses: string[];
  primaryGuardianName: string;
  primaryRelationship: string;
  primaryPhone: string;
  primaryEmail: string;
  homeAddress: string;
  errors: string[];
}

export function parseStudentRosterCsv(
  csvText: string,
  defaultCourses: string[],
): ParsedStudentCsvRow[] {
  const matrix = parseCsvText(csvText);
  if (matrix.length < 2) return [];

  const headerRow = matrix[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const colIndex = (candidates: string[]): number => {
    for (const c of candidates) {
      const idx = headerRow.indexOf(c);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const idxCode = colIndex(['studentcode', 'studentid', 'code', 'id']);
  const idxFirst = colIndex(['firstname', 'first', 'givenname']);
  const idxLast = colIndex(['lastname', 'last', 'surname', 'familyname']);
  const idxGrade = colIndex(['gradelevel', 'grade', 'year']);
  const idxRoom = colIndex(['homeroom', 'room', 'section', 'advisory']);
  const idxCourses = colIndex(['courses', 'subjects', 'classes']);
  const idxGName = colIndex(['guardianname', 'primaryguardian', 'parentname', 'guardian']);
  const idxGRel = colIndex(['relationship', 'guardianrelationship']);
  const idxGPhone = colIndex(['guardianphone', 'phone', 'primaryphone', 'parentphone']);
  const idxGEmail = colIndex(['guardianemail', 'email', 'primaryemail', 'parentemail']);
  const idxAddress = colIndex(['homeaddress', 'address']);

  return matrix.slice(1).map((cols, i) => {
    const get = (idx: number) => (idx >= 0 && idx < cols.length ? cols[idx] : '');
    const rawCode = truncateStr(get(idxCode).replace(/[^A-Za-z0-9\-]/g, ''), 24);
    const firstName = truncateStr(get(idxFirst), 60);
    const lastName = truncateStr(get(idxLast), 60);
    const gradeLevel = truncateStr(get(idxGrade) || '10th Grade', 30);
    const homeroom = truncateStr(get(idxRoom) || 'Room 101', 40);
    const rawCourses = get(idxCourses);
    const courses = rawCourses
      ? rawCourses
          .split(/[;|]/)
          .map((c) => truncateStr(c, 80))
          .filter(Boolean)
          .slice(0, 15)
      : defaultCourses.slice(0, 5);

    const errors: string[] = [];
    if (!firstName) errors.push('Missing first name');
    if (!lastName) errors.push('Missing last name');
    const studentCode = rawCode.length >= 2 ? rawCode : `STU-${1100 + i}`;
    if (!/^[A-Za-z0-9\-]+$/.test(studentCode)) {
      errors.push('Student code must be alphanumeric or hyphens');
    }

    return {
      rowIndex: i + 2,
      studentCode,
      firstName,
      lastName,
      gradeLevel,
      homeroom,
      courses,
      primaryGuardianName: truncateStr(get(idxGName), 100),
      primaryRelationship: truncateStr(get(idxGRel) || 'Guardian', 40),
      primaryPhone: truncateStr(get(idxGPhone), 32),
      primaryEmail: truncateStr(get(idxGEmail), 160),
      homeAddress: truncateStr(get(idxAddress), 240),
      errors,
    };
  });
}

export function exportRosterCsv(
  students: Student[],
  metricsByStudent: Map<string, StudentMetrics>,
): void {
  const headers = [
    'Student Code',
    'First Name',
    'Last Name',
    'Grade Level',
    'Homeroom',
    'Status',
    'Overall %',
    'Letter Grade',
    'Attendance %',
    'Present Days',
    'Late Days',
    'Excused Days',
    'Unexcused Absences',
    'Courses',
  ];

  const rows = students.map((s) => {
    const m = metricsByStudent.get(s.id);
    return [
      s.studentCode,
      s.firstName,
      s.lastName,
      s.gradeLevel,
      s.homeroom,
      s.enrollmentStatus,
      m ? formatPercentage(m.overallPercentage) : '—',
      m ? m.overallLetter : '—',
      m ? formatPercentage(m.attendanceRate) : '—',
      m?.presentDays ?? 0,
      m?.lateDays ?? 0,
      m?.excusedDays ?? 0,
      m?.absentDays ?? 0,
      s.courses.join('; '),
    ];
  });

  downloadCsvFile(`classledger-roster-${new Date().toISOString().slice(0, 10)}.csv`, serializeCsv(headers, rows));
}

export function exportGradebookCsv(
  students: Student[],
  assignments: Assignment[],
  gradeEntries: GradeEntry[],
  metricsByStudent: Map<string, StudentMetrics>,
  courseFilter: string,
): void {
  const filteredAssignments =
    courseFilter === 'ALL'
      ? assignments
      : assignments.filter((a) => a.course === courseFilter);

  const entryMap = new Map<string, GradeEntry>();
  for (const g of gradeEntries) {
    entryMap.set(`${g.assignmentId}__${g.studentId}`, g);
  }

  const headers = [
    'Student Code',
    'Student Name',
    'Grade Level',
    'Overall %',
    'Letter',
    ...filteredAssignments.map((a) => `${a.course}: ${a.title} (/${a.maxPoints})`),
  ];

  const rows = students.map((s) => {
    const m = metricsByStudent.get(s.id);
    const scores = filteredAssignments.map((a) => {
      const entry = entryMap.get(`${a.id}__${s.id}`);
      if (!entry) return '';
      if (entry.status === 'missing') return 'MISSING';
      if (entry.status === 'excused') return 'EXCUSED';
      return entry.pointsEarned;
    });
    return [
      s.studentCode,
      `${s.firstName} ${s.lastName}`,
      s.gradeLevel,
      m ? formatPercentage(m.overallPercentage) : '—',
      m ? m.overallLetter : '—',
      ...scores,
    ];
  });

  const slug = courseFilter === 'ALL' ? 'all-courses' : courseFilter.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  downloadCsvFile(`classledger-gradebook-${slug}-${new Date().toISOString().slice(0, 10)}.csv`, serializeCsv(headers, rows));
}

export function exportAttendanceCsv(
  students: Student[],
  attendanceRecords: AttendanceRecord[],
): void {
  const studentMap = new Map<string, Student>();
  for (const s of students) studentMap.set(s.id, s);

  const sorted = [...attendanceRecords].sort((a, b) => b.date.localeCompare(a.date));
  const headers = ['Date', 'Student Code', 'Student Name', 'Grade Level', 'Homeroom', 'Status', 'Note'];
  const rows = sorted.map((r) => {
    const st = studentMap.get(r.studentId);
    return [
      r.date,
      st?.studentCode ?? r.studentId,
      st ? `${st.firstName} ${st.lastName}` : 'Unknown Student',
      st?.gradeLevel ?? '',
      st?.homeroom ?? '',
      r.status,
      r.note,
    ];
  });

  downloadCsvFile(`classledger-attendance-${new Date().toISOString().slice(0, 10)}.csv`, serializeCsv(headers, rows));
}

export const SAMPLE_IMPORT_CSV = `studentCode,firstName,lastName,gradeLevel,homeroom,courses,guardianName,relationship,guardianPhone,guardianEmail,homeAddress
STU-2041,Nadia,Patel,10th Grade,Room 204,"Mathematics; Biology; English Literature",Sanjay Patel,Father,(555) 231-4820,sanjay.patel@example.com,"418 Cedar Ridge Ln, Brookside"
STU-2042,Owen,Gallagher,11th Grade,Room 302,"Mathematics; World History; Computer Science",Claire Gallagher,Mother,(555) 398-7712,claire.gallagher@example.com,"92 Maple Hollow Rd, Brookside"`;
