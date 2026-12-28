import type { QueryClient } from '@tanstack/react-query';

/**
 * Invalida todas as consultas afetadas por alterações de estoque/custo.
 * Mantém listas, dashboard, produtos, fichas e produção sincronizados.
 */
export const invalidateInventoryQueries = (
  qc: Pick<QueryClient, 'invalidateQueries'>,
): void => {
  for (const queryKey of [
    ['ingredients'],
    ['suppliers'],
    ['yields'],
    ['purchases'],
    ['purchase-invoices'],
    ['purchase-orders'],
    ['stock-movements'],
    ['dashboard'],
    ['products'],
    ['technical-sheets'],
    ['production'],
  ]) {
    qc.invalidateQueries({ queryKey });
  }
};
