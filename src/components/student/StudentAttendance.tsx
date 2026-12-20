import { useCallback, useEffect, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { getMyAttendanceRecords } from '../../services/attendanceService';
import { getReadableErrorMessage } from '../../lib/errors';
import { computeAttendanceStats, formatDisplayDate } from '../../lib/validation';
import type { AttendanceRecord, AttendanceStatus, StudentRecord } from '../../types';

interface StudentAttendanceProps {
  profile: StudentRecord;
}

/**
 * Read-only personal attendance view for students.
 * Queries ONLY records where `studentUid == profile.uid`, enforced by Firestore rules.
 */
export function StudentAttendance({ profile }: StudentAttendanceProps) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'All' | AttendanceStatus>('All');

  const loadMyRecords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getMyAttendanceRecords(profile.uid);
      setRecords(list);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [profile.uid]);

  useEffect(() => {
    void loadMyRecords();
  }, [loadMyRecords]);

  const stats = useMemo(() => computeAttendanceStats(records), [records]);

  const filteredRecords = useMemo(() => {
    if (statusFilter === 'All') return records;
    return records.filter((rec) => rec.status === statusFilter);
  }, [records, statusFilter]);

  const statusTextClass = (status: AttendanceStatus) => {
    if (status === 'Present') return 'text-emerald-700 font-medium';
    if (status === 'Absent') return 'text-red-700 font-medium';
    return 'text-amber-700 font-medium';
  };

  return (
    <div className="space-y-6">
      {/* Personal summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Working Days</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : stats.totalWorkingDays}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Present Days</p>
          <p className="mt-1.5 text-2xl font-semibold text-emerald-700 tabular-nums">
            {loading ? '—' : stats.presentDays}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Absent Days</p>
          <p className="mt-1.5 text-2xl font-semibold text-red-700 tabular-nums">
            {loading ? '—' : stats.absentDays}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Attendance Percentage</p>
          <p className="mt-1.5 text-2xl font-semibold text-sky-700 tabular-nums">
            {loading ? '—' : `${stats.attendancePercentage}%`}
          </p>
        </div>
      </div>

      {/* Attendance percentage progress bar */}
      {!loading && stats.totalWorkingDays > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span>
              Present: {stats.presentDays} · Absent: {stats.absentDays} · Leave: {stats.leaveDays}
            </span>
            <span className="font-medium text-slate-900">{stats.attendancePercentage}%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-sky-600 transition-transform duration-300 origin-left"
              style={{ width: `${Math.min(100, Math.max(0, stats.attendancePercentage))}%` }}
            />
          </div>
        </div>
      )}

      {/* Filter buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(['All', 'Present', 'Absent', 'Leave'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setStatusFilter(option)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === option
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {option}
            </button>
          ))}
        </div>

        <p className="text-xs text-slate-500 flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-slate-400" />
          <span>Read-only · Showing records for {profile.studentId}</span>
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between gap-4"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadMyRecords()}
            className="text-xs font-semibold text-red-800 underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Attendance history table */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Date</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap">Recorded By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-28 bg-slate-100 rounded animate-pulse" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-16 bg-slate-100 rounded animate-pulse" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-44 bg-slate-100 rounded animate-pulse" />
                    </td>
                  </tr>
                ))
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-12 px-4 text-center">
                    <p className="text-sm font-medium text-slate-900">
                      {statusFilter === 'All'
                        ? 'No attendance records yet'
                        : `No ${statusFilter.toLowerCase()} records found`}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {statusFilter === 'All'
                        ? 'Your attendance history will appear here once your mentor marks a class session.'
                        : 'Try selecting All to view your complete attendance history.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-sky-50/30 transition-colors">
                    <td className="py-3 px-4 text-slate-900 tabular-nums whitespace-nowrap">
                      {formatDisplayDate(rec.date)}
                    </td>
                    <td className={`py-3 px-4 whitespace-nowrap ${statusTextClass(rec.status)}`}>
                      {rec.status}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">{rec.markedBy}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
