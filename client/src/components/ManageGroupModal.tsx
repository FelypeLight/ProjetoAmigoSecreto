import { useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  DollarSign,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Settings2,
  Users,
  X,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { formatCentsToInput, parseBRLToCents } from '../lib/format';
import type { GroupDetail } from '../types';

interface ManageGroupModalProps {
  open: boolean;
  group: GroupDetail;
  onClose: () => void;
  onUpdated: () => void | Promise<void>;
}

export function ManageGroupModal({
  open,
  group,
  onClose,
  onUpdated,
}: ManageGroupModalProps) {
  const toast = useToast();

  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description);
  const [valueInput, setValueInput] = useState(formatCentsToInput(group.suggestedValue));
  const [drawDate, setDrawDate] = useState(group.drawDate);
  const [revealDate, setRevealDate] = useState(group.revealDate);
  const [maxParticipantsInput, setMaxParticipantsInput] = useState(
    group.maxParticipants !== null ? String(group.maxParticipants) : ''
  );
  const [allowViewOthersWishlist, setAllowViewOthersWishlist] = useState(
    group.allowViewOthersWishlist
  );
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(group.name);
    setDescription(group.description);
    setValueInput(formatCentsToInput(group.suggestedValue));
    setDrawDate(group.drawDate);
    setRevealDate(group.revealDate);
    setMaxParticipantsInput(
      group.maxParticipants !== null ? String(group.maxParticipants) : ''
    );
    setAllowViewOthersWishlist(group.allowViewOthersWishlist);
    setFormError(null);
  }, [open, group]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (name.trim().length < 3) {
      setFormError('Informe um nome para o grupo com pelo menos 3 caracteres.');
      return;
    }

    const effectiveDrawDate = group.isDrawn ? group.drawDate : drawDate;
    if (revealDate < effectiveDrawDate) {
      setFormError('A data da revelação deve ser igual ou posterior à data do sorteio.');
      return;
    }

    let nextMaxParticipants: number | null = group.maxParticipants;
    if (!group.isDrawn) {
      if (maxParticipantsInput.trim() === '') {
        nextMaxParticipants = null;
      } else {
        const parsedMax = Number(maxParticipantsInput.trim());
        if (!Number.isInteger(parsedMax) || parsedMax < 3) {
          setFormError('O limite de participantes deve ser um número inteiro maior ou igual a 3.');
          return;
        }
        if (parsedMax > 10_000) {
          setFormError('O limite de participantes pode ser no máximo 10.000.');
          return;
        }
        if (parsedMax < group.memberCount) {
          setFormError(
            `O limite não pode ser menor que o número atual de participantes (${group.memberCount}).`
          );
          return;
        }
        nextMaxParticipants = parsedMax;
      }
    }

    const suggestedValue = parseBRLToCents(valueInput);
    const body: Record<string, unknown> = {
      name: name.trim(),
      description: description.trim(),
      suggestedValue,
      revealDate,
      allowViewOthersWishlist,
    };

    if (!group.isDrawn) {
      body.drawDate = drawDate;
      body.maxParticipants = nextMaxParticipants;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>(`/groups/${group.id}`, {
        method: 'PATCH',
        body,
      });
      toast.success(res.message);
      await onUpdated();
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao atualizar grupo.';
      setFormError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-2 backdrop-blur-[2px] sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-group-title"
    >
      <div className="w-[95vw] max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl bg-white p-4 shadow-2xl sm:p-6 lg:p-7">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <Settings2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="manage-group-title"
                className="font-display text-lg font-bold text-stone-900 sm:text-xl"
              >
                Gerenciar Grupo
              </h2>
              <p className="text-xs text-stone-500 sm:text-sm">
                Atualize as informações e regras do Amigo Secreto.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 -mt-1 flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {group.isDrawn && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                O sorteio já foi realizado. A data do sorteio e o limite de participantes
                estão bloqueados para preservar a integridade do grupo.
              </span>
            </div>
          )}

          {formError && (
            <div className="overflow-wrap-anywhere rounded-xl border border-festive-100 bg-festive-50 px-3.5 py-2.5 text-sm font-medium text-festive-800">
              {formError}
            </div>
          )}

          <div>
            <label
              htmlFor="manage-group-name"
              className="mb-1.5 block text-sm font-semibold text-stone-700"
            >
              Nome do grupo *
            </label>
            <input
              id="manage-group-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="manage-group-desc"
              className="mb-1.5 block text-sm font-semibold text-stone-700"
            >
              Descrição / Regras
            </label>
            <textarea
              id="manage-group-desc"
              rows={3}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="manage-group-value"
              className="mb-1.5 block text-sm font-semibold text-stone-700"
            >
              Valor sugerido do presente (R$)
            </label>
            <div className="relative">
              <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="manage-group-value"
                type="text"
                inputMode="decimal"
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                placeholder="100,00"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            <div className="min-w-0">
              <label
                htmlFor="manage-draw-date"
                className="mb-1.5 block text-sm font-semibold text-stone-700"
              >
                Data do sorteio *
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="manage-draw-date"
                  type="date"
                  required
                  disabled={group.isDrawn}
                  value={drawDate}
                  onChange={(e) => setDrawDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-base text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500 sm:text-sm"
                />
              </div>
            </div>
            <div className="min-w-0">
              <label
                htmlFor="manage-reveal-date"
                className="mb-1.5 block text-sm font-semibold text-stone-700"
              >
                Data da revelação *
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="manage-reveal-date"
                  type="date"
                  required
                  value={revealDate}
                  onChange={(e) => setRevealDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-base text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="manage-max-participants"
              className="mb-1.5 block text-sm font-semibold text-stone-700"
            >
              Limite de participantes
            </label>
            <div className="relative">
              <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="manage-max-participants"
                type="number"
                min={Math.max(3, group.memberCount)}
                max={10000}
                step={1}
                inputMode="numeric"
                disabled={group.isDrawn}
                value={maxParticipantsInput}
                onChange={(e) => setMaxParticipantsInput(e.target.value)}
                placeholder="Sem limite"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-500 sm:text-sm"
              />
            </div>
            <p className="mt-1 text-xs text-stone-500">
              {group.isDrawn
                ? 'Bloqueado após o sorteio.'
                : `Atual: ${group.memberCount} ${group.memberCount === 1 ? 'membro aprovado' : 'membros aprovados'}. Deixe vazio para sem limite.`}
            </p>
          </div>

          <fieldset className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5">
            <legend className="px-1 text-sm font-semibold text-stone-700">
              Visualizar presentes que outros participantes pediram
            </legend>
            <p className="mb-3 text-xs text-stone-500">
              Quem tirar alguém no sorteio sempre verá a lista de desejos do seu amigo secreto.
            </p>
            <div
              className="grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label="Visualizar presentes que outros participantes pediram"
            >
              <button
                type="button"
                role="radio"
                aria-checked={!allowViewOthersWishlist}
                onClick={() => setAllowViewOthersWishlist(false)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  !allowViewOthersWishlist
                    ? 'border-brand-700 bg-brand-800 text-white shadow-sm'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                }`}
              >
                <EyeOff className="h-4 w-4 shrink-0" />
                Não
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={allowViewOthersWishlist}
                onClick={() => setAllowViewOthersWishlist(true)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                  allowViewOthersWishlist
                    ? 'border-brand-700 bg-brand-800 text-white shadow-sm'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                }`}
              >
                <Eye className="h-4 w-4 shrink-0" />
                Sim
              </button>
            </div>
          </fieldset>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 sm:w-auto"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-900 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {submitting ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
