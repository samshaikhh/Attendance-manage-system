import { useState } from 'react';
import { AlertCircle, BookOpen, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginView() {
  const { signInWithGoogle, signingIn, authError, clearAuthError } = useAuth();
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <main className="min-h-screen bg-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left column: brand, brief explanation, and single Google Sign-In action */}
      <section className="lg:col-span-6 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16 lg:py-12">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <span className="font-semibold text-lg tracking-tight text-slate-900 whitespace-nowrap">
            ClassRoll
          </span>
        </div>

        <div className="my-12 lg:my-0 max-w-md">
          <p className="text-sm font-medium text-sky-700">Student Attendance Management</p>
          <h1
            className="mt-3 text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Simple daily attendance with your Gmail account
          </h1>
          <p className="mt-4 text-base text-slate-600 leading-relaxed">
            Authorized mentors open the Mentor Dashboard to manage students and record daily
            attendance. Students sign in with Gmail, receive an automatic Student ID, and view
            their own attendance history.
          </p>

          {authError && (
            <div
              role="alert"
              className="mt-6 flex items-start gap-3 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p>{authError}</p>
                <button
                  type="button"
                  onClick={clearAuthError}
                  className="mt-2 text-xs font-medium text-red-700 underline hover:text-red-900 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <div className="mt-8">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={signingIn}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 min-h-[46px] rounded-lg bg-white border border-slate-300 text-sm font-semibold text-slate-900 hover:bg-sky-50 hover:border-sky-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="w-5 h-5 shrink-0"
              >
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 flex flex-col gap-2 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-600 shrink-0" />
              <span>Roles are assigned automatically from the authorized mentor list.</span>
            </div>
            <p className="pl-6 text-slate-500">
              First-time students automatically receive a sequential ID (STU001, STU002, ...).
            </p>
          </div>
        </div>

        <footer className="text-xs text-slate-500">
          ClassRoll Attendance · Google Sign-In &amp; Cloud Firestore
        </footer>
      </section>

      {/* Right column: crisp sunlit classroom photograph with fallback */}
      <aside className="hidden lg:block lg:col-span-6 relative bg-sky-50 border-l border-slate-200 overflow-hidden">
        {!imageFailed ? (
          <img
            src="/src/assets/images/classroom_attendance_desk_1797765769595.jpg"
            alt="Sunlit modern university desk with an open notebook and blue pen"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-sky-50 via-white to-sky-100 flex items-center justify-center p-12">
            <div className="text-center max-w-sm">
              <BookOpen className="w-10 h-10 text-sky-600 mx-auto" />
              <p className="mt-4 text-lg font-semibold text-slate-900">Daily Attendance, Simplified</p>
              <p className="mt-2 text-sm text-slate-600">
                One Gmail sign-in routes mentors and students straight to their private dashboards.
              </p>
            </div>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-900/70 via-slate-900/25 to-transparent p-10 text-white">
          <p className="text-sm font-medium text-sky-100">Two focused dashboards</p>
          <p className="mt-1.5 text-xl font-semibold leading-snug max-w-md">
            Mentors mark attendance in seconds. Students track only their own records.
          </p>
        </div>
      </aside>
    </main>
  );
}
