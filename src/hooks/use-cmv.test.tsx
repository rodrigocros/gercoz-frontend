import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import {
  useClosePeriod,
  useCmvDaily,
  useCmvPeriod,
  useCmvPeriods,
  useCmvSummary,
  useEnsurePeriod,
  usePreviewPeriod,
  useReopenPeriod,
  useSalesComposition,
} from './use-cmv';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

const makeWrapper = (qc: QueryClient) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  };

const makeClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrapper = makeWrapper(makeClient());

const CMV_INVALIDATION_KEYS = [
  ['cmv'],
  ['cmv', 'periods'],
  ['cmv', 'period'],
  ['cmv', 'daily'],
  ['cmv', 'summary'],
  ['cmv', 'sales-composition'],
  ['dashboard'],
  ['items'],
  ['production'],
];

const expectCmvInvalidations = (invalidate: jest.SpyInstance) => {
  for (const queryKey of CMV_INVALIDATION_KEYS) {
    expect(invalidate).toHaveBeenCalledWith({ queryKey });
  }
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('useCmvSummary', () => {
  it('busca resumo por intervalo from/to', async () => {
    const summary = { source: 'LIVE', salesNet: 100 };
    (api.get as jest.Mock).mockResolvedValueOnce({ data: summary });
    const { result } = renderHook(
      () => useCmvSummary({ from: '2026-12-01', to: '2026-12-31' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/cmv/summary', {
      params: { from: '2026-12-01', to: '2026-12-31' },
    });
    expect(result.current.data).toEqual(summary);
  });

  it('busca resumo por data única', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: {} });
    const { result } = renderHook(
      () => useCmvSummary({ date: '2026-12-01' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/cmv/summary', {
      params: { date: '2026-12-01' },
    });
  });

  it('fica desabilitado sem parâmetros válidos', () => {
    renderHook(() => useCmvSummary({}), { wrapper });
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('useCmvDaily', () => {
  it('busca visão diária com from, to e groupBy', async () => {
    const days = [{ date: '2026-12-01' }];
    (api.get as jest.Mock).mockResolvedValueOnce({ data: days });
    const { result } = renderHook(
      () =>
        useCmvDaily({
          from: '2026-12-01',
          to: '2026-12-07',
          groupBy: 'category',
        }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/cmv/daily', {
      params: { from: '2026-12-01', to: '2026-12-07', groupBy: 'category' },
    });
    expect(result.current.data).toEqual(days);
  });

  it('não busca sem intervalo', () => {
    renderHook(
      () => useCmvDaily({ from: '', to: '', groupBy: 'item' }),
      { wrapper },
    );
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('useSalesComposition', () => {
  it('busca composição de vendas no intervalo', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    const { result } = renderHook(
      () => useSalesComposition({ from: '2026-12-01', to: '2026-12-31' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/cmv/sales-composition', {
      params: { from: '2026-12-01', to: '2026-12-31' },
    });
  });
});

describe('useCmvPeriods', () => {
  it('lista períodos com filtros de tipo e status', async () => {
    const periods = [{ id: 'p1' }];
    (api.get as jest.Mock).mockResolvedValueOnce({ data: periods });
    const { result } = renderHook(
      () => useCmvPeriods({ type: 'MONTHLY', status: 'CLOSED' }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/cmv/periods', {
      params: { type: 'MONTHLY', status: 'CLOSED' },
    });
    expect(result.current.data).toEqual(periods);
  });

  it('lista todos os períodos sem filtros', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce({ data: [] });
    const { result } = renderHook(() => useCmvPeriods(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/cmv/periods', { params: {} });
  });
});

describe('useCmvPeriod', () => {
  it('busca detalhe com snapshots', async () => {
    const detail = { id: 'p1', snapshots: [] };
    (api.get as jest.Mock).mockResolvedValueOnce({ data: detail });
    const { result } = renderHook(() => useCmvPeriod('p1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.get).toHaveBeenCalledWith('/cmv/periods/p1');
    expect(result.current.data).toEqual(detail);
  });

  it('fica desabilitado sem id', () => {
    renderHook(() => useCmvPeriod(''), { wrapper });
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('useEnsurePeriod', () => {
  it('cria/garante período via POST e invalida consultas de CMV', async () => {
    const created = { id: 'p1', type: 'MONTHLY', periodKey: '2026-12' };
    (api.post as jest.Mock).mockResolvedValueOnce({ data: created });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useEnsurePeriod(), {
      wrapper: makeWrapper(qc),
    });

    await expect(
      result.current.mutateAsync({ type: 'MONTHLY', date: '2026-12-01' }),
    ).resolves.toEqual(created);
    expect(api.post).toHaveBeenCalledWith('/cmv/periods/ensure', {
      type: 'MONTHLY',
      date: '2026-12-01',
    });
    expectCmvInvalidations(invalidate);
  });

  it('propaga erro sem invalidar', async () => {
    const error = {
      response: { status: 400, data: { message: 'Data inválida' } },
    };
    (api.post as jest.Mock).mockRejectedValueOnce(error);
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useEnsurePeriod(), {
      wrapper: makeWrapper(qc),
    });
    await expect(
      result.current.mutateAsync({ type: 'WEEKLY', date: 'x' }),
    ).rejects.toBe(error);
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('usePreviewPeriod', () => {
  it('solicita prévia via POST /preview', async () => {
    const preview = { period: { id: 'p1' }, coverage: {}, blockers: {} };
    (api.post as jest.Mock).mockResolvedValueOnce({ data: preview });
    const { result } = renderHook(() => usePreviewPeriod(), { wrapper });
    await expect(result.current.mutateAsync('p1')).resolves.toEqual(preview);
    expect(api.post).toHaveBeenCalledWith('/cmv/periods/p1/preview');
  });

  it('propaga erro da prévia', async () => {
    const error = {
      response: { status: 404, data: { message: 'Período CMV não encontrado' } },
    };
    (api.post as jest.Mock).mockRejectedValueOnce(error);
    const { result } = renderHook(() => usePreviewPeriod(), { wrapper });
    await expect(result.current.mutateAsync('p1')).rejects.toBe(error);
  });
});

describe('useClosePeriod', () => {
  it('fecha período enviando openingZero quando marcado e invalida tudo', async () => {
    const closed = { id: 'p1', status: 'CLOSED' };
    (api.post as jest.Mock).mockResolvedValueOnce({ data: closed });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useClosePeriod(), {
      wrapper: makeWrapper(qc),
    });

    await expect(
      result.current.mutateAsync({ id: 'p1', openingZero: true }),
    ).resolves.toEqual(closed);
    expect(api.post).toHaveBeenCalledWith('/cmv/periods/p1/close', {
      openingZero: true,
    });
    expectCmvInvalidations(invalidate);
  });

  it('fecha período sem openingZero enviando corpo vazio', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: { id: 'p1' } });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useClosePeriod(), {
      wrapper: makeWrapper(qc),
    });
    await result.current.mutateAsync({ id: 'p1' });
    expect(api.post).toHaveBeenCalledWith('/cmv/periods/p1/close', {});
    expectCmvInvalidations(invalidate);
  });

  it('propaga 409 de cobertura/ período já fechado sem invalidar', async () => {
    const conflict = {
      response: {
        status: 409,
        data: { message: 'Cobertura incompleta: contagem validada ausente para Leite' },
      },
    };
    (api.post as jest.Mock).mockRejectedValueOnce(conflict);
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useClosePeriod(), {
      wrapper: makeWrapper(qc),
    });
    await expect(
      result.current.mutateAsync({ id: 'p1', openingZero: false }),
    ).rejects.toBe(conflict);
    expect(api.post).toHaveBeenCalledWith('/cmv/periods/p1/close', {});
    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('useReopenPeriod', () => {
  it('reabre período com motivo via POST e invalida tudo', async () => {
    const reopened = { id: 'p1', status: 'REOPENED' };
    (api.post as jest.Mock).mockResolvedValueOnce({ data: reopened });
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useReopenPeriod(), {
      wrapper: makeWrapper(qc),
    });

    await expect(
      result.current.mutateAsync({ id: 'p1', reason: 'Erro na contagem' }),
    ).resolves.toEqual(reopened);
    expect(api.post).toHaveBeenCalledWith('/cmv/periods/p1/reopen', {
      reason: 'Erro na contagem',
    });
    expectCmvInvalidations(invalidate);
  });

  it('propaga 409 quando período não está fechado', async () => {
    const conflict = {
      response: {
        status: 409,
        data: { message: 'Somente períodos fechados podem ser reabertos' },
      },
    };
    (api.post as jest.Mock).mockRejectedValueOnce(conflict);
    const qc = makeClient();
    const invalidate = jest.spyOn(qc, 'invalidateQueries');
    const { result } = renderHook(() => useReopenPeriod(), {
      wrapper: makeWrapper(qc),
    });
    await expect(
      result.current.mutateAsync({ id: 'p1', reason: 'Motivo' }),
    ).rejects.toBe(conflict);
    expect(invalidate).not.toHaveBeenCalled();
  });
});
