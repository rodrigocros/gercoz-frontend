import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateInventoryQueries } from '@/lib/invalidation';
import type { Purchase } from './use-purchases';
import type { PurchaseItemTaxDetailInput } from '@/lib/invoice-tax';

export interface PurchaseInvoiceItem {
  id: string;
  ingredientId: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalValue: number;
  lot: string | null;
  expiryDate: string | null;
  notes: string | null;
  taxDetail?: PurchaseItemTaxDetailInput | null;
  purchaseOrderItemId?: string | null;
  ingredient?: { id: string; name: string; unit: string } | null;
}

export interface PurchaseInvoice {
  id: string;
  restaurantId: string;
  supplierId: string;
  supplier?: { id: string; name: string } | null;
  invoiceNumber: string | null;
  accessKey: string | null;
  purchasedAt: string;
  freight: number;
  discount: number;
  taxes: number;
  notes: string | null;
  totalValue: number;
  createdBy: string;
  createdAt: string;
  purchaseOrderId?: string | null;
  purchases: PurchaseInvoiceItem[];
}

export interface PurchaseInvoiceItemInput {
  ingredientId: string;
  quantity: number;
  unitPrice: number;
  lot?: string;
  expiryDate?: string;
  notes?: string;
  taxDetail?: PurchaseItemTaxDetailInput;
}

export interface CreatePurchaseInvoiceInput {
  supplierId: string;
  invoiceNumber?: string;
  accessKey?: string;
  purchasedAt?: string;
  freight?: number;
  discount?: number;
  taxes?: number;
  notes?: string;
  totalValue: number;
  items: PurchaseInvoiceItemInput[];
}

export type { Purchase };

export const usePurchaseInvoices = () =>
  useQuery<PurchaseInvoice[]>({
    queryKey: ['purchase-invoices'],
    queryFn: () => api.get('/purchase-invoices').then((r) => r.data),
  });

export const usePurchaseInvoice = (id: string) =>
  useQuery<PurchaseInvoice>({
    queryKey: ['purchase-invoices', id],
    queryFn: () =>
      api.get(`/purchase-invoices/${id}`).then((r) => r.data),
    enabled: !!id,
  });

export const useCreatePurchaseInvoice = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePurchaseInvoiceInput) =>
      api.post('/purchase-invoices', input).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};

export const useDeletePurchaseInvoice = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/purchase-invoices/${id}`).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};
