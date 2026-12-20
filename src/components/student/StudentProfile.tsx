import { Lock } from 'lucide-react';
import { formatTimestamp } from '../../lib/validation';
import type { StudentRecord } from '../../types';

interface StudentProfileProps {
  profile: StudentRecord;
  photoURL: string | null;
}

/**
 * Read-only Student Profile view.
 * Students cannot edit their Student ID, Gmail address, UID, or role.
 */
export function StudentProfile({ profile, photoURL }: StudentProfileProps) {
  return (
    <div className="max-w-2xl space-y-6">
      <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-sky-100 border border-sky-200 text-sky-800 flex items-center justify-center text-xl font-semibold shrink-0 overflow-hidden">
            {photoURL ? (
              <img
                src={photoURL}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              profile.name.charAt(0).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-slate-900 truncate">{profile.name}</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              <span className="font-mono font-semibold text-sky-700 tabular-nums">
                {profile.studentId}
              </span>
              <span aria-hidden="true"> · </span>
              <span>Student</span>
            </p>
          </div>
        </div>

        <dl className="divide-y divide-slate-200 text-sm">
          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-slate-500">Full name</dt>
            <dd className="sm:col-span-2 font-medium text-slate-900">{profile.name}</dd>
          </div>

          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-slate-500">Student ID</dt>
            <dd className="sm:col-span-2 font-mono font-semibold text-sky-700 tabular-nums">
              {profile.studentId}
            </dd>
          </div>

          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-slate-500">Registered Gmail</dt>
            <dd className="sm:col-span-2 text-slate-900 break-all">{profile.email}</dd>
          </div>

          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-slate-500">Account role</dt>
            <dd className="sm:col-span-2 text-slate-900 capitalize">{profile.role}</dd>
          </div>

          <div className="px-6 py-4 grid grid-cols-1 sm:grid-cols-3 gap-1">
            <dt className="text-slate-500">Registered on</dt>
            <dd className="sm:col-span-2 text-slate-700 tabular-nums">
              {formatTimestamp(profile.createdAt)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex items-start gap-2.5 text-xs text-slate-500">
        <Lock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Your Student ID, Gmail address, and role are locked to your Google account and managed
          automatically. Contact your mentor if your display name needs updating.
        </p>
      </div>
    </div>
  );
}
