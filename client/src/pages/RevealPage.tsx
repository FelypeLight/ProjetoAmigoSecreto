import { useCallback, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  DollarSign,
  Gift,
  Heart,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { formatCurrencyBRL, formatDateBR, getInitials } from '../lib/format';
import type { MatchResponse } from '../types';

function fireFestiveConfetti() {
  const colors = ['#059669', '#be123c', '#f59e0b', '#fef3c7', '#10b981'];
  confetti({
    particleCount: 80,
    spread: 70,
    origin: { y: 0.58 },
    colors,
  });
  window.setTimeout(() => {
    confetti({
      particleCount: 45,
      angle: 60,
      spread: 55,
      origin: { x: 0.12, y: 0.65 },
      colors,
    });
    confetti({
      particleCount: 45,
      angle: 120,
      spread: 55,
      origin: { x: 0.88, y: 0.65 },
      colors,
    });
  }, 240);
}

export function RevealPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();

  const [matchData, setMatchData] = useState<MatchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleReveal = useCallback(async () => {
    if (!id || loading) return;

    if (matchData) {
      setFlipped((prev) => {
        const next = !prev;
        if (next) fireFestiveConfetti();
        return next;
      });
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await apiRequest<MatchResponse>(`/groups/${id}/my-match`);
      setMatchData(data);
      // Small delay so the browser renders the back face before rotating smoothly
      window.requestAnimationFrame(() => {
        setFlipped(true);
        fireFestiveConfetti();
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Não foi possível revelar seu Amigo Secreto.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [id, loading, matchData, toast]);

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-xl flex-col items-center justify-center py-4">
      <div className="mb-6 flex w-full items-center justify-between">
        <Link
          to={id ? `/grupos/${id}` : '/dashboard'}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 transition hover:text-brand-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar ao grupo
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          Tela privada
        </span>
      </div>

      <div className="mb-6 text-center">
        <h1 className="font-display text-3xl font-bold text-stone-900 sm:text-4xl">
          Seu Amigo Secreto
        </h1>
        <p className="mt-2 text-sm text-stone-600">
          {flipped
            ? 'Guarde segredo até o dia da revelação!'
            : 'Certifique-se de que ninguém está olhando sua tela antes de tocar no cartão.'}
        </p>
      </div>

      {error && (
        <div className="mb-5 w-full rounded-2xl border border-festive-100 bg-festive-50 px-4 py-3 text-center text-sm font-medium text-festive-800">
          {error}
        </div>
      )}

      {/* 3D Flip Card */}
      <div className="perspective-1200 w-full max-w-md">
        <button
          type="button"
          onClick={handleReveal}
          disabled={loading}
          className={`transform-style-3d relative h-[430px] w-full cursor-pointer rounded-[2rem] text-left transition-transform duration-700 [transition-timing-function:cubic-bezier(0.34,1.3,0.64,1)] focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500/30 ${
            flipped ? 'rotate-y-180' : ''
          }`}
          aria-label={
            flipped
              ? 'Virar cartão para esconder o nome'
              : 'Revelar meu Amigo Secreto'
          }
        >
          {/* FRONT: Sealed Gift Card */}
          <div className="backface-hidden absolute inset-0 flex flex-col items-center justify-between overflow-hidden rounded-[2rem] border border-brand-800 bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950 p-8 text-center text-white shadow-2xl">
            <div
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber-300/15 blur-2xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-festive-500/20 blur-2xl"
              aria-hidden="true"
            />

            <div className="relative flex w-full items-center justify-between text-xs font-semibold uppercase tracking-[0.14em] text-brand-200">
              <span>SorteioSeguro</span>
              <Sparkles className="h-4 w-4 text-amber-300" />
            </div>

            <div className="relative flex flex-col items-center">
              <div className="animate-float-slow flex h-24 w-24 items-center justify-center rounded-3xl bg-white/15 text-amber-300 shadow-inner ring-1 ring-white/25 backdrop-blur-sm">
                {loading ? (
                  <Loader2 className="h-11 w-11 animate-spin" />
                ) : (
                  <Gift className="h-12 w-12" strokeWidth={1.8} />
                )}
              </div>
              <h2 className="mt-6 font-display text-2xl font-bold">
                {loading ? 'Abrindo envelope...' : 'Toque para revelar'}
              </h2>
              <p className="mt-2 max-w-[260px] text-sm text-brand-100/90">
                Seu par sorteado será exibido apenas aqui e ficará marcado como
                visualizado.
              </p>
            </div>

            <div className="relative inline-flex items-center gap-2 rounded-full bg-amber-400 px-5 py-2.5 text-sm font-extrabold text-brand-950 shadow-lg">
              <Sparkles className="h-4 w-4" />
              {loading ? 'Aguarde...' : 'Virar Cartão'}
            </div>
          </div>

          {/* BACK: Revealed Friend */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[2rem] border-2 border-amber-300 bg-white p-7 text-center shadow-2xl">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-brand-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Visualização confirmada
              </span>
              <span className="truncate pl-2 text-stone-500">
                {matchData?.group.name ?? ''}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-festive-600 to-festive-800 font-display text-2xl font-bold text-white shadow-lg">
                {matchData ? getInitials(matchData.match.name) : '?'}
              </span>
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-festive-700">
                Você tirou
              </p>
              <h2 className="mt-1 font-display text-3xl font-bold leading-tight text-stone-900">
                {matchData?.match.name ?? '—'}
              </h2>

              <div className="mt-5 w-full rounded-2xl border border-stone-200 bg-stone-50 p-4 text-left">
                <div className="flex items-center gap-1.5 text-xs font-bold text-stone-700">
                  <Heart className="h-3.5 w-3.5 text-festive-600" />
                  Dicas de presente
                </div>
                <p className="mt-1.5 max-h-20 overflow-y-auto text-sm leading-snug text-stone-600">
                  {matchData?.match.wishlist
                    ? matchData.match.wishlist
                    : 'Essa pessoa ainda não preencheu dicas de presente.'}
                </p>
              </div>
            </div>

            {matchData && (
              <div className="grid grid-cols-2 gap-2 border-t border-stone-100 pt-4 text-xs text-stone-600">
                <div className="flex items-center justify-center gap-1.5">
                  <DollarSign className="h-3.5 w-3.5 text-brand-700" />
                  <span className="font-semibold">
                    {formatCurrencyBRL(matchData.group.suggestedValue)}
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-amber-600" />
                  <span className="font-semibold">
                    {formatDateBR(matchData.group.revealDate)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </button>
      </div>

      {flipped && (
        <button
          type="button"
          onClick={() => setFlipped(false)}
          className="mt-6 inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 shadow-sm transition hover:bg-stone-50"
        >
          <RotateCcw className="h-4 w-4" />
          Esconder nome novamente
        </button>
      )}
    </div>
  );
}
