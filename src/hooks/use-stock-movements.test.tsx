import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  stockMovementLabel,
  useStockMovements,
} from './use-stock-movements';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useStockMovements', () => {
  it('lista movimentações passando os filtros como query params', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    const filters = {
      ingredientId: 'i1',
      type: 'CONSUMPTION' as const,
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-01-31T23:59:59.999Z',
      limit: 100,
    };
    const { result } = renderHook(() => useStockMovements(filters), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/stock-movements', {
      params: filters,
    });
  });

  it('traduz os tipos de movimentação para pt-BR', () => {
    expect(stockMovementLabel('CONSUMPTION')).toBe('Consumo');
    expect(stockMovementLabel('CONSUMPTION_REVERSAL')).toBe(
      'Estorno de consumo',
    );
    expect(stockMovementLabel('PURCHASE')).toBe('Compra');
    expect(stockMovementLabel('PURCHASE_REVERSAL')).toBe('Estorno de compra');
  });
});
