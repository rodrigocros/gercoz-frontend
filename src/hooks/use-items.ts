import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateInventoryQueries } from '@/lib/invalidation';
import type {
  CreateItemInput,
  InventoryFrequency,
  ItemKind,
  ItemLookup,
  ItemPermission,
  ItemView,
  UpdateItemInput,
} from '@/types/item';

export interface ItemFilters {
  search?: string;
  permission?: ItemPermission;
  kind?: ItemKind;
  categoryId?: string;
  sector?: string;
  frequency?: InventoryFrequency;
  active?: boolean;
}

export const useItems = (filters?: ItemFilters) =>
  useQuery<ItemView[]>({
    queryKey: ['items', filters],
    queryFn: () => api.get('/items', { params: filters }).then((r) => r.data),
  });

export const useItem = (id: string) =>
  useQuery<ItemView>({
    queryKey: ['items', id],
    queryFn: () => api.get(`/items/${id}`).then((r) => r.data),
    enabled: !!id,
  });

export const useItemLookups = (permission?: ItemPermission) =>
  useQuery<ItemLookup[]>({
    queryKey: ['items', 'lookups', permission ?? null],
    queryFn: () =>
      api
        .get('/items/lookups', {
          params: permission ? { permission } : undefined,
        })
        .then((r) => r.data),
    staleTime: 60_000,
  });

export const useCreateItem = () => {
  const qc = useQueryClient();
  return useMutation<ItemView, Error, CreateItemInput>({
    mutationFn: (data) => api.post('/items', data).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};

export const useUpdateItem = () => {
  const qc = useQueryClient();
  return useMutation<ItemView, Error, UpdateItemInput & { id: string }>({
    mutationFn: ({ id, ...data }) =>
      api.patch(`/items/${id}`, data).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};

export const useArchiveItem = () => {
  const qc = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (id) => api.delete(`/items/${id}`).then((r) => r.data),
    onSuccess: () => invalidateInventoryQueries(qc),
  });
};
