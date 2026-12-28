import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReceiveDialog from './receive-dialog';
import { useReceivePurchaseOrder } from '@/hooks/use-purchase-orders';
import type { PurchaseOrderDetail } from '@/hooks/use-purchase-orders';

jest.mock('@/hooks/use-purchase-orders', () => ({
  useReceivePurchaseOrder: jest.fn(),
}));

const mockReceive = jest.fn();

const makeOrder = (
  overrides: Partial<PurchaseOrderDetail> = {},
): PurchaseOrderDetail => ({
  id: 'po-1',
  number: 12,
  status: 'APPROVED',
  supplier: {
    id: 'sup-1',
    name: 'Distribuidora ABC',
    homologationStatus: 'APPROVED',
  },
  requestedBy: 'u1',
  requestedByName: 'Chef Ana',
  requestedAt: '2026-12-28T12:00:00.000Z',
  approvedBy: 'u2',
  approvedByName: 'Admin',
  approvedAt: '2026-12-28T13:00:00.000Z',
  rejectedBy: null,
  rejectedByName: null,
  rejectedAt: null,
  rejectionReason: null,
  closedBy: null,
  closedAt: null,
  expectedDeliveryAt: null,
  notes: null,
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
    {
      id: 'poi-2',
      ingredientId: 'ing-2',
      ingredientName: 'Leite',
      unit: 'L',
      quantity: 5,
      estimatedUnitPrice: 4,
      receivedQuantity: 5,
      pendingQuantity: 0,
      overReceivedQuantity: 0,
      lastInvoiceUnitPrice: 4,
      priceDivergent: false,
    },
  ],
  receipts: [],
  hasPending: true,
  hasDivergence: false,
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockReceive.mockResolvedValue({
    invoice: { id: 'inv-1', invoiceNumber: '123' },
    order: makeOrder({
      status: 'PARTIALLY_RECEIVED',
      items: [
        {
          ...makeOrder().items[0],
          receivedQuantity: 18,
          pendingQuantity: 2,
        },
        makeOrder().items[1],
      ],
    }),
  });
  (useReceivePurchaseOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockReceive,
    isPending: false,
  });
});

describe('ReceiveDialog', () => {
  it('mostra apenas itens pendentes com quantidade e preço pré-preenchidos e total sincronizado', () => {
    render(
      <ReceiveDialog order={makeOrder()} open onOpenChange={jest.fn()} />,
    );

    expect(screen.getByText(/Arroz/)).toBeInTheDocument();
    expect(screen.queryByText(/Leite/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Quantidade recebida 1')).toHaveValue('20');
    expect(screen.getByLabelText('Valor unitário 1')).toHaveValue('5');
    expect(screen.getByLabelText('Total da nota')).toHaveValue('100.00');
    expect(screen.getByText('Prévia da composição')).toBeInTheDocument();
    expect(screen.getByText('Total da composição')).toBeInTheDocument();
  });

  it('recalcula o total ao alterar a quantidade e envia payload com 18 e total 90', async () => {
    const user = userEvent.setup();
    render(
      <ReceiveDialog order={makeOrder()} open onOpenChange={jest.fn()} />,
    );

    await user.clear(screen.getByLabelText('Quantidade recebida 1'));
    await user.type(screen.getByLabelText('Quantidade recebida 1'), '18');

    await waitFor(() =>
      expect(screen.getByLabelText('Total da nota')).toHaveValue('90.00'),
    );

    await user.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );

    await waitFor(() => expect(mockReceive).toHaveBeenCalled());
    expect(mockReceive).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'po-1',
        totalValue: 90,
        items: [
          expect.objectContaining({
            orderItemId: 'poi-1',
            quantity: 18,
            unitPrice: 5,
          }),
        ],
      }),
    );
  });

  it('envia preço unitário divergente digitado como veio', async () => {
    const user = userEvent.setup();
    render(
      <ReceiveDialog order={makeOrder()} open onOpenChange={jest.fn()} />,
    );

    await user.clear(screen.getByLabelText('Valor unitário 1'));
    await user.type(screen.getByLabelText('Valor unitário 1'), '6');

    await waitFor(() =>
      expect(screen.getByLabelText('Total da nota')).toHaveValue('120.00'),
    );

    await user.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );

    await waitFor(() => expect(mockReceive).toHaveBeenCalled());
    const payload = mockReceive.mock.calls[0][0];
    expect(payload.totalValue).toBe(120);
    expect(payload.items[0].unitPrice).toBe(6);
  });

  it('alterna desabilitação entre imposto simples e detalhamento por item', async () => {
    const user = userEvent.setup();
    render(
      <ReceiveDialog order={makeOrder()} open onOpenChange={jest.fn()} />,
    );

    await user.type(screen.getByLabelText('Impostos por fora (R$)'), '3');
    expect(screen.getByLabelText('IPI valor')).toBeDisabled();
    expect(
      screen.getByText('Limpe "Impostos por fora (R$)" para detalhar por item'),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Impostos por fora (R$)'));
    await user.click(screen.getByText('Detalhamento fiscal (opcional)'));
    await user.type(screen.getByLabelText('IPI valor'), '5');

    expect(screen.getByLabelText('Impostos por fora (R$)')).toBeDisabled();
    expect(
      screen.getByText('Preenchido pelo detalhamento fiscal dos itens'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByLabelText('Total da nota')).toHaveValue('105.00'),
    );
  });

  it('exige total da nota preenchido', async () => {
    const user = userEvent.setup();
    render(
      <ReceiveDialog order={makeOrder()} open onOpenChange={jest.fn()} />,
    );

    await user.clear(screen.getByLabelText('Total da nota'));
    await user.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );

    expect(
      await screen.findByText('Informe o total da nota'),
    ).toBeInTheDocument();
    expect(mockReceive).not.toHaveBeenCalled();
  });

  it('exibe erro 409 de fornecedor bloqueado em alerta', async () => {
    mockReceive.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { message: 'Fornecedor bloqueado para compras' },
      },
    });
    const user = userEvent.setup();
    render(
      <ReceiveDialog order={makeOrder()} open onOpenChange={jest.fn()} />,
    );

    await user.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Fornecedor bloqueado para compras',
    );
  });

  it('exibe erro de total divergente sob o campo', async () => {
    mockReceive.mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          message: 'Total da nota difere da composição',
          fieldErrors: {
            totalValue: 'Total da nota difere da composição',
          },
        },
      },
    });
    const user = userEvent.setup();
    render(
      <ReceiveDialog order={makeOrder()} open onOpenChange={jest.fn()} />,
    );

    await user.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );

    expect(
      await screen.findByText('Total da nota difere da composição'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Total da nota')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('em sucesso mostra recibo criado, pendências e divergências', async () => {
    mockReceive.mockResolvedValueOnce({
      invoice: { id: 'inv-1', invoiceNumber: '123' },
      order: makeOrder({
        status: 'PARTIALLY_RECEIVED',
        hasDivergence: true,
        items: [
          {
            ...makeOrder().items[0],
            receivedQuantity: 18,
            pendingQuantity: 2,
          },
          makeOrder().items[1],
        ],
      }),
    });
    const user = userEvent.setup();
    render(
      <ReceiveDialog order={makeOrder()} open onOpenChange={jest.fn()} />,
    );

    await user.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );

    expect(
      await screen.findByText('Recebimento registrado'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Nota 123 criada e entrada no estoque registrada',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Pendente: Arroz — 2 KG')).toBeInTheDocument();
    expect(
      screen.getByText('Há divergências registradas.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeInTheDocument();
  });

  it('limpa o estado ao fechar e reabrir', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ReceiveDialog order={makeOrder()} open onOpenChange={jest.fn()} />,
    );
    await user.clear(screen.getByLabelText('Quantidade recebida 1'));
    await user.type(screen.getByLabelText('Quantidade recebida 1'), '18');
    await user.click(
      screen.getByRole('button', { name: 'Confirmar recebimento' }),
    );
    expect(
      await screen.findByText('Recebimento registrado'),
    ).toBeInTheDocument();

    rerender(
      <ReceiveDialog order={makeOrder()} open={false} onOpenChange={jest.fn()} />,
    );
    rerender(
      <ReceiveDialog order={makeOrder()} open onOpenChange={jest.fn()} />,
    );

    expect(screen.queryByText('Recebimento registrado')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Quantidade recebida 1')).toHaveValue('20');
  });
});
