import { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  formatPercentage,
  getAttendanceToneClass,
  getTodayIsoDate,
} from '../lib/academic';
import { exportAttendanceCsv } from '../lib/csv';
import type { AttendanceRecord, AttendanceStatus } from '../types';

interface AttendanceViewProps {
  onSelectStudent: (studentId: string) => void;
}

const STATUS_OPTIONS: { value: AttendanceStatus; label: string; activeClass: string }[] = [
  {
    value: 'present',
    label: 'Present',
    activeClass: 'bg-emerald-600 text-white border-emerald-600',
  },
  {
    value: 'late',
    label: 'Late',
    activeClass: 'bg-amber-600 text-white border-amber-600',
  },
  {
    value: 'excused',
    label: 'Excused',
    activeClass: 'bg-slate-700 text-white border-slate-700',
  },
  {
    value: 'absent',
    label: 'Absent',
    activeClass: 'bg-red-600 text-white border-red-600',
  },
];

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function AttendanceView({ onSelectStudent }: AttendanceViewProps) {
  const {
    students,
    attendanceRecords,
    metricsByStudent,
    saveAttendanceRecord,
    batchMarkAttendance,
  } = useWorkspace();

  const [selectedDate, setSelectedDate] = useState(getTodayIsoDate());
  const [homeroomFilter, setHomeroomFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [batchSaving, setBatchSaving] = useState(false);

  const homerooms = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      if (s.homeroom) set.add(s.homeroom);
    }
    return Array.from(set).sort();
  }, [students]);

  const activeStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      if (s.enrollmentStatus !== 'active') return false;
      if (homeroomFilter !== 'ALL' && s.homeroom !== homeroomFilter) return false;
      if (!q) return true;
      return (
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.gradeLevel.toLowerCase().includes(q)
      );
    });
  }, [homeroomFilter, searchQuery, students]);

  const dateRecordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const r of attendanceRecords) {
      if (r.date === selectedDate) {
        map.set(r.studentId, r);
      }
    }
    return map;
  }, [attendanceRecords, selectedDate]);

  const dayCounts = useMemo(() => {
    let present = 0;
    let late = 0;
    let excused = 0;
    let absent = 0;
    let unmarked = 0;

    for (const st of activeStudents) {
      const rec = dateRecordMap.get(st.id);
      if (!rec) unmarked += 1;
      else if (rec.status === 'present') present += 1;
      else if (rec.status === 'late') late += 1;
      else if (rec.status === 'excused') excused += 1;
      else if (rec.status === 'absent') absent += 1;
    }

    return { present, late, excused, absent, unmarked };
  }, [activeStudents, dateRecordMap]);

  const handleStatusChange = async (studentId: string, status: AttendanceStatus) => {
    const existing = dateRecordMap.get(studentId);
    const noteKey = `${selectedDate}__${studentId}`;
    const note = noteDrafts[noteKey] !== undefined ? noteDrafts[noteKey] : existing?.note || '';

    setSavingStudentId(studentId);
    try {
      await saveAttendanceRecord({
        studentId,
        date: selectedDate,
        status,
        note,
        existingRecord: existing,
      });
    } finally {
      setSavingStudentId(null);
    }
  };

  const handleNoteBlur = async (studentId: string, noteValue: string) => {
    const existing = dateRecordMap.get(studentId);
    const trimmed = noteValue.trim();
    if (!existing && !trimmed) return;
    if (existing && existing.note === trimmed) return;

    setSavingStudentId(studentId);
    try {
      await saveAttendanceRecord({
        studentId,
        date: selectedDate,
        status: existing?.status || 'present',
        note: trimmed,
        existingRecord: existing,
      });
    } finally {
      setSavingStudentId(null);
    }
  };

  const handleMarkAllPresent = async () => {
    if (activeStudents.length === 0) return;
    setBatchSaving(true);
    try {
      await batchMarkAttendance(
        activeStudents.map((s) => s.id),
        selectedDate,
        'present',
        dateRecordMap,
      );
    } finally {
      setBatchSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Control Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center border border-slate-300 rounded-lg bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftIsoDate(d, -1))}
              className="p-2 text-slate-600 hover:bg-slate-50 border-r border-slate-200"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="relative flex items-center px-2.5">
              <Calendar className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="text-xs font-mono text-slate-900 bg-transparent focus:outline-none py-1.5"
              />
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftIsoDate(d, 1))}
              className="p-2 text-slate-600 hover:bg-slate-50 border-l border-slate-200"
              aria-label="Next day"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSelectedDate(getTodayIsoDate())}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            Today
          </button>

          <select
            value={homeroomFilter}
            onChange={(e) => setHomeroomFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-indigo-500"
          >
            <option value="ALL">All Homerooms</option>
            {homerooms.map((room) => (
              <option key={room} value={room}>
                {room}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student..."
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 focus:bg-white w-44"
            />
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => exportAttendanceCsv(students, attendanceRecords)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={batchSaving || activeStudents.length === 0}
            onClick={() => void handleMarkAllPresent()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            {batchSaving ? 'Saving...' : 'Mark Visible Present'}
          </button>
        </div>
      </div>

      {/* Inline Daily Summary Bar */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-1 text-xs text-slate-600">
        <span>
          Date <strong className="font-mono text-slate-900">{selectedDate}</strong>
        </span>
        <span className="font-mono tabular-nums">
          <strong className="text-emerald-700">{dayCounts.present}</strong> Present
        </span>
        <span className="font-mono tabular-nums">
          <strong className="text-amber-700">{dayCounts.late}</strong> Late
        </span>
        <span className="font-mono tabular-nums">
          <strong className="text-slate-700">{dayCounts.excused}</strong> Excused
        </span>
        <span className="font-mono tabular-nums">
          <strong className="text-red-700">{dayCounts.absent}</strong> Absent
        </span>
        <span className="font-mono tabular-nums text-slate-500">
          {dayCounts.unmarked} Unmarked
        </span>
      </div>

      {/* Roll Call Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Placement</th>
                <th className="py-3 px-4 text-right">Term Rate</th>
                <th className="py-3 px-4">Daily Status</th>
                <th className="py-3 px-4">Attendance Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {activeStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                    No active students match the current filter.
                  </td>
                </tr>
              ) : (
                activeStudents.map((st) => {
                  const rec = dateRecordMap.get(st.id);
                  const metrics = metricsByStudent.get(st.id);
                  const noteKey = `${selectedDate}__${st.id}`;
                  const noteVal =
                    noteDrafts[noteKey] !== undefined ? noteDrafts[noteKey] : rec?.note || '';

                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(st.id)}
                          className="font-medium text-slate-900 hover:text-indigo-600 text-left block"
                        >
                          {st.firstName} {st.lastName}
                        </button>
                        <span className="text-xs font-mono text-slate-500">{st.studentCode}</span>
                      </td>

                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {st.gradeLevel} · {st.homeroom}
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <span
                          className={`font-mono tabular-nums text-xs font-semibold ${getAttendanceToneClass(metrics?.attendanceRate ?? null)}`}
                        >
                          {formatPercentage(metrics?.attendanceRate ?? null)}
                        </span>
                        <span className="block text-[11px] font-mono tabular-nums text-slate-400">
                          {metrics?.absentDays ?? 0} abs · {metrics?.lateDays ?? 0} late
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="inline-flex items-center gap-1">
                          {STATUS_OPTIONS.map((opt) => {
                            const isActive = rec?.status === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={savingStudentId === st.id}
                                onClick={() => void handleStatusChange(st.id, opt.value)}
                                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                                  isActive
                                    ? opt.activeClass
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      <td className="py-3 px-4 min-w-[220px]">
                        <input
                          type="text"
                          maxLength={300}
                          value={noteVal}
                          placeholder="Optional note (e.g., doctor appointment)..."
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [noteKey]: e.target.value }))
                          }
                          onBlur={(e) => void handleNoteBlur(st.id, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                          }}
                          className="w-full px-2.5 py-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:border-indigo-500 focus:outline-none"
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
