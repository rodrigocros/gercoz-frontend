import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateInventoryQueries } from '@/lib/invalidation';
import type { InventoryFrequency, ItemKind } from '@/types/item';

export interface RecipeItem {
  ingredientId: string;
  quantity: number;
  unit: string;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  categoryId?: string;
  categoryName?: string;
  salePrice: number;
  costPrice: number;
  preparationTime: number;
  isActive: boolean;
  recipeItems: RecipeItem[];
  // Campos aditivos do Item unificado (aliases /products retornam métricas do SKU).
  theoreticalCost?: number;
  stock?: number;
  archivedAt?: string | null;
  margin?: number;
  marginPct?: number;
  roi?: number;
  code?: string | null;
  minStock?: number;
  canPurchase?: boolean;
  canProduce?: boolean;
  canIngredient?: boolean;
  canSell?: boolean;
  kind?: ItemKind;
  storageSector?: string | null;
  inventoryFrequency?: InventoryFrequency | null;
}

export interface Category {
  id: string;
  name: string;
}

export const useProducts = (params?: { isActive?: boolean; categoryId?: string }) =>
  useQuery({
    queryKey: ['products', params],
    queryFn: () => api.get('/products', { params }).then((r) => r.data),
  });

export const useProduct = (id: string) =>
  useQuery({
    queryKey: ['products', id],
    queryFn: () => api.get(`/products/${id}`).then((r) => r.data),
    enabled: !!id,
  });

const dedupeCategories = (categories: Category[]): Category[] => {
  const seen = new Set<string>();
  return categories.filter((category) => {
    const key = category.name.trim().toLocaleLowerCase('pt-BR');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const useCategories = () =>
  useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: () =>
      api
        .get('/categories')
        .then((r) => dedupeCategories((r.data ?? []) as Category[])),
  });

export const useFichaTecnica = (id: string) =>
  useQuery({
    queryKey: ['ficha-tecnica', id],
    queryFn: () => api.get(`/products/${id}/ficha-tecnica`).then((r) => r.data),
    enabled: !!id,
  });

export const useCreateProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Product>) =>
      api.post('/products', data).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};

export const useUpdateProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<Product> & { id: string }) =>
      api.patch(`/products/${id}`, data).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};

export const useDeleteProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/products/${id}`).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};
