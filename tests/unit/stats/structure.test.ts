import { describe, it, expect } from 'vitest';
import { structureByCategory } from '@shared/stats/structure';
import type { AccountWithKind } from '@shared/domain';

const a = (
  id: string,
  categoryId: string,
  name: string,
  kind: 'asset' | 'liability',
  balance: number,
  archived = false,
): AccountWithKind => ({
  id,
  name: id,
  categoryId,
  categoryName: name,
  kind,
  balance,
  lastBalanceUpdateAt: null,
  note: null,
  archivedAt: archived ? '2026-01-01' : null,
  createdAt: '',
  updatedAt: '',
});

describe('structureByCategory', () => {
  it('按类别聚合资产与负债', () => {
    const accts: AccountWithKind[] = [
      a('1', 'cash', '现金', 'asset', 1000),
      a('2', 'cash', '现金', 'asset', 500),
      a('3', 'invest', '投资', 'asset', 2000),
      a('4', 'cc', '信用卡', 'liability', 300),
    ];
    expect(structureByCategory(accts)).toEqual({
      assets: [
        { categoryId: 'invest', categoryName: '投资', total: 2000 },
        { categoryId: 'cash', categoryName: '现金', total: 1500 },
      ],
      liabilities: [{ categoryId: 'cc', categoryName: '信用卡', total: 300 }],
    });
  });
  it('忽略归档账户', () => {
    const accts: AccountWithKind[] = [
      a('1', 'cash', '现金', 'asset', 1000),
      a('2', 'cash', '现金', 'asset', 999, true),
    ];
    expect(structureByCategory(accts).assets[0]!.total).toBe(1000);
  });
});
