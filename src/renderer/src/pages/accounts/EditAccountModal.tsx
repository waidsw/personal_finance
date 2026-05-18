import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { Badge } from '@renderer/components/Badge';
import { useCategoriesQuery, useUpdateAccountMutation } from '@renderer/lib/queries';
import { formatCents } from '@shared/money';
import { ArchiveConfirmModal } from './ArchiveConfirmModal';
import type { AccountWithKind } from '@shared/domain';

export function EditAccountModal({
  account,
  open,
  onClose,
}: {
  account: AccountWithKind;
  open: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const { data: cats } = useCategoriesQuery();
  const m = useUpdateAccountMutation();
  const [name, setName] = useState(account.name);
  const [categoryId, setCategoryId] = useState(account.categoryId);
  const [note, setNote] = useState(account.note ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const cat = cats?.find((c) => c.id === categoryId);

  async function submit(): Promise<void> {
    setErr(null);
    try {
      await m.mutateAsync({
        id: account.id,
        name: name.trim(),
        categoryId,
        note: note.trim() || null,
      });
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <>
      <Modal
        open={open && !confirmArchive}
        title="编辑账户"
        size="md"
        onClose={onClose}
        footer={
          <div className="modal__footer--split">
            <Button variant="danger" onClick={() => setConfirmArchive(true)}>
              归档账户
            </Button>
            <div style={{ display: 'flex', gap: 8 }}>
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
            </div>
          </div>
        }
      >
        <Field label="账户名称">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="资产类别" hint="切换类别会改变 asset/liability 归属，影响净资产计算">
          <select
            className="select"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            {(cats ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.kind === 'asset' ? '资产' : '负债'}
              </option>
            ))}
          </select>
        </Field>
        <Field label="类型预览">
          {cat ? (
            <Badge tone={cat.kind === 'asset' ? 'green' : 'red'}>
              {cat.kind === 'asset' ? '资产' : '负债'}
            </Badge>
          ) : null}
        </Field>
        <div className="readout">
          <span className="readout__label">当前余额</span>
          <span className="readout__value">{formatCents(account.balance)}</span>
          <span className="readout__hint">如需修改余额请使用&ldquo;更新余额&rdquo;</span>
        </div>
        <Field label="备注（可选）">
          <textarea
            className="textarea"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
        {err && <Note tone="warn">{err}</Note>}
        <Note>归档后此账户从默认列表隐藏，不参与统计，但保留历史数据。</Note>
      </Modal>
      {confirmArchive && (
        <ArchiveConfirmModal
          account={account}
          open
          onClose={() => setConfirmArchive(false)}
          onArchived={() => {
            setConfirmArchive(false);
            onClose();
          }}
        />
      )}
    </>
  );
}
