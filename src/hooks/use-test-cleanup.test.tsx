import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  totalCleanupCount,
  useArchiveTestRecords,
  useTestCleanupPreview,
} from './use-test-cleanup';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const counts = {
  suppliers: 1,
  ingredients: 2,
  yieldCatalogFactors: 3,
  technicalSheets: 4,
  productionOrders: 5,
  products: 6,
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useTestCleanupPreview', () => {
  it('busca a prévia apenas com prefixo informado', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: { prefix: 'TESTE_X', counts, samples: {} },
    });
    const { result } = renderHook(() => useTestCleanupPreview('TESTE_X'), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/test-cleanup/preview', {
      params: { prefix: 'TESTE_X' },
    });
  });

  it('não busca com prefixo vazio', () => {
    renderHook(() => useTestCleanupPreview(''), { wrapper });
    expect(api.get).not.toHaveBeenCalled();
  });

  it('soma os registros de todos os tipos', () => {
    expect(totalCleanupCount(counts)).toBe(21);
  });
});

describe('useArchiveTestRecords', () => {
  it('arquiva o prefixo e invalida consultas de estoque e limpeza', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({
      data: { prefix: 'TESTE_X', archivedAt: '2026-12-22T00:00:00.000Z', counts },
    });
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useArchiveTestRecords(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync('TESTE_X');
    expect(api.post).toHaveBeenCalledWith('/test-cleanup/archive', {
      prefix: 'TESTE_X',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['test-cleanup'],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['ingredients'],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['technical-sheets'],
    });
  });
});
