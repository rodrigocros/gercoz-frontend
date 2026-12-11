import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface Purchase {
  id: string;
  ingredientId: string;
  supplierId: string;
  supplier?: { id: string; name: string } | null;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalValue: number;
  purchasedAt: string;
  source: 'MANUAL' | 'INVOICE';
  invoiceNumber?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface PurchaseParams {
  from?: string;
  to?: string;
}

export interface CreatePurchaseInput {
  supplierId: string;
  quantity: number;
  totalValue: number;
  purchasedAt?: string;
  notes?: string;
}

export const useIngredientPurchases = (
  ingredientId: string,
  params?: PurchaseParams,
) =>
  useQuery({
    queryKey: ['purchases', ingredientId, params],
    queryFn: () =>
      api.get(`/ingredients/${ingredientId}/purchases`, { params }).then((r) => r.data),
    enabled: !!ingredientId,
  });

export const useCreatePurchase = (ingredientId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreatePurchaseInput) =>
      api.post(`/ingredients/${ingredientId}/purchases`, data).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchases'] });
      qc.invalidateQueries({ queryKey: ['ingredients'] });
    },
  });
};

export const useDeletePurchase = (ingredientId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (purchaseId: string) =>
      api.delete(`/ingredients/${ingredientId}/purchases/${purchaseId}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['purchases'] });
      qc.invalidateQueries({ queryKey: ['ingredients'] });
    },
  });
};
