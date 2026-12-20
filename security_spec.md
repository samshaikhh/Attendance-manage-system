# Security Specification — Student Attendance Management System

## 1. Data Invariants

1. **Default Deny**: Unauthenticated or unverified users have zero read or write access to any collection.
2. **Mentor Allowlist**: Only verified emails matching the bootstrapped owner or existing in `/mentors/{lowercaseEmail}` hold mentor privileges. No client can ever create, update, or delete `/mentors` documents.
3. **Immutable Student Role**: Every `/students/{studentDocId}` document must have `role == "student"`. Self-registration can never set `role == "mentor"`.
4. **One Record Per Gmail/UID**: Self-registered students must use their exact Firebase `request.auth.uid` as both document ID and `uid` field, and their verified lowercase email.
5. **Sequential, Non-Reusable Student IDs**: Student IDs (`STU001`, `STU002`, ...) must be created atomically in a single Firestore transaction that:
   - Initializes `/counters/students.lastNumber` to `1` (or increments by exactly `+1`),
   - Creates `/studentIds/{studentId}` with `{ uid }`, and
   - Creates `/students/{studentDocId}` with the exact matching `studentId`.
6. **Immutable Lookup & Counter Floor**: `/studentIds/{studentId}` can never be updated or deleted. `/counters/students` can never be decremented or deleted.
7. **Deterministic Attendance Keys**: Every `/attendance/{attendanceId}` document must have ID `{studentId}_{YYYY-MM-DD}`, reference an existing student document with matching `studentId`, use status in `["Present", "Absent", "Leave"]`, and be written only by an authorized mentor.
8. **PII Isolation**: Students can only `get` their own `/students/{uid}` document and `list` `/attendance` records where `studentUid == request.auth.uid`. Students can never list `/students`, read another student's profile, or read another student's attendance.
9. **Immutable Identity Fields**: Even mentors can only update the `name` field of a student record (`studentId`, `uid`, `email`, `role`, and `createdAt` are permanently locked).

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Unauthenticated read of `/students/STU_UID`**: Expect `PERMISSION_DENIED`.
2. **Unverified email (`email_verified: false`) spoof matching mentor email**: Expect `PERMISSION_DENIED`.
3. **Self-assigned mentor role on create** (`{ role: "mentor", ... }` in `/students/{uid}`): Expect `PERMISSION_DENIED`.
4. **Shadow field injection on student create** (`{ ..., isVerified: true }` in `/students/{uid}`): Expect `PERMISSION_DENIED`.
5. **Skipped counter increment** (updating `/counters/students.lastNumber` from `1` to `5`): Expect `PERMISSION_DENIED`.
6. **Counter increment without matching student document** (orphan increment on `/counters/students`): Expect `PERMISSION_DENIED`.
7. **Student ID hijack / overwrite** (updating or deleting `/studentIds/STU001`): Expect `PERMISSION_DENIED`.
8. **Student self-update of `studentId` or `role`** on `/students/{uid}`: Expect `PERMISSION_DENIED`.
9. **Student cross-account read** (`get /students/{otherUid}` or `list /students`): Expect `PERMISSION_DENIED`.
10. **Student attendance write** (`set /attendance/STU001_2026-12-20`): Expect `PERMISSION_DENIED`.
11. **Duplicate / mismatched attendance ID** (mentor writes `/attendance/WRONG_ID` with `studentId: "STU001", date: "2026-12-20"`): Expect `PERMISSION_DENIED`.
12. **Client write to `/mentors/{email}`** (even by an existing mentor): Expect `PERMISSION_DENIED`.

## 3. Red Team Audit Checklist

- **Identity Spoofing**: Blocked by `uid == request.auth.uid` and `email == request.auth.token.email.lower()` on self-create, plus immutable `uid`/`email`/`studentId`/`role` on update.
- **Email Spoofing**: Blocked by `request.auth.token.email_verified == true` inside `isVerifiedUser()` and `isMentor()`.
- **PII Blanket Read**: Blocked — `students` `list` is mentor-only and `get` is owner-or-mentor. `mentors` `get` is strictly self-email only.
- **Query Trust Leak**: Blocked — `attendance` `list` enforces `resource.data.studentUid == request.auth.uid` for students.
- **Value Poisoning**: Blocked — `isValidStudent`, `isValidAttendance`, `isValidCounter`, and `isValidStudentIdLookup` validate every field type, regex, enum, and max length on both create and update.
- **Shadow Update**: Blocked — strict `keys().hasOnly(...)` on create and `diff().affectedKeys().hasOnly(...)` on update.
- **Orphan / Non-Atomic Writes**: Blocked — `existsAfter` and `getAfter` bind `students`, `studentIds`, and `counters/students` together in one transaction.
- **Resource Poisoning**: Blocked — `isValidId`, `isValidStudentIdCode`, `isValidAttendanceId`, and strict `.size()` bounds on every string.
