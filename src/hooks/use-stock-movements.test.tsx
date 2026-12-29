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
  it('normaliza o filtro legado ingredientId para o parâmetro canônico itemId', async () => {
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
      params: {
        itemId: 'i1',
        type: 'CONSUMPTION',
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-01-31T23:59:59.999Z',
        limit: 100,
      },
    });
  });

  it('mantém o filtro itemId quando informado diretamente', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    const { result } = renderHook(
      () => useStockMovements({ itemId: 'item-9' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/stock-movements', {
      params: { itemId: 'item-9' },
    });
  });

  it('normaliza a resposta canônica adicionando os aliases legados', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [
        {
          id: 'm1',
          restaurantId: 'r1',
          itemId: 'item-1',
          type: 'SALE',
          quantity: 2,
          unit: 'UN',
          balanceBefore: 10,
          balanceAfter: 8,
          unitCost: 5,
          totalCost: 10,
          businessDate: '2026-12-22T12:00:00.000Z',
          notes: null,
          createdBy: 'u1',
          createdAt: '2026-12-22T12:00:00.000Z',
          item: { id: 'item-1', name: 'Salgado', unit: 'UN' },
          user: { id: 'u1', name: 'Ana' },
        },
      ],
    });
    const { result } = renderHook(() => useStockMovements(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.[0]).toMatchObject({
      itemId: 'item-1',
      ingredientId: 'item-1',
      item: { id: 'item-1', name: 'Salgado', unit: 'UN' },
      ingredient: { id: 'item-1', name: 'Salgado', unit: 'UN' },
      businessDate: '2026-12-22T12:00:00.000Z',
      type: 'SALE',
    });
  });

  it('normaliza resposta legada mantendo itemId e item derivados de ingredient', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [
        {
          id: 'm2',
          restaurantId: 'r1',
          ingredientId: 'ing-1',
          type: 'CONSUMPTION',
          quantity: 1,
          unit: 'KG',
          balanceBefore: 10,
          balanceAfter: 9,
          unitCost: 20,
          totalCost: 20,
          notes: null,
          createdBy: 'u1',
          createdAt: '2026-12-22T12:00:00.000Z',
          ingredient: { id: 'ing-1', name: 'Frango', unit: 'KG' },
        },
      ],
    });
    const { result } = renderHook(() => useStockMovements(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.[0]).toMatchObject({
      itemId: 'ing-1',
      ingredientId: 'ing-1',
      item: { id: 'ing-1', name: 'Frango', unit: 'KG' },
      ingredient: { id: 'ing-1', name: 'Frango', unit: 'KG' },
    });
  });

  it('traduz os tipos de movimentação para pt-BR', () => {
    expect(stockMovementLabel('CONSUMPTION')).toBe('Consumo');
    expect(stockMovementLabel('CONSUMPTION_REVERSAL')).toBe(
      'Estorno de consumo',
    );
    expect(stockMovementLabel('PURCHASE')).toBe('Compra');
    expect(stockMovementLabel('PURCHASE_REVERSAL')).toBe('Estorno de compra');
    expect(stockMovementLabel('SALE')).toBe('Venda');
    expect(stockMovementLabel('SALE_REVERSAL')).toBe('Estorno de venda');
    expect(stockMovementLabel('PRODUCTION_OUTPUT')).toBe(
      'Entrada de produção',
    );
    expect(stockMovementLabel('PRODUCTION_OUTPUT_REVERSAL')).toBe(
      'Estorno de produção',
    );
    expect(stockMovementLabel('ADJUSTMENT')).toBe('Ajuste de inventário');
    expect(stockMovementLabel('LOSS')).toBe('Perda');
    expect(stockMovementLabel('WASTE')).toBe('Descarte');
    expect(stockMovementLabel('INTERNAL_CONSUMPTION')).toBe(
      'Consumo interno',
    );
  });
});
