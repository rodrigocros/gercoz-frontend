import { parseDecimal, round2 } from '@/lib/number';

export type TaxComponentKey =
  | 'icms'
  | 'ipi'
  | 'pis'
  | 'cofins'
  | 'st'
  | 'ibs'
  | 'cbs'
  | 'is';

export interface TaxComponentDraft {
  cst: string;
  base: string;
  rate: string;
  value: string;
}

export interface TaxDetailDraft {
  ncm: string;
  cfop: string;
  components: Record<TaxComponentKey, TaxComponentDraft>;
}

export interface TaxComponentInput {
  cst?: string;
  base?: number;
  rate?: number;
  value?: number;
}

export interface PurchaseItemTaxDetailInput {
  ncm?: string;
  cfop?: string;
  icms?: TaxComponentInput;
  ipi?: TaxComponentInput;
  pis?: TaxComponentInput;
  cofins?: TaxComponentInput;
  st?: TaxComponentInput;
  ibs?: TaxComponentInput;
  cbs?: TaxComponentInput;
  is?: TaxComponentInput;
}

export const TAX_FIELDS: Array<{
  key: TaxComponentKey;
  label: string;
  group: 'porDentro' | 'porFora' | 'reforma';
  outside: boolean;
}> = [
  { key: 'icms', label: 'ICMS', group: 'porDentro', outside: false },
  { key: 'pis', label: 'PIS', group: 'porDentro', outside: false },
  { key: 'cofins', label: 'COFINS', group: 'porDentro', outside: false },
  { key: 'ipi', label: 'IPI', group: 'porFora', outside: true },
  { key: 'st', label: 'ST', group: 'porFora', outside: true },
  { key: 'ibs', label: 'IBS', group: 'reforma', outside: false },
  { key: 'cbs', label: 'CBS', group: 'reforma', outside: false },
  { key: 'is', label: 'Imposto Seletivo', group: 'reforma', outside: true },
];

export const OUTSIDE_TAX_KEYS: TaxComponentKey[] = ['ipi', 'st', 'is'];

const emptyComponent = (): TaxComponentDraft => ({
  cst: '',
  base: '',
  rate: '',
  value: '',
});

export function emptyTaxDetailDraft(): TaxDetailDraft {
  return {
    ncm: '',
    cfop: '',
    components: {
      icms: emptyComponent(),
      ipi: emptyComponent(),
      pis: emptyComponent(),
      cofins: emptyComponent(),
      st: emptyComponent(),
      ibs: emptyComponent(),
      cbs: emptyComponent(),
      is: emptyComponent(),
    },
  };
}

export function componentDraftValue(
  c: TaxComponentDraft,
): number | undefined {
  if (c.value.trim() !== '') {
    return parseDecimal(c.value);
  }
  const base = parseDecimal(c.base);
  const rate = parseDecimal(c.rate);
  if (base !== undefined && rate !== undefined) {
    return round2((base * rate) / 100);
  }
  return undefined;
}

const componentHasAny = (c: TaxComponentDraft): boolean =>
  [c.cst, c.base, c.rate, c.value].some((field) => field.trim() !== '');

export function hasAnyTaxDetail(d: TaxDetailDraft): boolean {
  if (d.ncm.trim() || d.cfop.trim()) return true;
  return (Object.keys(d.components) as TaxComponentKey[]).some((key) =>
    componentHasAny(d.components[key]),
  );
}

export function hasDetailedOutsideTax(
  details: Array<TaxDetailDraft | undefined>,
): boolean {
  return details.some(
    (draft) =>
      !!draft &&
      OUTSIDE_TAX_KEYS.some((key) => componentHasAny(draft.components[key])),
  );
}

export function outsideTaxesFromDetails(
  details: Array<TaxDetailDraft | undefined>,
): number {
  let total = 0;
  for (const draft of details) {
    if (!draft) continue;
    for (const key of OUTSIDE_TAX_KEYS) {
      total += componentDraftValue(draft.components[key]) ?? 0;
    }
  }
  return round2(total);
}

export function taxDetailDraftToInput(
  d: TaxDetailDraft,
): PurchaseItemTaxDetailInput | undefined {
  if (!hasAnyTaxDetail(d)) return undefined;

  const result: PurchaseItemTaxDetailInput = {};
  const ncm = d.ncm.trim();
  const cfop = d.cfop.trim();
  if (ncm) result.ncm = ncm;
  if (cfop) result.cfop = cfop;

  for (const field of TAX_FIELDS) {
    const component = d.components[field.key];
    if (!componentHasAny(component)) continue;
    const input: TaxComponentInput = {};
    const cst = component.cst.trim();
    if (cst) input.cst = cst;
    const base = parseDecimal(component.base);
    if (base !== undefined) input.base = base;
    const rate = parseDecimal(component.rate);
    if (rate !== undefined) input.rate = rate;
    const value = componentDraftValue(component);
    if (value !== undefined) input.value = value;
    if (Object.keys(input).length > 0) {
      result[field.key] = input;
    }
  }

  return result;
}
