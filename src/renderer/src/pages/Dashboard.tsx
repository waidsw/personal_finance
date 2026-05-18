import { useState } from 'react';
import { PageHeader } from '@renderer/components/PageHeader';
import { Button } from '@renderer/components/Button';
import { Card } from '@renderer/components/Card';
import { StatusBanner } from '@renderer/components/StatusBanner';
import { KpiCard } from '@renderer/components/KpiCard';
import { TrendChart } from '@renderer/components/TrendChart';
import { ProgressRing } from '@renderer/components/ProgressRing';
import { StackedBar } from '@renderer/components/StackedBar';
import { MonthPicker } from '@renderer/components/MonthPicker';
import { useDashboardStatsQuery } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { monthKey } from '@shared/dates';
import { UpdateBalancePicker } from './accounts/UpdateBalancePicker';

const SERIES_COLORS = {
  cash: '#10B981',
  invest: '#3B82F6',
  wealth: '#8B5CF6',
  liability: '#EF4444',
} as const;

const ASSET_COLOR_PALETTE = [
  SERIES_COLORS.cash,
  SERIES_COLORS.wealth,
  SERIES_COLORS.invest,
] as const;

export default function Dashboard(): React.JSX.Element {
  const [mk, setMk] = useState(monthKey(new Date()));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const { data, isLoading } = useDashboardStatsQuery(mk);

  if (isLoading || !data) {
    return (
      <>
        <PageHeader title="资产看板" />
        <p>加载中...</p>
      </>
    );
  }

  const trend = data.monthlyNetWorth.map((m, i) => {
    const expected = data.monthlyExpected[i]?.expected ?? null;
    return { monthKey: m.monthKey, actual: m.actual, expected };
  });

  return (
    <>
      <PageHeader
        title="资产看板"
        subtitle="净资产、趋势与目标进展"
        actions={
          <>
            <div style={{ position: 'relative' }}>
              <button type="button" className="field" onClick={() => setPickerOpen((v) => !v)}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                >
                  <rect x="3" y="4" width="18" height="17" rx="2" />
                  <path d="M3 9h18" />
                  <path d="M8 2v4" />
                  <path d="M16 2v4" />
                </svg>
                {mk.slice(0, 4)} 年 {Number(mk.slice(5))} 月
              </button>
              {pickerOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    marginTop: 4,
                    zIndex: 50,
                  }}
                >
                  <MonthPicker
                    value={mk}
                    onChange={(v) => {
                      setMk(v);
                      setPickerOpen(false);
                    }}
                  />
                </div>
              )}
            </div>
            <Button variant="primary" onClick={() => setUpdateOpen(true)}>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
              >
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </svg>
              更新余额
            </Button>
          </>
        }
      />

      <StatusBanner badge={data.badge} goalSummary={data.goalSummary} />

      <section className="grid grid--kpi">
        <KpiCard icon="green" label="净资产" value={formatCents(data.netWorth)} />
        <KpiCard icon="blue" label="总资产" value={formatCents(data.totalAssets)} />
        <KpiCard icon="red" label="总负债" value={formatCents(data.totalLiabilities)} />
        <KpiCard
          icon="amber"
          label="目标差距"
          value={data.goalSummary ? formatCents(data.goalSummary.gap) : '—'}
        />
      </section>

      <Card title="净资产趋势">
        <TrendChart data={trend} />
      </Card>

      <Card title="目标进度">
        {data.goalSummary ? (
          <div className="goal-progress">
            <ProgressRing progress={data.goalSummary.progress} label="完成度" />
            <dl className="stat-list">
              <div>
                <dt>当前净资产</dt>
                <dd>{formatCents(data.netWorth)}</dd>
              </div>
              <div>
                <dt>应达净资产</dt>
                <dd>{formatCents(data.goalSummary.expectedNetWorth)}</dd>
              </div>
              <div>
                <dt>差距</dt>
                <dd>{formatCents(data.goalSummary.gap)}</dd>
              </div>
              {/* G1: distinguish achieved / no-data / can't-reach */}
              <div>
                <dt>预计达成日期</dt>
                <dd>
                  {data.goalSummary.achieved
                    ? '目标已达成 🎉'
                    : data.goalSummary.etaDate
                      ? data.goalSummary.etaDate
                      : '数据不足 / 按当前速度无法达成'}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="text-secondary">尚未设置激活目标。可在 Goals 页面创建。</p>
        )}
      </Card>

      <Card title="资产结构">
        <h3 className="card__subtitle">资产</h3>
        <StackedBar
          segments={data.structure.assets.map((s, i) => ({
            key: s.categoryId,
            label: s.categoryName,
            value: s.total,
            color: ASSET_COLOR_PALETTE[i % ASSET_COLOR_PALETTE.length] ?? SERIES_COLORS.cash,
          }))}
        />
        <ul className="structure-list">
          {data.structure.assets.map((s) => (
            <li key={s.categoryId}>
              <span>{s.categoryName}</span>
              <span className="text-secondary">{formatCents(s.total)}</span>
            </li>
          ))}
        </ul>
        <h3 className="card__subtitle">负债</h3>
        <StackedBar
          segments={data.structure.liabilities.map((s) => ({
            key: s.categoryId,
            label: s.categoryName,
            value: s.total,
            color: SERIES_COLORS.liability,
          }))}
        />
        <ul className="structure-list">
          {data.structure.liabilities.map((s) => (
            <li key={s.categoryId}>
              <span>{s.categoryName}</span>
              <span className="text-secondary">{formatCents(s.total)}</span>
            </li>
          ))}
        </ul>
      </Card>

      {updateOpen && <UpdateBalancePicker open={updateOpen} onClose={() => setUpdateOpen(false)} />}
    </>
  );
}
