import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { useUpdateTransactionMutation } from '@renderer/lib/queries';
import { TransactionForm } from './TransactionForm';
import { DeleteTransactionConfirm } from './DeleteTransactionConfirm';
import type { Transaction } from '@shared/domain';

export function EditTransactionModal({
  transaction,
  open,
  onClose,
}: {
  transaction: Transaction;
  open: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const m = useUpdateTransactionMutation();
  const [confirmDel, setConfirmDel] = useState(false);
  return (
    <>
      <Modal open={open && !confirmDel} title="编辑流水" size="md" onClose={onClose}>
        <TransactionForm
          initial={transaction}
          onSubmit={async (v) => {
            await m.mutateAsync({ id: transaction.id, ...v });
            onClose();
          }}
          onCancel={onClose}
          onDelete={() => setConfirmDel(true)}
        />
      </Modal>
      {confirmDel && (
        <DeleteTransactionConfirm
          transaction={transaction}
          open
          onClose={() => setConfirmDel(false)}
          onDeleted={() => {
            setConfirmDel(false);
            onClose();
          }}
        />
      )}
    </>
  );
}
