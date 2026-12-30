import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  fetchAllocationPreview,
  useAddConsumption,
  useAddControl,
  useAllocationPreview,
  useApprovedRevisions,
  useCalculateProductionPreview,
  useCancelProductionOrder,
  useCloseProductionOrder,
  useCorrectProductionOrder,
  useCreateProductionOrder,
  useExportProductionOrderCsv,
  useProductionOrder,
  useProductionOrders,
  useRemoveConsumption,
  useStartProductionOrder,
  useUpdateConsumption,
  useUpdateProductionOrder,
} from './use-production';
import { api } from '@/lib/api';
import { downloadBlob } from '@/lib/download';

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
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

  it('busca a prévia de rateio sob demanda para a revisão do fechamento', async () => {
    const data = { outputs: [] };
    (api.post as jest.Mock).mockResolvedValueOnce({ data });
    const input = {
      packagingCost: 1.5,
      outputs: [{ sheetOutputId: 'so-1', goodQuantity: 7.5 }],
    };
    await expect(fetchAllocationPreview('o1', input)).resolves.toBe(data);
    expect(api.post).toHaveBeenCalledWith(
      '/production/orders/o1/allocation-preview',
      input,
    );
  });

  it('calcula a prévia de rateio do fechamento por saídas', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { outputs: [] } });
    const input = {
      packagingCost: 10,
      outputs: [{ sheetOutputId: 'so-1', goodQuantity: 8 }],
    };
    renderHook(() => useAllocationPreview('o1', input), { wrapper });
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/production/orders/o1/allocation-preview',
        input,
      ),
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

  it('invalida cmv ao fechar lote de produção', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: {} });
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useCloseProductionOrder(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
      ),
    });

    await act(() =>
      result.current.mutateAsync({ id: 'o1', actualWeight: 3 }),
    );

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['production'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['cmv'] });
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

  it('registra, edita e remove consumo', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
    (api.patch as jest.Mock).mockResolvedValue({ data: {} });
    (api.delete as jest.Mock).mockResolvedValue({ data: {} });

    const add = renderHook(() => useAddConsumption(), { wrapper });
    await act(() =>
      add.result.current.mutateAsync({
        id: 'o1', ingredientId: 'ing-1', quantity: 1.5, unit: 'KG',
      }),
    );
    expect(api.post).toHaveBeenCalledWith('/production/orders/o1/consumptions', {
      ingredientId: 'ing-1', quantity: 1.5, unit: 'KG',
    });

    const update = renderHook(() => useUpdateConsumption(), { wrapper });
    await act(() =>
      update.result.current.mutateAsync({
        id: 'o1', consumptionId: 'c1', quantity: 2, unit: 'KG',
      }),
    );
    expect(api.patch).toHaveBeenCalledWith(
      '/production/orders/o1/consumptions/c1',
      { quantity: 2, unit: 'KG' },
    );

    const remove = renderHook(() => useRemoveConsumption(), { wrapper });
    await act(() =>
      remove.result.current.mutateAsync({ id: 'o1', consumptionId: 'c1' }),
    );
    expect(api.delete).toHaveBeenCalledWith(
      '/production/orders/o1/consumptions/c1',
    );
  });

  it('registra controle, fecha e corrige', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: {} });

    const addControl = renderHook(() => useAddControl(), { wrapper });
    await act(() =>
      addControl.result.current.mutateAsync({
        id: 'o1', type: 'TEMPERATURE',
        measuredAt: '2026-12-14T10:30:00.000Z', value: 4, unit: '°C',
      }),
    );
    expect(api.post).toHaveBeenCalledWith('/production/orders/o1/controls', {
      type: 'TEMPERATURE', measuredAt: '2026-12-14T10:30:00.000Z',
      value: 4, unit: '°C',
    });

    const close = renderHook(() => useCloseProductionOrder(), { wrapper });
    await act(() => close.result.current.mutateAsync({ id: 'o1', actualWeight: 3 }));
    expect(api.post).toHaveBeenCalledWith('/production/orders/o1/close', {
      actualWeight: 3,
    });

    const correct = renderHook(() => useCorrectProductionOrder(), { wrapper });
    await act(() =>
      correct.result.current.mutateAsync({
        id: 'o1', version: 4, actualWeight: 3.2,
      }),
    );
    expect(api.post).toHaveBeenCalledWith('/production/orders/o1/correct', {
      version: 4, actualWeight: 3.2,
    });
  });
});
