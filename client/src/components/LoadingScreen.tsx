import { Gift } from 'lucide-react';

export function LoadingScreen({ message = 'Carregando...' }: { message?: string }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-900 text-amber-300 shadow-soft">
        <Gift className="h-7 w-7 animate-pulse" />
      </div>
      <p className="text-sm font-medium text-stone-600">{message}</p>
    </div>
  );
}
