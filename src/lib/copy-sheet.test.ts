import { buildCopyPayload } from './copy-sheet';
import type { TechnicalSheetDetail, TechnicalSheetRevision } from '@/types/technical-sheet';

const sheet = { id: 's1', code: 'PROT-001', name: 'Peito de frango desfiado' } as TechnicalSheetDetail;
const revision = {
  id: 'r1', revisionNumber: 1, status: 'APPROVED', yieldWeight: 3.6, yieldUnit: 'KG',
  standardPortion: 150, portionUnit: 'G', plannedPortions: 24, leftoverPolicy: 'ALL_TO_PORTIONS',
  packagingCost: null, otherCosts: null,
  items: [{ id: 'i1', revisionId: 'r1', sortOrder: 0, kind: 'INGREDIENT', ingredientId: 'ing-1', subrecipeRevisionId: null, base: 'PC', quantity: 3.6, unit: 'KG', fc: 1.1, fco: 0.72, notes: null }],
  steps: [{ id: 'p1', revisionId: 'r1', sortOrder: 0, procedure: 'Cozinhar, resfriar e desfiar', parameter: null, controlPoint: 'Temperatura interna', criterion: '≥ 74 °C', responsible: null, equipment: null, notes: null }],
  allergens: [],
} as unknown as TechnicalSheetRevision;

describe('buildCopyPayload', () => {
  it('sugere código e nome de cópia', () => {
    const payload = buildCopyPayload(sheet, revision);
    expect(payload.code).toBe('PROT-001-COPIA');
    expect(payload.name).toBe('Peito de frango desfiado (cópia)');
  });

  it('copia conteúdo sem ids de linha', () => {
    const payload = buildCopyPayload(sheet, revision);
    expect(payload.revision.changeReason).toBe('Cópia de PROT-001 (revisão 1)');
    expect(payload.revision.plannedPortions).toBe(24);
    expect(payload.revision.items).toEqual([
      { kind: 'INGREDIENT', ingredientId: 'ing-1', base: 'PC', quantity: 3.6, unit: 'KG', fc: 1.1, fco: 0.72 },
    ]);
    expect(payload.revision.steps).toEqual([
      { sortOrder: 0, procedure: 'Cozinhar, resfriar e desfiar', controlPoint: 'Temperatura interna', criterion: '≥ 74 °C' },
    ]);
  });
});
