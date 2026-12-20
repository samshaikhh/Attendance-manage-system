/**
 * Firestore Security Rules Test Specification (Dirty Dozen Adversarial Suite)
 *
 * Run with the Firebase Emulator Suite (`@firebase/rules-unit-testing`) when
 * testing locally:
 *   npm install -D @firebase/rules-unit-testing vitest
 *   firebase emulators:exec --only firestore "npx vitest run firestore.rules.test.ts"
 */

export const DIRTY_DOZEN_CASES = [
  {
    id: 1,
    name: 'Unauthenticated read of /students/student_uid_1',
    operation: 'GET /students/student_uid_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified mentor email spoof',
    operation: 'LIST /students',
    auth: { uid: 'spoof_uid', email: 'iamsamsershaikh@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Student self-assigns mentor role on registration',
    operation: 'CREATE /students/stu_1',
    auth: { uid: 'stu_1', email: 'student1@gmail.com', email_verified: true },
    payload: { uid: 'stu_1', studentId: 'STU001', name: 'Alice', email: 'student1@gmail.com', role: 'mentor' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow field injection on student create',
    operation: 'CREATE /students/stu_1',
    auth: { uid: 'stu_1', email: 'student1@gmail.com', email_verified: true },
    payload: { uid: 'stu_1', studentId: 'STU001', name: 'Alice', email: 'student1@gmail.com', role: 'student', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Skipped counter increment (1 -> 5)',
    operation: 'UPDATE /counters/students',
    auth: { uid: 'stu_2', email: 'student2@gmail.com', email_verified: true },
    payload: { lastNumber: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Orphan counter increment without matching student document',
    operation: 'UPDATE /counters/students',
    auth: { uid: 'stu_2', email: 'student2@gmail.com', email_verified: true },
    payload: { lastNumber: 2 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Attempt to update or delete reserved /studentIds/STU001',
    operation: 'DELETE /studentIds/STU001',
    auth: { uid: 'mentor_1', email: 'iamsamsershaikh@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Student attempts to change own studentId or role',
    operation: 'UPDATE /students/stu_1',
    auth: { uid: 'stu_1', email: 'student1@gmail.com', email_verified: true },
    payload: { studentId: 'STU999', role: 'mentor' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Student attempts to read another student profile or list all students',
    operation: 'GET /students/stu_2 & LIST /students',
    auth: { uid: 'stu_1', email: 'student1@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Student attempts to write attendance record',
    operation: 'CREATE /attendance/STU001_2026-12-20',
    auth: { uid: 'stu_1', email: 'student1@gmail.com', email_verified: true },
    payload: { studentId: 'STU001', studentUid: 'stu_1', date: '2026-12-20', status: 'Present', markedBy: 'student1@gmail.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Mismatched deterministic attendance ID (duplicate bypass attempt)',
    operation: 'CREATE /attendance/STU001_CUSTOM',
    auth: { uid: 'mentor_1', email: 'iamsamsershaikh@gmail.com', email_verified: true },
    payload: { studentId: 'STU001', studentUid: 'stu_1', date: '2026-12-20', status: 'Present', markedBy: 'iamsamsershaikh@gmail.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client write to /mentors collection',
    operation: 'CREATE /mentors/attacker@gmail.com',
    auth: { uid: 'mentor_1', email: 'iamsamsershaikh@gmail.com', email_verified: true },
    payload: { email: 'attacker@gmail.com', name: 'Attacker' },
    expected: 'PERMISSION_DENIED',
  },
] as const;
