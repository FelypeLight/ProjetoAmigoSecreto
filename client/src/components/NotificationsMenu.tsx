import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Check, Clock, Loader2, Users, X } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { formatDateTimeBR } from '../lib/format';
import type { PendingJoinRequest } from '../types';

export function NotificationsMenu() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState<PendingJoinRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchPendingRequests = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiRequest<{ requests: PendingJoinRequest[] }>(
        '/notifications/pending-requests'
      );
      setRequests(res.requests);
    } catch {
      // Keep UI quiet on background polling errors
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPendingRequests(true);
    const intervalId = window.setInterval(() => {
      void fetchPendingRequests(true);
    }, 30_000);
    return () => window.clearInterval(intervalId);
  }, [fetchPendingRequests]);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void fetchPendingRequests();
    }
  };

  const handleRespond = async (
    request: PendingJoinRequest,
    action: 'APPROVE' | 'REJECT'
  ) => {
    setRespondingId(request.requestId);
    try {
      const res = await apiRequest<{ message: string }>(
        `/groups/${request.groupId}/requests/${request.requestId}/respond`,
        {
          method: 'POST',
          body: { action },
        }
      );

      if (action === 'APPROVE') {
        toast.success(`${request.userName} entrou em "${request.groupName}"!`);
      } else {
        toast.info(res.message);
      }

      await fetchPendingRequests(true);
      window.dispatchEvent(
        new CustomEvent('sorteioseguro:request-responded', {
          detail: { groupId: request.groupId, action },
        })
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Não foi possível responder esta solicitação.'
      );
      await fetchPendingRequests(true);
    } finally {
      setRespondingId(null);
    }
  };

  const count = requests.length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-label={
          count > 0
            ? `Notificações (${count} solicitações pendentes)`
            : 'Notificações'
        }
        aria-expanded={open}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
      >
        <Bell className="h-4 w-4" />
        {count > 0 && (
          <span
            data-testid="notifications-badge"
            className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-festive-700 px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-[#FAF8F5]"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Solicitações de entrada pendentes"
          className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl sm:w-96"
        >
          <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-brand-700" />
              <h2 className="text-sm font-bold text-stone-900">
                Solicitações pendentes
              </h2>
              {count > 0 && (
                <span className="rounded-full bg-festive-50 px-2 py-0.5 text-[11px] font-bold text-festive-700">
                  {count}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              aria-label="Fechar notificações"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {loading && requests.length === 0 ? (
              <div className="flex items-center justify-center gap-2 px-4 py-8 text-xs font-medium text-stone-500">
                <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
                Carregando solicitações...
              </div>
            ) : requests.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-semibold text-stone-700">
                  Tudo em dia!
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Nenhuma solicitação pendente nos grupos que você administra.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-stone-100">
                {requests.map((req) => {
                  const busy = respondingId === req.requestId;
                  return (
                    <li key={req.requestId} className="space-y-3 p-4">
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-stone-900">
                              {req.userName}
                            </p>
                            <p className="truncate text-xs text-stone-500">
                              {req.userEmail}
                            </p>
                          </div>
                        </div>
                        <p className="text-xs text-stone-700">
                          Grupo:{' '}
                          <span className="font-semibold text-stone-900">
                            {req.groupName}
                          </span>
                        </p>
                        <p className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                          <Clock className="h-3 w-3" />
                          {formatDateTimeBR(req.requestedAt)}
                        </p>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRespond(req, 'APPROVE')}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Check className="h-3.5 w-3.5" />
                          )}
                          Aceitar
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRespond(req, 'REJECT')}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-festive-700 px-3 py-2 text-xs font-bold text-white transition hover:bg-festive-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <X className="h-3.5 w-3.5" />
                          )}
                          Recusar
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
