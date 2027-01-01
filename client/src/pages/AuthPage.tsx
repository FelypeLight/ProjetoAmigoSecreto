import { useEffect, useState, type FormEvent } from 'react';
import { Gift, Loader2, Lock, Mail, User as UserIcon } from 'lucide-react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { EMAIL_ERROR_MESSAGE, isValidEmail, normalizeEmail } from '../lib/format';

interface AuthPageProps {
  mode: 'login' | 'register';
}

export function AuthPage({ mode }: AuthPageProps) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const rawInviteToken = searchParams.get('inviteToken');
  const rawRedirect = searchParams.get('redirect');
  const safeRedirect = rawInviteToken
    ? rawRedirect &&
      rawRedirect.startsWith('/convite/') &&
      !rawRedirect.startsWith('//')
      ? rawRedirect
      : `/convite/${encodeURIComponent(rawInviteToken)}`
    : rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : '/dashboard';

  const isInviteFlow = safeRedirect.startsWith('/convite/');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailTouched, setEmailTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setFormError(null);
    setEmailError(null);
    setEmailTouched(false);
  }, [mode]);

  if (user) {
    return <Navigate to={safeRedirect} replace />;
  }

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (emailTouched || emailError) {
      setEmailError(isValidEmail(value) ? null : EMAIL_ERROR_MESSAGE);
    }
  };

  const handleEmailBlur = () => {
    setEmailTouched(true);
    setEmailError(isValidEmail(email) ? null : EMAIL_ERROR_MESSAGE);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setEmailTouched(true);

    const normalizedEmail = normalizeEmail(email);
    let hasError = false;

    if (!isValidEmail(normalizedEmail)) {
      setEmailError(EMAIL_ERROR_MESSAGE);
      hasError = true;
    } else {
      setEmailError(null);
    }

    if (isRegister && name.trim().length < 2) {
      setFormError('Informe seu nome completo (mínimo 2 caracteres).');
      return;
    }

    if (hasError) {
      return;
    }

    if (password.length < (isRegister ? 6 : 1)) {
      setFormError(
        isRegister
          ? 'A senha deve ter pelo menos 6 caracteres.'
          : 'Informe sua senha.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(name.trim(), normalizedEmail, password);
        toast.success('Conta criada com sucesso! Boas-vindas ao SorteioSeguro.');
      } else {
        await login(normalizedEmail, password);
        toast.success('Login realizado com sucesso!');
      }
      navigate(safeRedirect, { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  const switchParams = new URLSearchParams();
  if (rawInviteToken) {
    switchParams.set('inviteToken', rawInviteToken);
  }
  if (rawRedirect) {
    switchParams.set('redirect', rawRedirect);
  }
  const switchQuery = switchParams.toString() ? `?${switchParams.toString()}` : '';

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-11rem)] w-full max-w-md flex-col justify-center py-4 sm:min-h-[calc(100dvh-12rem)] sm:px-4 sm:py-6">
      <div className="w-full rounded-3xl border border-stone-200/80 bg-white p-5 shadow-card sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-900 text-amber-300 shadow-sm">
            <Gift className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-stone-900">
            {isRegister ? 'Crie sua conta' : 'Entre no SorteioSeguro'}
          </h1>
          <p className="mt-1.5 text-sm text-stone-500">
            {isInviteFlow
              ? isRegister
                ? 'Crie sua conta para voltar ao convite e participar do grupo.'
                : 'Faça login para voltar ao convite e confirmar sua participação no grupo.'
              : isRegister
                ? 'Comece a organizar seu Amigo Secreto com sigilo total.'
                : 'Acesse seus grupos e revele seu Amigo Secreto.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          {formError && (
            <div className="overflow-wrap-anywhere rounded-xl border border-festive-100 bg-festive-50 px-3.5 py-2.5 text-sm font-medium text-festive-800">
              {formError}
            </div>
          )}

          {isRegister && (
            <div>
              <label htmlFor="auth-name" className="mb-1.5 block text-sm font-semibold text-stone-700">
                Nome
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="auth-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Como seus amigos te conhecem"
                  className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="mb-1.5 block text-sm font-semibold text-stone-700">
              E-mail
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => handleEmailChange(e.target.value)}
                onBlur={handleEmailBlur}
                aria-invalid={Boolean(emailError)}
                aria-describedby={emailError ? 'auth-email-error' : undefined}
                placeholder="voce@exemplo.com"
                className={`min-h-[44px] w-full rounded-xl border bg-white py-2.5 pl-10 pr-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 sm:text-sm ${
                  emailError
                    ? 'border-festive-500 focus:border-festive-600 focus:ring-festive-500/20'
                    : 'border-stone-300 focus:border-brand-600 focus:ring-brand-600/20'
                }`}
              />
            </div>
            {emailError && (
              <p
                id="auth-email-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-festive-700"
              >
                {emailError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="auth-password" className="mb-1.5 block text-sm font-semibold text-stone-700">
              Senha
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="auth-password"
                type="password"
                required
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                minLength={isRegister ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isRegister ? 'Mínimo 6 caracteres' : 'Sua senha'}
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-10 pr-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand-800 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isRegister
              ? submitting
                ? 'Criando conta...'
                : 'Criar conta e continuar'
              : submitting
                ? 'Entrando...'
                : 'Entrar'}
          </button>
        </form>

        <div className="mt-6 border-t border-stone-100 pt-5 text-center text-sm text-stone-600">
          {isRegister ? (
            <>
              Já tem uma conta?{' '}
              <Link
                to={`/login${switchQuery}`}
                className="inline-block py-1 font-semibold text-brand-800 underline-offset-2 hover:underline"
              >
                Fazer login
              </Link>
            </>
          ) : (
            <>
              Ainda não tem conta?{' '}
              <Link
                to={`/register${switchQuery}`}
                className="inline-block py-1 font-semibold text-brand-800 underline-offset-2 hover:underline"
              >
                Cadastre-se grátis
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
