import { render, screen, fireEvent } from '@testing-library/react';
import KdsCard from './kds-card';
import { useUpdateOrderStatus } from '@/hooks/use-orders';
import type { Order } from '@/hooks/use-orders';

jest.mock('@/hooks/use-orders');
const mockMutate = jest.fn();
(useUpdateOrderStatus as jest.Mock).mockReturnValue({ mutate: mockMutate, isPending: false });

const pendingOrder: Order = {
  id: 'o1',
  orderNumber: 42,
  type: 'MESA',
  tableNumber: 3,
  status: 'PENDING',
  items: [
    {
      id: 'oi1',
      itemId: 'item-kg',
      productId: 'item-kg',
      name: 'Arroz',
      unit: 'KG',
      quantity: 1.25,
      unitPrice: 20,
      notes: 'sem cebola',
      theoreticalUnitCost: 5,
      actualUnitCost: 4,
      theoreticalSource: 'SHEET',
      sheetRevisionId: 'rev-1',
      theoreticalCost: 6.25,
      actualCost: 5,
    },
    {
      id: 'oi2',
      itemId: 'item-un',
      productId: 'item-un',
      name: 'Pizza',
      unit: 'UN',
      quantity: 2,
      unitPrice: 45,
      notes: null,
      theoreticalUnitCost: 15,
      actualUnitCost: 12,
      theoreticalSource: 'RECIPE',
      sheetRevisionId: null,
      theoreticalCost: 30,
      actualCost: 24,
    },
  ],
  subtotal: 115,
  discount: 0,
  total: 115,
  notes: null,
  businessDate: '2026-12-29',
  createdAt: new Date().toISOString(),
  closedAt: null,
};

beforeEach(() => {
  mockMutate.mockClear();
});

describe('KdsCard', () => {
  it('renders order number and items with decimal quantities and units', () => {
    render(<KdsCard order={pendingOrder} />);
    expect(screen.getByText(/#42/)).toBeInTheDocument();
    expect(screen.getByText(/1,25 kg × Arroz/)).toBeInTheDocument();
    expect(screen.getByText(/2 un × Pizza/)).toBeInTheDocument();
    expect(screen.getByText(/sem cebola/)).toBeInTheDocument();
  });

  it('shows Iniciar Preparo button when status is PENDING', () => {
    render(<KdsCard order={pendingOrder} />);
    expect(screen.getByRole('button', { name: /iniciar preparo/i })).toBeInTheDocument();
  });

  it('calls updateStatus with PREPARING on Iniciar Preparo click', () => {
    render(<KdsCard order={pendingOrder} />);
    fireEvent.click(screen.getByRole('button', { name: /iniciar preparo/i }));
    expect(mockMutate).toHaveBeenCalledWith({ id: 'o1', status: 'PREPARING' });
  });

  it('calls updateStatus with READY when order is PREPARING', () => {
    render(<KdsCard order={{ ...pendingOrder, status: 'PREPARING' }} />);
    fireEvent.click(screen.getByRole('button', { name: /marcar pronto/i }));
    expect(mockMutate).toHaveBeenCalledWith({ id: 'o1', status: 'READY' });
  });
});
