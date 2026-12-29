import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useCreatePurchaseInvoice,
  useDeletePurchaseInvoice,
  usePurchaseInvoice,
  usePurchaseInvoices,
} from './use-purchase-invoices';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const INVENTORY_KEYS = [
  ['ingredients'],
  ['suppliers'],
  ['purchases'],
  ['purchase-invoices'],
  ['purchase-orders'],
  ['stock-movements'],
  ['yields'],
  ['dashboard'],
  ['products'],
  ['technical-sheets'],
  ['production'],
];

beforeEach(() => {
  jest.clearAllMocks();
});

describe('usePurchaseInvoices', () => {
  it('lista notas em /purchase-invoices', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [{ id: 'n1', invoiceNumber: '123' }],
    });
    const { result } = renderHook(() => usePurchaseInvoices(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/purchase-invoices');
    expect(result.current.data).toHaveLength(1);
  });

  it('busca uma nota por id apenas com id informado', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: { id: 'n1', invoiceNumber: '123' },
    });
    const { result } = renderHook(() => usePurchaseInvoice('n1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/purchase-invoices/n1');

    renderHook(() => usePurchaseInvoice(''), { wrapper });
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('cria nota e invalida todas as consultas de estoque e custo', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'n1' } });
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useCreatePurchaseInvoice(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({
      supplierId: 's1',
      totalValue: 10,
      items: [{ ingredientId: 'i1', quantity: 2, unitPrice: 5 }],
    });
    expect(api.post).toHaveBeenCalledWith('/purchase-invoices', {
      supplierId: 's1',
      totalValue: 10,
      items: [{ ingredientId: 'i1', quantity: 2, unitPrice: 5 }],
    });
    for (const queryKey of INVENTORY_KEYS) {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey });
    }
  });

  it('envia totalValue e taxDetail do item ao criar nota', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'n1' } });
    const { result } = renderHook(() => useCreatePurchaseInvoice(), {
      wrapper,
    });
    await result.current.mutateAsync({
      supplierId: 's1',
      totalValue: 110,
      taxes: 10,
      items: [
        {
          ingredientId: 'i1',
          quantity: 2,
          unitPrice: 50,
          taxDetail: { ncm: '12345678', ipi: { cst: '50', value: 5 } },
        },
      ],
    });
    expect(api.post).toHaveBeenCalledWith('/purchase-invoices', {
      supplierId: 's1',
      totalValue: 110,
      taxes: 10,
      items: [
        {
          ingredientId: 'i1',
          quantity: 2,
          unitPrice: 50,
          taxDetail: { ncm: '12345678', ipi: { cst: '50', value: 5 } },
        },
      ],
    });
  });

  it('exclui nota e invalida as consultas', async () => {
    (api.delete as jest.Mock).mockResolvedValueOnce({ data: null });
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useDeletePurchaseInvoice(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync('n1');
    expect(api.delete).toHaveBeenCalledWith('/purchase-invoices/n1');
    for (const queryKey of INVENTORY_KEYS) {
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey });
    }
  });
});
