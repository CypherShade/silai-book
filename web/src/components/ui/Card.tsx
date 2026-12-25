// Card [A]
//
//   <Card title="Due today" actions={<Button size="sm">View all</Button>}>...</Card>

import type { ReactNode } from 'react';

export interface CardProps {
  title?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}

export default function Card({ title, actions, className = '', children }: CardProps) {
  return (
    <section className={`rounded-3xl bg-white p-5 sm:p-6 ${className}`}>
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {title && <h2 className="text-xl text-gray-900">{title}</h2>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}
