import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OrdersListPage from './page';
import type { Order } from '@/hooks/use-orders';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));
jest.mock('@/contexts/socket-context', () => ({
  useSocket: () => null,
}));
jest.mock('@/contexts/auth-context', () => ({
  useAuth: () => ({
    user: { userId: 'u1', restaurantId: 'r1', role: 'CASHIER', name: 'Ana' },
  }),
}));
jest.mock('@/hooks/use-menu', () => ({
  useMenu: () => ({ data: [] }),
}));

const baseOrder = (status: Order['status']): Order => ({
  id: 'o1',
  orderNumber: 1,
  type: 'BALCAO',
  status,
  items: [
    {
      id: 'oi1',
      itemId: 'item-un',
      productId: 'item-un',
      name: 'Salgado',
      unit: 'UN',
      quantity: 2,
      unitPrice: 10,
      notes: null,
      theoreticalUnitCost: 4,
      actualUnitCost: 3.5,
      theoreticalSource: 'SHEET',
      sheetRevisionId: 'rev-1',
      theoreticalCost: 8,
      actualCost: 7,
    },
  ],
  subtotal: 20,
  discount: 0,
  total: 20,
  notes: null,
  businessDate: '2026-12-29',
  createdAt: new Date().toISOString(),
  closedAt: null,
});

const renderPage = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <OrdersListPage />
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(window, 'confirm').mockReturnValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('OrdersListPage', () => {
  it('cancels a PENDING order and refreshes the list to CANCELLED without F5', async () => {
    (api.get as jest.Mock)
      .mockResolvedValueOnce({ data: [baseOrder('PENDING')] })
      .mockResolvedValueOnce({ data: [baseOrder('CANCELLED')] });
    (api.patch as jest.Mock).mockResolvedValueOnce({
      data: baseOrder('CANCELLED'),
    });

    renderPage();

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Cancelar pedido' }),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar pedido' }));

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/orders/o1/cancel'),
    );
    await waitFor(() =>
      expect(screen.getByText('Nenhum pedido encontrado.')).toBeInTheDocument(),
    );
    expect(api.get).toHaveBeenCalledTimes(2);

    // In the "Todos" tab the same order now appears as CANCELLED.
    fireEvent.click(screen.getByRole('tab', { name: 'Todos' }));
    await waitFor(() => expect(screen.getByText('Cancelado')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: 'Cancelar pedido' })).toBeNull();
  });

  it('shows 409 backend error as an alert and keeps the order in the list', async () => {
    (api.get as jest.Mock).mockResolvedValue({
      data: [baseOrder('PENDING')],
    });
    (api.patch as jest.Mock).mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Apenas pedidos PENDING podem ser cancelados' },
      },
    });

    renderPage();

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Cancelar pedido' }),
      ).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar pedido' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Apenas pedidos PENDING podem ser cancelados',
      ),
    );
    expect(screen.getByText('#1')).toBeInTheDocument();
  });
});
