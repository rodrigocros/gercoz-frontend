import type {
  RevisionAllergenPayload,
  RevisionItemPayload,
  RevisionPayload,
  RevisionStepPayload,
  SheetAllergen,
  SheetItem,
  SheetStep,
  TechnicalSheetDetail,
  TechnicalSheetRevision,
} from '@/types/technical-sheet';

export interface CopySheetPayload {
  code: string;
  name: string;
  revision: RevisionPayload;
}

const textOrUndefined = (
  value: string | null | undefined,
): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
};

const toItemPayload = (item: SheetItem): RevisionItemPayload => {
  const payload: RevisionItemPayload = {
    kind: item.kind,
    base: item.base,
    ...(item.yieldRole ? { yieldRole: item.yieldRole } : {}),
    quantity: item.quantity,
    unit: item.unit,
  };

  const itemId = item.itemId ?? item.ingredientId;
  if (itemId) payload.itemId = itemId;
  if (item.subrecipeRevisionId) {
    payload.subrecipeRevisionId = item.subrecipeRevisionId;
  }
  if (item.fc != null) payload.fc = item.fc;
  if (item.fco != null) payload.fco = item.fco;

  const notes = textOrUndefined(item.notes);
  if (notes) payload.notes = notes;

  return payload;
};

const toStepPayload = (
  step: SheetStep,
  index: number,
): RevisionStepPayload => {
  const payload: RevisionStepPayload = {
    sortOrder: index,
    procedure: step.procedure,
  };

  const parameter = textOrUndefined(step.parameter);
  if (parameter) payload.parameter = parameter;
  const controlPoint = textOrUndefined(step.controlPoint);
  if (controlPoint) payload.controlPoint = controlPoint;
  const criterion = textOrUndefined(step.criterion);
  if (criterion) payload.criterion = criterion;
  const responsible = textOrUndefined(step.responsible);
  if (responsible) payload.responsible = responsible;
  const equipment = textOrUndefined(step.equipment);
  if (equipment) payload.equipment = equipment;
  const notes = textOrUndefined(step.notes);
  if (notes) payload.notes = notes;

  return payload;
};

const toAllergenPayload = (
  allergen: SheetAllergen,
): RevisionAllergenPayload => {
  const payload: RevisionAllergenPayload = { name: allergen.name };

  if (allergen.crossContaminationRisk) {
    payload.crossContaminationRisk = true;
  }
  const notes = textOrUndefined(allergen.notes);
  if (notes) payload.notes = notes;

  return payload;
};

export const buildCopyPayload = (
  sheet: TechnicalSheetDetail,
  revision: TechnicalSheetRevision,
): CopySheetPayload => {
  const payload: RevisionPayload = {
    changeReason: `Cópia de ${sheet.code} (revisão ${revision.revisionNumber})`,
  };

  if (revision.allocationMethod) {
    payload.allocationMethod = revision.allocationMethod;
  }
  if (revision.yieldWeight != null) payload.yieldWeight = revision.yieldWeight;
  payload.yieldUnit = revision.yieldUnit;
  if (revision.yieldMode) payload.yieldMode = revision.yieldMode;
  if (revision.standardPortion != null) {
    payload.standardPortion = revision.standardPortion;
  }
  payload.portionUnit = revision.portionUnit;
  if (revision.plannedPortions != null) {
    payload.plannedPortions = revision.plannedPortions;
  }
  payload.leftoverPolicy = revision.leftoverPolicy;
  if (revision.packagingCost != null) {
    payload.packagingCost = revision.packagingCost;
  }
  if (revision.otherCosts != null) payload.otherCosts = revision.otherCosts;

  const notes = textOrUndefined(revision.notes);
  if (notes) payload.notes = notes;

  payload.items = (revision.items ?? []).map(toItemPayload);
  // Saídas não são copiadas: o backend garante um único SKU de saída ativo
  // entre fichas, então a nova ficha começa sem saídas para o usuário definir.
  payload.outputs = [];
  payload.steps = (revision.steps ?? []).map(toStepPayload);
  payload.allergens = (revision.allergens ?? []).map(toAllergenPayload);

  return {
    code: `${sheet.code}-COPIA`,
    name: `${sheet.name} (cópia)`,
    revision: payload,
  };
};
