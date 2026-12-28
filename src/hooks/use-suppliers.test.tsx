import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useSuppliers,
  useSupplier,
  useCreateSupplier,
  useUpdateSupplier,
  useDeleteSupplier,
} from './use-suppliers';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe('useSuppliers', () => {
  it('fetches suppliers from /suppliers with params', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [{ id: '1', name: 'Fornecedor A', isActive: true }],
    });
    const { result } = renderHook(() => useSuppliers({ isActive: true }), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/suppliers', { params: { isActive: true } });
    expect(result.current.data).toHaveLength(1);
  });

  it('fetches a single supplier by id', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: { id: '1', name: 'Fornecedor A', isActive: true },
    });
    const { result } = renderHook(() => useSupplier('1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/suppliers/1');
    expect(result.current.data?.id).toBe('1');
  });

  it('creates a supplier and invalidates suppliers', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({
      data: { id: '1', name: 'Fornecedor A', isActive: true },
    });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useCreateSupplier(), { wrapper: localWrapper });
    await result.current.mutateAsync({ name: 'Fornecedor A' });
    expect(api.post).toHaveBeenCalledWith('/suppliers', { name: 'Fornecedor A' });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['suppliers'] });
  });

  it('updates a supplier and invalidates suppliers', async () => {
    (api.patch as jest.Mock).mockResolvedValueOnce({
      data: { id: '1', name: 'Fornecedor B', isActive: true },
    });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useUpdateSupplier(), { wrapper: localWrapper });
    await result.current.mutateAsync({ id: '1', name: 'Fornecedor B' });
    expect(api.patch).toHaveBeenCalledWith('/suppliers/1', { name: 'Fornecedor B' });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['suppliers'] });
  });

  it('deletes a supplier and invalidates suppliers', async () => {
    (api.delete as jest.Mock).mockResolvedValueOnce({ data: null });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useDeleteSupplier(), { wrapper: localWrapper });
    await result.current.mutateAsync('1');
    expect(api.delete).toHaveBeenCalledWith('/suppliers/1');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['suppliers'] });
  });
});

describe('useSuppliers — homologação e licenças', () => {
  const setup = () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const localWrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    return { invalidateSpy, localWrapper };
  };

  it('repassa filtro de homologação para /suppliers', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    const { localWrapper } = setup();
    const { result } = renderHook(
      () => useSuppliers({ homologationStatus: 'APPROVED' }),
      { wrapper: localWrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/suppliers', {
      params: { homologationStatus: 'APPROVED' },
    });
  });

  it('altera homologação via PATCH e invalida suppliers e purchase-orders', async () => {
    const { useSetSupplierHomologation } = await import('./use-suppliers');
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: { id: '1' } });
    const { invalidateSpy, localWrapper } = setup();
    const { result } = renderHook(() => useSetSupplierHomologation(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({ id: '1', status: 'APPROVED' });
    expect(api.patch).toHaveBeenCalledWith('/suppliers/1/homologation', {
      status: 'APPROVED',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['suppliers'] });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['purchase-orders'],
    });
  });

  it('adiciona licença via POST e invalida suppliers e purchase-orders', async () => {
    const { useAddSupplierLicense } = await import('./use-suppliers');
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'lic-1' } });
    const { invalidateSpy, localWrapper } = setup();
    const { result } = renderHook(() => useAddSupplierLicense(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({
      supplierId: 'sup-1',
      name: 'Alvará',
      expiresAt: '2026-12-31',
    });
    expect(api.post).toHaveBeenCalledWith('/suppliers/sup-1/licenses', {
      name: 'Alvará',
      expiresAt: '2026-12-31',
    });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['suppliers'] });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['purchase-orders'],
    });
  });

  it('atualiza licença via PATCH e invalida suppliers e purchase-orders', async () => {
    const { useUpdateSupplierLicense } = await import('./use-suppliers');
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: { id: 'lic-1' } });
    const { invalidateSpy, localWrapper } = setup();
    const { result } = renderHook(() => useUpdateSupplierLicense(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({
      supplierId: 'sup-1',
      licenseId: 'lic-1',
      name: 'Alvará novo',
    });
    expect(api.patch).toHaveBeenCalledWith(
      '/suppliers/sup-1/licenses/lic-1',
      { name: 'Alvará novo' },
    );
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['suppliers'] });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['purchase-orders'],
    });
  });

  it('remove licença via DELETE e invalida suppliers e purchase-orders', async () => {
    const { useDeleteSupplierLicense } = await import('./use-suppliers');
    (api.delete as jest.Mock).mockResolvedValueOnce({ data: null });
    const { invalidateSpy, localWrapper } = setup();
    const { result } = renderHook(() => useDeleteSupplierLicense(), {
      wrapper: localWrapper,
    });
    await result.current.mutateAsync({ supplierId: 'sup-1', licenseId: 'lic-1' });
    expect(api.delete).toHaveBeenCalledWith('/suppliers/sup-1/licenses/lic-1');
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['suppliers'] });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['purchase-orders'],
    });
  });
});
