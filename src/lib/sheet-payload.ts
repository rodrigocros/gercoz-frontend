import type {
  CostAllocationMethod,
  LeftoverPolicy,
  MeasurementBase,
  RevisionAllergenPayload,
  RevisionItemPayload,
  RevisionPayload,
  RevisionStepPayload,
  SheetItemKind,
  SheetOutputPayload,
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

export interface DraftOutput {
  /** Client-only stable React key; never sent to the API. */
  rowKey?: string;
  itemId: string | null;
  plannedQuantity: string;
  unit: Unit;
  isPrimary: boolean;
  isByproduct: boolean;
  specificUnitCost: string;
  allocationValue: string;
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
  allocationMethod: CostAllocationMethod;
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
  outputs: DraftOutput[];
  steps: DraftStep[];
  allergens: DraftAllergen[];
}

export const emptyDraft = (): DraftState => ({
  allocationMethod: 'WEIGHT_OR_QUANTITY',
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
  outputs: [],
  steps: [],
  allergens: [],
});

const toDraftNumber = (
  value: number | string | null | undefined,
): string =>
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
  allocationMethod: revision.allocationMethod ?? 'WEIGHT_OR_QUANTITY',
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
    ingredientId: item.itemId ?? item.ingredientId ?? null,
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
  outputs: [...(revision.outputs ?? [])]
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((output) => ({
      rowKey: nextRowKey(),
      itemId: output.itemId,
      plannedQuantity: toDraftNumber(output.plannedQuantity),
      unit: output.unit,
      isPrimary: output.isPrimary ?? false,
      isByproduct: output.isByproduct ?? false,
      specificUnitCost: toDraftNumber(output.specificUnitCost ?? 0),
      allocationValue: toDraftNumber(output.allocationValue),
      notes: output.notes ?? '',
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
    payload.itemId = item.ingredientId;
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

type OutputWithItem = DraftOutput & { itemId: string };

const buildOutputPayload = (
  output: OutputWithItem,
  index: number,
): SheetOutputPayload => {
  const plannedQuantity = parseDecimal(output.plannedQuantity) ?? 0;
  const payload: SheetOutputPayload = {
    itemId: output.itemId,
    plannedQuantity,
    unit: output.unit,
    isPrimary: output.isPrimary,
    isByproduct: output.isByproduct,
    specificUnitCost: parseDecimal(output.specificUnitCost) ?? 0,
    sortOrder: index,
  };

  const allocationValue = parseDecimal(output.allocationValue);
  if (allocationValue !== undefined) {
    payload.allocationValue = allocationValue;
  }

  const notes = optionalText(output.notes);
  if (notes !== undefined) payload.notes = notes;

  return payload;
};

export const buildRevisionPayload = (draft: DraftState): RevisionPayload => {
  const payload: RevisionPayload = {
    allocationMethod: draft.allocationMethod,
    yieldUnit: draft.yieldUnit,
    yieldMode: draft.yieldMode,
    portionUnit: draft.portionUnit,
    leftoverPolicy: draft.leftoverPolicy,
    items: draft.items
      .map(buildItemPayload)
      .filter((item): item is RevisionItemPayload => item !== null),
    outputs: draft.outputs
      .filter((output): output is OutputWithItem => Boolean(output.itemId))
      .map((output, index) => buildOutputPayload(output, index)),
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

export interface SheetOutputConflict {
  row?: number;
  message: string;
}

const PERCENTAGE_TOLERANCE = 0.01;

const round6 = (value: number): number => Number(value.toFixed(6));

/**
 * Validação client-side das saídas no formulário. Hoje cobre a soma dos
 * percentuais no método PREDEFINED_PERCENTAGE; as demais regras continuam
 * sendo validadas pelo backend (exibidas como fieldErrors).
 */
export const sheetOutputConflicts = (
  draft: DraftState,
): SheetOutputConflict[] => {
  if (draft.allocationMethod !== 'PREDEFINED_PERCENTAGE') return [];

  const outputEntries = draft.outputs
    .map((output, draftIndex) => ({ output, draftIndex }))
    .filter(({ output }) => Boolean(output.itemId));
  if (outputEntries.length === 0) return [];

  const conflicts: SheetOutputConflict[] = [];
  let sum = 0;
  let invalid = false;
  let nonByproductCount = 0;

  outputEntries.forEach(({ output, draftIndex }) => {
    const row = draftIndex + 1;
    if (!output.isByproduct) nonByproductCount += 1;

    const value = parseDecimal(output.allocationValue);
    if (value === undefined) {
      invalid = true;
      conflicts.push({
        row,
        message: `Saída ${row}: informe o percentual de rateio`,
      });
      return;
    }
    if (value < 0 || value > 100) {
      invalid = true;
      conflicts.push({
        row,
        message: `Saída ${row}: percentual de rateio deve estar entre 0 e 100`,
      });
      return;
    }
    if (!output.isByproduct) sum += value;
  });

  if (invalid) return conflicts;

  if (nonByproductCount === 0) {
    conflicts.push({
      message:
        'Soma dos percentuais das saídas deve ser 100% (nenhuma saída não-subproduto)',
    });
    return conflicts;
  }

  if (Math.abs(sum - 100) > PERCENTAGE_TOLERANCE + 1e-9) {
    conflicts.push({
      message: `Soma dos percentuais das saídas deve ser 100% (atual: ${round6(sum)}%)`,
    });
  }

  return conflicts;
};
