import userEvent from '@testing-library/user-event';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import ItensPage from './page';
import { useArchiveItem, useCreateItem, useItems, useUpdateItem } from '@/hooks/use-items';
import { useCategories } from '@/hooks/use-products';
import { useSuppliers } from '@/hooks/use-suppliers';
import { useAuth } from '@/contexts/auth-context';
import type { ItemFilters } from '@/hooks/use-items';
import type { CreateItemInput, ItemView } from '@/types/item';

jest.mock('@/hooks/use-items', () => ({
  useItems: jest.fn(),
  useCreateItem: jest.fn(),
  useUpdateItem: jest.fn(),
  useArchiveItem: jest.fn(),
}));
jest.mock('@/hooks/use-products', () => ({
  useCategories: jest.fn(),
}));
jest.mock('@/hooks/use-suppliers', () => ({
  useSuppliers: jest.fn(),
}));
jest.mock('@/contexts/auth-context', () => ({
  useAuth: jest.fn(),
}));

let mockItems: ItemView[] = [];
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockArchive = jest.fn();

const makeItems = (): ItemView[] => [
  {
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
  },
  {
    id: 'item-2',
    code: 'MOLHO-1',
    name: 'Molho',
    description: null,
    categoryId: 'cat-2',
    categoryName: 'Molhos',
    unit: 'L',
    canPurchase: false,
    canProduce: true,
    canIngredient: true,
    canSell: true,
    kind: 'MISTO',
    stock: 5,
    costPrice: 8,
    salePrice: 25,
    minStock: 1,
    supplierId: null,
    preparationTime: 15,
    storageSector: 'Geladeira',
    inventoryFrequency: 'DAILY',
    isActive: true,
    archivedAt: null,
  },
  {
    id: 'item-3',
    code: 'AGUA',
    name: 'Água',
    description: null,
    categoryId: null,
    categoryName: 'Bebidas',
    unit: 'UN',
    canPurchase: false,
    canProduce: false,
    canIngredient: false,
    canSell: true,
    kind: 'ACABADO',
    stock: 0,
    costPrice: 0,
    salePrice: 0,
    minStock: 0,
    supplierId: null,
    preparationTime: 15,
    storageSector: null,
    inventoryFrequency: 'ON_DEMAND',
    isActive: false,
    archivedAt: null,
  },
  {
    id: 'item-4',
    code: 'REF-1',
    name: 'Refrigerante',
    description: null,
    categoryId: null,
    categoryName: 'Bebidas',
    unit: 'UN',
    canPurchase: true,
    canProduce: false,
    canIngredient: false,
    canSell: true,
    kind: 'ACABADO',
    stock: 0,
    costPrice: 0,
    salePrice: 0,
    minStock: 0,
    supplierId: null,
    preparationTime: 15,
    storageSector: null,
    inventoryFrequency: 'ON_DEMAND',
    isActive: true,
    archivedAt: null,
  },
];

const filterItems = (items: ItemView[], filters?: ItemFilters) => {
  if (!filters) return items;
  return items.filter((item) => {
    if (filters.search) {
      const term = filters.search.toLowerCase();
      if (
        !item.name.toLowerCase().includes(term) &&
        !(item.code ?? '').toLowerCase().includes(term)
      ) {
        return false;
      }
    }
    if (filters.permission === 'purchase' && !item.canPurchase) return false;
    if (filters.permission === 'produce' && !item.canProduce) return false;
    if (filters.permission === 'ingredient' && !item.canIngredient) return false;
    if (filters.permission === 'sell' && !item.canSell) return false;
    if (filters.kind && item.kind !== filters.kind) return false;
    if (filters.categoryId && item.categoryId !== filters.categoryId)
      return false;
    if (filters.sector && item.storageSector !== filters.sector) return false;
    if (filters.frequency && item.inventoryFrequency !== filters.frequency)
      return false;
    if (filters.active !== undefined && item.isActive !== filters.active)
      return false;
    return true;
  });
};

const deriveKind = (payload: Partial<ItemView>): ItemView['kind'] => {
  if (payload.canSell && payload.canIngredient) return 'MISTO';
  if (payload.canSell) return 'ACABADO';
  if (payload.canProduce) return 'INTERMEDIARIO';
  if (payload.canPurchase) return 'MATERIA_PRIMA';
  return 'OUTRO';
};

beforeEach(() => {
  jest.clearAllMocks();
  (useAuth as jest.Mock).mockReturnValue({
    user: { role: 'ADMIN' },
    isInitializing: false,
  });
  mockItems = makeItems();
  mockCreate.mockImplementation(async (payload: CreateItemInput) => {
    const created: ItemView = {
      id: 'item-new',
      code: payload.code ?? null,
      name: payload.name,
      description: payload.description ?? null,
      categoryId: payload.categoryId ?? null,
      categoryName: null,
      unit: payload.unit,
      canPurchase: !!payload.canPurchase,
      canProduce: !!payload.canProduce,
      canIngredient: !!payload.canIngredient,
      canSell: !!payload.canSell,
      kind: deriveKind(payload),
      stock: payload.stock ?? 0,
      costPrice: payload.costPrice ?? 0,
      salePrice: payload.salePrice ?? 0,
      minStock: payload.minStock ?? 0,
      supplierId: payload.supplierId ?? null,
      preparationTime: payload.preparationTime ?? 15,
      storageSector: payload.storageSector ?? null,
      inventoryFrequency: payload.inventoryFrequency ?? null,
      isActive: payload.isActive ?? true,
      archivedAt: null,
    };
    mockItems = [...mockItems, created];
    return created;
  });
  mockUpdate.mockImplementation(async ({ id, ...payload }: Partial<ItemView> & { id: string }) => {
    mockItems = mockItems.map((item) => {
      if (item.id !== id) return item;
      const merged = { ...item, ...payload };
      return { ...merged, kind: deriveKind(merged) };
    });
    return mockItems.find((item) => item.id === id);
  });
  mockArchive.mockImplementation(async (id: string) => {
    mockItems = mockItems.filter((item) => item.id !== id);
  });

  (useItems as jest.Mock).mockImplementation((filters?: ItemFilters) => ({
    data: filterItems(mockItems, filters),
    isLoading: false,
  }));
  (useCreateItem as jest.Mock).mockReturnValue({
    mutateAsync: mockCreate,
    isPending: false,
  });
  (useUpdateItem as jest.Mock).mockReturnValue({
    mutateAsync: mockUpdate,
    isPending: false,
  });
  (useArchiveItem as jest.Mock).mockReturnValue({
    mutateAsync: mockArchive,
    isPending: false,
  });
  (useCategories as jest.Mock).mockReturnValue({
    data: [
      { id: 'cat-1', name: 'Carnes' },
      { id: 'cat-2', name: 'Molhos' },
    ],
  });
  (useSuppliers as jest.Mock).mockReturnValue({
    data: [{ id: 'sup-1', name: 'Fornecedor A', isActive: true }],
  });
});

describe('ItensPage', () => {
  it('renderiza lista com classificação, permissões, saldo, custo, setor, frequência e pendências', () => {
    render(<ItensPage />);

    expect(
      screen.getByRole('heading', { name: 'Itens/SKU' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Novo item' }),
    ).toBeInTheDocument();

    expect(screen.getByText('Frango')).toBeInTheDocument();
    expect(screen.getByText('FRG-001')).toBeInTheDocument();
    expect(screen.getByText('Molho')).toBeInTheDocument();
    expect(screen.getAllByText('Matéria-prima').length).toBeGreaterThan(0);
    expect(screen.getByText('Misto')).toBeInTheDocument();
    expect(screen.getAllByText('Comprado').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Ingrediente').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Produzido').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Vendido').length).toBeGreaterThan(0);
    expect(screen.getByText('10 kg')).toBeInTheDocument();
    expect(screen.getByText('R$ 20,00')).toBeInTheDocument();
    expect(screen.getByText('R$ 25,00')).toBeInTheDocument();
    expect(screen.getByText('Câmara fria')).toBeInTheDocument();
    expect(screen.getByText('Semanal')).toBeInTheDocument();
    expect(screen.getByText('Inativo')).toBeInTheDocument();
    expect(screen.getByText('Sem custo')).toBeInTheDocument();
    expect(screen.getByText('Sem preço')).toBeInTheDocument();
    expect(screen.getByText('Sem estoque')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /ficha técnica/i }),
    ).toHaveAttribute('href', '/fichas?itemId=item-2');
  });

  it('busca por nome, código ou categoria e filtra por classificação sem consultas duplicadas', async () => {
    const user = userEvent.setup();
    render(<ItensPage />);

    expect(useItems).toHaveBeenCalledWith();

    fireEvent.change(
      screen.getByPlaceholderText('Buscar por nome ou código'),
      { target: { value: 'molho' } },
    );
    expect(screen.getByText('Molho')).toBeInTheDocument();
    expect(screen.queryByText('Frango')).not.toBeInTheDocument();

    fireEvent.change(
      screen.getByPlaceholderText('Buscar por nome ou código'),
      { target: { value: 'bebidas' } },
    );
    expect(screen.getByText('Água')).toBeInTheDocument();
    expect(screen.queryByText('Frango')).not.toBeInTheDocument();

    fireEvent.change(
      screen.getByPlaceholderText('Buscar por nome ou código'),
      { target: { value: '' } },
    );

    await user.click(
      screen.getByRole('combobox', { name: 'Filtrar por classificação' }),
    );
    await user.click(await screen.findByRole('option', { name: 'Misto' }));

    expect(screen.getByText('Molho')).toBeInTheDocument();
    expect(screen.queryByText('Frango')).not.toBeInTheDocument();
    expect(
      (useItems as jest.Mock).mock.calls.every((call) => call.length === 0),
    ).toBe(true);
  });

  it('cria item e atualiza a lista sem recarregar a página', async () => {
    const user = userEvent.setup();
    render(<ItensPage />);

    await user.click(screen.getByRole('button', { name: 'Novo item' }));
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Novo SKU' },
    });
    await user.click(screen.getByLabelText('Comprado'));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(await screen.findByText('Novo SKU')).toBeInTheDocument();
  });

  it('edita item e reflete a alteração na lista', async () => {
    const user = userEvent.setup();
    render(<ItensPage />);

    const editButtons = screen.getAllByRole('button', { name: 'Editar' });
    await user.click(editButtons[0]);

    const nameInput = screen.getByLabelText('Nome');
    fireEvent.change(nameInput, { target: { value: 'Frango atualizado' } });
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(mockUpdate).toHaveBeenCalled());
    expect(
      await screen.findByText('Frango atualizado'),
    ).toBeInTheDocument();
  });

  it('arquiva item após confirmação', async () => {
    const user = userEvent.setup();
    render(<ItensPage />);

    const archiveButtons = screen.getAllByRole('button', { name: 'Arquivar' });
    await user.click(archiveButtons[0]);
    expect(mockArchive).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole('button', { name: 'Confirmar arquivamento' }),
    );

    await waitFor(() => expect(mockArchive).toHaveBeenCalledWith('item-1'));
  });

  it('exibe erro ao falhar o arquivamento', async () => {
    const user = userEvent.setup();
    mockArchive.mockRejectedValueOnce({
      response: {
        data: { message: 'Item com lotes não pode ser arquivado' },
      },
    });
    render(<ItensPage />);

    await user.click(screen.getAllByRole('button', { name: 'Arquivar' })[0]);
    await user.click(
      screen.getByRole('button', { name: 'Confirmar arquivamento' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Item com lotes não pode ser arquivado',
    );
    expect(
      screen.getByRole('button', { name: 'Confirmar arquivamento' }),
    ).toBeInTheDocument();
  });

  it('desabilita os botões de arquivamento enquanto a operação está pendente', async () => {
    const user = userEvent.setup();
    let resolveArchive: ((value?: unknown) => void) | undefined;
    mockArchive.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveArchive = resolve;
        }),
    );
    render(<ItensPage />);

    await user.click(screen.getAllByRole('button', { name: 'Arquivar' })[0]);
    await user.click(
      screen.getByRole('button', { name: 'Confirmar arquivamento' }),
    );

    expect(
      screen.getByRole('button', { name: 'Arquivando...' }),
    ).toBeDisabled();
    expect(
      screen.getAllByRole('button', { name: 'Arquivar', hidden: true })[0],
    ).toBeDisabled();

    resolveArchive?.();
    await waitFor(() =>
      expect(screen.queryByText('Arquivar item')).not.toBeInTheDocument(),
    );
  });

  it('só exibe Baixo quando há estoque mínimo positivo', () => {
    mockItems = makeItems().map((item) =>
      item.id === 'item-1' ? { ...item, stock: 2, minStock: 2 } : item,
    );
    render(<ItensPage />);

    const lowRow = screen.getByText('Frango').closest('tr')!;
    const zeroRow = screen.getByText('Água').closest('tr')!;
    expect(within(lowRow).getByText('Baixo')).toBeInTheDocument();
    expect(within(zeroRow).queryByText('Baixo')).not.toBeInTheDocument();
  });

  it('não sinaliza pendências para item inativo', () => {
    render(<ItensPage />);

    const inactiveRow = screen.getByText('Água').closest('tr')!;
    expect(within(inactiveRow).queryByText('Sem custo')).not.toBeInTheDocument();
    expect(within(inactiveRow).queryByText('Sem preço')).not.toBeInTheDocument();
    expect(
      within(inactiveRow).queryByText('Sem estoque'),
    ).not.toBeInTheDocument();

    const pendingRow = screen.getByText('Refrigerante').closest('tr')!;
    expect(within(pendingRow).getByText('Sem custo')).toBeInTheDocument();
    expect(within(pendingRow).getByText('Sem preço')).toBeInTheDocument();
    expect(within(pendingRow).getByText('Sem estoque')).toBeInTheDocument();
    expect(
      within(pendingRow).getByText('Sem estoque mínimo'),
    ).toBeInTheDocument();
  });

  it('restringe as pendências conforme as permissões do item', () => {
    mockItems = [
      {
        ...makeItems()[0],
        id: 'only-produce',
        name: 'Produzido sem custo',
        canPurchase: false,
        canProduce: true,
        canIngredient: false,
        canSell: false,
        costPrice: 0,
        stock: 0,
        minStock: 0,
      },
      {
        ...makeItems()[0],
        id: 'sell-no-min',
        name: 'Vendido com estoque',
        canPurchase: false,
        canProduce: false,
        canIngredient: false,
        canSell: true,
        costPrice: 5,
        salePrice: 10,
        stock: 3,
        minStock: 0,
      },
    ];
    render(<ItensPage />);

    const produceRow = screen.getByText('Produzido sem custo').closest('tr')!;
    expect(within(produceRow).getByText('Sem custo')).toBeInTheDocument();
    expect(within(produceRow).queryByText('Sem preço')).not.toBeInTheDocument();
    expect(
      within(produceRow).queryByText('Sem estoque'),
    ).not.toBeInTheDocument();
    expect(
      within(produceRow).queryByText('Sem estoque mínimo'),
    ).not.toBeInTheDocument();

    const sellRow = screen.getByText('Vendido com estoque').closest('tr')!;
    expect(within(sellRow).queryByText('Sem custo')).not.toBeInTheDocument();
    expect(within(sellRow).queryByText('Sem preço')).not.toBeInTheDocument();
    expect(within(sellRow).queryByText('Sem estoque')).not.toBeInTheDocument();
    expect(
      within(sellRow).queryByText('Sem estoque mínimo'),
    ).not.toBeInTheDocument();
  });

  it('exibe erro de carregamento em vez de estado vazio', () => {
    (useItems as jest.Mock).mockReturnValue({
      data: [],
      isLoading: false,
      isError: true,
      error: { response: { data: { message: 'Falha ao carregar itens' } } },
    });
    render(<ItensPage />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Falha ao carregar itens',
    );
    expect(
      screen.queryByText('Nenhum item encontrado.'),
    ).not.toBeInTheDocument();
  });

  it('permite CHEF acessar o cadastro de itens', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { role: 'CHEF' },
      isInitializing: false,
    });
    render(<ItensPage />);

    expect(
      screen.getByRole('heading', { name: 'Itens/SKU' }),
    ).toBeInTheDocument();
    expect(useItems).toHaveBeenCalled();
  });

  it.each(['COOK', 'CASHIER'])(
    'bloqueia %s sem buscar nem renderizar itens',
    (role) => {
      (useAuth as jest.Mock).mockReturnValue({
        user: { role },
        isInitializing: false,
      });
      render(<ItensPage />);

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Acesso restrito ao cadastro de itens',
      );
      expect(
        screen.queryByRole('heading', { name: 'Itens/SKU' }),
      ).not.toBeInTheDocument();
      expect(useItems).not.toHaveBeenCalled();
      expect(useCategories).not.toHaveBeenCalled();
    },
  );

  it('mostra carregamento durante inicialização sem alerta nem busca', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: null,
      isInitializing: true,
    });
    render(<ItensPage />);

    expect(screen.getByRole('status')).toHaveTextContent('Carregando...');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(useItems).not.toHaveBeenCalled();
  });
});
