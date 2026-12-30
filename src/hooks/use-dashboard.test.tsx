import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useDashboardPending,
  useDashboardProducts,
  useDashboardSummary,
} from './use-dashboard';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({ api: { get: jest.fn() } }));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, wrapper };
};

describe('useDashboard hooks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('useDashboardProducts busca /dashboard/products e tipa os campos do backend', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [
        {
          id: 'p1',
          name: 'Pizza',
          categoryName: 'Pratos',
          unit: 'UN',
          stock: 4,
          costPrice: 18,
          averageStockCost: 18,
          theoreticalCost: 20,
          theoreticalSource: 'SHEET',
          salePrice: 40,
          margin: 20,
          marginPct: 50,
          roi: 100,
          classification: 'ALTO',
          canSell: true,
          canProduce: true,
        },
      ],
    });
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useDashboardProducts(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/dashboard/products');
    expect(result.current.data?.[0]).toMatchObject({
      theoreticalCost: 20,
      theoreticalSource: 'SHEET',
      averageStockCost: 18,
      classification: 'ALTO',
    });
  });

  it('useDashboardSummary sem parâmetros busca /dashboard/summary sem query', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: {
        period: { from: '2026-12-01', to: '2026-12-31' },
        salesNet: 2000,
        totalProducts: 5,
        avgMarginPct: 42,
        avgRoi: 72,
        lowMarginCount: 1,
        stockAlerts: [],
      },
    });
    const { queryClient, wrapper } = createWrapper();
    const { result } = renderHook(() => useDashboardSummary(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/dashboard/summary');
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(result.current.data?.salesNet).toBe(2000);
    expect(
      queryClient.getQueryData(['dashboard', 'summary', null, null]),
    ).toMatchObject({ totalProducts: 5 });
  });

  it('useDashboardSummary com from/to envia params e separa o cache por período', async () => {
    (api.get as jest.Mock)
      .mockResolvedValueOnce({ data: { totalProducts: 1, salesNet: 100 } })
      .mockResolvedValueOnce({ data: { totalProducts: 2, salesNet: 200 } });
    const { queryClient, wrapper } = createWrapper();

    const first = renderHook(
      () =>
        useDashboardSummary({ from: '2026-12-01', to: '2026-12-31' }),
      { wrapper },
    );
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/dashboard/summary', {
      params: { from: '2026-12-01', to: '2026-12-31' },
    });

    const second = renderHook(
      () =>
        useDashboardSummary({ from: '2026-11-01', to: '2026-11-30' }),
      { wrapper },
    );
    await waitFor(() => expect(second.result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/dashboard/summary', {
      params: { from: '2026-11-01', to: '2026-11-30' },
    });
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(
      queryClient.getQueryData([
        'dashboard',
        'summary',
        '2026-12-01',
        '2026-12-31',
      ]),
    ).toMatchObject({ salesNet: 100 });
    expect(
      queryClient.getQueryData([
        'dashboard',
        'summary',
        '2026-11-01',
        '2026-11-30',
      ]),
    ).toMatchObject({ salesNet: 200 });
    expect(second.result.current.data?.salesNet).toBe(200);
  });

  it('useDashboardSummary envia somente os parâmetros informados', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: { totalProducts: 0 } });
    const { wrapper } = createWrapper();
    const { result } = renderHook(
      () => useDashboardSummary({ from: '2026-12-29' }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/dashboard/summary', {
      params: { from: '2026-12-29' },
    });
  });

  it('useDashboardSummary com enabled=false não busca dados', () => {
    const { wrapper } = createWrapper();
    const { result } = renderHook(
      () =>
        useDashboardSummary(
          { from: '2026-12-31', to: '2026-12-01' },
          { enabled: false },
        ),
      { wrapper },
    );

    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.isLoading).toBe(false);
    expect(api.get).not.toHaveBeenCalled();
  });

  it('useDashboardPending busca /dashboard/pending', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [
        {
          type: 'SEM_CUSTO',
          count: 1,
          items: [
            {
              id: 'p2',
              name: 'Água',
              link: '/products?itemId=p2',
              detail: 'Sem custo cadastrado',
            },
          ],
        },
      ],
    });
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useDashboardPending(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/dashboard/pending');
    expect(result.current.data?.[0].type).toBe('SEM_CUSTO');
    expect(result.current.data?.[0].items[0].link).toBe('/products?itemId=p2');
  });

  it('propaga erros das consultas sem engolir', async () => {
    const error = new Error('Falha de rede');
    (api.get as jest.Mock)
      .mockRejectedValueOnce(error)
      .mockRejectedValueOnce(error)
      .mockRejectedValueOnce(error);
    const { wrapper } = createWrapper();

    const products = renderHook(() => useDashboardProducts(), { wrapper });
    const summary = renderHook(() => useDashboardSummary(), { wrapper });
    const pending = renderHook(() => useDashboardPending(), { wrapper });

    await waitFor(() => expect(products.result.current.isError).toBe(true));
    await waitFor(() => expect(summary.result.current.isError).toBe(true));
    await waitFor(() => expect(pending.result.current.isError).toBe(true));
    expect(products.result.current.error).toBe(error);
    expect(summary.result.current.error).toBe(error);
    expect(pending.result.current.error).toBe(error);
  });
});
