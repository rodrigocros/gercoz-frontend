import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { downloadBlob } from '@/lib/download';
import type {
  ApprovedRevisionOption,
  CreateProductionOrderInput,
  ProductionOrderDetail,
  ProductionPreviewInput,
  ProductionStatus,
  UpdateProductionOrderInput,
} from '@/types/production';

const invalidateProduction = (qc: ReturnType<typeof useQueryClient>) =>
  qc.invalidateQueries({ queryKey: ['production'] });

export interface ProductionOrderFilters {
  status?: ProductionStatus;
  from?: string;
  to?: string;
}

export const useProductionOrders = (filters: ProductionOrderFilters) =>
  useQuery<ProductionOrderDetail[]>({
    queryKey: ['production', 'orders', filters],
    queryFn: () =>
      api.get('/production/orders', { params: filters }).then((r) => r.data),
  });

export const useProductionOrder = (id: string) =>
  useQuery<ProductionOrderDetail>({
    queryKey: ['production', 'orders', id],
    queryFn: () => api.get(`/production/orders/${id}`).then((r) => r.data),
    enabled: !!id,
  });

export const useApprovedRevisions = () =>
  useQuery<ApprovedRevisionOption[]>({
    queryKey: ['technical-sheets', 'approved-revisions'],
    queryFn: () =>
      api.get('/technical-sheets/revisions/approved').then((r) => r.data),
  });

export const useCalculateProductionPreview = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ProductionPreviewInput) =>
      api.post('/technical-sheets/calculate', input).then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};

export const useCreateProductionOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProductionOrderInput) =>
      api.post('/production/orders', input).then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};

export const useUpdateProductionOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: UpdateProductionOrderInput & { id: string }) =>
      api.patch(`/production/orders/${id}`, input).then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};

export const useStartProductionOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post(`/production/orders/${id}/start`).then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};

export const useCancelProductionOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post(`/production/orders/${id}/cancel`).then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};

export const useExportProductionOrderCsv = () =>
  useMutation({
    mutationFn: ({ id, code }: { id: string; code: string }) =>
      api
        .get(`/production/orders/${id}/export`, {
          params: { format: 'csv' },
          responseType: 'blob',
        })
        .then((r) => {
          downloadBlob(r.data, `lote-${code}.csv`);
          return r.data;
        }),
  });
