import { useMemo, useState } from 'react';
import { PageHeader } from '@renderer/components/PageHeader';
import { Button } from '@renderer/components/Button';
import { Badge } from '@renderer/components/Badge';
import { useAccountsQuery } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { totalsByKind } from '@shared/stats/netWorth';
import { NewAccountModal } from './accounts/NewAccountModal';
import { EditAccountModal } from './accounts/EditAccountModal';
import { UpdateBalanceModal } from './accounts/UpdateBalanceModal';
import { UpdateBalancePicker } from './accounts/UpdateBalancePicker';
import type { AccountWithKind } from '@shared/domain';

type Tab = 'all' | 'asset' | 'liability';

const TABS: readonly Tab[] = ['all', 'asset', 'liability'];

export default function Accounts(): React.JSX.Element {
  const { data } = useAccountsQuery(false);
  const [tab, setTab] = useState<Tab>('all');
  const [newOpen, setNewOpen] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [editing, setEditing] = useState<AccountWithKind | null>(null);
  const [updating, setUpdating] = useState<AccountWithKind | null>(null);

  const accounts = useMemo(() => data ?? [], [data]);
  const totals = useMemo(() => totalsByKind(accounts), [accounts]);
  const visible = useMemo(() => {
    if (tab === 'all') return accounts;
    return accounts.filter((a) => a.kind === tab);
  }, [tab, accounts]);

  return (
    <>
      <PageHeader
        title="账户"
        subtitle="管理资产与负债账户，更新余额生成快照"
        actions={
          <>
            <Button variant="secondary" onClick={() => setPickOpen(true)}>
              更新余额
            </Button>
            <Button variant="primary" onClick={() => setNewOpen(true)}>
              新增账户
            </Button>
          </>
        }
      />

      <section className="grid grid--kpi">
        <KpiSimple label="总资产" value={formatCents(totals.totalAssets)} />
        <KpiSimple label="总负债" value={formatCents(totals.totalLiabilities)} />
        <KpiSimple
          label="净资产"
          value={formatCents(totals.totalAssets - totals.totalLiabilities)}
        />
      </section>

      <div className="card">
        <div className="card__header" style={{ gap: 16 }}>
          <div className="tabs">
            {TABS.map((t) => (
              <button
                key={t}
                className={`tabs__item${tab === t ? ' is-active' : ''}`}
                onClick={() => setTab(t)}
              >
                {t === 'all' ? '全部' : t === 'asset' ? '资产' : '负债'}
              </button>
            ))}
          </div>
        </div>
        <div className="card__body card__body--flush">
          <table className="table">
            <thead>
              <tr>
                <th>账户名</th>
                <th>类别</th>
                <th>类型</th>
                <th className="num">余额</th>
                <th>最后更新</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td>
                    <Badge tone={a.kind === 'asset' ? 'green' : 'red'}>{a.categoryName}</Badge>
                  </td>
                  <td>
                    <Badge tone="gray">{a.kind === 'asset' ? '资产' : '负债'}</Badge>
                  </td>
                  <td className={`num${a.kind === 'liability' ? ' num--negative' : ''}`}>
                    {formatCents(a.balance)}
                  </td>
                  <td className="text-secondary">{a.lastBalanceUpdateAt ?? '—'}</td>
                  <td>
                    <div className="table__actions">
                      <Button variant="ghost" size="sm" onClick={() => setUpdating(a)}>
                        更新余额
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setEditing(a)}>
                        编辑
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="text-secondary"
                    style={{ textAlign: 'center', padding: 32 }}
                  >
                    尚无账户，点击&ldquo;新增账户&rdquo;开始
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {newOpen && <NewAccountModal open onClose={() => setNewOpen(false)} />}
      {pickOpen && <UpdateBalancePicker open onClose={() => setPickOpen(false)} />}
      {editing && <EditAccountModal account={editing} open onClose={() => setEditing(null)} />}
      {updating && <UpdateBalanceModal account={updating} open onClose={() => setUpdating(null)} />}
    </>
  );
}

function KpiSimple({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="kpi">
      <div className="kpi__body">
        <div className="kpi__label">{label}</div>
        <div className="kpi__value">{value}</div>
      </div>
    </div>
  );
}
