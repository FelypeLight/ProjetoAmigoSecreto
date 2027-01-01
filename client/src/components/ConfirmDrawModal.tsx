import { Loader2, Lock, ShieldCheck, Sparkles, X } from 'lucide-react';

interface ConfirmDrawModalProps {
  open: boolean;
  groupName: string;
  memberCount: number;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDrawModal({
  open,
  groupName,
  memberCount,
  loading,
  onCancel,
  onConfirm,
}: ConfirmDrawModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-2 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-draw-title"
    >
      <div className="max-h-[90dvh] w-[95vw] max-w-lg overflow-y-auto rounded-3xl bg-white p-4 shadow-2xl sm:p-6 lg:p-7">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-festive-50 text-festive-700">
            <Sparkles className="h-6 w-6" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="-mr-1 -mt-1 flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 id="confirm-draw-title" className="mt-4 font-display text-xl font-bold text-stone-900">
          Realizar sorteio agora?
        </h2>
        <p className="overflow-wrap-anywhere mt-2 text-sm leading-relaxed text-stone-600">
          O grupo <strong>{groupName}</strong> possui{' '}
          <strong>{memberCount} participantes</strong>. Ao confirmar:
        </p>

        <ul className="mt-4 space-y-2.5 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-700">
          <li className="flex items-start gap-2.5">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>O grupo será <strong>trancado</strong> (não será possível adicionar ou remover pessoas).</span>
          </li>
          <li className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
            <span>Ninguém tira a si mesmo e <strong>nem você (Admin)</strong> poderá ver os pares sorteados.</span>
          </li>
        </ul>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 sm:w-auto"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-festive-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-festive-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Sorteando...' : 'Confirmar e Sortear'}
          </button>
        </div>
      </div>
    </div>
  );
}
