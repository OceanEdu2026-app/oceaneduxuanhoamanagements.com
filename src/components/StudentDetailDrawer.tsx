import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  FileText,
  Mail,
  MessageSquare,
  Phone,
  Save,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatPercentage,
  getAttendanceToneClass,
  getGradeToneClass,
  getTodayIsoDate,
} from '../lib/academic';
import type {
  ContactChannel,
  ContactLog,
  EnrollmentStatus,
  GuardianContacts,
  PreferredContactMethod,
} from '../types';

interface StudentDetailDrawerProps {
  studentId: string | null;
  initialTab?: 'overview' | 'contacts' | 'logs';
  onClose: () => void;
  onOpenReportCard: (studentId: string) => void;
}

const EMPTY_CONTACTS: Omit<GuardianContacts, 'updatedByUid' | 'createdAt' | 'updatedAt'> = {
  primaryGuardianName: '',
  primaryRelationship: 'Parent',
  primaryPhone: '',
  primaryEmail: '',
  secondaryGuardianName: '',
  secondaryRelationship: '',
  secondaryPhone: '',
  secondaryEmail: '',
  homeAddress: '',
  emergencyNotes: '',
  preferredContactMethod: 'phone',
};

const CHANNEL_LABELS: Record<ContactChannel, string> = {
  phone: 'Phone Call',
  email: 'Email',
  in_person: 'In-Person',
  note: 'Internal Note',
};

export function StudentDetailDrawer({
  studentId,
  initialTab = 'overview',
  onClose,
  onOpenReportCard,
}: StudentDetailDrawerProps) {
  const {
    students,
    attendanceRecords,
    metricsByStudent,
    settings,
    staffProfile,
    canManageStudents,
    canManageStaff,
    updateStudent,
    deleteStudent,
    fetchGuardianContacts,
    saveGuardianContacts,
    fetchContactLogs,
    addContactLog,
    toggleContactLogResolved,
    deleteContactLog,
  } = useWorkspace();

  const student = useMemo(
    () => students.find((s) => s.id === studentId) || null,
    [studentId, students],
  );
  const metrics = student ? metricsByStudent.get(student.id) : undefined;

  const [activeTab, setActiveTab] = useState<'overview' | 'contacts' | 'logs'>(initialTab);
  const [loadingSubdata, setLoadingSubdata] = useState(false);

  // Academic edit state
  const [homeroom, setHomeroom] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [enrollmentStatus, setEnrollmentStatus] = useState<EnrollmentStatus>('active');
  const [advisorNote, setAdvisorNote] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [confirmDeleteStudent, setConfirmDeleteStudent] = useState(false);

  // Contacts state
  const [contacts, setContacts] = useState(EMPTY_CONTACTS);
  const [contactsExist, setContactsExist] = useState(false);
  const [savingContacts, setSavingContacts] = useState(false);

  // Communication logs state
  const [logs, setLogs] = useState<ContactLog[]>([]);
  const [logDate, setLogDate] = useState(getTodayIsoDate());
  const [logChannel, setLogChannel] = useState<ContactChannel>('phone');
  const [logGuardian, setLogGuardian] = useState('');
  const [logSummary, setLogSummary] = useState('');
  const [logFollowUp, setLogFollowUp] = useState(false);
  const [savingLog, setSavingLog] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, studentId]);

  useEffect(() => {
    if (!student) return;
    setHomeroom(student.homeroom);
    setGradeLevel(student.gradeLevel);
    setEnrollmentStatus(student.enrollmentStatus);
    setAdvisorNote(student.advisorNote);
    setConfirmDeleteStudent(false);

    let cancelled = false;
    setLoadingSubdata(true);

    Promise.all([fetchGuardianContacts(student.id), fetchContactLogs(student.id)])
      .then(([cData, logList]) => {
        if (cancelled) return;
        if (cData) {
          setContactsExist(true);
          setContacts({
            primaryGuardianName: cData.primaryGuardianName || '',
            primaryRelationship: cData.primaryRelationship || '',
            primaryPhone: cData.primaryPhone || '',
            primaryEmail: cData.primaryEmail || '',
            secondaryGuardianName: cData.secondaryGuardianName || '',
            secondaryRelationship: cData.secondaryRelationship || '',
            secondaryPhone: cData.secondaryPhone || '',
            secondaryEmail: cData.secondaryEmail || '',
            homeAddress: cData.homeAddress || '',
            emergencyNotes: cData.emergencyNotes || '',
            preferredContactMethod: cData.preferredContactMethod || 'phone',
          });
          setLogGuardian(cData.primaryGuardianName || '');
        } else {
          setContactsExist(false);
          setContacts(EMPTY_CONTACTS);
          setLogGuardian('');
        }
        setLogs(logList);
      })
      .finally(() => {
        if (!cancelled) setLoadingSubdata(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchContactLogs, fetchGuardianContacts, student]);

  const recentAttendance = useMemo(() => {
    if (!student) return [];
    return attendanceRecords
      .filter((r) => r.studentId === student.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 10);
  }, [attendanceRecords, student]);

  if (!student) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateStudent(student.id, {
        homeroom,
        gradeLevel: canManageStudents ? gradeLevel : undefined,
        enrollmentStatus: canManageStaff ? enrollmentStatus : undefined,
        advisorNote,
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveContacts = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingContacts(true);
    try {
      await saveGuardianContacts(student.id, contacts, contactsExist);
      setContactsExist(true);
      if (!logGuardian && contacts.primaryGuardianName) {
        setLogGuardian(contacts.primaryGuardianName);
      }
    } finally {
      setSavingContacts(false);
    }
  };

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logGuardian.trim() || !logSummary.trim()) return;
    setSavingLog(true);
    try {
      const created = await addContactLog(student.id, {
        date: logDate,
        channel: logChannel,
        guardianName: logGuardian.trim(),
        summary: logSummary.trim(),
        followUpRequired: logFollowUp,
      });
      setLogs((prev) => [created, ...prev].sort((a, b) => b.date.localeCompare(a.date)));
      setLogSummary('');
      setLogFollowUp(false);
    } finally {
      setSavingLog(false);
    }
  };

  const handleToggleFollowUp = async (log: ContactLog) => {
    const nextVal = !log.followUpResolved;
    await toggleContactLogResolved(student.id, log.id, nextVal);
    setLogs((prev) =>
      prev.map((item) => (item.id === log.id ? { ...item, followUpResolved: nextVal } : item)),
    );
  };

  const handleDeleteLog = async (logId: string) => {
    await deleteContactLog(student.id, logId);
    setLogs((prev) => prev.filter((item) => item.id !== logId));
  };

  const handleDeleteStudent = async () => {
    await deleteStudent(student.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/35 flex justify-end">
      <div className="w-full max-w-2xl bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 truncate">
              {student.firstName} {student.lastName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              {student.studentCode} · {student.gradeLevel} · {student.homeroom}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenReportCard(student.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Report Card
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              aria-label="Close student drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/70 divide-x divide-slate-200">
          <div className="px-5 py-3">
            <p className="text-[11px] font-medium text-slate-500">Overall Grade</p>
            <p
              className={`text-base font-bold font-mono tabular-nums mt-0.5 ${getGradeToneClass(metrics?.overallPercentage ?? null)}`}
            >
              {formatPercentage(metrics?.overallPercentage ?? null)}{' '}
              <span className="text-slate-700">{metrics?.overallLetter ?? '—'}</span>
            </p>
          </div>
          <div className="px-5 py-3">
            <p className="text-[11px] font-medium text-slate-500">Attendance Rate</p>
            <p
              className={`text-base font-bold font-mono tabular-nums mt-0.5 ${getAttendanceToneClass(metrics?.attendanceRate ?? null)}`}
            >
              {formatPercentage(metrics?.attendanceRate ?? null)}
            </p>
          </div>
          <div className="px-5 py-3">
            <p className="text-[11px] font-medium text-slate-500">Unexcused / Missing</p>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
              {metrics?.absentDays ?? 0} abs · {metrics?.missingAssignmentsCount ?? 0} miss
            </p>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="px-6 pt-3 border-b border-slate-200 flex items-center gap-6">
          {(
            [
              { id: 'overview', label: 'Academic Overview' },
              { id: 'contacts', label: 'Guardian Directory' },
              { id: 'logs', label: `Contact Log (${logs.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'overview' && (
            <>
              {/* Course Grades Table */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Course Grades ({settings.academicTerm})
                </h3>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <th className="py-2 px-3 font-medium">Course</th>
                        <th className="py-2 px-3 font-medium text-right">Points</th>
                        <th className="py-2 px-3 font-medium text-right">Percentage</th>
                        <th className="py-2 px-3 font-medium text-right">Letter</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(metrics?.courseSummaries || []).map((cs) => (
                        <tr key={cs.course}>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {cs.course}
                            {cs.missingCount > 0 && (
                              <span className="ml-2 text-red-600 font-normal">
                                ({cs.missingCount} missing)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {cs.possiblePoints > 0
                              ? `${cs.earnedPoints} / ${cs.possiblePoints}`
                              : '—'}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${getGradeToneClass(cs.percentage)}`}
                          >
                            {formatPercentage(cs.percentage)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800">
                            {cs.letter}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Attendance */}
              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Recent Attendance History
                </h3>
                {recentAttendance.length === 0 ? (
                  <p className="text-xs text-slate-500">No attendance entries recorded yet.</p>
                ) : (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-xs">
                    {recentAttendance.map((rec) => (
                      <div key={rec.id} className="px-3.5 py-2 flex items-center justify-between gap-4">
                        <span className="font-mono tabular-nums text-slate-700">{rec.date}</span>
                        <span className="text-slate-500 truncate flex-1">{rec.note || '—'}</span>
                        <span
                          className={`font-semibold capitalize whitespace-nowrap ${
                            rec.status === 'present'
                              ? 'text-emerald-700'
                              : rec.status === 'late'
                                ? 'text-amber-700'
                                : rec.status === 'absent'
                                  ? 'text-red-700'
                                  : 'text-slate-600'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Editable Profile Metadata */}
              <form
                onSubmit={(e) => void handleSaveProfile(e)}
                className="pt-4 border-t border-slate-200 space-y-3"
              >
                <h3 className="text-sm font-semibold text-slate-900">Placement &amp; Advisor Notes</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Grade Level
                    </label>
                    <input
                      type="text"
                      disabled={!canManageStudents}
                      value={gradeLevel}
                      onChange={(e) => setGradeLevel(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Homeroom
                    </label>
                    <input
                      type="text"
                      value={homeroom}
                      onChange={(e) => setHomeroom(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                    <select
                      disabled={!canManageStaff}
                      value={enrollmentStatus}
                      onChange={(e) => setEnrollmentStatus(e.target.value as EnrollmentStatus)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="graduated">Graduated</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Advisor Note
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={advisorNote}
                    onChange={(e) => setAdvisorNote(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  {canManageStaff ? (
                    confirmDeleteStudent ? (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-red-700 font-medium">Confirm delete?</span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteStudent()}
                          className="px-2.5 py-1 bg-red-600 text-white rounded-md font-medium hover:bg-red-700"
                        >
                          Yes, Remove
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteStudent(false)}
                          className="px-2.5 py-1 border border-slate-300 rounded-md text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteStudent(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove Student
                      </button>
                    )
                  ) : (
                    <span />
                  )}

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </>
          )}

          {activeTab === 'contacts' && (
            <form onSubmit={(e) => void handleSaveContacts(e)} className="space-y-5">
              {loadingSubdata ? (
                <p className="text-xs text-slate-500">Loading guardian contact record...</p>
              ) : (
                <>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 mb-3">Primary Guardian</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          maxLength={100}
                          value={contacts.primaryGuardianName}
                          onChange={(e) =>
                            setContacts((c) => ({ ...c, primaryGuardianName: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Relationship
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={contacts.primaryRelationship}
                          onChange={(e) =>
                            setContacts((c) => ({ ...c, primaryRelationship: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Phone Number
                        </label>
                        <input
                          type="text"
                          maxLength={32}
                          value={contacts.primaryPhone}
                          onChange={(e) =>
                            setContacts((c) => ({ ...c, primaryPhone: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Email Address
                        </label>
                        <input
                          type="email"
                          maxLength={160}
                          value={contacts.primaryEmail}
                          onChange={(e) =>
                            setContacts((c) => ({ ...c, primaryEmail: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200">
                    <h3 className="text-sm font-semibold text-slate-900 mb-3">
                      Secondary Guardian / Emergency Contact
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          maxLength={100}
                          value={contacts.secondaryGuardianName}
                          onChange={(e) =>
                            setContacts((c) => ({ ...c, secondaryGuardianName: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Relationship
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={contacts.secondaryRelationship}
                          onChange={(e) =>
                            setContacts((c) => ({ ...c, secondaryRelationship: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Phone Number
                        </label>
                        <input
                          type="text"
                          maxLength={32}
                          value={contacts.secondaryPhone}
                          onChange={(e) =>
                            setContacts((c) => ({ ...c, secondaryPhone: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Email Address
                        </label>
                        <input
                          type="email"
                          maxLength={160}
                          value={contacts.secondaryEmail}
                          onChange={(e) =>
                            setContacts((c) => ({ ...c, secondaryEmail: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Preferred Contact Method
                        </label>
                        <select
                          value={contacts.preferredContactMethod}
                          onChange={(e) =>
                            setContacts((c) => ({
                              ...c,
                              preferredContactMethod: e.target.value as PreferredContactMethod,
                            }))
                          }
                          className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-indigo-500"
                        >
                          <option value="phone">Phone Call</option>
                          <option value="email">Email</option>
                          <option value="sms">SMS / Text</option>
                          <option value="in_person">In-Person Meeting</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Home Address
                        </label>
                        <input
                          type="text"
                          maxLength={240}
                          value={contacts.homeAddress}
                          onChange={(e) =>
                            setContacts((c) => ({ ...c, homeAddress: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Emergency, Medical &amp; Pickup Notes
                      </label>
                      <textarea
                        rows={3}
                        maxLength={400}
                        value={contacts.emergencyNotes}
                        onChange={(e) =>
                          setContacts((c) => ({ ...c, emergencyNotes: e.target.value }))
                        }
                        placeholder="Allergies, authorized pickup contacts, translation preferences..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={savingContacts}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingContacts ? 'Saving...' : 'Save Contact Directory'}
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {activeTab === 'logs' && (
            <div className="space-y-6">
              {/* New Log Form */}
              <form
                onSubmit={(e) => void handleAddLog(e)}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <h3 className="text-xs font-semibold text-slate-900">
                  Record Parent / Guardian Communication
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Channel
                    </label>
                    <select
                      value={logChannel}
                      onChange={(e) => setLogChannel(e.target.value as ContactChannel)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    >
                      <option value="phone">Phone Call</option>
                      <option value="email">Email</option>
                      <option value="in_person">In-Person Meeting</option>
                      <option value="note">Internal Note</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Guardian Spoke With *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={logGuardian}
                      onChange={(e) => setLogGuardian(e.target.value)}
                      placeholder="Guardian name"
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Discussion Summary &amp; Next Steps *
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={1000}
                    value={logSummary}
                    onChange={(e) => setLogSummary(e.target.value)}
                    placeholder="Document conversation points, attendance/grade plan, and parent feedback..."
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center justify-between gap-4">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={logFollowUp}
                      onChange={(e) => setLogFollowUp(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    Requires follow-up check-in
                  </label>

                  <button
                    type="submit"
                    disabled={savingLog}
                    className="px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
                  >
                    {savingLog ? 'Logging...' : 'Log Communication'}
                  </button>
                </div>
              </form>

              {/* Chronological Log Feed */}
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-3">
                  Communication History
                </h3>
                {loadingSubdata ? (
                  <p className="text-xs text-slate-500">Loading history...</p>
                ) : logs.length === 0 ? (
                  <div className="border border-slate-200 rounded-lg p-6 text-center">
                    <MessageSquare className="w-5 h-5 text-slate-400 mx-auto mb-2" />
                    <p className="text-xs font-medium text-slate-700">
                      No guardian communications logged yet
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Use the form above to track calls, emails, and parent conferences.
                    </p>
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                    {logs.map((entry) => {
                      const canDelete =
                        staffProfile?.role === 'admin' || entry.authorUid === staffProfile?.uid;
                      return (
                        <div key={entry.id} className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs text-slate-600 flex-wrap">
                              {entry.channel === 'phone' && (
                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                              )}
                              {entry.channel === 'email' && (
                                <Mail className="w-3.5 h-3.5 text-slate-400" />
                              )}
                              {entry.channel === 'in_person' && (
                                <Users className="w-3.5 h-3.5 text-slate-400" />
                              )}
                              {entry.channel === 'note' && (
                                <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                              )}
                              <span className="font-semibold text-slate-900">
                                {entry.guardianName}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span>{CHANNEL_LABELS[entry.channel]}</span>
                              <span className="text-slate-400">·</span>
                              <span className="font-mono tabular-nums">{entry.date}</span>
                            </div>

                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteLog(entry.id)}
                                className="p-1 text-slate-400 hover:text-red-600 rounded"
                                title="Delete log entry"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                            {entry.summary}
                          </p>

                          <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                            <span>Logged by {entry.authorName}</span>
                            {entry.followUpRequired && (
                              <button
                                type="button"
                                onClick={() => void handleToggleFollowUp(entry)}
                                className={`inline-flex items-center gap-1 font-medium transition-colors ${
                                  entry.followUpResolved
                                    ? 'text-emerald-700 hover:text-slate-600'
                                    : 'text-amber-700 hover:text-emerald-700'
                                }`}
                              >
                                {entry.followUpResolved ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    Follow-up resolved
                                  </>
                                ) : (
                                  <>
                                    <Circle className="w-3.5 h-3.5" />
                                    Mark follow-up resolved
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
