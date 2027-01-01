import {
  ArrowRight,
  Gift,
  Link2,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LoadingScreen } from '../components/LoadingScreen';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Sigilo de ponta a ponta',
    description:
      'Nem quem cria o grupo pode ver quem tirou quem. A API só entrega o par do próprio participante.',
    accent: 'bg-brand-50 text-brand-700',
  },
  {
    icon: Link2,
    title: 'Convite em 1 clique',
    description:
      'Compartilhe um link único no WhatsApp. Quem não tem conta cria em segundos e já entra direto no grupo.',
    accent: 'bg-amber-50 text-amber-700',
  },
  {
    icon: Lock,
    title: 'Sorteio íntegro e trancado',
    description:
      'Algoritmo de ciclo único garante que ninguém tira a si mesmo. Após sortear, o grupo é trancado automaticamente.',
    accent: 'bg-festive-50 text-festive-700',
  },
];

export function LandingPage() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <LoadingScreen />;
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-8 py-2 sm:space-y-12 sm:py-8 lg:py-10">
      <section className="relative overflow-hidden rounded-3xl border border-stone-200/80 bg-white px-5 py-10 shadow-card sm:rounded-[2rem] sm:px-10 sm:py-14 lg:px-12 lg:py-16">
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-brand-100/60 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-festive-100/60 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-2xl text-center">
          <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-center text-xs font-semibold text-brand-800">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>Amigo Secreto moderno, simples e sem papelzinho</span>
          </div>

          <h1 className="mt-6 font-display text-3xl font-bold leading-[1.12] tracking-tight text-brand-950 min-[400px]:text-4xl sm:text-5xl">
            O sorteio mais <span className="text-festive-700">seguro</span> para
            celebrar com quem importa
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-stone-600 sm:mt-5 sm:text-lg">
            Crie seu grupo em menos de um minuto, mande o link pelo WhatsApp e
            faça um sorteio com sigilo real — com confirmação de leitura e
            revelação interativa.
          </p>

          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:mt-8 sm:flex-row sm:items-center">
            <Link
              to="/register"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-800 px-6 py-3.5 text-sm font-bold text-white shadow-soft transition hover:bg-brand-900 sm:w-auto sm:text-base"
            >
              <Gift className="h-5 w-5 shrink-0 text-amber-300" />
              <span>Criar meu grupo grátis</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </Link>
            <Link
              to="/login"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white px-6 py-3.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 sm:w-auto sm:text-base"
            >
              Já tenho conta
            </Link>
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-stone-500 sm:mt-8 sm:gap-x-6">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 shrink-0 text-brand-600" />
              A partir de 3 participantes
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-brand-600" />
              Sem auto-sorteio garantido
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-600" />
              Efeito surpresa na revelação
            </span>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3 lg:gap-6">
        {FEATURES.map((feature) => {
          const Icon = feature.icon;
          return (
            <div
              key={feature.title}
              className="min-w-0 rounded-3xl border border-stone-200/80 bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-card sm:p-6"
            >
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${feature.accent}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-stone-900">
                {feature.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {feature.description}
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
