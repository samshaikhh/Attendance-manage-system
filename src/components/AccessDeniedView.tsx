import { ShieldAlert } from 'lucide-react';
import type { UserRole } from '../types';

interface AccessDeniedViewProps {
  currentRole: UserRole;
  attemptedRoute: string;
  onGoHome: () => void;
}

export function AccessDeniedView({
  currentRole,
  attemptedRoute,
  onGoHome,
}: AccessDeniedViewProps) {
  const homeLabel = currentRole === 'mentor' ? 'Return to Mentor Dashboard' : 'Return to Student Dashboard';

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8">
        <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
          <ShieldAlert className="w-5 h-5" />
        </div>
        <h1 className="mt-5 text-xl font-semibold text-slate-900">Access restricted</h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Your account is signed in as a <strong className="font-semibold text-slate-900">{currentRole}</strong>.
          You do not have permission to view{' '}
          <span className="font-mono text-xs text-slate-800">{attemptedRoute}</span>.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Role access is enforced both in this interface and in Firestore Security Rules.
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="mt-6 px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors cursor-pointer"
        >
          {homeLabel}
        </button>
      </div>
    </div>
  );
}
