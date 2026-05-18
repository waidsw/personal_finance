import { useState } from 'react';
import { Modal } from '@renderer/components/Modal';
import { Button } from '@renderer/components/Button';
import { Note } from '@renderer/components/Note';
import { useExportCsvMutation } from '@renderer/lib/queries';
import type { IpcOutput } from '@shared/ipc/contract';
import type { Channels } from '@shared/ipc/channels';

const TABLES = [
  { key: 'accounts', label: 'accounts.csv' },
  { key: 'categories', label: 'categories.csv' },
  { key: 'transactions', label: 'transactions.csv' },
  { key: 'snapshots', label: 'balance_snapshots.csv' },
  { key: 'goals', label: 'goals.csv' },
] as const;

type TableKey = (typeof TABLES)[number]['key'];

type ExportResult = IpcOutput<typeof Channels.CsvExport>;

export function ExportCsvModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const m = useExportCsvMutation();
  const [selected, setSelected] = useState<Record<TableKey, boolean>>({
    accounts: true,
    categories: true,
    transactions: true,
    snapshots: true,
    goals: true,
  });
  const [result, setResult] = useState<ExportResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function submit(): Promise<void> {
    setErr(null);
    const tables = TABLES.filter((t) => selected[t.key]).map((t) => t.key);
    if (tables.length === 0) {
      setErr('至少选一张表');
      return;
    }
    try {
      const r = await m.mutateAsync({ tables });
      setResult(r);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg === 'USER_CANCELED') {
        onClose();
        return;
      }
      setErr(msg);
    }
  }

  return (
    <Modal
      open={open}
      title="导出 CSV"
      size="md"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {result ? '关闭' : '取消'}
          </Button>
          {!result && (
            <Button
              variant="primary"
              onClick={() => {
                void submit();
              }}
            >
              导出
            </Button>
          )}
        </>
      }
    >
      <p className="modal__subtitle">选择要导出的数据表</p>
      <ul className="check-list">
        {TABLES.map((t) => (
          <li key={t.key} className="check-list__item">
            <input
              type="checkbox"
              checked={selected[t.key]}
              onChange={(e) => setSelected((s) => ({ ...s, [t.key]: e.target.checked }))}
            />
            <span className="check-list__name">{t.label}</span>
          </li>
        ))}
      </ul>
      {err && <Note tone="warn">{err}</Note>}
      {result && (
        <>
          <Note>已导出到 {result.outputDir}</Note>
          <ul className="cat-list" style={{ marginTop: 8 }}>
            {result.files.map((f) => (
              <li key={f.path} className="cat-item">
                <span className="cat-item__name">{f.table}.csv</span>
                <span className="text-secondary" style={{ fontSize: 12 }}>
                  {f.rowCount} 行
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}
