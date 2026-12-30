import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateInventoryQueries } from '@/lib/invalidation';
import type {
  ClosePeriodInput,
  CmvDailyDay,
  CmvDailyQueryParams,
  CmvPeriod,
  CmvPeriodDetail,
  CmvPeriodFilters,
  CmvPreview,
  CmvSalesCompositionRow,
  CmvSummaryQueryParams,
  CmvSummaryResponse,
  EnsurePeriodInput,
  ReopenPeriodInput,
} from '@/types/cmv';

const CMV_QUERY_KEYS: string[][] = [
  ['cmv'],
  ['cmv', 'periods'],
  ['cmv', 'period'],
  ['cmv', 'daily'],
  ['cmv', 'summary'],
  ['cmv', 'sales-composition'],
  ['dashboard'],
];

export const invalidateCmvQueries = (
  qc: Pick<QueryClient, 'invalidateQueries'>,
): void => {
  for (const queryKey of CMV_QUERY_KEYS) {
    qc.invalidateQueries({ queryKey });
  }
  invalidateInventoryQueries(qc);
};

const hasSummaryParams = (params: CmvSummaryQueryParams): boolean => {
  if (params.date && params.date.trim() !== '') return true;
  return Boolean(
    params.from &&
      params.from.trim() !== '' &&
      params.to &&
      params.to.trim() !== '',
  );
};

export const useCmvSummary = (params: CmvSummaryQueryParams) =>
  useQuery<CmvSummaryResponse>({
    queryKey: ['cmv', 'summary', params],
    queryFn: () =>
      api.get('/cmv/summary', { params }).then((r) => r.data),
    enabled: hasSummaryParams(params),
  });

export const useCmvDaily = (params: CmvDailyQueryParams) =>
  useQuery<CmvDailyDay[]>({
    queryKey: ['cmv', 'daily', params],
    queryFn: () => api.get('/cmv/daily', { params }).then((r) => r.data),
    enabled: Boolean(params.from && params.to),
  });

export const useSalesComposition = (params: { from: string; to: string }) =>
  useQuery<CmvSalesCompositionRow[]>({
    queryKey: ['cmv', 'sales-composition', params],
    queryFn: () =>
      api.get('/cmv/sales-composition', { params }).then((r) => r.data),
    enabled: Boolean(params.from && params.to),
  });

export const useCmvPeriods = (filters: CmvPeriodFilters = {}) =>
  useQuery<CmvPeriod[]>({
    queryKey: ['cmv', 'periods', filters],
    queryFn: () =>
      api.get('/cmv/periods', { params: filters }).then((r) => r.data),
  });

export const useCmvPeriod = (id: string) =>
  useQuery<CmvPeriodDetail>({
    queryKey: ['cmv', 'period', id],
    queryFn: () => api.get(`/cmv/periods/${id}`).then((r) => r.data),
    enabled: Boolean(id),
  });

export const useEnsurePeriod = () => {
  const qc = useQueryClient();
  return useMutation<CmvPeriod, Error, EnsurePeriodInput>({
    mutationFn: (data) =>
      api.post('/cmv/periods/ensure', data).then((r) => r.data),
    onSuccess: () => invalidateCmvQueries(qc),
  });
};

export const usePreviewPeriod = () => {
  return useMutation<CmvPreview, Error, string>({
    mutationFn: (id) =>
      api.post(`/cmv/periods/${id}/preview`).then((r) => r.data),
  });
};

export const useClosePeriod = () => {
  const qc = useQueryClient();
  return useMutation<CmvPeriod, Error, ClosePeriodInput>({
    mutationFn: ({ id, openingZero }) =>
      api
        .post(`/cmv/periods/${id}/close`, openingZero ? { openingZero: true } : {})
        .then((r) => r.data),
    onSuccess: () => invalidateCmvQueries(qc),
  });
};

export const useReopenPeriod = () => {
  const qc = useQueryClient();
  return useMutation<CmvPeriod, Error, ReopenPeriodInput>({
    mutationFn: ({ id, reason }) =>
      api.post(`/cmv/periods/${id}/reopen`, { reason }).then((r) => r.data),
    onSuccess: () => invalidateCmvQueries(qc),
  });
};
