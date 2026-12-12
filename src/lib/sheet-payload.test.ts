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
});
