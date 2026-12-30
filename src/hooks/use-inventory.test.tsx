import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useCancelCount,
  useCountItem,
  useCreateCount,
  useExcludeItem,
  useInventoryCount,
  useInventoryCounts,
  useInventorySchedule,
  useRequestRecount,
  useSectorPolicies,
  useUpsertSectorPolicy,
  useValidateCount,
} from './use-inventory';
import { api } from '@/lib/api';
import { inventoryViewForRole } from '@/types/inventory';

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
  },
}));

const makeWrapper = (qc: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
  };

const makeClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrapper = makeWrapper(makeClient());

const COUNT_INVALIDATION_KEYS = [
  ['inventory', 'schedule'],
  ['inventory', 'counts'],
  ['inventory', 'count'],
  ['inventory', 'sector-policies'],
  ['items'],
  ['ingredients'],
  ['suppliers'],
  ['yields'],
  ['purchases'],
  ['purchase-invoices'],
  ['purchase-orders'],
  ['stock-movements'],
  ['dashboard'],
  ['products'],
  ['menu'],
  ['technical-sheets'],
  ['production'],
  ['cmv'],
];

const expectCountInvalidations = (invalidate: jest.SpyInstance) => {
  for (const queryKey of COUNT_INVALIDATION_KEYS) {
    expect(invalidate).toHaveBeenCalledWith({ queryKey });
  }
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('inventoryViewForRole', () => {
  it('força visão cega para COOK e gerencial para ADMIN/CHEF', () => {
    expect(inventoryViewForRole('COOK')).toBe('blind');
    expect(inventoryViewForRole('ADMIN')).toBe('manager');
    expect(inventoryViewForRole('CHEF')).toBe('manager');
    expect(inventoryViewForRole('CASHIER')).toBe('blind');
    expect(inventoryViewForRole(null)).toBe('blind');
  });
});

describe('useInventorySchedule', () => {
  it('busca agenda com data e visão explícitas', async () => {
    const schedule = {
      date: '2026-12-29',
      weekKey: '2026-W53',
      monthKey: '2026-12',
      groups: [],
    };
    (api.get as jest.Mock).mockResolvedValueOnce({ data: schedule });
    const { result } = renderHook(
      () => useInventorySchedule('2026-12-29', 'manager'),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/inventory/schedule', {
      params: { date: '2026-12-29', view: 'manager' },
    });
    expect(result.current.data).toEqual(schedule);
  });

  it('busca agenda cega quando view=blind', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: {
        date: '2026-12-29',
        weekKey: '2026-W53',
        monthKey: '2026-12',
        groups: [],
      },
    });
    const { result } = renderHook(
      () => useInventorySchedule('2026-12-29', 'blind'),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/inventory/schedule', {
      params: { date: '2026-12-29', view: 'blind' },
    });
  });
});

describe('useInventoryCounts', () => {
  it('lista contagens passando filtros e visão', async () => {
    const filters = {
      type: 'DAILY' as const,
      status: 'OPEN' as const,
      view: 'blind' as const,
    };
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    const { result } = renderHook(() => useInventoryCounts(filters), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/inventory/counts', {
      params: filters,
    });
  });
});

describe('useInventoryCount', () => {
  it('carrega detalhe da contagem com a visão', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: { id: 'count-1', items: [] },
    });
    const { result } = renderHook(
      () => useInventoryCount('count-1', 'manager'),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/inventory/counts/count-1', {
      params: { view: 'manager' },
    });
  });

  it('fica desabilitado sem id', () => {
    renderHook(() => useInventoryCount('', 'blind'), { wrapper });
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('useSectorPolicies', () => {
  it('busca políticas de setor', async () => {
    const policies = [{ id: 'p1', sector: 'Câmara fria', frequency: 'WEEKLY' }];
    (api.get as jest.Mock).mockResolvedValueOnce({ data: policies });
    const { result } = renderHook(() => useSectorPolicies(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/inventory/sector-policies');
    expect(result.current.data).toEqual(policies);
  });
});

describe('useCreateCount', () => {
  it('cria contagem via POST e invalida consultas de inventário', async () => {
    const created = { id: 'count-new' };
    (api.post as jest.Mock).mockResolvedValueOnce({ data: created });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useCreateCount(), {
      wrapper: makeWrapper(qc),
    });

    const payload = {
      type: 'EXTRAORDINARY' as const,
      scope: { sector: 'Câmara fria', categoryId: 'cat-1' },
      notes: 'Contagem inicial',
    };
    await expect(result.current.mutateAsync(payload)).resolves.toEqual(created);
    expect(api.post).toHaveBeenCalledWith('/inventory/counts', payload);
    expectCountInvalidations(invalidate);
  });

  it('propaga erro 409 de contagem aberta sem invalidar', async () => {
    const conflict = {
      response: {
        status: 409,
        data: { message: 'Item Frango já está em contagem aberta' },
      },
    };
    (api.post as jest.Mock).mockRejectedValueOnce(conflict);
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useCreateCount(), {
      wrapper: makeWrapper(qc),
    });

    await expect(
      result.current.mutateAsync({ type: 'DAILY' }),
    ).rejects.toBe(conflict);
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('useCountItem', () => {
  it('envia contagem do item via POST', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { status: 'COUNTED' } });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useCountItem(), {
      wrapper: makeWrapper(qc),
    });

    await result.current.mutateAsync({
      id: 'count-1',
      itemId: 'item-1',
      quantity: 2.5,
      unit: 'KG',
      notes: 'Balança',
    });
    expect(api.post).toHaveBeenCalledWith(
      '/inventory/counts/count-1/items/item-1/count',
      { quantity: 2.5, unit: 'KG', notes: 'Balança' },
    );
    expectCountInvalidations(invalidate);
  });
});

describe('useRequestRecount', () => {
  it('solicita recontagem com motivo', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: {} });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useRequestRecount(), {
      wrapper: makeWrapper(qc),
    });

    await result.current.mutateAsync({
      id: 'count-1',
      itemId: 'item-1',
      reason: 'Divergência alta',
    });
    expect(api.post).toHaveBeenCalledWith(
      '/inventory/counts/count-1/items/item-1/recount',
      { reason: 'Divergência alta' },
    );
    expectCountInvalidations(invalidate);
  });

  it('solicita recontagem sem motivo enviando corpo vazio', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: {} });
    const { result } = renderHook(() => useRequestRecount(), { wrapper });
    await result.current.mutateAsync({ id: 'count-1', itemId: 'item-1' });
    expect(api.post).toHaveBeenCalledWith(
      '/inventory/counts/count-1/items/item-1/recount',
      {},
    );
  });
});

describe('useExcludeItem', () => {
  it('exclui item enviando motivo', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: {} });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useExcludeItem(), {
      wrapper: makeWrapper(qc),
    });

    await result.current.mutateAsync({
      id: 'count-1',
      itemId: 'item-1',
      reason: 'Item em falta',
    });
    expect(api.post).toHaveBeenCalledWith(
      '/inventory/counts/count-1/items/item-1/exclude',
      { reason: 'Item em falta' },
    );
    expectCountInvalidations(invalidate);
  });
});

describe('useValidateCount', () => {
  it('valida contagem com ajustes individuais e lote', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { status: 'VALIDATED' } });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useValidateCount(), {
      wrapper: makeWrapper(qc),
    });

    const payload = {
      approveAdjustments: true,
      itemAdjustments: [
        { itemId: 'item-1', approve: true, reason: 'Quebra', unitCost: 2.5 },
      ],
    };
    await result.current.mutateAsync({ id: 'count-1', ...payload });
    expect(api.post).toHaveBeenCalledWith(
      '/inventory/counts/count-1/validate',
      payload,
    );
    expectCountInvalidations(invalidate);
  });

  it('propaga erro 409 da validação', async () => {
    const conflict = {
      response: {
        status: 409,
        data: {
          message:
            'Item Frango movimentado durante a contagem; registre nova contagem antes de validar',
        },
      },
    };
    (api.post as jest.Mock).mockRejectedValueOnce(conflict);
    const { result } = renderHook(() => useValidateCount(), { wrapper });
    await expect(
      result.current.mutateAsync({ id: 'count-1' }),
    ).rejects.toBe(conflict);
  });
});

describe('useCancelCount', () => {
  it('cancela contagem via POST', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { status: 'CANCELLED' } });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useCancelCount(), {
      wrapper: makeWrapper(qc),
    });

    await result.current.mutateAsync('count-1');
    expect(api.post).toHaveBeenCalledWith('/inventory/counts/count-1/cancel');
    expectCountInvalidations(invalidate);
  });
});

describe('useUpsertSectorPolicy', () => {
  it('salva política via PUT e invalida políticas e agenda', async () => {
    (api.put as jest.Mock).mockResolvedValueOnce({
      data: { id: 'p1', sector: 'Câmara fria', frequency: 'WEEKLY' },
    });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useUpsertSectorPolicy(), {
      wrapper: makeWrapper(qc),
    });

    await result.current.mutateAsync({
      sector: 'Câmara fria',
      frequency: 'WEEKLY',
    });
    expect(api.put).toHaveBeenCalledWith('/inventory/sector-policies', {
      sector: 'Câmara fria',
      frequency: 'WEEKLY',
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['inventory', 'sector-policies'],
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['inventory', 'schedule'],
    });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['items'] });
  });

  it('propaga erro ao salvar política', async () => {
    const error = {
      response: { status: 400, data: { message: 'Informe o setor' } },
    };
    (api.put as jest.Mock).mockRejectedValueOnce(error);
    const { result } = renderHook(() => useUpsertSectorPolicy(), { wrapper });
    await expect(
      result.current.mutateAsync({ sector: ' ', frequency: 'WEEKLY' }),
    ).rejects.toBe(error);
  });
});
