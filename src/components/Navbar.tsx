import { Moon, ShoppingBag, Sun, User as UserIcon } from 'lucide-react';
import type { User } from 'firebase/auth';

export type ActiveSection = 'home' | 'detail' | 'checkout' | 'dashboard';

interface NavbarProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  cartCount: number;
  onOpenCart: () => void;
  compareCount: number;
  onOpenCompare: () => void;
  user: User | null;
  authLoading: boolean;
  onGoogleSignIn: () => void;
  activeView: ActiveSection;
  onNavigate: (view: ActiveSection, anchorId?: string) => void;
}

export function Navbar({
  theme,
  onToggleTheme,
  cartCount,
  onOpenCart,
  compareCount,
  onOpenCompare,
  user,
  authLoading,
  onGoogleSignIn,
  activeView,
  onNavigate,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-[#09090B]/90 backdrop-blur-md">
      <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('home', 'top')}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-zinc-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
        >
          PhoneMatch AI
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-zinc-400">
          <button
            type="button"
            onClick={() => onNavigate('home', 'finder-section')}
            className={`hover:text-slate-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'home' ? 'text-slate-900 dark:text-zinc-100' : ''
            }`}
          >
            AI Finder
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home', 'catalog-section')}
            className="hover:text-slate-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Catalog
          </button>
          <button
            type="button"
            onClick={onOpenCompare}
            className="hover:text-slate-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            Compare ({compareCount})
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className={`hover:text-slate-900 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeView === 'dashboard' ? 'text-slate-900 dark:text-zinc-100 underline underline-offset-8 decoration-[#2563EB] decoration-2' : ''
            }`}
          >
            Dashboard
          </button>
        </nav>

        {/* Zone 3: Compact action cluster */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-slate-200 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Open shopping bag with ${cartCount} items`}
            className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-lg border border-slate-200 dark:border-zinc-800 flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Bag ({cartCount})</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs sm:text-sm font-medium flex items-center gap-1.5 sm:gap-2 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserIcon className="w-4 h-4" />
              <span className="max-w-[90px] sm:max-w-[110px] truncate">{user.displayName?.split(' ')[0] || 'Account'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={authLoading}
              aria-label="Continue with Google"
              className="h-9 sm:h-10 px-2.5 sm:px-4 rounded-lg bg-[#2563EB] text-white text-xs sm:text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {authLoading ? (
                'Signing in...'
              ) : (
                <>
                  <span className="sm:hidden">Google Sign In</span>
                  <span className="hidden sm:inline">Continue with Google</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile sub-nav only on < md screens, keeps sticky height compact */}
      <div className="md:hidden border-t border-slate-200/70 dark:border-zinc-800/70 px-4 py-2 flex items-center justify-between gap-2 text-xs font-medium text-slate-600 dark:text-zinc-400">
        <button type="button" onClick={() => onNavigate('home', 'finder-section')} className="whitespace-nowrap py-1">
          AI Finder
        </button>
        <button type="button" onClick={() => onNavigate('home', 'catalog-section')} className="whitespace-nowrap py-1">
          Catalog
        </button>
        <button type="button" onClick={onOpenCompare} className="whitespace-nowrap py-1 tabular-nums">
          Compare ({compareCount})
        </button>
        <button type="button" onClick={() => onNavigate('dashboard')} className="whitespace-nowrap py-1">
          Dashboard
        </button>
      </div>
    </header>
  );
}
