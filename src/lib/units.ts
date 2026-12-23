import type { Unit } from '@/types/technical-sheet';

export type UnitDimension = 'MASS' | 'VOLUME' | 'COUNT';

const UNIT_TO_BASE: Record<Unit, { dimension: UnitDimension; factor: number }> = {
  G: { dimension: 'MASS', factor: 1 },
  KG: { dimension: 'MASS', factor: 1000 },
  ML: { dimension: 'VOLUME', factor: 1 },
  L: { dimension: 'VOLUME', factor: 1000 },
  UN: { dimension: 'COUNT', factor: 1 },
};

/** Converte quantidade entre unidades compatíveis; retorna null se incompatível. */
export const convertQuantity = (
  quantity: number,
  from: Unit,
  to: Unit,
): number | null => {
  if (from === to) return quantity;
  const source = UNIT_TO_BASE[from];
  const target = UNIT_TO_BASE[to];
  if (!source || !target || source.dimension !== target.dimension) return null;
  return (quantity * source.factor) / target.factor;
};

export const isKnownUnit = (value: string): value is Unit =>
  value in UNIT_TO_BASE;

/** Converte a quantidade do item para a unidade do insumo, com fallback seguro. */
export const convertItemQuantity = (
  quantity: number,
  fromUnit: string | null | undefined,
  ingredientUnit: string | null | undefined,
): number => {
  if (!fromUnit || !ingredientUnit || !isKnownUnit(fromUnit) || !isKnownUnit(ingredientUnit)) {
    return quantity;
  }
  return convertQuantity(quantity, fromUnit, ingredientUnit) ?? quantity;
};
