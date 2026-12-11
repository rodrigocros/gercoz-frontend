import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import IngredientForm from './ingredient-form';
import { useSuppliers } from '@/hooks/use-suppliers';
import { useCreateIngredient, useUpdateIngredient } from '@/hooks/use-ingredients';

jest.mock('@/hooks/use-suppliers', () => ({
  useSuppliers: jest.fn(),
}));

jest.mock('@/hooks/use-ingredients', () => ({
  useCreateIngredient: jest.fn(),
  useUpdateIngredient: jest.fn(),
}));

const mockCreate = { mutateAsync: jest.fn().mockResolvedValue({}) };
const mockUpdate = { mutateAsync: jest.fn().mockResolvedValue({}) };

beforeEach(() => {
  jest.clearAllMocks();
  (useCreateIngredient as jest.Mock).mockReturnValue(mockCreate);
  (useUpdateIngredient as jest.Mock).mockReturnValue(mockUpdate);
  (useSuppliers as jest.Mock).mockReturnValue({ data: [], isLoading: false });
});

describe('IngredientForm', () => {
  it('renderiza link "Cadastrar fornecedor" apontando para /suppliers', () => {
    render(<IngredientForm onSuccess={jest.fn()} />);

    const link = screen.getByRole('link', { name: 'Cadastrar fornecedor' });
    expect(link).toHaveAttribute('href', '/suppliers');
  });

  it('mostra no select os fornecedores ativos', () => {
    (useSuppliers as jest.Mock).mockReturnValue({
      data: [
        { id: 'sup-1', name: 'Fornecedor Ativo', isActive: true },
        { id: 'sup-2', name: 'Fornecedor Inativo', isActive: false },
      ],
      isLoading: false,
    });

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

    render(<IngredientForm ingredient={ingredient} onSuccess={jest.fn()} />);

    expect(screen.getByRole('combobox', { name: 'Fornecedor' })).toHaveTextContent(
      'Fornecedor Ativo',
    );
  });

  it('mostra o fornecedor já vinculado mesmo que inativo', () => {
    (useSuppliers as jest.Mock).mockReturnValue({
      data: [{ id: 'sup-2', name: 'Fornecedor Inativo', isActive: false }],
      isLoading: false,
    });

    const ingredient = {
      id: '1',
      name: 'Farinha',
      unit: 'KG',
      costPrice: 3.5,
      stock: 10,
      minStock: 2,
      supplierId: 'sup-2',
      isActive: true,
      purchaseCount: 0,
    };

    render(<IngredientForm ingredient={ingredient} onSuccess={jest.fn()} />);

    expect(screen.getByRole('combobox', { name: 'Fornecedor' })).toHaveTextContent(
      'Fornecedor Inativo',
    );
  });

  it('desabilita a unidade quando purchaseCount > 0', () => {
    const ingredient = {
      id: '1',
      name: 'Farinha',
      unit: 'KG',
      costPrice: 3.5,
      stock: 10,
      minStock: 2,
      supplierId: null,
      isActive: true,
      purchaseCount: 3,
    };

    render(<IngredientForm ingredient={ingredient} onSuccess={jest.fn()} />);

    expect(screen.getByRole('combobox', { name: 'Unidade' })).toBeDisabled();
  });

  it('envia supplierId ao salvar', async () => {
    const onSuccess = jest.fn();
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

    render(<IngredientForm ingredient={ingredient} onSuccess={onSuccess} />);

    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    await waitFor(() => expect(mockUpdate.mutateAsync).toHaveBeenCalled());
    expect(mockUpdate.mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ id: '1', supplierId: 'sup-1' }),
    );
    expect(onSuccess).toHaveBeenCalled();
  });
});
