import { allocateInvoicePreview } from './invoice-allocation';

describe('allocateInvoicePreview', () => {
  it('rateia frete, impostos e desconto proporcionalmente ao valor bruto', () => {
    const result = allocateInvoicePreview(
      [
        { quantity: 2, unitPrice: 10 },
        { quantity: 1, unitPrice: 30 },
      ],
      { freight: 10, taxes: 2, discount: 4 },
    );

    expect(result).not.toBeNull();
    expect(result?.grossTotal).toBe(50);
    expect(result?.adjustmentTotal).toBe(8);
    expect(result?.totalValue).toBe(58);
    expect(result?.items[0]).toMatchObject({
      grossValue: 20,
      allocatedAdjustment: 3.2,
      landedTotal: 23.2,
      landedUnitPrice: 11.6,
    });
    expect(result?.items[1]).toMatchObject({
      grossValue: 30,
      allocatedAdjustment: 4.8,
      landedTotal: 34.8,
      landedUnitPrice: 34.8,
    });
  });

  it('joga o resíduo de centavos no último item e mantém o total da nota', () => {
    const result = allocateInvoicePreview(
      [
        { quantity: 1, unitPrice: 10 },
        { quantity: 1, unitPrice: 10 },
        { quantity: 1, unitPrice: 10 },
      ],
      { freight: 10 },
    );

    expect(result).not.toBeNull();
    const items = result?.items ?? [];
    expect(items[0].allocatedAdjustment).toBe(3.33);
    expect(items[1].allocatedAdjustment).toBe(3.33);
    expect(items[2].allocatedAdjustment).toBe(3.34);
    const landedSum =
      items.reduce((sum, item) => sum + item.landedTotal, 0) ?? 0;
    expect(Number(landedSum.toFixed(2))).toBe(result?.totalValue);
    expect(result?.totalValue).toBe(40);
  });

  it('retorna null para entradas inválidas ou total não positivo', () => {
    expect(allocateInvoicePreview([])).toBeNull();
    expect(
      allocateInvoicePreview([{ quantity: 0, unitPrice: 10 }]),
    ).toBeNull();
    expect(
      allocateInvoicePreview([{ quantity: 1, unitPrice: 10 }], {
        freight: -1,
      }),
    ).toBeNull();
    expect(
      allocateInvoicePreview([{ quantity: 1, unitPrice: 10 }], {
        discount: 10,
      }),
    ).toBeNull();
  });

  it('aceita desconto menor que o valor bruto sem rateio extra', () => {
    const result = allocateInvoicePreview(
      [{ quantity: 2, unitPrice: 5 }],
      { discount: 2 },
    );

    expect(result?.adjustmentTotal).toBe(-2);
    expect(result?.totalValue).toBe(8);
    expect(result?.items[0].landedTotal).toBe(8);
  });
});
