import { useState } from 'react';
import { Card } from '@renderer/components/Card';
import { Button } from '@renderer/components/Button';
import { Field, TextInput } from '@renderer/components/Field';
import { Note } from '@renderer/components/Note';
import { Badge } from '@renderer/components/Badge';
import { Modal } from '@renderer/components/Modal';
import {
  useCategoriesQuery,
  useCreateCategoryMutation,
  useDeleteCategoryMutation,
  useUpdateCategoryMutation,
} from '@renderer/lib/queries';
import type { AccountKind } from '@shared/domain';

export function CategoryEditor(): React.JSX.Element {
  const { data: cats } = useCategoriesQuery();
  const create = useCreateCategoryMutation();
  const update = useUpdateCategoryMutation();
  const del = useDeleteCategoryMutation();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AccountKind>('asset');
  const [err, setErr] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  async function add(): Promise<void> {
    setErr(null);
    if (!name.trim()) {
      setErr('类别名不能为空');
      return;
    }
    try {
      await create.mutateAsync({ name: name.trim(), kind });
      setName('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function tryDelete(id: string): Promise<void> {
    setErr(null);
    try {
      await del.mutateAsync(id);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setErr(msg === 'CONFLICT' ? '该类别有关联账户，请先迁移或归档账户' : msg);
    }
  }

  async function saveRename(): Promise<void> {
    if (!renaming) return;
    const nm = renaming.name.trim();
    if (!nm) {
      setRenaming(null);
      return;
    }
    setErr(null);
    try {
      await update.mutateAsync({ id: renaming.id, name: nm });
      setRenaming(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setRenaming(null);
    }
  }

  return (
    <Card title="资产类别">
      <ul className="cat-list">
        {(cats ?? []).map((c) => (
          <li key={c.id} className="cat-item">
            <span className="cat-item__name">{c.name}</span>
            <span className="cat-item__kind">
              <Badge tone={c.kind === 'asset' ? 'green' : 'red'}>
                {c.kind === 'asset' ? '资产' : '负债'}
              </Badge>
              {c.isPreset && <Badge tone="gray">预置</Badge>}
            </span>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
              <Button
                variant="ghost"
                size="sm"
                disabled={c.isPreset}
                title={c.isPreset ? '预置类别不可重命名' : undefined}
                onClick={() => setRenaming({ id: c.id, name: c.name })}
              >
                重命名
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={c.isPreset}
                title={c.isPreset ? '预置类别不可删除' : undefined}
                onClick={() => {
                  void tryDelete(c.id);
                }}
              >
                删除
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', marginTop: 16 }}>
        <Field label="新类别名称">
          <TextInput
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="如 加密货币"
          />
        </Field>
        <Field label="类型">
          <select
            className="select"
            value={kind}
            onChange={(e) => setKind(e.target.value as AccountKind)}
          >
            <option value="asset">资产</option>
            <option value="liability">负债</option>
          </select>
        </Field>
        <Button
          variant="primary"
          onClick={() => {
            void add();
          }}
        >
          添加
        </Button>
      </div>
      {err && <Note tone="warn">{err}</Note>}

      {renaming && (
        <Modal
          open
          title="重命名类别"
          size="sm"
          onClose={() => setRenaming(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setRenaming(null)}>
                取消
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  void saveRename();
                }}
              >
                保存
              </Button>
            </>
          }
        >
          <Field label="新名称">
            <TextInput
              value={renaming.name}
              autoFocus
              onChange={(e) => setRenaming({ ...renaming, name: e.target.value })}
            />
          </Field>
        </Modal>
      )}
    </Card>
  );
}
