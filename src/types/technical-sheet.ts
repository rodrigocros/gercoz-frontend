export type Unit = 'G' | 'KG' | 'ML' | 'L' | 'UN';

export type MeasurementBase = 'PB' | 'PL' | 'PC';

export type SheetItemKind = 'INGREDIENT' | 'SUBRECIPE';

export type RevisionStatus = 'DRAFT' | 'IN_REVIEW' | 'APPROVED' | 'ARCHIVED';

export type LeftoverPolicy =
  | 'ALL_TO_PORTIONS'
  | 'LEFTOVER_SEPARATE'
  | 'DISCOUNT_FROM_COST';

export interface SheetAllergen {
  id: string;
  revisionId: string;
  name: string;
  sourceItemId: string | null;
  crossContaminationRisk: boolean;
  notes: string | null;
}

export interface SheetStep {
  id: string;
  revisionId: string;
  sortOrder: number;
  procedure: string;
  parameter: string | null;
  controlPoint: string | null;
  criterion: string | null;
  responsible: string | null;
  equipment: string | null;
  notes: string | null;
}

export interface SheetItem {
  id: string;
  revisionId: string;
  sortOrder: number;
  kind: SheetItemKind;
  ingredientId: string | null;
  subrecipeRevisionId: string | null;
  base: MeasurementBase;
  quantity: number;
  unit: Unit;
  fc: number | null;
  fco: number | null;
  factorId?: string | null;
  fcoFactorId?: string | null;
  factorSource?: 'FACTOR' | 'MANUAL' | 'MIXED' | null;
  notes: string | null;
  ingredient?: {
    id: string;
    name: string;
    unit: Unit;
    costPrice: number;
  } | null;
  subrecipeRevision?: {
    id: string;
    revisionNumber: number;
    status: RevisionStatus;
    sheet: { id: string; code: string; name: string };
  } | null;
}

export interface TechnicalSheetRevision {
  id: string;
  sheetId: string;
  revisionNumber: number;
  status: RevisionStatus;
  yieldWeight: number | null;
  yieldUnit: Unit;
  standardPortion: number | null;
  portionUnit: Unit;
  plannedPortions: number | null;
  leftoverPolicy: LeftoverPolicy;
  packagingCost: number | null;
  otherCosts: number | null;
  changeReason: string | null;
  notes: string | null;
  createdBy: string;
  approvedBy: string | null;
  approvedAt: string | null;
  validFrom: string | null;
  supersededAt: string | null;
  createdAt: string;
  updatedAt: string;
  items?: SheetItem[];
  steps?: SheetStep[];
  allergens?: SheetAllergen[];
}

export interface TechnicalSheet {
  id: string;
  code: string;
  name: string;
  commercialName: string | null;
  category: string | null;
  sector: string | null;
  productId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  latestRevision: TechnicalSheetRevision | null;
}

export interface TechnicalSheetDetail {
  id: string;
  code: string;
  name: string;
  commercialName: string | null;
  category: string | null;
  sector: string | null;
  productId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  revisions: TechnicalSheetRevision[];
  product: { id: string; name: string } | null;
}

export interface PurchaseNeed {
  ingredientId: string;
  ingredientName: string;
  quantity: number;
  unit: Unit;
}

export interface SheetTotals {
  targetUseful: number;
  scale: number;
  yieldWeight: number | null;
  yieldUnit: Unit;
  standardPortion: number | null;
  portionUnit: Unit;
  plannedPortions: number | null;
  leftover: number | null;
  costTotal: number;
  costComplete: boolean;
  costPerPortion: number | null;
  purchaseNeeds: PurchaseNeed[];
  missingPrices: string[];
}

export interface RevisionItemPayload {
  kind: SheetItemKind;
  ingredientId?: string;
  subrecipeRevisionId?: string;
  base: MeasurementBase;
  quantity: number;
  unit: Unit;
  fc?: number;
  fco?: number;
  /**
   * Fatores explícitos aceitos pela API (SheetItemDto) para fixar um fator
   * específico, e presentes nas respostas de leitura. O editor de rascunho
   * deliberadamente não os envia, para que o servidor re-resolva o fator
   * aprovado e vigente mais recente.
   */
  factorId?: string;
  fcoFactorId?: string;
  notes?: string;
}

export interface RevisionStepPayload {
  sortOrder?: number;
  procedure: string;
  parameter?: string;
  controlPoint?: string;
  criterion?: string;
  responsible?: string;
  equipment?: string;
  notes?: string;
}

export interface RevisionAllergenPayload {
  name: string;
  sourceItemId?: string;
  crossContaminationRisk?: boolean;
  notes?: string;
}

export interface RevisionPayload {
  yieldWeight?: number;
  yieldUnit?: Unit;
  standardPortion?: number;
  portionUnit?: Unit;
  plannedPortions?: number;
  leftoverPolicy?: LeftoverPolicy;
  packagingCost?: number;
  otherCosts?: number;
  changeReason?: string;
  notes?: string;
  items?: RevisionItemPayload[];
  steps?: RevisionStepPayload[];
  allergens?: RevisionAllergenPayload[];
}
