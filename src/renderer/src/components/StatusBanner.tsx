import type { DashboardStats } from '@shared/ipc/contract';
import { formatCents } from '@shared/money';

function GoalIcon(): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}

type Badge = DashboardStats['badge'];

const STATUS_MAP: Record<
  Badge['kind'],
  { tone: 'green' | 'amber' | 'red'; title: string; desc: string }
> = {
  no_goal: {
    tone: 'amber',
    title: '尚未设置目标',
    desc: '前往 Goals 页面设定目标净资产和达成日期',
  },
  no_data: {
    tone: 'amber',
    title: '暂无数据',
    desc: '尚未生成余额快照，无法评估当前进展',
  },
  achieved: {
    tone: 'green',
    title: '目标已达成',
    desc: '当前净资产已超过目标净资产',
  },
  on_track: {
    tone: 'green',
    title: '目标进展中',
    desc: '当前净资产不低于按时间线推算的应达净资产',
  },
  slight_drift: {
    tone: 'amber',
    title: '略有偏离',
    desc: '当月差距由正转负，需关注后续节奏',
  },
  major_drift: {
    tone: 'red',
    title: '明显偏离',
    desc: '连续两个月低于目标线',
  },
};

export function StatusBanner({
  badge,
  goalSummary,
}: Pick<DashboardStats, 'badge' | 'goalSummary'>): React.JSX.Element {
  const m = STATUS_MAP[badge.kind];
  // v3 minor: use 'gap' in badge to let TS narrow the union
  const hasGap = 'gap' in badge;
  return (
    <div className={`status-banner status-banner--${m.tone}`}>
      <span className="status-banner__icon">
        <GoalIcon />
      </span>
      <div className="status-banner__body">
        <div className="status-banner__title">{m.title}</div>
        <div className="status-banner__desc">{m.desc}</div>
      </div>
      {hasGap && (
        <div className="status-banner__meta">
          差距 {formatCents(badge.gap)}
          {goalSummary?.etaDate && <> · 预计达成 {goalSummary.etaDate.slice(0, 7)}</>}
        </div>
      )}
    </div>
  );
}
