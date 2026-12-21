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
  YieldMode,
  YieldRole,
} from '@/types/technical-sheet';
import type { YieldCatalogFactor } from '@/types/yields';
import { parseDecimal } from './number';
import { factorAppliesToBase } from './yields';

export interface DraftItem {
  /** Client-only stable React key; never sent to the API. */
  rowKey?: string;
  kind: SheetItemKind;
  ingredientId: string | null;
  subrecipeRevisionId: string | null;
  /** Client-only sheet of the chosen subrecipe revision; never sent to the API. */
  subrecipeSheetId?: string | null;
  base: MeasurementBase;
  yieldRole: YieldRole;
  quantity: string;
  unit: Unit;
  fc: string;
  fco: string;
  /** Fator do catálogo escolhido para FCo (omitir fco no payload). */
  fcoFactorId?: string | null;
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
  yieldMode: YieldMode;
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
  yieldMode: 'FORMULATION',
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

export const defaultYieldRole = (
  base: MeasurementBase,
  role?: YieldRole | null,
): YieldRole => {
  if (base === 'DIRECT') {
    return role === 'INCORPORATED' ? 'INCORPORATED' : 'AUXILIARY';
  }
  return role ?? 'CONTRIBUTING';
};

/** DISCOUNT_FROM_COST é alias legado de LEFTOVER_SEPARATE. */
export const normalizeLeftoverPolicy = (
  policy: LeftoverPolicy,
): LeftoverPolicy =>
  policy === 'DISCOUNT_FROM_COST' ? 'LEFTOVER_SEPARATE' : policy;

export const draftFromRevision = (
  revision: TechnicalSheetRevision,
): DraftState => ({
  yieldWeight: toDraftNumber(revision.yieldWeight),
  yieldUnit: revision.yieldUnit,
  yieldMode: revision.yieldMode ?? 'FORMULATION',
  standardPortion: toDraftNumber(revision.standardPortion),
  portionUnit: revision.portionUnit,
  plannedPortions: toDraftNumber(revision.plannedPortions),
  leftoverPolicy: normalizeLeftoverPolicy(revision.leftoverPolicy),
  packagingCost: toDraftNumber(revision.packagingCost),
  otherCosts: toDraftNumber(revision.otherCosts),
  items: (revision.items ?? []).map((item) => ({
    rowKey: nextRowKey(),
    kind: item.kind,
    ingredientId: item.ingredientId,
    subrecipeRevisionId: item.subrecipeRevisionId,
    subrecipeSheetId: item.subrecipeRevision?.sheet.id ?? null,
    base: item.base,
    yieldRole: defaultYieldRole(item.base, item.yieldRole),
    quantity: toDraftNumber(item.quantity),
    unit: item.unit,
    fc: toDraftNumber(item.fc),
    fco: toDraftNumber(item.fco),
    fcoFactorId: item.kind === 'INGREDIENT' ? item.fcoFactorId ?? null : null,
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
    yieldRole: defaultYieldRole(item.base, item.yieldRole),
    quantity,
    unit: item.unit,
  };

  if (item.kind === 'INGREDIENT' && item.ingredientId) {
    payload.ingredientId = item.ingredientId;
  }

  if (item.kind === 'SUBRECIPE' && item.subrecipeRevisionId) {
    payload.subrecipeRevisionId = item.subrecipeRevisionId;
  }

  if (item.base !== 'DIRECT') {
    const fc = parseDecimal(item.fc);
    if (fc !== undefined) payload.fc = fc;

    if (item.kind === 'INGREDIENT' && item.fcoFactorId) {
      payload.fcoFactorId = item.fcoFactorId;
    } else {
      const fco = parseDecimal(item.fco);
      if (fco !== undefined) payload.fco = fco;
    }
  }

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
    yieldMode: draft.yieldMode,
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
 * Valida o fator de cocção (FCo) escolhido do catálogo em itens de insumo:
 * precisa continuar existindo e ser aplicável à base do item.
 */
export const sheetFactorConflicts = (
  draft: DraftState,
  factors: YieldCatalogFactor[],
): SheetFactorConflict[] => {
  const conflicts: SheetFactorConflict[] = [];
  const byId = new Map(factors.map((factor) => [factor.id, factor]));

  draft.items.forEach((item, index) => {
    if (item.kind !== 'INGREDIENT' || !item.ingredientId) return;

    const row = index + 1;

    const factorId = item.fcoFactorId;
    if (!factorId) return;

    if (!byId.has(factorId)) {
      conflicts.push({
        row,
        field: 'FCo',
        message: `O fator de FCo do item ${row} não está mais disponível. Escolha outro fator ou use "Informar manualmente".`,
      });
      return;
    }

    if (!factorAppliesToBase(item.base, 'FCO')) {
      conflicts.push({
        row,
        field: 'FCo',
        message: `O fator de FCo do item ${row} não se aplica à base ${item.base}. Use "Informar manualmente".`,
      });
    }
  });

  return conflicts;
};
