import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useApprovePurchaseOrder,
  useCancelPurchaseOrder,
  useClosePurchaseOrder,
  useCreatePurchaseOrder,
  usePurchaseOrder,
  usePurchaseOrderLookups,
  usePurchaseOrders,
  useReceivePurchaseOrder,
  useRejectPurchaseOrder,
  useUpdatePurchaseOrder,
} from './use-purchase-orders';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const setup = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
  const localWrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return { invalidateSpy, localWrapper };
};

const INVENTORY_KEYS = [
  ['ingredients'],
  ['suppliers'],
  ['yields'],
  ['purchases'],
  ['purchase-invoices'],
  ['purchase-orders'],
  ['stock-movements'],
  ['dashboard'],
  ['products'],
  ['technical-sheets'],
  ['production'],
];

beforeEach(() => {
  jest.clearAllMocks();
});

describe('usePurchaseOrders', () => {
  it('lista pedidos com filtros', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    const { result } = renderHook(
      () => usePurchaseOrders({ status: 'APPROVED', supplierId: 'sup-1' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/purchase-orders', {
      params: { status: 'APPROVED', supplierId: 'sup-1' },
    });
  });

  it('busca detalhe apenas com id informado', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: { id: 'po-1', number: 1 },
    });
    const { result } = renderHook(() => usePurchaseOrder('po-1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/purchase-orders/po-1');

    renderHook(() => usePurchaseOrder(''), { wrapper });
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('lookups agregam fornecedores e insumos', async () => {
    (api.get as jest.Mock)
      .mockResolvedValueOnce({
        data: [{ id: 'sup-1', name: 'Fornecedor A', homologationStatus: 'APPROVED' }],
      })
      .mockResolvedValueOnce({
        data: [{ id: 'ing-1', name: 'Arroz', unit: 'KG', category: 'Grãos' }],
      });
    const { result } = renderHook(() => usePurchaseOrderLookups(), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/purchase-orders/lookups/suppliers');
    expect(api.get).toHaveBeenCalledWith(
      '/purchase-orders/lookups/ingredients',
    );
    expect(result.current.data).toEqual({
      suppliers: [
        { id: 'sup-1', name: 'Fornecedor A', homologationStatus: 'APPROVED' },
      ],
      ingredients: [
        { id: 'ing-1', name: 'Arroz', unit: 'KG', category: 'Grãos' },
      ],
    });
  });

  it('cria pedido, invalida pedidos e consultas de inventário', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'po-1' } });
    const { invalidateSpy, localWrapper } = setup();
    const { result } = renderHook(() => useCreatePurchaseOrder(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({
      supplierId: 'sup-1',
      items: [{ ingredientId: 'ing-1', quantity: 2, estimatedUnitPrice: 5 }],
    });
    expect(api.post).toHaveBeenCalledWith('/purchase-orders', {
      supplierId: 'sup-1',
      items: [{ ingredientId: 'ing-1', quantity: 2, estimatedUnitPrice: 5 }],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['purchase-orders'],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['ingredients'] });
  });

  it('atualiza pedido via PATCH sem id no corpo', async () => {
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: { id: 'po-1' } });
    const { invalidateSpy, localWrapper } = setup();
    const { result } = renderHook(() => useUpdatePurchaseOrder(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({
      id: 'po-1',
      supplierId: 'sup-1',
      notes: 'Urgente',
    });
    expect(api.patch).toHaveBeenCalledWith('/purchase-orders/po-1', {
      supplierId: 'sup-1',
      notes: 'Urgente',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['purchase-orders'],
    });
  });

  it('aprova pedido e invalida apenas pedidos', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'po-1' } });
    const { invalidateSpy, localWrapper } = setup();
    const { result } = renderHook(() => useApprovePurchaseOrder(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync('po-1');
    expect(api.post).toHaveBeenCalledWith('/purchase-orders/po-1/approve');
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['purchase-orders'],
    });
    expect(invalidateSpy).not.toHaveBeenCalledWith({
      queryKey: ['ingredients'],
    });
  });

  it('reprova pedido enviando motivo', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'po-1' } });
    const { localWrapper } = setup();
    const { result } = renderHook(() => useRejectPurchaseOrder(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({ id: 'po-1', reason: 'Sem verba' });
    expect(api.post).toHaveBeenCalledWith('/purchase-orders/po-1/reject', {
      reason: 'Sem verba',
    });
  });

  it('cancela pedido', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'po-1' } });
    const { localWrapper } = setup();
    const { result } = renderHook(() => useCancelPurchaseOrder(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync('po-1');
    expect(api.post).toHaveBeenCalledWith('/purchase-orders/po-1/cancel');
  });

  it('encerra pendência', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'po-1' } });
    const { localWrapper } = setup();
    const { result } = renderHook(() => useClosePurchaseOrder(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync('po-1');
    expect(api.post).toHaveBeenCalledWith('/purchase-orders/po-1/close');
  });

  it('recebe pedido, invalida pedidos e todo o inventário', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({
      data: { invoice: { id: 'inv-1' }, order: { id: 'po-1' } },
    });
    const { invalidateSpy, localWrapper } = setup();
    const { result } = renderHook(() => useReceivePurchaseOrder(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({
      id: 'po-1',
      totalValue: 90,
      items: [{ orderItemId: 'poi-1', quantity: 18, unitPrice: 5 }],
    });
    expect(api.post).toHaveBeenCalledWith('/purchase-orders/po-1/receipts', {
      totalValue: 90,
      items: [{ orderItemId: 'poi-1', quantity: 18, unitPrice: 5 }],
    });
    for (const queryKey of INVENTORY_KEYS) {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey });
    }
  });
});
