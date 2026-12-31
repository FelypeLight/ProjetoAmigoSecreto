import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  Gift,
  Plus,
  Sparkles,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CreateGroupModal } from '../components/CreateGroupModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import { formatCurrencyBRL, formatDateBR } from '../lib/format';
import type { GroupSummary } from '../types';

function GroupCard({ group }: { group: GroupSummary }) {
  return (
    <Link
      to={`/grupos/${group.id}`}
      className="group flex flex-col justify-between rounded-3xl border border-stone-200/80 bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {group.isAdmin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200/80">
                <Crown className="h-3 w-3" />
                Admin
              </span>
            )}
            {group.isDrawn ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800 ring-1 ring-brand-200/80">
                <Sparkles className="h-3 w-3" />
                Sorteado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">
                <Clock className="h-3 w-3" />
                Aguardando
              </span>
            )}
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-brand-700" />
        </div>

        <h3 className="mt-3.5 text-lg font-bold leading-snug text-stone-900 group-hover:text-brand-900">
          {group.name}
        </h3>
        {group.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-stone-500">
            {group.description}
          </p>
        ) : (
          <p className="mt-1 text-sm italic text-stone-400">
            Sem descrição adicional.
          </p>
        )}
      </div>

      <div className="mt-5 space-y-3 border-t border-stone-100 pt-4">
        <div className="grid grid-cols-2 gap-2 text-xs text-stone-600">
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-brand-700" />
            <span>
              <strong>{group.memberCount}</strong>{' '}
              {group.memberCount === 1 ? 'participante' : 'participantes'}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Gift className="h-3.5 w-3.5 text-festive-600" />
            <span className="truncate font-semibold text-stone-700">
              {formatCurrencyBRL(group.suggestedValue)}
            </span>
          </div>
          <div className="col-span-2 flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-amber-600" />
            <span>
              Sorteio {formatDateBR(group.drawDate)} · Revelação{' '}
              {formatDateBR(group.revealDate)}
            </span>
          </div>
        </div>

        {group.isDrawn && (
          <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-2 text-xs font-semibold">
            {group.myHasViewedDraw ? (
              <span className="inline-flex items-center gap-1.5 text-brand-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Você já revelou seu par
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-festive-700">
                <Gift className="h-3.5 w-3.5" />
                Pronto para revelar!
              </span>
            )}
            <span className="text-stone-500">
              {group.viewedCount}/{group.memberCount} viram
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [adminGroups, setAdminGroups] = useState<GroupSummary[]>([]);
  const [memberGroups, setMemberGroups] = useState<GroupSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const loadGroups = useCallback(async () => {
    try {
      const res = await apiRequest<{
        adminGroups: GroupSummary[];
        memberGroups: GroupSummary[];
      }>('/groups');
      setAdminGroups(res.adminGroups);
      setMemberGroups(res.memberGroups);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Erro ao carregar seus grupos.'
      );
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    const onRequestResponded = (event: Event) => {
      const customEvent = event as CustomEvent<{ action?: string }>;
      if (customEvent.detail?.action === 'APPROVE') {
        void loadGroups();
      }
    };
    window.addEventListener('sorteioseguro:request-responded', onRequestResponded);
    return () => {
      window.removeEventListener('sorteioseguro:request-responded', onRequestResponded);
    };
  }, [loadGroups]);

  const totalGroups = adminGroups.length + memberGroups.length;
  const pendingReveals = [...adminGroups, ...memberGroups].filter(
    (g) => g.isDrawn && !g.myHasViewedDraw
  ).length;

  const firstName = user?.name.split(' ')[0] ?? 'Amigo';

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">
            Painel de Grupos
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-stone-900">
            Olá, {firstName}!
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Gerencie seus sorteios e acompanhe quem já revelou o Amigo Secreto.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-800 px-5 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-brand-900"
        >
          <Plus className="h-4 w-4" />
          Criar Novo Grupo
        </button>
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-stone-500">Seus grupos</p>
          <p className="mt-1 text-2xl font-extrabold text-stone-900">
            {loading ? '—' : totalGroups}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-stone-500">Administrados</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-700">
            {loading ? '—' : adminGroups.length}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-stone-500">Para revelar</p>
          <p className="mt-1 text-2xl font-extrabold text-festive-700">
            {loading ? '—' : pendingReveals}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-48 animate-pulse rounded-3xl border border-stone-200/60 bg-white/70 p-6"
            />
          ))}
        </div>
      ) : totalGroups === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center shadow-soft">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <Gift className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-xl font-bold text-stone-900">
            Nenhum grupo por aqui ainda
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-stone-500">
            Crie seu primeiro Amigo Secreto agora mesmo e compartilhe o link de
            convite com sua família, amigos ou equipe.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-brand-800 px-5 py-3 text-sm font-bold text-white shadow-soft transition hover:bg-brand-900"
          >
            <Plus className="h-4 w-4" />
            Criar meu primeiro grupo
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-600" />
              <h2 className="text-lg font-bold text-stone-900">
                Grupos que administro
              </h2>
              <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-semibold text-stone-700">
                {adminGroups.length}
              </span>
            </div>

            {adminGroups.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white/80 p-6 text-sm text-stone-500">
                Você ainda não criou nenhum grupo. Que tal organizar um hoje?
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {adminGroups.map((group) => (
                  <GroupCard key={group.id} group={group} />
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-brand-700" />
              <h2 className="text-lg font-bold text-stone-900">
                Grupos que participo
              </h2>
              <span className="rounded-full bg-stone-200/70 px-2 py-0.5 text-xs font-semibold text-stone-700">
                {memberGroups.length}
              </span>
            </div>

            {memberGroups.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white/80 p-6 text-sm text-stone-500">
                Quando alguém enviar um link de convite e você entrar, o grupo
                aparecerá aqui.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {memberGroups.map((group) => (
                  <GroupCard key={group.id} group={group} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <CreateGroupModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(group) => {
          setCreateOpen(false);
          navigate(`/grupos/${group.id}`);
        }}
      />
    </div>
  );
}
