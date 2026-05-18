import { Modal } from '@renderer/components/Modal';
import { useCreateTransactionMutation } from '@renderer/lib/queries';
import { TransactionForm } from './TransactionForm';

export function NewTransactionDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const m = useCreateTransactionMutation();
  return (
    <Modal open={open} title="新增流水" size="md" onClose={onClose}>
      <TransactionForm
        onSubmit={async (v) => {
          await m.mutateAsync(v);
          onClose();
        }}
        onCancel={onClose}
      />
    </Modal>
  );
}
