import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateInventoryQueries } from '@/lib/invalidation';
import type { PurchaseOrderStatus } from '@/lib/purchase-orders';
import type { PurchaseItemTaxDetailInput } from '@/lib/invoice-tax';
import type { SupplierHomologationStatus } from './use-suppliers';
import type { PurchaseInvoice } from './use-purchase-invoices';
import type { Unit } from '@/types/technical-sheet';

export type { PurchaseOrderStatus };

export interface PurchaseOrderListItem {
  id: string;
  number: number;
  status: PurchaseOrderStatus;
  supplier: { id: string; name: string };
  requestedByName: string;
  requestedAt: string;
  expectedDeliveryAt: string | null;
  itemsCount: number;
  estimatedTotal: number | null;
  pendingCount: number;
  hasDivergence: boolean;
}

export interface PurchaseOrderDetailItem {
  id: string;
  ingredientId: string;
  ingredientName: string;
  unit: Unit;
  quantity: number;
  estimatedUnitPrice: number | null;
  receivedQuantity: number;
  pendingQuantity: number;
  overReceivedQuantity: number;
  lastInvoiceUnitPrice: number | null;
  priceDivergent: boolean;
}

export interface PurchaseOrderReceiptSummary {
  id: string;
  invoiceId: string;
  invoiceNumber: string | null;
  purchasedAt: string;
  receivedAt: string;
  receivedByName: string;
  items: Array<{
    orderItemId: string;
    quantity: number;
    invoiceUnitPrice: number;
  }>;
}

export interface PurchaseOrderDetail {
  id: string;
  number: number;
  status: PurchaseOrderStatus;
  supplier: {
    id: string;
    name: string;
    homologationStatus: SupplierHomologationStatus;
  };
  requestedBy: string;
  requestedByName: string;
  requestedAt: string;
  approvedBy: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  rejectedBy: string | null;
  rejectedByName: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  closedBy: string | null;
  closedAt: string | null;
  expectedDeliveryAt: string | null;
  notes: string | null;
  items: PurchaseOrderDetailItem[];
  receipts: PurchaseOrderReceiptSummary[];
  hasPending: boolean;
  hasDivergence: boolean;
}

export interface PurchaseOrderLookupSupplier {
  id: string;
  name: string;
  homologationStatus: SupplierHomologationStatus;
}

export interface PurchaseOrderLookupIngredient {
  id: string;
  name: string;
  unit: Unit;
  category: string | null;
}

export interface PurchaseOrderItemInput {
  ingredientId: string;
  quantity: number;
  estimatedUnitPrice?: number;
}

export interface CreatePurchaseOrderInput {
  supplierId: string;
  expectedDeliveryAt?: string;
  notes?: string;
  items: PurchaseOrderItemInput[];
}

export interface ReceivePurchaseOrderItemInput {
  orderItemId: string;
  quantity: number;
  unitPrice: number;
  lot?: string;
  expiryDate?: string;
  notes?: string;
  taxDetail?: PurchaseItemTaxDetailInput;
}

export interface ReceivePurchaseOrderInput {
  purchasedAt?: string;
  invoiceNumber?: string;
  accessKey?: string;
  freight?: number;
  discount?: number;
  taxes?: number;
  totalValue: number;
  notes?: string;
  items: ReceivePurchaseOrderItemInput[];
}

export const usePurchaseOrders = (params?: {
  status?: string;
  supplierId?: string;
}) =>
  useQuery<PurchaseOrderListItem[]>({
    queryKey: ['purchase-orders', 'list', params],
    queryFn: () =>
      api.get('/purchase-orders', { params }).then((r) => r.data),
  });

export const usePurchaseOrder = (id: string) =>
  useQuery<PurchaseOrderDetail>({
    queryKey: ['purchase-orders', 'detail', id],
    queryFn: () =>
      api.get(`/purchase-orders/${id}`).then((r) => r.data),
    enabled: !!id,
  });

export const usePurchaseOrderLookups = () =>
  useQuery<{
    suppliers: PurchaseOrderLookupSupplier[];
    ingredients: PurchaseOrderLookupIngredient[];
  }>({
    queryKey: ['purchase-orders', 'lookups'],
    queryFn: async () => {
      const [suppliers, ingredients] = await Promise.all([
        api
          .get('/purchase-orders/lookups/suppliers')
          .then((r) => r.data),
        api
          .get('/purchase-orders/lookups/ingredients')
          .then((r) => r.data),
      ]);
      return { suppliers, ingredients };
    },
  });

const invalidateOrders = (qc: {
  invalidateQueries: (filters: { queryKey: string[] }) => unknown;
}) => qc.invalidateQueries({ queryKey: ['purchase-orders'] });

export const useCreatePurchaseOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePurchaseOrderInput) =>
      api.post('/purchase-orders', input).then((r) => r.data),
    onSuccess: () => {
      invalidateOrders(qc);
      invalidateInventoryQueries(qc);
    },
  });
};

export const useUpdatePurchaseOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: Partial<CreatePurchaseOrderInput> & { id: string }) =>
      api.patch(`/purchase-orders/${id}`, input).then((r) => r.data),
    onSuccess: () => {
      invalidateOrders(qc);
      invalidateInventoryQueries(qc);
    },
  });
};

export const useApprovePurchaseOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post(`/purchase-orders/${id}/approve`).then((r) => r.data),
    onSuccess: () => invalidateOrders(qc),
  });
};

export const useRejectPurchaseOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api
        .post(`/purchase-orders/${id}/reject`, { reason })
        .then((r) => r.data),
    onSuccess: () => invalidateOrders(qc),
  });
};

export const useCancelPurchaseOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post(`/purchase-orders/${id}/cancel`).then((r) => r.data),
    onSuccess: () => invalidateOrders(qc),
  });
};

export const useClosePurchaseOrder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post(`/purchase-orders/${id}/close`).then((r) => r.data),
    onSuccess: () => invalidateOrders(qc),
  });
};

export const useReceivePurchaseOrder = () => {
  const qc = useQueryClient();
  return useMutation<
    { invoice: PurchaseInvoice; order: PurchaseOrderDetail },
    unknown,
    ReceivePurchaseOrderInput & { id: string }
  >({
    mutationFn: ({ id, ...input }) =>
      api.post(`/purchase-orders/${id}/receipts`, input).then((r) => r.data),
    onSuccess: () => {
      invalidateOrders(qc);
      invalidateInventoryQueries(qc);
    },
  });
};
