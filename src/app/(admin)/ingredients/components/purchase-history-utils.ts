import { format } from 'date-fns';
import type { Purchase } from '@/hooks/use-purchases';
import { NO_SUPPLIER_LABEL } from './price-history-utils';

export interface SupplierTotal {
  name: string;
  total: number;
}

export interface PivotRow {
  label: string;
  ts: number;
  [supplier: string]: number | string;
}

export function filterPurchases(
  purchases: Purchase[],
  year?: number,
  month?: number,
): Purchase[] {
  return purchases.filter((p) => {
    const date = new Date(p.purchasedAt);
    if (year !== undefined && date.getFullYear() !== year) return false;
    if (month !== undefined && date.getMonth() !== month) return false;
    return true;
  });
}

export function monthlySpend(
  purchases: Purchase[],
): { label: string; total: number }[] {
  const byMonth = new Map<string, { label: string; total: number; ts: number }>();

  for (const p of purchases) {
    const date = new Date(p.purchasedAt);
    const label = format(date, 'MM/yyyy');
    const existing = byMonth.get(label);

    if (existing) {
      existing.total += p.totalValue;
    } else {
      byMonth.set(label, { label, total: p.totalValue, ts: date.getTime() });
    }
  }

  return Array.from(byMonth.values())
    .sort((a, b) => a.ts - b.ts)
    .map(({ label, total }) => ({ label, total }));
}

export function spendBySupplier(purchases: Purchase[]): SupplierTotal[] {
  const totals = new Map<string, number>();

  for (const p of purchases) {
    const name = p.supplier?.name ?? NO_SUPPLIER_LABEL;
    totals.set(name, (totals.get(name) ?? 0) + p.totalValue);
  }

  return Array.from(totals.entries())
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total);
}

export function unitPriceBySupplier(purchases: Purchase[]): PivotRow[] {
  const byTs = new Map<number, PivotRow>();

  for (const p of purchases) {
    const date = new Date(p.purchasedAt);
    const ts = date.getTime();

    if (!byTs.has(ts)) {
      byTs.set(ts, { label: format(date, 'dd/MM/yy'), ts });
    }

    const row = byTs.get(ts)!;
    const name = p.supplier?.name ?? NO_SUPPLIER_LABEL;
    row[name] = p.unitPrice;
  }

  return Array.from(byTs.values()).sort((a, b) => a.ts - b.ts);
}

export function purchaseSummary(
  purchases: Purchase[],
): { total: number; count: number; average: number } {
  const count = purchases.length;
  const total = purchases.reduce((sum, p) => sum + p.totalValue, 0);
  const average = count > 0 ? total / count : 0;

  return { total, count, average };
}
