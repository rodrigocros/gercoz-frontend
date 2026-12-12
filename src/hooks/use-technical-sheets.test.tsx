import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useTechnicalSheets,
  useTechnicalSheet,
  useTechnicalSheetRevisions,
  useTechnicalSheetRevision,
} from './use-technical-sheets';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

describe('use-technical-sheets (leitura)', () => {
  it('lista fichas com filtros', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({
      data: [{ id: 's1', code: 'PROT-001', name: 'Peito de frango desfiado', isActive: true, latestRevision: null }],
    });
    const { result } = renderHook(() => useTechnicalSheets({ isActive: true, name: 'frango' }), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/technical-sheets', { params: { isActive: true, name: 'frango' } });
    expect(result.current.data?.[0].code).toBe('PROT-001');
  });

  it('busca uma ficha por id', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: { id: 's1', code: 'PROT-001', revisions: [] } });
    const { result } = renderHook(() => useTechnicalSheet('s1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/technical-sheets/s1');
  });

  it('lista revisões da ficha', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [{ id: 'r1', revisionNumber: 1, status: 'APPROVED' }] });
    const { result } = renderHook(() => useTechnicalSheetRevisions('s1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/technical-sheets/s1/revisions');
  });

  it('busca o conteúdo de uma revisão', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: { id: 'r1', sheetId: 's1', items: [], steps: [], allergens: [] } });
    const { result } = renderHook(() => useTechnicalSheetRevision('s1', 'r1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/technical-sheets/s1/revisions/r1');
  });
});
