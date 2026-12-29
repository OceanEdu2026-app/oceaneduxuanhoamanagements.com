import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  calculateStudentMetrics,
  DEFAULT_SETTINGS,
  emailToInviteId,
  evaluateWorkspaceAlerts,
  makeAttendanceRecordId,
  makeGradeEntryId,
  sanitizeDocId,
  truncateStr,
} from '../lib/academic';
import type { ParsedStudentCsvRow } from '../lib/csv';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  WORKSPACE_ID,
} from '../lib/firebase';
import { seedSampleSchoolWorkspace } from '../lib/seedData';
import type {
  AcademicAlert,
  Assignment,
  AssignmentCategory,
  AttendanceRecord,
  AttendanceStatus,
  ContactChannel,
  ContactLog,
  EnrollmentStatus,
  GradeEntry,
  GradeStatus,
  GuardianContacts,
  PreferredContactMethod,
  StaffMember,
  Student,
  StudentMetrics,
  ToastMessage,
  WorkspaceSettings,
} from '../types';

export type AccessState =
  | 'loading'
  | 'signed_out'
  | 'resolving_role'
  | 'authorized'
  | 'uninvited'
  | 'disabled';

interface NewStudentInput {
  studentCode: string;
  firstName: string;
  lastName: string;
  gradeLevel: string;
  homeroom: string;
  courses: string[];
  enrollmentStatus: EnrollmentStatus;
  advisorNote: string;
  contacts?: Partial<GuardianContacts>;
}

interface NewAssignmentInput {
  course: string;
  title: string;
  category: AssignmentCategory;
  maxPoints: number;
  dueDate: string;
}

interface NewContactLogInput {
  date: string;
  channel: ContactChannel;
  guardianName: string;
  summary: string;
  followUpRequired: boolean;
}

interface WorkspaceContextValue {
  firebaseUser: User | null;
  accessState: AccessState;
  staffProfile: StaffMember | null;
  dataLoading: boolean;
  authError: string | null;
  settings: WorkspaceSettings;
  students: Student[];
  assignments: Assignment[];
  gradeEntries: GradeEntry[];
  attendanceRecords: AttendanceRecord[];
  metricsByStudent: Map<string, StudentMetrics>;
  alerts: AcademicAlert[];
  toasts: ToastMessage[];
  canEditGrades: boolean;
  canManageStudents: boolean;
  canManageStaff: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  notify: (type: ToastMessage['type'], message: string) => void;
  dismissToast: (id: string) => void;
  addStudent: (input: NewStudentInput) => Promise<string>;
  updateStudent: (studentId: string, patch: Partial<NewStudentInput>) => Promise<void>;
  deleteStudent: (studentId: string) => Promise<void>;
  fetchGuardianContacts: (studentId: string) => Promise<GuardianContacts | null>;
  saveGuardianContacts: (
    studentId: string,
    contacts: Omit<GuardianContacts, 'updatedByUid' | 'createdAt' | 'updatedAt'>,
    existsAlready: boolean,
  ) => Promise<void>;
  fetchContactLogs: (studentId: string) => Promise<ContactLog[]>;
  addContactLog: (studentId: string, input: NewContactLogInput) => Promise<ContactLog>;
  toggleContactLogResolved: (
    studentId: string,
    logId: string,
    resolved: boolean,
  ) => Promise<void>;
  deleteContactLog: (studentId: string, logId: string) => Promise<void>;
  addAssignment: (input: NewAssignmentInput) => Promise<string>;
  deleteAssignment: (assignmentId: string) => Promise<void>;
  saveGradeEntry: (params: {
    studentId: string;
    assignment: Assignment;
    pointsEarned: number;
    status: GradeStatus;
    comment?: string;
    existingEntry?: GradeEntry;
  }) => Promise<void>;
  saveAttendanceRecord: (params: {
    studentId: string;
    date: string;
    status: AttendanceStatus;
    note?: string;
    existingRecord?: AttendanceRecord;
  }) => Promise<void>;
  batchMarkAttendance: (
    studentIds: string[],
    date: string,
    status: AttendanceStatus,
    existingMap: Map<string, AttendanceRecord>,
  ) => Promise<void>;
  updateWorkspaceSettings: (
    patch: Pick<
      WorkspaceSettings,
      | 'schoolName'
      | 'academicTerm'
      | 'courses'
      | 'lowGradeThreshold'
      | 'lowAttendanceThreshold'
      | 'maxUnexcusedAbsences'
    >,
  ) => Promise<void>;
  loadSampleWorkspace: () => Promise<void>;
  importStudentsBatch: (rows: ParsedStudentCsvRow[]) => Promise<number>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [accessState, setAccessState] = useState<AccessState>('loading');
  const [staffProfile, setStaffProfile] = useState<StaffMember | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  const [settings, setSettings] = useState<WorkspaceSettings>({
    ...DEFAULT_SETTINGS,
    updatedByUid: '',
  });
  const [students, setStudents] = useState<Student[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [gradeEntries, setGradeEntries] = useState<GradeEntry[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Auth + RBAC resolution gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthError(null);
      if (!user) {
        setFirebaseUser(null);
        setStaffProfile(null);
        setAccessState('signed_out');
        setStudents([]);
        setAssignments([]);
        setGradeEntries([]);
        setAttendanceRecords([]);
        setDataLoading(false);
        return;
      }

      setFirebaseUser(user);
      setAccessState('resolving_role');

      const uid = user.uid;
      const email = (user.email || '').trim().toLowerCase();
      const displayName = truncateStr(user.displayName || email.split('@')[0] || 'Staff Member', 100);

      try {
        const staffRef = doc(db, 'staff', uid);
        const staffSnap = await getDoc(staffRef);

        if (staffSnap.exists()) {
          const data = staffSnap.data() as Omit<StaffMember, 'id'>;
          if (data.status === 'disabled') {
            setStaffProfile({ id: staffSnap.id, ...data });
            setAccessState('disabled');
            return;
          }
          setStaffProfile({ id: staffSnap.id, ...data });
          setAccessState('authorized');
          return;
        }

        // Bootstrapped Administrator automatic registration
        if (email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
          await setDoc(staffRef, {
            uid,
            displayName,
            email,
            role: 'admin',
            department: 'School Administration',
            status: 'active',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          const settingsRef = doc(db, 'settings', 'workspace');
          const settingsSnap = await getDoc(settingsRef);
          if (!settingsSnap.exists()) {
            await setDoc(settingsRef, {
              ...DEFAULT_SETTINGS,
              updatedByUid: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          setStaffProfile({
            id: uid,
            uid,
            displayName,
            email,
            role: 'admin',
            department: 'School Administration',
            status: 'active',
          });
          setAccessState('authorized');
          return;
        }

        // Check if colleague has a pending admin-issued invite
        const inviteId = emailToInviteId(email);
        const inviteRef = doc(db, 'staffInvites', inviteId);
        const inviteSnap = await getDoc(inviteRef);

        if (inviteSnap.exists()) {
          const inviteData = inviteSnap.data() as {
            email: string;
            displayName: string;
            role: 'admin' | 'teacher' | 'staff';
            department: string;
            status: string;
          };

          if (inviteData.status === 'pending' && inviteData.email.toLowerCase() === email) {
            const batch = writeBatch(db);
            batch.set(staffRef, {
              uid,
              displayName: truncateStr(inviteData.displayName || displayName, 100),
              email,
              role: inviteData.role,
              department: truncateStr(inviteData.department || 'Faculty', 80),
              status: 'active',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            batch.update(inviteRef, {
              status: 'accepted',
              claimedByUid: uid,
              updatedAt: serverTimestamp(),
            });
            await batch.commit();

            setStaffProfile({
              id: uid,
              uid,
              displayName: truncateStr(inviteData.displayName || displayName, 100),
              email,
              role: inviteData.role,
              department: truncateStr(inviteData.department || 'Faculty', 80),
              status: 'active',
            });
            setAccessState('authorized');
            return;
          }
        }

        setStaffProfile(null);
        setAccessState('uninvited');
      } catch (err) {
        console.error('Role resolution error:', err);
        setAuthError(
          err instanceof Error ? err.message : 'Unable to verify your workspace access.',
        );
        setAccessState('signed_out');
      }
    });

    return () => unsubscribe();
  }, []);

  // Scoped Firestore listeners (strictly gated on authorized state)
  useEffect(() => {
    if (accessState !== 'authorized' || !firebaseUser?.uid) {
      return;
    }

    setDataLoading(true);
    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 4) setDataLoading(false);
    };

    const unsubSettings = onSnapshot(
      doc(db, 'settings', 'workspace'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as WorkspaceSettings;
          setSettings({
            ...DEFAULT_SETTINGS,
            ...d,
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'settings/workspace'),
    );

    const studentsQuery = query(
      collection(db, 'students'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(250),
    );
    const unsubStudents = onSnapshot(
      studentsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }))
          .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
        setStudents(list);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'students'),
    );

    const assignmentsQuery = query(
      collection(db, 'assignments'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(200),
    );
    const unsubAssignments = onSnapshot(
      assignmentsQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Assignment, 'id'>) }))
          .sort((a, b) => b.dueDate.localeCompare(a.dueDate) || a.title.localeCompare(b.title));
        setAssignments(list);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'assignments'),
    );

    const gradesQuery = query(
      collection(db, 'gradeEntries'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(1000),
    );
    const unsubGrades = onSnapshot(
      gradesQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeEntry, 'id'>) }));
        setGradeEntries(list);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'gradeEntries'),
    );

    const attendanceQuery = query(
      collection(db, 'attendance'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(1000),
    );
    const unsubAttendance = onSnapshot(
      attendanceQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AttendanceRecord, 'id'>),
        }));
        setAttendanceRecords(list);
        markLoaded();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'attendance'),
    );

    return () => {
      unsubSettings();
      unsubStudents();
      unsubAssignments();
      unsubGrades();
      unsubAttendance();
    };
  }, [accessState, firebaseUser?.uid]);

  const metricsByStudent = useMemo(() => {
    const map = new Map<string, StudentMetrics>();
    for (const student of students) {
      map.set(
        student.id,
        calculateStudentMetrics(student, assignments, gradeEntries, attendanceRecords),
      );
    }
    return map;
  }, [students, assignments, gradeEntries, attendanceRecords]);

  const alerts = useMemo(
    () => evaluateWorkspaceAlerts(students, metricsByStudent, settings),
    [students, metricsByStudent, settings],
  );

  const canEditGrades = staffProfile?.role === 'admin' || staffProfile?.role === 'teacher';
  const canManageStudents = staffProfile?.role === 'admin' || staffProfile?.role === 'teacher';
  const canManageStaff = staffProfile?.role === 'admin';

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or blocked.';
      setAuthError(msg);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const addStudent = useCallback(
    async (input: NewStudentInput): Promise<string> => {
      const uid = firebaseUser?.uid;
      if (!uid) throw new Error('Not authenticated');
      const studentId = sanitizeDocId(`stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const studentPath = `students/${studentId}`;

      try {
        await setDoc(doc(db, 'students', studentId), {
          studentCode: truncateStr(input.studentCode.replace(/[^A-Za-z0-9\-]/g, ''), 24),
          firstName: truncateStr(input.firstName, 60),
          lastName: truncateStr(input.lastName, 60),
          gradeLevel: truncateStr(input.gradeLevel, 30),
          homeroom: truncateStr(input.homeroom, 40),
          courses: input.courses.slice(0, 15).map((c) => truncateStr(c, 80)),
          enrollmentStatus: input.enrollmentStatus,
          advisorNote: truncateStr(input.advisorNote || '', 500),
          workspaceId: WORKSPACE_ID,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, studentPath);
      }

      if (input.contacts) {
        const contactsPath = `students/${studentId}/private/contacts`;
        try {
          await setDoc(doc(db, 'students', studentId, 'private', 'contacts'), {
            primaryGuardianName: truncateStr(input.contacts.primaryGuardianName || '', 100),
            primaryRelationship: truncateStr(input.contacts.primaryRelationship || 'Guardian', 40),
            primaryPhone: truncateStr(input.contacts.primaryPhone || '', 32),
            primaryEmail: truncateStr(input.contacts.primaryEmail || '', 160),
            secondaryGuardianName: truncateStr(input.contacts.secondaryGuardianName || '', 100),
            secondaryRelationship: truncateStr(input.contacts.secondaryRelationship || '', 40),
            secondaryPhone: truncateStr(input.contacts.secondaryPhone || '', 32),
            secondaryEmail: truncateStr(input.contacts.secondaryEmail || '', 160),
            homeAddress: truncateStr(input.contacts.homeAddress || '', 240),
            emergencyNotes: truncateStr(input.contacts.emergencyNotes || '', 400),
            preferredContactMethod: (input.contacts.preferredContactMethod || 'phone') as PreferredContactMethod,
            updatedByUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, contactsPath);
        }
      }

      notify('success', `Added ${input.firstName} ${input.lastName} to the roster.`);
      return studentId;
    },
    [firebaseUser?.uid, notify],
  );

  const updateStudent = useCallback(
    async (studentId: string, patch: Partial<NewStudentInput>): Promise<void> => {
      const path = `students/${studentId}`;
      const updatePayload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (patch.studentCode !== undefined && staffProfile?.role === 'admin') {
        updatePayload.studentCode = truncateStr(patch.studentCode.replace(/[^A-Za-z0-9\-]/g, ''), 24);
      }
      if (patch.firstName !== undefined && canManageStudents) {
        updatePayload.firstName = truncateStr(patch.firstName, 60);
      }
      if (patch.lastName !== undefined && canManageStudents) {
        updatePayload.lastName = truncateStr(patch.lastName, 60);
      }
      if (patch.gradeLevel !== undefined && canManageStudents) {
        updatePayload.gradeLevel = truncateStr(patch.gradeLevel, 30);
      }
      if (patch.homeroom !== undefined) {
        updatePayload.homeroom = truncateStr(patch.homeroom, 40);
      }
      if (patch.courses !== undefined && canManageStudents) {
        updatePayload.courses = patch.courses.slice(0, 15).map((c) => truncateStr(c, 80));
      }
      if (patch.enrollmentStatus !== undefined && staffProfile?.role === 'admin') {
        updatePayload.enrollmentStatus = patch.enrollmentStatus;
      }
      if (patch.advisorNote !== undefined) {
        updatePayload.advisorNote = truncateStr(patch.advisorNote, 500);
      }

      try {
        await updateDoc(doc(db, 'students', studentId), updatePayload);
        notify('success', 'Student record updated.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [canManageStudents, notify, staffProfile?.role],
  );

  const deleteStudent = useCallback(
    async (studentId: string): Promise<void> => {
      const path = `students/${studentId}`;
      try {
        await deleteDoc(doc(db, 'students', studentId));
        notify('info', 'Student removed from roster.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [notify],
  );

  const fetchGuardianContacts = useCallback(
    async (studentId: string): Promise<GuardianContacts | null> => {
      const path = `students/${studentId}/private/contacts`;
      try {
        const snap = await getDoc(doc(db, 'students', studentId, 'private', 'contacts'));
        return snap.exists() ? (snap.data() as GuardianContacts) : null;
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, path);
      }
    },
    [],
  );

  const saveGuardianContacts = useCallback(
    async (
      studentId: string,
      contacts: Omit<GuardianContacts, 'updatedByUid' | 'createdAt' | 'updatedAt'>,
      existsAlready: boolean,
    ): Promise<void> => {
      const uid = firebaseUser?.uid;
      if (!uid) throw new Error('Not authenticated');
      const path = `students/${studentId}/private/contacts`;
      const cleaned = {
        primaryGuardianName: truncateStr(contacts.primaryGuardianName, 100),
        primaryRelationship: truncateStr(contacts.primaryRelationship, 40),
        primaryPhone: truncateStr(contacts.primaryPhone, 32),
        primaryEmail: truncateStr(contacts.primaryEmail, 160),
        secondaryGuardianName: truncateStr(contacts.secondaryGuardianName, 100),
        secondaryRelationship: truncateStr(contacts.secondaryRelationship, 40),
        secondaryPhone: truncateStr(contacts.secondaryPhone, 32),
        secondaryEmail: truncateStr(contacts.secondaryEmail, 160),
        homeAddress: truncateStr(contacts.homeAddress, 240),
        emergencyNotes: truncateStr(contacts.emergencyNotes, 400),
        preferredContactMethod: contacts.preferredContactMethod,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      };

      try {
        const ref = doc(db, 'students', studentId, 'private', 'contacts');
        if (existsAlready) {
          await updateDoc(ref, cleaned);
        } else {
          await setDoc(ref, { ...cleaned, createdAt: serverTimestamp() });
        }
        notify('success', 'Guardian contact details saved.');
      } catch (err) {
        handleFirestoreError(
          err,
          existsAlready ? OperationType.UPDATE : OperationType.CREATE,
          path,
        );
      }
    },
    [firebaseUser?.uid, notify],
  );

  const fetchContactLogs = useCallback(async (studentId: string): Promise<ContactLog[]> => {
    const path = `students/${studentId}/contactLogs`;
    try {
      const q = query(
        collection(db, 'students', studentId, 'contactLogs'),
        where('studentId', '==', studentId),
        limit(100),
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ContactLog, 'id'>) }))
        .sort((a, b) => b.date.localeCompare(a.date));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }, []);

  const addContactLog = useCallback(
    async (studentId: string, input: NewContactLogInput): Promise<ContactLog> => {
      const uid = firebaseUser?.uid;
      if (!uid) throw new Error('Not authenticated');
      const logId = sanitizeDocId(`log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      const path = `students/${studentId}/contactLogs/${logId}`;
      const authorName = truncateStr(staffProfile?.displayName || firebaseUser.displayName || 'Staff', 100);

      const payload = {
        studentId,
        date: input.date,
        channel: input.channel,
        guardianName: truncateStr(input.guardianName, 100),
        summary: truncateStr(input.summary, 1000),
        followUpRequired: input.followUpRequired,
        followUpResolved: false,
        authorUid: uid,
        authorName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'students', studentId, 'contactLogs', logId), payload);
        notify('success', 'Guardian communication logged.');
        return {
          id: logId,
          studentId,
          date: input.date,
          channel: input.channel,
          guardianName: payload.guardianName,
          summary: payload.summary,
          followUpRequired: input.followUpRequired,
          followUpResolved: false,
          authorUid: uid,
          authorName,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [firebaseUser?.displayName, firebaseUser?.uid, notify, staffProfile?.displayName],
  );

  const toggleContactLogResolved = useCallback(
    async (studentId: string, logId: string, resolved: boolean): Promise<void> => {
      const path = `students/${studentId}/contactLogs/${logId}`;
      try {
        await updateDoc(doc(db, 'students', studentId, 'contactLogs', logId), {
          followUpResolved: resolved,
          updatedAt: serverTimestamp(),
        });
        notify('info', resolved ? 'Follow-up marked resolved.' : 'Follow-up reopened.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [notify],
  );

  const deleteContactLog = useCallback(
    async (studentId: string, logId: string): Promise<void> => {
      const path = `students/${studentId}/contactLogs/${logId}`;
      try {
        await deleteDoc(doc(db, 'students', studentId, 'contactLogs', logId));
        notify('info', 'Communication log entry deleted.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [notify],
  );

  const addAssignment = useCallback(
    async (input: NewAssignmentInput): Promise<string> => {
      const uid = firebaseUser?.uid;
      if (!uid) throw new Error('Not authenticated');
      const assignmentId = sanitizeDocId(
        `asgn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      );
      const path = `assignments/${assignmentId}`;

      try {
        await setDoc(doc(db, 'assignments', assignmentId), {
          course: truncateStr(input.course, 80),
          title: truncateStr(input.title, 120),
          category: input.category,
          maxPoints: Math.min(1000, Math.max(1, Number(input.maxPoints) || 100)),
          dueDate: input.dueDate,
          term: truncateStr(settings.academicTerm, 60),
          workspaceId: WORKSPACE_ID,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('success', `Created assignment "${input.title}".`);
        return assignmentId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [firebaseUser?.uid, notify, settings.academicTerm],
  );

  const deleteAssignment = useCallback(
    async (assignmentId: string): Promise<void> => {
      const path = `assignments/${assignmentId}`;
      try {
        await deleteDoc(doc(db, 'assignments', assignmentId));
        notify('info', 'Assignment removed from gradebook.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [notify],
  );

  const saveGradeEntry = useCallback(
    async ({
      studentId,
      assignment,
      pointsEarned,
      status,
      comment = '',
      existingEntry,
    }: {
      studentId: string;
      assignment: Assignment;
      pointsEarned: number;
      status: GradeStatus;
      comment?: string;
      existingEntry?: GradeEntry;
    }): Promise<void> => {
      const uid = firebaseUser?.uid;
      if (!uid) throw new Error('Not authenticated');
      const entryId = existingEntry?.id || makeGradeEntryId(assignment.id, studentId);
      const path = `gradeEntries/${entryId}`;
      const clampedPoints = Math.min(1000, Math.max(0, Number(pointsEarned) || 0));

      try {
        const ref = doc(db, 'gradeEntries', entryId);
        if (existingEntry) {
          await updateDoc(ref, {
            course: truncateStr(assignment.course, 80),
            pointsEarned: status === 'missing' ? 0 : clampedPoints,
            maxPoints: assignment.maxPoints,
            status,
            comment: truncateStr(comment, 300),
            recordedByUid: uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            studentId,
            assignmentId: assignment.id,
            course: truncateStr(assignment.course, 80),
            pointsEarned: status === 'missing' ? 0 : clampedPoints,
            maxPoints: assignment.maxPoints,
            status,
            comment: truncateStr(comment, 300),
            workspaceId: WORKSPACE_ID,
            recordedByUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(
          err,
          existingEntry ? OperationType.UPDATE : OperationType.CREATE,
          path,
        );
      }
    },
    [firebaseUser?.uid],
  );

  const saveAttendanceRecord = useCallback(
    async ({
      studentId,
      date,
      status,
      note = '',
      existingRecord,
    }: {
      studentId: string;
      date: string;
      status: AttendanceStatus;
      note?: string;
      existingRecord?: AttendanceRecord;
    }): Promise<void> => {
      const uid = firebaseUser?.uid;
      if (!uid) throw new Error('Not authenticated');
      const recId = existingRecord?.id || makeAttendanceRecordId(date, studentId);
      const path = `attendance/${recId}`;

      try {
        const ref = doc(db, 'attendance', recId);
        if (existingRecord) {
          await updateDoc(ref, {
            status,
            note: truncateStr(note, 300),
            recordedByUid: uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            studentId,
            date,
            status,
            note: truncateStr(note, 300),
            workspaceId: WORKSPACE_ID,
            recordedByUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(
          err,
          existingRecord ? OperationType.UPDATE : OperationType.CREATE,
          path,
        );
      }
    },
    [firebaseUser?.uid],
  );

  const batchMarkAttendance = useCallback(
    async (
      studentIds: string[],
      date: string,
      status: AttendanceStatus,
      existingMap: Map<string, AttendanceRecord>,
    ): Promise<void> => {
      const uid = firebaseUser?.uid;
      if (!uid) throw new Error('Not authenticated');
      const batch = writeBatch(db);

      for (const studentId of studentIds) {
        const existing = existingMap.get(studentId);
        const recId = existing?.id || makeAttendanceRecordId(date, studentId);
        const ref = doc(db, 'attendance', recId);
        if (existing) {
          batch.update(ref, {
            status,
            note: existing.note || '',
            recordedByUid: uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            studentId,
            date,
            status,
            note: '',
            workspaceId: WORKSPACE_ID,
            recordedByUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      try {
        await batch.commit();
        notify('success', `Marked ${studentIds.length} students ${status} for ${date}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'attendance/batch');
      }
    },
    [firebaseUser?.uid, notify],
  );

  const updateWorkspaceSettings = useCallback(
    async (
      patch: Pick<
        WorkspaceSettings,
        | 'schoolName'
        | 'academicTerm'
        | 'courses'
        | 'lowGradeThreshold'
        | 'lowAttendanceThreshold'
        | 'maxUnexcusedAbsences'
      >,
    ): Promise<void> => {
      const uid = firebaseUser?.uid;
      if (!uid) throw new Error('Not authenticated');
      const path = 'settings/workspace';
      try {
        const ref = doc(db, 'settings', 'workspace');
        const snap = await getDoc(ref);
        const payload = {
          schoolName: truncateStr(patch.schoolName, 120),
          academicTerm: truncateStr(patch.academicTerm, 60),
          courses: patch.courses.slice(0, 20).map((c) => truncateStr(c, 80)).filter(Boolean),
          lowGradeThreshold: Math.min(100, Math.max(0, Number(patch.lowGradeThreshold))),
          lowAttendanceThreshold: Math.min(100, Math.max(0, Number(patch.lowAttendanceThreshold))),
          maxUnexcusedAbsences: Math.min(50, Math.max(1, Number(patch.maxUnexcusedAbsences))),
          seededSampleData: settings.seededSampleData,
          updatedByUid: uid,
          updatedAt: serverTimestamp(),
        };

        if (snap.exists()) {
          await updateDoc(ref, payload);
        } else {
          await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
        }
        notify('success', 'Workspace settings saved.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [firebaseUser?.uid, notify, settings.seededSampleData],
  );

  const loadSampleWorkspace = useCallback(async (): Promise<void> => {
    const uid = firebaseUser?.uid;
    if (!uid) throw new Error('Not authenticated');
    await seedSampleSchoolWorkspace(uid, staffProfile?.displayName || 'School Admin');
    notify('success', 'Loaded sample roster with 8 students, grades, attendance, and guardian contacts.');
  }, [firebaseUser?.uid, notify, staffProfile?.displayName]);

  const importStudentsBatch = useCallback(
    async (rows: ParsedStudentCsvRow[]): Promise<number> => {
      const uid = firebaseUser?.uid;
      if (!uid) throw new Error('Not authenticated');
      const validRows = rows.filter((r) => r.errors.length === 0).slice(0, 100);
      if (validRows.length === 0) return 0;

      const createdPairs: { id: string; row: ParsedStudentCsvRow }[] = validRows.map((row, idx) => ({
        id: sanitizeDocId(`stu_csv_${Date.now()}_${idx}`),
        row,
      }));

      // Stage 1: Parent student documents
      try {
        const batch1 = writeBatch(db);
        for (const { id, row } of createdPairs) {
          batch1.set(doc(db, 'students', id), {
            studentCode: row.studentCode,
            firstName: row.firstName,
            lastName: row.lastName,
            gradeLevel: row.gradeLevel,
            homeroom: row.homeroom,
            courses: row.courses.slice(0, 15),
            enrollmentStatus: 'active',
            advisorNote: '',
            workspaceId: WORKSPACE_ID,
            createdByUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch1.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'students/csv_import');
      }

      // Stage 2: Isolated guardian contacts for imported rows that have contact info
      const rowsWithContacts = createdPairs.filter(
        ({ row }) =>
          row.primaryGuardianName || row.primaryPhone || row.primaryEmail || row.homeAddress,
      );
      if (rowsWithContacts.length > 0) {
        try {
          const batch2 = writeBatch(db);
          for (const { id, row } of rowsWithContacts) {
            batch2.set(doc(db, 'students', id, 'private', 'contacts'), {
              primaryGuardianName: row.primaryGuardianName,
              primaryRelationship: row.primaryRelationship,
              primaryPhone: row.primaryPhone,
              primaryEmail: row.primaryEmail,
              secondaryGuardianName: '',
              secondaryRelationship: '',
              secondaryPhone: '',
              secondaryEmail: '',
              homeAddress: row.homeAddress,
              emergencyNotes: '',
              preferredContactMethod: 'phone',
              updatedByUid: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch2.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'students/csv_import_contacts');
        }
      }

      notify('success', `Imported ${validRows.length} student records from CSV.`);
      return validRows.length;
    },
    [firebaseUser?.uid, notify],
  );

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      firebaseUser,
      accessState,
      staffProfile,
      dataLoading,
      authError,
      settings,
      students,
      assignments,
      gradeEntries,
      attendanceRecords,
      metricsByStudent,
      alerts,
      toasts,
      canEditGrades,
      canManageStudents,
      canManageStaff,
      signInWithGoogle,
      signOutUser,
      notify,
      dismissToast,
      addStudent,
      updateStudent,
      deleteStudent,
      fetchGuardianContacts,
      saveGuardianContacts,
      fetchContactLogs,
      addContactLog,
      toggleContactLogResolved,
      deleteContactLog,
      addAssignment,
      deleteAssignment,
      saveGradeEntry,
      saveAttendanceRecord,
      batchMarkAttendance,
      updateWorkspaceSettings,
      loadSampleWorkspace,
      importStudentsBatch,
    }),
    [
      firebaseUser,
      accessState,
      staffProfile,
      dataLoading,
      authError,
      settings,
      students,
      assignments,
      gradeEntries,
      attendanceRecords,
      metricsByStudent,
      alerts,
      toasts,
      canEditGrades,
      canManageStudents,
      canManageStaff,
      signInWithGoogle,
      signOutUser,
      notify,
      dismissToast,
      addStudent,
      updateStudent,
      deleteStudent,
      fetchGuardianContacts,
      saveGuardianContacts,
      fetchContactLogs,
      addContactLog,
      toggleContactLogResolved,
      deleteContactLog,
      addAssignment,
      deleteAssignment,
      saveGradeEntry,
      saveAttendanceRecord,
      batchMarkAttendance,
      updateWorkspaceSettings,
      loadSampleWorkspace,
      importStudentsBatch,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
