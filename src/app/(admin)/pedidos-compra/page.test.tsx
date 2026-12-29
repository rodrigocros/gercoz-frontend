import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PedidosCompraPage from './page';
import { usePurchaseOrders } from '@/hooks/use-purchase-orders';

jest.mock('@/hooks/use-purchase-orders', () => ({
  usePurchaseOrders: jest.fn(),
}));

const orders = [
  {
    id: 'po-1',
    number: 12,
    status: 'APPROVED',
    supplier: { id: 'sup-1', name: 'Distribuidora ABC' },
    requestedByName: 'Chef Ana',
    requestedAt: '2026-12-28T12:00:00.000Z',
    expectedDeliveryAt: '2026-12-30T12:00:00.000Z',
    itemsCount: 2,
    estimatedTotal: 100,
    pendingCount: 2,
    hasDivergence: true,
  },
  {
    id: 'po-2',
    number: 11,
    status: 'PARTIALLY_RECEIVED',
    supplier: { id: 'sup-2', name: 'Hortifruti Silva' },
    requestedByName: 'Chef Ana',
    requestedAt: '2026-12-27T12:00:00.000Z',
    expectedDeliveryAt: null,
    itemsCount: 1,
    estimatedTotal: null,
    pendingCount: 1,
    hasDivergence: false,
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  (usePurchaseOrders as jest.Mock).mockReturnValue({
    data: orders,
    isLoading: false,
    error: null,
  });
});

describe('PedidosCompraPage', () => {
  it('lista número, fornecedor, status, previsão, itens, pendência e total', () => {
    render(<PedidosCompraPage />);

    expect(
      screen.getByRole('heading', { name: 'Pedidos de compra' }),
    ).toBeInTheDocument();
    expect(screen.getByText('#12')).toBeInTheDocument();
    expect(screen.getByText('Distribuidora ABC')).toBeInTheDocument();
    expect(screen.getByText('Aprovado')).toBeInTheDocument();
    expect(screen.getByText('30/12/2026')).toBeInTheDocument();
    expect(screen.getByText('Recebido parcialmente')).toBeInTheDocument();
    expect(screen.getByText('R$ 100,00')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Divergente')).toBeInTheDocument();
    expect(screen.getByText('Pendente')).toBeInTheDocument();
  });

  it('mostra link Novo pedido para /pedidos-compra/novo e Ver para o detalhe', () => {
    render(<PedidosCompraPage />);
    expect(screen.getByRole('link', { name: 'Novo pedido' })).toHaveAttribute(
      'href',
      '/pedidos-compra/novo',
    );
    const viewLinks = screen.getAllByRole('link', { name: 'Ver' });
    expect(viewLinks[0]).toHaveAttribute('href', '/pedidos-compra/po-1');
  });

  it('filtra por status chamando usePurchaseOrders com o status selecionado', async () => {
    const user = userEvent.setup();
    render(<PedidosCompraPage />);

    await user.click(
      screen.getByRole('combobox', { name: 'Filtrar por status' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Aprovado' }));

    await waitFor(() =>
      expect(usePurchaseOrders).toHaveBeenLastCalledWith({ status: 'APPROVED' }),
    );
  });

  it('mostra estado vazio quando não há pedidos', () => {
    (usePurchaseOrders as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: null,
    });
    render(<PedidosCompraPage />);
    expect(
      screen.getByText('Nenhum pedido de compra encontrado.'),
    ).toBeInTheDocument();
  });

  it('mostra estado de carregamento e erro', () => {
    (usePurchaseOrders as jest.Mock).mockReturnValue({
      data: [],
      isLoading: true,
      error: null,
    });
    const { rerender } = render(<PedidosCompraPage />);
    expect(screen.getByText('Carregando...')).toBeInTheDocument();

    (usePurchaseOrders as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      error: { response: { data: { message: 'Falha ao carregar pedidos' } } },
    });
    rerender(<PedidosCompraPage />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Falha ao carregar pedidos',
    );
  });
});
