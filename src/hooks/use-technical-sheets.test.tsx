import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useTechnicalSheets,
  useTechnicalSheet,
  useTechnicalSheetRevisions,
  useTechnicalSheetRevision,
  useCreateTechnicalSheet,
  useUpdateTechnicalSheet,
  useCreateRevision,
  useUpdateRevision,
  useSubmitRevision,
  useApproveRevision,
  useExportRevisionCsv,
  useDeactivateTechnicalSheet,
} from './use-technical-sheets';
import { api } from '@/lib/api';
import { downloadBlob } from '@/lib/download';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));
jest.mock('@/lib/download');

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

describe('use-technical-sheets (escrita)', () => {
  const qcWrapper = (qc: QueryClient) => {
    function QcWrapper({ children }: { children: ReactNode }) {
      return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
    }
    return QcWrapper;
  };

  it('cria ficha e invalida a lista', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 's9', revisions: [{ id: 'r9' }] } });
    const { result } = renderHook(() => useCreateTechnicalSheet(), { wrapper: qcWrapper(qc) });
    await result.current.mutateAsync({ code: 'PROT-002', name: 'Molho', revision: {} });
    expect(api.post).toHaveBeenCalledWith('/technical-sheets', { code: 'PROT-002', name: 'Molho', revision: {} });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['technical-sheets'] });
  });

  it('atualiza dados da ficha sem enviar a revisão', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: { id: 's1', name: 'Novo nome' } });
    const { result } = renderHook(() => useUpdateTechnicalSheet(), { wrapper: qcWrapper(qc) });
    await result.current.mutateAsync({ id: 's1', name: 'Novo nome' });
    expect(api.patch).toHaveBeenCalledWith('/technical-sheets/s1', { name: 'Novo nome' });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['technical-sheets'] });
  });

  it('cria revisão e invalida a ficha', async () => {
    const qc = new QueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'r2' } });
    const { result } = renderHook(() => useCreateRevision(), { wrapper: qcWrapper(qc) });
    await result.current.mutateAsync({ sheetId: 's1', plannedPortions: 24 });
    expect(api.post).toHaveBeenCalledWith('/technical-sheets/s1/revisions', { plannedPortions: 24 });
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['technical-sheets'] });
  });

  it('salva rascunho com PATCH', async () => {
    (api.patch as jest.Mock).mockResolvedValueOnce({ data: {} });
    const { result } = renderHook(() => useUpdateRevision(), { wrapper });
    await result.current.mutateAsync({ sheetId: 's1', revisionId: 'r1', plannedPortions: 24 });
    expect(api.patch).toHaveBeenCalledWith('/technical-sheets/s1/revisions/r1', { plannedPortions: 24 });
  });

  it('envia para revisão e aprova sem corpo', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: {} });
    const submit = renderHook(() => useSubmitRevision(), { wrapper });
    await submit.result.current.mutateAsync({ sheetId: 's1', revisionId: 'r2' });
    expect(api.post).toHaveBeenCalledWith('/technical-sheets/s1/revisions/r2/submit');

    const approve = renderHook(() => useApproveRevision(), { wrapper });
    await approve.result.current.mutateAsync({ sheetId: 's1', revisionId: 'r2' });
    expect(api.post).toHaveBeenCalledWith('/technical-sheets/s1/revisions/r2/approve');
  });

  it('exporta CSV como blob e baixa com o nome pedido', async () => {
    const blob = new Blob(['Ficha;PROT-001']);
    (api.get as jest.Mock).mockResolvedValueOnce({ data: blob });
    const { result } = renderHook(() => useExportRevisionCsv(), { wrapper });
    await result.current.mutateAsync({ sheetId: 's1', revisionId: 'r1', filename: 'PROT-001-r1.csv' });
    expect(api.get).toHaveBeenCalledWith('/technical-sheets/s1/revisions/r1/export', {
      params: { format: 'csv' },
      responseType: 'blob',
    });
    expect(downloadBlob).toHaveBeenCalledWith(blob, 'PROT-001-r1.csv');
  });

  it('desativa ficha com DELETE', async () => {
    (api.delete as jest.Mock).mockResolvedValueOnce({ data: null });
    const { result } = renderHook(() => useDeactivateTechnicalSheet(), { wrapper });
    await result.current.mutateAsync('s1');
    expect(api.delete).toHaveBeenCalledWith('/technical-sheets/s1');
  });
});
