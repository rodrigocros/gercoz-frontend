import { invalidateInventoryQueries } from './invalidation';

describe('invalidateInventoryQueries', () => {
  it('inclui cmv e todas as consultas de estoque custo e produção', () => {
    const invalidateQueries = jest.fn();
    invalidateInventoryQueries({ invalidateQueries });

    const keys = invalidateQueries.mock.calls.map(
      ([arg]: [{ queryKey: string[] }]) => arg.queryKey,
    );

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
      expect(keys).toContainEqual(queryKey);
    }
  });
});
