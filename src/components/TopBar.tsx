import type { User } from 'firebase/auth';
import { Moon, Sun, User as UserIcon } from 'lucide-react';
import type { AppView, StudentProfile } from '../types/dsa';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  activeAccountKey: string;
  studentProfile: StudentProfile;
  authReady: boolean;
  isSigningIn: boolean;
  onOpenLoginModal: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'workspace', label: 'Solve' },
  { id: 'create', label: 'New Question' },
  { id: 'solved', label: 'Solved & Stars' },
];

export function TopBar({
  activeView,
  onNavigate,
  user,
  activeAccountKey,
  studentProfile,
  authReady,
  isSigningIn,
  onOpenLoginModal,
  theme,
  onToggleTheme,
}: TopBarProps) {
  const displayName =
    studentProfile.studentName.trim() || user?.displayName?.trim() || '';
  const hasProfileOrUser = Boolean(user || activeAccountKey || displayName);
  const initial = (displayName || user?.email || 'S').charAt(0).toUpperCase();

  return (
    <header className="bg-white/60 dark:bg-[#071316]/50 backdrop-blur-xl border-b border-slate-200/70 dark:border-white/10 px-6 h-14 flex items-center justify-between gap-8 shrink-0">
      <a
        href="#workspace"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('workspace');
        }}
        className="flex items-center gap-2.5 min-w-0 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 rounded"
      >
        <span className="inline-flex items-center justify-center bg-white/95 rounded-md px-1.5 py-0.5 border border-slate-200/80 shadow-xs shrink-0">
          <img
            src="/assets/aistudio/tcs_logo_cropped-removebg-preview_8334b4c5.png"
            alt="TheCodeSpark Technologies Private Limited logo"
            className="h-7 w-auto object-contain"
          />
        </span>
        <span className="flex flex-col min-w-0">
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-none whitespace-nowrap">
            DSA Doubt
          </span>
          <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300/85 leading-tight mt-0.5 truncate max-w-[180px] sm:max-w-none">
            by TheCodeSpark Technologies Private Limited
          </span>
        </span>
      </a>

      <nav
        aria-label="Primary navigation"
        className="flex items-center gap-6 overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                isActive
                  ? 'text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300/80 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-orange-500 dark:bg-orange-400"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Switch to Day mode' : 'Switch to Dark mode'}
          aria-label={theme === 'dark' ? 'Switch to Day mode' : 'Switch to Dark mode'}
          className="inline-flex items-center justify-center w-9 h-9 text-slate-700 dark:text-slate-200 bg-white/55 dark:bg-white/10 border border-slate-200/70 dark:border-white/15 rounded-lg hover:bg-white/80 dark:hover:bg-white/20 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-slate-700" />
          )}
        </button>

        {!authReady ? (
          <span className="px-3 py-1.5 text-xs font-medium text-slate-400 dark:text-slate-400 whitespace-nowrap shrink-0">
            Loading...
          </span>
        ) : hasProfileOrUser ? (
          <button
            type="button"
            onClick={onOpenLoginModal}
            title={
              studentProfile.collegeName
                ? `${displayName || 'Student'} · ${studentProfile.collegeName}`
                : displayName || user?.email || 'Student Profile'
            }
            className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white/55 dark:bg-white/10 border border-slate-200/70 dark:border-white/15 rounded-lg hover:bg-white/80 dark:hover:bg-white/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            {studentProfile.photoDataUrl ? (
              <img
                src={studentProfile.photoDataUrl}
                alt={displayName || 'Student photo'}
                className="w-6 h-6 rounded-full object-cover border border-slate-300 dark:border-white/25 shrink-0"
              />
            ) : (
              <span className="w-6 h-6 rounded-full bg-orange-500 text-white text-[11px] font-semibold inline-flex items-center justify-center shrink-0">
                {initial}
              </span>
            )}
            <span className="max-w-[120px] truncate">
              {displayName || 'Student'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            disabled={isSigningIn}
            onClick={onOpenLoginModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900/90 dark:bg-orange-500/90 rounded-lg hover:bg-slate-800 dark:hover:bg-orange-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
          >
            <UserIcon className="w-3.5 h-3.5" />
            {isSigningIn ? 'Signing in...' : 'Login'}
          </button>
        )}
      </div>
    </header>
  );
}
