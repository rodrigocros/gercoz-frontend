import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useArchiveItem,
  useCreateItem,
  useItem,
  useItemLookups,
  useItems,
  useUpdateItem,
} from './use-items';
import { api } from '@/lib/api';
import { extractApiError, extractFieldErrors } from '@/lib/api-error';
import {
  ITEM_KINDS,
  itemKindLabel,
  type ItemView,
} from '@/types/item';

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const wrapperWith = (qc: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
  };

const item: ItemView = {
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

const expectInventoryInvalidations = (invalidate: jest.SpyInstance) => {
  for (const queryKey of [
    ['items'],
    ['ingredients'],
    ['products'],
    ['dashboard'],
    ['stock-movements'],
    ['menu'],
    ['purchases'],
    ['purchase-invoices'],
    ['purchase-orders'],
  ]) {
    expect(invalidate).toHaveBeenCalledWith({ queryKey });
  }
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useItems', () => {
  it('lista itens passando os filtros como query params', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [item] });
    const filters = {
      search: 'frango',
      permission: 'ingredient' as const,
      kind: 'MATERIA_PRIMA' as const,
      categoryId: 'cat-1',
      sector: 'Câmara fria',
      frequency: 'WEEKLY' as const,
      active: true,
    };
    const { result } = renderHook(() => useItems(filters), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/items', { params: filters });
    expect(result.current.data).toEqual([item]);
  });

  it('lista itens sem filtros', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [item] });
    const { result } = renderHook(() => useItems(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/items', { params: undefined });
  });
});

describe('useItem', () => {
  it('carrega o detalhe do item por id', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: item });
    const { result } = renderHook(() => useItem('item-1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/items/item-1');
    expect(result.current.data).toEqual(item);
  });

  it('fica desabilitado sem id', () => {
    renderHook(() => useItem(''), { wrapper });
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('useItemLookups', () => {
  it('busca lookups filtrando por permissão', async () => {
    const lookups = [
      {
        id: 'item-1',
        name: 'Frango',
        unit: 'KG',
        costPrice: 20,
        salePrice: 0,
        stock: 10,
        canPurchase: true,
        canProduce: false,
        canIngredient: true,
        canSell: false,
        categoryName: 'Carnes',
      },
    ];
    (api.get as jest.Mock).mockResolvedValueOnce({ data: lookups });
    const { result } = renderHook(() => useItemLookups('ingredient'), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/items/lookups', {
      params: { permission: 'ingredient' },
    });
    expect(result.current.data).toEqual(lookups);
  });

  it('busca todos os lookups quando a permissão não é informada', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    const { result } = renderHook(() => useItemLookups(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/items/lookups', {
      params: undefined,
    });
  });
});

describe('mutações de item', () => {
  it('cria item e invalida as queries de inventário', async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    (api.post as jest.Mock).mockResolvedValueOnce({ data: item });
    const payload = {
      name: 'Frango',
      unit: 'KG' as const,
      canPurchase: true,
      canIngredient: true,
    };
    const { result } = renderHook(() => useCreateItem(), {
      wrapper: wrapperWith(qc),
    });
    await result.current.mutateAsync(payload);
    expect(api.post).toHaveBeenCalledWith('/items', payload);
    expectInventoryInvalidations(invalidate);
  });

  it('atualiza item enviando o id na URL e o restante no corpo', async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    (api.patch as jest.Mock).mockResolvedValueOnce({
      data: { ...item, name: 'Frango resfriado' },
    });
    const { result } = renderHook(() => useUpdateItem(), {
      wrapper: wrapperWith(qc),
    });
    await result.current.mutateAsync({
      id: 'item-1',
      name: 'Frango resfriado',
      minStock: 3,
    });
    expect(api.patch).toHaveBeenCalledWith('/items/item-1', {
      name: 'Frango resfriado',
      minStock: 3,
    });
    expectInventoryInvalidations(invalidate);
  });

  it('arquiva item via DELETE e invalida as queries de inventário', async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    (api.delete as jest.Mock).mockResolvedValueOnce({
      status: 204,
      data: undefined,
    });
    const { result } = renderHook(() => useArchiveItem(), {
      wrapper: wrapperWith(qc),
    });
    await act(() => result.current.mutateAsync('item-1'));
    expect(api.delete).toHaveBeenCalledWith('/items/item-1');
    expectInventoryInvalidations(invalidate);
  });

  it('propaga erros de validação por campo do backend', async () => {
    const error = {
      response: {
        status: 400,
        data: {
          message: 'Pelo menos uma permissão deve ser marcada',
          fieldErrors: {
            permissions: 'Pelo menos uma permissão deve ser marcada',
          },
        },
      },
    };
    (api.post as jest.Mock).mockRejectedValueOnce(error);
    const { result } = renderHook(() => useCreateItem(), { wrapper });
    await expect(
      result.current.mutateAsync({ name: 'Sem permissão', unit: 'KG' }),
    ).rejects.toBeDefined();
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.error).toBe(error);
    expect(extractApiError(result.current.error)).toBe(
      'Pelo menos uma permissão deve ser marcada',
    );
    expect(extractFieldErrors(result.current.error)).toEqual({
      permissions: 'Pelo menos uma permissão deve ser marcada',
    });
  });
});

describe('classificação de itens', () => {
  it('traduz as classificações para pt-BR', () => {
    expect(ITEM_KINDS).toEqual([
      'MATERIA_PRIMA',
      'INTERMEDIARIO',
      'ACABADO',
      'MISTO',
      'OUTRO',
    ]);
    expect(itemKindLabel('MATERIA_PRIMA')).toBe('Matéria-prima');
    expect(itemKindLabel('INTERMEDIARIO')).toBe('Intermediário');
    expect(itemKindLabel('ACABADO')).toBe('Acabado');
    expect(itemKindLabel('MISTO')).toBe('Misto');
    expect(itemKindLabel('OUTRO')).toBe('Outro');
  });
});
