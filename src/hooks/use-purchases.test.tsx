import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useIngredientPurchases,
  useCreatePurchase,
  useDeletePurchase,
} from './use-purchases';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useIngredientPurchases', () => {
  it('busca compras em /ingredients/:id/purchases', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [{ id: 'p1', ingredientId: '1', quantity: 10 }],
    });
    const { result } = renderHook(() => useIngredientPurchases('1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/ingredients/1/purchases', { params: undefined });
    expect(result.current.data).toHaveLength(1);
  });

  it('passa from/to como query params', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    renderHook(
      () => useIngredientPurchases('1', { from: '2026-01-01', to: '2026-02-01' }),
      { wrapper },
    );
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(api.get).toHaveBeenCalledWith('/ingredients/1/purchases', {
      params: { from: '2026-01-01', to: '2026-02-01' },
    });
  });

  it('não busca quando ingredientId é vazio', () => {
    renderHook(() => useIngredientPurchases(''), { wrapper });
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('useCreatePurchase', () => {
  it('cria compra e invalida purchases e ingredients', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'p1' } });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useCreatePurchase('1'), { wrapper: localWrapper });
    await result.current.mutateAsync({
      supplierId: 'sup-1',
      quantity: 10,
      totalValue: 25,
      purchasedAt: '2026-01-01T12:00:00.000Z',
      notes: 'nfe',
    });
    expect(api.post).toHaveBeenCalledWith('/ingredients/1/purchases', {
      supplierId: 'sup-1',
      quantity: 10,
      totalValue: 25,
      purchasedAt: '2026-01-01T12:00:00.000Z',
      notes: 'nfe',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['purchases'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['ingredients'] });
  });
});

describe('useDeletePurchase', () => {
  it('exclui compra e invalida purchases e ingredients', async () => {
    (api.delete as jest.Mock).mockResolvedValueOnce({ data: null });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useDeletePurchase('1'), { wrapper: localWrapper });
    await result.current.mutateAsync('p1');
    expect(api.delete).toHaveBeenCalledWith('/ingredients/1/purchases/p1');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['purchases'] });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['ingredients'] });
  });
});
