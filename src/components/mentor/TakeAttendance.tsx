import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Save } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  getAttendanceByDate,
  listStudents,
  saveAttendanceForDate,
} from '../../services/attendanceService';
import { getReadableErrorMessage } from '../../lib/errors';
import { formatDisplayDate, getTodayDateString } from '../../lib/validation';
import type { AttendanceStatus, StudentRecord } from '../../types';

const STATUS_OPTIONS: AttendanceStatus[] = ['Present', 'Absent', 'Leave'];

export function TakeAttendance() {
  const { session } = useAuth();
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateString());
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [statusMap, setStatusMap] = useState<Record<string, AttendanceStatus>>({});
  const [savedStatusMap, setSavedStatusMap] = useState<Record<string, AttendanceStatus>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);

  const loadDataForDate = useCallback(async (dateStr: string) => {
    setLoading(true);
    setError(null);
    setConfirmation(null);
    try {
      const [studentList, existingRecords] = await Promise.all([
        listStudents(),
        getAttendanceByDate(dateStr),
      ]);

      setStudents(studentList);

      const saved: Record<string, AttendanceStatus> = {};
      for (const rec of existingRecords) {
        saved[rec.studentId] = rec.status;
      }
      setSavedStatusMap(saved);

      const draft: Record<string, AttendanceStatus> = {};
      for (const student of studentList) {
        draft[student.studentId] = saved[student.studentId] ?? 'Present';
      }
      setStatusMap(draft);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDataForDate(selectedDate);
  }, [selectedDate, loadDataForDate]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setStatusMap((prev) => ({ ...prev, [studentId]: status }));
    setConfirmation(null);
  };

  const applyToAll = (status: AttendanceStatus) => {
    const next: Record<string, AttendanceStatus> = {};
    for (const student of students) {
      next[student.studentId] = status;
    }
    setStatusMap(next);
    setConfirmation(null);
  };

  const summary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let leave = 0;
    let existingCount = 0;

    for (const student of students) {
      const st = statusMap[student.studentId] ?? 'Present';
      if (st === 'Present') present += 1;
      else if (st === 'Absent') absent += 1;
      else leave += 1;

      if (savedStatusMap[student.studentId]) existingCount += 1;
    }

    return { present, absent, leave, existingCount };
  }, [students, statusMap, savedStatusMap]);

  const handleSave = async () => {
    if (!session || students.length === 0) return;

    setSaving(true);
    setError(null);
    setConfirmation(null);

    try {
      const entries = students.map((student) => ({
        studentId: student.studentId,
        studentUid: student.uid,
        status: statusMap[student.studentId] ?? 'Present',
        previousStatus: savedStatusMap[student.studentId],
      }));

      const result = await saveAttendanceForDate({
        date: selectedDate,
        mentorEmail: session.email,
        entries,
      });

      const updatedSaved: Record<string, AttendanceStatus> = {};
      for (const student of students) {
        updatedSaved[student.studentId] = statusMap[student.studentId] ?? 'Present';
      }
      setSavedStatusMap(updatedSaved);

      if (result.createdCount === 0 && result.updatedCount === 0) {
        setConfirmation(
          `Attendance for ${formatDisplayDate(selectedDate)} is already up to date. No duplicates were created.`
        );
      } else {
        const parts: string[] = [];
        if (result.createdCount > 0) parts.push(`${result.createdCount} saved`);
        if (result.updatedCount > 0) parts.push(`${result.updatedCount} updated`);
        if (result.unchangedCount > 0) parts.push(`${result.unchangedCount} unchanged`);
        setConfirmation(
          `Attendance saved for ${formatDisplayDate(selectedDate)} (${parts.join(', ')}).`
        );
      }
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const getButtonStyle = (option: AttendanceStatus, active: boolean) => {
    if (!active) {
      return 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900';
    }
    if (option === 'Present') {
      return 'bg-emerald-600 text-white border-emerald-600';
    }
    if (option === 'Absent') {
      return 'bg-red-600 text-white border-red-600';
    }
    return 'bg-amber-500 text-white border-amber-500';
  };

  return (
    <div className="space-y-6">
      {/* Controls bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-end gap-4">
          <div>
            <label htmlFor="attendance-date" className="block text-xs font-medium text-slate-600 mb-1.5">
              Attendance date
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="attendance-date"
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
              />
            </div>
          </div>

          {students.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs text-slate-500 mr-1">Set all:</span>
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => applyToAll(opt)}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {opt}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving || loading || students.length === 0}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save attendance'}</span>
        </button>
      </div>

      {confirmation && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{confirmation}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Live summary metadata */}
      {!loading && students.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
          <span>{formatDisplayDate(selectedDate)}</span>
          <span aria-hidden="true">·</span>
          <span>Present: {summary.present}</span>
          <span aria-hidden="true">·</span>
          <span>Absent: {summary.absent}</span>
          <span aria-hidden="true">·</span>
          <span>Leave: {summary.leave}</span>
          {summary.existingCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-sky-700">
                {summary.existingCount} already saved (saving updates existing rows without duplicates)
              </span>
            </>
          )}
        </div>
      )}

      {/* Attendance table */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Student ID</th>
                <th className="py-3 px-4 whitespace-nowrap">Student Name</th>
                <th className="py-3 px-4 whitespace-nowrap">Saved State</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Mark Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-16 bg-slate-100 rounded animate-pulse" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-40 bg-slate-100 rounded animate-pulse" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-20 bg-slate-100 rounded animate-pulse" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-8 w-52 bg-slate-100 rounded animate-pulse ml-auto" />
                    </td>
                  </tr>
                ))
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 px-4 text-center">
                    <p className="text-sm font-medium text-slate-900">No students available</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Once students sign in with Google or are added under Student Management, they
                      will appear here for attendance.
                    </p>
                  </td>
                </tr>
              ) : (
                students.map((student) => {
                  const currentStatus = statusMap[student.studentId] ?? 'Present';
                  const savedStatus = savedStatusMap[student.studentId];
                  const isDirty = savedStatus && savedStatus !== currentStatus;

                  return (
                    <tr key={student.docId} className="hover:bg-sky-50/30 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-sky-700 tabular-nums whitespace-nowrap">
                        {student.studentId}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 whitespace-nowrap">{student.name}</p>
                        <p className="text-xs text-slate-500 whitespace-nowrap">{student.email}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {savedStatus ? (
                          <span>
                            {savedStatus}
                            {isDirty ? ' (unsaved change)' : ''}
                          </span>
                        ) : (
                          <span>Not yet saved</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div
                          role="group"
                          aria-label={`Attendance status for ${student.name}`}
                          className="inline-flex items-center gap-1"
                        >
                          {STATUS_OPTIONS.map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => setStudentStatus(student.studentId, option)}
                              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${getButtonStyle(
                                option,
                                currentStatus === option
                              )}`}
                            >
                              {option}
                            </button>
                          ))}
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

      <p className="text-xs text-slate-500">
        Duplicate prevention: each entry is saved under a deterministic Firestore document ID in
        the format <span className="font-mono text-slate-700">{'{studentId}_{YYYY-MM-DD}'}</span>.
      </p>
    </div>
  );
}
