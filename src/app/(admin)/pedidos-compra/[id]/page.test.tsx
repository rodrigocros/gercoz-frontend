import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useParams } from 'next/navigation';
import PedidoCompraDetailPage from './page';
import {
  useApprovePurchaseOrder,
  useCancelPurchaseOrder,
  useClosePurchaseOrder,
  usePurchaseOrder,
  useRejectPurchaseOrder,
} from '@/hooks/use-purchase-orders';
import { useAuth } from '@/contexts/auth-context';
import type { PurchaseOrderDetail } from '@/hooks/use-purchase-orders';

jest.mock('@/hooks/use-purchase-orders', () => ({
  usePurchaseOrder: jest.fn(),
  useApprovePurchaseOrder: jest.fn(),
  useRejectPurchaseOrder: jest.fn(),
  useCancelPurchaseOrder: jest.fn(),
  useClosePurchaseOrder: jest.fn(),
}));

jest.mock('@/contexts/auth-context', () => ({
  useAuth: jest.fn(),
}));

jest.mock('next/navigation', () => ({
  useParams: jest.fn(),
}));

jest.mock('../components/receive-dialog', () => ({
  __esModule: true,
  default: ({ open }: { open: boolean }) =>
    open ? <div data-testid="receive-dialog" /> : null,
}));

const mockApprove = jest.fn();
const mockReject = jest.fn();
const mockCancel = jest.fn();
const mockClose = jest.fn();

const makeOrder = (
  overrides: Partial<PurchaseOrderDetail> = {},
): PurchaseOrderDetail => ({
  id: 'po-1',
  number: 12,
  status: 'PENDING_APPROVAL',
  supplier: {
    id: 'sup-1',
    name: 'Distribuidora ABC',
    homologationStatus: 'APPROVED',
  },
  requestedBy: 'u1',
  requestedByName: 'Chef Ana',
  requestedAt: '2026-12-28T12:00:00.000Z',
  approvedBy: null,
  approvedByName: null,
  approvedAt: null,
  rejectedBy: null,
  rejectedByName: null,
  rejectedAt: null,
  rejectionReason: null,
  closedBy: null,
  closedAt: null,
  expectedDeliveryAt: '2026-12-30T12:00:00.000Z',
  notes: 'Entregar cedo',
  items: [
    {
      id: 'poi-1',
      ingredientId: 'ing-1',
      ingredientName: 'Arroz',
      unit: 'KG',
      quantity: 20,
      estimatedUnitPrice: 5,
      receivedQuantity: 0,
      pendingQuantity: 20,
      overReceivedQuantity: 0,
      lastInvoiceUnitPrice: null,
      priceDivergent: false,
    },
  ],
  receipts: [],
  hasPending: true,
  hasDivergence: false,
  ...overrides,
});

const setRole = (role: string) => {
  (useAuth as jest.Mock).mockReturnValue({
    user: { userId: 'u1', restaurantId: 'r1', role, name: 'Usuário' },
  });
};

const renderPage = (order: PurchaseOrderDetail, role = 'ADMIN') => {
  setRole(role);
  (usePurchaseOrder as jest.Mock).mockReturnValue({
    data: order,
    isLoading: false,
    error: null,
  });
  return render(<PedidoCompraDetailPage />);
};

beforeEach(() => {
  jest.clearAllMocks();
  (useParams as jest.Mock).mockReturnValue({ id: 'po-1' });
  mockApprove.mockResolvedValue({});
  mockReject.mockResolvedValue({});
  mockCancel.mockResolvedValue({});
  mockClose.mockResolvedValue({});
  (useApprovePurchaseOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockApprove,
    isPending: false,
  });
  (useRejectPurchaseOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockReject,
    isPending: false,
  });
  (useCancelPurchaseOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockCancel,
    isPending: false,
  });
  (useClosePurchaseOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockClose,
    isPending: false,
  });
});

describe('PedidoCompraDetailPage', () => {
  it('ADMIN em pedido aguardando aprovação vê aprovar, reprovar, editar e cancelar', () => {
    renderPage(makeOrder());

    expect(
      screen.getByRole('heading', { name: 'Pedido #12' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Distribuidora ABC')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aprovar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reprovar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar' })).toHaveAttribute(
      'href',
      '/pedidos-compra/po-1/editar',
    );
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Receber' })).not.toBeInTheDocument();
  });

  it('ADMIN aprova pedido e vê erro da API em alerta', async () => {
    mockApprove.mockRejectedValueOnce({
      response: { data: { message: 'Pedido já aprovado' } },
    });
    const user = userEvent.setup();
    renderPage(makeOrder());

    await user.click(screen.getByRole('button', { name: 'Aprovar' }));

    await waitFor(() => expect(mockApprove).toHaveBeenCalledWith('po-1'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Pedido já aprovado',
    );
  });

  it('ADMIN reprova pedido exigindo motivo', async () => {
    const user = userEvent.setup();
    renderPage(makeOrder());

    await user.click(screen.getByRole('button', { name: 'Reprovar' }));
    expect(
      await screen.findByLabelText('Motivo da reprovação'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Confirmar reprovação' }),
    ).toBeDisabled();

    await user.type(
      screen.getByLabelText('Motivo da reprovação'),
      'Sem verba',
    );
    await user.click(
      screen.getByRole('button', { name: 'Confirmar reprovação' }),
    );

    await waitFor(() =>
      expect(mockReject).toHaveBeenCalledWith({
        id: 'po-1',
        reason: 'Sem verba',
      }),
    );
  });

  it('ADMIN cancela pedido após confirmação', async () => {
    const user = userEvent.setup();
    renderPage(makeOrder());

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(
      await screen.findByRole('button', { name: 'Confirmar cancelamento' }),
    );

    await waitFor(() => expect(mockCancel).toHaveBeenCalledWith('po-1'));
  });

  it('COOK em pedido aprovado vê Receber mas não aprovar/reprovar/encerrar nem ver nota', async () => {
    const order = makeOrder({
      status: 'APPROVED',
      approvedBy: 'u2',
      approvedByName: 'Admin',
      approvedAt: '2026-12-28T13:00:00.000Z',
      receipts: [
        {
          id: 'rec-1',
          invoiceId: 'inv-1',
          invoiceNumber: '123',
          purchasedAt: '2026-12-28T12:00:00.000Z',
          receivedAt: '2026-12-28T15:00:00.000Z',
          receivedByName: 'Chef Ana',
          items: [{ orderItemId: 'poi-1', quantity: 18, invoiceUnitPrice: 5 }],
        },
      ],
      hasPending: true,
    });
    const user = userEvent.setup();
    renderPage(order, 'COOK');

    expect(screen.getByRole('button', { name: 'Receber' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aprovar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reprovar' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Encerrar pendência' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ver nota' })).not.toBeInTheDocument();
    expect(screen.getByText('Nota 123')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Receber' }));
    expect(screen.getByTestId('receive-dialog')).toBeInTheDocument();
  });

  it('CHEF em pedido parcial vê encerrar pendência e link Ver nota', async () => {
    const user = userEvent.setup();
    const order = makeOrder({
      status: 'PARTIALLY_RECEIVED',
      receipts: [
        {
          id: 'rec-1',
          invoiceId: 'inv-1',
          invoiceNumber: null,
          purchasedAt: '2026-12-28T12:00:00.000Z',
          receivedAt: '2026-12-28T15:00:00.000Z',
          receivedByName: 'Chef Ana',
          items: [{ orderItemId: 'poi-1', quantity: 18, invoiceUnitPrice: 5 }],
        },
      ],
    });
    renderPage(order, 'CHEF');

    expect(
      screen.getByRole('button', { name: 'Encerrar pendência' }),
    ).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Ver nota' });
    expect(link).toHaveAttribute('href', '/ingredients/notas');
    expect(screen.getByText('Nota sem número')).toBeInTheDocument();
    expect(screen.getByText('Recebido por Chef Ana')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Encerrar pendência' }),
    );
    await user.click(
      await screen.findByRole('button', { name: 'Confirmar encerramento' }),
    );
    await waitFor(() => expect(mockClose).toHaveBeenCalledWith('po-1'));
  });

  it('mostra motivo de reprovação, aviso de divergência e badges da tabela', () => {
    const order = makeOrder({
      status: 'REJECTED',
      rejectionReason: 'Fornecedor sem documentação',
      hasDivergence: true,
      items: [
        {
          ...makeOrder().items[0],
          receivedQuantity: 18,
          pendingQuantity: 2,
          overReceivedQuantity: 0,
          lastInvoiceUnitPrice: 6,
          priceDivergent: true,
        },
        {
          ...makeOrder().items[0],
          id: 'poi-2',
          ingredientName: 'Leite',
          unit: 'L',
          quantity: 5,
          receivedQuantity: 7,
          pendingQuantity: 0,
          overReceivedQuantity: 2,
          lastInvoiceUnitPrice: 4,
          priceDivergent: false,
        },
      ],
    });
    renderPage(order);

    expect(
      screen.getByText('Fornecedor sem documentação'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Há pendências ou divergências neste pedido.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Divergente')).toBeInTheDocument();
    expect(screen.getAllByText('Pendente').length).toBeGreaterThan(1);
    expect(screen.getByText('2 kg')).toBeInTheDocument();
    expect(screen.getByText('2 l')).toBeInTheDocument();
    expect(screen.getByText('R$ 6,00')).toBeInTheDocument();
  });

  it('mostra carregando e erro de carregamento', () => {
    setRole('ADMIN');
    (usePurchaseOrder as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: true,
      error: null,
    });
    const { rerender } = render(<PedidoCompraDetailPage />);
    expect(screen.getByText('Carregando...')).toBeInTheDocument();

    (usePurchaseOrder as jest.Mock).mockReturnValue({
      data: undefined,
      isLoading: false,
      error: { response: { data: { message: 'Pedido não encontrado' } } },
    });
    rerender(<PedidoCompraDetailPage />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Pedido não encontrado',
    );
  });
});
