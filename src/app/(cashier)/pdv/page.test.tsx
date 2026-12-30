import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import PdvPage from './page';
import { useMenu, type MenuItem } from '@/hooks/use-menu';
import { useCreateOrder } from '@/hooks/use-orders';
import { useCategories } from '@/hooks/use-products';

jest.mock('@/hooks/use-menu');
jest.mock('@/hooks/use-orders');
jest.mock('@/hooks/use-products');

const mockCreateOrder = jest.fn();

const menu: MenuItem[] = [
  {
    id: 'item-kg',
    name: 'Arroz',
    description: 'Arroz cozido',
    categoryId: 'cat-1',
    categoryName: 'Pratos',
    salePrice: 20,
    preparationTime: 10,
    isActive: true,
    unit: 'KG',
    stock: 2.5,
    canSell: true,
  },
  {
    id: 'item-un',
    name: 'Salgado',
    description: 'Salgado assado',
    categoryId: 'cat-1',
    categoryName: 'Pratos',
    salePrice: 10,
    preparationTime: 5,
    isActive: true,
    unit: 'UN',
    stock: 2,
    canSell: true,
  },
  {
    id: 'item-zero',
    name: 'Bolo',
    description: 'Bolo de cenoura',
    categoryId: 'cat-1',
    categoryName: 'Pratos',
    salePrice: 15,
    preparationTime: 5,
    isActive: true,
    unit: 'UN',
    stock: 0,
    canSell: true,
  },
  {
    id: 'item-not-sellable',
    name: 'Insumo secreto',
    description: null,
    categoryId: 'cat-1',
    categoryName: 'Pratos',
    salePrice: 0,
    preparationTime: 5,
    isActive: true,
    unit: 'KG',
    stock: 10,
    canSell: false,
  },
  {
    id: 'item-inactive',
    name: 'Item inativo',
    description: null,
    categoryId: 'cat-1',
    categoryName: 'Pratos',
    salePrice: 5,
    preparationTime: 5,
    isActive: false,
    unit: 'UN',
    stock: 10,
    canSell: true,
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  (useMenu as jest.Mock).mockReturnValue({ data: menu, isLoading: false });
  (useCategories as jest.Mock).mockReturnValue({
    data: [{ id: 'cat-1', name: 'Pratos' }],
  });
  (useCreateOrder as jest.Mock).mockReturnValue({
    mutateAsync: mockCreateOrder,
    isPending: false,
  });
});

const addArroz = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar Arroz' }));
};

const fillArrozQuantity = (value: string) => {
  fireEvent.change(screen.getByLabelText('Quantidade de Arroz'), {
    target: { value },
  });
};

describe('PdvPage', () => {
  it('lists only sellable active items and shows saldo with unit', () => {
    render(<PdvPage />);

    expect(screen.getByText('Arroz')).toBeInTheDocument();
    expect(screen.getByText('Salgado')).toBeInTheDocument();
    expect(screen.getByText('Saldo: 2,5 kg')).toBeInTheDocument();
    expect(screen.getByText('Saldo: 2 un')).toBeInTheDocument();
    expect(screen.queryByText('Insumo secreto')).not.toBeInTheDocument();
    expect(screen.queryByText('Item inativo')).not.toBeInTheDocument();
  });

  it('blocks item without stock and shows the exact warning', () => {
    render(<PdvPage />);

    const button = screen.getByRole('button', { name: /Adicionar Bolo/ });
    expect(button).toBeDisabled();
    expect(
      within(button).getByText('Sem saldo: produza ou registre entrada'),
    ).toBeInTheDocument();
  });

  it('blocks adding above available stock', () => {
    render(<PdvPage />);

    const salgado = screen.getByRole('button', { name: 'Adicionar Salgado' });
    fireEvent.click(salgado);
    fireEvent.click(salgado);
    expect(salgado).toBeDisabled();
    expect(within(salgado).getByText('2 un')).toBeInTheDocument();
    expect(
      within(salgado).getByText('Sem saldo: produza ou registre entrada'),
    ).toBeInTheDocument();
  });

  it('sends fractional KG quantity as number (0.5) on confirm', async () => {
    mockCreateOrder.mockResolvedValueOnce({ id: 'o1' });
    render(<PdvPage />);

    addArroz();
    fillArrozQuantity('0,5');
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Pedido' }));

    await waitFor(() => expect(mockCreateOrder).toHaveBeenCalled());
    expect(mockCreateOrder).toHaveBeenCalledWith({
      type: 'BALCAO',
      tableNumber: undefined,
      discount: undefined,
      items: [{ itemId: 'item-kg', quantity: 0.5, notes: undefined }],
    });
  });

  it('sends fractional KG quantity as number (1.25) and clears cart on success', async () => {
    mockCreateOrder.mockResolvedValueOnce({ id: 'o1' });
    render(<PdvPage />);

    addArroz();
    fillArrozQuantity('1,25');
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Pedido' }));

    await waitFor(() => expect(mockCreateOrder).toHaveBeenCalled());
    expect(mockCreateOrder).toHaveBeenCalledWith({
      type: 'BALCAO',
      tableNumber: undefined,
      discount: undefined,
      items: [{ itemId: 'item-kg', quantity: 1.25, notes: undefined }],
    });
    await waitFor(() =>
      expect(screen.getByText('Nenhum item adicionado.')).toBeInTheDocument(),
    );
  });

  it('shows backend 409 message in the cart and preserves items', async () => {
    mockCreateOrder.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message:
            'Estoque insuficiente para vender Arroz: disponível 0,5 kg, solicitado 1 kg. Produza ou registre entrada antes de vender.',
        },
      },
    });
    render(<PdvPage />);

    addArroz();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Pedido' }));

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Estoque insuficiente para vender Arroz: disponível 0,5 kg, solicitado 1 kg. Produza ou registre entrada antes de vender.',
      ),
    );
    expect(screen.getAllByText('Arroz').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByLabelText('Quantidade de Arroz')).toHaveValue('1');
    expect(
      screen.getByRole('button', { name: 'Confirmar Pedido' }),
    ).toBeEnabled();
  });

  it('sends notes and mesa number when provided', async () => {
    mockCreateOrder.mockResolvedValueOnce({ id: 'o1' });
    render(<PdvPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Mesa' }));
    fireEvent.change(screen.getByLabelText('Nº Mesa'), {
      target: { value: '7' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar Salgado' }));
    fireEvent.change(screen.getByPlaceholderText('Observações...'), {
      target: { value: 'sem cebola' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Pedido' }));

    await waitFor(() => expect(mockCreateOrder).toHaveBeenCalled());
    expect(mockCreateOrder).toHaveBeenCalledWith({
      type: 'MESA',
      tableNumber: 7,
      discount: undefined,
      items: [{ itemId: 'item-un', quantity: 1, notes: 'sem cebola' }],
    });
  });
});
