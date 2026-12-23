import type { Unit, YieldMode } from '@/types/technical-sheet';
import { formatNumber } from './number';

export interface YieldPcCoherence {
  status: 'ok' | 'warning' | 'blocked';
  message: string | null;
}

const formatValue = (value: number): string => formatNumber(value, 4);

export const yieldPcCoherence = (input: {
  yieldMode?: YieldMode | null;
  yieldWeight: number | null | undefined;
  contributingPcTotal: number | null | undefined;
  yieldUnit: Unit;
}): YieldPcCoherence => {
  const { yieldMode, yieldWeight, contributingPcTotal, yieldUnit } = input;

  if (
    yieldMode === 'COMPONENT' ||
    yieldWeight === null ||
    yieldWeight === undefined ||
    contributingPcTotal === null ||
    contributingPcTotal === undefined
  ) {
    return { status: 'ok', message: null };
  }

  if (yieldWeight > contributingPcTotal + 1e-6) {
    return {
      status: 'blocked',
      message: `Rendimento informado (${formatValue(yieldWeight)} ${yieldUnit}) excede o total de PC dos itens contribuintes (${formatValue(contributingPcTotal)} ${yieldUnit}).`,
    };
  }

  if (yieldWeight < contributingPcTotal - 1e-6) {
    return {
      status: 'warning',
      message: `Rendimento informado (${formatValue(yieldWeight)} ${yieldUnit}) é menor que o total de PC dos itens contribuintes (${formatValue(contributingPcTotal)} ${yieldUnit}). Verifique perdas ou a base dos itens.`,
    };
  }

  return { status: 'ok', message: null };
};
