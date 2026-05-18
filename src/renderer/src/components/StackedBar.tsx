export interface StackedSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

export function StackedBar({ segments }: { segments: StackedSegment[] }): React.JSX.Element {
  const total = segments.reduce((s, x) => s + x.value, 0);
  if (total === 0) return <div className="stacked-bar" />;
  return (
    <div className="stacked-bar">
      {segments.map((s) => (
        <div
          key={s.key}
          className="stacked-bar__seg"
          style={{
            flexBasis: `${(s.value / total) * 100}%`,
            backgroundColor: s.color,
          }}
          title={`${s.label}: ${((s.value / total) * 100).toFixed(1)}%`}
        />
      ))}
    </div>
  );
}
