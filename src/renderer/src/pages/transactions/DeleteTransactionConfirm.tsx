import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Note } from '@renderer/components/Note';
import { useDeleteTransactionMutation } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import type { Transaction, TransactionType } from '@shared/domain';

const TYPE_LABEL: Record<TransactionType, string> = {
  income: '收入',
  expense: '支出',
  investment_return: '投资收益',
  transfer: '转账',
};

export function DeleteTransactionConfirm({
  transaction,
  open,
  onClose,
  onDeleted,
}: {
  transaction: Transaction;
  open: boolean;
  onClose: () => void;
  onDeleted: () => void;
}): React.JSX.Element {
  const m = useDeleteTransactionMutation();
  const [err, setErr] = useState<string | null>(null);

  async function handleDelete(): Promise<void> {
    setErr(null);
    try {
      await m.mutateAsync(transaction.id);
      onDeleted();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Modal
      open={open}
      title="删除流水"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button
            variant="danger-primary"
            onClick={() => {
              void handleDelete();
            }}
          >
            确认删除
          </Button>
        </>
      }
    >
      <div className="confirm">
        <h3 className="confirm__title">是否删除这条流水？</h3>
        <p className="confirm__desc">
          {transaction.date} · {TYPE_LABEL[transaction.type]} · {formatCents(transaction.amount)}
        </p>
        {err && <Note tone="warn">{err}</Note>}
        <Note>删除后无法恢复。流水不参与净资产计算，删除不影响余额或趋势。</Note>
      </div>
    </Modal>
  );
}
