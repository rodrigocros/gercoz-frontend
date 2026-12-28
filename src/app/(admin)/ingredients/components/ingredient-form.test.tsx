import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import IngredientForm from './ingredient-form';
import { useCreateIngredient, useUpdateIngredient } from '@/hooks/use-ingredients';

jest.mock('@/hooks/use-ingredients', () => ({
  useCreateIngredient: jest.fn(),
  useUpdateIngredient: jest.fn(),
}));

const mockCreate = { mutateAsync: jest.fn().mockResolvedValue({}) };
const mockUpdate = { mutateAsync: jest.fn().mockResolvedValue({}) };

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
  (useCreateIngredient as jest.Mock).mockReturnValue(mockCreate);
  (useUpdateIngredient as jest.Mock).mockReturnValue(mockUpdate);
});

describe('IngredientForm', () => {
  it('não pede custo, fornecedor nem estoque no cadastro do insumo', () => {
    render(<IngredientForm onSuccess={jest.fn()} />);

    expect(screen.queryByLabelText(/custo/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Estoque')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Estoque Mínimo')).toBeInTheDocument();
    expect(
      screen.queryByRole('combobox', { name: 'Fornecedor' }),
    ).not.toBeInTheDocument();
  });

  it('não envia costPrice, supplierId nem stock ao criar insumo', async () => {
    const onSuccess = jest.fn();
    render(<IngredientForm onSuccess={onSuccess} />);

    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Farinha' } });
    fireEvent.change(screen.getByLabelText('Estoque Mínimo'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    await waitFor(() => expect(mockCreate.mutateAsync).toHaveBeenCalled());
    expect(mockCreate.mutateAsync).toHaveBeenCalledWith({
      name: 'Farinha',
      unit: 'KG',
      minStock: 2,
    });
    expect(onSuccess).toHaveBeenCalled();
  });

  it('desabilita a unidade quando purchaseCount > 0', () => {
    render(
      <IngredientForm
        ingredient={{ ...ingredient, purchaseCount: 3 }}
        onSuccess={jest.fn()}
      />,
    );

    expect(screen.getByRole('combobox', { name: 'Unidade' })).toBeDisabled();
  });

  it('não envia costPrice, supplierId nem stock ao editar insumo', async () => {
    const onSuccess = jest.fn();
    render(<IngredientForm ingredient={ingredient} onSuccess={onSuccess} />);

    expect(screen.queryByLabelText('Estoque')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    await waitFor(() => expect(mockUpdate.mutateAsync).toHaveBeenCalled());
    expect(mockUpdate.mutateAsync).toHaveBeenCalledWith({
      id: '1',
      name: 'Farinha',
      unit: 'KG',
      minStock: 2,
    });
    expect(onSuccess).toHaveBeenCalled();
  });
});


describe('IngredientForm — categoria', () => {
  it('envia category no submit quando preenchida', async () => {
    render(<IngredientForm onSuccess={jest.fn()} />);
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Arroz' },
    });
    fireEvent.change(screen.getByLabelText('Categoria'), {
      target: { value: '  Grãos e farinhas  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));

    await waitFor(() => expect(mockCreate.mutateAsync).toHaveBeenCalled());
    expect(mockCreate.mutateAsync).toHaveBeenCalledWith({
      name: 'Arroz',
      unit: 'KG',
      minStock: 0,
      category: 'Grãos e farinhas',
    });
  });

  it('exibe a categoria ao editar', () => {
    render(
      <IngredientForm
        ingredient={{ ...ingredient, category: 'Laticínios' }}
        onSuccess={jest.fn()}
      />,
    );
    expect(screen.getByLabelText('Categoria')).toHaveValue('Laticínios');
  });
});
