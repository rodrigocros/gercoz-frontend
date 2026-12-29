import { render, screen, fireEvent } from '@testing-library/react';
import IngredientsPage from './page';
import { useIngredients, useDeleteIngredient } from '@/hooks/use-ingredients';

jest.mock('@/hooks/use-ingredients', () => ({
  useIngredients: jest.fn(),
  useDeleteIngredient: jest.fn(),
  useIngredientPriceHistory: jest.fn(),
}));
jest.mock('@/hooks/use-purchases', () => ({
  useIngredientPurchases: jest.fn(),
  useDeletePurchase: jest.fn(),
}));
jest.mock('./components/ingredient-form', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('./components/purchase-form', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('./components/price-history-chart', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('./components/purchase-history', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('./components/stock-manual-dialog', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('./components/ingredient-import-dialog', () => ({
  __esModule: true,
  default: ({ open }: { open: boolean }) =>
    open ? <div data-testid="ingredient-import-dialog" /> : null,
}));

const ingredients = [
  {
    id: 'ing-1',
    name: 'Alface',
    category: 'Hortifruti',
    unit: 'UN',
    costPrice: 2,
    stock: 10,
    minStock: 1,
    isActive: true,
  },
  {
    id: 'ing-2',
    name: 'Leite',
    category: 'Laticínios',
    unit: 'L',
    costPrice: 5,
    stock: 4,
    minStock: 2,
    isActive: true,
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  (useIngredients as jest.Mock).mockReturnValue({
    data: ingredients,
    isLoading: false,
  });
  (useDeleteIngredient as jest.Mock).mockReturnValue({ mutate: jest.fn() });
});

describe('IngredientsPage', () => {
  it('mostra coluna Categoria com a categoria de cada insumo', () => {
    render(<IngredientsPage />);
    expect(screen.getByText('Categoria')).toBeInTheDocument();
    expect(screen.getByText('Hortifruti')).toBeInTheDocument();
    expect(screen.getByText('Laticínios')).toBeInTheDocument();
  });

  it('busca também pela categoria', () => {
    render(<IngredientsPage />);
    fireEvent.change(screen.getByPlaceholderText('Buscar...'), {
      target: { value: 'latic' },
    });
    expect(screen.getByText('Leite')).toBeInTheDocument();
    expect(screen.queryByText('Alface')).not.toBeInTheDocument();
  });

  it('abre o diálogo de importação ao clicar em Importar CSV', () => {
    render(<IngredientsPage />);
    expect(
      screen.queryByTestId('ingredient-import-dialog'),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Importar CSV' }));
    expect(screen.getByTestId('ingredient-import-dialog')).toBeInTheDocument();
  });

  it('mostra estado vazio quando não há insumos', () => {
    (useIngredients as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
    });
    render(<IngredientsPage />);
    expect(screen.getByText('Nenhum insumo encontrado.')).toBeInTheDocument();
  });
});
