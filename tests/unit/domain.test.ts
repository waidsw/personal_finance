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
  it('所有领域类型可导入且 Transaction.type 绑定 TransactionType', () => {
    expectTypeOf<Category>().not.toBeAny();
    expectTypeOf<Transaction>().not.toBeAny();
    expectTypeOf<BalanceSnapshot>().not.toBeAny();
    expectTypeOf<Goal>().not.toBeAny();
    expectTypeOf<Transaction['type']>().toEqualTypeOf<TransactionType>();
  });
});
