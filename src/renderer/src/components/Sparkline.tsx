export function Sparkline({
  points,
  color = '#10B981',
}: {
  points: number[];
  color?: string;
}): React.JSX.Element | null {
  if (points.length === 0) return null;
  const w = 60;
  const h = 28;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const coords = points.map((p, i) => {
    const x = (i / Math.max(points.length - 1, 1)) * w;
    const y = h - ((p - min) / range) * (h - 4) - 2;
    return `${x},${y}`;
  });
  return (
    <svg className="kpi__spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden>
      <polyline points={coords.join(' ')} fill="none" stroke={color} strokeWidth={2} />
    </svg>
  );
}
