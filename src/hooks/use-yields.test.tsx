import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useAggregateTrials,
  useApproveYieldFactor,
  useCreateFactorFromTrials,
  useCreateYieldFactor,
  useCreateYieldTrial,
  useDeactivateYieldFactor,
  useUpdateYieldFactor,
  useYieldFactors,
  useYieldTrials,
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
  it('lista fatores com filtros', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [{ id: 'f1', kind: 'FC' }],
    });
    const { result } = renderHook(
      () => useYieldFactors({ status: 'APPROVED', ingredientId: 'ing-1' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/yields/factors', {
      params: { status: 'APPROVED', ingredientId: 'ing-1' },
    });
    expect(result.current.data?.[0].id).toBe('f1');
  });

  it('lista ensaios com filtro de insumo', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [{ id: 't1', performedAt: '2026-12-12T10:00:00.000Z' }],
    });
    const { result } = renderHook(() => useYieldTrials({ ingredientId: 'ing-1' }), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/yields/trials', {
      params: { ingredientId: 'ing-1' },
    });
    expect(result.current.data?.[0].id).toBe('t1');
  });
});

describe('use-yields (escrita)', () => {
  const qcWrapper = (qc: QueryClient) => {
    function QcWrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return QcWrapper;
  };

  it('cria fator e invalida a chave yields', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'f9' } });
    const { result } = renderHook(() => useCreateYieldFactor(), {
      wrapper: qcWrapper(qc),
    });
    await result.current.mutateAsync({
      kind: 'FC',
      value: 1.25,
      ingredientId: 'ing-1',
    });
    expect(api.post).toHaveBeenCalledWith('/yields/factors', {
      kind: 'FC',
      value: 1.25,
      ingredientId: 'ing-1',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['yields'] });
  });

  it('atualiza fator com PATCH', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: { id: 'f1' } });
    const { result } = renderHook(() => useUpdateYieldFactor(), {
      wrapper: qcWrapper(qc),
    });
    await result.current.mutateAsync({ id: 'f1', value: 1.5 });
    expect(api.patch).toHaveBeenCalledWith('/yields/factors/f1', { value: 1.5 });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['yields'] });
  });

  it('aprova e desativa fator sem corpo', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
    const approve = renderHook(() => useApproveYieldFactor(), { wrapper });
    await approve.result.current.mutateAsync({ id: 'f1' });
    expect(api.post).toHaveBeenCalledWith('/yields/factors/f1/approve');

    (api.delete as jest.Mock).mockResolvedValue({ data: null });
    const deactivate = renderHook(() => useDeactivateYieldFactor(), { wrapper });
    await deactivate.result.current.mutateAsync({ id: 'f1' });
    expect(api.delete).toHaveBeenCalledWith('/yields/factors/f1');
  });

  it('cria fator medido a partir dos ensaios', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'f2' } });
    const { result } = renderHook(() => useCreateFactorFromTrials(), {
      wrapper: qcWrapper(qc),
    });
    await result.current.mutateAsync({ kind: 'FC', ingredientId: 'ing-1' });
    expect(api.post).toHaveBeenCalledWith('/yields/factors/from-trials', {
      kind: 'FC',
      ingredientId: 'ing-1',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['yields'] });
  });

  it('cria ensaio e invalida a chave yields', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 't1' } });
    const { result } = renderHook(() => useCreateYieldTrial(), {
      wrapper: qcWrapper(qc),
    });
    await result.current.mutateAsync({
      performedAt: '2026-12-12T10:00:00.000Z',
      pb: 10,
      pl: 9,
      pc: 8,
    });
    expect(api.post).toHaveBeenCalledWith('/yields/trials', {
      performedAt: '2026-12-12T10:00:00.000Z',
      pb: 10,
      pl: 9,
      pc: 8,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['yields'] });
  });

  it('agrega ensaios sem invalidar cache', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { count: 3 } });
    const { result } = renderHook(() => useAggregateTrials(), {
      wrapper: qcWrapper(qc),
    });
    await result.current.mutateAsync({ ingredientId: 'ing-1' });
    expect(api.post).toHaveBeenCalledWith('/yields/trials/aggregate', {
      ingredientId: 'ing-1',
    });
    expect(invalidateSpy).not.toHaveBeenCalled();
  });
});
