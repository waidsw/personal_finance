import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { useSnapshotsQuery, useUpdateBalanceMutation } from '@renderer/lib/queries';
import { formatCents, parseAmount } from '@shared/money';
import { toYmd } from '@shared/dates';
import type { AccountWithKind } from '@shared/domain';

export function UpdateBalanceModal({
  account,
  open,
  onClose,
}: {
  account: AccountWithKind;
  open: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const { data: snaps } = useSnapshotsQuery(account.id, 6);
  const m = useUpdateBalanceMutation();
  const [balance, setBalance] = useState((account.balance / 100).toFixed(2));
  const [date, setDate] = useState(toYmd(new Date()));
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);

  async function submit(): Promise<void> {
    setErr(null);
    const cents = parseAmount(balance);
    if (cents === null || cents < 0) {
      setErr('余额非法');
      return;
    }
    try {
      await m.mutateAsync({
        accountId: account.id,
        balance: cents,
        snapshotDate: date,
        note: note.trim() || null,
      });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Modal
      open={open}
      title={`更新余额 — ${account.name}`}
      subtitle={`${account.categoryName} · ${account.kind === 'asset' ? '资产' : '负债'}`}
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              void submit();
            }}
          >
            保存
          </Button>
        </>
      }
    >
      <div className="readout">
        <span className="readout__label">当前余额</span>
        <span className="readout__value">{formatCents(account.balance)}</span>
        <span className="readout__hint">最后更新 {account.lastBalanceUpdateAt ?? '从未'}</span>
      </div>
      <Field label="新余额（¥）">
        <TextInput
          value={balance}
          onChange={(e) => setBalance(e.target.value)}
          inputMode="decimal"
          autoFocus
        />
      </Field>
      <Field label="更新日期">
        <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="备注（可选）">
        <textarea
          className="textarea"
          rows={1}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="如 股价上涨"
        />
      </Field>
      {snaps && snaps.length > 0 && (
        <div className="snapshot-list">
          <div className="snapshot-list__header">最近 6 次快照</div>
          {snaps.map((s) => (
            <div key={s.id} className="snapshot-list__item">
              <span className="snapshot-list__date">{s.snapshotDate}</span>
              <span className="snapshot-list__amount">{formatCents(s.balance)}</span>
            </div>
          ))}
        </div>
      )}
      {err && <Note tone="warn">{err}</Note>}
      <Note>保存后会生成一条余额快照，用于净资产趋势计算。</Note>
    </Modal>
  );
}
