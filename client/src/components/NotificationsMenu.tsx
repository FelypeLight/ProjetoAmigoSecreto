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
        className="relative inline-flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 focus:outline-none focus:ring-2 focus:ring-brand-500/40"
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
          className="fixed inset-x-4 top-16 z-50 mt-2 flex max-h-[calc(100dvh-5.5rem)] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-[28rem] sm:w-96"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-100 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-brand-700" />
              <h2 className="truncate text-sm font-bold text-stone-900">
                Solicitações pendentes
              </h2>
              {count > 0 && (
                <span className="shrink-0 rounded-full bg-festive-50 px-2 py-0.5 text-[11px] font-bold text-festive-700">
                  {count}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="-mr-2 inline-flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              aria-label="Fechar notificações"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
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
                          <div className="min-w-0 flex-1">
                            <p className="overflow-wrap-anywhere truncate text-sm font-bold text-stone-900">
                              {req.userName}
                            </p>
                            <p className="overflow-wrap-anywhere truncate text-xs text-stone-500">
                              {req.userEmail}
                            </p>
                          </div>
                        </div>
                        <p className="overflow-wrap-anywhere text-xs text-stone-700">
                          Grupo:{' '}
                          <span className="font-semibold text-stone-900">
                            {req.groupName}
                          </span>
                        </p>
                        <p className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                          <Clock className="h-3 w-3 shrink-0" />
                          {formatDateTimeBR(req.requestedAt)}
                        </p>
                      </div>

                      <div className="flex flex-col gap-2 min-[360px]:flex-row">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRespond(req, 'APPROVE')}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60 sm:text-xs"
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
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-festive-700 px-3 py-2.5 text-sm font-bold text-white transition hover:bg-festive-800 disabled:cursor-not-allowed disabled:opacity-60 sm:text-xs"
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
