import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PurchaseForm from './purchase-form';
import { useSuppliers } from '@/hooks/use-suppliers';
import { useCreatePurchase } from '@/hooks/use-purchases';

jest.mock('@/hooks/use-suppliers', () => ({
  useSuppliers: jest.fn(),
}));

jest.mock('@/hooks/use-purchases', () => ({
  useCreatePurchase: jest.fn(),
}));

const mockCreate = { mutateAsync: jest.fn().mockResolvedValue({}) };

const ingredient = {
  id: '1',
  name: 'Farinha',
  unit: 'KG',
  costPrice: 3.5,
  stock: 10,
  minStock: 2,
  supplierId: 'sup-1',
  isActive: true,
  purchaseCount: 0,
};

beforeEach(() => {
  jest.clearAllMocks();
  (useCreatePurchase as jest.Mock).mockReturnValue(mockCreate);
  (useSuppliers as jest.Mock).mockReturnValue({
    data: [
      { id: 'sup-1', name: 'Fornecedor Ativo', isActive: true },
      { id: 'sup-2', name: 'Fornecedor Inativo', isActive: false },
    ],
    isLoading: false,
  });
});

describe('PurchaseForm', () => {
  it('mostra o preço unitário calculado a partir de quantidade e valor total', () => {
    render(<PurchaseForm ingredient={ingredient} onSuccess={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('Quantidade'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Valor total (R$)'), { target: { value: '25' } });

    expect(screen.getByText('R$ 2,50')).toBeInTheDocument();
  });

  it('marca fornecedor inativo com " (inativo)"', () => {
    render(<PurchaseForm ingredient={ingredient} onSuccess={jest.fn()} />);

    fireEvent.click(screen.getByRole('combobox', { name: 'Fornecedor' }));

    expect(screen.getByText('Fornecedor Inativo (inativo)')).toBeInTheDocument();
  });

  it('bloqueia salvar com quantidade/valor <= 0 e não chama a API', async () => {
    render(<PurchaseForm ingredient={ingredient} onSuccess={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('Quantidade'), { target: { value: '0' } });
    fireEvent.change(screen.getByLabelText('Valor total (R$)'), { target: { value: '-5' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    expect(await screen.findByText('Quantidade deve ser positiva')).toBeInTheDocument();
    expect(screen.getByText('Valor total deve ser positivo')).toBeInTheDocument();
    expect(mockCreate.mutateAsync).not.toHaveBeenCalled();
  });

  it('bloqueia salvar sem fornecedor', async () => {
    render(
      <PurchaseForm
        ingredient={{ ...ingredient, supplierId: null }}
        onSuccess={jest.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText('Quantidade'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Valor total (R$)'), { target: { value: '25' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    expect(await screen.findByText('Fornecedor obrigatório')).toBeInTheDocument();
    expect(mockCreate.mutateAsync).not.toHaveBeenCalled();
  });

  it('envia supplierId, quantity, totalValue, purchasedAt e notes ao salvar', async () => {
    const onSuccess = jest.fn();
    render(<PurchaseForm ingredient={ingredient} onSuccess={onSuccess} />);

    fireEvent.change(screen.getByLabelText('Quantidade'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Valor total (R$)'), { target: { value: '25' } });
    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2026-01-15' } });
    fireEvent.change(screen.getByLabelText('Observação'), { target: { value: 'nfe 123' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    await waitFor(() => expect(mockCreate.mutateAsync).toHaveBeenCalled());
    expect(mockCreate.mutateAsync).toHaveBeenCalledWith({
      supplierId: 'sup-1',
      quantity: 10,
      totalValue: 25,
      purchasedAt: new Date('2026-01-15T12:00:00').toISOString(),
      notes: 'nfe 123',
    });
    expect(onSuccess).toHaveBeenCalled();
  });
});
