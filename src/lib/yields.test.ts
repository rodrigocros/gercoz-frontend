import {
  automaticFactorKind,
  FACTOR_KIND_LABELS,
  FACTOR_STATUS_LABELS,
  factorSourceLabel,
  factorStatusVariant,
  factorToFormValues,
  findEligibleFactor,
  formatFactorValue,
  formatFactorWindow,
  toFactorInput,
} from './yields';
import {
  dateInputToEndOfDayIso,
  dateInputToStartOfDayIso,
} from './datetime';
import type { YieldFactor } from '@/types/yields';

const factor = (overrides: Partial<YieldFactor> = {}): YieldFactor => ({
  id: 'f1',
  restaurantId: 'r1',
  ingredientId: 'ing-1',
  kind: 'FC',
  value: 1.2,
  cut: null,
  method: null,
  equipment: null,
  weighingPoint: null,
  source: 'MANUAL',
  sourceRef: null,
  notes: null,
  sampleSize: null,
  validFrom: null,
  validTo: null,
  status: 'APPROVED',
  createdBy: 'u1',
  approvedBy: null,
  approvedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

describe('findEligibleFactor', () => {
  const now = new Date('2026-06-15T12:00:00.000Z');

  it('ignora status não aprovado, outro insumo e fora de vigência', () => {
    const candidates = [
      factor({ id: 'ref', status: 'REFERENCE' }),
      factor({ id: 'measured', status: 'MEASURED' }),
      factor({ id: 'inactive', status: 'INACTIVE' }),
      factor({ id: 'other', ingredientId: 'ing-2' }),
      factor({
        id: 'past',
        validFrom: '2025-01-01T00:00:00.000Z',
        validTo: '2025-12-31T00:00:00.000Z',
      }),
    ];
    expect(
      findEligibleFactor(candidates, { ingredientId: 'ing-1', kind: 'FC', now }),
    ).toBeNull();
  });

  it('escolhe o approvedAt mais recente', () => {
    const older = factor({
      id: 'older',
      approvedAt: '2026-06-01T00:00:00.000Z',
      createdAt: '2026-06-02T00:00:00.000Z',
    });
    const newer = factor({
      id: 'newer',
      approvedAt: '2026-06-10T00:00:00.000Z',
      createdAt: '2026-06-01T00:00:00.000Z',
    });
    const result = findEligibleFactor([older, newer], {
      ingredientId: 'ing-1',
      kind: 'FC',
      now,
    });
    expect(result?.id).toBe('newer');
  });

  it('desempata por createdAt desc quando approvedAt coincide', () => {
    const a = factor({
      id: 'a',
      approvedAt: '2026-06-10T00:00:00.000Z',
      createdAt: '2026-06-01T00:00:00.000Z',
    });
    const b = factor({
      id: 'b',
      approvedAt: '2026-06-10T00:00:00.000Z',
      createdAt: '2026-06-05T00:00:00.000Z',
    });
    const result = findEligibleFactor([a, b], {
      ingredientId: 'ing-1',
      kind: 'FC',
      now,
    });
    expect(result?.id).toBe('b');
  });

  it('aceita validFrom/validTo nulos e rejeita ingredientId nulo', () => {
    const eligible = factor({
      id: 'ok',
      validFrom: null,
      validTo: null,
      approvedAt: '2026-06-01T00:00:00.000Z',
    });
    const nullIngredient = factor({
      id: 'null',
      ingredientId: null,
      approvedAt: '2026-06-01T00:00:00.000Z',
    });
    const result = findEligibleFactor([nullIngredient, eligible], {
      ingredientId: 'ing-1',
      kind: 'FC',
      now,
    });
    expect(result?.id).toBe('ok');
  });

  it('aceita fator vigente dentro da janela', () => {
    const eligible = factor({
      id: 'ok',
      validFrom: '2026-06-01T00:00:00.000Z',
      validTo: '2026-06-30T00:00:00.000Z',
      approvedAt: '2026-06-01T00:00:00.000Z',
    });
    const result = findEligibleFactor([eligible], {
      ingredientId: 'ing-1',
      kind: 'FC',
      now,
    });
    expect(result?.id).toBe('ok');
  });

  it('não muta a entrada', () => {
    const list = [
      factor({ id: 'older', approvedAt: '2026-06-01T00:00:00.000Z' }),
      factor({ id: 'newer', approvedAt: '2026-06-10T00:00:00.000Z' }),
    ];
    const before = list.map((f) => f.id);
    findEligibleFactor(list, { ingredientId: 'ing-1', kind: 'FC', now });
    expect(list.map((f) => f.id)).toEqual(before);
  });
});

describe('automaticFactorKind', () => {
  it('liga a herança automática só para as bases corretas', () => {
    expect(automaticFactorKind('PB', 'FC')).toBe(false);
    expect(automaticFactorKind('PB', 'FCO')).toBe(false);
    expect(automaticFactorKind('PL', 'FC')).toBe(true);
    expect(automaticFactorKind('PL', 'FCO')).toBe(false);
    expect(automaticFactorKind('PC', 'FC')).toBe(true);
    expect(automaticFactorKind('PC', 'FCO')).toBe(true);
  });
});

describe('formatação', () => {
  it('formata valor de fator com até 4 casas', () => {
    expect(formatFactorValue(1.1)).toBe('1,1');
    expect(formatFactorValue(null)).toBe('—');
    expect(formatFactorValue(1.2)).toBe('1,2');
  });

  it('formata a janela de vigência', () => {
    expect(
      formatFactorWindow(
        dateInputToStartOfDayIso('2026-12-12')!,
        dateInputToEndOfDayIso('2026-12-31')!,
      ),
    ).toBe('12/12/2026 – 31/12/2026');
    expect(
      formatFactorWindow(dateInputToStartOfDayIso('2026-12-12')!, null),
    ).toBe('A partir de 12/12/2026');
    expect(
      formatFactorWindow(null, dateInputToEndOfDayIso('2026-12-31')!),
    ).toBe('Até 31/12/2026');
    expect(formatFactorWindow(null, null)).toBe('Sem vigência');
  });

  it('mapeia status para variantes de Badge', () => {
    expect(factorStatusVariant('APPROVED')).toBe('default');
    expect(factorStatusVariant('MEASURED')).toBe('secondary');
    expect(factorStatusVariant('REFERENCE')).toBe('outline');
    expect(factorStatusVariant('INACTIVE')).toBe('outline');
  });

  it('mapeia origem do fator para rótulo', () => {
    expect(factorSourceLabel('FACTOR')).toBe('Fator homologado');
    expect(factorSourceLabel('MANUAL')).toBe('Manual');
    expect(factorSourceLabel('MIXED')).toBe('Misto');
    expect(factorSourceLabel(null)).toBe('—');
    expect(factorSourceLabel(undefined)).toBe('—');
  });

  it('cobre todos os kinds e status com rótulos', () => {
    expect(Object.keys(FACTOR_KIND_LABELS).sort()).toEqual([
      'FC',
      'FCO',
      'GLOBAL',
    ]);
    expect(Object.keys(FACTOR_STATUS_LABELS).sort()).toEqual([
      'APPROVED',
      'INACTIVE',
      'MEASURED',
      'REFERENCE',
    ]);
  });
});

describe('factorToFormValues / toFactorInput', () => {
  const approvedFactor = factor({
    ingredientId: 'ing-1',
    value: 1.25,
    cut: 'Corte X',
    sampleSize: 4,
    source: 'MANUAL',
    validFrom: dateInputToStartOfDayIso('2026-12-12')!,
    validTo: dateInputToEndOfDayIso('2026-12-31')!,
  });

  it('faz round-trip da vigência e exibe value com vírgula', () => {
    const values = factorToFormValues(approvedFactor);
    expect(values.validFrom).toBe('2026-12-12');
    expect(values.validTo).toBe('2026-12-31');
    expect(values.value).toBe('1,25');
    expect(values.ingredientId).toBe('ing-1');
    expect(values.cut).toBe('Corte X');

    const input = toFactorInput(values);
    expect(input.validFrom).toBe(approvedFactor.validFrom);
    expect(input.validTo).toBe(approvedFactor.validTo);
    expect(input.value).toBe(1.25);
  });

  it('omite campos opcionais vazios e parseia value/sampleSize', () => {
    const input = toFactorInput({
      ingredientId: '',
      kind: 'FC',
      value: '1,25',
      cut: '',
      method: '',
      equipment: '',
      weighingPoint: '',
      source: '',
      sourceRef: '',
      sampleSize: '',
      validFrom: '',
      validTo: '',
      notes: '',
    });

    expect(input.ingredientId).toBeUndefined();
    expect(input.sampleSize).toBeUndefined();
    expect(input.value).toBe(1.25);
    expect(input.validFrom).toBeUndefined();
    expect(input.validTo).toBeUndefined();
    expect(input.cut).toBeUndefined();
    expect(input.method).toBeUndefined();
    expect(input.equipment).toBeUndefined();
    expect(input.weighingPoint).toBeUndefined();
    expect(input.source).toBeUndefined();
    expect(input.sourceRef).toBeUndefined();
    expect(input.notes).toBeUndefined();
  });

  it('rejeita value vazio ou inválido', () => {
    const values = {
      ingredientId: 'ing-1',
      kind: 'FC',
      value: '',
      cut: '',
      method: '',
      equipment: '',
      weighingPoint: '',
      source: '',
      sourceRef: '',
      sampleSize: '',
      validFrom: '',
      validTo: '',
      notes: '',
    };

    expect(() => toFactorInput(values)).toThrow('Valor do fator inválido');
    expect(() => toFactorInput({ ...values, value: 'abc' })).toThrow(
      'Valor do fator inválido',
    );
  });
});
