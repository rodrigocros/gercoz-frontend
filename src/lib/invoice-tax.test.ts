import {
  componentDraftValue,
  emptyTaxDetailDraft,
  hasAnyTaxDetail,
  hasDetailedOutsideTax,
  outsideTaxesFromDetails,
  taxDetailDraftToInput,
} from './invoice-tax';
import type { TaxDetailDraft } from './invoice-tax';

const draftWith = (
  overrides: Partial<TaxDetailDraft['components']> = {},
  extra: Partial<TaxDetailDraft> = {},
): TaxDetailDraft => {
  const base = emptyTaxDetailDraft();
  return {
    ...base,
    ...extra,
    components: { ...base.components, ...overrides },
  };
};

describe('componentDraftValue', () => {
  it('retorna o valor informado', () => {
    expect(
      componentDraftValue({ cst: '', base: '', rate: '', value: '18,50' }),
    ).toBe(18.5);
  });

  it('calcula base × alíquota quando o valor está vazio', () => {
    expect(
      componentDraftValue({ cst: '', base: '100', rate: '18', value: '' }),
    ).toBe(18);
  });

  it('retorna undefined quando não há valor nem base/alíquota', () => {
    expect(
      componentDraftValue({ cst: '00', base: '', rate: '', value: '' }),
    ).toBeUndefined();
    expect(
      componentDraftValue({ cst: '', base: '100', rate: '', value: '' }),
    ).toBeUndefined();
  });
});

describe('outsideTaxesFromDetails', () => {
  it('soma IPI, ST e IS e ignora tributos por dentro e reforma', () => {
    const draft = draftWith({
      icms: { cst: '', base: '100', rate: '18', value: '' },
      pis: { cst: '', base: '', rate: '', value: '3' },
      cofins: { cst: '', base: '', rate: '', value: '4' },
      ibs: { cst: '', base: '', rate: '', value: '6' },
      cbs: { cst: '', base: '', rate: '', value: '7' },
      ipi: { cst: '', base: '', rate: '', value: '5' },
      st: { cst: '', base: '100', rate: '5', value: '' },
      is: { cst: '', base: '', rate: '', value: '2' },
    });

    expect(outsideTaxesFromDetails([draft])).toBe(12);
  });

  it('ignora drafts vazios e indefinidos', () => {
    expect(outsideTaxesFromDetails([undefined, emptyTaxDetailDraft()])).toBe(0);
  });
});

describe('hasDetailedOutsideTax', () => {
  it('é verdadeiro apenas quando IPI, ST ou IS tem algum campo', () => {
    expect(
      hasDetailedOutsideTax([
        draftWith({
          icms: { cst: '00', base: '100', rate: '18', value: '18' },
          ibs: { cst: '', base: '', rate: '', value: '1' },
          cbs: { cst: '', base: '', rate: '', value: '1' },
        }),
      ]),
    ).toBe(false);
    expect(
      hasDetailedOutsideTax([
        draftWith({ ipi: { cst: '50', base: '', rate: '', value: '' } }),
      ]),
    ).toBe(true);
    expect(
      hasDetailedOutsideTax([
        draftWith({ is: { cst: '', base: '', rate: '', value: '2' } }),
      ]),
    ).toBe(true);
  });
});

describe('hasAnyTaxDetail', () => {
  it('detecta ncm/cfop ou qualquer campo de componente', () => {
    expect(hasAnyTaxDetail(emptyTaxDetailDraft())).toBe(false);
    expect(
      hasAnyTaxDetail(draftWith({}, { ncm: '12345678' })),
    ).toBe(true);
    expect(
      hasAnyTaxDetail(
        draftWith({ st: { cst: '', base: '', rate: '', value: '' } }),
      ),
    ).toBe(false);
    expect(
      hasAnyTaxDetail(
        draftWith({ st: { cst: '10', base: '', rate: '', value: '' } }),
      ),
    ).toBe(true);
  });
});

describe('taxDetailDraftToInput', () => {
  it('devolve undefined quando nada está preenchido', () => {
    expect(taxDetailDraftToInput(emptyTaxDetailDraft())).toBeUndefined();
  });

  it('omite campos vazios e converte números', () => {
    const draft = draftWith(
      {
        icms: { cst: '00', base: '100', rate: '18', value: '' },
        ipi: { cst: '', base: '', rate: '', value: '5,5' },
      },
      { ncm: '12345678', cfop: '5102' },
    );

    expect(taxDetailDraftToInput(draft)).toEqual({
      ncm: '12345678',
      cfop: '5102',
      icms: { cst: '00', base: 100, rate: 18, value: 18 },
      ipi: { value: 5.5 },
    });
  });

  it('mantém apenas cst quando outros campos estão vazios', () => {
    expect(
      taxDetailDraftToInput(
        draftWith({ cofins: { cst: '01', base: '', rate: '', value: '' } }),
      ),
    ).toEqual({ cofins: { cst: '01' } });
  });
});
