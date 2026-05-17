import { z } from 'zod';

const Ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式必须是 YYYY-MM-DD');
const PositiveInt = z.number().int().positive();
const NonNegInt = z.number().int().min(0);

export const Kind = z.enum(['asset', 'liability']);

export const CreateCategoryInput = z.object({
  name: z.string().min(1, '类别名不能为空').max(40),
  kind: Kind,
});
export type CreateCategoryInput = z.infer<typeof CreateCategoryInput>;

export const UpdateCategoryInput = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(40).optional(),
  kind: Kind.optional(),
});
export type UpdateCategoryInput = z.infer<typeof UpdateCategoryInput>;

export const CreateAccountInput = z.object({
  name: z.string().min(1).max(60),
  categoryId: z.string().min(1),
  initialBalance: NonNegInt,
  balanceDate: Ymd,
  note: z.string().nullable(),
});
export type CreateAccountInput = z.infer<typeof CreateAccountInput>;

export const UpdateAccountInput = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60).optional(),
  categoryId: z.string().min(1).optional(),
  note: z.string().nullable().optional(),
});
export type UpdateAccountInput = z.infer<typeof UpdateAccountInput>;

export const UpdateBalanceInput = z.object({
  accountId: z.string().min(1),
  balance: NonNegInt,
  snapshotDate: Ymd,
  note: z.string().nullable(),
});
export type UpdateBalanceInput = z.infer<typeof UpdateBalanceInput>;

export const TxnType = z.enum(['income', 'expense', 'investment_return', 'transfer']);

export const CreateTransactionInput = z
  .object({
    type: TxnType,
    amount: PositiveInt,
    date: Ymd,
    sourceAccountId: z.string().min(1),
    targetAccountId: z.string().min(1).nullable(),
    note: z.string().nullable(),
  })
  .refine((v) => (v.type === 'transfer' ? v.targetAccountId !== null : true), {
    message: '转账必须有目标账户',
    path: ['targetAccountId'],
  })
  .refine((v) => (v.type === 'transfer' ? v.targetAccountId !== v.sourceAccountId : true), {
    message: '转账的来源与目标账户不能相同',
    path: ['targetAccountId'],
  })
  .refine((v) => (v.type !== 'transfer' ? v.targetAccountId === null : true), {
    message: '单账户事件不应该有目标账户',
    path: ['targetAccountId'],
  })
  .refine((v) => v.date <= new Date().toISOString().slice(0, 10), {
    message: '流水日期不能晚于今天',
    path: ['date'],
  });
export type CreateTransactionInput = z.infer<typeof CreateTransactionInput>;

export const UpdateTransactionInput = CreateTransactionInput.and(
  z.object({ id: z.string().min(1) }),
);
export type UpdateTransactionInput = z.infer<typeof UpdateTransactionInput>;

export const CreateGoalInput = z
  .object({
    startNetWorth: z.number().int(),
    targetNetWorth: z.number().int(),
    startDate: Ymd,
    targetDate: Ymd,
  })
  .refine((v) => v.targetDate > v.startDate, {
    message: '目标日期必须晚于起始日期',
    path: ['targetDate'],
  })
  .refine((v) => v.targetNetWorth > v.startNetWorth, {
    message: '目标净资产必须大于起始净资产',
    path: ['targetNetWorth'],
  });
export type CreateGoalInput = z.infer<typeof CreateGoalInput>;

export const UpdateGoalInput = CreateGoalInput.and(z.object({ id: z.string().min(1) }));
export type UpdateGoalInput = z.infer<typeof UpdateGoalInput>;
