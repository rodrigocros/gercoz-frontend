import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    categoryName: 'Hortifruti',
    code: 'ALF-1',
    unit: 'UN',
    costPrice: 2,
    stock: 10,
    minStock: 1,
    isActive: true,
    canPurchase: true,
    canIngredient: true,
    canProduce: false,
    canSell: false,
    kind: 'MATERIA_PRIMA',
    storageSector: 'Hortifruti',
    inventoryFrequency: 'DAILY',
  },
  {
    id: 'ing-2',
    name: 'Leite',
    category: 'Laticínios',
    categoryName: 'Laticínios',
    code: 'LEI-1',
    unit: 'L',
    costPrice: 5,
    stock: 4,
    minStock: 2,
    isActive: true,
    canPurchase: true,
    canIngredient: true,
    canProduce: false,
    canSell: false,
    kind: 'MATERIA_PRIMA',
    storageSector: 'Geladeira',
    inventoryFrequency: 'WEEKLY',
  },
  {
    id: 'ing-3',
    name: 'Recheio',
    category: 'Preparos',
    categoryName: 'Preparos',
    code: 'REC-1',
    unit: 'KG',
    costPrice: 12,
    stock: 3,
    minStock: 1,
    isActive: true,
    canPurchase: false,
    canIngredient: true,
    canProduce: true,
    canSell: false,
    kind: 'INTERMEDIARIO',
    storageSector: 'Câmara fria',
    inventoryFrequency: 'WEEKLY',
  },
  {
    id: 'ing-4',
    name: 'Produto vendido',
    category: 'Vendas',
    categoryName: 'Vendas',
    unit: 'UN',
    costPrice: 4,
    stock: 2,
    minStock: 0,
    isActive: true,
    canPurchase: false,
    canIngredient: false,
    canProduce: false,
    canSell: true,
    kind: 'ACABADO',
    storageSector: null,
    inventoryFrequency: null,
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
    expect(screen.getAllByText('Hortifruti').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Laticínios').length).toBeGreaterThan(0);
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

  it('mostra apenas itens compráveis ou usados como ingrediente', () => {
    render(<IngredientsPage />);
    expect(screen.getByText('Alface')).toBeInTheDocument();
    expect(screen.getByText('Recheio')).toBeInTheDocument();
    expect(screen.queryByText('Produto vendido')).not.toBeInTheDocument();
  });

  it('filtra por permissão Comprado e Ingrediente', async () => {
    const user = userEvent.setup();
    render(<IngredientsPage />);

    await user.click(
      screen.getByRole('combobox', { name: 'Filtrar por permissão' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Comprado' }));
    expect(screen.getByText('Alface')).toBeInTheDocument();
    expect(screen.getByText('Leite')).toBeInTheDocument();
    expect(screen.queryByText('Recheio')).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('combobox', { name: 'Filtrar por permissão' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Ingrediente' }));
    expect(screen.getByText('Alface')).toBeInTheDocument();
    expect(screen.getByText('Recheio')).toBeInTheDocument();
    expect(screen.getByText('Leite')).toBeInTheDocument();
  });

  it('só exibe Baixo quando há estoque mínimo positivo', () => {
    (useIngredients as jest.Mock).mockReturnValue({
      data: [
        {
          ...ingredients[0],
          id: 'ing-low',
          name: 'Baixo estoque',
          stock: 1,
          minStock: 2,
        },
        {
          ...ingredients[1],
          id: 'ing-zero',
          name: 'Sem mínimo',
          stock: 0,
          minStock: 0,
        },
      ],
      isLoading: false,
    });
    render(<IngredientsPage />);

    const lowRow = screen.getByText('Baixo estoque').closest('tr')!;
    const zeroRow = screen.getByText('Sem mínimo').closest('tr')!;
    expect(within(lowRow).getByText('Baixo')).toBeInTheDocument();
    expect(within(zeroRow).queryByText('Baixo')).not.toBeInTheDocument();
  });

  it('exibe classificação, permissões, setor e frequência do Item', () => {
    render(<IngredientsPage />);
    expect(screen.getByText('Classificação')).toBeInTheDocument();
    expect(screen.getAllByText('Matéria-prima').length).toBeGreaterThan(0);
    expect(screen.getByText('Intermediário')).toBeInTheDocument();
    expect(screen.getAllByText('Comprado').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ingrediente').length).toBeGreaterThan(0);
    expect(screen.getByText('Câmara fria')).toBeInTheDocument();
    expect(screen.getAllByText('Semanal').length).toBeGreaterThan(0);
  });
});
