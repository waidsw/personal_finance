import { Modal } from '@renderer/components/Modal';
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
  return (
    <Modal open={open} title={`更新余额 - ${account.name}`} onClose={onClose}>
      <p>占位（Task 8.2 实装）</p>
    </Modal>
  );
}
