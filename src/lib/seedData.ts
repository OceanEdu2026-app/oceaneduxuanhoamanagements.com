import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import {
  DEFAULT_COURSES,
  DEFAULT_SETTINGS,
  getRecentSchoolDates,
  makeAttendanceRecordId,
  makeGradeEntryId,
} from './academic';
import { db, handleFirestoreError, OperationType, WORKSPACE_ID } from './firebase';

interface SeedStudentSpec {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  gradeLevel: string;
  homeroom: string;
  advisorNote: string;
  contacts: {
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
    preferredContactMethod: 'phone' | 'email' | 'sms' | 'in_person';
  };
  scores: Record<string, { earned: number; status: 'graded' | 'missing' | 'excused'; comment?: string }>;
  attendancePattern: ('present' | 'late' | 'excused' | 'absent')[];
  logEntry?: {
    channel: 'phone' | 'email' | 'in_person' | 'note';
    guardianName: string;
    summary: string;
    followUpRequired: boolean;
  };
}

export async function seedSampleSchoolWorkspace(uid: string, authorName: string): Promise<void> {
  const recentDates = getRecentSchoolDates(7);

  const assignments = [
    {
      id: 'asgn_math_midterm',
      course: 'Mathematics',
      title: 'Quadratic Functions Exam',
      category: 'Exam' as const,
      maxPoints: 100,
      dueDate: recentDates[1],
    },
    {
      id: 'asgn_math_pset4',
      course: 'Mathematics',
      title: 'Problem Set 4: Factoring',
      category: 'Homework' as const,
      maxPoints: 25,
      dueDate: recentDates[4],
    },
    {
      id: 'asgn_eng_essay',
      course: 'English Literature',
      title: 'Literary Analysis Essay',
      category: 'Project' as const,
      maxPoints: 100,
      dueDate: recentDates[2],
    },
    {
      id: 'asgn_bio_lab',
      course: 'Biology',
      title: 'Cellular Respiration Lab Report',
      category: 'Project' as const,
      maxPoints: 50,
      dueDate: recentDates[3],
    },
    {
      id: 'asgn_hist_quiz',
      course: 'World History',
      title: 'Industrial Revolution Quiz',
      category: 'Quiz' as const,
      maxPoints: 40,
      dueDate: recentDates[5],
    },
    {
      id: 'asgn_cs_algo',
      course: 'Computer Science',
      title: 'Sorting Algorithms Benchmark',
      category: 'Project' as const,
      maxPoints: 50,
      dueDate: recentDates[6],
    },
  ];

  const students: SeedStudentSpec[] = [
    {
      id: 'stu_maya_lin',
      studentCode: 'STU-1001',
      firstName: 'Maya',
      lastName: 'Lin',
      gradeLevel: '10th Grade',
      homeroom: 'Room 204',
      advisorNote: 'Strong analytical writer; nominated for STEM peer tutoring.',
      contacts: {
        primaryGuardianName: 'Grace Lin',
        primaryRelationship: 'Mother',
        primaryPhone: '(555) 204-8821',
        primaryEmail: 'grace.lin@example.com',
        secondaryGuardianName: 'David Lin',
        secondaryRelationship: 'Father',
        secondaryPhone: '(555) 204-8822',
        secondaryEmail: 'david.lin@example.com',
        homeAddress: '142 Birchwood Ave, Brookside',
        emergencyNotes: 'No known allergies. Authorized pickup: Aunt Helen Lin.',
        preferredContactMethod: 'email',
      },
      scores: {
        asgn_math_midterm: { earned: 96, status: 'graded' },
        asgn_math_pset4: { earned: 24, status: 'graded' },
        asgn_eng_essay: { earned: 94, status: 'graded' },
        asgn_bio_lab: { earned: 48, status: 'graded' },
        asgn_hist_quiz: { earned: 38, status: 'graded' },
        asgn_cs_algo: { earned: 49, status: 'graded' },
      },
      attendancePattern: ['present', 'present', 'present', 'present', 'present', 'present', 'present'],
      logEntry: {
        channel: 'email',
        guardianName: 'Grace Lin',
        summary: 'Shared honor roll recognition and invited Maya to represent 10th grade at the Fall STEM Showcase.',
        followUpRequired: false,
      },
    },
    {
      id: 'stu_marcus_vance',
      studentCode: 'STU-1002',
      firstName: 'Marcus',
      lastName: 'Vance',
      gradeLevel: '10th Grade',
      homeroom: 'Room 204',
      advisorNote: 'Needs structured check-ins before major assessments; responds well to small-group math review.',
      contacts: {
        primaryGuardianName: 'Angela Vance',
        primaryRelationship: 'Mother',
        primaryPhone: '(555) 318-4910',
        primaryEmail: 'angela.vance@example.com',
        secondaryGuardianName: 'Robert Vance',
        secondaryRelationship: 'Father',
        secondaryPhone: '(555) 318-4911',
        secondaryEmail: 'r.vance@example.com',
        homeAddress: '880 Willow Creek Rd, Brookside',
        emergencyNotes: 'Asthma inhaler kept with school nurse.',
        preferredContactMethod: 'phone',
      },
      scores: {
        asgn_math_midterm: { earned: 58, status: 'graded', comment: 'Struggled with completing the square' },
        asgn_math_pset4: { earned: 0, status: 'missing', comment: 'Not submitted' },
        asgn_eng_essay: { earned: 72, status: 'graded' },
        asgn_bio_lab: { earned: 0, status: 'missing', comment: 'Absent on lab day' },
        asgn_hist_quiz: { earned: 26, status: 'graded' },
        asgn_cs_algo: { earned: 34, status: 'graded' },
      },
      attendancePattern: ['absent', 'present', 'absent', 'late', 'present', 'absent', 'present'],
      logEntry: {
        channel: 'phone',
        guardianName: 'Angela Vance',
        summary: 'Called regarding 3 unexcused absences this fortnight and missing Biology lab report. Scheduled Tuesday after-school study hall.',
        followUpRequired: true,
      },
    },
    {
      id: 'stu_elena_rostova',
      studentCode: 'STU-1003',
      firstName: 'Elena',
      lastName: 'Rostova',
      gradeLevel: '11th Grade',
      homeroom: 'Room 302',
      advisorNote: 'Consistent effort across humanities and science; varsity debate captain.',
      contacts: {
        primaryGuardianName: 'Viktor Rostov',
        primaryRelationship: 'Father',
        primaryPhone: '(555) 472-1934',
        primaryEmail: 'viktor.rostov@example.com',
        secondaryGuardianName: 'Natalia Rostova',
        secondaryRelationship: 'Mother',
        secondaryPhone: '(555) 472-1935',
        secondaryEmail: 'natalia.rostova@example.com',
        homeAddress: '55 Hawthorne Terrace, Brookside',
        emergencyNotes: 'None.',
        preferredContactMethod: 'email',
      },
      scores: {
        asgn_math_midterm: { earned: 87, status: 'graded' },
        asgn_math_pset4: { earned: 23, status: 'graded' },
        asgn_eng_essay: { earned: 95, status: 'graded' },
        asgn_bio_lab: { earned: 44, status: 'graded' },
        asgn_hist_quiz: { earned: 39, status: 'graded' },
        asgn_cs_algo: { earned: 43, status: 'graded' },
      },
      attendancePattern: ['present', 'present', 'excused', 'present', 'present', 'present', 'present'],
    },
    {
      id: 'stu_devon_brooks',
      studentCode: 'STU-1004',
      firstName: 'Devon',
      lastName: 'Brooks',
      gradeLevel: '9th Grade',
      homeroom: 'Room 110',
      advisorNote: 'Strong participation in Computer Science; working on essay organization.',
      contacts: {
        primaryGuardianName: 'Tanya Brooks',
        primaryRelationship: 'Mother',
        primaryPhone: '(555) 619-0274',
        primaryEmail: 'tanya.brooks@example.com',
        secondaryGuardianName: '',
        secondaryRelationship: '',
        secondaryPhone: '',
        secondaryEmail: '',
        homeAddress: '312 Elmhurst Dr, Apt 4B, Brookside',
        emergencyNotes: 'Peanut allergy — EpiPen on file in clinic.',
        preferredContactMethod: 'sms',
      },
      scores: {
        asgn_math_midterm: { earned: 81, status: 'graded' },
        asgn_math_pset4: { earned: 21, status: 'graded' },
        asgn_eng_essay: { earned: 76, status: 'graded' },
        asgn_bio_lab: { earned: 41, status: 'graded' },
        asgn_hist_quiz: { earned: 33, status: 'graded' },
        asgn_cs_algo: { earned: 48, status: 'graded' },
      },
      attendancePattern: ['present', 'late', 'present', 'present', 'present', 'present', 'present'],
    },
    {
      id: 'stu_sofia_mendez',
      studentCode: 'STU-1005',
      firstName: 'Sofia',
      lastName: 'Mendez',
      gradeLevel: '11th Grade',
      homeroom: 'Room 302',
      advisorNote: 'Recent family travel caused missed quiz; makeup scheduled for Friday.',
      contacts: {
        primaryGuardianName: 'Carlos Mendez',
        primaryRelationship: 'Father',
        primaryPhone: '(555) 784-5503',
        primaryEmail: 'carlos.mendez@example.com',
        secondaryGuardianName: 'Lucia Mendez',
        secondaryRelationship: 'Mother',
        secondaryPhone: '(555) 784-5504',
        secondaryEmail: 'lucia.mendez@example.com',
        homeAddress: '704 Sycamore Way, Brookside',
        emergencyNotes: 'Prefers Spanish translation for formal conference summaries.',
        preferredContactMethod: 'phone',
      },
      scores: {
        asgn_math_midterm: { earned: 68, status: 'graded' },
        asgn_math_pset4: { earned: 17, status: 'graded' },
        asgn_eng_essay: { earned: 74, status: 'graded' },
        asgn_bio_lab: { earned: 31, status: 'graded' },
        asgn_hist_quiz: { earned: 22, status: 'graded' },
        asgn_cs_algo: { earned: 32, status: 'graded' },
      },
      attendancePattern: ['present', 'absent', 'absent', 'present', 'late', 'present', 'present'],
      logEntry: {
        channel: 'in_person',
        guardianName: 'Lucia Mendez',
        summary: 'Met after dismissal to review Mathematics midterm concepts and share study guide for upcoming retake.',
        followUpRequired: true,
      },
    },
    {
      id: 'stu_liam_oconnor',
      studentCode: 'STU-1006',
      firstName: 'Liam',
      lastName: 'OConnor',
      gradeLevel: '9th Grade',
      homeroom: 'Room 110',
      advisorNote: 'Excellent lab partner; steady upward trend since October.',
      contacts: {
        primaryGuardianName: 'Patrick OConnor',
        primaryRelationship: 'Father',
        primaryPhone: '(555) 842-6619',
        primaryEmail: 'patrick.oconnor@example.com',
        secondaryGuardianName: 'Meghan OConnor',
        secondaryRelationship: 'Mother',
        secondaryPhone: '(555) 842-6620',
        secondaryEmail: 'meghan.oconnor@example.com',
        homeAddress: '29 Chestnut Pl, Brookside',
        emergencyNotes: 'None.',
        preferredContactMethod: 'email',
      },
      scores: {
        asgn_math_midterm: { earned: 84, status: 'graded' },
        asgn_math_pset4: { earned: 22, status: 'graded' },
        asgn_eng_essay: { earned: 88, status: 'graded' },
        asgn_bio_lab: { earned: 46, status: 'graded' },
        asgn_hist_quiz: { earned: 35, status: 'graded' },
        asgn_cs_algo: { earned: 42, status: 'graded' },
      },
      attendancePattern: ['present', 'present', 'present', 'present', 'present', 'late', 'present'],
    },
    {
      id: 'stu_amara_okafor',
      studentCode: 'STU-1007',
      firstName: 'Amara',
      lastName: 'Okafor',
      gradeLevel: '10th Grade',
      homeroom: 'Room 204',
      advisorNote: 'Top quartile across all STEM courses; leads robotics club.',
      contacts: {
        primaryGuardianName: 'Ngozi Okafor',
        primaryRelationship: 'Mother',
        primaryPhone: '(555) 901-3347',
        primaryEmail: 'ngozi.okafor@example.com',
        secondaryGuardianName: 'Chidi Okafor',
        secondaryRelationship: 'Father',
        secondaryPhone: '(555) 901-3348',
        secondaryEmail: 'chidi.okafor@example.com',
        homeAddress: '510 Oakridge Blvd, Brookside',
        emergencyNotes: 'None.',
        preferredContactMethod: 'email',
      },
      scores: {
        asgn_math_midterm: { earned: 93, status: 'graded' },
        asgn_math_pset4: { earned: 25, status: 'graded' },
        asgn_eng_essay: { earned: 91, status: 'graded' },
        asgn_bio_lab: { earned: 49, status: 'graded' },
        asgn_hist_quiz: { earned: 37, status: 'graded' },
        asgn_cs_algo: { earned: 50, status: 'graded' },
      },
      attendancePattern: ['present', 'present', 'present', 'present', 'present', 'present', 'present'],
    },
    {
      id: 'stu_noah_kim',
      studentCode: 'STU-1008',
      firstName: 'Noah',
      lastName: 'Kim',
      gradeLevel: '9th Grade',
      homeroom: 'Room 110',
      advisorNote: 'Creative thinker in History and English; occasional morning tardiness.',
      contacts: {
        primaryGuardianName: 'Min-Jae Kim',
        primaryRelationship: 'Father',
        primaryPhone: '(555) 553-2091',
        primaryEmail: 'minjae.kim@example.com',
        secondaryGuardianName: 'Soo-Jin Kim',
        secondaryRelationship: 'Mother',
        secondaryPhone: '(555) 553-2092',
        secondaryEmail: 'soojin.kim@example.com',
        homeAddress: '198 Linden Park Way, Brookside',
        emergencyNotes: 'Wears glasses for board reading.',
        preferredContactMethod: 'phone',
      },
      scores: {
        asgn_math_midterm: { earned: 74, status: 'graded' },
        asgn_math_pset4: { earned: 19, status: 'graded' },
        asgn_eng_essay: { earned: 86, status: 'graded' },
        asgn_bio_lab: { earned: 39, status: 'graded' },
        asgn_hist_quiz: { earned: 36, status: 'graded' },
        asgn_cs_algo: { earned: 38, status: 'graded' },
      },
      attendancePattern: ['present', 'late', 'present', 'present', 'excused', 'present', 'present'],
    },
  ];

  // Batch 1: Parent documents (settings/workspace, students, assignments)
  try {
    const batch1 = writeBatch(db);

    batch1.set(doc(db, 'settings', 'workspace'), {
      ...DEFAULT_SETTINGS,
      seededSampleData: true,
      updatedByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const s of students) {
      batch1.set(doc(db, 'students', s.id), {
        studentCode: s.studentCode,
        firstName: s.firstName,
        lastName: s.lastName,
        gradeLevel: s.gradeLevel,
        homeroom: s.homeroom,
        courses: DEFAULT_COURSES,
        enrollmentStatus: 'active',
        advisorNote: s.advisorNote,
        workspaceId: WORKSPACE_ID,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const a of assignments) {
      batch1.set(doc(db, 'assignments', a.id), {
        course: a.course,
        title: a.title,
        category: a.category,
        maxPoints: a.maxPoints,
        dueDate: a.dueDate,
        term: DEFAULT_SETTINGS.academicTerm,
        workspaceId: WORKSPACE_ID,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed/batch1');
  }

  // Batch 2: Dependent subcollections & relational documents (contacts, contactLogs, gradeEntries, attendance)
  try {
    const batch2 = writeBatch(db);

    for (const s of students) {
      // Isolated guardian contacts PII document
      batch2.set(doc(db, 'students', s.id, 'private', 'contacts'), {
        ...s.contacts,
        updatedByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Sample guardian contact log if specified
      if (s.logEntry) {
        batch2.set(doc(db, 'students', s.id, 'contactLogs', `log_init_${s.id}`), {
          studentId: s.id,
          date: recentDates[recentDates.length - 1],
          channel: s.logEntry.channel,
          guardianName: s.logEntry.guardianName,
          summary: s.logEntry.summary,
          followUpRequired: s.logEntry.followUpRequired,
          followUpResolved: false,
          authorUid: uid,
          authorName: authorName.slice(0, 100) || 'School Admin',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Grade entries
      for (const a of assignments) {
        const score = s.scores[a.id];
        if (!score) continue;
        const entryId = makeGradeEntryId(a.id, s.id);
        batch2.set(doc(db, 'gradeEntries', entryId), {
          studentId: s.id,
          assignmentId: a.id,
          course: a.course,
          pointsEarned: score.earned,
          maxPoints: a.maxPoints,
          status: score.status,
          comment: score.comment ?? '',
          workspaceId: WORKSPACE_ID,
          recordedByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Attendance entries for the last 7 school days
      s.attendancePattern.forEach((status, dayIdx) => {
        const dateStr = recentDates[dayIdx];
        if (!dateStr) return;
        const recId = makeAttendanceRecordId(dateStr, s.id);
        batch2.set(doc(db, 'attendance', recId), {
          studentId: s.id,
          date: dateStr,
          status,
          note:
            status === 'excused'
              ? 'Parent note received'
              : status === 'late'
                ? 'Arrived 10 min after bell'
                : '',
          workspaceId: WORKSPACE_ID,
          recordedByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    }

    await batch2.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed/batch2');
  }
}
