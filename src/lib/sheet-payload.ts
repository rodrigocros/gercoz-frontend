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
import { parseDecimal } from './number';

export interface DraftItem {
  kind: SheetItemKind;
  ingredientId: string | null;
  subrecipeRevisionId: string | null;
  base: MeasurementBase;
  quantity: string;
  unit: Unit;
  fc: string;
  fco: string;
  notes: string;
}

export interface DraftStep {
  procedure: string;
  parameter: string;
  controlPoint: string;
  criterion: string;
  responsible: string;
  equipment: string;
  notes: string;
}

export interface DraftAllergen {
  name: string;
  crossContaminationRisk: boolean;
  notes: string;
}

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
  yieldUnit: revision.yieldUnit ?? 'KG',
  standardPortion: toDraftNumber(revision.standardPortion),
  portionUnit: revision.portionUnit ?? 'G',
  plannedPortions: toDraftNumber(revision.plannedPortions),
  leftoverPolicy: revision.leftoverPolicy ?? 'ALL_TO_PORTIONS',
  packagingCost: toDraftNumber(revision.packagingCost),
  otherCosts: toDraftNumber(revision.otherCosts),
  items: (revision.items ?? []).map((item) => ({
    kind: item.kind,
    ingredientId: item.ingredientId,
    subrecipeRevisionId: item.subrecipeRevisionId,
    base: item.base,
    quantity: toDraftNumber(item.quantity),
    unit: item.unit,
    fc: toDraftNumber(item.fc),
    fco: toDraftNumber(item.fco),
    notes: item.notes ?? '',
  })),
  steps: (revision.steps ?? []).map((step) => ({
    procedure: step.procedure,
    parameter: step.parameter ?? '',
    controlPoint: step.controlPoint ?? '',
    criterion: step.criterion ?? '',
    responsible: step.responsible ?? '',
    equipment: step.equipment ?? '',
    notes: step.notes ?? '',
  })),
  allergens: (revision.allergens ?? []).map((allergen) => ({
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
  if (fc !== undefined) payload.fc = fc;

  const fco = parseDecimal(item.fco);
  if (fco !== undefined) payload.fco = fco;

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
