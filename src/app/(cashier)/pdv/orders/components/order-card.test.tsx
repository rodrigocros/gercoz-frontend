import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import OrderCard from './order-card';
import type { Order } from '@/hooks/use-orders';
import {
  useAddOrderItem,
  useCancelOrder,
  useRemoveOrderItem,
  useUpdateOrderStatus,
} from '@/hooks/use-orders';
import { useMenu } from '@/hooks/use-menu';

jest.mock('@/hooks/use-orders');
jest.mock('@/hooks/use-menu');
jest.mock('@/contexts/auth-context', () => ({
  useAuth: () => ({
    user: { userId: 'u1', restaurantId: 'r1', role: 'CASHIER', name: 'Ana' },
  }),
}));

const mockUpdateStatus = jest.fn();
const mockCancel = jest.fn();
const mockAddItem = jest.fn();
const mockRemoveItem = jest.fn();

const makeOrder = (status: Order['status'] = 'PENDING'): Order => ({
  id: 'o1',
  orderNumber: 12,
  type: 'MESA',
  tableNumber: 3,
  status,
  items: [
    {
      id: 'oi1',
      itemId: 'item-kg',
      productId: 'item-kg',
      name: 'Arroz',
      unit: 'KG',
      quantity: 1.25,
      unitPrice: 20,
      notes: null,
      theoreticalUnitCost: 5,
      actualUnitCost: 4,
      theoreticalSource: 'SHEET',
      sheetRevisionId: 'rev-1',
      theoreticalCost: 6.25,
      actualCost: 5,
    },
  ],
  subtotal: 25,
  discount: 0,
  total: 25,
  notes: null,
  businessDate: '2026-12-29',
  createdAt: new Date().toISOString(),
  closedAt: null,
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(window, 'confirm').mockReturnValue(true);
  (useUpdateOrderStatus as jest.Mock).mockReturnValue({
    mutate: mockUpdateStatus,
    mutateAsync: mockUpdateStatus,
    isPending: false,
  });
  (useCancelOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockCancel,
    isPending: false,
  });
  (useAddOrderItem as jest.Mock).mockReturnValue({
    mutateAsync: mockAddItem,
    isPending: false,
  });
  (useRemoveOrderItem as jest.Mock).mockReturnValue({
    mutateAsync: mockRemoveItem,
    isPending: false,
  });
  (useMenu as jest.Mock).mockReturnValue({
    data: [
      {
        id: 'item-kg',
        name: 'Arroz',
        salePrice: 20,
        preparationTime: 10,
        isActive: true,
        unit: 'KG',
        stock: 2.5,
        canSell: true,
      },
      {
        id: 'item-un',
        name: 'Salgado',
        salePrice: 10,
        preparationTime: 5,
        isActive: true,
        unit: 'UN',
        stock: 4,
        canSell: true,
      },
      {
        id: 'item-kg-low',
        name: 'Molho',
        salePrice: 8,
        preparationTime: 5,
        isActive: true,
        unit: 'KG',
        stock: 0.5,
        canSell: true,
      },
      {
        id: 'item-hidden',
        name: 'Insumo',
        salePrice: 0,
        preparationTime: 5,
        isActive: true,
        unit: 'KG',
        stock: 10,
        canSell: false,
      },
    ],
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('OrderCard', () => {
  it('renders decimal quantities with unit', () => {
    render(<OrderCard order={makeOrder()} />);
    expect(screen.getByText(/1,25 kg × Arroz/)).toBeInTheDocument();
  });

  it('shows cancel and item editing only for PENDING orders', () => {
    const { rerender } = render(<OrderCard order={makeOrder('PENDING')} />);
    expect(
      screen.getByRole('button', { name: 'Cancelar pedido' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Remover Arroz')).toBeInTheDocument();
    expect(screen.getByLabelText('Item para adicionar')).toBeInTheDocument();

    rerender(<OrderCard order={makeOrder('PREPARING')} />);
    expect(screen.queryByRole('button', { name: 'Cancelar pedido' })).toBeNull();
    expect(screen.queryByLabelText('Remover Arroz')).toBeNull();
    expect(screen.queryByLabelText('Item para adicionar')).toBeNull();

    rerender(<OrderCard order={makeOrder('READY')} />);
    expect(screen.queryByRole('button', { name: 'Cancelar pedido' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Marcar Entregue' })).toBeInTheDocument();
  });

  it('cancels PENDING order via hook', async () => {
    mockCancel.mockResolvedValueOnce({});
    render(<OrderCard order={makeOrder('PENDING')} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar pedido' }));

    await waitFor(() =>
      expect(mockCancel).toHaveBeenCalledWith({ id: 'o1' }),
    );
  });

  it('removes a PENDING order item via hook using the order item id', async () => {
    mockRemoveItem.mockResolvedValueOnce({});
    render(<OrderCard order={makeOrder('PENDING')} />);

    fireEvent.click(screen.getByLabelText('Remover Arroz'));

    await waitFor(() =>
      expect(mockRemoveItem).toHaveBeenCalledWith({
        orderId: 'o1',
        orderItemId: 'oi1',
      }),
    );
  });

  it('adds an item with fractional quantity, notes and only sellable menu options', async () => {
    mockAddItem.mockResolvedValueOnce({});
    render(<OrderCard order={makeOrder('PENDING')} />);

    const select = screen.getByLabelText('Item para adicionar');
    expect(
      screen.queryByRole('option', { name: /Insumo/ }),
    ).not.toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'item-kg' } });
    fireEvent.change(screen.getByLabelText('Quantidade do item'), {
      target: { value: '0,5' },
    });
    fireEvent.change(screen.getByLabelText('Observações do item'), {
      target: { value: 'bem passado' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }));

    await waitFor(() =>
      expect(mockAddItem).toHaveBeenCalledWith({
        orderId: 'o1',
        itemId: 'item-kg',
        quantity: 0.5,
        notes: 'bem passado',
      }),
    );
  });

  it('pre-fills fractional initial quantity with min(1, available) for low-stock SKUs', async () => {
    mockAddItem.mockResolvedValueOnce({});
    render(<OrderCard order={makeOrder('PENDING')} />);

    fireEvent.change(screen.getByLabelText('Item para adicionar'), {
      target: { value: 'item-kg-low' },
    });
    expect(screen.getByLabelText('Quantidade do item')).toHaveValue('0,5');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }));

    await waitFor(() =>
      expect(mockAddItem).toHaveBeenCalledWith({
        orderId: 'o1',
        itemId: 'item-kg-low',
        quantity: 0.5,
        notes: undefined,
      }),
    );
    expect(
      screen.queryByText('Sem saldo: produza ou registre entrada'),
    ).not.toBeInTheDocument();
  });

  it('blocks adding above available balance with the exact warning', async () => {
    render(<OrderCard order={makeOrder('PENDING')} />);

    fireEvent.change(screen.getByLabelText('Item para adicionar'), {
      target: { value: 'item-kg' },
    });
    fireEvent.change(screen.getByLabelText('Quantidade do item'), {
      target: { value: '2,6' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }));

    await waitFor(() =>
      expect(
        screen.getByText('Sem saldo: produza ou registre entrada'),
      ).toBeInTheDocument(),
    );
    expect(mockAddItem).not.toHaveBeenCalled();
  });

  it('shows backend 409 error clearly when item edit fails', async () => {
    mockRemoveItem.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message: 'Pedido já iniciado no KDS: itens não podem ser alterados',
        },
      },
    });
    render(<OrderCard order={makeOrder('PENDING')} />);

    fireEvent.click(screen.getByLabelText('Remover Arroz'));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Pedido já iniciado no KDS: itens não podem ser alterados',
      ),
    );
    expect(screen.getByText('#12')).toBeInTheDocument();
  });

  it('shows backend 409 error clearly when add fails', async () => {
    mockAddItem.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message: 'Pedido já iniciado no KDS: itens não podem ser alterados',
        },
      },
    });
    render(<OrderCard order={makeOrder('PENDING')} />);

    fireEvent.change(screen.getByLabelText('Item para adicionar'), {
      target: { value: 'item-un' },
    });
    fireEvent.change(screen.getByLabelText('Quantidade do item'), {
      target: { value: '1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar item' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Pedido já iniciado no KDS: itens não podem ser alterados',
      ),
    );
  });
});
