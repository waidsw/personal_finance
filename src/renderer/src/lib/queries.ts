import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import type { IpcError } from './ipc';
import { invoke } from './ipc';
import { Channels } from '@shared/ipc/channels';
import type { IpcInput, IpcOutput } from '@shared/ipc/contract';
import { qk } from './keys';

// ===== queries =====

export function useCategoriesQuery(): UseQueryResult<
  IpcOutput<typeof Channels.CategoryList>,
  IpcError
> {
  return useQuery({
    queryKey: qk.categories,
    queryFn: () => invoke(Channels.CategoryList, undefined),
  });
}

export function useAccountsQuery(
  includeArchived = false,
): UseQueryResult<IpcOutput<typeof Channels.AccountList>, IpcError> {
  return useQuery({
    queryKey: qk.accounts(includeArchived),
    queryFn: () => invoke(Channels.AccountList, { includeArchived }),
  });
}

export function useTransactionsQuery(
  filter: IpcInput<typeof Channels.TransactionList>,
): UseQueryResult<IpcOutput<typeof Channels.TransactionList>, IpcError> {
  return useQuery({
    queryKey: qk.transactions(filter),
    queryFn: () => invoke(Channels.TransactionList, filter),
  });
}

export function useMonthSummaryQuery(
  monthKey: string,
): UseQueryResult<IpcOutput<typeof Channels.TransactionMonthSummary>, IpcError> {
  return useQuery({
    queryKey: qk.monthSummary(monthKey),
    queryFn: () => invoke(Channels.TransactionMonthSummary, { monthKey }),
  });
}

export function useGoalQuery(): UseQueryResult<IpcOutput<typeof Channels.GoalGetActive>, IpcError> {
  return useQuery({
    queryKey: qk.goal(),
    queryFn: () => invoke(Channels.GoalGetActive, undefined),
  });
}

export function useDashboardStatsQuery(
  monthKey: string,
): UseQueryResult<IpcOutput<typeof Channels.StatsDashboard>, IpcError> {
  return useQuery({
    queryKey: qk.dashboardStats(monthKey),
    queryFn: () => invoke(Channels.StatsDashboard, { monthKey }),
  });
}

export function useGoalDetailQuery(
  monthKey: string,
): UseQueryResult<IpcOutput<typeof Channels.StatsGoalDetail>, IpcError> {
  return useQuery({
    queryKey: qk.goalDetail(monthKey),
    queryFn: () => invoke(Channels.StatsGoalDetail, { monthKey }),
  });
}

export function useSnapshotsQuery(
  accountId: string | null,
  limit = 6,
): UseQueryResult<IpcOutput<typeof Channels.AccountSnapshots>, IpcError> {
  return useQuery({
    enabled: !!accountId,
    queryKey: qk.snapshots(accountId ?? ''),
    queryFn: () =>
      invoke(Channels.AccountSnapshots, {
        accountId: accountId as string,
        limit,
      }),
  });
}

// ===== invalidators =====

// M8: split invalidation by mutation domain to avoid full re-renders.
// - account: accounts CRUD/archive/balance → invalidate accounts/snapshots/stats
// - transaction: txn CRUD → invalidate transactions/monthSummary (NOT stats — txn doesn't feed stats)
// - goal: goal CRUD → invalidate goal/stats
// - category: category CRUD → invalidate categories/accounts (category rename affects account display)

function useInvalidateAccountSide(): () => void {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['accounts'] });
    qc.invalidateQueries({ queryKey: ['snapshots'] });
    qc.invalidateQueries({ queryKey: ['stats'] });
  };
}

function useInvalidateTransactionSide(): () => void {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['transactions'] });
    qc.invalidateQueries({ queryKey: ['transaction-month-summary'] });
  };
}

function useInvalidateGoalSide(): () => void {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['goal'] });
    qc.invalidateQueries({ queryKey: ['stats'] });
  };
}

function useInvalidateCategorySide(): () => void {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['categories'] });
    qc.invalidateQueries({ queryKey: ['accounts'] });
  };
}

// ===== mutations =====

export function useCreateAccountMutation(): UseMutationResult<
  IpcOutput<typeof Channels.AccountCreate>,
  IpcError,
  IpcInput<typeof Channels.AccountCreate>
> {
  const invalidate = useInvalidateAccountSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.AccountCreate>) =>
      invoke(Channels.AccountCreate, input),
    onSuccess: invalidate,
  });
}

export function useUpdateAccountMutation(): UseMutationResult<
  IpcOutput<typeof Channels.AccountUpdate>,
  IpcError,
  IpcInput<typeof Channels.AccountUpdate>
> {
  const invalidate = useInvalidateAccountSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.AccountUpdate>) =>
      invoke(Channels.AccountUpdate, input),
    onSuccess: invalidate,
  });
}

export function useArchiveAccountMutation(): UseMutationResult<
  IpcOutput<typeof Channels.AccountArchive>,
  IpcError,
  string
> {
  const invalidate = useInvalidateAccountSide();
  return useMutation({
    mutationFn: (id: string) => invoke(Channels.AccountArchive, { id }),
    onSuccess: invalidate,
  });
}

export function useDeleteAccountMutation(): UseMutationResult<
  IpcOutput<typeof Channels.AccountDelete>,
  IpcError,
  string
> {
  const invalidate = useInvalidateAccountSide();
  return useMutation({
    mutationFn: (id: string) => invoke(Channels.AccountDelete, { id }),
    onSuccess: invalidate,
  });
}

export function useUpdateBalanceMutation(): UseMutationResult<
  IpcOutput<typeof Channels.AccountUpdateBalance>,
  IpcError,
  IpcInput<typeof Channels.AccountUpdateBalance>
> {
  const invalidate = useInvalidateAccountSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.AccountUpdateBalance>) =>
      invoke(Channels.AccountUpdateBalance, input),
    onSuccess: invalidate,
  });
}

export function useCreateTransactionMutation(): UseMutationResult<
  IpcOutput<typeof Channels.TransactionCreate>,
  IpcError,
  IpcInput<typeof Channels.TransactionCreate>
> {
  const invalidate = useInvalidateTransactionSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.TransactionCreate>) =>
      invoke(Channels.TransactionCreate, input),
    onSuccess: invalidate,
  });
}

export function useUpdateTransactionMutation(): UseMutationResult<
  IpcOutput<typeof Channels.TransactionUpdate>,
  IpcError,
  IpcInput<typeof Channels.TransactionUpdate>
> {
  const invalidate = useInvalidateTransactionSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.TransactionUpdate>) =>
      invoke(Channels.TransactionUpdate, input),
    onSuccess: invalidate,
  });
}

export function useDeleteTransactionMutation(): UseMutationResult<
  IpcOutput<typeof Channels.TransactionDelete>,
  IpcError,
  string
> {
  const invalidate = useInvalidateTransactionSide();
  return useMutation({
    mutationFn: (id: string) => invoke(Channels.TransactionDelete, { id }),
    onSuccess: invalidate,
  });
}

export function useCreateGoalMutation(): UseMutationResult<
  IpcOutput<typeof Channels.GoalCreate>,
  IpcError,
  IpcInput<typeof Channels.GoalCreate>
> {
  const invalidate = useInvalidateGoalSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.GoalCreate>) => invoke(Channels.GoalCreate, input),
    onSuccess: invalidate,
  });
}

export function useUpdateGoalMutation(): UseMutationResult<
  IpcOutput<typeof Channels.GoalUpdate>,
  IpcError,
  IpcInput<typeof Channels.GoalUpdate>
> {
  const invalidate = useInvalidateGoalSide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.GoalUpdate>) => invoke(Channels.GoalUpdate, input),
    onSuccess: invalidate,
  });
}

export function useDeleteGoalMutation(): UseMutationResult<
  IpcOutput<typeof Channels.GoalDelete>,
  IpcError,
  string
> {
  const invalidate = useInvalidateGoalSide();
  return useMutation({
    mutationFn: (id: string) => invoke(Channels.GoalDelete, { id }),
    onSuccess: invalidate,
  });
}

export function useCreateCategoryMutation(): UseMutationResult<
  IpcOutput<typeof Channels.CategoryCreate>,
  IpcError,
  IpcInput<typeof Channels.CategoryCreate>
> {
  const invalidate = useInvalidateCategorySide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.CategoryCreate>) =>
      invoke(Channels.CategoryCreate, input),
    onSuccess: invalidate,
  });
}

export function useUpdateCategoryMutation(): UseMutationResult<
  IpcOutput<typeof Channels.CategoryUpdate>,
  IpcError,
  IpcInput<typeof Channels.CategoryUpdate>
> {
  const invalidate = useInvalidateCategorySide();
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.CategoryUpdate>) =>
      invoke(Channels.CategoryUpdate, input),
    onSuccess: invalidate,
  });
}

export function useDeleteCategoryMutation(): UseMutationResult<
  IpcOutput<typeof Channels.CategoryDelete>,
  IpcError,
  string
> {
  const invalidate = useInvalidateCategorySide();
  return useMutation({
    mutationFn: (id: string) => invoke(Channels.CategoryDelete, { id }),
    onSuccess: invalidate,
  });
}

export function useExportCsvMutation(): UseMutationResult<
  IpcOutput<typeof Channels.CsvExport>,
  IpcError,
  IpcInput<typeof Channels.CsvExport>
> {
  return useMutation({
    mutationFn: (input: IpcInput<typeof Channels.CsvExport>) => invoke(Channels.CsvExport, input),
  });
}
