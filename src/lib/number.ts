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

export const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

export const round4 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 10000) / 10000;

export const formatBRL = (value: number | null | undefined): string =>
  value === null || value === undefined
    ? '—'
    : brlFormatter.format(value).replace(/\u00a0/g, ' ');

export const formatNumber = (
  value: number | null | undefined,
  maximumFractionDigits = 3,
  minimumFractionDigits = 0,
): string =>
  value === null || value === undefined
    ? '—'
    : new Intl.NumberFormat('pt-BR', {
        maximumFractionDigits,
        minimumFractionDigits,
      }).format(value);

export const formatPercent = (
  value: number | null | undefined,
  fractionDigits = 1,
): string =>
  value === null || value === undefined
    ? '—'
    : `${new Intl.NumberFormat('pt-BR', {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
      }).format(value)}%`;

export const formatQuantity = (value: number | null, unit: Unit): string =>
  value === null
    ? '—'
    : `${quantityFormatter.format(value)} ${UNIT_LABELS[unit]}`;
