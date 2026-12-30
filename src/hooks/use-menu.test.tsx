import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import { useMenu, useToggleProduct } from './use-menu';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), patch: jest.fn() },
}));

const createWrapper = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = jest.spyOn(qc, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return { qc, wrapper, invalidate };
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useMenu', () => {
  it('fetches menu from /menu including unit, stock and canSell', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [
        {
          id: '1',
          name: 'Pizza Margherita',
          salePrice: 45.0,
          isActive: true,
          unit: 'UN',
          stock: 3,
          canSell: true,
        },
      ],
    });
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useMenu(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/menu');
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0]).toMatchObject({
      unit: 'UN',
      stock: 3,
      canSell: true,
    });
  });
});

describe('useToggleProduct', () => {
  it('PATCHes /menu/:id/toggle and invalidates menu', async () => {
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: {} });
    const { wrapper, invalidate } = createWrapper();
    const { result } = renderHook(() => useToggleProduct(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync('p1');
    });

    expect(api.patch).toHaveBeenCalledWith('/menu/p1/toggle');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['menu'] });
  });
});
