import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateInventoryQueries } from '@/lib/invalidation';
import type {
  CountItemInput,
  CreateCountInput,
  InventoryCountFilters,
  InventoryCountView,
  InventorySchedule,
  InventoryView,
  ManagerCount,
  SectorPolicy,
  UpsertSectorPolicyInput,
  ValidateCountInput,
} from '@/types/inventory';

const INVENTORY_COUNT_KEYS: string[][] = [
  ['inventory', 'schedule'],
  ['inventory', 'counts'],
  ['inventory', 'count'],
  ['inventory', 'sector-policies'],
];

const invalidateCountQueries = (qc: QueryClient) => {
  for (const queryKey of INVENTORY_COUNT_KEYS) {
    qc.invalidateQueries({ queryKey });
  }
  invalidateInventoryQueries(qc);
  qc.invalidateQueries({ queryKey: ['cmv'] });
};

const invalidatePolicyQueries = (qc: QueryClient) => {
  qc.invalidateQueries({ queryKey: ['inventory', 'sector-policies'] });
  qc.invalidateQueries({ queryKey: ['inventory', 'schedule'] });
};

export const useInventorySchedule = (date: string, view: InventoryView) =>
  useQuery<InventorySchedule>({
    queryKey: ['inventory', 'schedule', date, view],
    queryFn: () =>
      api
        .get('/inventory/schedule', { params: { date, view } })
        .then((r) => r.data),
  });

export const useInventoryCounts = (filters: InventoryCountFilters) =>
  useQuery<InventoryCountView[]>({
    queryKey: ['inventory', 'counts', filters],
    queryFn: () =>
      api.get('/inventory/counts', { params: filters }).then((r) => r.data),
  });

export const useInventoryCount = (id: string, view: InventoryView) =>
  useQuery<InventoryCountView>({
    queryKey: ['inventory', 'count', id, view],
    queryFn: () =>
      api
        .get(`/inventory/counts/${id}`, { params: { view } })
        .then((r) => r.data),
    enabled: !!id,
  });

export const useSectorPolicies = () =>
  useQuery<SectorPolicy[]>({
    queryKey: ['inventory', 'sector-policies'],
    queryFn: () =>
      api.get('/inventory/sector-policies').then((r) => r.data),
  });

export const useCreateCount = () => {
  const qc = useQueryClient();
  return useMutation<ManagerCount, Error, CreateCountInput>({
    mutationFn: (data) =>
      api.post('/inventory/counts', data).then((r) => r.data),
    onSuccess: () => invalidateCountQueries(qc),
  });
};

export const useCountItem = () => {
  const qc = useQueryClient();
  return useMutation<
    unknown,
    Error,
    CountItemInput & { id: string; itemId: string }
  >({
    mutationFn: ({ id, itemId, ...input }) =>
      api
        .post(`/inventory/counts/${id}/items/${itemId}/count`, input)
        .then((r) => r.data),
    onSuccess: () => invalidateCountQueries(qc),
  });
};

export const useRequestRecount = () => {
  const qc = useQueryClient();
  return useMutation<
    ManagerCount,
    Error,
    { id: string; itemId: string; reason?: string }
  >({
    mutationFn: ({ id, itemId, reason }) => {
      const body =
        reason !== undefined && reason.trim() !== ''
          ? { reason: reason.trim() }
          : {};
      return api
        .post(`/inventory/counts/${id}/items/${itemId}/recount`, body)
        .then((r) => r.data);
    },
    onSuccess: () => invalidateCountQueries(qc),
  });
};

export const useExcludeItem = () => {
  const qc = useQueryClient();
  return useMutation<
    ManagerCount,
    Error,
    { id: string; itemId: string; reason: string }
  >({
    mutationFn: ({ id, itemId, reason }) =>
      api
        .post(`/inventory/counts/${id}/items/${itemId}/exclude`, { reason })
        .then((r) => r.data),
    onSuccess: () => invalidateCountQueries(qc),
  });
};

export const useValidateCount = () => {
  const qc = useQueryClient();
  return useMutation<
    ManagerCount,
    Error,
    ValidateCountInput & { id: string }
  >({
    mutationFn: ({ id, ...input }) =>
      api.post(`/inventory/counts/${id}/validate`, input).then((r) => r.data),
    onSuccess: () => invalidateCountQueries(qc),
  });
};

export const useCancelCount = () => {
  const qc = useQueryClient();
  return useMutation<ManagerCount, Error, string>({
    mutationFn: (id) =>
      api.post(`/inventory/counts/${id}/cancel`).then((r) => r.data),
    onSuccess: () => invalidateCountQueries(qc),
  });
};

export const useUpsertSectorPolicy = () => {
  const qc = useQueryClient();
  return useMutation<SectorPolicy, Error, UpsertSectorPolicyInput>({
    mutationFn: (data) =>
      api.put('/inventory/sector-policies', data).then((r) => r.data),
    onSuccess: () => invalidatePolicyQueries(qc),
  });
};
