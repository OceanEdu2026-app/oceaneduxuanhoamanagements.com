import { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  BookOpen,
  ClipboardCheck,
  FolderClosed,
  Phone,
  RotateCcw,
  Search,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useOcean } from '../OceanContext';
import { ExportBar } from '../components/ExportBar';
import { getTodayStr } from '../seedOceanData';
import type { ArchivedStudentRecord, ClassProgram, ClassStudent } from '../types';

interface OfficialRow {
  student: ClassStudent;
  classId: string;
  classCode: string;
  program: ClassProgram;
  cmName: string;
  stt: number;
}

function isExpiredTrial(st: ClassStudent, todayIso: string): boolean {
  if (st.type !== 'Trial' || !st.trialDate) return false;
  return st.trialDate < todayIso;
}

export function ModuleELibrary() {
  const {
    classesFile,
    dataFile,
    remarksFile,
    currentUser,
    can,
    updateClassesFile,
    addSystemLog,
    notify,
  } = useOcean();

  const isAdmin = currentUser?.role === 'Admin' && can('E', 'editTable');
  const todayIso = getTodayStr();

  const [folder, setFolder] = useState<'official' | 'archived'>('official');
  const [search, setSearch] = useState('');
  const [programFilter, setProgramFilter] = useState<'ALL' | ClassProgram>('ALL');
  const [lastClassFilter, setLastClassFilter] = useState<string>('ALL');
  const [typeOrReasonFilter, setTypeOrReasonFilter] = useState<string>('ALL');

  // Full student detail profile modal
  const [profileTarget, setProfileTarget] = useState<{
    student: ClassStudent;
    classCode: string;
    program: ClassProgram;
    statusLabel: string;
    archiveNote?: string;
  } | null>(null);

  // Restore / re-enroll modal for archived student
  const [restoreTarget, setRestoreTarget] = useState<ArchivedStudentRecord | null>(null);
  const [restoreClassId, setRestoreClassId] = useState<string>(classesFile.classes[0]?.id || '');

  // Permanent delete confirm state
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Official folder: official + scholarship students (and active non-expired trial) holding STT
  const officialRows = useMemo<OfficialRow[]>(() => {
    const out: OfficialRow[] = [];
    classesFile.classes.forEach((cls) => {
      let stt = 0;
      cls.students.forEach((st) => {
        // Exclude expired Trial rows from Official folder
        if (isExpiredTrial(st, todayIso)) return;
        if (st.type === 'Trial') return; // Official folder holds Official & Scholarship holding STT
        stt += 1;
        out.push({
          student: st,
          classId: cls.id,
          classCode: cls.code,
          program: cls.program,
          cmName: cls.cmName,
          stt,
        });
      });
    });
    return out;
  }, [classesFile.classes, todayIso]);

  // All class codes for the lastClassFilter dropdown
  const allClassCodes = useMemo(() => {
    const set = new Set<string>();
    if (folder === 'official') {
      officialRows.forEach((r) => set.add(r.classCode));
    } else {
      classesFile.archivedStudents.forEach((a) => {
        if (a.lastClassCode) set.add(a.lastClassCode);
      });
    }
    return Array.from(set).sort();
  }, [classesFile.archivedStudents, folder, officialRows]);

  const filteredOfficial = useMemo(() => {
    const q = search.trim().toLowerCase();
    return officialRows.filter((r) => {
      if (programFilter !== 'ALL' && r.program !== programFilter) return false;
      if (lastClassFilter !== 'ALL' && r.classCode !== lastClassFilter) return false;
      if (typeOrReasonFilter !== 'ALL' && r.student.type !== typeOrReasonFilter) return false;
      if (!q) return true;
      return (
        r.student.fullName.toLowerCase().includes(q) ||
        r.student.englishName.toLowerCase().includes(q) ||
        r.student.studentCode.toLowerCase().includes(q) ||
        r.student.parentPhone.toLowerCase().includes(q) ||
        r.classCode.toLowerCase().includes(q)
      );
    });
  }, [lastClassFilter, officialRows, programFilter, search, typeOrReasonFilter]);

  const filteredArchived = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classesFile.archivedStudents.filter((a) => {
      if (programFilter !== 'ALL' && a.program !== programFilter) return false;
      if (lastClassFilter !== 'ALL' && a.lastClassCode !== lastClassFilter) return false;
      if (typeOrReasonFilter !== 'ALL' && a.reason !== typeOrReasonFilter) return false;
      if (!q) return true;
      return (
        a.student.fullName.toLowerCase().includes(q) ||
        a.student.englishName.toLowerCase().includes(q) ||
        a.student.studentCode.toLowerCase().includes(q) ||
        a.student.parentPhone.toLowerCase().includes(q) ||
        a.lastClassCode.toLowerCase().includes(q)
      );
    });
  }, [classesFile.archivedStudents, lastClassFilter, programFilter, search, typeOrReasonFilter]);

  const handleConfirmRestore = () => {
    if (!restoreTarget || !restoreClassId || !isAdmin) return;
    const dest = classesFile.classes.find((c) => c.id === restoreClassId);
    if (!dest) return;

    const reEnrolled: ClassStudent = {
      ...restoreTarget.student,
      type: 'Chính thức',
      joinedDate: todayIso,
      note: `${restoreTarget.student.note ? `${restoreTarget.student.note} · ` : ''}Ghi danh lại từ Lưu trữ ngày ${todayIso}`,
    };

    updateClassesFile((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === dest.id ? { ...c, students: [...c.students, reEnrolled] } : c,
      ),
      archivedStudents: prev.archivedStudents.filter((a) => a.id !== restoreTarget.id),
    }));

    addSystemLog(
      'Chuyển lớp',
      `Khôi phục học viên ${restoreTarget.student.fullName} vào lớp ${dest.code}`,
      `Khôi phục từ thư mục Lưu trữ (lớp cũ: ${restoreTarget.lastClassCode}).`,
    );
    notify('success', `Đã khôi phục ${restoreTarget.student.fullName} vào lớp ${dest.code}.`);
    setRestoreTarget(null);
  };

  const handlePermanentDelete = (arc: ArchivedStudentRecord) => {
    if (!isAdmin) return;
    updateClassesFile((prev) => ({
      ...prev,
      archivedStudents: prev.archivedStudents.filter((a) => a.id !== arc.id),
    }));
    addSystemLog(
      'Dừng học',
      `Xóa vĩnh viễn hồ sơ lưu trữ: ${arc.student.fullName}`,
      `Mã HV: ${arc.student.studentCode} · Lớp gần nhất: ${arc.lastClassCode}`,
    );
    notify('info', `Đã xóa vĩnh viễn hồ sơ ${arc.student.fullName} khỏi thư viện lưu trữ.`);
    setDeleteConfirmId(null);
  };

  // Compute attendance summary & textbooks for the currently viewed profile modal
  const profileDetails = useMemo(() => {
    if (!profileTarget) return null;
    const stId = profileTarget.student.id;
    const bookProfile = dataFile.bookRecords[stId];

    let done = 0;
    let miss = 0;
    let absent = 0;
    let test = 0;
    let total = 0;

    Object.entries(remarksFile.attendance).forEach(([key, code]) => {
      const parts = key.split('__');
      if (parts[2] !== stId) return;
      if (code === 'DONE' || code === 'APPLIED') {
        done += 1;
        total += 1;
      } else if (code === 'TEST') {
        test += 1;
        total += 1;
      } else if (code === 'MISS') {
        miss += 1;
        total += 1;
      } else if (code === 'ABSENT' || code === 'NONE') {
        absent += 1;
        total += 1;
      }
    });

    const pct = total > 0 ? Math.round(((done + test + miss * 0.5) / total) * 100) : null;
    return {
      books: bookProfile?.levels || [],
      attendance: { done, test, miss, absent, total, pct },
    };
  }, [dataFile.bookRecords, profileTarget, remarksFile.attendance]);

  const exportColumns =
    folder === 'official'
      ? [
          { key: 'code', label: 'Mã HV' },
          { key: 'name', label: 'Họ tên' },
          { key: 'en', label: 'Tên TA' },
          { key: 'cls', label: 'Lớp hiện tại' },
          { key: 'type', label: 'Loại HV' },
          { key: 'parent', label: 'Phụ huynh' },
          { key: 'phone', label: 'SĐT' },
        ]
      : [
          { key: 'code', label: 'Mã HV' },
          { key: 'name', label: 'Họ tên' },
          { key: 'lastCls', label: 'Lớp gần nhất' },
          { key: 'reason', label: 'Lý do lưu trữ' },
          { key: 'date', label: 'Ngày lưu' },
          { key: 'phone', label: 'SĐT' },
        ];

  const exportRows = useMemo(
    () =>
      folder === 'official'
        ? filteredOfficial.map((r) => ({
            id: r.student.id,
            cells: {
              code: r.student.studentCode,
              name: r.student.fullName,
              en: r.student.englishName,
              cls: r.classCode,
              type: r.student.type,
              parent: r.student.parentName,
              phone: r.student.parentPhone,
            },
          }))
        : filteredArchived.map((a) => ({
            id: a.id,
            cells: {
              code: a.student.studentCode,
              name: a.student.fullName,
              lastCls: a.lastClassCode,
              reason: a.reason,
              date: a.archivedDate,
              phone: a.student.parentPhone,
            },
          })),
    [filteredArchived, filteredOfficial, folder],
  );

  return (
    <div className="space-y-4">
      {/* Header & Folder Switch */}
      <div className="oe-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-[var(--oe-accent)]" />
              Mục E – Thư viện học viên (Lưu trữ)
            </h2>
            <p className="text-xs text-[var(--oe-muted)] mt-0.5">
              2 thư mục tách biệt: Official (Chính thức &amp; Học bổng đang giữ STT) và Học viên cũ / kết thúc · Bấm vào học viên để mở hồ sơ chi tiết
            </p>
          </div>

          <ExportBar
            moduleId="E"
            title={
              folder === 'official'
                ? 'THƯ MỤC HỌC VIÊN OFFICIAL — OCEAN EDU'
                : 'THƯ MỤC HỌC VIÊN CŨ / LƯU TRỮ — OCEAN EDU'
            }
            filenameBase={`ocean-thu-vien-${folder}`}
            columns={exportColumns}
            rows={exportRows}
          />
        </div>

        {/* 2 Folder Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              setFolder('official');
              setLastClassFilter('ALL');
              setTypeOrReasonFilter('ALL');
            }}
            className={`p-3.5 rounded-xl border-2 text-left flex items-center justify-between transition-all ${
              folder === 'official'
                ? 'border-[var(--oe-accent)] bg-[var(--oe-accent-soft)]'
                : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:border-[var(--oe-accent)]/60'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-sky-600 text-white flex items-center justify-center">
                <FolderClosed className="w-5 h-5" />
              </div>
              <div>
                <p className="font-extrabold text-sm">Thư mục Official</p>
                <p className="text-[11px] text-[var(--oe-muted)]">
                  Học viên Chính thức &amp; Học bổng còn giữ STT (không gồm Trial hết hạn)
                </p>
              </div>
            </div>
            <span className="text-xl font-extrabold font-mono text-[var(--oe-accent)]">
              {officialRows.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFolder('archived');
              setLastClassFilter('ALL');
              setTypeOrReasonFilter('ALL');
            }}
            className={`p-3.5 rounded-xl border-2 text-left flex items-center justify-between transition-all ${
              folder === 'archived'
                ? 'border-amber-500 bg-amber-50'
                : 'border-[var(--oe-border)] bg-[var(--oe-surface-alt)] hover:border-amber-400'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-600 text-white flex items-center justify-center">
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <p className="font-extrabold text-sm">Học viên cũ / kết thúc</p>
                <p className="text-[11px] text-[var(--oe-muted)]">
                  Dừng học · Hết hạn Trial · Hết Học bổng · Outdated
                </p>
              </div>
            </div>
            <span className="text-xl font-extrabold font-mono text-amber-700">
              {classesFile.archivedStudents.length}
            </span>
          </button>
        </div>

        {/* Search & Filters (Program, Last Class, Type/Reason) */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--oe-muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên HV, tên tiếng Anh, mã HV, SĐT phụ huynh..."
              className="w-full pl-8 pr-3 py-1.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
            />
          </div>

          <select
            value={programFilter}
            onChange={(e) => setProgramFilter(e.target.value as 'ALL' | ClassProgram)}
            className="px-2.5 py-1.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
          >
            <option value="ALL">Tất cả trình độ</option>
            <option value="KINDY">KINDY</option>
            <option value="KIDS">KIDS</option>
            <option value="TEENS">TEENS</option>
            <option value="IELTS">IELTS</option>
            <option value="Custom">Custom</option>
          </select>

          <select
            value={lastClassFilter}
            onChange={(e) => setLastClassFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
          >
            <option value="ALL">
              {folder === 'official' ? 'Tất cả lớp hiện tại' : 'Tất cả lớp gần nhất'}
            </option>
            {allClassCodes.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>

          <select
            value={typeOrReasonFilter}
            onChange={(e) => setTypeOrReasonFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-md border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
          >
            {folder === 'official' ? (
              <>
                <option value="ALL">Tất cả loại HV</option>
                <option value="Chính thức">Chính thức</option>
                <option value="Học bổng">Học bổng</option>
              </>
            ) : (
              <>
                <option value="ALL">Tất cả lý do lưu trữ</option>
                <option value="Dừng học (hết 7 ngày)">Dừng học (hết 7 ngày)</option>
                <option value="Hết hạn Trial">Hết hạn Trial</option>
                <option value="Hết Học bổng">Hết Học bổng</option>
                <option value="Outdated">Outdated</option>
              </>
            )}
          </select>

          {(search || programFilter !== 'ALL' || lastClassFilter !== 'ALL' || typeOrReasonFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setProgramFilter('ALL');
                setLastClassFilter('ALL');
                setTypeOrReasonFilter('ALL');
              }}
              className="px-2.5 py-1.5 rounded border border-red-300 text-red-600 font-semibold hover:bg-red-50"
            >
              Bỏ lọc
            </button>
          )}
        </div>
      </div>

      {/* Directory Table */}
      {can('E', 'viewTable') ? (
        <div className="oe-surface overflow-x-auto">
          {folder === 'official' ? (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
                  <th className="p-2.5 w-12 text-center">STT</th>
                  <th className="p-2.5">Mã HV</th>
                  <th className="p-2.5">Học viên (Bấm xem hồ sơ)</th>
                  <th className="p-2.5">Lớp hiện tại</th>
                  <th className="p-2.5">Trình độ</th>
                  <th className="p-2.5">Loại</th>
                  <th className="p-2.5">Phụ huynh &amp; SĐT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--oe-border)]">
                {filteredOfficial.map((r, i) => (
                  <tr
                    key={`${r.classId}_${r.student.id}`}
                    onClick={() =>
                      setProfileTarget({
                        student: r.student,
                        classCode: r.classCode,
                        program: r.program,
                        statusLabel: r.student.type,
                      })
                    }
                    className="hover:bg-[var(--oe-surface-alt)]/70 cursor-pointer"
                  >
                    <td className="p-2.5 text-center font-mono">{i + 1}</td>
                    <td className="p-2.5 font-mono font-semibold text-[var(--oe-accent)]">
                      {r.student.studentCode}
                    </td>
                    <td className="p-2.5">
                      <div className="flex items-center gap-2">
                        {r.student.photoUrl ? (
                          <img
                            src={r.student.photoUrl}
                            alt={r.student.fullName}
                            className="w-7 h-7 rounded-full object-cover border border-[var(--oe-border)]"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] flex items-center justify-center font-bold text-[11px]">
                            {r.student.fullName.slice(0, 1)}
                          </div>
                        )}
                        <div>
                          <p className="font-bold hover:underline">{r.student.fullName}</p>
                          <p className="text-[11px] text-[var(--oe-muted)]">
                            {r.student.englishName} · SN {r.student.birthYear}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="p-2.5 font-mono font-bold">{r.classCode}</td>
                    <td className="p-2.5">{r.program}</td>
                    <td className="p-2.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          r.student.type === 'Học bổng'
                            ? 'bg-purple-100 text-purple-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {r.student.type}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <p className="font-medium">{r.student.parentName || '—'}</p>
                      <p className="text-[11px] font-mono text-[var(--oe-muted)]">
                        {r.student.parentPhone}
                        {r.student.parentPhone2 ? ` / ${r.student.parentPhone2}` : ''}
                      </p>
                    </td>
                  </tr>
                ))}
                {filteredOfficial.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[var(--oe-muted)]">
                      Không tìm thấy học viên nào trong thư mục Official.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--oe-border)] bg-[var(--oe-surface-alt)] text-left">
                  <th className="p-2.5 w-10 text-center">STT</th>
                  <th className="p-2.5">Mã HV</th>
                  <th className="p-2.5">Học viên (Bấm xem hồ sơ)</th>
                  <th className="p-2.5">Lớp gần nhất</th>
                  <th className="p-2.5">Lý do lưu trữ</th>
                  <th className="p-2.5">Ngày lưu</th>
                  <th className="p-2.5">Liên hệ</th>
                  {isAdmin && <th className="p-2.5 text-right">Thao tác (Admin)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--oe-border)]">
                {filteredArchived.map((arc, i) => (
                  <tr
                    key={arc.id}
                    onClick={() =>
                      setProfileTarget({
                        student: arc.student,
                        classCode: arc.lastClassCode,
                        program: arc.program,
                        statusLabel: arc.reason,
                        archiveNote: arc.note,
                      })
                    }
                    className="hover:bg-[var(--oe-surface-alt)]/70 cursor-pointer"
                  >
                    <td className="p-2.5 text-center font-mono">{i + 1}</td>
                    <td className="p-2.5 font-mono">{arc.student.studentCode}</td>
                    <td className="p-2.5">
                      <p className="font-bold hover:underline">{arc.student.fullName}</p>
                      <p className="text-[11px] text-[var(--oe-muted)]">
                        {arc.student.englishName} · SN {arc.student.birthYear}
                      </p>
                    </td>
                    <td className="p-2.5 font-mono font-semibold">{arc.lastClassCode}</td>
                    <td className="p-2.5">
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                        {arc.reason}
                      </span>
                    </td>
                    <td className="p-2.5 font-mono text-[11px]">{arc.archivedDate}</td>
                    <td className="p-2.5 font-mono text-[11px]">{arc.student.parentPhone}</td>
                    {isAdmin && (
                      <td
                        className="p-2.5 text-right space-x-1.5 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setRestoreTarget(arc);
                            setRestoreClassId(classesFile.classes[0]?.id || '');
                          }}
                          className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Khôi phục
                        </button>

                        {deleteConfirmId === arc.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handlePermanentDelete(arc)}
                              className="px-2 py-1 rounded bg-red-600 text-white font-bold"
                            >
                              Xác nhận xóa
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="px-2 py-1 rounded border border-[var(--oe-border)]"
                            >
                              Hủy
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(arc.id)}
                            className="px-2.5 py-1 rounded border border-red-300 text-red-600 hover:bg-red-50 font-semibold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            Xóa vĩnh viễn
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
                {filteredArchived.length === 0 && (
                  <tr>
                    <td colSpan={isAdmin ? 8 : 7} className="p-8 text-center text-[var(--oe-muted)]">
                      Không có hồ sơ học viên cũ nào khớp bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="oe-surface p-6 text-center text-xs text-[var(--oe-muted)]">
          Tài khoản không có quyền Xem bảng ở Mục E.
        </div>
      )}

      {/* Full Student Detail Profile Modal */}
      {profileTarget && profileDetails && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4 overflow-y-auto">
          <div className="oe-surface w-full max-w-2xl p-5 space-y-4 text-xs my-6">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--oe-border)] pb-3">
              <div className="flex items-center gap-3">
                {profileTarget.student.photoUrl ? (
                  <img
                    src={profileTarget.student.photoUrl}
                    alt={profileTarget.student.fullName}
                    className="w-16 h-16 rounded-xl object-cover border-2 border-[var(--oe-accent)]"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] flex items-center justify-center">
                    <User className="w-8 h-8" />
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-extrabold">{profileTarget.student.fullName}</h3>
                    <span className="px-2 py-0.5 rounded bg-[var(--oe-accent-soft)] text-[var(--oe-accent)] font-bold text-[10px]">
                      {profileTarget.statusLabel}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--oe-muted)] mt-0.5">
                    Tên tiếng Anh: <strong>{profileTarget.student.englishName || '—'}</strong> · Mã HV:{' '}
                    <span className="font-mono font-bold">{profileTarget.student.studentCode}</span>
                  </p>
                  <p className="text-[11px] text-[var(--oe-muted)]">
                    Lớp: <strong className="font-mono">{profileTarget.classCode}</strong> ({profileTarget.program}) ·
                    Ngày sinh: {profileTarget.student.dob || `Năm ${profileTarget.student.birthYear}`}
                    {profileTarget.student.gender ? ` · ${profileTarget.student.gender}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileTarget(null)}
                className="p-1 rounded hover:bg-[var(--oe-surface-alt)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Contact & Parent Information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-[var(--oe-surface-alt)] border border-[var(--oe-border)]">
              <div className="space-y-1">
                <p className="font-bold text-[var(--oe-muted)] uppercase text-[10px] flex items-center gap-1">
                  <Phone className="w-3 h-3" /> Liên hệ phụ huynh
                </p>
                <p>
                  <strong>Phụ huynh:</strong> {profileTarget.student.parentName || '—'}
                </p>
                <p>
                  <strong>SĐT 1:</strong>{' '}
                  <span className="font-mono font-bold">{profileTarget.student.parentPhone || '—'}</span>
                </p>
                <p>
                  <strong>SĐT 2:</strong>{' '}
                  <span className="font-mono">{profileTarget.student.parentPhone2 || '—'}</span>
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-bold text-[var(--oe-muted)] uppercase text-[10px]">
                  Thông tin ghi danh
                </p>
                <p>
                  <strong>Ngày nhập học:</strong> {profileTarget.student.joinedDate || '—'}
                </p>
                <p>
                  <strong>EC tư vấn:</strong> {profileTarget.student.firstEc || '—'}
                </p>
                <p>
                  <strong>Ghi chú:</strong>{' '}
                  {profileTarget.student.note || profileTarget.archiveNote || '—'}
                </p>
              </div>
            </div>

            {/* Attendance Summary */}
            <div className="space-y-1.5">
              <h4 className="font-bold flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-[var(--oe-accent)]" />
                Tổng hợp chuyên cần (Mục C)
              </h4>
              <div className="grid grid-cols-5 gap-2 text-center">
                <div className="p-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]">
                  <p className="text-[10px] text-[var(--oe-muted)]">Tỉ lệ chung</p>
                  <p className="font-mono font-extrabold text-sm text-[var(--oe-accent)]">
                    {profileDetails.attendance.pct !== null ? `${profileDetails.attendance.pct}%` : '—'}
                  </p>
                </div>
                <div className="p-2 rounded border border-emerald-200 bg-emerald-50 text-emerald-900">
                  <p className="text-[10px]">DONE/APPLIED</p>
                  <p className="font-mono font-bold text-sm">{profileDetails.attendance.done}</p>
                </div>
                <div className="p-2 rounded border border-orange-200 bg-orange-50 text-orange-900">
                  <p className="text-[10px]">TEST</p>
                  <p className="font-mono font-bold text-sm">{profileDetails.attendance.test}</p>
                </div>
                <div className="p-2 rounded border border-amber-200 bg-amber-50 text-amber-900">
                  <p className="text-[10px]">MISS</p>
                  <p className="font-mono font-bold text-sm">{profileDetails.attendance.miss}</p>
                </div>
                <div className="p-2 rounded border border-red-200 bg-red-50 text-red-900">
                  <p className="text-[10px]">ABSENT/NONE</p>
                  <p className="font-mono font-bold text-sm">{profileDetails.attendance.absent}</p>
                </div>
              </div>
            </div>

            {/* Textbooks */}
            <div className="space-y-1.5">
              <h4 className="font-bold flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[var(--oe-accent)]" />
                Lịch sử giáo trình &amp; Sách (Mục F)
              </h4>
              {profileDetails.books.length === 0 ? (
                <p className="text-[11px] text-[var(--oe-muted)] italic">
                  Chưa có bản ghi giáo trình nào.
                </p>
              ) : (
                <div className="space-y-1">
                  {profileDetails.books.map((bk, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-2 p-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/60"
                    >
                      <span>
                        <strong>{bk.level}</strong> — {bk.bookTitle} ({bk.month})
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[var(--oe-surface)] border border-[var(--oe-border)] font-semibold">
                        {bk.status} {bk.onPec ? '· On PEC' : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Transfer History */}
            <div className="space-y-1.5">
              <h4 className="font-bold flex items-center gap-1.5">
                <ArrowRightLeft className="w-4 h-4 text-[var(--oe-accent)]" />
                Lịch sử chuyển lớp
              </h4>
              {(profileTarget.student.transferHistory || []).length === 0 ? (
                <p className="text-[11px] text-[var(--oe-muted)] italic">
                  Chưa phát sinh lịch sử chuyển lớp.
                </p>
              ) : (
                <div className="space-y-1">
                  {profileTarget.student.transferHistory!.map((tr) => (
                    <div
                      key={tr.id}
                      className="flex items-center justify-between p-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]/60"
                    >
                      <span className="font-mono font-semibold">
                        {tr.fromClassCode} → {tr.toClassCode}
                      </span>
                      <span className="text-[var(--oe-muted)]">
                        {tr.date} {tr.note ? `· ${tr.note}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-[var(--oe-border)]">
              <button
                type="button"
                onClick={() => setProfileTarget(null)}
                className="px-4 py-1.5 oe-accent-btn font-semibold"
              >
                Đóng hồ sơ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Restore Archived Student Modal */}
      {restoreTarget && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="oe-surface w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--oe-border)] pb-2.5">
              <h3 className="text-sm font-bold">
                Khôi phục / Ghi danh lại — {restoreTarget.student.fullName}
              </h3>
              <button type="button" onClick={() => setRestoreTarget(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-semibold mb-1">Chọn lớp tiếp nhận</label>
              <select
                value={restoreClassId}
                onChange={(e) => setRestoreClassId(e.target.value)}
                className="w-full px-3 py-2 rounded border border-[var(--oe-border)] bg-[var(--oe-surface-alt)]"
              >
                {classesFile.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} ({c.program} · {c.students.length} HV)
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestoreTarget(null)}
                className="px-3.5 py-1.5 rounded border border-[var(--oe-border)]"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmRestore}
                className="px-4 py-1.5 rounded bg-emerald-600 text-white font-bold hover:bg-emerald-700"
              >
                Xác nhận ghi danh lại
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
