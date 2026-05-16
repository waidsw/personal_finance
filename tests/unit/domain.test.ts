import { describe, it, expectTypeOf } from 'vitest';
import type {
  AccountKind,
  TransactionType,
  Account,
  AccountWithKind,
  Category,
  Transaction,
  BalanceSnapshot,
  Goal,
} from '@shared/domain';

describe('domain types compile', () => {
  it('AccountKind 是 asset | liability', () => {
    expectTypeOf<AccountKind>().toEqualTypeOf<'asset' | 'liability'>();
  });
  it('TransactionType 是 4 种', () => {
    expectTypeOf<TransactionType>().toEqualTypeOf<
      'income' | 'expense' | 'investment_return' | 'transfer'
    >();
  });
  it('AccountWithKind 扩展自 Account', () => {
    type Diff = Omit<AccountWithKind, keyof Account>;
    expectTypeOf<Diff>().toEqualTypeOf<{ categoryName: string; kind: AccountKind }>();
  });
});
