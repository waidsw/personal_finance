import type { ReactNode } from 'react';

export function Badge({
  tone,
  children,
}: {
  tone: 'green' | 'amber' | 'red' | 'blue' | 'gray' | 'purple';
  children: ReactNode;
}): React.JSX.Element {
  return <span className={`badge badge--${tone}`}>{children}</span>;
}
