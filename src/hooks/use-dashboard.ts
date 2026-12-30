import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type MarginClassification = 'ALTO' | 'MEDIO' | 'BAIXO' | 'SEM_CUSTO';

export type TheoreticalSource = 'SHEET' | 'RECIPE' | 'NONE';

export const PENDING_TYPES = [
  'SEM_FICHA',
  'SEM_CUSTO',
  'SEM_PRECO',
  'SEM_ESTOQUE',
  'SEM_ESTOQUE_MINIMO',
  'DIVERGENCIA_INVENTARIO',
  'LOTE_SEM_CONSUMO',
  'CONSUMO_DIVERGENTE',
  'LOTE_ABERTO',
  'PERIODO_ABERTO',
  'CONTAGEM_PENDENTE',
  'PEDIDO_PENDENTE',
] as const;

export type PendingType = (typeof PENDING_TYPES)[number];

export interface PendingItem {
  id: string;
  name: string;
  link: string;
  detail: string;
}

export interface PendingGroup {
  type: PendingType;
  count: number;
  items: PendingItem[];
}

export interface DashboardProduct {
  id: string;
  name: string;
  categoryName: string;
  unit?: string;
  stock?: number;
  /** Custo médio em estoque (Item.costPrice). */
  costPrice: number;
  /** Custo médio em estoque (alias explícito do backend). */
  averageStockCost?: number;
  /** Custo teórico via ficha/recipe. */
  theoreticalCost?: number;
  theoreticalSource?: TheoreticalSource;
  salePrice: number;
  margin: number;
  marginPct: number;
  roi: number;
  classification: MarginClassification;
  canSell?: boolean;
  canProduce?: boolean;
}

export interface StockAlert {
  id: string;
  name: string;
  unit: string;
  stock: number;
  minStock: number;
}

export interface DashboardSummaryPeriod {
  from: string | null;
  to: string | null;
}

export interface DashboardSummaryProductRef {
  name: string;
  margin: number;
  roi: number;
}

export interface DashboardSummary {
  period?: DashboardSummaryPeriod;
  salesNet?: number;
  cmvTeorico?: number;
  cmvEfetivo?: number;
  grossMarginValue?: number;
  grossMarginPct?: number;
  consumoApuradoInventario?: number;
  desvioCmv?: number;
  desvioTeoricoEfetivo?: number;
  pendingCount?: number;
  semCustoCount?: number;
  totalProducts: number;
  noCostCount?: number;
  avgMarginPct: number;
  avgRoi: number;
  highMarginCount?: number;
  mediumMarginCount?: number;
  lowMarginCount: number;
  mostProfitableProduct?: DashboardSummaryProductRef | null;
  leastProfitableProduct?: DashboardSummaryProductRef | null;
  stockAlerts: StockAlert[];
  ingredientsLowStock?: StockAlert[];
}

export interface DashboardSummaryParams {
  from?: string;
  to?: string;
}

export const useDashboardProducts = () =>
  useQuery<DashboardProduct[]>({
    queryKey: ['dashboard', 'products'],
    queryFn: () => api.get('/dashboard/products').then((r) => r.data),
    staleTime: 60_000,
  });

export const useDashboardSummary = (
  params?: DashboardSummaryParams,
  options?: { enabled?: boolean },
) => {
  const from = params?.from || undefined;
  const to = params?.to || undefined;

  return useQuery<DashboardSummary>({
    queryKey: ['dashboard', 'summary', from ?? null, to ?? null],
    queryFn: () => {
      const requestParams: DashboardSummaryParams = {};
      if (from) requestParams.from = from;
      if (to) requestParams.to = to;
      if (Object.keys(requestParams).length === 0) {
        return api.get('/dashboard/summary').then((r) => r.data);
      }
      return api
        .get('/dashboard/summary', { params: requestParams })
        .then((r) => r.data);
    },
    enabled: options?.enabled ?? true,
    staleTime: 60_000,
  });
};

export const useDashboardPending = () =>
  useQuery<PendingGroup[]>({
    queryKey: ['dashboard', 'pending'],
    queryFn: () => api.get('/dashboard/pending').then((r) => r.data),
    staleTime: 60_000,
  });
