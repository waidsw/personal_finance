import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { useCreateGoalMutation, useUpdateGoalMutation } from '@renderer/lib/queries';
import { parseAmount } from '@shared/money';
import type { Goal } from '@shared/domain';

export function GoalFormModal({
  initial,
  open,
  onClose,
}: {
  initial?: Goal;
  open: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const create = useCreateGoalMutation();
  const update = useUpdateGoalMutation();
  const [startNet, setStartNet] = useState(initial ? (initial.startNetWorth / 100).toFixed(2) : '');
  const [targetNet, setTargetNet] = useState(
    initial ? (initial.targetNetWorth / 100).toFixed(2) : '',
  );
  const [startDate, setStartDate] = useState(initial?.startDate ?? '');
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? '');
  const [err, setErr] = useState<string | null>(null);

  async function submit(): Promise<void> {
    setErr(null);
    const s = parseAmount(startNet);
    const t = parseAmount(targetNet);
    if (s === null || t === null) {
      setErr('净资产数额非法');
      return;
    }
    if (t <= s) {
      setErr('目标净资产必须大于起始净资产');
      return;
    }
    if (!startDate || !targetDate) {
      setErr('起始日期与目标日期不能为空');
      return;
    }
    if (targetDate <= startDate) {
      setErr('目标日期必须晚于起始日期');
      return;
    }
    try {
      if (initial) {
        await update.mutateAsync({
          id: initial.id,
          startNetWorth: s,
          targetNetWorth: t,
          startDate,
          targetDate,
        });
      } else {
        await create.mutateAsync({
          startNetWorth: s,
          targetNetWorth: t,
          startDate,
          targetDate,
        });
      }
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Modal
      open={open}
      title={initial ? '编辑目标' : '设置目标'}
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
      <Field label="起始净资产（¥）">
        <TextInput
          value={startNet}
          onChange={(e) => setStartNet(e.target.value)}
          inputMode="decimal"
        />
      </Field>
      <Field label="目标净资产（¥）">
        <TextInput
          value={targetNet}
          onChange={(e) => setTargetNet(e.target.value)}
          inputMode="decimal"
        />
      </Field>
      <Field label="起始日期">
        <TextInput type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
      </Field>
      <Field label="目标日期">
        <TextInput type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
      </Field>
      {err && <Note tone="warn">{err}</Note>}
      <Note>v1 同时只能有一个激活目标。设置新目标会自动停用旧目标（但保留历史记录）。</Note>
    </Modal>
  );
}
