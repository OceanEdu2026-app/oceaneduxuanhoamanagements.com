import { useMemo, useState } from 'react';
import {
  Download,
  FileText,
  Phone,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatPercentage,
  getAttendanceToneClass,
  getGradeToneClass,
} from '../lib/academic';
import { exportRosterCsv } from '../lib/csv';
import type { EnrollmentStatus, PreferredContactMethod } from '../types';

interface StudentsViewProps {
  onSelectStudent: (studentId: string, initialTab?: 'overview' | 'contacts' | 'logs') => void;
  onOpenReportCard: (studentId: string) => void;
  onOpenCsvImport: () => void;
  showAddModal: boolean;
  onCloseAddModal: () => void;
  onOpenAddModal: () => void;
}

export function StudentsView({
  onSelectStudent,
  onOpenReportCard,
  onOpenCsvImport,
  showAddModal,
  onCloseAddModal,
  onOpenAddModal,
}: StudentsViewProps) {
  const {
    students,
    metricsByStudent,
    alerts,
    settings,
    canManageStudents,
    addStudent,
    notify,
  } = useWorkspace();

  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'all' | EnrollmentStatus>('active');

  // Add Student Modal state
  const [studentCode, setStudentCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gradeLevel, setGradeLevel] = useState('10th Grade');
  const [homeroom, setHomeroom] = useState('Room 204');
  const [selectedCourses, setSelectedCourses] = useState<string[]>(settings.courses);
  const [advisorNote, setAdvisorNote] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [guardianRelationship, setGuardianRelationship] = useState('Parent');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [guardianEmail, setGuardianEmail] = useState('');
  const [homeAddress, setHomeAddress] = useState('');
  const [preferredMethod, setPreferredMethod] = useState<PreferredContactMethod>('phone');
  const [submitting, setSubmitting] = useState(false);

  const gradeLevels = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) set.add(s.gradeLevel);
    return Array.from(set).sort();
  }, [students]);

  const alertCountByStudent = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of alerts) {
      map.set(a.studentId, (map.get(a.studentId) || 0) + 1);
    }
    return map;
  }, [alerts]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (statusFilter !== 'all' && s.enrollmentStatus !== statusFilter) return false;
      if (gradeFilter !== 'ALL' && s.gradeLevel !== gradeFilter) return false;
      if (!q) return true;
      return (
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.homeroom.toLowerCase().includes(q) ||
        s.gradeLevel.toLowerCase().includes(q)
      );
    });
  }, [gradeFilter, searchQuery, statusFilter, students]);

  const toggleCourse = (course: string) => {
    setSelectedCourses((prev) =>
      prev.includes(course) ? prev.filter((c) => c !== course) : [...prev, course],
    );
  };

  const resetForm = () => {
    setStudentCode('');
    setFirstName('');
    setLastName('');
    setGradeLevel('10th Grade');
    setHomeroom('Room 204');
    setSelectedCourses(settings.courses);
    setAdvisorNote('');
    setGuardianName('');
    setGuardianRelationship('Parent');
    setGuardianPhone('');
    setGuardianEmail('');
    setHomeAddress('');
    setPreferredMethod('phone');
  };

  const handleAddStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = studentCode.trim() || `STU-${1000 + students.length + 1}`;
    if (!firstName.trim() || !lastName.trim()) {
      notify('error', 'First and last name are required.');
      return;
    }
    if (!/^[A-Za-z0-9\-]{2,24}$/.test(code)) {
      notify('error', 'Student code must be 2–24 letters, numbers, or hyphens.');
      return;
    }

    setSubmitting(true);
    try {
      await addStudent({
        studentCode: code,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gradeLevel: gradeLevel.trim(),
        homeroom: homeroom.trim(),
        courses: selectedCourses,
        enrollmentStatus: 'active',
        advisorNote: advisorNote.trim(),
        contacts:
          guardianName.trim() || guardianPhone.trim() || guardianEmail.trim() || homeAddress.trim()
            ? {
                primaryGuardianName: guardianName.trim(),
                primaryRelationship: guardianRelationship.trim(),
                primaryPhone: guardianPhone.trim(),
                primaryEmail: guardianEmail.trim(),
                homeAddress: homeAddress.trim(),
                preferredContactMethod: preferredMethod,
              }
            : undefined,
      });
      resetForm();
      onCloseAddModal();
    } finally {
      setSubmitting(false);
    }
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
              placeholder="Search name, code, room..."
              className="pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 focus:bg-white w-60"
            />
          </div>

          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Grade Levels</option>
            {gradeLevels.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['active', 'inactive', 'all'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => exportRosterCsv(filteredStudents, metricsByStudent)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          {canManageStudents && (
            <>
              <button
                type="button"
                onClick={onOpenCsvImport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                Import CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCourses(settings.courses);
                  onOpenAddModal();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Student
              </button>
            </>
          )}
        </div>
      </div>

      {/* Roster Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Grade &amp; Homeroom</th>
                <th className="py-3 px-4 text-right">Overall Grade</th>
                <th className="py-3 px-4 text-right">Attendance</th>
                <th className="py-3 px-4">Standing</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    No students match the current filter.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st) => {
                  const m = metricsByStudent.get(st.id);
                  const countAlerts = alertCountByStudent.get(st.id) || 0;
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(st.id, 'overview')}
                          className="font-semibold text-slate-900 hover:text-indigo-600 text-left block"
                        >
                          {st.firstName} {st.lastName}
                        </button>
                        <span className="text-xs font-mono text-slate-500">
                          {st.studentCode} · {st.courses.length} courses
                        </span>
                      </td>

                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {st.gradeLevel} · {st.homeroom}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span
                          className={`font-mono tabular-nums text-xs font-semibold ${getGradeToneClass(m?.overallPercentage ?? null)}`}
                        >
                          {formatPercentage(m?.overallPercentage ?? null)}
                        </span>
                        <span className="ml-1.5 font-mono text-xs font-bold text-slate-700">
                          {m?.overallLetter ?? '—'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span
                          className={`font-mono tabular-nums text-xs font-semibold ${getAttendanceToneClass(m?.attendanceRate ?? null)}`}
                        >
                          {formatPercentage(m?.attendanceRate ?? null)}
                        </span>
                        <span className="block text-[11px] font-mono tabular-nums text-slate-400">
                          {m?.absentDays ?? 0} abs · {m?.lateDays ?? 0} late
                        </span>
                      </td>

                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {st.enrollmentStatus !== 'active' ? (
                          <span className="text-slate-500 capitalize">{st.enrollmentStatus}</span>
                        ) : countAlerts > 0 ? (
                          <span className="font-medium text-red-700">
                            {countAlerts} {countAlerts === 1 ? 'Alert' : 'Alerts'}
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-medium">Good Standing</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onSelectStudent(st.id, 'contacts')}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            Contacts
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenReportCard(st.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-600"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Report Card
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl my-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Enroll New Student</h3>
              <button
                type="button"
                onClick={onCloseAddModal}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleAddStudentSubmit(e)}
              className="p-6 space-y-5 max-h-[80vh] overflow-y-auto"
            >
              <div>
                <p className="text-xs font-semibold text-slate-900 mb-3">Academic Profile</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      First Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Last Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Student Code
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={studentCode}
                      onChange={(e) => setStudentCode(e.target.value)}
                      placeholder={`STU-${1000 + students.length + 1}`}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Grade Level *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={30}
                      value={gradeLevel}
                      onChange={(e) => setGradeLevel(e.target.value)}
                      placeholder="10th Grade"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Homeroom / Section *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={homeroom}
                      onChange={(e) => setHomeroom(e.target.value)}
                      placeholder="Room 204"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Enrolled Courses
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {settings.courses.map((course) => {
                      const active = selectedCourses.includes(course);
                      return (
                        <button
                          key={course}
                          type="button"
                          onClick={() => toggleCourse(course)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                            active
                              ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          {course}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Advisor Note
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={advisorNote}
                    onChange={(e) => setAdvisorNote(e.target.value)}
                    placeholder="Academic strengths, accommodations, or focus areas..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200">
                <p className="text-xs font-semibold text-slate-900 mb-1">
                  Primary Guardian Contact (Stored in Isolated Directory)
                </p>
                <p className="text-xs text-slate-500 mb-3">
                  Optional now—you can also add secondary guardians and emergency notes anytime.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Guardian Full Name
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={guardianName}
                      onChange={(e) => setGuardianName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Relationship
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={guardianRelationship}
                      onChange={(e) => setGuardianRelationship(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                    <input
                      type="text"
                      maxLength={32}
                      value={guardianPhone}
                      onChange={(e) => setGuardianPhone(e.target.value)}
                      placeholder="(555) 123-4567"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      maxLength={160}
                      value={guardianEmail}
                      onChange={(e) => setGuardianEmail(e.target.value)}
                      placeholder="guardian@example.com"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Preferred Method
                    </label>
                    <select
                      value={preferredMethod}
                      onChange={(e) =>
                        setPreferredMethod(e.target.value as PreferredContactMethod)
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-indigo-500"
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
                      value={homeAddress}
                      onChange={(e) => setHomeAddress(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onCloseAddModal}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg"
                >
                  {submitting ? 'Enrolling...' : 'Save Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
