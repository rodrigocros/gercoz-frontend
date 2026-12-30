import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { Unit } from '@/types/technical-sheet';

export interface MenuItem {
  id: string;
  name: string;
  description?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  salePrice: number;
  preparationTime: number;
  isActive: boolean;
  unit: Unit;
  stock: number;
  canSell?: boolean;
}

export const useMenu = () =>
  useQuery({
    queryKey: ['menu'],
    queryFn: () => api.get('/menu').then((r) => r.data),
  });

export const useToggleProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (productId: string) =>
      api.patch(`/menu/${productId}/toggle`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['menu'] }),
  });
};
