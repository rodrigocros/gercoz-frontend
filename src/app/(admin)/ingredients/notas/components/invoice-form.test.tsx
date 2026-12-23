import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import InvoiceForm from './invoice-form';
import { useCreatePurchaseInvoice } from '@/hooks/use-purchase-invoices';
import { useIngredients } from '@/hooks/use-ingredients';
import { useSuppliers } from '@/hooks/use-suppliers';

jest.mock('@/hooks/use-purchase-invoices', () => ({
  useCreatePurchaseInvoice: jest.fn(),
}));
jest.mock('@/hooks/use-ingredients', () => ({ useIngredients: jest.fn() }));
jest.mock('@/hooks/use-suppliers', () => ({ useSuppliers: jest.fn() }));

const mockCreate = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  mockCreate.mockResolvedValue({});
  (useCreatePurchaseInvoice as jest.Mock).mockReturnValue({
    mutateAsync: mockCreate,
    isPending: false,
  });
  (useIngredients as jest.Mock).mockReturnValue({
    data: [
      { id: 'ing-1', name: 'Farinha', unit: 'KG', costPrice: 5 },
      { id: 'ing-2', name: 'Açúcar', unit: 'KG', costPrice: 4 },
    ],
  });
  (useSuppliers as jest.Mock).mockReturnValue({
    data: [{ id: 'sup-1', name: 'Fornecedor A' }],
  });
});

describe('InvoiceForm', () => {
  it('valida campos obrigatórios por item sem chamar a API', async () => {
    const user = userEvent.setup();
    const onSuccess = jest.fn();
    render(<InvoiceForm onSuccess={onSuccess} />);

    await user.click(screen.getByRole('button', { name: 'Salvar nota' }));

    expect(screen.getByText('Selecione um fornecedor')).toBeInTheDocument();
    expect(screen.getByText('Selecione um insumo')).toBeInTheDocument();
    expect(
      screen.getByText('Quantidade deve ser maior que zero'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Valor unitário deve ser maior que zero'),
    ).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('mostra prévia do rateio e envia os itens com os ajustes', async () => {
    const user = userEvent.setup();
    const onSuccess = jest.fn();
    render(<InvoiceForm onSuccess={onSuccess} />);

    await user.click(screen.getByRole('combobox', { name: 'Fornecedor' }));
    await user.click(await screen.findByRole('option', { name: 'Fornecedor A' }));

    await user.click(screen.getByRole('combobox', { name: 'Insumo 1' }));
    await user.click(await screen.findByRole('option', { name: 'Farinha (KG)' }));
    await user.type(screen.getByLabelText(/Quantidade 1/), '2');
    await user.type(screen.getByLabelText(/Valor unitário 1/), '10');

    await user.click(screen.getByRole('button', { name: 'Adicionar item' }));
    await user.click(screen.getByRole('combobox', { name: 'Insumo 2' }));
    await user.click(await screen.findByRole('option', { name: 'Açúcar (KG)' }));
    await user.type(screen.getByLabelText(/Quantidade 2/), '1');
    await user.type(screen.getByLabelText(/Valor unitário 2/), '10');

    await user.type(screen.getByLabelText('Frete'), '5');
    await user.type(screen.getByLabelText('Impostos'), '1');
    await user.type(screen.getByLabelText('Desconto'), '2');

    expect(screen.getByText('Prévia do rateio')).toBeInTheDocument();
    expect(screen.getByText('R$ 34,00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar nota' }));

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate).toHaveBeenCalledWith({
      supplierId: 'sup-1',
      purchasedAt: expect.any(String),
      freight: 5,
      taxes: 1,
      discount: 2,
      items: [
        { ingredientId: 'ing-1', quantity: 2, unitPrice: 10 },
        { ingredientId: 'ing-2', quantity: 1, unitPrice: 10 },
      ],
    });
    expect(onSuccess).toHaveBeenCalled();
  });

  it('mostra erros de campo devolvidos pelo backend', async () => {
    const user = userEvent.setup();
    mockCreate.mockRejectedValueOnce({
      response: {
        data: {
          message: 'Verifique os campos destacados',
          fieldErrors: {
            'items.0.quantity': 'Estoque máximo excedido',
            supplierId: 'Fornecedor inválido',
          },
        },
      },
    });
    render(<InvoiceForm />);

    await user.click(screen.getByRole('combobox', { name: 'Fornecedor' }));
    await user.click(await screen.findByRole('option', { name: 'Fornecedor A' }));
    await user.click(screen.getByRole('combobox', { name: 'Insumo 1' }));
    await user.click(await screen.findByRole('option', { name: 'Farinha (KG)' }));
    await user.type(screen.getByLabelText(/Quantidade 1/), '2');
    await user.type(screen.getByLabelText(/Valor unitário 1/), '10');
    await user.click(screen.getByRole('button', { name: 'Salvar nota' }));

    expect(
      await screen.findByText('Estoque máximo excedido'),
    ).toBeInTheDocument();
    expect(screen.getByText('Fornecedor inválido')).toBeInTheDocument();
    expect(screen.getByText('Verifique os campos destacados')).toBeInTheDocument();
    expect(screen.getByLabelText(/Quantidade 1/)).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});
