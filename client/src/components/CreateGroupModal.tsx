import { useState, type FormEvent } from 'react';
import { Calendar, DollarSign, Gift, Loader2, X } from 'lucide-react';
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-group-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 id="create-group-title" className="font-display text-xl font-bold text-stone-900">
                Novo Amigo Secreto
              </h2>
              <p className="text-sm text-stone-500">
                Configure as regras e convide os participantes.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-festive-100 bg-festive-50 px-3.5 py-2.5 text-sm font-medium text-festive-800">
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
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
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
              className="w-full resize-none rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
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
                className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
              />
            </div>
            <p className="mt-1 text-xs text-stone-500">Deixe 0 ou vazio se o valor for livre.</p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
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
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                />
              </div>
            </div>
            <div>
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
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-900 disabled:cursor-not-allowed disabled:opacity-60"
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
