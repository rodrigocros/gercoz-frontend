import type { TechnicalSheetRevision } from '@/types/technical-sheet';
import type { YieldCatalogFactor } from '@/types/yields';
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
        base: 'PC' as const, yieldRole: 'CONTRIBUTING' as const, quantity: '1,25', unit: 'KG' as const, fc: '1,1', fco: '', notes: '',
      }],
    };
    expect(buildRevisionPayload(draft)).toEqual({
      yieldWeight: 3.6, yieldUnit: 'KG', yieldMode: 'FORMULATION', plannedPortions: 24, standardPortion: 150, portionUnit: 'G',
      leftoverPolicy: 'ALL_TO_PORTIONS', otherCosts: 0.5,
      items: [{ kind: 'INGREDIENT', ingredientId: 'ing-1', base: 'PC', yieldRole: 'CONTRIBUTING', quantity: 1.25, unit: 'KG', fc: 1.1 }],
      steps: [], allergens: [],
    });
  });

  it('envia item de subreceita sem ingredientId', () => {
    const draft = {
      ...emptyDraft(),
      items: [{
        kind: 'SUBRECIPE' as const, ingredientId: null, subrecipeRevisionId: 'r1',
        base: 'PB' as const, yieldRole: 'CONTRIBUTING' as const, quantity: '1', unit: 'KG' as const, fc: '', fco: '', notes: '',
      }],
    };
    expect(buildRevisionPayload(draft).items).toEqual([
      { kind: 'SUBRECIPE', subrecipeRevisionId: 'r1', base: 'PB', yieldRole: 'CONTRIBUTING', quantity: 1, unit: 'KG' },
    ]);
  });

  it('não encaminha campos client-only (rowKey/subrecipeSheetId)', () => {
    const draft = {
      ...emptyDraft(),
      items: [{
        rowKey: 'row-1', kind: 'SUBRECIPE' as const, ingredientId: null,
        subrecipeRevisionId: 'r1', subrecipeSheetId: 's1',
        base: 'PB' as const, yieldRole: 'CONTRIBUTING' as const, quantity: '1', unit: 'KG' as const, fc: '', fco: '', notes: '',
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
      yieldUnit: 'KG', yieldMode: 'FORMULATION', portionUnit: 'G', leftoverPolicy: 'ALL_TO_PORTIONS',
      items: [{ kind: 'SUBRECIPE', subrecipeRevisionId: 'r1', base: 'PB', yieldRole: 'CONTRIBUTING', quantity: 1, unit: 'KG' }],
      steps: [{ sortOrder: 0, procedure: 'Refrigerar' }],
      allergens: [{ name: 'Leite', crossContaminationRisk: true }],
    });
  });

  it('envia modo de rendimento e papel DIRECT como AUXILIARY por padrão', () => {
    const draft = {
      ...emptyDraft(),
      yieldMode: 'COMPONENT' as const,
      items: [{
        kind: 'INGREDIENT' as const, ingredientId: 'agua', subrecipeRevisionId: null,
        base: 'DIRECT' as const, yieldRole: 'CONTRIBUTING' as const, quantity: '2', unit: 'L' as const, fc: '', fco: '', notes: '',
      }],
    };
    const payload = buildRevisionPayload(draft);
    expect(payload.yieldMode).toBe('COMPONENT');
    expect(payload.items?.[0]).toMatchObject({
      base: 'DIRECT', yieldRole: 'AUXILIARY', quantity: 2, unit: 'L',
    });
  });

  it('descarta FC/FCo ao enviar item de base direta', () => {
    const draft = {
      ...emptyDraft(),
      items: [{
        kind: 'INGREDIENT' as const, ingredientId: 'agua', subrecipeRevisionId: null,
        base: 'DIRECT' as const, yieldRole: 'AUXILIARY' as const,
        quantity: '2', unit: 'L' as const, fc: '1,1', fco: '0,9', fcoFactorId: 'f1',
        notes: '',
      }],
    };
    const payload = buildRevisionPayload(draft);
    expect(payload.items?.[0]).not.toHaveProperty('fc');
    expect(payload.items?.[0]).not.toHaveProperty('fco');
    expect(payload.items?.[0]).not.toHaveProperty('fcoFactorId');
  });

  it('envia fc manual e fcoFactorId quando o fator de FCo foi escolhido', () => {
    const draft = {
      ...emptyDraft(),
      items: [{
        kind: 'INGREDIENT' as const, ingredientId: 'ing-1', subrecipeRevisionId: null,
        base: 'PC' as const, yieldRole: 'CONTRIBUTING' as const, quantity: '1', unit: 'KG' as const,
        fc: '1,1', fco: '0,8', notes: '',
        fcoFactorId: 'f2',
      }],
    };
    expect(buildRevisionPayload(draft).items).toEqual([
      {
        kind: 'INGREDIENT', ingredientId: 'ing-1', base: 'PC', yieldRole: 'CONTRIBUTING',
        quantity: 1, unit: 'KG', fc: 1.1, fcoFactorId: 'f2',
      },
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

  it('reidrata fcoFactorId e os textos de FC/FCo do insumo', () => {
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

    expect(draft.items[0].fcoFactorId).toBe('f2');
    expect(draft.items[0].fc).toBe('1,1');
    expect(draft.items[0].fco).toBe('0,72');
    expect(draft.items[0]).not.toHaveProperty('factorId');
  });

  it('não reidrata fator em subreceitas', () => {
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

    expect(draft.items[0].fcoFactorId).toBeNull();
  });
});

describe('sheetFactorConflicts', () => {
  const factor = (id: string): YieldCatalogFactor =>
    ({ id, fator: 1.1 } as YieldCatalogFactor);

  const item = (overrides: Partial<DraftItem> = {}): DraftItem => ({
    rowKey: 'row-x',
    kind: 'INGREDIENT',
    ingredientId: 'ing-1',
    subrecipeRevisionId: null,
    base: 'PC',
    yieldRole: 'CONTRIBUTING',
    quantity: '1',
    unit: 'KG',
    fc: '',
    fco: '',
    fcoFactorId: null,
    notes: '',
    ...overrides,
  });

  const draftWith = (items: DraftItem[]): DraftState => ({
    ...emptyDraft(),
    items,
  });

  it('não conflita com valores manuais', () => {
    expect(
      sheetFactorConflicts(draftWith([item({ fc: '1,2', fco: '0,8' })]), [
        factor('f1'),
      ]),
    ).toEqual([]);
  });

  it('não conflita quando o fator de FCo escolhido existe e aplica-se à base', () => {
    expect(
      sheetFactorConflicts(
        draftWith([
          item({
            base: 'PC',
            fc: '1,1',
            fco: '0,8',
            fcoFactorId: 'f2',
          }),
        ]),
        [factor('f2')],
      ),
    ).toEqual([]);
  });

  it('conflita quando o fator de FCo escolhido não existe mais no catálogo', () => {
    expect(
      sheetFactorConflicts(
        draftWith([item({ fco: '0,8', fcoFactorId: 'f2' })]),
        [],
      ),
    ).toEqual([
      {
        row: 1,
        field: 'FCo',
        message:
          'O fator de FCo do item 1 não está mais disponível. Escolha outro fator ou use "Informar manualmente".',
      },
    ]);
  });

  it('conflita quando o fator de FCo não se aplica à base PL', () => {
    expect(
      sheetFactorConflicts(
        draftWith([item({ base: 'PL', fco: '0,8', fcoFactorId: 'f2' })]),
        [factor('f2')],
      ),
    ).toEqual([
      {
        row: 1,
        field: 'FCo',
        message:
          'O fator de FCo do item 1 não se aplica à base PL. Use "Informar manualmente".',
      },
    ]);
  });

  it('ignora subreceitas', () => {
    expect(
      sheetFactorConflicts(
        draftWith([
          item({
            kind: 'SUBRECIPE',
            ingredientId: null,
            subrecipeRevisionId: 'r1',
            fc: '1,1',
            fcoFactorId: 'f1',
          }),
        ]),
        [],
      ),
    ).toEqual([]);
  });
});
