import type { AccountWithKind } from '@shared/domain';

export interface StructureBucket {
  categoryId: string;
  categoryName: string;
  total: number;
}

export interface AssetStructure {
  assets: StructureBucket[];
  liabilities: StructureBucket[];
}

export function structureByCategory(accounts: AccountWithKind[]): AssetStructure {
  const assets = new Map<string, StructureBucket>();
  const liabilities = new Map<string, StructureBucket>();
  for (const a of accounts) {
    if (a.archivedAt) continue;
    const bucket = a.kind === 'asset' ? assets : liabilities;
    const cur = bucket.get(a.categoryId) ?? {
      categoryId: a.categoryId,
      categoryName: a.categoryName,
      total: 0,
    };
    cur.total += a.balance;
    bucket.set(a.categoryId, cur);
  }
  const sortDesc = (arr: StructureBucket[]): StructureBucket[] =>
    arr.sort((x, y) => y.total - x.total);
  return {
    assets: sortDesc([...assets.values()]),
    liabilities: sortDesc([...liabilities.values()]),
  };
}
