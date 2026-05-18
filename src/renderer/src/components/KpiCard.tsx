import type { ReactNode } from 'react';

export function KpiCard({
  icon,
  label,
  value,
  delta,
}: {
  icon: 'green' | 'red' | 'blue' | 'amber';
  label: string;
  value: ReactNode;
  delta?: ReactNode;
}): React.JSX.Element {
  return (
    <div className="kpi">
      <span className={`kpi__icon kpi__icon--${icon}`} />
      <div className="kpi__body">
        <div className="kpi__label">{label}</div>
        <div className="kpi__value">{value}</div>
        {delta && <div className="kpi__delta kpi__delta--neutral">{delta}</div>}
      </div>
    </div>
  );
}
