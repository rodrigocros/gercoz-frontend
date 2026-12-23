import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useCloseDeviation,
  useCreateDeviation,
  useDeviation,
  useDeviations,
  useGenerateDeviationMovement,
  useTransitionDeviation,
  useVerifyDeviation,
} from './use-deviations';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn() },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const wrapperWith =
  (invalidate: jest.Mock) =>
  function Wrapper({ children }: { children: ReactNode }) {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    client.invalidateQueries = invalidate;
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };

describe('use-deviations (leitura)', () => {
  it('lista desvios com filtros na query key', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: [] });
    const { result } = renderHook(
      () => useDeviations({ status: 'OPEN', severity: 'HIGH' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/deviations', {
      params: { status: 'OPEN', severity: 'HIGH' },
    });
  });

  it('carrega o detalhe por id', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: { id: 'dev-1' } });
    renderHook(() => useDeviation('dev-1'), { wrapper });
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith('/deviations/dev-1'),
    );
  });

  it('detalhe fica desabilitado sem id', () => {
    renderHook(() => useDeviation(''), { wrapper });
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('use-deviations (escrita)', () => {
  it('criar invalida desvios e produção', async () => {
    const invalidate = jest.fn();
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
    const { result } = renderHook(() => useCreateDeviation(), {
      wrapper: wrapperWith(invalidate),
    });
    await act(() =>
      result.current.mutateAsync({ requirement: 'x' } as never),
    );
    expect(api.post).toHaveBeenCalledWith('/deviations', { requirement: 'x' });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['deviations'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['production'] });
  });

  it('transição chama a rota certa com id', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
    const { result } = renderHook(() => useTransitionDeviation(), { wrapper });
    await act(() =>
      result.current.mutateAsync({
        id: 'dev-1',
        action: 'contain',
        version: 1,
        containment: 'ação',
      }),
    );
    expect(api.post).toHaveBeenCalledWith('/deviations/dev-1/transition', {
      action: 'contain',
      version: 1,
      containment: 'ação',
    });
  });

  it('verificação chama /verify', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
    const { result } = renderHook(() => useVerifyDeviation(), { wrapper });
    await act(() =>
      result.current.mutateAsync({
        id: 'dev-1',
        version: 2,
        verificationMethod: 'm',
        verificationResult: 'r',
        evidence: 'e',
        verificationPassed: true,
      }),
    );
    expect(api.post).toHaveBeenCalledWith('/deviations/dev-1/verify', {
      version: 2,
      verificationMethod: 'm',
      verificationResult: 'r',
      evidence: 'e',
      verificationPassed: true,
    });
  });

  it('movimentação de desvio chama /stock-movement e invalida estoque', async () => {
    const invalidate = jest.fn();
    (api.post as jest.Mock).mockResolvedValue({ data: { id: 'mov-1' } });
    const { result } = renderHook(() => useGenerateDeviationMovement(), {
      wrapper: wrapperWith(invalidate),
    });
    await act(() =>
      result.current.mutateAsync({
        id: 'dev-1',
        type: 'LOSS',
        quantity: 2,
        notes: 'Descarte',
      }),
    );
    expect(api.post).toHaveBeenCalledWith('/deviations/dev-1/stock-movement', {
      type: 'LOSS',
      quantity: 2,
      notes: 'Descarte',
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['deviations'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['stock-movements'] });
  });

  it('encerramento chama /close', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
    const { result } = renderHook(() => useCloseDeviation(), { wrapper });
    await act(() =>
      result.current.mutateAsync({ id: 'dev-1', version: 2, notes: 'ok' }),
    );
    expect(api.post).toHaveBeenCalledWith('/deviations/dev-1/close', {
      version: 2,
      notes: 'ok',
    });
  });
});
