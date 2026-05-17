import { describe, it, expect, expectTypeOf } from 'vitest';
import { Channels } from '@shared/ipc/channels';
import { ErrCodes } from '@shared/ipc/result';
import type { IpcInput, IpcOutput } from '@shared/ipc/contract';
import type { AccountWithKind, BalanceSnapshot, Category, Goal, Transaction } from '@shared/domain';
import type {
  CreateCategoryInput,
  CreateTransactionInput,
  UpdateBalanceInput,
} from '@shared/schemas';

describe('ipc contract types', () => {
  it('CategoryList: void → Category[]', () => {
    expectTypeOf<IpcInput<typeof Channels.CategoryList>>().toEqualTypeOf<void>();
    expectTypeOf<IpcOutput<typeof Channels.CategoryList>>().toEqualTypeOf<Category[]>();
  });

  it('CategoryCreate: CreateCategoryInput → Category', () => {
    expectTypeOf<IpcInput<typeof Channels.CategoryCreate>>().toEqualTypeOf<CreateCategoryInput>();
    expectTypeOf<IpcOutput<typeof Channels.CategoryCreate>>().toEqualTypeOf<Category>();
  });

  it('AccountList: { includeArchived } → AccountWithKind[]', () => {
    expectTypeOf<IpcInput<typeof Channels.AccountList>>().toEqualTypeOf<{
      includeArchived: boolean;
    }>();
    expectTypeOf<IpcOutput<typeof Channels.AccountList>>().toEqualTypeOf<AccountWithKind[]>();
  });

  it('AccountUpdateBalance: UpdateBalanceInput → BalanceSnapshot', () => {
    expectTypeOf<
      IpcInput<typeof Channels.AccountUpdateBalance>
    >().toEqualTypeOf<UpdateBalanceInput>();
    expectTypeOf<
      IpcOutput<typeof Channels.AccountUpdateBalance>
    >().toEqualTypeOf<BalanceSnapshot>();
  });

  it('TransactionCreate: CreateTransactionInput → Transaction', () => {
    expectTypeOf<
      IpcInput<typeof Channels.TransactionCreate>
    >().toEqualTypeOf<CreateTransactionInput>();
    expectTypeOf<IpcOutput<typeof Channels.TransactionCreate>>().toEqualTypeOf<Transaction>();
  });

  it('GoalGetActive: void → Goal | null', () => {
    expectTypeOf<IpcInput<typeof Channels.GoalGetActive>>().toEqualTypeOf<void>();
    expectTypeOf<IpcOutput<typeof Channels.GoalGetActive>>().toEqualTypeOf<Goal | null>();
  });
});

describe('Channels constant', () => {
  it('all channel values are unique strings', () => {
    const values = Object.values(Channels);
    expect(new Set(values).size).toBe(values.length);
    values.forEach((v) => expect(typeof v).toBe('string'));
  });
});

describe('ErrCodes', () => {
  it('exposes the closed error code set', () => {
    expect(ErrCodes).toEqual({
      Validation: 'VALIDATION',
      NotFound: 'NOT_FOUND',
      Conflict: 'CONFLICT',
      UserCanceled: 'USER_CANCELED',
      Unknown: 'UNKNOWN',
    });
  });
});
