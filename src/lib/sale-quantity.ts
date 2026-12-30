import { parseDecimal } from '@/lib/number';
import type { Unit } from '@/types/technical-sheet';

export const SEM_SALDO_MESSAGE = 'Sem saldo: produza ou registre entrada';

const FRACTIONAL_UNITS: Unit[] = ['G', 'KG', 'ML', 'L'];

export const isFractionalUnit = (unit: Unit): boolean =>
  FRACTIONAL_UNITS.includes(unit);

export const roundQuantity = (value: number): number =>
  Math.round((value + Number.EPSILON) * 1000) / 1000;

/** Passo dos botões +/-: UN inteiro, KG/L 0,1 e G/ML 1. */
export const quantityStep = (unit: Unit): number => {
  if (unit === 'UN') return 1;
  if (unit === 'KG' || unit === 'L') return 0.1;
  return 1;
};

export const formatQuantityInput = (value: number): string => {
  if (!Number.isFinite(value)) return '';
  return String(roundQuantity(value)).replace('.', ',');
};

export interface QuantityValidation {
  quantity?: number;
  error?: string;
}

export const validateSaleQuantity = (
  raw: string,
  unit: Unit,
  availableStock: number,
): QuantityValidation => {
  const parsed = parseDecimal(raw);
  if (parsed === undefined || !Number.isFinite(parsed)) {
    return { error: 'Informe uma quantidade válida' };
  }
  if (parsed <= 0) {
    return { error: 'Quantidade deve ser maior que zero' };
  }
  if (unit === 'UN' && !Number.isInteger(parsed)) {
    return {
      error: 'Quantidade deve ser inteira para itens vendidos por unidade',
    };
  }
  const rounded = roundQuantity(parsed);
  if (Math.abs(parsed - rounded) > 1e-9) {
    return { error: 'Quantidade deve ter no máximo 3 casas decimais' };
  }
  const available = roundQuantity(Number(availableStock ?? 0));
  if (rounded > available) {
    return { error: SEM_SALDO_MESSAGE };
  }
  return { quantity: rounded };
};
