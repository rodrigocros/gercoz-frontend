import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type StockMovementType =
  | 'CONSUMPTION'
  | 'CONSUMPTION_REVERSAL'
  | 'PURCHASE'
  | 'PURCHASE_REVERSAL'
  | 'PRODUCTION_OUTPUT'
  | 'PRODUCTION_OUTPUT_REVERSAL'
  | 'SALE'
  | 'SALE_REVERSAL'
  | 'ADJUSTMENT'
  | 'LOSS'
  | 'WASTE'
  | 'INTERNAL_CONSUMPTION';

export const STOCK_MOVEMENT_TYPES: {
  value: StockMovementType;
  label: string;
}[] = [
  { value: 'CONSUMPTION', label: 'Consumo' },
  { value: 'CONSUMPTION_REVERSAL', label: 'Estorno de consumo' },
  { value: 'PURCHASE', label: 'Compra' },
  { value: 'PURCHASE_REVERSAL', label: 'Estorno de compra' },
  { value: 'PRODUCTION_OUTPUT', label: 'Entrada de produção' },
  { value: 'PRODUCTION_OUTPUT_REVERSAL', label: 'Estorno de produção' },
  { value: 'SALE', label: 'Venda' },
  { value: 'SALE_REVERSAL', label: 'Estorno de venda' },
  { value: 'ADJUSTMENT', label: 'Ajuste de inventário' },
  { value: 'LOSS', label: 'Perda' },
  { value: 'WASTE', label: 'Descarte' },
  { value: 'INTERNAL_CONSUMPTION', label: 'Consumo interno' },
];

export const stockMovementLabel = (type: StockMovementType): string =>
  STOCK_MOVEMENT_TYPES.find((entry) => entry.value === type)?.label ?? type;

export interface StockMovementItem {
  id: string;
  name: string;
  unit: string;
}

export interface StockMovement {
  id: string;
  restaurantId: string;
  /** Campo canônico do backend (Fase 3); espelha o id do item. */
  itemId: string;
  /** Alias legado mantido para consumidores existentes. */
  ingredientId: string;
  type: StockMovementType;
  quantity: number;
  unit: string;
  balanceBefore: number;
  balanceAfter: number;
  unitCost: number | null;
  totalCost: number | null;
  businessDate?: string | null;
  productionOrderId: string | null;
  productionConsumptionId: string | null;
  productionOutputId?: string | null;
  sheetRevisionId: string | null;
  purchaseId: string | null;
  purchaseInvoiceId: string | null;
  deviationId?: string | null;
  orderId?: string | null;
  orderItemId?: string | null;
  inventoryCountId?: string | null;
  stockLotId?: string | null;
  notes: string | null;
  createdBy: string;
  createdAt: string;
  item?: StockMovementItem | null;
  /** Alias legado de `item` mantido para consumidores existentes. */
  ingredient?: StockMovementItem | null;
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
  itemId?: string;
  /** @deprecated alias legado convertido para `itemId` na requisição. */
  ingredientId?: string;
  type?: StockMovementType;
  from?: string;
  to?: string;
  limit?: number;
  take?: number;
  skip?: number;
}

type RawStockMovement = Omit<Partial<StockMovement>, 'itemId' | 'ingredientId'> & {
  id: string;
  restaurantId: string;
  itemId?: string;
  ingredientId?: string;
};

type StockMovementResponse = Omit<StockMovement, 'itemId' | 'ingredientId'> & {
  itemId?: string;
  ingredientId?: string;
};

export const normalizeStockMovement = (
  raw: RawStockMovement | StockMovementResponse,
): StockMovement => {
  const itemId = raw.itemId ?? raw.ingredientId ?? '';
  const item = raw.item ?? raw.ingredient ?? null;
  return {
    ...(raw as StockMovementResponse),
    itemId,
    ingredientId: raw.ingredientId ?? itemId,
    item,
    ingredient: raw.ingredient ?? item,
  } as StockMovement;
};

export const normalizeStockMovementParams = (
  filters: StockMovementFilters,
): Omit<StockMovementFilters, 'ingredientId'> => {
  const { ingredientId, itemId, ...rest } = filters;
  const canonicalItemId = itemId ?? ingredientId;
  return {
    ...rest,
    ...(canonicalItemId ? { itemId: canonicalItemId } : {}),
  };
};

export const useStockMovements = (filters: StockMovementFilters = {}) => {
  const params = normalizeStockMovementParams(filters);
  return useQuery<StockMovement[]>({
    queryKey: ['stock-movements', params],
    queryFn: () =>
      api
        .get('/stock-movements', { params })
        .then((r) => (r.data ?? []).map(normalizeStockMovement)),
  });
};
