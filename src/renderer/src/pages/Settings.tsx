import { useState } from 'react';
import { PageHeader } from '@renderer/components/PageHeader';
import { Card } from '@renderer/components/Card';
import { Button } from '@renderer/components/Button';
import { Badge } from '@renderer/components/Badge';
import { CategoryEditor } from './settings/CategoryEditor';
import { ExportCsvModal } from './settings/ExportCsvModal';

export default function Settings(): React.JSX.Element {
  const [exportOpen, setExportOpen] = useState(false);
  return (
    <>
      <PageHeader title="设置" subtitle="偏好、类别管理、本地数据" />
      <div className="grid grid--2">
        <div>
          <Card title="统计偏好">
            <dl className="stat-list">
              <div>
                <dt>货币单位</dt>
                <dd>CNY · ¥</dd>
              </div>
              <div>
                <dt>金额显示</dt>
                <dd>千分位 · 保留 2 位小数</dd>
              </div>
            </dl>
          </Card>
          <Card title="本地数据">
            <p className="text-secondary mono">
              ~/Library/Application Support/personal-finance/personal-finance.db
            </p>
            <Button variant="primary" onClick={() => setExportOpen(true)}>
              导出 CSV
            </Button>
          </Card>
          <Card title="应用信息">
            <dl className="stat-list">
              <div>
                <dt>版本</dt>
                <dd>v0.1.0</dd>
              </div>
              <div>
                <dt>运行模式</dt>
                <dd>
                  <Badge tone="gray">本地模式</Badge>
                </dd>
              </div>
            </dl>
          </Card>
        </div>
        <div>
          <CategoryEditor />
        </div>
      </div>
      {exportOpen && <ExportCsvModal open onClose={() => setExportOpen(false)} />}
    </>
  );
}
