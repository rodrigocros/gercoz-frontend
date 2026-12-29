import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useAdjustStock,
  useImportIngredients,
  useIngredients,
  usePreviewIngredientImport,
  useRegisterStockLoss,
} from './use-ingredients';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({ api: { get: jest.fn(), post: jest.fn() } }));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe('useIngredients', () => {
  it('fetches ingredients from /ingredients', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [{ id: '1', name: 'Farinha', unit: 'KG', costPrice: 3.5, stock: 10, minStock: 2, isActive: true }],
    });
    const { result } = renderHook(() => useIngredients(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/ingredients', { params: undefined });
    expect(result.current.data).toHaveLength(1);
  });
});

describe('movimentação manual de estoque', () => {
  it('ajusta inventário pelo endpoint de ajuste', async () => {
    const qc = new QueryClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'mov-1' } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useAdjustStock('ing-1'), { wrapper });
    await result.current.mutateAsync({ quantity: 8, reason: 'Contagem' });
    expect(api.post).toHaveBeenCalledWith('/ingredients/ing-1/stock/adjustment', {
      quantity: 8,
      reason: 'Contagem',
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['stock-movements'] });
  });

  it('registra perda pelo endpoint de perda', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'mov-2' } });
    const { result } = renderHook(() => useRegisterStockLoss('ing-1'), {
      wrapper,
    });
    await result.current.mutateAsync({ quantity: 1.5, reason: 'Quebra' });
    expect(api.post).toHaveBeenCalledWith('/ingredients/ing-1/stock/loss', {
      quantity: 1.5,
      reason: 'Quebra',
    });
  });
});


describe('importação de insumos', () => {
  it('prévia chama o endpoint sem invalidar consultas', async () => {
    const qc = new QueryClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    (api.post as jest.Mock).mockResolvedValueOnce({
      data: { totalRows: 1, newCount: 1, rows: [], byCategory: [] },
    });
    const { result } = renderHook(() => usePreviewIngredientImport(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({
      csv: 'nome;categoria;unidade\nArroz;Grãos;KG',
      filename: 'insumos.csv',
    });
    expect(api.post).toHaveBeenCalledWith('/ingredients/import/preview', {
      csv: 'nome;categoria;unidade\nArroz;Grãos;KG',
      filename: 'insumos.csv',
    });
    expect(invalidate).not.toHaveBeenCalled();
  });

  it('importar chama o endpoint e invalida inventário', async () => {
    const qc = new QueryClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    (api.post as jest.Mock).mockResolvedValueOnce({
      data: { createdCount: 1, skippedCount: 0, byCategory: [] },
    });
    const { result } = renderHook(() => useImportIngredients(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({
      csv: 'nome;categoria;unidade\nArroz;Grãos;KG',
      filename: 'insumos.csv',
    });
    expect(api.post).toHaveBeenCalledWith('/ingredients/import', {
      csv: 'nome;categoria;unidade\nArroz;Grãos;KG',
      filename: 'insumos.csv',
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['ingredients'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['stock-movements'] });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['purchase-invoices'],
    });
  });
});
