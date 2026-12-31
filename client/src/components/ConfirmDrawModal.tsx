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
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-draw-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-festive-50 text-festive-700">
            <Sparkles className="h-6 w-6" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-xl p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 id="confirm-draw-title" className="mt-4 font-display text-xl font-bold text-stone-900">
          Realizar sorteio agora?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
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
            className="rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
          >
            Voltar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-festive-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-festive-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {loading ? 'Sorteando...' : 'Confirmar e Sortear'}
          </button>
        </div>
      </div>
    </div>
  );
}
