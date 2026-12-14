import type {
  LeftoverPolicy,
  MeasurementBase,
  RevisionAllergenPayload,
  RevisionItemPayload,
  RevisionPayload,
  RevisionStepPayload,
  SheetItemKind,
  TechnicalSheetRevision,
  Unit,
} from '@/types/technical-sheet';
import type { YieldFactor } from '@/types/yields';
import { parseDecimal } from './number';
import { automaticFactorKind, findEligibleFactor } from './yields';

export interface DraftItem {
  /** Client-only stable React key; never sent to the API. */
  rowKey?: string;
  kind: SheetItemKind;
  ingredientId: string | null;
  subrecipeRevisionId: string | null;
  /** Client-only sheet of the chosen subrecipe revision; never sent to the API. */
  subrecipeSheetId?: string | null;
  base: MeasurementBase;
  quantity: string;
  unit: Unit;
  fc: string;
  fco: string;
  /** Insumo herdando FC do fator homologado (omitir fc no payload). */
  fcFromFactor?: boolean;
  /** Insumo herdando FCo do fator homologado (omitir fco no payload). */
  fcoFromFactor?: boolean;
  notes: string;
}

export interface DraftStep {
  /** Client-only stable React key; never sent to the API. */
  rowKey?: string;
  procedure: string;
  parameter: string;
  controlPoint: string;
  criterion: string;
  responsible: string;
  equipment: string;
  notes: string;
}

export interface DraftAllergen {
  /** Client-only stable React key; never sent to the API. */
  rowKey?: string;
  name: string;
  crossContaminationRisk: boolean;
  notes: string;
}

let rowKeySequence = 0;

/** Monotonic client-only row key (SSR/jsdom safe, no crypto). */
export const nextRowKey = (): string => {
  rowKeySequence += 1;
  return `row-${rowKeySequence}`;
};

export interface DraftState {
  yieldWeight: string;
  yieldUnit: Unit;
  standardPortion: string;
  portionUnit: Unit;
  plannedPortions: string;
  leftoverPolicy: LeftoverPolicy;
  packagingCost: string;
  otherCosts: string;
  items: DraftItem[];
  steps: DraftStep[];
  allergens: DraftAllergen[];
}

export const emptyDraft = (): DraftState => ({
  yieldWeight: '',
  yieldUnit: 'KG',
  standardPortion: '',
  portionUnit: 'G',
  plannedPortions: '',
  leftoverPolicy: 'ALL_TO_PORTIONS',
  packagingCost: '',
  otherCosts: '',
  items: [],
  steps: [],
  allergens: [],
});

const toDraftNumber = (value: number | null | undefined): string =>
  value === null || value === undefined ? '' : String(value).replace('.', ',');

export const draftFromRevision = (
  revision: TechnicalSheetRevision,
): DraftState => ({
  yieldWeight: toDraftNumber(revision.yieldWeight),
  yieldUnit: revision.yieldUnit,
  standardPortion: toDraftNumber(revision.standardPortion),
  portionUnit: revision.portionUnit,
  plannedPortions: toDraftNumber(revision.plannedPortions),
  leftoverPolicy: revision.leftoverPolicy,
  packagingCost: toDraftNumber(revision.packagingCost),
  otherCosts: toDraftNumber(revision.otherCosts),
  items: (revision.items ?? []).map((item) => ({
    rowKey: nextRowKey(),
    kind: item.kind,
    ingredientId: item.ingredientId,
    subrecipeRevisionId: item.subrecipeRevisionId,
    subrecipeSheetId: item.subrecipeRevision?.sheet.id ?? null,
    base: item.base,
    quantity: toDraftNumber(item.quantity),
    unit: item.unit,
    fc: toDraftNumber(item.fc),
    fco: toDraftNumber(item.fco),
    fcFromFactor: item.kind === 'INGREDIENT' && !!item.factorId,
    fcoFromFactor: item.kind === 'INGREDIENT' && !!item.fcoFactorId,
    notes: item.notes ?? '',
  })),
  steps: (revision.steps ?? []).map((step) => ({
    rowKey: nextRowKey(),
    procedure: step.procedure,
    parameter: step.parameter ?? '',
    controlPoint: step.controlPoint ?? '',
    criterion: step.criterion ?? '',
    responsible: step.responsible ?? '',
    equipment: step.equipment ?? '',
    notes: step.notes ?? '',
  })),
  allergens: (revision.allergens ?? []).map((allergen) => ({
    rowKey: nextRowKey(),
    name: allergen.name,
    crossContaminationRisk: allergen.crossContaminationRisk,
    notes: allergen.notes ?? '',
  })),
});

const optionalText = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
};

const buildItemPayload = (item: DraftItem): RevisionItemPayload | null => {
  const quantity = parseDecimal(item.quantity);
  const hasTarget =
    item.kind === 'INGREDIENT'
      ? !!item.ingredientId
      : !!item.subrecipeRevisionId;

  if (!hasTarget || quantity === undefined) return null;

  const payload: RevisionItemPayload = {
    kind: item.kind,
    base: item.base,
    quantity,
    unit: item.unit,
  };

  if (item.kind === 'INGREDIENT' && item.ingredientId) {
    payload.ingredientId = item.ingredientId;
  }

  if (item.kind === 'SUBRECIPE' && item.subrecipeRevisionId) {
    payload.subrecipeRevisionId = item.subrecipeRevisionId;
  }

  const fc = parseDecimal(item.fc);
  if (fc !== undefined && !item.fcFromFactor) payload.fc = fc;

  const fco = parseDecimal(item.fco);
  if (fco !== undefined && !item.fcoFromFactor) payload.fco = fco;

  const notes = optionalText(item.notes);
  if (notes !== undefined) payload.notes = notes;

  return payload;
};

const buildStepPayload = (
  step: DraftStep,
  index: number,
): RevisionStepPayload => {
  const payload: RevisionStepPayload = {
    sortOrder: index,
    procedure: step.procedure.trim(),
  };

  const parameter = optionalText(step.parameter);
  if (parameter !== undefined) payload.parameter = parameter;

  const controlPoint = optionalText(step.controlPoint);
  if (controlPoint !== undefined) payload.controlPoint = controlPoint;

  const criterion = optionalText(step.criterion);
  if (criterion !== undefined) payload.criterion = criterion;

  const responsible = optionalText(step.responsible);
  if (responsible !== undefined) payload.responsible = responsible;

  const equipment = optionalText(step.equipment);
  if (equipment !== undefined) payload.equipment = equipment;

  const notes = optionalText(step.notes);
  if (notes !== undefined) payload.notes = notes;

  return payload;
};

const buildAllergenPayload = (
  allergen: DraftAllergen,
): RevisionAllergenPayload => {
  const payload: RevisionAllergenPayload = {
    name: allergen.name.trim(),
    crossContaminationRisk: allergen.crossContaminationRisk,
  };

  const notes = optionalText(allergen.notes);
  if (notes !== undefined) payload.notes = notes;

  return payload;
};

export const buildRevisionPayload = (draft: DraftState): RevisionPayload => {
  const payload: RevisionPayload = {
    yieldUnit: draft.yieldUnit,
    portionUnit: draft.portionUnit,
    leftoverPolicy: draft.leftoverPolicy,
    items: draft.items
      .map(buildItemPayload)
      .filter((item): item is RevisionItemPayload => item !== null),
    steps: draft.steps
      .filter((step) => step.procedure.trim() !== '')
      .map(buildStepPayload),
    allergens: draft.allergens
      .filter((allergen) => allergen.name.trim() !== '')
      .map(buildAllergenPayload),
  };

  const yieldWeight = parseDecimal(draft.yieldWeight);
  if (yieldWeight !== undefined) payload.yieldWeight = yieldWeight;

  const standardPortion = parseDecimal(draft.standardPortion);
  if (standardPortion !== undefined) payload.standardPortion = standardPortion;

  const plannedPortions = parseDecimal(draft.plannedPortions);
  if (plannedPortions !== undefined) payload.plannedPortions = plannedPortions;

  const packagingCost = parseDecimal(draft.packagingCost);
  if (packagingCost !== undefined) payload.packagingCost = packagingCost;

  const otherCosts = parseDecimal(draft.otherCosts);
  if (otherCosts !== undefined) payload.otherCosts = otherCosts;

  return payload;
};

export interface SheetFactorConflict {
  row: number;
  field: 'FC' | 'FCo';
  message: string;
}

/**
 * Detecta conflitos de herança de fator em itens de insumo.
 * Só inspeciona itens INGREDIENT com `ingredientId` não vazio.
 */
export const sheetFactorConflicts = (
  draft: DraftState,
  factors: YieldFactor[],
  now?: Date,
): SheetFactorConflict[] => {
  const conflicts: SheetFactorConflict[] = [];

  draft.items.forEach((item, index) => {
    if (item.kind !== 'INGREDIENT' || !item.ingredientId) return;

    const row = index + 1;
    const ingredientId = item.ingredientId;

    const fields: {
      field: 'FC' | 'FCo';
      kind: 'FC' | 'FCO';
      fromFactor: boolean;
      manualText: string;
    }[] = [
      { field: 'FC', kind: 'FC', fromFactor: !!item.fcFromFactor, manualText: item.fc },
      { field: 'FCo', kind: 'FCO', fromFactor: !!item.fcoFromFactor, manualText: item.fco },
    ];

    for (const { field, kind, fromFactor, manualText } of fields) {
      const auto = automaticFactorKind(item.base, kind);

      if (fromFactor) {
        if (!auto) {
          conflicts.push({
            row,
            field,
            message: `O valor herdado de ${field} do item ${row} não se aplica à base ${item.base}. Use "Informar manualmente".`,
          });
          continue;
        }

        if (
          findEligibleFactor(factors, { ingredientId, kind, now }) === null
        ) {
          conflicts.push({
            row,
            field,
            message: `O fator de ${field} do item ${row} não está mais aprovado ou vigente. Use "Informar manualmente" ou ajuste o fator.`,
          });
        }

        continue;
      }

      if (
        auto &&
        findEligibleFactor(factors, { ingredientId, kind, now }) !== null &&
        parseDecimal(manualText) !== undefined
      ) {
        conflicts.push({
          row,
          field,
          message: `Há fator de ${field} homologado para o item ${row}. Vá em "Formulação" e clique em "Usar fator herdado".`,
        });
      }
    }
  });

  return conflicts;
};
