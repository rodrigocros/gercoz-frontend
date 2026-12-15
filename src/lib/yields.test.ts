import type { YieldCatalogFactor } from '@/types/yields';
import {
  catalogFactorToFormValues,
  factorAppliesToBase,
  factorSourceLabel,
  formatFactorValue,
  toCatalogFactorInput,
} from './yields';

const factor: YieldCatalogFactor = {
  id: 'UFCG-128',
  category: { id: 'cat-1', name: 'Aves' },
  food: { id: 'food-1', name: 'Coxa de frango' },
  descricaoOriginal: 'Coxa de frango assada',
  method: { id: 'met-1', name: 'Assada' },
  metodoOriginal: 'Assada em forno',
  presentation: { id: 'pres-1', name: 'Conforme estudo' },
  factorType: { id: 'type-1', name: 'FCy publicado (PC/PL)' },
  fator: 0.63,
  rendimentoPercentual: 63,
  fatorComResiduos: null,
  sampleSize: 4,
  incerteza: 'DP ± 0,01',
  minFactor: 0.6,
  maxFactor: 0.66,
  tempCentroEstudoC: '180',
  denominator: { id: 'den-1', name: 'Peso cru limpo' },
  numerator: { id: 'num-1', name: 'Peso após cocção' },
  source: { id: 'src-1', name: 'Pereira (2017), UFCG', url: 'https://example.com' },
  localizador: 'Tabelas 1, 2 e 4',
  status: { id: 'st-1', name: 'Referência bibliográfica; validar' },
  observacao: 'Valor central do estudo.',
  isManual: false,
  createdAt: '2026-12-15T00:00:00.000Z',
};

describe('formatação', () => {
  it('formata valor de fator com até 4 casas', () => {
    expect(formatFactorValue(1.1)).toBe('1,1');
    expect(formatFactorValue(null)).toBe('—');
    expect(formatFactorValue(1.2)).toBe('1,2');
  });

  it('mapeia origem do fator para rótulo', () => {
    expect(factorSourceLabel('FACTOR')).toBe('Fator do catálogo');
    expect(factorSourceLabel('MANUAL')).toBe('Manual');
    expect(factorSourceLabel('MIXED')).toBe('Misto');
    expect(factorSourceLabel(null)).toBe('—');
    expect(factorSourceLabel(undefined)).toBe('—');
  });
});

describe('factorAppliesToBase', () => {
  it('FC aplica-se a PL/PC e FCo somente a PC', () => {
    expect(factorAppliesToBase('PB', 'FC')).toBe(false);
    expect(factorAppliesToBase('PL', 'FC')).toBe(true);
    expect(factorAppliesToBase('PC', 'FC')).toBe(true);
    expect(factorAppliesToBase('PB', 'FCO')).toBe(false);
    expect(factorAppliesToBase('PL', 'FCO')).toBe(false);
    expect(factorAppliesToBase('PC', 'FCO')).toBe(true);
  });
});

describe('catalogFactorToFormValues / toCatalogFactorInput', () => {
  it('faz round-trip dos valores do catálogo', () => {
    const values = catalogFactorToFormValues(factor);
    expect(values.food).toBe('Coxa de frango');
    expect(values.fator).toBe('0,63');
    expect(values.sampleSize).toBe('4');
    expect(values.fonte).toBe('Pereira (2017), UFCG');

    const input = toCatalogFactorInput(values);
    expect(input).toEqual(
      expect.objectContaining({
        category: 'Aves',
        food: 'Coxa de frango',
        method: 'Assada',
        factorType: 'FCy publicado (PC/PL)',
        fator: 0.63,
        rendimentoPercentual: 63,
        sampleSize: 4,
        baseDenominador: 'Peso cru limpo',
        baseNumerador: 'Peso após cocção',
        fonte: 'Pereira (2017), UFCG',
        url: 'https://example.com',
      }),
    );
  });

  it('omite campos opcionais vazios', () => {
    const input = toCatalogFactorInput({
      category: 'Aves',
      food: 'Coxa',
      descricaoOriginal: '',
      method: 'Assada',
      metodoOriginal: '',
      presentation: '',
      factorType: 'FCy publicado (PC/PL)',
      fator: '0,63',
      rendimentoPercentual: '',
      fatorComResiduos: '',
      sampleSize: '',
      incerteza: '',
      minFactor: '',
      maxFactor: '',
      tempCentroEstudoC: '',
      baseDenominador: 'Peso cru limpo',
      baseNumerador: 'Peso após cocção',
      fonte: 'Manual',
      url: '',
      localizador: '',
      status: '',
      observacao: '',
    });

    expect(input.descricaoOriginal).toBeUndefined();
    expect(input.presentation).toBeUndefined();
    expect(input.rendimentoPercentual).toBeUndefined();
    expect(input.sampleSize).toBeUndefined();
    expect(input.url).toBeUndefined();
    expect(input.fator).toBe(0.63);
  });

  it('rejeita fator vazio, inválido ou não positivo', () => {
    const base = catalogFactorToFormValues(factor);
    expect(() => toCatalogFactorInput({ ...base, fator: '' })).toThrow(
      'Valor do fator inválido',
    );
    expect(() => toCatalogFactorInput({ ...base, fator: 'abc' })).toThrow(
      'Valor do fator inválido',
    );
    expect(() => toCatalogFactorInput({ ...base, fator: '0' })).toThrow(
      'Valor do fator inválido',
    );
  });
});
