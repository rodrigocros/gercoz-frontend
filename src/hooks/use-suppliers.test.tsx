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
