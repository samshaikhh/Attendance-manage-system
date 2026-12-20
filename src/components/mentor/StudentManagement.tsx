import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  addStudentManually,
  deleteStudentRecord,
  listStudents,
  updateStudentName,
} from '../../services/attendanceService';
import { getReadableErrorMessage } from '../../lib/errors';
import { formatTimestamp, isValidEmailAddress, isValidName } from '../../lib/validation';
import { SCHEMA_LIMITS, type StudentRecord } from '../../types';

export function StudentManagement() {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Add student modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Edit student modal state (only name is editable)
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete confirmation modal state
  const [deletingStudent, setDeletingStudent] = useState<StudentRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await listStudents();
      setStudents(list);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAddError(null);
    setNotice(null);

    if (!isValidName(newName)) {
      setAddError(`Please enter a name (1 to ${SCHEMA_LIMITS.NAME_MAX_LENGTH} characters).`);
      return;
    }
    if (!isValidEmailAddress(newEmail)) {
      setAddError('Please enter a valid Gmail or email address.');
      return;
    }

    setAdding(true);
    try {
      const created = await addStudentManually({ name: newName, email: newEmail });
      setStudents((prev) =>
        [...prev, created].sort((a, b) =>
          a.studentId.localeCompare(b.studentId, undefined, { numeric: true })
        )
      );
      setNotice(`Added ${created.name} with auto-generated ID ${created.studentId}.`);
      setShowAddModal(false);
      setNewName('');
      setNewEmail('');
    } catch (err) {
      setAddError(getReadableErrorMessage(err));
    } finally {
      setAdding(false);
    }
  };

  const openEditModal = (student: StudentRecord) => {
    setEditingStudent(student);
    setEditName(student.name);
    setEditError(null);
    setNotice(null);
  };

  const handleEditSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setEditError(null);

    if (!isValidName(editName)) {
      setEditError(`Student name must be between 1 and ${SCHEMA_LIMITS.NAME_MAX_LENGTH} characters.`);
      return;
    }

    const trimmed = editName.trim().replace(/\s+/g, ' ');
    if (trimmed === editingStudent.name) {
      setEditingStudent(null);
      return;
    }

    setSavingEdit(true);
    try {
      await updateStudentName(editingStudent.docId, trimmed);
      setStudents((prev) =>
        prev.map((s) => (s.docId === editingStudent.docId ? { ...s, name: trimmed } : s))
      );
      setNotice(`Updated name for ${editingStudent.studentId}.`);
      setEditingStudent(null);
    } catch (err) {
      setEditError(getReadableErrorMessage(err));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStudent) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      await deleteStudentRecord(deletingStudent.docId);
      setStudents((prev) => prev.filter((s) => s.docId !== deletingStudent.docId));
      setNotice(
        `Removed ${deletingStudent.name} (${deletingStudent.studentId}). Their Student ID stays reserved and will not be reused.`
      );
      setDeletingStudent(null);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name or Student ID..."
            aria-label="Search students by name or Student ID"
            className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setAddError(null);
            setShowAddModal(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add student</span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-lg bg-sky-50 border border-sky-200 text-sm text-sky-900 flex items-center justify-between gap-4"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-sky-700 hover:text-sky-900 cursor-pointer shrink-0"
            aria-label="Dismiss message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between gap-4"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadStudents()}
            className="text-xs font-semibold text-red-800 underline hover:text-red-950 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Summary line */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span className="tabular-nums">
          {filteredStudents.length} {filteredStudents.length === 1 ? 'student' : 'students'}
        </span>
        {searchQuery.trim() && (
          <>
            <span aria-hidden="true">·</span>
            <span>Filtered from {students.length} total</span>
          </>
        )}
        <span aria-hidden="true">·</span>
        <span>Student IDs are generated automatically and locked</span>
      </div>

      {/* Students table */}
      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Student ID</th>
                <th className="py-3 px-4 whitespace-nowrap">Full Name</th>
                <th className="py-3 px-4 whitespace-nowrap">Gmail Address</th>
                <th className="py-3 px-4 whitespace-nowrap">Registered</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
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
                      <div className="h-4 w-36 bg-slate-100 rounded animate-pulse" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-48 bg-slate-100 rounded animate-pulse" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-24 bg-slate-100 rounded animate-pulse" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-4 w-16 bg-slate-100 rounded animate-pulse ml-auto" />
                    </td>
                  </tr>
                ))
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 px-4 text-center">
                    <p className="text-sm font-medium text-slate-900">
                      {searchQuery.trim()
                        ? 'No students match your search'
                        : 'No students registered yet'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {searchQuery.trim()
                        ? 'Try a different name or Student ID.'
                        : 'Students are registered automatically on first Google sign-in, or you can add one manually above.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => (
                  <tr key={student.docId} className="hover:bg-sky-50/40 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-sky-700 tabular-nums whitespace-nowrap">
                      {student.studentId}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {student.name}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{student.email}</td>
                    <td className="py-3 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                      {formatTimestamp(student.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(student)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 rounded-md hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingStudent(student)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-700 rounded-md hover:bg-red-50 hover:text-red-900 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Add student manually</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              A sequential Student ID is assigned automatically. Most students register themselves
              automatically when they sign in with Google.
            </p>

            <form onSubmit={(e) => void handleAddSubmit(e)} className="mt-5 space-y-4">
              <div>
                <label htmlFor="add-student-name" className="block text-sm font-medium text-slate-700">
                  Full name
                </label>
                <input
                  id="add-student-name"
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.NAME_MAX_LENGTH}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Aarav Patel"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
              </div>

              <div>
                <label htmlFor="add-student-email" className="block text-sm font-medium text-slate-700">
                  Gmail address
                </label>
                <input
                  id="add-student-email"
                  type="email"
                  required
                  maxLength={SCHEMA_LIMITS.EMAIL_MAX_LENGTH}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="e.g. aarav.patel@gmail.com"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
              </div>

              {addError && (
                <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {addError}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
                >
                  {adding ? 'Adding...' : 'Create student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Modal (name only; ID, UID, email, role are read-only) */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Edit student name</h2>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleEditSubmit(e)} className="mt-5 space-y-4">
              <div>
                <label htmlFor="edit-student-name" className="block text-sm font-medium text-slate-700">
                  Full name
                </label>
                <input
                  id="edit-student-name"
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.NAME_MAX_LENGTH}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-2 text-xs text-slate-600">
                <p className="font-medium text-slate-500">Locked fields (cannot be modified)</p>
                <div className="grid grid-cols-3 gap-1">
                  <span className="text-slate-500">Student ID</span>
                  <span className="col-span-2 font-mono text-slate-900 tabular-nums">
                    {editingStudent.studentId}
                  </span>
                  <span className="text-slate-500">Email</span>
                  <span className="col-span-2 text-slate-900 truncate">{editingStudent.email}</span>
                  <span className="text-slate-500">Role</span>
                  <span className="col-span-2 text-slate-900 capitalize">{editingStudent.role}</span>
                  <span className="text-slate-500">UID</span>
                  <span className="col-span-2 font-mono text-slate-700 truncate">
                    {editingStudent.uid}
                  </span>
                </div>
              </div>

              {editError && (
                <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {editError}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
                >
                  {savingEdit ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-slate-900">Remove student record?</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              This will delete <strong className="text-slate-900">{deletingStudent.name}</strong> (
              <span className="font-mono text-xs">{deletingStudent.studentId}</span>) from the
              students list. Their ID stays permanently reserved so it is never reused.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingStudent(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Removing...' : 'Remove student'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
