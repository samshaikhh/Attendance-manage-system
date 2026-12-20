import { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck,
  ClipboardList,
  UserCircle,
  Users,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { DashboardShell, type NavItem } from './components/DashboardShell';
import { AccessDeniedView } from './components/AccessDeniedView';
import { StudentManagement } from './components/mentor/StudentManagement';
import { TakeAttendance } from './components/mentor/TakeAttendance';
import { AttendanceRecords } from './components/mentor/AttendanceRecords';
import { StudentProfile } from './components/student/StudentProfile';
import { StudentAttendance } from './components/student/StudentAttendance';

const MENTOR_NAV: NavItem[] = [
  { id: '/mentor/students', label: 'Student Management', href: '#/mentor/students', icon: Users },
  { id: '/mentor/take-attendance', label: 'Take Attendance', href: '#/mentor/take-attendance', icon: CalendarCheck },
  { id: '/mentor/records', label: 'Attendance Records', href: '#/mentor/records', icon: ClipboardList },
];

const STUDENT_NAV: NavItem[] = [
  { id: '/student/attendance', label: 'My Attendance', href: '#/student/attendance', icon: ClipboardList },
  { id: '/student/profile', label: 'My Profile', href: '#/student/profile', icon: UserCircle },
];

function getNormalizedHashRoute(): string {
  const raw = window.location.hash.replace(/^#/, '').trim();
  if (!raw || raw === '/') return '/login';
  return raw.startsWith('/') ? raw : `/${raw}`;
}

function AppRouter() {
  const { session, authReady } = useAuth();
  const [route, setRoute] = useState<string>(() => getNormalizedHashRoute());

  const navigate = useCallback((href: string) => {
    const cleanHref = href.startsWith('#') ? href : `#${href}`;
    window.location.hash = cleanHref;
    setRoute(cleanHref.replace(/^#/, ''));
  }, []);

  useEffect(() => {
    const onHashChange = () => setRoute(getNormalizedHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Automatic redirect based on auth state and backend-verified role.
  useEffect(() => {
    if (!authReady) return;

    if (!session) {
      if (route !== '/login') {
        navigate('#/login');
      }
      return;
    }

    if (route === '/login' || route === '/') {
      const target =
        session.role === 'mentor' ? '#/mentor/students' : '#/student/attendance';
      navigate(target);
    }
  }, [authReady, session, route, navigate]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6">
        <div className="w-8 h-8 rounded-full border-2 border-sky-200 border-t-sky-600 animate-spin" />
        <p className="mt-4 text-sm text-slate-600">Checking your account...</p>
      </div>
    );
  }

  if (!session) {
    return <LoginView />;
  }

  // Enforce strict role separation on every route in the UI.
  // (Firestore Security Rules enforce the exact same boundary on the database.)
  if (session.role === 'mentor') {
    if (route.startsWith('/student')) {
      return (
        <AccessDeniedView
          currentRole="mentor"
          attemptedRoute={route}
          onGoHome={() => navigate('#/mentor/students')}
        />
      );
    }

    const activeRoute = MENTOR_NAV.some((item) => item.id === route)
      ? route
      : '/mentor/students';

    let pageTitle = 'Student Management';
    let pageSubtitle = 'View registered students, add a student manually, or update student names.';
    let content = <StudentManagement />;

    if (activeRoute === '/mentor/take-attendance') {
      pageTitle = 'Take Attendance';
      pageSubtitle = 'Select a date and mark Present, Absent, or Leave for every student.';
      content = <TakeAttendance />;
    } else if (activeRoute === '/mentor/records') {
      pageTitle = 'Attendance Records';
      pageSubtitle = 'Review date-wise logs, search by Student ID or name, and inspect student history.';
      content = <AttendanceRecords />;
    }

    return (
      <DashboardShell
        roleLabel="Mentor Dashboard"
        navItems={MENTOR_NAV}
        activeRoute={activeRoute}
        pageTitle={pageTitle}
        pageSubtitle={pageSubtitle}
        onNavigate={navigate}
      >
        {content}
      </DashboardShell>
    );
  }

  // Student Dashboard (completely separate navigation and data scope)
  if (route.startsWith('/mentor')) {
    return (
      <AccessDeniedView
        currentRole="student"
        attemptedRoute={route}
        onGoHome={() => navigate('#/student/attendance')}
      />
    );
  }

  const activeRoute = STUDENT_NAV.some((item) => item.id === route)
    ? route
    : '/student/attendance';

  let pageTitle = 'My Attendance';
  let pageSubtitle = 'Your personal daily attendance summary and chronological history.';
  let content = <StudentAttendance profile={session.profile} />;

  if (activeRoute === '/student/profile') {
    pageTitle = 'My Profile';
    pageSubtitle = 'Your registered Google account details and auto-generated Student ID.';
    content = <StudentProfile profile={session.profile} photoURL={session.photoURL} />;
  }

  return (
    <DashboardShell
      roleLabel="Student Dashboard"
      navItems={STUDENT_NAV}
      activeRoute={activeRoute}
      pageTitle={pageTitle}
      pageSubtitle={pageSubtitle}
      onNavigate={navigate}
    >
      {content}
    </DashboardShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
