import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useApprovedRevisions,
  useCalculateProductionPreview,
  useCancelProductionOrder,
  useCreateProductionOrder,
  useExportProductionOrderCsv,
  useProductionOrder,
  useProductionOrders,
  useStartProductionOrder,
  useUpdateProductionOrder,
} from './use-production';
import { api } from '@/lib/api';
import { downloadBlob } from '@/lib/download';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));

jest.mock('@/lib/download', () => ({
  downloadBlob: jest.fn(),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

describe('use-production (leitura)', () => {
  it('lista lotes com filtros', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    renderHook(
      () =>
        useProductionOrders({ status: 'IN_PROGRESS', from: 'a', to: 'b' }),
      { wrapper },
    );
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/production/orders', {
        params: { status: 'IN_PROGRESS', from: 'a', to: 'b' },
      }),
    );
  });

  it('carrega o detalhe por id', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: { id: 'o1' } });
    renderHook(() => useProductionOrder('o1'), { wrapper });
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/production/orders/o1'));
  });

  it('lista revisões aprovadas', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    renderHook(() => useApprovedRevisions(), { wrapper });
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/technical-sheets/revisions/approved'),
    );
  });
});

describe('use-production (escrita)', () => {
  it('calcula a prévia com a meta', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: {} });
    const { result } = renderHook(() => useCalculateProductionPreview(), { wrapper });
    await act(() =>
      result.current.mutateAsync({ revisionId: 'rev-1', plannedPortions: 30 }),
    );
    expect(api.post).toHaveBeenCalledWith('/technical-sheets/calculate', {
      revisionId: 'rev-1',
      plannedPortions: 30,
    });
  });

  it('cria, planeja, inicia e cancela', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
    (api.patch as jest.Mock).mockResolvedValue({ data: {} });

    const create = renderHook(() => useCreateProductionOrder(), { wrapper });
    await act(() =>
      create.result.current.mutateAsync({ code: 'L1', sheetRevisionId: 'rev-1' }),
    );
    expect(api.post).toHaveBeenCalledWith('/production/orders', {
      code: 'L1',
      sheetRevisionId: 'rev-1',
    });

    const update = renderHook(() => useUpdateProductionOrder(), { wrapper });
    await act(() =>
      update.result.current.mutateAsync({ id: 'o1', version: 3, plannedPortions: 30 }),
    );
    expect(api.patch).toHaveBeenCalledWith('/production/orders/o1', {
      version: 3,
      plannedPortions: 30,
    });

    const start = renderHook(() => useStartProductionOrder(), { wrapper });
    await act(() => start.result.current.mutateAsync('o1'));
    expect(api.post).toHaveBeenCalledWith('/production/orders/o1/start');

    const cancel = renderHook(() => useCancelProductionOrder(), { wrapper });
    await act(() => cancel.result.current.mutateAsync('o1'));
    expect(api.post).toHaveBeenCalledWith('/production/orders/o1/cancel');
  });

  it('exporta CSV do lote', async () => {
    const blob = new Blob(['x']);
    (api.get as jest.Mock).mockResolvedValueOnce({ data: blob });
    const { result } = renderHook(() => useExportProductionOrderCsv(), { wrapper });
    await act(() => result.current.mutateAsync({ id: 'o1', code: 'LOTE-1' }));
    expect(api.get).toHaveBeenCalledWith('/production/orders/o1/export', {
      params: { format: 'csv' },
      responseType: 'blob',
    });
    expect(downloadBlob).toHaveBeenCalledWith(blob, 'lote-LOTE-1.csv');
  });
});
