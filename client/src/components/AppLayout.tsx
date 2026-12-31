import { Gift, LogOut, ShieldCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../lib/format';
import { NotificationsMenu } from './NotificationsMenu';

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-800 to-brand-950 text-amber-300 shadow-sm">
        <Gift className="h-5 w-5" strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-lg font-bold tracking-tight text-brand-950">
            Sorteio<span className="text-festive-700">Seguro</span>
          </span>
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-500">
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

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#FAF8F5]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            to={user ? '/dashboard' : '/'}
            className="rounded-lg transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
          >
            <BrandLogo />
          </Link>

          {user ? (
            <div className="flex items-center gap-2 sm:gap-3">
              <NotificationsMenu />
              <div className="hidden items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-sm sm:flex">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-800">
                  {getInitials(user.name)}
                </span>
                <span className="max-w-[140px] truncate font-medium text-stone-700">
                  {user.name}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900"
                title="Sair da conta"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-stone-700 transition hover:bg-stone-200/60"
              >
                Entrar
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-brand-800 px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-900"
              >
                Criar conta
              </Link>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <footer className="mt-10 border-t border-stone-200/70 bg-white/50">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-stone-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-1.5 font-medium text-stone-600">
            <ShieldCheck className="h-4 w-4 text-brand-700" />
            <span>Sigilo garantido: nem o administrador vê quem tirou quem.</span>
          </div>
          <span>© {new Date().getFullYear()} SorteioSeguro</span>
        </div>
      </footer>
    </div>
  );
}
