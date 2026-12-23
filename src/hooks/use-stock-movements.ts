import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type StockMovementType =
  | 'CONSUMPTION'
  | 'CONSUMPTION_REVERSAL'
  | 'PURCHASE'
  | 'PURCHASE_REVERSAL'
  | 'ADJUSTMENT'
  | 'LOSS';

export const STOCK_MOVEMENT_TYPES: {
  value: StockMovementType;
  label: string;
}[] = [
  { value: 'CONSUMPTION', label: 'Consumo' },
  { value: 'CONSUMPTION_REVERSAL', label: 'Estorno de consumo' },
  { value: 'PURCHASE', label: 'Compra' },
  { value: 'PURCHASE_REVERSAL', label: 'Estorno de compra' },
  { value: 'ADJUSTMENT', label: 'Ajuste de inventário' },
  { value: 'LOSS', label: 'Perda' },
];

export const stockMovementLabel = (type: StockMovementType): string =>
  STOCK_MOVEMENT_TYPES.find((entry) => entry.value === type)?.label ?? type;

export interface StockMovement {
  id: string;
  restaurantId: string;
  ingredientId: string;
  type: StockMovementType;
  quantity: number;
  unit: string;
  balanceBefore: number;
  balanceAfter: number;
  unitCost: number | null;
  totalCost: number | null;
  productionOrderId: string | null;
  productionConsumptionId: string | null;
  sheetRevisionId: string | null;
  purchaseId: string | null;
  purchaseInvoiceId: string | null;
  deviationId?: string | null;
  notes: string | null;
  createdBy: string;
  createdAt: string;
  ingredient?: { id: string; name: string; unit: string } | null;
  user?: { id: string; name: string } | null;
  productionOrder?: { id: string; code: string } | null;
  purchaseInvoice?: {
    id: string;
    invoiceNumber: string | null;
    supplier?: { id: string; name: string } | null;
  } | null;
  purchase?: {
    id: string;
    invoiceNumber: string | null;
    supplier?: { id: string; name: string } | null;
  } | null;
  deviation?: { id: string; code: string } | null;
}

export interface StockMovementFilters {
  ingredientId?: string;
  type?: StockMovementType;
  from?: string;
  to?: string;
  limit?: number;
}

export const useStockMovements = (filters: StockMovementFilters = {}) =>
  useQuery<StockMovement[]>({
    queryKey: ['stock-movements', filters],
    queryFn: () =>
      api.get('/stock-movements', { params: filters }).then((r) => r.data),
  });
