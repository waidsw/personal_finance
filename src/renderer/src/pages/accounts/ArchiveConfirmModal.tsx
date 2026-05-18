import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Note } from '@renderer/components/Note';
import { useArchiveAccountMutation } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import type { AccountWithKind } from '@shared/domain';

export function ArchiveConfirmModal({
  account,
  open,
  onClose,
  onArchived,
}: {
  account: AccountWithKind;
  open: boolean;
  onClose: () => void;
  onArchived: () => void;
}): React.JSX.Element {
  const m = useArchiveAccountMutation();

  async function handleArchive(): Promise<void> {
    await m.mutateAsync(account.id);
    onArchived();
  }

  return (
    <Modal
      open={open}
      title="归档此账户"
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
              void handleArchive();
            }}
          >
            确认归档
          </Button>
        </>
      }
    >
      <div className="confirm">
        <h3 className="confirm__title">是否归档「{account.name}」？</h3>
        <p className="confirm__desc">
          当前余额 {formatCents(account.balance)}
          。归档后从默认列表隐藏，不参与统计指标。历史数据保留。
        </p>
        <Note>归档后无法在 v1 中恢复显示。如确需取消归档，请操作 SQLite 文件。</Note>
      </div>
    </Modal>
  );
}
