import { format } from 'date-fns';
import {
  filterPurchases,
  monthlySpend,
  spendBySupplier,
  unitPriceBySupplier,
  purchaseSummary,
} from './purchase-history-utils';
import type { Purchase } from '@/hooks/use-purchases';

const iso = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m, d, 12, 0, 0)).toISOString();

function mk(opts: {
  id: string;
  y: number;
  m: number;
  d: number;
  supplier?: string | null;
  totalValue: number;
  unitPrice?: number;
}): Purchase {
  const purchasedAt = iso(opts.y, opts.m, opts.d);
  return {
    id: opts.id,
    ingredientId: 'ing-1',
    supplierId: 'sup',
    supplier: opts.supplier ? { id: opts.supplier, name: opts.supplier } : null,
    quantity: 10,
    unit: 'KG',
    unitPrice: opts.unitPrice ?? 0,
    totalValue: opts.totalValue,
    purchasedAt,
    source: 'MANUAL',
    notes: null,
    createdAt: purchasedAt,
  };
}

describe('monthlySpend', () => {
  it('soma gasto por mês/ano em ordem cronológica', () => {
    const purchases = [
      mk({ id: '1', y: 2024, m: 0, d: 15, totalValue: 100 }),
      mk({ id: '2', y: 2024, m: 0, d: 20, totalValue: 50 }),
      mk({ id: '3', y: 2024, m: 1, d: 10, totalValue: 30 }),
      mk({ id: '4', y: 2023, m: 0, d: 5, totalValue: 20 }),
    ];

    const result = monthlySpend(purchases);

    expect(result).toEqual([
      { label: format(new Date(iso(2023, 0, 5)), 'MM/yyyy'), total: 20 },
      { label: format(new Date(iso(2024, 0, 15)), 'MM/yyyy'), total: 150 },
      { label: format(new Date(iso(2024, 1, 10)), 'MM/yyyy'), total: 30 },
    ]);
  });
});

describe('spendBySupplier', () => {
  it('agrupa gasto por fornecedor em ordem decrescente', () => {
    const purchases = [
      mk({ id: '1', y: 2024, m: 0, d: 15, supplier: 'A', totalValue: 100 }),
      mk({ id: '2', y: 2024, m: 0, d: 20, supplier: 'B', totalValue: 50 }),
      mk({ id: '3', y: 2024, m: 1, d: 10, supplier: 'A', totalValue: 30 }),
    ];

    expect(spendBySupplier(purchases)).toEqual([
      { name: 'A', total: 130 },
      { name: 'B', total: 50 },
    ]);
  });

  it('usa "Sem fornecedor" quando ausente', () => {
    const purchases = [
      mk({ id: '1', y: 2024, m: 0, d: 15, supplier: null, totalValue: 40 }),
    ];

    expect(spendBySupplier(purchases)).toEqual([
      { name: 'Sem fornecedor', total: 40 },
    ]);
  });
});

describe('purchaseSummary', () => {
  it('resume total, quantidade e ticket médio', () => {
    const purchases = [
      mk({ id: '1', y: 2024, m: 0, d: 15, totalValue: 100 }),
      mk({ id: '2', y: 2024, m: 0, d: 20, totalValue: 50 }),
      mk({ id: '3', y: 2024, m: 1, d: 10, totalValue: 30 }),
    ];

    expect(purchaseSummary(purchases)).toEqual({
      total: 180,
      count: 3,
      average: 60,
    });
  });

  it('retorna zeros sem NaN para lista vazia', () => {
    expect(purchaseSummary([])).toEqual({ total: 0, count: 0, average: 0 });
  });
});

describe('filterPurchases', () => {
  const purchases = [
    mk({ id: '1', y: 2024, m: 0, d: 15, totalValue: 10 }),
    mk({ id: '2', y: 2024, m: 1, d: 20, totalValue: 20 }),
    mk({ id: '3', y: 2023, m: 0, d: 15, totalValue: 30 }),
  ];

  it('filtra por ano e mês (mês 0-based na entrada)', () => {
    expect(filterPurchases(purchases, 2024, 0)).toHaveLength(1);
    expect(filterPurchases(purchases, 2024, 0)[0].id).toBe('1');
    expect(filterPurchases(purchases, 2024, 1)).toHaveLength(1);
    expect(filterPurchases(purchases, 2024, 1)[0].id).toBe('2');
  });

  it('ignora compras fora do período', () => {
    expect(filterPurchases(purchases, 2024)).toHaveLength(2);
    expect(filterPurchases(purchases, 2023)).toHaveLength(1);
    expect(filterPurchases(purchases)).toHaveLength(3);
    expect(filterPurchases(purchases, 2022, 0)).toHaveLength(0);
  });
});

describe('unitPriceBySupplier', () => {
  it('gera uma série de preço unitário por fornecedor', () => {
    const purchases = [
      mk({ id: '1', y: 2024, m: 0, d: 15, supplier: 'Fornecedor A', totalValue: 100, unitPrice: 10 }),
      mk({ id: '2', y: 2024, m: 1, d: 20, supplier: null, totalValue: 50, unitPrice: 5 }),
      mk({ id: '3', y: 2024, m: 2, d: 5, supplier: 'Fornecedor A', totalValue: 150, unitPrice: 15 }),
    ];

    const result = unitPriceBySupplier(purchases);
    const ts0 = new Date(iso(2024, 0, 15)).getTime();
    const ts1 = new Date(iso(2024, 1, 20)).getTime();
    const ts2 = new Date(iso(2024, 2, 5)).getTime();

    expect(result).toHaveLength(3);
    expect(result.map((r) => r.ts)).toEqual([ts0, ts1, ts2]);
    expect(result[0]['Fornecedor A']).toBe(10);
    expect(result[1]['Sem fornecedor']).toBe(5);
    expect(result[2]['Fornecedor A']).toBe(15);
    expect(result[0].label).toBe(format(new Date(ts0), 'dd/MM/yy'));
  });
});
