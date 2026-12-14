import type { TechnicalSheetRevision } from '@/types/technical-sheet';
import type { YieldFactor } from '@/types/yields';
import type { DraftItem, DraftState } from './sheet-payload';
import {
  buildRevisionPayload,
  draftFromRevision,
  emptyDraft,
  sheetFactorConflicts,
} from './sheet-payload';

describe('buildRevisionPayload', () => {
  it('converte strings em números e omite campos vazios', () => {
    const draft = {
      ...emptyDraft(),
      yieldWeight: '3,6', plannedPortions: '24', standardPortion: '150',
      packagingCost: '', otherCosts: '0,50',
      items: [{
        kind: 'INGREDIENT' as const, ingredientId: 'ing-1', subrecipeRevisionId: null,
        base: 'PC' as const, quantity: '1,25', unit: 'KG' as const, fc: '1,1', fco: '', notes: '',
      }],
    };
    expect(buildRevisionPayload(draft)).toEqual({
      yieldWeight: 3.6, yieldUnit: 'KG', plannedPortions: 24, standardPortion: 150, portionUnit: 'G',
      leftoverPolicy: 'ALL_TO_PORTIONS', otherCosts: 0.5,
      items: [{ kind: 'INGREDIENT', ingredientId: 'ing-1', base: 'PC', quantity: 1.25, unit: 'KG', fc: 1.1 }],
      steps: [], allergens: [],
    });
  });

  it('envia item de subreceita sem ingredientId', () => {
    const draft = {
      ...emptyDraft(),
      items: [{
        kind: 'SUBRECIPE' as const, ingredientId: null, subrecipeRevisionId: 'r1',
        base: 'PB' as const, quantity: '1', unit: 'KG' as const, fc: '', fco: '', notes: '',
      }],
    };
    expect(buildRevisionPayload(draft).items).toEqual([
      { kind: 'SUBRECIPE', subrecipeRevisionId: 'r1', base: 'PB', quantity: 1, unit: 'KG' },
    ]);
  });

  it('não encaminha campos client-only (rowKey/subrecipeSheetId)', () => {
    const draft = {
      ...emptyDraft(),
      items: [{
        rowKey: 'row-1', kind: 'SUBRECIPE' as const, ingredientId: null,
        subrecipeRevisionId: 'r1', subrecipeSheetId: 's1',
        base: 'PB' as const, quantity: '1', unit: 'KG' as const, fc: '', fco: '', notes: '',
      }],
      steps: [{
        rowKey: 'row-2', procedure: 'Refrigerar', parameter: '', controlPoint: '',
        criterion: '', responsible: '', equipment: '', notes: '',
      }],
      allergens: [{
        rowKey: 'row-3', name: 'Leite', crossContaminationRisk: true, notes: '',
      }],
    };
    expect(buildRevisionPayload(draft)).toEqual({
      yieldUnit: 'KG', portionUnit: 'G', leftoverPolicy: 'ALL_TO_PORTIONS',
      items: [{ kind: 'SUBRECIPE', subrecipeRevisionId: 'r1', base: 'PB', quantity: 1, unit: 'KG' }],
      steps: [{ sortOrder: 0, procedure: 'Refrigerar' }],
      allergens: [{ name: 'Leite', crossContaminationRisk: true }],
    });
  });

  it('omite fc/fco quando a flag de fator herdado está ativa, mesmo com texto salvo', () => {
    const draft = {
      ...emptyDraft(),
      items: [{
        kind: 'INGREDIENT' as const, ingredientId: 'ing-1', subrecipeRevisionId: null,
        base: 'PC' as const, quantity: '1', unit: 'KG' as const,
        fc: '1,1', fco: '0,8', notes: '',
        fcFromFactor: true, fcoFromFactor: false,
      }],
    };
    expect(buildRevisionPayload(draft).items).toEqual([
      { kind: 'INGREDIENT', ingredientId: 'ing-1', base: 'PC', quantity: 1, unit: 'KG', fco: 0.8 },
    ]);
  });
});

describe('draftFromRevision', () => {
  it('reidrata números com vírgula a partir da revisão', () => {
    const draft = draftFromRevision({
      yieldWeight: 3.6, standardPortion: 150, plannedPortions: 24,
      items: [{ id: 'i1', revisionId: 'r1', sortOrder: 0, kind: 'INGREDIENT', ingredientId: 'ing-1',
        subrecipeRevisionId: null, base: 'PC', quantity: 3.6, unit: 'KG', fc: 1.1, fco: 0.72, notes: null }],
      steps: [], allergens: [],
    } as unknown as TechnicalSheetRevision);
    expect(draft.yieldWeight).toBe('3,6');
    expect(draft.items[0].quantity).toBe('3,6');
    expect(draft.items[0].fco).toBe('0,72');
  });

  it('popula subrecipeSheetId e rowKey das linhas hidratadas', () => {
    const draft = draftFromRevision({
      yieldWeight: 1, yieldUnit: 'KG', standardPortion: null, portionUnit: 'G',
      plannedPortions: null, leftoverPolicy: 'ALL_TO_PORTIONS',
      packagingCost: null, otherCosts: null,
      items: [{
        id: 'i1', revisionId: 'r1', sortOrder: 0, kind: 'SUBRECIPE',
        ingredientId: null, subrecipeRevisionId: 'r1', base: 'PB',
        quantity: 1, unit: 'KG', fc: null, fco: null, notes: null,
        subrecipeRevision: {
          id: 'r1', revisionNumber: 1, status: 'APPROVED',
          sheet: { id: 's1', code: 'PROT-001', name: 'Peito de frango desfiado' },
        },
      }],
      steps: [{
        id: 'st1', revisionId: 'r1', sortOrder: 0, procedure: 'Refrigerar',
        parameter: null, controlPoint: null, criterion: null,
        responsible: null, equipment: null, notes: null,
      }],
      allergens: [{
        id: 'a1', revisionId: 'r1', name: 'Leite', sourceItemId: null,
        crossContaminationRisk: true, notes: null,
      }],
    } as unknown as TechnicalSheetRevision);

    expect(draft.items[0].subrecipeSheetId).toBe('s1');
    expect(draft.items[0].rowKey).toBeTruthy();
    expect(draft.steps[0].rowKey).toBeTruthy();
    expect(draft.allergens[0].rowKey).toBeTruthy();
  });

  it('marca as flags de herança a partir dos factorIds do insumo, preservando o texto', () => {
    const draft = draftFromRevision({
      yieldWeight: 1, yieldUnit: 'KG', standardPortion: null, portionUnit: 'G',
      plannedPortions: null, leftoverPolicy: 'ALL_TO_PORTIONS',
      packagingCost: null, otherCosts: null,
      items: [{
        id: 'i1', revisionId: 'r1', sortOrder: 0, kind: 'INGREDIENT', ingredientId: 'ing-1',
        subrecipeRevisionId: null, base: 'PC', quantity: 1, unit: 'KG', fc: 1.1, fco: 0.72,
        factorId: 'f1', fcoFactorId: 'f2', notes: null,
      }],
      steps: [], allergens: [],
    } as unknown as TechnicalSheetRevision);

    expect(draft.items[0].fcFromFactor).toBe(true);
    expect(draft.items[0].fcoFromFactor).toBe(true);
    expect(draft.items[0].fc).toBe('1,1');
    expect(draft.items[0].fco).toBe('0,72');
  });

  it('não marca as flags para subreceitas', () => {
    const draft = draftFromRevision({
      yieldWeight: 1, yieldUnit: 'KG', standardPortion: null, portionUnit: 'G',
      plannedPortions: null, leftoverPolicy: 'ALL_TO_PORTIONS',
      packagingCost: null, otherCosts: null,
      items: [{
        id: 'i1', revisionId: 'r1', sortOrder: 0, kind: 'SUBRECIPE',
        ingredientId: null, subrecipeRevisionId: 'r1', base: 'PB',
        quantity: 1, unit: 'KG', fc: null, fco: null, factorId: 'f1', fcoFactorId: 'f2', notes: null,
        subrecipeRevision: {
          id: 'r1', revisionNumber: 1, status: 'APPROVED',
          sheet: { id: 's1', code: 'PROT-001', name: 'Peito de frango desfiado' },
        },
      }],
      steps: [], allergens: [],
    } as unknown as TechnicalSheetRevision);

    expect(draft.items[0].fcFromFactor).toBe(false);
    expect(draft.items[0].fcoFromFactor).toBe(false);
  });
});

describe('sheetFactorConflicts', () => {
  const approvedFc = (): YieldFactor => ({
    id: 'f1', restaurantId: 'r1', ingredientId: 'ing-1', kind: 'FC',
    value: 1.1, cut: null, method: null, equipment: null, weighingPoint: null,
    source: null, sourceRef: null, notes: null, sampleSize: null,
    validFrom: null, validTo: null, status: 'APPROVED',
    createdBy: 'u1', approvedBy: 'u1', approvedAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  });

  const approvedFco = (): YieldFactor => ({
    ...approvedFc(), id: 'f2', kind: 'FCO', value: 0.8,
  });

  const item = (overrides: Partial<DraftItem> = {}): DraftItem => ({
    rowKey: 'row-x',
    kind: 'INGREDIENT',
    ingredientId: 'ing-1',
    subrecipeRevisionId: null,
    base: 'PC',
    quantity: '1',
    unit: 'KG',
    fc: '',
    fco: '',
    notes: '',
    ...overrides,
  });

  const draftWith = (items: DraftItem[]): DraftState => ({
    ...emptyDraft(),
    items,
  });

  it('conflita quando há fator FC homologado e valor manual preenchido', () => {
    expect(
      sheetFactorConflicts(draftWith([item({ fc: '1,2' })]), [approvedFc()]),
    ).toEqual([
      {
        row: 1,
        field: 'FC',
        message: 'Há fator de FC homologado para o item 1. Vá em "Formulação" e clique em "Usar fator herdado".',
      },
    ]);
  });

  it('conflita quando a herança aponta para fator vencido', () => {
    const expired = { ...approvedFc(), validTo: '2020-01-01T00:00:00.000Z' };
    expect(
      sheetFactorConflicts(
        draftWith([item({ fc: '1,1', fcFromFactor: true })]),
        [expired],
      ),
    ).toEqual([
      {
        row: 1,
        field: 'FC',
        message: 'O fator de FC do item 1 não está mais aprovado ou vigente. Use "Informar manualmente" ou ajuste o fator.',
      },
    ]);
  });

  it('não conflita quando a herança FC tem fator elegível', () => {
    expect(
      sheetFactorConflicts(
        draftWith([item({ fc: '1,1', fcFromFactor: true })]),
        [approvedFc()],
      ),
    ).toEqual([]);
  });

  it('não conflita com herança FC e FCo ambas elegíveis', () => {
    expect(
      sheetFactorConflicts(
        draftWith([item({ fc: '1,1', fco: '0,8', fcFromFactor: true, fcoFromFactor: true })]),
        [approvedFc(), approvedFco()],
      ),
    ).toEqual([]);
  });

  it('não conflita FCo manual em base PL (FCo só herda em PC)', () => {
    expect(
      sheetFactorConflicts(
        draftWith([item({ base: 'PL', fco: '0,8' })]),
        [approvedFco()],
      ),
    ).toEqual([]);
  });

  it('não conflita FC manual em base PB', () => {
    expect(
      sheetFactorConflicts(
        draftWith([item({ base: 'PB', fc: '1,1' })]),
        [approvedFc()],
      ),
    ).toEqual([]);
  });

  it('não conflita em subreceita com fc manual', () => {
    expect(
      sheetFactorConflicts(
        draftWith([item({
          kind: 'SUBRECIPE', ingredientId: null, subrecipeRevisionId: 'r1', fc: '1,1',
        })]),
        [approvedFc()],
      ),
    ).toEqual([]);
  });

  it('conflita com flag de herança órfã após troca de base para PB', () => {
    expect(
      sheetFactorConflicts(
        draftWith([item({ base: 'PB', fc: '1,1', fcFromFactor: true })]),
        [approvedFc()],
      ),
    ).toEqual([
      {
        row: 1,
        field: 'FC',
        message: 'O valor herdado de FC do item 1 não se aplica à base PB. Use "Informar manualmente".',
      },
    ]);
  });
});
