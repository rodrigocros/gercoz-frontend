import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface DashboardProduct {
  id: string;
  name: string;
  categoryName: string;
  costPrice: number;
  salePrice: number;
  margin: number;
  marginPct: number;
  roi: number;
  classification: 'ALTO' | 'MEDIO' | 'BAIXO' | 'SEM_CUSTO';
}

export interface StockAlert {
  id: string;
  name: string;
  unit: string;
  stock: number;
  minStock: number;
}

export interface DashboardSummary {
  totalProducts: number;
  noCostCount?: number;
  avgMarginPct: number;
  avgRoi: number;
  highMarginCount?: number;
  mediumMarginCount?: number;
  lowMarginCount: number;
  stockAlerts: StockAlert[];
}

export const useDashboardProducts = () =>
  useQuery<DashboardProduct[]>({
    queryKey: ['dashboard', 'products'],
    queryFn: () => api.get('/dashboard/products').then((r) => r.data),
    staleTime: 60_000,
  });

export const useDashboardSummary = () =>
  useQuery<DashboardSummary>({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => api.get('/dashboard/summary').then((r) => r.data),
    staleTime: 60_000,
  });
