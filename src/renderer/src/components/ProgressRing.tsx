export function ProgressRing({
  progress,
  label,
}: {
  progress: number;
  label?: string;
}): React.JSX.Element {
  const size = 120;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E5E7EB" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#10B981"
        strokeWidth={stroke}
        strokeDasharray={`${c * clamped} ${c}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x={size / 2}
        y={size / 2 + 6}
        textAnchor="middle"
        fontSize={20}
        fontWeight={600}
        fill="#1F2937"
      >
        {Math.round(clamped * 100)}%
      </text>
      {label && (
        <text x={size / 2} y={size / 2 + 26} textAnchor="middle" fontSize={11} fill="#6B7280">
          {label}
        </text>
      )}
    </svg>
  );
}
