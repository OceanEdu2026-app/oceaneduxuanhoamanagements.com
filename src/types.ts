import type { Timestamp } from 'firebase/firestore';

export type StaffRole = 'admin' | 'teacher' | 'staff';
export type StaffStatus = 'active' | 'disabled';
export type InviteStatus = 'pending' | 'accepted' | 'revoked';
export type EnrollmentStatus = 'active' | 'inactive' | 'graduated';
export type PreferredContactMethod = 'phone' | 'email' | 'sms' | 'in_person';
export type ContactChannel = 'phone' | 'email' | 'in_person' | 'note';
export type AssignmentCategory = 'Homework' | 'Quiz' | 'Exam' | 'Project' | 'Participation';
export type GradeStatus = 'graded' | 'missing' | 'excused';
export type AttendanceStatus = 'present' | 'late' | 'excused' | 'absent';
export type LetterGrade = 'A' | 'B' | 'C' | 'D' | 'F' | '—';

export type NavigationView =
  | 'dashboard'
  | 'students'
  | 'gradebook'
  | 'attendance'
  | 'alerts'
  | 'staff';

export interface StaffMember {
  id: string;
  uid: string;
  displayName: string;
  email: string;
  role: StaffRole;
  department: string;
  status: StaffStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StaffInvite {
  id: string;
  email: string;
  displayName: string;
  role: StaffRole;
  department: string;
  status: InviteStatus;
  invitedByUid: string;
  claimedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WorkspaceSettings {
  schoolName: string;
  academicTerm: string;
  courses: string[];
  lowGradeThreshold: number;
  lowAttendanceThreshold: number;
  maxUnexcusedAbsences: number;
  seededSampleData: boolean;
  updatedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Student {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  gradeLevel: string;
  homeroom: string;
  courses: string[];
  enrollmentStatus: EnrollmentStatus;
  advisorNote: string;
  workspaceId: string;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GuardianContacts {
  primaryGuardianName: string;
  primaryRelationship: string;
  primaryPhone: string;
  primaryEmail: string;
  secondaryGuardianName: string;
  secondaryRelationship: string;
  secondaryPhone: string;
  secondaryEmail: string;
  homeAddress: string;
  emergencyNotes: string;
  preferredContactMethod: PreferredContactMethod;
  updatedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ContactLog {
  id: string;
  studentId: string;
  date: string;
  channel: ContactChannel;
  guardianName: string;
  summary: string;
  followUpRequired: boolean;
  followUpResolved: boolean;
  authorUid: string;
  authorName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Assignment {
  id: string;
  course: string;
  title: string;
  category: AssignmentCategory;
  maxPoints: number;
  dueDate: string;
  term: string;
  workspaceId: string;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GradeEntry {
  id: string;
  studentId: string;
  assignmentId: string;
  course: string;
  pointsEarned: number;
  maxPoints: number;
  status: GradeStatus;
  comment: string;
  workspaceId: string;
  recordedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string;
  status: AttendanceStatus;
  note: string;
  workspaceId: string;
  recordedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CourseGradeSummary {
  course: string;
  earnedPoints: number;
  possiblePoints: number;
  percentage: number | null;
  letter: LetterGrade;
  gradedCount: number;
  missingCount: number;
}

export interface StudentMetrics {
  studentId: string;
  overallPercentage: number | null;
  overallLetter: LetterGrade;
  courseSummaries: CourseGradeSummary[];
  gradedAssignmentsCount: number;
  missingAssignmentsCount: number;
  attendanceTotalDays: number;
  presentDays: number;
  lateDays: number;
  excusedDays: number;
  absentDays: number;
  attendanceRate: number | null;
}

export type AlertType = 'low_grade' | 'low_attendance' | 'unexcused_absences' | 'missing_work';
export type AlertSeverity = 'critical' | 'warning';

export interface AcademicAlert {
  id: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  gradeLevel: string;
  homeroom: string;
  type: AlertType;
  severity: AlertSeverity;
  headline: string;
  detail: string;
  metricLabel: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
