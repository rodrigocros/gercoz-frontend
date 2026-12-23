import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateInventoryQueries } from '@/lib/invalidation';
import type {
  CloseDeviationInput,
  CreateDeviationInput,
  GenerateDeviationMovementInput,
  DeviationDetail,
  DeviationListFilters,
  DeviationSummary,
  DeviationTransitionInput,
  VerifyDeviationInput,
} from '@/types/deviation';

const invalidateDeviations = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ['deviations'] });
  qc.invalidateQueries({ queryKey: ['production'] });
};

export const useDeviations = (filters: DeviationListFilters) =>
  useQuery<DeviationSummary[]>({
    queryKey: ['deviations', 'list', filters],
    queryFn: () =>
      api.get('/deviations', { params: filters }).then((r) => r.data),
  });

export const useDeviation = (id: string) =>
  useQuery<DeviationDetail>({
    queryKey: ['deviations', 'detail', id],
    queryFn: () => api.get(`/deviations/${id}`).then((r) => r.data),
    enabled: !!id,
  });

export const useCreateDeviation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateDeviationInput) =>
      api.post('/deviations', input).then((r) => r.data),
    onSuccess: () => invalidateDeviations(qc),
  });
};

export const useTransitionDeviation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: DeviationTransitionInput & { id: string }) =>
      api.post(`/deviations/${id}/transition`, input).then((r) => r.data),
    onSuccess: () => invalidateDeviations(qc),
  });
};

export const useVerifyDeviation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: VerifyDeviationInput & { id: string }) =>
      api.post(`/deviations/${id}/verify`, input).then((r) => r.data),
    onSuccess: () => invalidateDeviations(qc),
  });
};

export const useGenerateDeviationMovement = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: GenerateDeviationMovementInput & { id: string }) =>
      api.post(`/deviations/${id}/stock-movement`, input).then((r) => r.data),
    onSuccess: () => {
      invalidateDeviations(qc);
      invalidateInventoryQueries(qc);
    },
  });
};

export const useCloseDeviation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: CloseDeviationInput & { id: string }) =>
      api.post(`/deviations/${id}/close`, input).then((r) => r.data),
    onSuccess: () => invalidateDeviations(qc),
  });
};
