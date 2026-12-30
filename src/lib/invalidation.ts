import type { QueryClient } from '@tanstack/react-query';

/**
 * Invalida todas as consultas afetadas por alterações de estoque/custo.
 * Mantém listas, dashboard, produtos, fichas, produção e CMV sincronizados.
 */
export const invalidateInventoryQueries = (
  qc: Pick<QueryClient, 'invalidateQueries'>,
): void => {
  for (const queryKey of [
    ['items'],
    ['ingredients'],
    ['suppliers'],
    ['yields'],
    ['purchases'],
    ['purchase-invoices'],
    ['purchase-orders'],
    ['stock-movements'],
    ['dashboard'],
    ['products'],
    ['menu'],
    ['technical-sheets'],
    ['production'],
    ['cmv'],
  ]) {
    qc.invalidateQueries({ queryKey });
  }
};
