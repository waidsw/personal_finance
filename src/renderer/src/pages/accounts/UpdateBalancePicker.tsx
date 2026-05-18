import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { useAccountsQuery } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { UpdateBalanceModal } from './UpdateBalanceModal';
import type { AccountWithKind } from '@shared/domain';

export function UpdateBalancePicker({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const { data } = useAccountsQuery(false);
  const [picked, setPicked] = useState<AccountWithKind | null>(null);

  if (picked) {
    return (
      <UpdateBalanceModal
        account={picked}
        open
        onClose={() => {
          setPicked(null);
          onClose();
        }}
      />
    );
  }
  return (
    <Modal
      open={open}
      title="更新账户余额"
      subtitle="选择要更新的账户"
      size="md"
      onClose={onClose}
      footer={
        <Button variant="ghost" onClick={onClose}>
          取消
        </Button>
      }
    >
      <ul className="option-list">
        {(data ?? []).map((a) => (
          <li key={a.id} className="option-list__item" onClick={() => setPicked(a)}>
            <div className="option-list__icon" aria-hidden>
              {a.kind === 'asset' ? '💰' : '💳'}
            </div>
            <div className="option-list__body">
              <div className="option-list__name">{a.name}</div>
              <div className="option-list__meta">
                {a.categoryName} · 最后更新 {a.lastBalanceUpdateAt ?? '从未'}
              </div>
            </div>
            <div
              className={`option-list__value${a.kind === 'liability' ? ' option-list__value--negative' : ''}`}
            >
              {formatCents(a.balance)}
            </div>
            <span className="option-list__chevron" aria-hidden>
              <svg
                viewBox="0 0 24 24"
                width={16}
                height={16}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
