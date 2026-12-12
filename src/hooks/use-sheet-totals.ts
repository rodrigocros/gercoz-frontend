import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { extractApiError } from '@/lib/api-error';
import type { RevisionPayload, SheetTotals } from '@/types/technical-sheet';

export interface SheetTotalsState {
  totals: SheetTotals | null;
  isCalculating: boolean;
  error: string | null;
}

const isCanceled = (error: unknown): boolean => {
  const code = (error as { code?: string } | null | undefined)?.code;
  const name = (error as { name?: string } | null | undefined)?.name;
  return code === 'ERR_CANCELED' || name === 'CanceledError';
};

export const useRevisionTotals = (sheetId: string, revisionId: string) =>
  useQuery<SheetTotals>({
    queryKey: ['technical-sheets', sheetId, 'revisions', revisionId, 'totals'],
    queryFn: () =>
      api
        .post('/technical-sheets/calculate', { revisionId })
        .then((r) => r.data),
    enabled: !!sheetId && !!revisionId,
  });

export const useSheetTotals = (
  payload: RevisionPayload | null,
): SheetTotalsState => {
  const [totals, setTotals] = useState<SheetTotals | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const serialized = payload ? JSON.stringify(payload) : null;

  useEffect(() => {
    if (!serialized) {
      // No payload to calculate: invalidate any in-flight request and clear the
      // transient calculating/error flags so the UI never shows a permanent
      // spinner. Last known totals are intentionally preserved.
      seq.current += 1;
      setIsCalculating(false);
      setError(null);
      return;
    }

    const id = ++seq.current;
    const controller = new AbortController();
    setIsCalculating(true);

    const timer = setTimeout(async () => {
      try {
        const { data } = await api.post(
          '/technical-sheets/calculate',
          { revision: JSON.parse(serialized) as RevisionPayload },
          { signal: controller.signal },
        );
        if (seq.current !== id) return;
        setTotals(data);
        setError(null);
      } catch (err) {
        if (seq.current !== id) return;
        if (isCanceled(err)) return;
        setError(extractApiError(err));
      } finally {
        if (seq.current === id) setIsCalculating(false);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [serialized]);

  return { totals, isCalculating, error };
};
