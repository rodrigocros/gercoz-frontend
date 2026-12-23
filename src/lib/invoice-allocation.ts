export interface DraftAllocationItem {
  quantity: number;
  unitPrice: number;
}

export interface DraftAllocationAdjustments {
  freight?: number;
  discount?: number;
  taxes?: number;
}

export interface AllocatedDraftItem extends DraftAllocationItem {
  grossValue: number;
  allocatedAdjustment: number;
  landedTotal: number;
  landedUnitPrice: number;
}

export interface InvoiceAllocationPreview {
  items: AllocatedDraftItem[];
  grossTotal: number;
  adjustmentTotal: number;
  totalValue: number;
}

const round2 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * Espelha o rateio do backend para prévia na tela: frete + impostos - desconto
 * proporcionais ao valor bruto, com resíduo de centavos no último item.
 */
export function allocateInvoicePreview(
  items: DraftAllocationItem[],
  adjustments: DraftAllocationAdjustments = {},
): InvoiceAllocationPreview | null {
  if (!items.length) return null;

  for (const item of items) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) return null;
    if (!Number.isFinite(item.unitPrice) || item.unitPrice <= 0) return null;
  }

  const freight = adjustments.freight ?? 0;
  const discount = adjustments.discount ?? 0;
  const taxes = adjustments.taxes ?? 0;
  for (const value of [freight, discount, taxes]) {
    if (!Number.isFinite(value) || value < 0) return null;
  }

  const grossValues = items.map((item) =>
    round2(item.quantity * item.unitPrice),
  );
  const grossTotal = round2(
    grossValues.reduce((sum, value) => sum + value, 0),
  );
  const adjustmentTotal = round2(freight + taxes - discount);
  const totalValue = round2(grossTotal + adjustmentTotal);
  if (!(totalValue > 0)) return null;

  let allocatedSoFar = 0;
  const allocated = items.map((item, index) => {
    const grossValue = round2(grossValues[index]);
    const isLast = index === items.length - 1;
    const allocatedAdjustment = isLast
      ? round2(adjustmentTotal - allocatedSoFar)
      : round2(adjustmentTotal * (grossValue / grossTotal));
    allocatedSoFar = round2(allocatedSoFar + allocatedAdjustment);
    const landedTotal = round2(grossValue + allocatedAdjustment);
    if (!(landedTotal > 0)) return null;
    return {
      ...item,
      grossValue,
      allocatedAdjustment,
      landedTotal,
      landedUnitPrice: landedTotal / item.quantity,
    };
  });

  if (allocated.some((item) => item === null)) return null;

  return {
    items: allocated as AllocatedDraftItem[],
    grossTotal,
    adjustmentTotal,
    totalValue,
  };
}
