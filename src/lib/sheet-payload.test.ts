import type { TechnicalSheetRevision } from '@/types/technical-sheet';
import { buildRevisionPayload, draftFromRevision, emptyDraft } from './sheet-payload';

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
});
