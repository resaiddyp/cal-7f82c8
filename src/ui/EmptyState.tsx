import type { ReactNode } from 'react';

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-10 pt-16 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-full bg-[var(--card)] text-3xl">{icon}</div>
      <p className="text-[17px] font-semibold">{title}</p>
      {text && <p className="mt-1 text-[15px] text-[var(--muted)]">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
