import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '@testing-library/react';
import ProductsPage from './page';
import {
  useCategories,
  useDeleteProduct,
  useProduct,
  useProducts,
  useUpdateProduct,
} from '@/hooks/use-products';
import { useItems } from '@/hooks/use-items';

jest.mock('@/hooks/use-products', () => ({
  useProducts: jest.fn(),
  useCategories: jest.fn(),
  useProduct: jest.fn(),
  useDeleteProduct: jest.fn(),
  useUpdateProduct: jest.fn(),
}));
jest.mock('@/hooks/use-items', () => ({
  useItems: jest.fn(),
}));

jest.mock('./components/product-form', () =>
  function ProductFormMock() {
    return <div>form</div>;
  },
);
jest.mock('./components/ficha-tecnica-modal', () =>
  function FichaTecnicaModalMock() {
    return null;
  },
);

const mockPublish = jest.fn();
const mockDelete = jest.fn();

const products = [
  {
    id: 'p1',
    name: 'Pizza',
    salePrice: 45,
    costPrice: 12,
    theoreticalCost: 14,
    marginPct: 68.89,
    preparationTime: 20,
    isActive: false,
    recipeItems: [],
  },
  {
    id: 'p2',
    name: 'Suco',
    salePrice: 10,
    costPrice: 3,
    theoreticalCost: 8,
    marginPct: 20,
    preparationTime: 5,
    isActive: true,
    recipeItems: [],
  },
];

const itemMetadata = [
  {
    id: 'p1',
    code: 'PIZZA-1',
    name: 'Pizza',
    description: null,
    categoryId: null,
    categoryName: null,
    unit: 'UN',
    canPurchase: false,
    canProduce: true,
    canIngredient: false,
    canSell: true,
    kind: 'ACABADO',
    stock: 0,
    costPrice: 12,
    salePrice: 45,
    minStock: 0,
    supplierId: null,
    preparationTime: 20,
    storageSector: 'Balcão',
    inventoryFrequency: 'DAILY',
    isActive: false,
    archivedAt: null,
  },
  {
    id: 'p2',
    code: 'SUCO-1',
    name: 'Suco',
    description: null,
    categoryId: null,
    categoryName: null,
    unit: 'UN',
    canPurchase: false,
    canProduce: false,
    canIngredient: true,
    canSell: true,
    kind: 'MISTO',
    stock: 5,
    costPrice: 3,
    salePrice: 10,
    minStock: 0,
    supplierId: null,
    preparationTime: 5,
    storageSector: 'Geladeira',
    inventoryFrequency: 'WEEKLY',
    isActive: true,
    archivedAt: null,
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  (useProducts as jest.Mock).mockReturnValue({ data: products, isLoading: false });
  (useItems as jest.Mock).mockReturnValue({
    data: itemMetadata,
    isLoading: false,
  });
  (useCategories as jest.Mock).mockReturnValue({ data: [] });
  (useProduct as jest.Mock).mockReturnValue({ data: null });
  (useDeleteProduct as jest.Mock).mockReturnValue({
    mutate: mockDelete,
    isPending: false,
  });
  (useUpdateProduct as jest.Mock).mockReturnValue({
    mutate: mockPublish,
    isPending: false,
  });
});

describe('ProductsPage', () => {
  it('sinaliza rascunho e publica no cardápio', async () => {
    const user = userEvent.setup();
    render(<ProductsPage />);

    expect(screen.getByText('Pizza')).toBeInTheDocument();
    expect(screen.getAllByText('Rascunho')).toHaveLength(1);
    expect(
      screen.getAllByRole('button', { name: 'Publicar no cardápio' }),
    ).toHaveLength(1);

    await user.click(
      screen.getByRole('button', { name: 'Publicar no cardápio' }),
    );
    await waitFor(() =>
      expect(mockPublish).toHaveBeenCalledWith({ id: 'p1', isActive: true }),
    );
  });

  it('consulta itens vendáveis e exibe classificação, setor e frequência do mesmo SKU', () => {
    render(<ProductsPage />);

    expect(useItems).toHaveBeenCalledWith({ permission: 'sell' });
    expect(screen.getByText('Acabado')).toBeInTheDocument();
    expect(screen.getByText('Misto')).toBeInTheDocument();
    expect(screen.getByText(/Balcão/)).toBeInTheDocument();
    expect(screen.getByText(/Diário/)).toBeInTheDocument();
    expect(screen.getAllByText(/Custo teórico/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Custo médio em estoque/)).toHaveLength(2);
  });

  it('calcula a margem pelo custo teórico do backend, não pelo custo médio em estoque', () => {
    render(<ProductsPage />);

    // Pizza: (45 - 14) / 45 = 68,9% -> 69% (custo médio 12 daria 73%)
    expect(screen.getByText('69%')).toBeInTheDocument();
    // Suco: (10 - 8) / 10 = 20% (custo médio 3 daria 70%)
    expect(screen.getByText('20%')).toBeInTheDocument();
    expect(screen.queryByText('73%')).not.toBeInTheDocument();
    expect(screen.queryByText('70%')).not.toBeInTheDocument();
  });

  it('não exibe 100% nem margem alta quando o custo teórico é zero', () => {
    (useProducts as jest.Mock).mockReturnValue({
      data: [
        {
          id: 'p3',
          name: 'Água da casa',
          salePrice: 45,
          costPrice: 0,
          theoreticalCost: 0,
          marginPct: 100,
          margin: 45,
          preparationTime: 1,
          isActive: true,
          recipeItems: [],
        },
      ],
      isLoading: false,
    });
    render(<ProductsPage />);

    expect(screen.queryByText('100%')).not.toBeInTheDocument();
    const badge = screen.getByText('Sem custo');
    expect(badge).toHaveAttribute('data-variant', 'destructive');
  });

  it('usa marginPct positivo fornecido pelo backend quando há custo teórico', () => {
    (useProducts as jest.Mock).mockReturnValue({
      data: [
        {
          id: 'p4',
          name: 'Prato especial',
          salePrice: 45,
          costPrice: 12,
          theoreticalCost: 14,
          marginPct: 57.25,
          preparationTime: 10,
          isActive: true,
          recipeItems: [],
        },
      ],
      isLoading: false,
    });
    render(<ProductsPage />);

    expect(screen.getByText('57%')).toBeInTheDocument();
    expect(screen.queryByText('69%')).not.toBeInTheDocument();
    expect(screen.queryByText('73%')).not.toBeInTheDocument();
  });

  it('não presume classificação ACABADO quando metadados do Item ainda não chegaram', () => {
    (useItems as jest.Mock).mockReturnValue({
      data: [],
      isLoading: true,
    });
    render(<ProductsPage />);

    expect(screen.queryByText('Acabado')).not.toBeInTheDocument();
    expect(screen.queryByText('Misto')).not.toBeInTheDocument();
    expect(screen.getByText('Pizza')).toBeInTheDocument();
  });

  it('filtra os produtos vendáveis por classificação do Item', async () => {
    const user = userEvent.setup();
    render(<ProductsPage />);

    await user.click(
      screen.getByRole('combobox', { name: 'Filtrar por classificação' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Misto' }));

    expect(screen.getByText('Suco')).toBeInTheDocument();
    expect(screen.queryByText('Pizza')).not.toBeInTheDocument();
  });

  it('filtra produtos ativos e inativos', async () => {
    const user = userEvent.setup();
    render(<ProductsPage />);

    await user.click(
      screen.getByRole('combobox', { name: 'Filtrar por status' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Rascunhos' }));

    expect(screen.getByText('Pizza')).toBeInTheDocument();
    expect(screen.queryByText('Suco')).not.toBeInTheDocument();
  });
});
