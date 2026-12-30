import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { downloadBlob } from '@/lib/download';
import { invalidateInventoryQueries } from '@/lib/invalidation';
import type {
  ApprovedRevisionOption,
  CloseAllocationPreview,
  CloseProductionOrderInput,
  ConsumptionInput,
  ConsumptionPreview,
  ConsumptionUpdateInput,
  ControlInput,
  CorrectProductionOrderInput,
  CreateProductionOrderInput,
  ProductionOrderDetail,
  ProductionPreviewInput,
  ProductionStatus,
  UpdateProductionOrderInput,
} from '@/types/production';

const invalidateProduction = (qc: ReturnType<typeof useQueryClient>) =>
  invalidateInventoryQueries(qc);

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

export const useConsumptionPreview = (id: string, enabled = true) =>
  useQuery<ConsumptionPreview>({
    queryKey: ['production', 'orders', id, 'consumption-preview'],
    queryFn: () =>
      api
        .get(`/production/orders/${id}/consumption-preview`)
        .then((r) => r.data),
    enabled: !!id && enabled,
  });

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

export const useAddConsumption = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: ConsumptionInput & { id: string }) =>
      api
        .post(`/production/orders/${id}/consumptions`, input)
        .then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};

export const useUpdateConsumption = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      consumptionId,
      ...input
    }: ConsumptionUpdateInput & { id: string; consumptionId: string }) =>
      api
        .patch(`/production/orders/${id}/consumptions/${consumptionId}`, input)
        .then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};

export const useRemoveConsumption = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      consumptionId,
    }: {
      id: string;
      consumptionId: string;
    }) =>
      api
        .delete(`/production/orders/${id}/consumptions/${consumptionId}`)
        .then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};

export const useAddControl = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: ControlInput & { id: string }) =>
      api.post(`/production/orders/${id}/controls`, input).then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};

export const useCloseProductionOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: CloseProductionOrderInput & { id: string }) =>
      api.post(`/production/orders/${id}/close`, input).then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};

export const fetchAllocationPreview = (
  id: string,
  input: CloseProductionOrderInput,
): Promise<CloseAllocationPreview> =>
  api
    .post(`/production/orders/${id}/allocation-preview`, input)
    .then((r) => r.data);

export const useAllocationPreview = (
  id: string,
  input: CloseProductionOrderInput | null,
  enabled = true,
) =>
  useQuery<CloseAllocationPreview>({
    queryKey: ['production', 'orders', id, 'allocation-preview', input],
    queryFn: () => {
      if (!input) {
        return Promise.reject(new Error('Prévia de rateio sem entrada'));
      }
      return fetchAllocationPreview(id, input);
    },
    enabled: !!id && enabled && input !== null,
    retry: false,
  });

export const useCorrectProductionOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: CorrectProductionOrderInput & { id: string }) =>
      api.post(`/production/orders/${id}/correct`, input).then((r) => r.data),
    onSuccess: () => invalidateProduction(qc),
  });
};
