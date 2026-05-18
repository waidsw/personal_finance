import type { ReactNode } from 'react';

export function Note({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'warn';
  children: ReactNode;
}): React.JSX.Element {
  return <p className={`note note--${tone}`}>{children}</p>;
}
