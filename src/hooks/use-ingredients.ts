import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateInventoryQueries } from '@/lib/invalidation';
import type { InventoryFrequency, ItemKind } from '@/types/item';

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  costPrice: number;
  stock: number;
  minStock: number;
  supplierId?: string | null;
  supplier?: { id: string; name: string } | null;
  category?: string | null;
  purchaseCount?: number;
  isActive: boolean;
  priceHistory?: { price: number; changedAt: string }[];
  // Campos aditivos do Item unificado (aliases /ingredients retornam ItemView-like).
  code?: string | null;
  description?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  canPurchase?: boolean;
  canProduce?: boolean;
  canIngredient?: boolean;
  canSell?: boolean;
  kind?: ItemKind;
  salePrice?: number;
  preparationTime?: number;
  storageSector?: string | null;
  inventoryFrequency?: InventoryFrequency | null;
  archivedAt?: string | null;
}

export interface PriceHistoryEntry {
  id: string;
  ingredientId: string;
  supplierId?: string | null;
  price: number;
  changedAt: string;
  changedBy?: string | null;
  supplier?: { id: string; name: string } | null;
  user?: { id: string; name: string } | null;
}

export const useIngredients = (params?: { isActive?: boolean; name?: string }) =>
  useQuery({
    queryKey: ['ingredients', params],
    queryFn: () => api.get('/ingredients', { params }).then((r) => r.data),
  });

export const useIngredient = (id: string) =>
  useQuery({
    queryKey: ['ingredients', id],
    queryFn: () => api.get(`/ingredients/${id}`).then((r) => r.data),
    enabled: !!id,
  });

export const useIngredientPriceHistory = (id: string) =>
  useQuery<PriceHistoryEntry[]>({
    queryKey: ['ingredient-price-history', id],
    queryFn: () => api.get(`/ingredients/${id}/price-history`).then((r) => r.data),
    enabled: !!id,
  });

export const useCreateIngredient = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Ingredient>) =>
      api.post('/ingredients', data).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};

export const useUpdateIngredient = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<Ingredient> & { id: string }) =>
      api.patch(`/ingredients/${id}`, data).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};

export const useDeleteIngredient = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/ingredients/${id}`).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};

export const useAdjustStock = (ingredientId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { quantity: number; reason: string }) =>
      api
        .post(`/ingredients/${ingredientId}/stock/adjustment`, input)
        .then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};

export const useRegisterStockLoss = (ingredientId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { quantity: number; reason: string }) =>
      api
        .post(`/ingredients/${ingredientId}/stock/loss`, input)
        .then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};

export type IngredientImportStatus =
  | 'NEW'
  | 'EXISTING'
  | 'DUPLICATE'
  | 'INVALID';

export interface IngredientImportPreviewRow {
  line: number;
  name: string;
  category: string | null;
  unit: string;
  minStock: number;
  status: IngredientImportStatus;
  errors: string[];
}

export interface IngredientImportPreview {
  totalRows: number;
  newCount: number;
  existingCount: number;
  duplicateCount: number;
  invalidCount: number;
  byCategory: Array<{ category: string; count: number }>;
  rows: IngredientImportPreviewRow[];
}

export interface IngredientImportResult {
  createdCount: number;
  skippedCount: number;
  byCategory: Array<{ category: string; count: number }>;
}

export interface IngredientImportInput {
  csv: string;
  filename?: string;
}

export const usePreviewIngredientImport = () =>
  useMutation({
    mutationFn: (input: IngredientImportInput) =>
      api.post('/ingredients/import/preview', input).then((r) => r.data),
  });

export const useImportIngredients = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: IngredientImportInput) =>
      api.post('/ingredients/import', input).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};
