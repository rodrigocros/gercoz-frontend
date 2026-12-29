import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactNode } from 'react';
import { useRevisionTotals, useSheetTotals } from './use-sheet-totals';
import { api } from '@/lib/api';
import type { SheetTotals } from '@/types/technical-sheet';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

const totals = (costTotal: number): SheetTotals => ({
  targetUseful: 3.6, usefulWeight: 3.6, scale: 1, yieldMode: 'FORMULATION',
  yieldWeight: 3.6, yieldUnit: 'KG', standardPortion: 150, portionUnit: 'G',
  plannedPortions: 24, leftover: 0, leftoverValue: 0,
  costTotal, costComplete: true, costPerKgUseful: costTotal / 3.6,
  costAssignedToPortions: costTotal, costPerPortion: 3,
  packagingCost: 0, otherCosts: 0, purchaseNeeds: [], missingPrices: [], items: [],
});

const payloadA = { plannedPortions: 24 };
const payloadB = { plannedPortions: 25 };

describe('useRevisionTotals', () => {
  it('calcula a revisão persistida por revisionId', async () => {
    (api.post as jest.Mock).mockResolvedValueOnce({ data: totals(72) });
    const { result } = renderHook(() => useRevisionTotals('s1', 'r1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(api.post).toHaveBeenCalledWith('/technical-sheets/calculate', { revisionId: 'r1' });
    expect(result.current.data?.costTotal).toBe(72);
  });
});

describe('useSheetTotals', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it('espera 400ms e junta edições rápidas numa única chamada', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: totals(75) });
    const { rerender } = renderHook(({ payload }) => useSheetTotals(payload), {
      wrapper, initialProps: { payload: payloadA },
    });
    await act(async () => { jest.advanceTimersByTime(300); });
    rerender({ payload: payloadB });
    expect(api.post).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(400); });
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith(
      '/technical-sheets/calculate',
      { revision: payloadB },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it('descarta resposta que chega fora de ordem', async () => {
    let resolveA: (v: unknown) => void = () => {};
    let resolveB: (v: unknown) => void = () => {};
    (api.post as jest.Mock)
      .mockImplementationOnce(() => new Promise((r) => { resolveA = r; }))
      .mockImplementationOnce(() => new Promise((r) => { resolveB = r; }));

    const { result, rerender } = renderHook(({ payload }) => useSheetTotals(payload), {
      wrapper, initialProps: { payload: payloadA },
    });
    await act(async () => { jest.advanceTimersByTime(400); });
    rerender({ payload: payloadB });
    await act(async () => { jest.advanceTimersByTime(400); });

    await act(async () => { resolveB({ data: totals(75) }); });
    expect(result.current.totals?.costTotal).toBe(75);

    await act(async () => { resolveA({ data: totals(72) }); });
    expect(result.current.totals?.costTotal).toBe(75);
  });

  it('mostra a mensagem do 400 e mantém os totais anteriores', async () => {
    (api.post as jest.Mock)
      .mockResolvedValueOnce({ data: totals(72) })
      .mockRejectedValueOnce({ response: { data: { message: 'Unidades incompatíveis' } } });
    const { result, rerender } = renderHook(({ payload }) => useSheetTotals(payload), {
      wrapper, initialProps: { payload: payloadA },
    });
    await act(async () => { jest.advanceTimersByTime(400); });
    rerender({ payload: payloadB });
    await act(async () => { jest.advanceTimersByTime(400); });

    expect(result.current.error).toBe('Unidades incompatíveis');
    expect(result.current.totals?.costTotal).toBe(72);
  });

  it('não mantém o spinner preso quando o payload vira null', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: totals(72) });
    const { result, rerender } = renderHook(({ payload }) => useSheetTotals(payload), {
      wrapper, initialProps: { payload: payloadA as typeof payloadA | null },
    });
    await act(async () => { jest.advanceTimersByTime(400); });
    expect(result.current.totals?.costTotal).toBe(72);

    // New payload starts a debounced calculation (spinner turns on)...
    rerender({ payload: payloadB });
    expect(result.current.isCalculating).toBe(true);

    // ...but clearing the payload before the timer fires must cancel the spinner.
    rerender({ payload: null });
    expect(result.current.isCalculating).toBe(false);
    expect(result.current.totals?.costTotal).toBe(72);
  });

  it('envia allocationMethod e outputs no preview de cálculo', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: totals(72) });
    const payload = {
      allocationMethod: 'PREDEFINED_PERCENTAGE' as const,
      outputs: [
        {
          itemId: 'prod-1',
          plannedQuantity: 1,
          unit: 'KG' as const,
          isPrimary: true,
          isByproduct: false,
          specificUnitCost: 0,
          allocationValue: 100,
          sortOrder: 0,
        },
      ],
    };
    const { result } = renderHook(() => useSheetTotals(payload), { wrapper });
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(api.post).toHaveBeenCalledWith(
      '/technical-sheets/calculate',
      { revision: payload },
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(result.current.totals?.costTotal).toBe(72);
  });
});
