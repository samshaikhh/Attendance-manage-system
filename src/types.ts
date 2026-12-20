import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'mentor' | 'student';

export type AttendanceStatus = 'Present' | 'Absent' | 'Leave';

export interface StudentRecord {
  /** Document ID in /students/{uid}. Matches Firebase Auth UID for self-registered students. */
  docId: string;
  uid: string;
  studentId: string;
  name: string;
  email: string;
  role: 'student';
  createdAt: Timestamp | null;
}

export interface AttendanceRecord {
  /** Deterministic document ID: {studentId}_{YYYY-MM-DD} */
  id: string;
  studentId: string;
  studentUid: string;
  date: string;
  status: AttendanceStatus;
  markedBy: string;
  markedAt: Timestamp | null;
}

export interface MentorSession {
  role: 'mentor';
  uid: string;
  name: string;
  email: string;
  photoURL: string | null;
}

export interface StudentSession {
  role: 'student';
  uid: string;
  name: string;
  email: string;
  photoURL: string | null;
  profile: StudentRecord;
}

export type UserSession = MentorSession | StudentSession;

export interface AttendanceStats {
  totalWorkingDays: number;
  presentDays: number;
  absentDays: number;
  leaveDays: number;
  attendancePercentage: number;
}

/**
 * Validation constants synced verbatim with firebase-blueprint.json
 * and firestore.rules so client checks and backend rules stay aligned.
 */
export const SCHEMA_LIMITS = {
  NAME_MIN_LENGTH: 1,
  NAME_MAX_LENGTH: 120,
  EMAIL_MIN_LENGTH: 5,
  EMAIL_MAX_LENGTH: 254,
  STUDENT_ID_MIN_LENGTH: 6,
  STUDENT_ID_MAX_LENGTH: 12,
  UID_MAX_LENGTH: 128,
} as const;

export const SCHEMA_PATTERNS = {
  ID: /^[a-zA-Z0-9_-]+$/,
  EMAIL: /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/,
  STUDENT_ID: /^STU[0-9]{3,}$/,
  DATE: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
} as const;

/**
 * Initial bootstrapped mentor email matching firestore.rules so the app owner
 * can access the Mentor Dashboard immediately on first sign-in. Additional
 * mentors are added via the `mentors` collection in the Firebase Console.
 */
export const BOOTSTRAPPED_MENTOR_EMAIL = 'iamsamsershaikh@gmail.com';
