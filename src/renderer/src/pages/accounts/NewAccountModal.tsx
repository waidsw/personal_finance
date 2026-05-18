import { useMemo, useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { Badge } from '@renderer/components/Badge';
import { useCategoriesQuery, useCreateAccountMutation } from '@renderer/lib/queries';
import { parseAmount } from '@shared/money';
import { toYmd } from '@shared/dates';

export function NewAccountModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const { data: cats } = useCategoriesQuery();
  const m = useCreateAccountMutation();
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [balance, setBalance] = useState('0');
  const [date, setDate] = useState(toYmd(new Date()));
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const cat = useMemo(() => cats?.find((c) => c.id === categoryId) ?? null, [cats, categoryId]);

  async function submit(): Promise<void> {
    setErr(null);
    if (!name.trim()) {
      setErr('账户名称不能为空');
      return;
    }
    if (!categoryId) {
      setErr('请选择资产类别');
      return;
    }
    const cents = parseAmount(balance);
    if (cents === null || cents < 0) {
      setErr('初始余额非法');
      return;
    }
    try {
      await m.mutateAsync({
        name: name.trim(),
        categoryId,
        initialBalance: cents,
        balanceDate: date,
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
      title="新增账户"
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
      <Field label="账户名称" error={err && err.includes('名称') ? err : null}>
        <TextInput
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="如 招商银行卡"
        />
      </Field>
      <Field label="资产类别">
        <select
          className="select"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
        >
          <option value="">请选择</option>
          {(cats ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.kind === 'asset' ? '资产' : '负债'}
            </option>
          ))}
        </select>
      </Field>
      <Field label="类型预览" hint="由所选类别决定">
        {cat ? (
          <Badge tone={cat.kind === 'asset' ? 'green' : 'red'}>
            {cat.kind === 'asset' ? '资产' : '负债'}
          </Badge>
        ) : (
          <Badge tone="gray">—</Badge>
        )}
      </Field>
      <Field label="初始余额（¥）">
        <TextInput
          value={balance}
          onChange={(e) => setBalance(e.target.value)}
          inputMode="decimal"
        />
      </Field>
      <Field label="余额日期">
        <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="备注（可选）">
        <textarea
          className="textarea"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      {err && <Note tone="warn">{err}</Note>}
      <Note>保存后会同时创建一条初始余额快照。</Note>
    </Modal>
  );
}
