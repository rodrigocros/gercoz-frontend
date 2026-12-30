import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useAddOrderItem,
  useCancelOrder,
  useCreateOrder,
  useOrders,
  useRemoveOrderItem,
  useUpdateOrderStatus,
} from './use-orders';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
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

const expectInventoryInvalidations = (invalidate: jest.SpyInstance) => {
  for (const queryKey of [
    ['orders'],
    ['items'],
    ['stock-movements'],
    ['dashboard'],
    ['menu'],
    ['products'],
    ['cmv'],
  ]) {
    expect(invalidate).toHaveBeenCalledWith({ queryKey });
  }
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useOrders', () => {
  it('fetches orders from /orders', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [
        { id: 'o1', orderNumber: 1, status: 'PENDING', type: 'BALCAO', total: 45 },
      ],
    });
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useOrders(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data[0].status).toBe('PENDING');
  });
});

describe('useCreateOrder', () => {
  it('sends canonical itemId and decimal quantity payload to POST /orders', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'o1' } });
    const { wrapper, invalidate } = createWrapper();
    const { result } = renderHook(() => useCreateOrder(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        type: 'BALCAO',
        discount: 2,
        items: [{ itemId: 'item-kg', quantity: 1.25, notes: 'sem sal' }],
      });
    });

    expect(api.post).toHaveBeenCalledWith('/orders', {
      type: 'BALCAO',
      discount: 2,
      items: [{ itemId: 'item-kg', quantity: 1.25, notes: 'sem sal' }],
    });
    expectInventoryInvalidations(invalidate);
  });

  it('propagates 409 backend errors instead of swallowing them', async () => {
    (api.post as jest.Mock).mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message:
            'Estoque insuficiente para vender Arroz: disponível 1 kg, solicitado 2 kg.',
        },
      },
    });
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useCreateOrder(), { wrapper });

    await expect(
      result.current.mutateAsync({
        type: 'BALCAO',
        items: [{ itemId: 'item-kg', quantity: 2 }],
      }),
    ).rejects.toMatchObject({
      response: {
        status: 409,
        data: {
          message:
            'Estoque insuficiente para vender Arroz: disponível 1 kg, solicitado 2 kg.',
        },
      },
    });
  });
});

describe('useCancelOrder', () => {
  it('calls PATCH /orders/:id/cancel and invalidates orders plus stock caches', async () => {
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: { id: 'o1', status: 'CANCELLED' } });
    const { wrapper, invalidate } = createWrapper();
    const { result } = renderHook(() => useCancelOrder(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ id: 'o1' });
    });

    expect(api.patch).toHaveBeenCalledWith('/orders/o1/cancel');
    expectInventoryInvalidations(invalidate);
  });

  it('propagates 409 when cancelling a non-PENDING order', async () => {
    (api.patch as jest.Mock).mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Apenas pedidos PENDING podem ser cancelados' },
      },
    });
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useCancelOrder(), { wrapper });

    await expect(result.current.mutateAsync({ id: 'o1' })).rejects.toMatchObject({
      response: { status: 409 },
    });
  });
});

describe('useAddOrderItem', () => {
  it('posts { itemId, quantity, notes } to /orders/:id/items and invalidates caches', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'oi2' } });
    const { wrapper, invalidate } = createWrapper();
    const { result } = renderHook(() => useAddOrderItem(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        orderId: 'o1',
        itemId: 'item-kg',
        quantity: 0.5,
        notes: 'bem passado',
      });
    });

    expect(api.post).toHaveBeenCalledWith('/orders/o1/items', {
      itemId: 'item-kg',
      quantity: 0.5,
      notes: 'bem passado',
    });
    expectInventoryInvalidations(invalidate);
  });

  it('omits notes when not informed', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'oi2' } });
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useAddOrderItem(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        orderId: 'o1',
        itemId: 'item-kg',
        quantity: 0.5,
      });
    });

    expect(api.post).toHaveBeenCalledWith('/orders/o1/items', {
      itemId: 'item-kg',
      quantity: 0.5,
    });
  });

  it('propagates 409 when the order is no longer PENDING', async () => {
    (api.post as jest.Mock).mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message: 'Pedido já iniciado no KDS: itens não podem ser alterados',
        },
      },
    });
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useAddOrderItem(), { wrapper });

    await expect(
      result.current.mutateAsync({ orderId: 'o1', itemId: 'i1', quantity: 1 }),
    ).rejects.toMatchObject({
      response: {
        status: 409,
        data: {
          message: 'Pedido já iniciado no KDS: itens não podem ser alterados',
        },
      },
    });
  });
});

describe('useRemoveOrderItem', () => {
  it('calls DELETE /orders/:id/items/:itemId and invalidates caches', async () => {
    (api.delete as jest.Mock).mockResolvedValueOnce({ data: {} });
    const { wrapper, invalidate } = createWrapper();
    const { result } = renderHook(() => useRemoveOrderItem(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ orderId: 'o1', orderItemId: 'oi1' });
    });

    expect(api.delete).toHaveBeenCalledWith('/orders/o1/items/oi1');
    expectInventoryInvalidations(invalidate);
  });
});

describe('useUpdateOrderStatus', () => {
  it('keeps PATCHing only /orders/:id/status without touching stock caches', async () => {
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: { id: 'o1', status: 'PREPARING' } });
    const { wrapper, invalidate } = createWrapper();
    const { result } = renderHook(() => useUpdateOrderStatus(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ id: 'o1', status: 'PREPARING' });
    });

    expect(api.patch).toHaveBeenCalledWith('/orders/o1/status', { status: 'PREPARING' });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['orders'] });
    expect(api.patch).toHaveBeenCalledTimes(1);
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['stock-movements'] });
  });
});
