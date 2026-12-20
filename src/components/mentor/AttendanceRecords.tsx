import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { getAllAttendanceRecords, listStudents } from '../../services/attendanceService';
import { getReadableErrorMessage } from '../../lib/errors';
import { computeAttendanceStats, formatDisplayDate } from '../../lib/validation';
import type { AttendanceRecord, AttendanceStatus, StudentRecord } from '../../types';

export function AttendanceRecords() {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'by-date' | 'by-student'>('by-date');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [studentList, attendanceList] = await Promise.all([
        listStudents(),
        getAllAttendanceRecords(),
      ]);
      setStudents(studentList);
      setRecords(attendanceList);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const studentLookup = useMemo(() => {
    const map: Record<string, StudentRecord> = {};
    for (const s of students) {
      map[s.studentId] = s;
    }
    return map;
  }, [students]);

  const overallStats = useMemo(() => {
    const distinctDates = new Set(records.map((r) => r.date));
    const stats = computeAttendanceStats(records);
    return {
      totalStudents: students.length,
      markedDays: distinctDates.size,
      totalEntries: records.length,
      ...stats,
    };
  }, [students, records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (dateFilter && rec.date !== dateFilter) return false;
      if (!q) return true;
      const studentName = studentLookup[rec.studentId]?.name.toLowerCase() ?? '';
      return (
        rec.studentId.toLowerCase().includes(q) ||
        studentName.includes(q) ||
        rec.date.includes(q)
      );
    });
  }, [records, dateFilter, searchQuery, studentLookup]);

  const studentSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        if (!q) return true;
        return (
          s.studentId.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q)
        );
      })
      .map((student) => {
        const studentRecords = records.filter((r) => r.studentId === student.studentId);
        return {
          student,
          records: studentRecords,
          stats: computeAttendanceStats(studentRecords),
        };
      });
  }, [students, records, searchQuery]);

  const selectedStudentHistory = useMemo(() => {
    if (!selectedStudentId) return null;
    const student = studentLookup[selectedStudentId] ?? null;
    const history = records
      .filter((r) => r.studentId === selectedStudentId)
      .sort((a, b) => b.date.localeCompare(a.date));
    return {
      studentId: selectedStudentId,
      student,
      history,
      stats: computeAttendanceStats(history),
    };
  }, [selectedStudentId, studentLookup, records]);

  const statusTextClass = (status: AttendanceStatus) => {
    if (status === 'Present') return 'text-emerald-700 font-medium';
    if (status === 'Absent') return 'text-red-700 font-medium';
    return 'text-amber-700 font-medium';
  };

  if (selectedStudentHistory) {
    const { student, studentId, history, stats } = selectedStudentHistory;
    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => setSelectedStudentId(null)}
          className="inline-flex items-center gap-2 text-sm font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to all attendance records</span>
        </button>

        <div className="border-b border-slate-200 pb-5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              {student ? student.name : 'Removed student'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              <span className="font-mono text-sky-700 font-semibold tabular-nums">{studentId}</span>
              {student ? ` · ${student.email}` : ''}
            </p>
          </div>
          <p className="text-sm text-slate-600 tabular-nums">
            Attendance rate:{' '}
            <strong className="font-semibold text-slate-900">
              {stats.attendancePercentage}%
            </strong>
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-white">
          <div className="p-4">
            <p className="text-xs text-slate-500">Working Days</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
              {stats.totalWorkingDays}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Present</p>
            <p className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
              {stats.presentDays}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Absent</p>
            <p className="mt-1 text-2xl font-semibold text-red-700 tabular-nums">
              {stats.absentDays}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-slate-500">Leave</p>
            <p className="mt-1 text-2xl font-semibold text-amber-700 tabular-nums">
              {stats.leaveDays}
            </p>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 whitespace-nowrap">Marked By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-10 px-4 text-center text-sm text-slate-500">
                      No attendance has been marked for this student yet.
                    </td>
                  </tr>
                ) : (
                  history.map((rec) => (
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

  return (
    <div className="space-y-6">
      {/* Basic summary statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Registered Students</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : overallStats.totalStudents}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Days Recorded</p>
          <p className="mt-1.5 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '—' : overallStats.markedDays}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Overall Present Rate</p>
          <p className="mt-1.5 text-2xl font-semibold text-sky-700 tabular-nums">
            {loading ? '—' : `${overallStats.attendancePercentage}%`}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Present / Absent / Leave</p>
          <p className="mt-1.5 text-lg font-semibold text-slate-900 tabular-nums">
            {loading
              ? '—'
              : `${overallStats.presentDays} / ${overallStats.absentDays} / ${overallStats.leaveDays}`}
          </p>
        </div>
      </div>

      {/* Filters and view switch */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Student ID or name..."
              aria-label="Search records by Student ID or name"
              className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
            />
          </div>

          {viewMode === 'by-date' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter attendance by date"
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer whitespace-nowrap"
                >
                  Clear date
                </button>
              )}
            </div>
          )}
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setViewMode('by-date')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'by-date'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Date-wise records
          </button>
          <button
            type="button"
            onClick={() => setViewMode('by-student')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              viewMode === 'by-student'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Student summary
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Records table */}
      {viewMode === 'by-date' ? (
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Date</th>
                  <th className="py-3 px-4 whitespace-nowrap">Student ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">Student Name</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {loading ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <tr key={idx}>
                      <td colSpan={5} className="py-3.5 px-4">
                        <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 px-4 text-center">
                      <p className="text-sm font-medium text-slate-900">No attendance records found</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {dateFilter || searchQuery
                          ? 'Try clearing the date or search filter.'
                          : 'Use Take Attendance to record your first class session.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => {
                    const student = studentLookup[rec.studentId];
                    return (
                      <tr key={rec.id} className="hover:bg-sky-50/30 transition-colors">
                        <td className="py-3 px-4 text-slate-700 tabular-nums whitespace-nowrap">
                          {formatDisplayDate(rec.date)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs font-semibold text-sky-700 tabular-nums whitespace-nowrap">
                          {rec.studentId}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {student ? student.name : 'Removed student'}
                        </td>
                        <td className={`py-3 px-4 whitespace-nowrap ${statusTextClass(rec.status)}`}>
                          {rec.status}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedStudentId(rec.studentId)}
                            className="text-xs font-medium text-sky-700 hover:text-sky-900 underline cursor-pointer"
                          >
                            View history
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 whitespace-nowrap">Student ID</th>
                  <th className="py-3 px-4 whitespace-nowrap">Student Name</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Days</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Present</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Absent</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Leave</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Percentage</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">History</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {loading ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <tr key={idx}>
                      <td colSpan={8} className="py-3.5 px-4">
                        <div className="h-4 w-full bg-slate-100 rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : studentSummaries.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 px-4 text-center text-sm text-slate-500">
                      No matching students found.
                    </td>
                  </tr>
                ) : (
                  studentSummaries.map(({ student, stats }) => (
                    <tr key={student.docId} className="hover:bg-sky-50/30 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-sky-700 tabular-nums whitespace-nowrap">
                        {student.studentId}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {student.name}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-700 tabular-nums">
                        {stats.totalWorkingDays}
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-700 tabular-nums">
                        {stats.presentDays}
                      </td>
                      <td className="py-3 px-4 text-right text-red-700 tabular-nums">
                        {stats.absentDays}
                      </td>
                      <td className="py-3 px-4 text-right text-amber-700 tabular-nums">
                        {stats.leaveDays}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">
                        {stats.attendancePercentage}%
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(student.studentId)}
                          className="text-xs font-medium text-sky-700 hover:text-sky-900 underline cursor-pointer"
                        >
                          View history
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
