import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useCatalogFactors,
  useCatalogMeta,
  useCreateCatalogFactor,
  useDeleteCatalogFactor,
  useUpdateCatalogFactor,
} from './use-yields';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

describe('use-yields (leitura)', () => {
  it('lista o catálogo com filtros', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: {
        items: [{ id: 'UFCG-128' }],
        total: 1,
        page: 1,
        pageSize: 50,
        totalPages: 1,
      },
    });
    const { result } = renderHook(
      () => useCatalogFactors({ categoryId: 'cat-1', search: 'frango' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/yields/catalog', {
      params: { categoryId: 'cat-1', search: 'frango' },
    });
    expect(result.current.data?.items[0].id).toBe('UFCG-128');
  });

  it('carrega metadados do catálogo', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: { categories: [] } });
    const { result } = renderHook(() => useCatalogMeta(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/yields/catalog/meta');
  });
});

describe('use-yields (escrita)', () => {
  const qcWrapper = (qc: QueryClient) => {
    function QcWrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return QcWrapper;
  };

  const input = {
    category: 'Aves',
    food: 'Coxa de frango',
    method: 'Assada',
    factorType: 'FCy publicado (PC/PL)',
    fator: 0.63,
    baseDenominador: 'Peso cru limpo',
    baseNumerador: 'Peso após cocção',
    fonte: 'Pereira (2017), UFCG',
  };

  it('cria fator no catálogo e invalida a chave yields', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'MAN-1' } });
    const { result } = renderHook(() => useCreateCatalogFactor(), {
      wrapper: qcWrapper(qc),
    });
    await result.current.mutateAsync(input);
    expect(api.post).toHaveBeenCalledWith('/yields/catalog', input);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['yields'] });
  });

  it('atualiza fator do catálogo com PATCH', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: { id: 'MAN-1' } });
    const { result } = renderHook(() => useUpdateCatalogFactor(), {
      wrapper: qcWrapper(qc),
    });
    await result.current.mutateAsync({ id: 'MAN-1', fator: 0.7 });
    expect(api.patch).toHaveBeenCalledWith('/yields/catalog/MAN-1', {
      fator: 0.7,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['yields'] });
  });

  it('exclui fator do catálogo', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.delete as jest.Mock).mockResolvedValueOnce({ data: null });
    const { result } = renderHook(() => useDeleteCatalogFactor(), {
      wrapper: qcWrapper(qc),
    });
    await result.current.mutateAsync({ id: 'MAN-1' });
    expect(api.delete).toHaveBeenCalledWith('/yields/catalog/MAN-1');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['yields'] });
  });
});
