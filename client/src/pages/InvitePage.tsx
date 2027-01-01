import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  DollarSign,
  Gift,
  Loader2,
  Lock,
  LogIn,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { LoadingScreen } from '../components/LoadingScreen';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { formatCurrencyBRL, formatDateBR } from '../lib/format';
import type { InvitePreview } from '../types';

export function InvitePage() {
  const { token } = useParams<{ token: string }>();

  const { user, isLoading: authLoading } = useAuth();
  const toast = useToast();

  const [invite, setInvite] = useState<InvitePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchInvite = useCallback(async () => {
    if (!token) {
      setError('Convite inválido ou grupo não encontrado.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ invite: InvitePreview }>(
        `/groups/invite/${encodeURIComponent(token)}`
      );
      setInvite(res.invite);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Convite inválido ou grupo não encontrado.'
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (authLoading) return;
    void fetchInvite();
  }, [authLoading, user?.id, fetchInvite]);

  const handleRequestJoin = useCallback(async () => {
    if (!token) return;
    setRequesting(true);
    setError(null);
    try {
      const res = await apiRequest<{
        status: 'PENDING';
        message: string;
      }>(`/groups/invite/${encodeURIComponent(token)}/request`, {
        method: 'POST',
      });

      setInvite((prev) =>
        prev ? { ...prev, userRequestStatus: res.status } : prev
      );
      toast.success(res.message);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível enviar sua solicitação.';
      setError(msg);
      toast.error(msg);
      void fetchInvite();
    } finally {
      setRequesting(false);
    }
  }, [token, toast, fetchInvite]);

  if (loading || authLoading) {
    return <LoadingScreen message="Carregando convite..." />;
  }

  if (error && !invite) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-11rem)] w-full max-w-md flex-col justify-center py-6 text-center sm:px-4 sm:py-12">
        <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-card sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-festive-50 text-festive-700">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-stone-900">
            Convite indisponível
          </h1>
          <p className="overflow-wrap-anywhere mt-2 text-sm text-stone-600">{error}</p>
          <Link
            to={user ? '/dashboard' : '/'}
            className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-900 sm:w-auto"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    );
  }

  if (!invite || !token) return null;

  const encodedToken = encodeURIComponent(token);
  const returnPath = encodeURIComponent(`/convite/${token}`);
  const authQuery = `inviteToken=${encodedToken}&redirect=${returnPath}`;
  const isFull =
    invite.maxParticipants !== null &&
    invite.currentParticipants >= invite.maxParticipants;

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-11rem)] w-full max-w-md flex-col justify-center py-4 sm:min-h-[calc(100dvh-12rem)] sm:px-4 sm:py-6">
      <div className="w-full overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-card">
        <div className="bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950 px-5 py-7 text-center text-white sm:px-8 sm:py-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-amber-300 backdrop-blur-sm">
            <Gift className="h-7 w-7" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-brand-200">
            Convite para Amigo Secreto
          </p>
          <h1 className="overflow-wrap-anywhere mt-1.5 font-display text-2xl font-bold sm:text-3xl">
            {invite.name}
          </h1>
        </div>

        <div className="space-y-4 p-5 sm:space-y-5 sm:p-8">
          {invite.description && (
            <p className="overflow-wrap-anywhere rounded-2xl border border-stone-100 bg-stone-50 p-4 text-sm leading-relaxed text-stone-700">
              {invite.description}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 text-sm min-[360px]:grid-cols-2">
            <div className="min-w-0 rounded-2xl border border-stone-200/80 bg-white p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
                <DollarSign className="h-3.5 w-3.5 shrink-0 text-brand-700" />
                Valor sugerido
              </div>
              <p className="mt-1 break-words font-bold text-stone-900">
                {formatCurrencyBRL(invite.suggestedValue)}
              </p>
            </div>
            <div className="min-w-0 rounded-2xl border border-stone-200/80 bg-white p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                Sorteio
              </div>
              <p className="mt-1 break-words font-bold text-stone-900">
                {formatDateBR(invite.drawDate)}
              </p>
            </div>
            <div className="min-w-0 rounded-2xl border border-stone-200/80 bg-white p-3.5 min-[360px]:col-span-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
                <Users className="h-3.5 w-3.5 shrink-0 text-brand-700" />
                Lotação do grupo
              </div>
              <p className="mt-1 break-words font-bold text-stone-900">
                {invite.maxParticipants !== null
                  ? `${invite.currentParticipants} / ${invite.maxParticipants} participantes`
                  : `${invite.currentParticipants} ${invite.currentParticipants === 1 ? 'participante' : 'participantes'}`}
                {isFull && (
                  <span className="ml-2 inline-flex items-center rounded-full bg-festive-50 px-2 py-0.5 text-[11px] font-semibold text-festive-700 ring-1 ring-festive-200">
                    Lotado
                  </span>
                )}
              </p>
            </div>
          </div>

          {error && (
            <div className="overflow-wrap-anywhere rounded-xl border border-festive-100 bg-festive-50 px-3.5 py-2.5 text-sm font-medium text-festive-800">
              {error}
            </div>
          )}

          {user ? (
            invite.isMember ? (
              <div className="space-y-3 text-center">
                <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium text-brand-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-700" />
                  <span>Você já participa deste grupo.</span>
                </div>
                <Link
                  to={invite.groupId ? `/grupos/${invite.groupId}` : '/dashboard'}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-800 px-5 py-3.5 text-sm font-bold text-white shadow-soft transition hover:bg-brand-900"
                >
                  Acessar grupo
                </Link>
              </div>
            ) : invite.userRequestStatus === 'PENDING' ? (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled
                  className="inline-flex min-h-[48px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm font-bold leading-snug text-amber-900"
                >
                  <Clock className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>Solicitação enviada! Aguardando aprovação do administrador.</span>
                </button>
                <Link
                  to="/dashboard"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
                >
                  Ir para meus grupos
                </Link>
              </div>
            ) : invite.userRequestStatus === 'REJECTED' ? (
              <div className="space-y-3 text-center">
                <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-festive-200 bg-festive-50 px-4 py-3 text-left text-sm font-medium text-festive-800">
                  <XCircle className="h-4 w-4 shrink-0 text-festive-700" />
                  <span>
                    Sua solicitação para entrar neste grupo foi recusada pelo
                    administrador.
                  </span>
                </div>
                <Link
                  to="/dashboard"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
                >
                  Ir para meus grupos
                </Link>
              </div>
            ) : invite.isDrawn ? (
              <div className="space-y-3 text-center">
                <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm font-medium text-amber-900">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    Este grupo já realizou o sorteio e está trancado para novos
                    participantes.
                  </span>
                </div>
                <Link
                  to="/dashboard"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
                >
                  Ir para meus grupos
                </Link>
              </div>
            ) : isFull ? (
              <div className="space-y-3 text-center">
                <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-festive-200 bg-festive-50 px-4 py-3 text-left text-sm font-medium text-festive-800">
                  <AlertCircle className="h-4 w-4 shrink-0 text-festive-700" />
                  <span>O grupo já atingiu o limite máximo de participantes.</span>
                </div>
                <Link
                  to="/dashboard"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
                >
                  Ir para meus grupos
                </Link>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRequestJoin}
                disabled={requesting}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-800 px-5 py-3.5 text-sm font-bold text-white shadow-soft transition hover:bg-brand-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {requesting ? (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
                ) : (
                  <Gift className="h-5 w-5 shrink-0 text-amber-300" />
                )}
                {requesting ? 'Enviando solicitação...' : 'Pedir para entrar no grupo'}
              </button>
            )
          ) : invite.isDrawn ? (
            <div className="space-y-3 text-center">
              <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm font-medium text-amber-900">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  Este grupo já realizou o sorteio e está trancado para novos
                  participantes.
                </span>
              </div>
              <Link
                to={`/login?${authQuery}`}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
              >
                Já participo deste grupo
              </Link>
            </div>
          ) : isFull ? (
            <div className="space-y-3 text-center">
              <div className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-festive-200 bg-festive-50 px-4 py-3 text-left text-sm font-medium text-festive-800">
                <AlertCircle className="h-4 w-4 shrink-0 text-festive-700" />
                <span>O grupo já atingiu o limite máximo de participantes.</span>
              </div>
              <Link
                to={`/login?${authQuery}`}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
              >
                Já participo deste grupo
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-center text-xs font-medium text-stone-500">
                Entre ou crie sua conta para solicitar entrada neste grupo.
              </p>
              <Link
                to={`/register?${authQuery}`}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-800 px-5 py-3.5 text-sm font-bold text-white shadow-soft transition hover:bg-brand-900"
              >
                <UserPlus className="h-4 w-4 shrink-0" />
                Criar conta e continuar
              </Link>
              <Link
                to={`/login?${authQuery}`}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
              >
                <LogIn className="h-4 w-4 shrink-0" />
                Já tenho conta — Entrar
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
