import { useState, type FormEvent } from 'react';
import { Calendar, DollarSign, Eye, EyeOff, Gift, Loader2, Users, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { parseBRLToCents } from '../lib/format';
import type { GroupSummary } from '../types';

interface CreateGroupModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (group: GroupSummary) => void;
}

function getDefaultDates() {
  const draw = new Date();
  draw.setDate(draw.getDate() + 7);
  const reveal = new Date();
  reveal.setDate(reveal.getDate() + 21);
  return {
    drawDate: draw.toISOString().slice(0, 10),
    revealDate: reveal.toISOString().slice(0, 10),
  };
}

export function CreateGroupModal({ open, onClose, onCreated }: CreateGroupModalProps) {
  const defaults = getDefaultDates();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [valueInput, setValueInput] = useState('100,00');
  const [drawDate, setDrawDate] = useState(defaults.drawDate);
  const [revealDate, setRevealDate] = useState(defaults.revealDate);
  const [maxParticipantsInput, setMaxParticipantsInput] = useState('');
  const [allowViewOthersWishlist, setAllowViewOthersWishlist] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const toast = useToast();

  if (!open) return null;

  const resetForm = () => {
    const nextDefaults = getDefaultDates();
    setName('');
    setDescription('');
    setValueInput('100,00');
    setDrawDate(nextDefaults.drawDate);
    setRevealDate(nextDefaults.revealDate);
    setMaxParticipantsInput('');
    setAllowViewOthersWishlist(false);
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (name.trim().length < 3) {
      setFormError('Informe um nome para o grupo com pelo menos 3 caracteres.');
      return;
    }

    if (revealDate < drawDate) {
      setFormError('A data da revelação deve ser igual ou posterior à data do sorteio.');
      return;
    }

    let maxParticipants: number | null = null;
    if (maxParticipantsInput.trim() !== '') {
      const parsedMax = Number(maxParticipantsInput.trim());
      if (!Number.isInteger(parsedMax) || parsedMax < 3) {
        setFormError('O limite de participantes deve ser um número inteiro maior ou igual a 3.');
        return;
      }
      if (parsedMax > 10_000) {
        setFormError('O limite de participantes pode ser no máximo 10.000.');
        return;
      }
      maxParticipants = parsedMax;
    }

    const suggestedValue = parseBRLToCents(valueInput);
    setSubmitting(true);

    try {
      const res = await apiRequest<{ group: GroupSummary }>('/groups', {
        method: 'POST',
        body: {
          name: name.trim(),
          description: description.trim(),
          suggestedValue,
          drawDate,
          revealDate,
          maxParticipants,
          allowViewOthersWishlist,
        },
      });
      toast.success(`Grupo "${res.group.name}" criado! Agora compartilhe o convite.`);
      resetForm();
      onCreated(res.group);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao criar grupo.';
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
      aria-labelledby="create-group-title"
    >
      <div className="max-h-[90dvh] w-[95vw] max-w-lg overflow-y-auto rounded-3xl bg-white p-4 shadow-2xl sm:p-6 lg:p-7">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <Gift className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 id="create-group-title" className="font-display text-lg font-bold text-stone-900 sm:text-xl">
                Novo Amigo Secreto
              </h2>
              <p className="text-xs text-stone-500 sm:text-sm">
                Configure as regras e convide os participantes.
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
          {formError && (
            <div className="overflow-wrap-anywhere rounded-xl border border-festive-100 bg-festive-50 px-3.5 py-2.5 text-sm font-medium text-festive-800">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="group-name" className="mb-1.5 block text-sm font-semibold text-stone-700">
              Nome do grupo *
            </label>
            <input
              id="group-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Natal da Família Silva 2026"
              className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="group-desc" className="mb-1.5 block text-sm font-semibold text-stone-700">
              Descrição / Regras
            </label>
            <textarea
              id="group-desc"
              rows={3}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Presente criativo, sem vale-presente. A troca será na ceia!"
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="group-value" className="mb-1.5 block text-sm font-semibold text-stone-700">
              Valor sugerido do presente (R$)
            </label>
            <div className="relative">
              <DollarSign className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="group-value"
                type="text"
                inputMode="decimal"
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                placeholder="100,00"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
              />
            </div>
            <p className="mt-1 text-xs text-stone-500">Deixe 0 ou vazio se o valor for livre.</p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            <div className="min-w-0">
              <label htmlFor="draw-date" className="mb-1.5 block text-sm font-semibold text-stone-700">
                Data do sorteio *
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="draw-date"
                  type="date"
                  required
                  value={drawDate}
                  onChange={(e) => setDrawDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-base text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
                />
              </div>
            </div>
            <div className="min-w-0">
              <label htmlFor="reveal-date" className="mb-1.5 block text-sm font-semibold text-stone-700">
                Data da revelação *
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="reveal-date"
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
            <label htmlFor="group-max-participants" className="mb-1.5 block text-sm font-semibold text-stone-700">
              Limite de participantes
            </label>
            <div className="relative">
              <Users className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="group-max-participants"
                type="number"
                min={3}
                max={10000}
                step={1}
                inputMode="numeric"
                value={maxParticipantsInput}
                onChange={(e) => setMaxParticipantsInput(e.target.value)}
                placeholder="Ex.: 10 (opcional)"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3.5 text-base text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 sm:text-sm"
              />
            </div>
            <p className="mt-1 text-xs text-stone-500">
              Mínimo de 3 participantes. Deixe vazio se não houver limite.
            </p>
          </div>

          <fieldset className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5">
            <legend className="px-1 text-sm font-semibold text-stone-700">
              Visualizar presentes que outros participantes pediram
            </legend>
            <p className="mb-3 text-xs text-stone-500">
              Quem tirar alguém no sorteio sempre verá a lista de desejos do seu amigo secreto.
            </p>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Visualizar presentes que outros participantes pediram">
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
              {submitting ? 'Criando...' : 'Criar Grupo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
