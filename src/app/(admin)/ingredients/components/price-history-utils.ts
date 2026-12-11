import { format } from 'date-fns';

export interface PriceHistoryPoint {
  price: number;
  changedAt: string;
  supplier?: { name: string } | null;
}

export interface PivotRow {
  label: string;
  ts: number;
  [supplier: string]: number | string;
}

export const NO_SUPPLIER_LABEL = 'Sem fornecedor';

export const PRICE_COLORS = [
  '#2563eb',
  '#16a34a',
  '#dc2626',
  '#9333ea',
  '#ea580c',
  '#0891b2',
  '#ca8a04',
  '#db2777',
];

export function filterPriceHistory(
  history: PriceHistoryPoint[],
  year?: number,
  month?: number,
): PriceHistoryPoint[] {
  return history.filter((h) => {
    const date = new Date(h.changedAt);
    if (year !== undefined && date.getFullYear() !== year) return false;
    if (month !== undefined && date.getMonth() !== month) return false;
    return true;
  });
}

export function pivotBySupplier(history: PriceHistoryPoint[]): PivotRow[] {
  const byTs = new Map<number, PivotRow>();

  for (const h of history) {
    const date = new Date(h.changedAt);
    const ts = date.getTime();

    if (!byTs.has(ts)) {
      byTs.set(ts, { label: format(date, 'dd/MM/yy'), ts });
    }

    const row = byTs.get(ts)!;
    const supplier = h.supplier?.name ?? NO_SUPPLIER_LABEL;
    row[supplier] = h.price;
  }

  return Array.from(byTs.values()).sort((a, b) => a.ts - b.ts);
}
