import { formatCents } from '@shared/money';

export interface TrendPoint {
  monthKey: string;
  actual: number | null;
  expected: number | null;
}

export function TrendChart({ data }: { data: TrendPoint[] }): React.JSX.Element {
  const W = 720;
  const H = 280;
  const padL = 60;
  const padR = 20;
  const padT = 20;
  const padB = 40;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const allValues = data
    .flatMap((d) => [d.actual, d.expected])
    .filter((v): v is number => v !== null);
  if (allValues.length === 0) {
    return (
      <svg viewBox={`0 0 ${W} ${H}`} className="chart-frame">
        <text x={W / 2} y={H / 2} textAnchor="middle" fill="#9CA3AF">
          暂无数据
        </text>
      </svg>
    );
  }
  const min = Math.min(...allValues);
  const max = Math.max(...allValues);
  const span = Math.max(max - min, 1);
  const x = (i: number): number => padL + (i / Math.max(data.length - 1, 1)) * innerW;
  const y = (v: number): number => padT + innerH - ((v - min) / span) * innerH;

  const buildLine = (key: 'actual' | 'expected'): string =>
    data
      .map((d, i) => {
        const v = d[key];
        return v === null ? null : `${i === 0 ? 'M' : 'L'}${x(i)},${y(v)}`;
      })
      .filter((s): s is string => s !== null)
      .join(' ');

  const actualLine = buildLine('actual');
  const expectedLine = buildLine('expected');

  // 4 horizontal grid ticks.
  const ticks = 4;
  const labels = Array.from({ length: ticks + 1 }, (_, i) => min + (span * i) / ticks);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-frame" role="img" aria-label="净资产趋势">
      {labels.map((v, i) => (
        <g key={i}>
          <line x1={padL} y1={y(v)} x2={W - padR} y2={y(v)} stroke="#F3F4F6" />
          <text x={padL - 8} y={y(v) + 4} textAnchor="end" fontSize={12} fill="#6B7280">
            {formatCents(v)}
          </text>
        </g>
      ))}
      {data.map((d, i) => (
        <text
          key={d.monthKey}
          x={x(i)}
          y={H - padB + 16}
          textAnchor="middle"
          fontSize={12}
          fill="#6B7280"
        >
          {d.monthKey.slice(5)}
        </text>
      ))}
      {expectedLine && (
        <path d={expectedLine} fill="none" stroke="#9CA3AF" strokeWidth={2} strokeDasharray="5 4" />
      )}
      {actualLine && <path d={actualLine} fill="none" stroke="#10B981" strokeWidth={2.5} />}
      {data.map((d, i) =>
        d.actual !== null ? (
          <circle key={d.monthKey} cx={x(i)} cy={y(d.actual)} r={3.5} fill="#10B981" />
        ) : null,
      )}
      <g transform={`translate(${padL},${H - 12})`} fontSize={12} fill="#6B7280">
        <circle cx={6} cy={-3} r={4} fill="#10B981" />
        <text x={18} y={1}>
          实际
        </text>
        <line
          x1={70}
          y1={-3}
          x2={90}
          y2={-3}
          stroke="#9CA3AF"
          strokeWidth={2}
          strokeDasharray="5 4"
        />
        <text x={98} y={1}>
          目标
        </text>
      </g>
    </svg>
  );
}
