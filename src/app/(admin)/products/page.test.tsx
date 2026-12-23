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

jest.mock('@/hooks/use-products', () => ({
  useProducts: jest.fn(),
  useCategories: jest.fn(),
  useProduct: jest.fn(),
  useDeleteProduct: jest.fn(),
  useUpdateProduct: jest.fn(),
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
    preparationTime: 20,
    isActive: false,
    recipeItems: [],
  },
  {
    id: 'p2',
    name: 'Suco',
    salePrice: 10,
    costPrice: 3,
    preparationTime: 5,
    isActive: true,
    recipeItems: [],
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  (useProducts as jest.Mock).mockReturnValue({ data: products, isLoading: false });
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
});
