import { useState, type ReactNode } from 'react';
import { BookOpen, LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
}

interface DashboardShellProps {
  roleLabel: 'Mentor Dashboard' | 'Student Dashboard';
  navItems: NavItem[];
  activeRoute: string;
  pageTitle: string;
  pageSubtitle: string;
  onNavigate: (href: string) => void;
  children: ReactNode;
}

export function DashboardShell({
  roleLabel,
  navItems,
  activeRoute,
  pageTitle,
  pageSubtitle,
  onNavigate,
  children,
}: DashboardShellProps) {
  const { session, logOut } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!session) return null;

  const isMentor = session.role === 'mentor';
  const sidebarBg = isMentor ? 'bg-slate-50 border-slate-200' : 'bg-sky-50/60 border-sky-200/80';

  const handleNavClick = (href: string) => {
    onNavigate(href);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Brand mark */}
      <div className="px-6 py-5 border-b border-slate-200/80 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-semibold tracking-tight text-slate-900 leading-none">
              ClassRoll
            </p>
            <p className="mt-1 text-xs text-slate-500 whitespace-nowrap">{roleLabel}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Role-specific navigation links */}
      <nav aria-label={`${roleLabel} navigation`} className="flex-1 px-3 py-5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.href)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Signed-in account summary and sign out */}
      <div className="p-4 border-t border-slate-200/80">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-9 h-9 rounded-full bg-sky-100 text-sky-800 border border-sky-200 flex items-center justify-center text-sm font-semibold shrink-0 overflow-hidden">
            {session.photoURL ? (
              <img
                src={session.photoURL}
                alt={session.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              session.name.charAt(0).toUpperCase()
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-900 truncate">{session.name}</p>
            <p className="text-xs text-slate-500 truncate">{session.email}</p>
            {session.role === 'student' && (
              <p className="text-xs font-mono text-sky-700 mt-0.5 tabular-nums">
                {session.profile.studentId}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logOut()}
          className="mt-2 w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-white flex">
      {/* Desktop sidebar */}
      <aside className={`hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r ${sidebarBg}`}>
        <div className="sticky top-0 h-screen">{renderSidebarContent()}</div>
      </aside>

      {/* Mobile slide-over sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className={`relative z-10 w-72 max-w-[85vw] h-full border-r bg-white ${sidebarBg}`}>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="text-slate-500 whitespace-nowrap shrink-0 hidden sm:inline">
                {roleLabel}
              </span>
              <span aria-hidden="true" className="text-slate-300 hidden sm:inline">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
            <span className="capitalize whitespace-nowrap">{session.role}</span>
            {session.role === 'student' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-sky-700 font-medium tabular-nums whitespace-nowrap">
                  {session.profile.studentId}
                </span>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8 max-w-6xl w-full mx-auto">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{pageTitle}</h1>
            <p className="mt-1 text-sm text-slate-600">{pageSubtitle}</p>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
