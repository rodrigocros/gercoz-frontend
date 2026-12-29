import type { Unit } from '@/types/technical-sheet';

export type ItemKind =
  | 'MATERIA_PRIMA'
  | 'INTERMEDIARIO'
  | 'ACABADO'
  | 'MISTO'
  | 'OUTRO';

export const ITEM_KINDS: ItemKind[] = [
  'MATERIA_PRIMA',
  'INTERMEDIARIO',
  'ACABADO',
  'MISTO',
  'OUTRO',
];

export const ITEM_KIND_LABELS: Record<ItemKind, string> = {
  MATERIA_PRIMA: 'Matéria-prima',
  INTERMEDIARIO: 'Intermediário',
  ACABADO: 'Acabado',
  MISTO: 'Misto',
  OUTRO: 'Outro',
};

export const itemKindLabel = (kind: ItemKind | string): string =>
  ITEM_KIND_LABELS[kind as ItemKind] ?? kind;

/**
 * Deriva a classificação operacional do SKU a partir das permissões.
 * Precedência: MISTO > ACABADO > INTERMEDIARIO > MATERIA_PRIMA > OUTRO.
 */
export const deriveItemKind = (permissions: {
  canPurchase?: boolean;
  canProduce?: boolean;
  canIngredient?: boolean;
  canSell?: boolean;
}): ItemKind => {
  if (permissions.canSell && permissions.canIngredient) return 'MISTO';
  if (permissions.canSell) return 'ACABADO';
  if (permissions.canProduce) return 'INTERMEDIARIO';
  if (permissions.canPurchase) return 'MATERIA_PRIMA';
  return 'OUTRO';
};

export type ItemPermission = 'purchase' | 'produce' | 'ingredient' | 'sell';

export const ITEM_PERMISSIONS: readonly ItemPermission[] = [
  'purchase',
  'produce',
  'ingredient',
  'sell',
];

export type ItemLookupPermission = ItemPermission;

export const ITEM_PERMISSION_LABELS: Record<ItemPermission, string> = {
  purchase: 'Comprado',
  produce: 'Produzido',
  ingredient: 'Usado como ingrediente',
  sell: 'Vendido no PDV',
};

export const ITEM_PERMISSION_FIELDS: Record<
  ItemPermission,
  'canPurchase' | 'canProduce' | 'canIngredient' | 'canSell'
> = {
  purchase: 'canPurchase',
  produce: 'canProduce',
  ingredient: 'canIngredient',
  sell: 'canSell',
};

export type InventoryFrequency =
  | 'DAILY'
  | 'WEEKLY'
  | 'MONTHLY'
  | 'ON_DEMAND'
  | 'NONE';

export const INVENTORY_FREQUENCIES: InventoryFrequency[] = [
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'ON_DEMAND',
  'NONE',
];

export const INVENTORY_FREQUENCY_LABELS: Record<InventoryFrequency, string> = {
  DAILY: 'Diário',
  WEEKLY: 'Semanal',
  MONTHLY: 'Mensal',
  ON_DEMAND: 'Sob demanda',
  NONE: 'Não inventariar',
};

export const inventoryFrequencyLabel = (
  frequency: InventoryFrequency | string | null | undefined,
): string => {
  if (!frequency) return '—';
  return INVENTORY_FREQUENCY_LABELS[frequency as InventoryFrequency] ?? frequency;
};

export interface ItemView {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  categoryId: string | null;
  categoryName: string | null;
  unit: Unit;
  canPurchase: boolean;
  canProduce: boolean;
  canIngredient: boolean;
  canSell: boolean;
  kind: ItemKind;
  stock: number;
  costPrice: number;
  salePrice: number;
  minStock: number;
  supplierId: string | null;
  preparationTime: number;
  storageSector: string | null;
  inventoryFrequency: InventoryFrequency | null;
  isActive: boolean;
  archivedAt: string | null;
}

export interface ItemLookup {
  id: string;
  name: string;
  unit: Unit;
  costPrice: number;
  salePrice: number;
  stock: number;
  canPurchase: boolean;
  canProduce: boolean;
  canIngredient: boolean;
  canSell: boolean;
  categoryName: string | null;
  isActive?: boolean;
}

export interface CreateItemInput {
  name: string;
  code?: string | null;
  description?: string | null;
  categoryId?: string | null;
  unit: Unit;
  canPurchase?: boolean;
  canProduce?: boolean;
  canIngredient?: boolean;
  canSell?: boolean;
  stock?: number;
  costPrice?: number;
  minStock?: number;
  salePrice?: number;
  supplierId?: string | null;
  storageSector?: string | null;
  inventoryFrequency?: InventoryFrequency | null;
  preparationTime?: number;
  isActive?: boolean;
}

export type ItemInput = CreateItemInput;

/**
 * Saldo e custo médio não são editáveis pelo PATCH (o backend rejeita esses
 * campos: são alterados apenas por movimentações de estoque e inventário).
 */
export type UpdateItemInput = Partial<
  Omit<CreateItemInput, 'stock' | 'costPrice'>
>;
