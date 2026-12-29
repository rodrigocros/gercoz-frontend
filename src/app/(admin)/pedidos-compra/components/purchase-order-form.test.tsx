import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PurchaseOrderForm from './purchase-order-form';
import {
  useCreatePurchaseOrder,
  usePurchaseOrderLookups,
  useUpdatePurchaseOrder,
} from '@/hooks/use-purchase-orders';
import { useRouter } from 'next/navigation';
import type { PurchaseOrderDetail } from '@/hooks/use-purchase-orders';

jest.mock('@/hooks/use-purchase-orders', () => ({
  usePurchaseOrderLookups: jest.fn(),
  useCreatePurchaseOrder: jest.fn(),
  useUpdatePurchaseOrder: jest.fn(),
}));

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockPush = jest.fn();

const lookups = {
  suppliers: [
    { id: 'sup-1', name: 'Distribuidora ABC', homologationStatus: 'APPROVED' },
    { id: 'sup-2', name: 'Fornecedor Pendente', homologationStatus: 'PENDING' },
  ],
  ingredients: [
    { id: 'ing-1', name: 'Arroz', unit: 'KG', category: 'Grãos e farinhas' },
    { id: 'ing-2', name: 'Leite', unit: 'L', category: 'Laticínios' },
  ],
};

const order: PurchaseOrderDetail = {
  id: 'po-1',
  number: 7,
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
  ],
  receipts: [],
  hasPending: false,
  hasDivergence: false,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCreate.mockResolvedValue({ id: 'po-new' });
  mockUpdate.mockResolvedValue({ id: 'po-1' });
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  (usePurchaseOrderLookups as jest.Mock).mockReturnValue({ data: lookups });
  (useCreatePurchaseOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockCreate,
    isPending: false,
  });
  (useUpdatePurchaseOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockUpdate,
    isPending: false,
  });
});

describe('PurchaseOrderForm', () => {
  it('mostra fornecedor não homologado desabilitado com descrição', async () => {
    const user = userEvent.setup();
    render(<PurchaseOrderForm />);

    await user.click(screen.getByRole('combobox', { name: 'Fornecedor' }));
    const option = await screen.findByRole('option', {
      name: /Fornecedor Pendente/,
    });
    expect(option).toBeDisabled();
    expect(
      screen.getByText('Fornecedor não homologado — Em análise'),
    ).toBeInTheDocument();

    const approved = screen.getByRole('option', { name: /Distribuidora ABC/ });
    expect(approved).toBeEnabled();
  });

  it('cria pedido com fornecedor homologado e item preenchido', async () => {
    const user = userEvent.setup();
    render(<PurchaseOrderForm />);

    await user.click(screen.getByRole('combobox', { name: 'Fornecedor' }));
    await user.click(
      await screen.findByRole('option', { name: /Distribuidora ABC/ }),
    );

    await user.click(screen.getByRole('button', { name: 'Adicionar item' }));
    // uma linha já inicia; adicionar cria a segunda e usamos a primeira
    await user.click(screen.getByRole('combobox', { name: 'Insumo 1' }));
    await user.click(
      await screen.findByRole('option', { name: /Arroz \(KG\)/ }),
    );
    await user.type(screen.getByLabelText('Quantidade do item 1'), '20');
    await user.type(screen.getByLabelText('Preço estimado do item 1'), '5');
    expect(screen.getByText(/Unidade: KG/)).toBeInTheDocument();

    // remove a segunda linha vazia para enviar apenas o item preenchido
    await user.click(screen.getByRole('button', { name: 'Remover item 2' }));

    await user.click(
      screen.getByRole('button', { name: 'Solicitar pedido' }),
    );

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate).toHaveBeenCalledWith({
      supplierId: 'sup-1',
      items: [{ ingredientId: 'ing-1', quantity: 20, estimatedUnitPrice: 5 }],
    });
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith('/pedidos-compra/po-new'),
    );
  });

  it('valida fornecedor, insumo, quantidade e preço estimado negativo', async () => {
    const user = userEvent.setup();
    render(<PurchaseOrderForm />);

    await user.click(
      screen.getByRole('button', { name: 'Solicitar pedido' }),
    );

    expect(
      await screen.findByText('Selecione um fornecedor'),
    ).toBeInTheDocument();
    expect(screen.getByText('Selecione um insumo')).toBeInTheDocument();
    expect(
      screen.getByText('Quantidade deve ser maior que zero'),
    ).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();

    await user.click(screen.getByRole('combobox', { name: 'Fornecedor' }));
    await user.click(
      await screen.findByRole('option', { name: /Distribuidora ABC/ }),
    );
    await user.click(screen.getByRole('combobox', { name: 'Insumo 1' }));
    await user.click(
      await screen.findByRole('option', { name: /Arroz \(KG\)/ }),
    );
    await user.type(screen.getByLabelText('Quantidade do item 1'), '2');
    await user.type(screen.getByLabelText('Preço estimado do item 1'), '-1');
    await user.click(
      screen.getByRole('button', { name: 'Solicitar pedido' }),
    );
    expect(
      await screen.findByText('Preço estimado não pode ser negativo'),
    ).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('em edição pré-preenche fornecedor e itens e envia atualização com id', async () => {
    const user = userEvent.setup();
    render(<PurchaseOrderForm order={order} />);

    expect(
      screen.getByRole('combobox', { name: 'Fornecedor' }),
    ).toHaveTextContent('Distribuidora ABC');
    expect(screen.getByLabelText('Quantidade do item 1')).toHaveValue('20');
    expect(screen.getByLabelText('Preço estimado do item 1')).toHaveValue('5');

    await user.clear(screen.getByLabelText('Quantidade do item 1'));
    await user.type(screen.getByLabelText('Quantidade do item 1'), '25');
    await user.click(
      screen.getByRole('button', { name: 'Salvar alterações' }),
    );

    await waitFor(() => expect(mockUpdate).toHaveBeenCalled());
    expect(mockUpdate).toHaveBeenCalledWith({
      id: 'po-1',
      supplierId: 'sup-1',
      items: [{ ingredientId: 'ing-1', quantity: 25, estimatedUnitPrice: 5 }],
    });
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith('/pedidos-compra/po-1'),
    );
  });

  it('exibe erro da API em alerta', async () => {
    const user = userEvent.setup();
    mockCreate.mockRejectedValueOnce({
      response: {
        data: {
          message:
            'Fornecedor não homologado: Distribuidora ABC está Em análise. Homologue o fornecedor antes de comprar.',
        },
      },
    });
    render(<PurchaseOrderForm />);

    await user.click(screen.getByRole('combobox', { name: 'Fornecedor' }));
    await user.click(
      await screen.findByRole('option', { name: /Distribuidora ABC/ }),
    );
    await user.click(screen.getByRole('combobox', { name: 'Insumo 1' }));
    await user.click(
      await screen.findByRole('option', { name: /Arroz \(KG\)/ }),
    );
    await user.type(screen.getByLabelText('Quantidade do item 1'), '2');
    await user.click(
      screen.getByRole('button', { name: 'Solicitar pedido' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Homologue o fornecedor antes de comprar.',
    );
  });
});
