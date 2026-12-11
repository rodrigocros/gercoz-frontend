import { format } from 'date-fns';
import {
  filterPriceHistory,
  pivotBySupplier,
  PRICE_COLORS,
  type PriceHistoryPoint,
} from './price-history-utils';

const iso = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m, d, 12, 0, 0)).toISOString();

describe('filterPriceHistory', () => {
  const history: PriceHistoryPoint[] = [
    { price: 10, changedAt: iso(2024, 0, 15), supplier: { name: 'A' } },
    { price: 20, changedAt: iso(2024, 1, 20), supplier: { name: 'B' } },
    { price: 30, changedAt: iso(2023, 0, 15), supplier: null },
  ];

  it('filtra por ano e mês (mês 0-based na entrada)', () => {
    expect(filterPriceHistory(history, 2024, 0)).toHaveLength(1);
    expect(filterPriceHistory(history, 2024, 0)[0].price).toBe(10);

    expect(filterPriceHistory(history, 2024, 1)).toHaveLength(1);
    expect(filterPriceHistory(history, 2024, 1)[0].price).toBe(20);
  });

  it('ignora pontos fora do período', () => {
    expect(filterPriceHistory(history, 2024)).toHaveLength(2);
    expect(filterPriceHistory(history, 2023)).toHaveLength(1);
    expect(filterPriceHistory(history)).toHaveLength(3);
    expect(filterPriceHistory(history, 2022, 0)).toHaveLength(0);
  });

  it('aceita apenas ano ou apenas mês', () => {
    // janeiro (mês 0) em qualquer ano: 2024 e 2023
    expect(filterPriceHistory(history, undefined, 0)).toHaveLength(2);
  });
});

describe('pivotBySupplier', () => {
  it('agrupa em uma série por fornecedor, usando "Sem fornecedor" quando ausente', () => {
    const history: PriceHistoryPoint[] = [
      { price: 10, changedAt: iso(2024, 0, 15), supplier: { name: 'Fornecedor A' } },
      { price: 20, changedAt: iso(2024, 1, 20), supplier: null },
      { price: 15, changedAt: iso(2024, 2, 5), supplier: { name: 'Fornecedor A' } },
    ];

    const result = pivotBySupplier(history);
    const ts0 = new Date(iso(2024, 0, 15)).getTime();
    const ts1 = new Date(iso(2024, 1, 20)).getTime();
    const ts2 = new Date(iso(2024, 2, 5)).getTime();

    expect(result).toHaveLength(3);
    expect(result.map((r) => r.ts)).toEqual([ts0, ts1, ts2]);

    expect(result[0]['Fornecedor A']).toBe(10);
    expect(result[1]['Sem fornecedor']).toBe(20);
    expect(result[2]['Fornecedor A']).toBe(15);

    expect(result[0].label).toBe(format(new Date(ts0), 'dd/MM/yy'));
    expect(result[1].label).toBe(format(new Date(ts1), 'dd/MM/yy'));
  });
});

describe('PRICE_COLORS', () => {
  it('exporta uma paleta fixa de cores', () => {
    expect(Array.isArray(PRICE_COLORS)).toBe(true);
    expect(PRICE_COLORS.length).toBeGreaterThanOrEqual(3);
    expect(PRICE_COLORS[0]).toMatch(/^#[0-9a-fA-F]{6}$/);
  });
});
