import { useState } from 'react';
import { PageHeader } from '@renderer/components/PageHeader';
import { Button } from '@renderer/components/Button';
import { Card } from '@renderer/components/Card';
import { KpiCard } from '@renderer/components/KpiCard';
import { Note } from '@renderer/components/Note';
import { Badge } from '@renderer/components/Badge';
import { TrendChart } from '@renderer/components/TrendChart';
import { useGoalDetailQuery, useGoalQuery } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { monthKey, toYmd } from '@shared/dates';
import { GoalFormModal } from './goals/GoalFormModal';

export default function Goals(): React.JSX.Element {
  const mk = monthKey(new Date());
  const { data: goal } = useGoalQuery();
  const { data: detail } = useGoalDetailQuery(mk);
  const [editOpen, setEditOpen] = useState(false);

  if (!goal || !detail) {
    return (
      <>
        <PageHeader
          title="目标"
          actions={
            <Button variant="primary" onClick={() => setEditOpen(true)}>
              设置目标
            </Button>
          }
        />
        <Card>
          <p className="text-secondary">尚未设置激活目标。点击“设置目标”开始。</p>
        </Card>
        {editOpen && <GoalFormModal open onClose={() => setEditOpen(false)} />}
      </>
    );
  }

  // 复审修订 (v3-2)：spec § Goals 主目标卡片 5 种状态之一是"已过期"。
  // 修订纪要约定不进入 BadgeState（Dashboard 不上色 expired），但 Goals 页要显式展示。
  const now = toYmd(new Date());
  const isExpired = goal.targetDate < now && detail.netWorth < goal.targetNetWorth;
  const isAchieved = detail.netWorth >= goal.targetNetWorth;
  const goalStatusLabel = isAchieved
    ? { tone: 'green' as const, text: '目标已达成' }
    : isExpired
      ? { tone: 'gray' as const, text: '已过期 · 未在期限内达成' }
      : detail.goalSummary && detail.goalSummary.gap >= 0
        ? { tone: 'green' as const, text: '在轨' }
        : { tone: 'amber' as const, text: '偏离目标线' };

  const progressPct = Math.round((detail.goalSummary?.progress ?? 0) * 100);
  const currentNetWorth = detail.milestones.current.netWorth;
  const halfGap =
    currentNetWorth !== null ? detail.milestones.half.netWorth - currentNetWorth : null;

  return (
    <>
      <PageHeader
        title="目标"
        subtitle={`${goal.startDate} → ${goal.targetDate}`}
        actions={
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            编辑目标
          </Button>
        }
      />

      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Badge tone={goalStatusLabel.tone}>{goalStatusLabel.text}</Badge>
          <span className="text-secondary">
            {goal.startDate} → {goal.targetDate}
          </span>
        </div>
      </Card>

      <section className="grid grid--kpi">
        <KpiCard icon="green" label="目标净资产" value={formatCents(goal.targetNetWorth)} />
        <KpiCard icon="blue" label="起始净资产" value={formatCents(goal.startNetWorth)} />
        <KpiCard icon="amber" label="当前净资产" value={formatCents(detail.netWorth)} />
        <KpiCard
          icon="green"
          label="完成度"
          value={detail.goalSummary ? `${Math.round(detail.goalSummary.progress * 100)}%` : '—'}
        />
      </section>

      <Card title="目标曲线">
        <TrendChart data={detail.trend} />
      </Card>

      <Card title="当前差距">
        <dl className="stat-list">
          <div>
            <dt>当前净资产</dt>
            <dd>{formatCents(detail.netWorth)}</dd>
          </div>
          <div>
            <dt>应达净资产</dt>
            <dd>{detail.goalSummary ? formatCents(detail.goalSummary.expectedNetWorth) : '—'}</dd>
          </div>
          <div>
            <dt>差距</dt>
            <dd>{detail.goalSummary ? formatCents(detail.goalSummary.gap) : '—'}</dd>
          </div>
          <div>
            <dt>剩余天数</dt>
            <dd>{detail.remainingDays > 0 ? `${detail.remainingDays} 天` : '已过期'}</dd>
          </div>
        </dl>
      </Card>

      <Card title="达成预测">
        {/* 复审修订 (v3-1)：与 Dashboard 同步，区分 已达成 / etaDate / 数据不足或无法达成 三种文案 */}
        {detail.averageMonthlyGrowth === null ? (
          <Note>数据不足，至少需要两个月的快照才能预测。</Note>
        ) : (
          <dl className="stat-list">
            <div>
              <dt>当前平均月增长</dt>
              <dd>{formatCents(detail.averageMonthlyGrowth)}</dd>
            </div>
            <div>
              <dt>所需平均月增长</dt>
              <dd>{formatCents(detail.requiredMonthlyGrowth)}</dd>
            </div>
            <div>
              <dt>预计达成日期</dt>
              <dd>
                {detail.goalSummary?.achieved
                  ? '目标已达成 🎉'
                  : detail.goalSummary?.etaDate
                    ? detail.goalSummary.etaDate
                    : '按当前速度无法达成'}
              </dd>
            </div>
          </dl>
        )}
      </Card>

      {/* 评审修订 (B2)：原型结构是横向 rail + fill + points，不是 <ul> 列表。每个 milestone 是 .milestone 单数 + __dot/__label/__date/__value。 */}
      <Card title="阶段里程碑">
        <div className="milestones">
          <div className="milestones__rail" />
          <div className="milestones__fill" style={{ width: `${progressPct}%` }} />
          <div className="milestones__points">
            <div className="milestone is-done">
              <span className="milestone__label">起点</span>
              <span className="milestone__dot" />
              <span className="milestone__value">
                {formatCents(detail.milestones.start.netWorth)}
              </span>
              <span className="milestone__date">{detail.milestones.start.date} · 0%</span>
            </div>
            <div className="milestone is-current">
              <span className="milestone__label">当前</span>
              <span className="milestone__dot" />
              <span className="milestone__value text-positive">
                {currentNetWorth !== null ? formatCents(currentNetWorth) : '—'}
              </span>
              <span className="milestone__date">
                {detail.milestones.current.date} · {progressPct}%
              </span>
            </div>
            <div
              className={`milestone${detail.milestones.halfReached ? ' is-done' : ' is-highlight'}`}
            >
              <span className="milestone__label">半程里程碑</span>
              <span className="milestone__dot" />
              <span className="milestone__value">
                {formatCents(detail.milestones.half.netWorth)}
              </span>
              <span className="milestone__date">
                {detail.milestones.halfReached
                  ? '已达成 🎉'
                  : halfGap !== null
                    ? `距离半程还差 ${formatCents(halfGap)}`
                    : detail.milestones.half.date}
              </span>
            </div>
            <div className="milestone">
              <span className="milestone__label">目标</span>
              <span className="milestone__dot" />
              <span className="milestone__value">
                {formatCents(detail.milestones.target.netWorth)}
              </span>
              <span className="milestone__date">{detail.milestones.target.date} · 100%</span>
            </div>
          </div>
        </div>
        {!detail.milestones.halfReached && halfGap !== null && (
          <Note tone="warn">距离半程还差 {formatCents(halfGap)}</Note>
        )}
      </Card>

      {editOpen && <GoalFormModal initial={goal} open onClose={() => setEditOpen(false)} />}
    </>
  );
}
