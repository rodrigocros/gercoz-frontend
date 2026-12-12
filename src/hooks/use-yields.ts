import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type {
  AggregateCriteria,
  FactorInput,
  FactorStatus,
  MeasuredFactorInput,
  TrialInput,
  YieldFactor,
  YieldTrial,
} from '@/types/yields';

const invalidateYields = (qc: ReturnType<typeof useQueryClient>) =>
  qc.invalidateQueries({ queryKey: ['yields'] });

export const useYieldFactors = (params?: {
  ingredientId?: string;
  status?: FactorStatus;
}) =>
  useQuery<YieldFactor[]>({
    queryKey: ['yields', 'factors', params],
    queryFn: () => api.get('/yields/factors', { params }).then((r) => r.data),
  });

export const useYieldTrials = (params?: {
  ingredientId?: string;
  sheetRevisionId?: string;
}) =>
  useQuery<YieldTrial[]>({
    queryKey: ['yields', 'trials', params],
    queryFn: () => api.get('/yields/trials', { params }).then((r) => r.data),
  });

export const useCreateYieldFactor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: FactorInput) =>
      api.post('/yields/factors', input).then((r) => r.data),
    onSuccess: () => invalidateYields(qc),
  });
};

export const useUpdateYieldFactor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: FactorInput & { id: string }) =>
      api.patch(`/yields/factors/${id}`, input).then((r) => r.data),
    onSuccess: () => invalidateYields(qc),
  });
};

export const useApproveYieldFactor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: string }) =>
      api.post(`/yields/factors/${id}/approve`).then((r) => r.data),
    onSuccess: () => invalidateYields(qc),
  });
};

export const useDeactivateYieldFactor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: string }) =>
      api.delete(`/yields/factors/${id}`).then((r) => r.data),
    onSuccess: () => invalidateYields(qc),
  });
};

export const useCreateFactorFromTrials = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MeasuredFactorInput) =>
      api.post('/yields/factors/from-trials', input).then((r) => r.data),
    onSuccess: () => invalidateYields(qc),
  });
};

export const useCreateYieldTrial = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TrialInput) =>
      api.post('/yields/trials', input).then((r) => r.data),
    onSuccess: () => invalidateYields(qc),
  });
};

export const useAggregateTrials = () =>
  useMutation({
    mutationFn: (criteria: AggregateCriteria) =>
      api.post('/yields/trials/aggregate', criteria).then((r) => r.data),
  });
