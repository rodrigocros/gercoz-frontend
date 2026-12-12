import type { Unit } from '@/types/technical-sheet';

const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const quantityFormatter = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 3,
});

const UNIT_LABELS: Record<Unit, string> = {
  G: 'g',
  KG: 'kg',
  ML: 'ml',
  L: 'l',
  UN: 'un',
};

export const parseDecimal = (value: string): number | undefined => {
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return undefined;

  const parsed = Number(normalized);
  return Number.isNaN(parsed) ? undefined : parsed;
};

export const formatBRL = (value: number | null): string =>
  value === null ? '—' : brlFormatter.format(value).replace(/\u00a0/g, ' ');

export const formatQuantity = (value: number | null, unit: Unit): string =>
  value === null
    ? '—'
    : `${quantityFormatter.format(value)} ${UNIT_LABELS[unit]}`;
