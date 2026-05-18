import { useState } from 'react';
import { Segmented } from '@renderer/components/Segmented';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { Button } from '@renderer/components/Button';
import { useAccountsQuery } from '@renderer/lib/queries';
import { parseAmount } from '@shared/money';
import { toYmd } from '@shared/dates';
import type { Transaction, TransactionType } from '@shared/domain';

export interface TransactionFormValue {
  type: TransactionType;
  /** cents */
  amount: number;
  date: string;
  sourceAccountId: string;
  targetAccountId: string | null;
  note: string | null;
}

const TYPE_OPTS: ReadonlyArray<{ value: TransactionType; label: string }> = [
  { value: 'income', label: '收入' },
  { value: 'expense', label: '支出' },
  { value: 'investment_return', label: '投资收益' },
  { value: 'transfer', label: '转账' },
];

export function TransactionForm({
  initial,
  onSubmit,
  onCancel,
  onDelete,
  submitLabel = '保存',
}: {
  initial?: Transaction;
  onSubmit: (value: TransactionFormValue) => Promise<void>;
  onCancel: () => void;
  onDelete?: () => void;
  submitLabel?: string;
}): React.JSX.Element {
  const { data: accounts } = useAccountsQuery(false);
  const [type, setType] = useState<TransactionType>(initial?.type ?? 'expense');
  const [amount, setAmount] = useState(initial ? (initial.amount / 100).toFixed(2) : '');
  const [date, setDate] = useState(initial?.date ?? toYmd(new Date()));
  const [src, setSrc] = useState(initial?.sourceAccountId ?? '');
  const [tgt, setTgt] = useState(initial?.targetAccountId ?? '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [err, setErr] = useState<string | null>(null);

  const today = toYmd(new Date());
  const accs = accounts ?? [];

  async function submit(): Promise<void> {
    setErr(null);
    const cents = parseAmount(amount);
    if (cents === null || cents <= 0) {
      setErr('金额必须 > 0');
      return;
    }
    if (!date) {
      setErr('请选择日期');
      return;
    }
    if (date > today) {
      setErr('日期不能晚于今天');
      return;
    }
    if (!src) {
      setErr('请选择账户');
      return;
    }
    if (type === 'transfer') {
      if (!tgt) {
        setErr('请选择目标账户');
        return;
      }
      if (tgt === src) {
        setErr('来源和目标账户不能相同');
        return;
      }
    }
    try {
      await onSubmit({
        type,
        amount: cents,
        date,
        sourceAccountId: src,
        targetAccountId: type === 'transfer' ? tgt : null,
        note: note.trim() || null,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <>
      <Field label="类型">
        <Segmented value={type} options={TYPE_OPTS} onChange={setType} />
      </Field>
      <Field label="金额（¥）">
        <TextInput
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          autoFocus
          placeholder="0.00"
        />
      </Field>
      <Field label="日期">
        <TextInput type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label={type === 'transfer' ? '来源账户' : '账户'}>
        <select className="select" value={src} onChange={(e) => setSrc(e.target.value)}>
          <option value="">请选择</option>
          {accs.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}（{a.categoryName}）
            </option>
          ))}
        </select>
      </Field>
      {type === 'transfer' && (
        <Field label="目标账户" hint="来源和目标账户不能相同">
          <select className="select" value={tgt} onChange={(e) => setTgt(e.target.value)}>
            <option value="">请选择</option>
            {accs
              .filter((a) => a.id !== src)
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}（{a.categoryName}）
                </option>
              ))}
          </select>
        </Field>
      )}
      <Field label="备注（可选）">
        <textarea
          className="textarea"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      {err && <Note tone="warn">{err}</Note>}
      <Note>流水仅作事件记录，不改变账户余额；如需调整余额请到 Accounts 更新。</Note>
      <div className="modal__footer--split">
        {onDelete ? (
          <Button variant="danger" onClick={onDelete}>
            删除流水
          </Button>
        ) : (
          <span />
        )}
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="ghost" onClick={onCancel}>
            取消
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              void submit();
            }}
          >
            {submitLabel}
          </Button>
        </div>
      </div>
    </>
  );
}
