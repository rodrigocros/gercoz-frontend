import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateInventoryQueries } from '@/lib/invalidation';
import type { Unit } from '@/types/technical-sheet';

export interface OrderItem {
  id: string;
  itemId: string;
  productId: string;
  name: string;
  unit: Unit | null;
  quantity: number;
  unitPrice: number;
  notes?: string | null;
  theoreticalUnitCost: number | null;
  actualUnitCost: number | null;
  theoreticalSource: string | null;
  sheetRevisionId: string | null;
  theoreticalCost: number;
  actualCost: number;
}

export interface Order {
  id: string;
  orderNumber: number;
  type: 'MESA' | 'BALCAO';
  tableNumber?: number | null;
  status: 'PENDING' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';
  notes?: string | null;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  total: number;
  businessDate?: string | null;
  createdAt: string;
  closedAt?: string | null;
}

export interface CreateOrderItemInput {
  itemId: string;
  quantity: number;
  notes?: string;
}

export interface CreateOrderInput {
  type: 'MESA' | 'BALCAO';
  tableNumber?: number | null;
  notes?: string;
  discount?: number;
  items: CreateOrderItemInput[];
}

const invalidateOrderCaches = (
  qc: ReturnType<typeof useQueryClient>,
): void => {
  qc.invalidateQueries({ queryKey: ['orders'] });
  invalidateInventoryQueries(qc);
};

export const useOrders = (params?: { status?: string; type?: string }) =>
  useQuery({
    queryKey: ['orders', params],
    queryFn: () => api.get('/orders', { params }).then((r) => r.data),
    refetchInterval: 30_000,
  });

export const useCreateOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateOrderInput) =>
      api.post('/orders', data).then((r) => r.data),
    onSuccess: () => invalidateOrderCaches(qc),
  });
};

export const useUpdateOrderStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/orders/${id}/status`, { status }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['orders'] }),
  });
};

export const useCancelOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id }: { id: string }) =>
      api.patch(`/orders/${id}/cancel`).then((r) => r.data),
    onSuccess: () => invalidateOrderCaches(qc),
  });
};

export const useAddOrderItem = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      itemId,
      quantity,
      notes,
    }: {
      orderId: string;
      itemId: string;
      quantity: number;
      notes?: string;
    }) =>
      api
        .post(`/orders/${orderId}/items`, {
          itemId,
          quantity,
          ...(notes !== undefined ? { notes } : {}),
        })
        .then((r) => r.data),
    onSuccess: () => invalidateOrderCaches(qc),
  });
};

export const useRemoveOrderItem = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      orderItemId,
    }: {
      orderId: string;
      orderItemId: string;
    }) =>
      api
        .delete(`/orders/${orderId}/items/${orderItemId}`)
        .then((r) => r.data),
    onSuccess: () => invalidateOrderCaches(qc),
  });
};
