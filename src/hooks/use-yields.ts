import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type {
  CatalogFactorInput,
  CatalogFilters,
  PaginatedCatalogFactors,
  YieldCatalogMeta,
} from '@/types/yields';

const invalidateYields = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ['yields'] });
  qc.invalidateQueries({ queryKey: ['technical-sheets'] });
};

export const useCatalogFactors = (
  params?: CatalogFilters,
  options?: { enabled?: boolean },
) =>
  useQuery<PaginatedCatalogFactors>({
    queryKey: ['yields', 'catalog', params],
    queryFn: () => api.get('/yields/catalog', { params }).then((r) => r.data),
    enabled: options?.enabled,
  });

export const useCatalogMeta = () =>
  useQuery<YieldCatalogMeta>({
    queryKey: ['yields', 'catalog', 'meta'],
    queryFn: () => api.get('/yields/catalog/meta').then((r) => r.data),
  });

export const useCreateCatalogFactor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CatalogFactorInput) =>
      api.post('/yields/catalog', input).then((r) => r.data),
    onSuccess: () => invalidateYields(qc),
  });
};

export const useUpdateCatalogFactor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: Partial<CatalogFactorInput> & { id: string }) =>
      api.patch(`/yields/catalog/${id}`, input).then((r) => r.data),
    onSuccess: () => invalidateYields(qc),
  });
};

export const useDeleteCatalogFactor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: string }) =>
      api.delete(`/yields/catalog/${id}`).then((r) => r.data),
    onSuccess: () => invalidateYields(qc),
  });
};
