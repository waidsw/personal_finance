import { useMemo, useState } from 'react';
import { startOfMonth, endOfMonth } from 'date-fns';
import { PageHeader } from '@renderer/components/PageHeader';
import { Button } from '@renderer/components/Button';
import { Badge } from '@renderer/components/Badge';
import { Note } from '@renderer/components/Note';
import {
  useAccountsQuery,
  useMonthSummaryQuery,
  useTransactionsQuery,
} from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { monthKey, toYmd, parseYmd } from '@shared/dates';
import { NewTransactionDrawer } from './transactions/NewTransactionDrawer';
import { EditTransactionModal } from './transactions/EditTransactionModal';
import type { Transaction, TransactionType } from '@shared/domain';

type TabType = 'all' | TransactionType;

const TABS: readonly TabType[] = ['all', 'income', 'expense', 'investment_return', 'transfer'];

const TYPE_LABEL: Record<TransactionType, string> = {
  income: '收入',
  expense: '支出',
  investment_return: '投资收益',
  transfer: '转账',
};

const TYPE_TONE: Record<TransactionType, 'green' | 'red' | 'amber' | 'blue'> = {
  income: 'green',
  expense: 'red',
  investment_return: 'amber',
  transfer: 'blue',
};

export default function Transactions(): React.JSX.Element {
  const mk = monthKey(new Date());
  const monthFrom = toYmd(startOfMonth(parseYmd(`${mk}-01`)));
  const monthTo = toYmd(endOfMonth(parseYmd(`${mk}-01`)));
  const [tab, setTab] = useState<TabType>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);

  const { data: txns } = useTransactionsQuery({
    type: tab === 'all' ? undefined : tab,
    from: monthFrom,
    to: monthTo,
  });
  const { data: summary } = useMonthSummaryQuery(mk);
  const { data: accounts } = useAccountsQuery(true);

  const accMap = useMemo(() => new Map((accounts ?? []).map((a) => [a.id, a])), [accounts]);
  const rows = txns ?? [];

  return (
    <>
      <PageHeader
        title="流水"
        subtitle="财务事件记录 · 不参与净资产计算"
        actions={
          <>
            <Button variant="secondary">导出 CSV</Button>
            <Button variant="primary" onClick={() => setDrawerOpen(true)}>
              新增流水
            </Button>
          </>
        }
      />

      <Note>流水仅作事件记录，不改变账户余额或参与任何统计指标。</Note>

      {summary && (
        <section className="grid grid--kpi">
          <KpiSimple
            label="本月收入"
            value={`+${formatCents(summary.income)}`}
            sub={`${summary.income_count} 笔`}
          />
          <KpiSimple
            label="本月支出"
            value={`−${formatCents(summary.expense)}`}
            sub={`${summary.expense_count} 笔`}
          />
          <KpiSimple
            label="本月投资收益"
            value={`+${formatCents(summary.investmentReturn)}`}
            sub={`${summary.investmentReturn_count} 笔`}
          />
          <KpiSimple
            label="本月净流量"
            value={formatCents(summary.netFlow)}
            sub={`${
              summary.income_count +
              summary.expense_count +
              summary.investmentReturn_count +
              summary.transfer_count
            } 笔（含转账 ${summary.transfer_count}）`}
          />
        </section>
      )}

      <div className="card">
        <div className="card__header" style={{ gap: 16 }}>
          <div className="tabs">
            {TABS.map((t) => (
              <button
                key={t}
                className={`tabs__item${tab === t ? ' is-active' : ''}`}
                onClick={() => setTab(t)}
              >
                {t === 'all' ? '全部' : TYPE_LABEL[t]}
              </button>
            ))}
          </div>
          <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-tertiary)' }}>
            {monthFrom} ~ {monthTo} · {rows.length} 条
          </span>
        </div>
        <div className="card__body card__body--flush">
          <table className="table">
            <thead>
              <tr>
                <th>日期</th>
                <th>类型</th>
                <th className="num">金额</th>
                <th>账户</th>
                <th>备注</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => {
                const source = accMap.get(t.sourceAccountId) ?? null;
                const target = t.targetAccountId ? (accMap.get(t.targetAccountId) ?? null) : null;
                const sourceName = source?.name ?? t.sourceAccountId;
                const targetName = t.targetAccountId ? (target?.name ?? t.targetAccountId) : null;
                const amountClass =
                  t.type === 'expense'
                    ? 'num--negative'
                    : t.type === 'income' || t.type === 'investment_return'
                      ? 'num--positive'
                      : '';
                const amountPrefix =
                  t.type === 'expense'
                    ? '−'
                    : t.type === 'income' || t.type === 'investment_return'
                      ? '+'
                      : '';
                return (
                  <tr key={t.id} onClick={() => setEditing(t)} style={{ cursor: 'pointer' }}>
                    <td className="text-secondary">{t.date}</td>
                    <td>
                      <Badge tone={TYPE_TONE[t.type]}>{TYPE_LABEL[t.type]}</Badge>
                    </td>
                    <td className={`num ${amountClass}`}>
                      {amountPrefix}
                      {formatCents(t.amount)}
                    </td>
                    <td>{targetName ? `${sourceName} → ${targetName}` : sourceName}</td>
                    <td className="text-secondary">{t.note ?? ''}</td>
                    <td>
                      <div className="table__actions">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditing(t);
                          }}
                        >
                          编辑
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="text-secondary"
                    style={{ textAlign: 'center', padding: 32 }}
                  >
                    本月暂无流水
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {drawerOpen && <NewTransactionDrawer open onClose={() => setDrawerOpen(false)} />}
      {editing && (
        <EditTransactionModal transaction={editing} open onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function KpiSimple({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}): React.JSX.Element {
  return (
    <div className="kpi">
      <div className="kpi__body">
        <div className="kpi__label">{label}</div>
        <div className="kpi__value">{value}</div>
        {sub && <div className="kpi__delta kpi__delta--neutral">{sub}</div>}
      </div>
    </div>
  );
}
