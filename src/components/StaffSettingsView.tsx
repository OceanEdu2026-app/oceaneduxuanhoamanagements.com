import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Plus, Save, Shield, Trash2, UserPlus } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { emailToInviteId, truncateStr } from '../lib/academic';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { StaffInvite, StaffMember, StaffRole, StaffStatus } from '../types';

export function StaffSettingsView() {
  const {
    settings,
    staffProfile,
    firebaseUser,
    canManageStaff,
    updateWorkspaceSettings,
    notify,
  } = useWorkspace();

  // Workspace Settings form state
  const [schoolName, setSchoolName] = useState(settings.schoolName);
  const [academicTerm, setAcademicTerm] = useState(settings.academicTerm);
  const [courses, setCourses] = useState<string[]>(settings.courses);
  const [newCourseInput, setNewCourseInput] = useState('');
  const [lowGradeThreshold, setLowGradeThreshold] = useState(String(settings.lowGradeThreshold));
  const [lowAttendanceThreshold, setLowAttendanceThreshold] = useState(
    String(settings.lowAttendanceThreshold),
  );
  const [maxUnexcusedAbsences, setMaxUnexcusedAbsences] = useState(
    String(settings.maxUnexcusedAbsences),
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Admin-only staff roster & invites state
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [inviteList, setInviteList] = useState<StaffInvite[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteDept, setInviteDept] = useState('Faculty');
  const [inviteRole, setInviteRole] = useState<StaffRole>('teacher');
  const [submittingInvite, setSubmittingInvite] = useState(false);

  useEffect(() => {
    setSchoolName(settings.schoolName);
    setAcademicTerm(settings.academicTerm);
    setCourses(settings.courses);
    setLowGradeThreshold(String(settings.lowGradeThreshold));
    setLowAttendanceThreshold(String(settings.lowAttendanceThreshold));
    setMaxUnexcusedAbsences(String(settings.maxUnexcusedAbsences));
  }, [settings]);

  // Admin-only listeners for staff & staffInvites (strictly satisfies allow list query rules!)
  useEffect(() => {
    if (!canManageStaff || !firebaseUser?.uid) return;

    const staffQ = query(
      collection(db, 'staff'),
      where('status', 'in', ['active', 'disabled']),
      limit(100),
    );
    const unsubStaff = onSnapshot(
      staffQ,
      (snap) => {
        setStaffList(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffMember, 'id'>) }))
            .sort((a, b) => a.displayName.localeCompare(b.displayName)),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'staff'),
    );

    const invitesQ = query(
      collection(db, 'staffInvites'),
      where('status', 'in', ['pending', 'accepted', 'revoked']),
      limit(100),
    );
    const unsubInvites = onSnapshot(
      invitesQ,
      (snap) => {
        setInviteList(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<StaffInvite, 'id'>) }))
            .sort((a, b) => a.email.localeCompare(b.email)),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'staffInvites'),
    );

    return () => {
      unsubStaff();
      unsubInvites();
    };
  }, [canManageStaff, firebaseUser?.uid]);

  const handleAddCourse = () => {
    const cleaned = truncateStr(newCourseInput, 80);
    if (!cleaned || courses.includes(cleaned) || courses.length >= 20) return;
    setCourses((prev) => [...prev, cleaned]);
    setNewCourseInput('');
  };

  const handleRemoveCourse = (course: string) => {
    if (courses.length <= 1) {
      notify('error', 'At least one course must remain configured.');
      return;
    }
    setCourses((prev) => prev.filter((c) => c !== course));
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageStaff) return;
    setSavingSettings(true);
    try {
      await updateWorkspaceSettings({
        schoolName,
        academicTerm,
        courses,
        lowGradeThreshold: Number(lowGradeThreshold) || 70,
        lowAttendanceThreshold: Number(lowAttendanceThreshold) || 85,
        maxUnexcusedAbsences: Number(maxUnexcusedAbsences) || 3,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const uid = firebaseUser?.uid;
    if (!uid || !canManageStaff) return;
    const normalizedEmail = inviteEmail.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizedEmail)) {
      notify('error', 'Enter a valid colleague email address.');
      return;
    }

    const inviteId = emailToInviteId(normalizedEmail);
    const existing = inviteList.find((inv) => inv.id === inviteId);
    const path = `staffInvites/${inviteId}`;

    setSubmittingInvite(true);
    try {
      if (existing) {
        await updateDoc(doc(db, 'staffInvites', inviteId), {
          displayName: truncateStr(inviteName || normalizedEmail.split('@')[0], 100),
          role: inviteRole,
          department: truncateStr(inviteDept || 'Faculty', 80),
          status: 'pending',
          updatedAt: serverTimestamp(),
        });
        notify('success', `Updated pending invitation for ${normalizedEmail}.`);
      } else {
        await setDoc(doc(db, 'staffInvites', inviteId), {
          email: normalizedEmail,
          displayName: truncateStr(inviteName || normalizedEmail.split('@')[0], 100),
          role: inviteRole,
          department: truncateStr(inviteDept || 'Faculty', 80),
          status: 'pending',
          invitedByUid: uid,
          claimedByUid: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('success', `Invited ${normalizedEmail} as ${inviteRole}.`);
      }
      setInviteEmail('');
      setInviteName('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setSubmittingInvite(false);
    }
  };

  const handleUpdateStaffMember = async (
    member: StaffMember,
    nextRole: StaffRole,
    nextStatus: StaffStatus,
  ) => {
    if (!canManageStaff) return;
    if (member.uid === firebaseUser?.uid && (nextRole !== 'admin' || nextStatus !== 'active')) {
      notify('error', 'You cannot demote or disable your own administrator account.');
      return;
    }
    const path = `staff/${member.uid}`;
    try {
      await updateDoc(doc(db, 'staff', member.uid), {
        displayName: member.displayName,
        role: nextRole,
        department: member.department,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      notify('success', `Updated permissions for ${member.displayName}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleRevokeInvite = async (invite: StaffInvite) => {
    if (!canManageStaff) return;
    const path = `staffInvites/${invite.id}`;
    try {
      await updateDoc(doc(db, 'staffInvites', invite.id), {
        displayName: invite.displayName,
        role: invite.role,
        department: invite.department,
        status: 'revoked',
        updatedAt: serverTimestamp(),
      });
      notify('info', `Revoked invite for ${invite.email}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Workspace Configuration & Alert Thresholds */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              School Workspace &amp; Automated Alert Thresholds
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Controls school branding on report cards, available courses, and alert triggers
            </p>
          </div>
          {!canManageStaff && (
            <span className="text-xs text-slate-500">Admin-managed configuration</span>
          )}
        </div>

        <form onSubmit={(e) => void handleSaveSettings(e)} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">School Name</label>
              <input
                type="text"
                disabled={!canManageStaff}
                required
                maxLength={120}
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Academic Term</label>
              <input
                type="text"
                disabled={!canManageStaff}
                required
                maxLength={60}
                value={academicTerm}
                onChange={(e) => setAcademicTerm(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-200">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Low-Grade Alert Threshold (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canManageStaff}
                value={lowGradeThreshold}
                onChange={(e) => setLowGradeThreshold(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Flag students whose overall average drops below this percentage.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Low-Attendance Alert Threshold (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                disabled={!canManageStaff}
                value={lowAttendanceThreshold}
                onChange={(e) => setLowAttendanceThreshold(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Flag students with cumulative attendance below this rate.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Unexcused Absence Alert Count
              </label>
              <input
                type="number"
                min={1}
                max={50}
                disabled={!canManageStaff}
                value={maxUnexcusedAbsences}
                onChange={(e) => setMaxUnexcusedAbsences(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Trigger critical absence alert at or above this many unexcused days.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <label className="block text-xs font-medium text-slate-700 mb-2">
              Active School Courses ({courses.length}/20)
            </label>
            <div className="flex flex-wrap gap-2 mb-3">
              {courses.map((course) => (
                <span
                  key={course}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-slate-100 text-slate-800 rounded-md"
                >
                  {course}
                  {canManageStaff && (
                    <button
                      type="button"
                      onClick={() => handleRemoveCourse(course)}
                      className="text-slate-400 hover:text-red-600"
                      aria-label={`Remove ${course}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            {canManageStaff && (
              <div className="flex items-center gap-2 max-w-sm">
                <input
                  type="text"
                  maxLength={80}
                  value={newCourseInput}
                  onChange={(e) => setNewCourseInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCourse();
                    }
                  }}
                  placeholder="Add new course (e.g., Physics)"
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAddCourse}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            )}
          </div>

          {canManageStaff && (
            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg"
              >
                <Save className="w-3.5 h-3.5" />
                {savingSettings ? 'Saving...' : 'Save Workspace Settings'}
              </button>
            </div>
          )}
        </form>
      </section>

      {/* Role Permissions Reference & Staff Management */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Multi-Staff Access &amp; Role Permissions
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Your current role:{' '}
              <strong className="text-slate-900 capitalize">{staffProfile?.role}</strong> ·{' '}
              {staffProfile?.email}
            </p>
          </div>
          <Shield className="w-4 h-4 text-indigo-600 shrink-0" />
        </div>

        <div className="p-6 space-y-6">
          {/* Role Matrix Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-6 border-b border-slate-200 text-xs">
            <div>
              <p className="font-semibold text-slate-900">Administrator (admin)</p>
              <p className="text-slate-600 mt-1 leading-relaxed">
                Full control over staff invitations, role assignments, school settings, student
                enrollment/deletion, gradebook, attendance, and guardian contacts.
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Educator (teacher)</p>
              <p className="text-slate-600 mt-1 leading-relaxed">
                Create assignments, enter and update student grades, take daily attendance, enroll
                students, update guardian contacts, log outreach, and print report cards.
              </p>
            </div>
            <div>
              <p className="font-semibold text-slate-900">Office / Counselor (staff)</p>
              <p className="text-slate-600 mt-1 leading-relaxed">
                Manage guardian contact directories, record parent communication logs, take daily
                attendance, and print report cards. Gradebook access is read-only.
              </p>
            </div>
          </div>

          {canManageStaff ? (
            <>
              {/* Invite New Colleague Form */}
              <form
                onSubmit={(e) => void handleCreateInvite(e)}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                  <UserPlus className="w-4 h-4 text-indigo-600" />
                  Pre-Authorize Staff Member by Google Email
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="colleague@school.edu"
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Full name"
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={inviteDept}
                    onChange={(e) => setInviteDept(e.target.value)}
                    placeholder="Department (e.g. Science)"
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                  <div className="flex items-center gap-2">
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as StaffRole)}
                      className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
                    >
                      <option value="teacher">Teacher</option>
                      <option value="staff">Staff</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button
                      type="submit"
                      disabled={submittingInvite}
                      className="px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
                    >
                      Invite
                    </button>
                  </div>
                </div>
              </form>

              {/* Active Staff Directory */}
              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-3">
                  Registered Staff Accounts ({staffList.length})
                </h3>
                <div className="border border-slate-200 rounded-lg overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 px-4 font-semibold">Name &amp; Email</th>
                        <th className="py-2.5 px-4 font-semibold">Department</th>
                        <th className="py-2.5 px-4 font-semibold">Role</th>
                        <th className="py-2.5 px-4 font-semibold">Access Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {staffList.map((member) => {
                        const isSelf = member.uid === firebaseUser?.uid;
                        return (
                          <tr key={member.id}>
                            <td className="py-2.5 px-4">
                              <p className="font-medium text-slate-900">
                                {member.displayName}{' '}
                                {isSelf && <span className="text-slate-400 font-normal">(You)</span>}
                              </p>
                              <p className="font-mono text-[11px] text-slate-500">{member.email}</p>
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">{member.department || '—'}</td>
                            <td className="py-2.5 px-4">
                              <select
                                disabled={isSelf}
                                value={member.role}
                                onChange={(e) =>
                                  void handleUpdateStaffMember(
                                    member,
                                    e.target.value as StaffRole,
                                    member.status,
                                  )
                                }
                                className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
                              >
                                <option value="admin">Admin</option>
                                <option value="teacher">Teacher</option>
                                <option value="staff">Staff</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-4">
                              <select
                                disabled={isSelf}
                                value={member.status}
                                onChange={(e) =>
                                  void handleUpdateStaffMember(
                                    member,
                                    member.role,
                                    e.target.value as StaffStatus,
                                  )
                                }
                                className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md disabled:bg-slate-50 focus:outline-none focus:border-indigo-500"
                              >
                                <option value="active">Active</option>
                                <option value="disabled">Disabled</option>
                              </select>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Invitations Table */}
              {inviteList.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-3">
                    Staff Invitations ({inviteList.length})
                  </h3>
                  <div className="border border-slate-200 rounded-lg overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                          <th className="py-2.5 px-4 font-semibold">Invited Staff</th>
                          <th className="py-2.5 px-4 font-semibold">Assigned Role</th>
                          <th className="py-2.5 px-4 font-semibold">Status</th>
                          <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {inviteList.map((inv) => (
                          <tr key={inv.id}>
                            <td className="py-2.5 px-4">
                              <p className="font-medium text-slate-900">{inv.displayName}</p>
                              <p className="font-mono text-[11px] text-slate-500">{inv.email}</p>
                            </td>
                            <td className="py-2.5 px-4 capitalize text-slate-700">{inv.role}</td>
                            <td className="py-2.5 px-4 capitalize">
                              <span
                                className={
                                  inv.status === 'accepted'
                                    ? 'text-emerald-700 font-medium'
                                    : inv.status === 'pending'
                                      ? 'text-amber-700 font-medium'
                                      : 'text-slate-400'
                                }
                              >
                                {inv.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              {inv.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() => void handleRevokeInvite(inv)}
                                  className="text-xs font-medium text-red-600 hover:text-red-700"
                                >
                                  Revoke
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-500">
              Only workspace Administrators can view or modify staff accounts and invitations.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
