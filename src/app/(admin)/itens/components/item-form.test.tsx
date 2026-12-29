import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ItemForm from './item-form';
import { useCreateItem, useUpdateItem } from '@/hooks/use-items';
import { useCategories } from '@/hooks/use-products';
import { useSuppliers } from '@/hooks/use-suppliers';
import type { ItemView } from '@/types/item';

jest.mock('@/hooks/use-items', () => ({
  useCreateItem: jest.fn(),
  useUpdateItem: jest.fn(),
}));
jest.mock('@/hooks/use-products', () => ({
  useCategories: jest.fn(),
}));
jest.mock('@/hooks/use-suppliers', () => ({
  useSuppliers: jest.fn(),
}));

const mockCreate = jest.fn();
const mockUpdate = jest.fn();

const existingItem: ItemView = {
  id: 'item-1',
  code: 'FRG-001',
  name: 'Frango',
  description: null,
  categoryId: 'cat-1',
  categoryName: 'Carnes',
  unit: 'KG',
  canPurchase: true,
  canProduce: false,
  canIngredient: true,
  canSell: false,
  kind: 'MATERIA_PRIMA',
  stock: 10,
  costPrice: 20,
  salePrice: 0,
  minStock: 2,
  supplierId: 'sup-1',
  preparationTime: 15,
  storageSector: 'Câmara fria',
  inventoryFrequency: 'WEEKLY',
  isActive: true,
  archivedAt: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCreate.mockResolvedValue({ ...existingItem, id: 'item-new' });
  mockUpdate.mockResolvedValue(existingItem);
  (useCreateItem as jest.Mock).mockReturnValue({
    mutateAsync: mockCreate,
    isPending: false,
  });
  (useUpdateItem as jest.Mock).mockReturnValue({
    mutateAsync: mockUpdate,
    isPending: false,
  });
  (useCategories as jest.Mock).mockReturnValue({
    data: [{ id: 'cat-1', name: 'Carnes' }],
  });
  (useSuppliers as jest.Mock).mockReturnValue({
    data: [{ id: 'sup-1', name: 'Fornecedor A', isActive: true }],
  });
});

describe('ItemForm', () => {
  it('exige ao menos uma permissão no cadastro', async () => {
    render(<ItemForm onSuccess={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Frango' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Pelo menos uma permissão deve ser marcada'),
    ).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('atualiza a classificação exibida conforme as permissões', async () => {
    const user = userEvent.setup();
    render(<ItemForm onSuccess={jest.fn()} />);

    expect(screen.getByTestId('item-kind-preview')).toHaveTextContent('Outro');

    await user.click(screen.getByLabelText('Comprado'));
    expect(screen.getByTestId('item-kind-preview')).toHaveTextContent(
      'Matéria-prima',
    );

    await user.click(screen.getByLabelText('Produzido'));
    expect(screen.getByTestId('item-kind-preview')).toHaveTextContent(
      'Intermediário',
    );

    await user.click(screen.getByLabelText('Usado como ingrediente'));
    expect(screen.getByTestId('item-kind-preview')).toHaveTextContent(
      'Intermediário',
    );

    await user.click(screen.getByLabelText('Vendido no PDV'));
    expect(screen.getByTestId('item-kind-preview')).toHaveTextContent('Misto');

    await user.click(screen.getByLabelText('Usado como ingrediente'));
    expect(screen.getByTestId('item-kind-preview')).toHaveTextContent(
      'Acabado',
    );
  });

  it('mostra o preço de venda apenas quando o item é vendido no PDV', async () => {
    const user = userEvent.setup();
    render(<ItemForm onSuccess={jest.fn()} />);

    expect(screen.queryByLabelText(/Preço de venda/i)).not.toBeInTheDocument();

    await user.click(screen.getByLabelText('Vendido no PDV'));
    expect(screen.getByLabelText(/Preço de venda/i)).toBeInTheDocument();

    await user.click(screen.getByLabelText('Vendido no PDV'));
    expect(screen.queryByLabelText(/Preço de venda/i)).not.toBeInTheDocument();
  });

  it('mostra fornecedor quando comprável e link de ficha quando produzido', async () => {
    const user = userEvent.setup();
    render(<ItemForm onSuccess={jest.fn()} />);

    expect(
      screen.queryByRole('combobox', { name: 'Fornecedor' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /ficha técnica/i }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByLabelText('Comprado'));
    expect(
      screen.getByRole('combobox', { name: 'Fornecedor' }),
    ).toBeInTheDocument();

    await user.click(screen.getByLabelText('Produzido'));
    expect(
      screen.getByRole('link', { name: /ficha técnica/i }),
    ).toHaveAttribute('href', '/fichas');
  });

  it('exibe mensagem de conflito 409 de nome duplicado', async () => {
    const user = userEvent.setup();
    mockCreate.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message: 'Já existe um item com este nome',
        },
      },
    });
    render(<ItemForm onSuccess={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Frango' },
    });
    await user.click(screen.getByLabelText('Comprado'));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Já existe um item com este nome',
    );
    expect(mockCreate).toHaveBeenCalled();
  });

  it('exibe fieldErrors do backend inline para minStock e salePrice', async () => {
    const user = userEvent.setup();
    mockCreate.mockRejectedValueOnce({
      response: {
        status: 400,
        data: {
          message: 'Dados inválidos',
          fieldErrors: {
            minStock: 'Estoque mínimo não pode ser negativo',
            salePrice: 'Preço de venda não pode ser negativo',
          },
        },
      },
    });
    render(<ItemForm onSuccess={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Frango' },
    });
    await user.click(screen.getByLabelText('Comprado'));
    await user.click(screen.getByLabelText('Vendido no PDV'));
    fireEvent.change(screen.getByLabelText('Estoque mínimo'), {
      target: { value: '2' },
    });
    fireEvent.change(screen.getByLabelText(/Preço de venda/i), {
      target: { value: '10' },
    });
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Estoque mínimo não pode ser negativo'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Preço de venda não pode ser negativo'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Estoque mínimo')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(screen.getByLabelText(/Preço de venda/i)).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('bloqueia valores negativos no cliente antes de chamar o backend', async () => {
    const user = userEvent.setup();
    render(<ItemForm onSuccess={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Frango' },
    });
    await user.click(screen.getByLabelText('Comprado'));
    await user.click(screen.getByLabelText('Vendido no PDV'));
    fireEvent.change(screen.getByLabelText(/Saldo inicial/i), {
      target: { value: '-2' },
    });
    fireEvent.change(screen.getByLabelText(/Custo unitário/i), {
      target: { value: '-1' },
    });
    fireEvent.change(screen.getByLabelText('Estoque mínimo'), {
      target: { value: '-3' },
    });
    fireEvent.change(screen.getByLabelText(/Preço de venda/i), {
      target: { value: '-4' },
    });
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Saldo inicial não pode ser negativo'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Custo unitário não pode ser negativo'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Estoque mínimo não pode ser negativo'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Preço de venda não pode ser negativo'),
    ).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('exibe a mensagem de conflito 409 do backend ao remover Produzido', async () => {
    const user = userEvent.setup();
    const onSuccess = jest.fn();
    mockUpdate.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          message:
            'Item com lote em andamento não pode deixar de ser produzido',
        },
      },
    });
    render(
      <ItemForm
        item={{ ...existingItem, canProduce: true }}
        onSuccess={onSuccess}
      />,
    );

    await user.click(screen.getByLabelText('Produzido'));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Item com lote em andamento não pode deixar de ser produzido',
    );
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('não bloqueia o envio quando o preço de venda negativo fica oculto ao desmarcar Vendido', async () => {
    const user = userEvent.setup();
    render(<ItemForm onSuccess={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Frango' },
    });
    await user.click(screen.getByLabelText('Comprado'));
    await user.click(screen.getByLabelText('Vendido no PDV'));
    fireEvent.change(screen.getByLabelText(/Preço de venda/i), {
      target: { value: '-5' },
    });
    await user.click(screen.getByLabelText('Vendido no PDV'));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate.mock.calls[0][0]).toMatchObject({
      canSell: false,
      salePrice: 0,
    });
  });

  it('exige custo unitário quando há saldo inicial', async () => {
    const user = userEvent.setup();
    render(<ItemForm onSuccess={jest.fn()} />);

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Frango' },
    });
    await user.click(screen.getByLabelText('Comprado'));
    fireEvent.change(screen.getByLabelText(/Saldo inicial/i), {
      target: { value: '5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Informe o custo unitário para o saldo inicial'),
    ).toBeInTheDocument();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('na edição exibe saldo/custo somente leitura e não os envia no PATCH', async () => {
    const user = userEvent.setup();
    const onSuccess = jest.fn();
    render(<ItemForm item={existingItem} onSuccess={onSuccess} />);

    expect(screen.getByTestId('item-stock-readonly')).toHaveTextContent(
      'Saldo atual',
    );
    expect(screen.getByTestId('item-cost-readonly')).toHaveTextContent(
      'Custo médio',
    );
    expect(
      screen.getByText(/movimentações de estoque e inventário/i),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(/Saldo inicial/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Custo unitário/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(mockUpdate).toHaveBeenCalled());
    const payload = mockUpdate.mock.calls[0][0];
    expect(payload).toMatchObject({
      id: existingItem.id,
      name: existingItem.name,
      code: existingItem.code,
      unit: existingItem.unit,
    });
    expect(payload).not.toHaveProperty('stock');
    expect(payload).not.toHaveProperty('costPrice');
    expect(onSuccess).toHaveBeenCalled();
  });

  it('envia saldo inicial e custo na criação', async () => {
    const user = userEvent.setup();
    const onSuccess = jest.fn();
    render(<ItemForm onSuccess={onSuccess} />);

    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Novo item' },
    });
    await user.click(screen.getByLabelText('Comprado'));
    fireEvent.change(screen.getByLabelText(/Saldo inicial/i), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText(/Custo unitário/i), {
      target: { value: '12.5' },
    });
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockCreate.mock.calls[0][0]).toMatchObject({
      name: 'Novo item',
      unit: 'KG',
      canPurchase: true,
      canProduce: false,
      canIngredient: false,
      canSell: false,
      stock: 3,
      costPrice: 12.5,
    });
    expect(onSuccess).toHaveBeenCalled();
  });
});
