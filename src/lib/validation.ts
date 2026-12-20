import { AttendanceRecord, AttendanceStats, SCHEMA_LIMITS, SCHEMA_PATTERNS } from '../types';

/**
 * Zero-pads a positive integer into the Student ID format:
 *   1 -> STU001, 12 -> STU012, 123 -> STU123, 1000 -> STU1000
 */
export function formatStudentId(num: number): string {
  const padded = String(Math.floor(num)).padStart(3, '0');
  return `STU${padded}`;
}

/**
 * Sanitizes and truncates a display name to satisfy firebase-blueprint.json bounds.
 */
export function sanitizeName(rawName: string | null | undefined, fallbackEmail: string): string {
  const cleaned = (rawName ?? '').trim().replace(/\s+/g, ' ');
  if (cleaned.length >= SCHEMA_LIMITS.NAME_MIN_LENGTH) {
    return cleaned.slice(0, SCHEMA_LIMITS.NAME_MAX_LENGTH);
  }
  const emailPrefix = fallbackEmail.split('@')[0]?.trim() || 'Student';
  return emailPrefix.slice(0, SCHEMA_LIMITS.NAME_MAX_LENGTH);
}

/**
 * Normalizes and validates an email address against blueprint constraints.
 */
export function normalizeEmail(rawEmail: string): string {
  return rawEmail.trim().toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  const normalized = normalizeEmail(email);
  return (
    normalized.length >= SCHEMA_LIMITS.EMAIL_MIN_LENGTH &&
    normalized.length <= SCHEMA_LIMITS.EMAIL_MAX_LENGTH &&
    SCHEMA_PATTERNS.EMAIL.test(normalized)
  );
}

export function isValidName(name: string): boolean {
  const trimmed = name.trim();
  return (
    trimmed.length >= SCHEMA_LIMITS.NAME_MIN_LENGTH &&
    trimmed.length <= SCHEMA_LIMITS.NAME_MAX_LENGTH
  );
}

/**
 * Returns today's local date in YYYY-MM-DD format for date pickers and
 * deterministic attendance document IDs ({studentId}_{YYYY-MM-DD}).
 */
export function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a YYYY-MM-DD date string into a readable label without timezone drift.
 */
export function formatDisplayDate(dateStr: string): string {
  if (!SCHEMA_PATTERNS.DATE.test(dateStr)) return dateStr;
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Formats a Firestore Timestamp or null safely for display in tables and profiles.
 */
export function formatTimestamp(value: { toDate: () => Date } | null | undefined): string {
  if (!value || typeof value.toDate !== 'function') return 'Just now';
  return value.toDate().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Computes attendance summary metrics from a list of attendance records.
 * Attendance percentage = (Present / Total Working Days) * 100.
 */
export function computeAttendanceStats(records: AttendanceRecord[]): AttendanceStats {
  const totalWorkingDays = records.length;
  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;

  for (const record of records) {
    if (record.status === 'Present') presentDays += 1;
    else if (record.status === 'Absent') absentDays += 1;
    else if (record.status === 'Leave') leaveDays += 1;
  }

  const attendancePercentage =
    totalWorkingDays === 0 ? 0 : Math.round((presentDays / totalWorkingDays) * 1000) / 10;

  return {
    totalWorkingDays,
    presentDays,
    absentDays,
    leaveDays,
    attendancePercentage,
  };
}

/**
 * Builds the deterministic document ID required to prevent duplicate
 * attendance entries for the same student on the same date.
 */
export function buildAttendanceDocId(studentId: string, date: string): string {
  return `${studentId}_${date}`;
}
