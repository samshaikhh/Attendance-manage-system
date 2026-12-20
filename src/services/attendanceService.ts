import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  BOOTSTRAPPED_MENTOR_EMAIL,
  SCHEMA_PATTERNS,
  type AttendanceRecord,
  type AttendanceStatus,
  type StudentRecord,
} from '../types';
import { handleFirestoreError, OperationType } from '../lib/errors';
import {
  buildAttendanceDocId,
  formatStudentId,
  isValidEmailAddress,
  isValidName,
  normalizeEmail,
  sanitizeName,
} from '../lib/validation';

const STUDENTS_COL = 'students';
const ATTENDANCE_COL = 'attendance';
const MENTORS_COL = 'mentors';
const COUNTERS_COL = 'counters';
const STUDENT_IDS_COL = 'studentIds';
const COUNTER_DOC_ID = 'students';

/**
 * Checks whether the signed-in Gmail address is an authorized mentor.
 * Mentors are managed in Firestore under `mentors/{lowercaseEmail}` (editable
 * only in the Firebase Console). The bootstrapped owner email also resolves
 * as a mentor so the project creator can immediately test the Mentor Dashboard.
 */
export async function checkIsMentor(email: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;

  if (normalized === BOOTSTRAPPED_MENTOR_EMAIL) {
    return true;
  }

  const path = `${MENTORS_COL}/${normalized}`;
  try {
    const snap = await getDoc(doc(db, MENTORS_COL, normalized));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Fetches an existing student profile or creates a brand-new one atomically on
 * first Google sign-in.
 *
 * WHY A FIRESTORE TRANSACTION IS REQUIRED:
 * Suppose two new students click "Sign in with Google" at the exact same
 * millisecond. Without a transaction, both clients could read lastNumber = 0
 * and both generate "STU001". Inside `runTransaction()`, Firestore reads
 * `counters/students`, increments it by 1, reserves `studentIds/{studentId}`,
 * and creates `students/{uid}` as a single atomic unit. If two sign-ins race,
 * Firestore automatically retries one of them so the second student always
 * receives the next unique ID (e.g. STU002).
 */
export async function ensureStudentAccount(user: User): Promise<StudentRecord> {
  if (!user.email) {
    throw new Error('Your Google account does not include an email address.');
  }

  const uid = user.uid;
  const email = normalizeEmail(user.email);
  const name = sanitizeName(user.displayName, email);

  const studentRef = doc(db, STUDENTS_COL, uid);
  const counterRef = doc(db, COUNTERS_COL, COUNTER_DOC_ID);

  try {
    const createdOrExisting = await runTransaction(db, async (transaction) => {
      // Step 1: Check whether students/{uid} already exists. If so, return it and stop.
      const existingSnap = await transaction.get(studentRef);
      if (existingSnap.exists()) {
        const data = existingSnap.data();
        return {
          docId: existingSnap.id,
          uid: data.uid as string,
          studentId: data.studentId as string,
          name: data.name as string,
          email: data.email as string,
          role: 'student' as const,
          createdAt: (data.createdAt as Timestamp) ?? null,
        };
      }

      // Step 2: Read counters/students.lastNumber (defaults to 0 if counter doesn't exist yet).
      const counterSnap = await transaction.get(counterRef);
      const currentLastNumber = counterSnap.exists()
        ? Number(counterSnap.data().lastNumber ?? 0)
        : 0;

      // Step 3: Increment by 1 and zero-pad (e.g. STU001, STU002, STU003).
      const nextNumber = currentLastNumber + 1;
      const studentId = formatStudentId(nextNumber);
      const studentIdRef = doc(db, STUDENT_IDS_COL, studentId);

      // Step 4: Write counter, Student ID reservation, and student profile in one transaction.
      transaction.set(counterRef, { lastNumber: nextNumber });
      transaction.set(studentIdRef, { uid });
      transaction.set(studentRef, {
        uid,
        studentId,
        name,
        email,
        role: 'student',
        createdAt: serverTimestamp(),
      });

      return {
        docId: uid,
        uid,
        studentId,
        name,
        email,
        role: 'student' as const,
        createdAt: null,
      };
    });

    return createdOrExisting;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${STUDENTS_COL}/${uid}`);
  }
}

/**
 * Lists all registered students for the Mentor Dashboard, sorted by Student ID.
 * Bounded with `limit(500)` for predictable Firestore quota usage.
 */
export async function listStudents(): Promise<StudentRecord[]> {
  try {
    const q = query(collection(db, STUDENTS_COL), limit(500));
    const snapshot = await getDocs(q);
    const records: StudentRecord[] = snapshot.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        docId: docSnap.id,
        uid: data.uid as string,
        studentId: data.studentId as string,
        name: data.name as string,
        email: data.email as string,
        role: 'student',
        createdAt: (data.createdAt as Timestamp) ?? null,
      };
    });
    return records.sort((a, b) => a.studentId.localeCompare(b.studentId, undefined, { numeric: true }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, STUDENTS_COL);
  }
}

/**
 * Allows a mentor to manually register a student using the exact same atomic
 * Student ID transaction so IDs remain sequential and never collide.
 */
export async function addStudentManually(input: {
  name: string;
  email: string;
}): Promise<StudentRecord> {
  const cleanName = input.name.trim().replace(/\s+/g, ' ');
  const cleanEmail = normalizeEmail(input.email);

  if (!isValidName(cleanName)) {
    throw new Error('Please enter a student name between 1 and 120 characters.');
  }
  if (!isValidEmailAddress(cleanEmail)) {
    throw new Error('Please enter a valid email address (for example, student@gmail.com).');
  }

  // Generate a clean Firestore alphanumeric document ID for manually added records.
  const studentRef = doc(collection(db, STUDENTS_COL));
  const studentDocId = studentRef.id;
  const counterRef = doc(db, COUNTERS_COL, COUNTER_DOC_ID);

  try {
    const created = await runTransaction(db, async (transaction) => {
      const counterSnap = await transaction.get(counterRef);
      const currentLastNumber = counterSnap.exists()
        ? Number(counterSnap.data().lastNumber ?? 0)
        : 0;

      const nextNumber = currentLastNumber + 1;
      const studentId = formatStudentId(nextNumber);
      const studentIdRef = doc(db, STUDENT_IDS_COL, studentId);

      transaction.set(counterRef, { lastNumber: nextNumber });
      transaction.set(studentIdRef, { uid: studentDocId });
      transaction.set(studentRef, {
        uid: studentDocId,
        studentId,
        name: cleanName,
        email: cleanEmail,
        role: 'student',
        createdAt: serverTimestamp(),
      });

      return {
        docId: studentDocId,
        uid: studentDocId,
        studentId,
        name: cleanName,
        email: cleanEmail,
        role: 'student' as const,
        createdAt: null,
      };
    });

    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${STUDENTS_COL}/${studentDocId}`);
  }
}

/**
 * Updates only the student's name. Student ID, UID, email, role, and createdAt
 * are permanently locked in Firestore Security Rules.
 */
export async function updateStudentName(studentDocId: string, newName: string): Promise<void> {
  const cleanName = newName.trim().replace(/\s+/g, ' ');
  if (!isValidName(cleanName)) {
    throw new Error('Student name must be between 1 and 120 characters.');
  }

  const path = `${STUDENTS_COL}/${studentDocId}`;
  try {
    await updateDoc(doc(db, STUDENTS_COL, studentDocId), {
      name: cleanName,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Removes a student record from `students/{docId}`.
 * Note: The corresponding `studentIds/{studentId}` lookup document is intentionally
 * left untouched so that a retired Student ID is never reused.
 */
export async function deleteStudentRecord(studentDocId: string): Promise<void> {
  const path = `${STUDENTS_COL}/${studentDocId}`;
  try {
    await deleteDoc(doc(db, STUDENTS_COL, studentDocId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Loads all attendance records saved for a single YYYY-MM-DD date (mentor only).
 */
export async function getAttendanceByDate(dateStr: string): Promise<AttendanceRecord[]> {
  if (!SCHEMA_PATTERNS.DATE.test(dateStr)) {
    throw new Error('Please choose a valid date in YYYY-MM-DD format.');
  }

  try {
    const q = query(
      collection(db, ATTENDANCE_COL),
      where('date', '==', dateStr),
      limit(500)
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((docSnap) => mapAttendanceDoc(docSnap.id, docSnap.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ATTENDANCE_COL);
  }
}

/**
 * Loads attendance records for the Mentor Records view (bounded to 1,000 docs).
 * Sorted newest-first on the client so no composite Firestore index is required.
 */
export async function getAllAttendanceRecords(): Promise<AttendanceRecord[]> {
  try {
    const q = query(collection(db, ATTENDANCE_COL), limit(1000));
    const snapshot = await getDocs(q);
    const records = snapshot.docs.map((docSnap) =>
      mapAttendanceDoc(docSnap.id, docSnap.data())
    );
    return records.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return a.studentId.localeCompare(b.studentId, undefined, { numeric: true });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ATTENDANCE_COL);
  }
}

/**
 * Saves daily attendance for one or more students using deterministic IDs:
 *   `{studentId}_{YYYY-MM-DD}`
 *
 * Writing to the same deterministic ID updates the existing record instead of
 * creating a duplicate row. Unchanged rows are skipped to save Firestore writes.
 */
export async function saveAttendanceForDate(params: {
  date: string;
  mentorEmail: string;
  entries: Array<{
    studentId: string;
    studentUid: string;
    status: AttendanceStatus;
    previousStatus?: AttendanceStatus;
  }>;
}): Promise<{ createdCount: number; updatedCount: number; unchangedCount: number }> {
  const { date, entries } = params;
  const mentorEmail = normalizeEmail(params.mentorEmail);

  if (!SCHEMA_PATTERNS.DATE.test(date)) {
    throw new Error('Please choose a valid date in YYYY-MM-DD format.');
  }
  if (!isValidEmailAddress(mentorEmail)) {
    throw new Error('Your mentor account email is invalid.');
  }

  let createdCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;

  const batch = writeBatch(db);

  for (const entry of entries) {
    if (entry.previousStatus && entry.previousStatus === entry.status) {
      unchangedCount += 1;
      continue;
    }

    const docId = buildAttendanceDocId(entry.studentId, date);
    const docRef = doc(db, ATTENDANCE_COL, docId);

    batch.set(docRef, {
      studentId: entry.studentId,
      studentUid: entry.studentUid,
      date,
      status: entry.status,
      markedBy: mentorEmail,
      markedAt: serverTimestamp(),
    });

    if (entry.previousStatus) {
      updatedCount += 1;
    } else {
      createdCount += 1;
    }
  }

  if (createdCount === 0 && updatedCount === 0) {
    return { createdCount, updatedCount, unchangedCount };
  }

  try {
    await batch.commit();
    return { createdCount, updatedCount, unchangedCount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ATTENDANCE_COL);
  }
}

/**
 * Loads ONLY the signed-in student's own attendance records.
 * The `where('studentUid', '==', studentUid)` clause matches the Firestore
 * Security Rule requirement so students can never query anyone else's records.
 */
export async function getMyAttendanceRecords(studentUid: string): Promise<AttendanceRecord[]> {
  if (!studentUid) return [];

  try {
    const q = query(
      collection(db, ATTENDANCE_COL),
      where('studentUid', '==', studentUid),
      limit(500)
    );
    const snapshot = await getDocs(q);
    const records = snapshot.docs.map((docSnap) =>
      mapAttendanceDoc(docSnap.id, docSnap.data())
    );
    return records.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, ATTENDANCE_COL);
  }
}

function mapAttendanceDoc(id: string, data: Record<string, unknown>): AttendanceRecord {
  return {
    id,
    studentId: data.studentId as string,
    studentUid: data.studentUid as string,
    date: data.date as string,
    status: data.status as AttendanceStatus,
    markedBy: data.markedBy as string,
    markedAt: (data.markedAt as Timestamp) ?? null,
  };
}
