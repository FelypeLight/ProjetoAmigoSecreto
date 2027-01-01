import { Gift, LayoutGrid, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../lib/format';
import { NotificationsMenu } from './NotificationsMenu';

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2 sm:gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-800 to-brand-950 text-amber-300 shadow-sm sm:h-9 sm:w-9">
        <Gift className="h-4 w-4 sm:h-5 sm:w-5" strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="flex min-w-0 flex-col leading-none">
          <span className="truncate font-display text-base font-bold tracking-tight text-brand-950 sm:text-lg">
            Sorteio<span className="text-festive-700">Seguro</span>
          </span>
          <span className="mt-0.5 hidden text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-500 sm:block">
            Amigo Secreto
          </span>
        </span>
      )}
    </span>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const handleLogout = () => {
    setMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip">
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#FAF8F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:px-8">
          <Link
            to={user ? '/dashboard' : '/'}
            className="min-w-0 shrink rounded-lg py-1 transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
          >
            <BrandLogo />
          </Link>

          {user ? (
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <NotificationsMenu />

              {/* Desktop / Tablet user pill + logout */}
              <div className="hidden items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-sm sm:flex">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-800">
                  {getInitials(user.name)}
                </span>
                <span className="max-w-[140px] truncate font-medium text-stone-700 lg:max-w-[180px]">
                  {user.name}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="hidden min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 sm:inline-flex"
                title="Sair da conta"
              >
                <LogOut className="h-4 w-4" />
                <span>Sair</span>
              </button>

              {/* Mobile hamburger menu trigger */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
                aria-expanded={mobileMenuOpen}
                className="inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 focus:outline-none focus:ring-2 focus:ring-brand-500/40 sm:hidden"
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-200/60 sm:px-3.5 sm:text-sm"
              >
                Entrar
              </Link>
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-xl bg-brand-800 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-brand-900 sm:px-3.5 sm:text-sm"
              >
                Criar conta
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Navigation Drawer */}
        {user && mobileMenuOpen && (
          <div className="border-t border-stone-200/80 bg-white shadow-lg sm:hidden">
            <div className="space-y-3 p-4">
              <div className="flex items-center gap-3 rounded-2xl border border-stone-100 bg-stone-50 p-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-xs font-bold text-brand-800">
                  {getInitials(user.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-stone-900">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-stone-500">{user.email}</p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 transition hover:bg-stone-50"
                >
                  <LayoutGrid className="h-4 w-4 text-brand-700" />
                  Meus grupos
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border border-festive-100 bg-festive-50 px-4 py-2.5 text-sm font-semibold text-festive-800 transition hover:bg-festive-100"
                >
                  <LogOut className="h-4 w-4" />
                  Sair da conta
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full min-w-0 max-w-5xl flex-1 px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        {children}
      </main>

      <footer className="mt-8 border-t border-stone-200/70 bg-white/50 sm:mt-10">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-5 text-center text-xs text-stone-500 sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <div className="flex items-center justify-center gap-1.5 font-medium text-stone-600 sm:justify-start">
            <ShieldCheck className="h-4 w-4 shrink-0 text-brand-700" />
            <span>Sigilo garantido: nem o administrador vê quem tirou quem.</span>
          </div>
          <span className="shrink-0">© {new Date().getFullYear()} SorteioSeguro</span>
        </div>
      </footer>
    </div>
  );
}
