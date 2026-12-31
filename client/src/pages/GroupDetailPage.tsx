import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  DollarSign,
  Gift,
  Heart,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmDrawModal } from '../components/ConfirmDrawModal';
import { LoadingScreen } from '../components/LoadingScreen';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../lib/api';
import {
  buildInviteUrl,
  formatCurrencyBRL,
  formatDateBR,
  getInitials,
} from '../lib/format';
import type { GroupDetail, GroupMember } from '../types';

export function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();

  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);
  const [confirmDrawOpen, setConfirmDrawOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);

  const [wishlist, setWishlist] = useState('');
  const [savingWishlist, setSavingWishlist] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const fetchGroup = useCallback(async () => {
    if (!id) return;
    try {
      const res = await apiRequest<{ group: GroupDetail; members: GroupMember[] }>(
        `/groups/${id}`
      );
      setGroup(res.group);
      setMembers(res.members);
      setWishlist(res.group.myWishlist ?? '');
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível carregar o grupo.'
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchGroup();
  }, [fetchGroup]);

  useEffect(() => {
    const onRequestResponded = (event: Event) => {
      const customEvent = event as CustomEvent<{ groupId?: string; action?: string }>;
      if (customEvent.detail?.groupId === id && customEvent.detail?.action === 'APPROVE') {
        void fetchGroup();
      }
    };
    window.addEventListener('sorteioseguro:request-responded', onRequestResponded);
    return () => {
      window.removeEventListener('sorteioseguro:request-responded', onRequestResponded);
    };
  }, [id, fetchGroup]);

  const handleCopyInvite = async () => {
    if (!group || !user || group.adminId !== user.id || !group.inviteToken) return;
    const url = buildInviteUrl(group.inviteToken);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success('Link de convite copiado!');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      toast.error('Não foi possível copiar automaticamente. Selecione e copie o link.');
    }
  };

  const handleRunDraw = async () => {
    if (!group) return;
    setDrawing(true);
    try {
      const res = await apiRequest<{ message: string }>(`/groups/${group.id}/draw`, {
        method: 'POST',
      });
      toast.success(res.message);
      setConfirmDrawOpen(false);
      await fetchGroup();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Não foi possível realizar o sorteio.'
      );
    } finally {
      setDrawing(false);
    }
  };

  const handleSaveWishlist = async (e: FormEvent) => {
    e.preventDefault();
    if (!group) return;
    setSavingWishlist(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/groups/${group.id}/wishlist`,
        {
          method: 'PATCH',
          body: { wishlist: wishlist.trim() },
        }
      );
      toast.success(res.message);
      await fetchGroup();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Erro ao salvar suas dicas de presente.'
      );
    } finally {
      setSavingWishlist(false);
    }
  };

  const handleSendInviteEmail = async (e: FormEvent) => {
    e.preventDefault();
    if (!group || !inviteEmail.trim()) return;
    setSendingEmail(true);
    try {
      const res = await apiRequest<{
        result: { previewMessage: string; provider: string };
      }>(`/groups/${group.id}/invite-email`, {
        method: 'POST',
        body: { email: inviteEmail.trim() },
      });
      toast.success(res.result.previewMessage);
      setInviteEmail('');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Não foi possível enviar o convite.'
      );
    } finally {
      setSendingEmail(false);
    }
  };

  const handleRemoveMember = async (member: GroupMember) => {
    if (!group) return;
    if (!window.confirm(`Remover "${member.name}" do grupo?`)) return;
    setRemovingId(member.id);
    try {
      await apiRequest(`/groups/${group.id}/members/${member.id}`, {
        method: 'DELETE',
      });
      toast.success(`${member.name} foi removido(a) do grupo.`);
      await fetchGroup();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Erro ao remover participante.'
      );
    } finally {
      setRemovingId(null);
    }
  };

  if (loading) {
    return <LoadingScreen message="Carregando detalhes do grupo..." />;
  }

  if (error || !group) {
    return (
      <div className="mx-auto max-w-md py-12 text-center">
        <div className="rounded-3xl border border-stone-200 bg-white p-8 shadow-card">
          <h1 className="font-display text-2xl font-bold text-stone-900">
            Ops! Algo deu errado
          </h1>
          <p className="mt-2 text-sm text-stone-600">
            {error ?? 'Grupo não encontrado.'}
          </p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao painel
          </Link>
        </div>
      </div>
    );
  }

  const isGroupAdmin = Boolean(user && group.adminId === user.id);
  const inviteUrl =
    isGroupAdmin && group.inviteToken ? buildInviteUrl(group.inviteToken) : '';
  const whatsappText = inviteUrl
    ? encodeURIComponent(
        `🎁 Você foi convidado para o nosso Amigo Secreto "${group.name}" no SorteioSeguro! Entre por aqui: ${inviteUrl}`
      )
    : '';
  const canDraw = isGroupAdmin && !group.isDrawn && group.memberCount >= group.minParticipants;
  const progressPct = Math.min(100, Math.round((group.memberCount / group.minParticipants) * 100));

  return (
    <div className="space-y-6">
      {/* Back navigation */}
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 transition hover:text-brand-800"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar aos meus grupos
      </Link>

      {/* Group Header Card */}
      <section className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-card sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          {group.isDrawn ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-800 ring-1 ring-brand-200">
              <Lock className="h-3.5 w-3.5" />
              Sorteado e trancado
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
              <Clock className="h-3.5 w-3.5" />
              Aguardando sorteio
            </span>
          )}
          {group.isAdmin && (
            <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">
              <Crown className="h-3.5 w-3.5 text-amber-600" />
              Você é o Admin
            </span>
          )}
        </div>

        <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
          {group.name}
        </h1>
        {group.description && (
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-stone-600">
            {group.description}
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-stone-100 bg-stone-50/80 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
              <DollarSign className="h-3.5 w-3.5 text-brand-700" />
              Valor sugerido
            </div>
            <p className="mt-1 text-sm font-bold text-stone-900">
              {formatCurrencyBRL(group.suggestedValue)}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-100 bg-stone-50/80 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
              <Calendar className="h-3.5 w-3.5 text-amber-600" />
              Sorteio
            </div>
            <p className="mt-1 text-sm font-bold text-stone-900">
              {formatDateBR(group.drawDate)}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-100 bg-stone-50/80 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
              <Calendar className="h-3.5 w-3.5 text-festive-600" />
              Revelação
            </div>
            <p className="mt-1 text-sm font-bold text-stone-900">
              {formatDateBR(group.revealDate)}
            </p>
          </div>
          <div className="rounded-2xl border border-stone-100 bg-stone-50/80 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
              <Users className="h-3.5 w-3.5 text-brand-700" />
              Participantes
            </div>
            <p className="mt-1 text-sm font-bold text-stone-900">
              {group.memberCount}{' '}
              {group.isDrawn ? `(${group.viewedCount} viram)` : ''}
            </p>
          </div>
        </div>
      </section>

      {/* Post-draw Reveal Call-to-Action */}
      {group.isDrawn && (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950 p-6 text-white shadow-card sm:p-8">
          <div
            className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-amber-300/15 blur-2xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-amber-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Sigilo total ativado</span>
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold">
                O sorteio foi realizado!
              </h2>
              <p className="mt-1.5 text-sm text-brand-100">
                {group.myHasViewedDraw
                  ? 'Você já visualizou seu Amigo Secreto. Clique abaixo sempre que quiser rever o nome e as dicas de presente.'
                  : 'Chegou a hora! Abra seu cartão secreto para descobrir quem você tirou.'}
              </p>
            </div>
            <Link
              to={`/grupos/${group.id}/revelar`}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 text-sm font-extrabold text-brand-950 shadow-lg transition hover:bg-amber-300 sm:w-auto"
            >
              <Gift className="h-5 w-5" />
              {group.myHasViewedDraw
                ? 'Ver meu Amigo Secreto'
                : 'Revelar meu Amigo Secreto'}
            </Link>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Column: Participants */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-stone-900">
                  <Users className="h-5 w-5 text-brand-700" />
                  Participantes ({members.length})
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  {group.isDrawn
                    ? 'Acompanhamento de leitura (sem revelar quem tirou quem).'
                    : 'Todos os membros que entraram pelo link de convite.'}
                </p>
              </div>
              {group.isDrawn && (
                <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-800">
                  {group.viewedCount}/{members.length} visualizaram
                </span>
              )}
            </div>

            <ul className="mt-5 divide-y divide-stone-100">
              {members.map((member) => (
                <li
                  key={member.id}
                  className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-xs font-bold ${
                        member.isMe
                          ? 'bg-brand-800 text-amber-200'
                          : 'bg-stone-100 text-stone-700'
                      }`}
                    >
                      {getInitials(member.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-stone-900">
                          {member.name}
                        </span>
                        {member.isMe && (
                          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-800">
                            Você
                          </span>
                        )}
                        {member.isAdmin && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            <Crown className="h-2.5 w-2.5" />
                            Admin
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-stone-500">
                        {member.wishlist
                          ? `Dicas de presente cadastradas`
                          : 'Sem dicas de presente ainda'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    {group.isDrawn ? (
                      member.hasViewedDraw ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Já visualizou
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                          <Clock className="h-3.5 w-3.5" />
                          Pendente
                        </span>
                      )
                    ) : (
                      group.isAdmin &&
                      !member.isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(member)}
                          disabled={removingId === member.id}
                          className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-500 transition hover:border-festive-200 hover:bg-festive-50 hover:text-festive-700 disabled:opacity-50"
                          title="Remover participante"
                        >
                          {removingId === member.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          Remover
                        </button>
                      )
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Own Wishlist Card */}
          <section className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-soft">
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-festive-600" />
              <h2 className="text-lg font-bold text-stone-900">
                Suas dicas de presente
              </h2>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              Quem tirar você verá estas sugestões na hora de revelar o sorteio.
            </p>
            <form onSubmit={handleSaveWishlist} className="mt-4 space-y-3">
              <textarea
                rows={3}
                maxLength={500}
                value={wishlist}
                onChange={(e) => setWishlist(e.target.value)}
                placeholder="Ex.: Gosto de café especial, livros de mistério, camiseta tamanho M, cor verde..."
                className="w-full resize-none rounded-2xl border border-stone-300 bg-stone-50/50 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-stone-400">
                  {wishlist.length}/500 caracteres
                </span>
                <button
                  type="submit"
                  disabled={savingWishlist}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-bold text-white transition hover:bg-stone-800 disabled:opacity-60"
                >
                  {savingWishlist && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Salvar dicas
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Sidebar Column: Draw Control & Invites */}
        <div className="space-y-6">
          {/* Admin Draw Panel */}
          {!group.isDrawn && group.isAdmin && (
            <section className="rounded-3xl border border-festive-100 bg-white p-6 shadow-soft">
              <div className="flex items-center gap-2 text-festive-700">
                <Sparkles className="h-5 w-5" />
                <h2 className="text-base font-bold text-stone-900">
                  Realizar Sorteio
                </h2>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                É necessário ter pelo menos{' '}
                <strong>{group.minParticipants} participantes</strong>. Após o
                sorteio, o grupo fica trancado automaticamente.
              </p>

              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                  <span className="text-stone-600">Mínimo para sortear</span>
                  <span
                    className={
                      canDraw ? 'text-brand-700' : 'text-amber-700'
                    }
                  >
                    {Math.min(group.memberCount, group.minParticipants)}/
                    {group.minParticipants}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      canDraw ? 'bg-brand-600' : 'bg-amber-400'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={!canDraw}
                onClick={() => setConfirmDrawOpen(true)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-festive-700 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-festive-800 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500"
              >
                <Sparkles className="h-4 w-4" />
                Realizar Sorteio
              </button>

              {!canDraw && (
                <p className="mt-2.5 text-center text-xs text-stone-500">
                  Convide mais{' '}
                  <strong>{group.minParticipants - group.memberCount}</strong>{' '}
                  {group.minParticipants - group.memberCount === 1
                    ? 'pessoa'
                    : 'pessoas'}{' '}
                  para liberar o botão.
                </p>
              )}
            </section>
          )}

          {/* Shareable Invite Link Panel (Admin only) */}
          {!group.isDrawn ? (
            isGroupAdmin && inviteUrl ? (
              <section className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-soft">
                <h2 className="text-base font-bold text-stone-900">
                  Convidar participantes
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  Envie o link único abaixo. Quem ainda não tem conta cria na hora
                  e depois confirma a entrada no grupo.
                </p>

                <div className="mt-4 flex items-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-2 pl-3">
                  <input
                    type="text"
                    readOnly
                    value={inviteUrl}
                    aria-label="Link de convite"
                    className="min-w-0 flex-1 bg-transparent text-xs font-medium text-stone-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                      copied
                        ? 'bg-brand-700 text-white'
                        : 'bg-brand-800 text-white hover:bg-brand-900'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar
                      </>
                    )}
                  </button>
                </div>

                <a
                  href={`https://wa.me/?text=${whatsappText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-xs font-bold text-brand-800 transition hover:bg-brand-100"
                >
                  <MessageCircle className="h-4 w-4" />
                  Compartilhar no WhatsApp
                </a>

                <form
                  onSubmit={handleSendInviteEmail}
                  className="mt-5 space-y-2.5 border-t border-stone-100 pt-5"
                >
                  <label
                    htmlFor="invite-email"
                    className="flex items-center gap-1.5 text-xs font-bold text-stone-700"
                  >
                    <Mail className="h-3.5 w-3.5 text-stone-500" />
                    Enviar convite por e-mail
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="invite-email"
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="amigo@email.com"
                      className="min-w-0 flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                    />
                    <button
                      type="submit"
                      disabled={sendingEmail}
                      className="inline-flex shrink-0 items-center justify-center rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-stone-800 disabled:opacity-60"
                      title="Enviar convite"
                    >
                      {sendingEmail ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-stone-400">
                    Serviço de e-mail isolado (modo simulação ativo no MVP).
                  </p>
                </form>
              </section>
            ) : (
              <section className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-soft">
                <div className="flex items-center gap-2 text-stone-700">
                  <Lock className="h-5 w-5 text-brand-700" />
                  <h2 className="text-base font-bold text-stone-900">
                    Convites restritos
                  </h2>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-stone-600">
                  Apenas o administrador deste grupo pode acessar o link de
                  convite e convidar novos participantes.
                </p>
              </section>
            )
          ) : (
            <section className="rounded-3xl border border-stone-200/80 bg-white p-6 shadow-soft">
              <div className="flex items-center gap-2 text-brand-800">
                <ShieldCheck className="h-5 w-5" />
                <h2 className="text-base font-bold text-stone-900">
                  Integridade garantida
                </h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-stone-600">
                Este grupo está trancado desde o sorteio. Nenhum participante
                pode ser adicionado ou removido, e os pares ficam protegidos no
                servidor — nem o administrador tem acesso ao resultado de outras
                pessoas.
              </p>
            </section>
          )}
        </div>
      </div>

      <ConfirmDrawModal
        open={confirmDrawOpen}
        groupName={group.name}
        memberCount={group.memberCount}
        loading={drawing}
        onCancel={() => setConfirmDrawOpen(false)}
        onConfirm={handleRunDraw}
      />
    </div>
  );
}
