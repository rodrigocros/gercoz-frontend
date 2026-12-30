import type {
  CostAllocationMethod,
  LeftoverPolicy,
  RevisionStatus,
  SheetOutput,
  SheetTotals,
  Unit,
  YieldMode,
} from '@/types/technical-sheet';
import type { DeviationStatus, Severity } from './deviation';

/** Estado do lote de produção (espelha o enum do backend). */
export type ProductionStatus = 'PLANNED' | 'IN_PROGRESS' | 'CLOSED' | 'CANCELLED';

/** Tipo de controle do diário (espelha o enum do backend). */
export type ControlType =
  | 'TEMPERATURE'
  | 'TIME'
  | 'WEIGHT'
  | 'PH'
  | 'SENSORY'
  | 'OTHER';

/** Papel de quem opera a bancada (espelha UserRole do backend). */
export type ProductionRole = 'ADMIN' | 'CHEF' | 'COOK' | 'CASHIER';

/** Ações oferecidas na bancada nesta fase. */
export type ProductionAction =
  | 'edit-plan'
  | 'start'
  | 'cancel'
  | 'export'
  | 'close'
  | 'correct';

/** Resumo calculado pelo servidor; o frontend apenas formata, nunca recalcula. */
export interface LotSummary {
  plannedWeight: number | null;
  plannedPortions: number | null;
  actualWeight: number | null;
  actualPortions: number | null;
  rejectedPortions: number | null;
  conformingPortions: number | null;
  adherence: number | null;
  deviationPortions: number | null;
  usefulWeight: number | null;
  leftoverWeight: number | null;
  leftoverValue: number;
  costTotal: number;
  costComplete: boolean;
  missingPrices: string[];
  costPerKgUseful: number | null;
  costAssignedToPortions: number | null;
  costPerPortion: number | null;
}

export interface ProductionOrderSheet {
  id: string;
  code: string;
  name: string;
}

export interface ProductionOrderRevision {
  id: string;
  revisionNumber: number;
  status: RevisionStatus;
  yieldWeight: number | null;
  yieldUnit: Unit;
  yieldMode?: YieldMode;
  standardPortion: number | null;
  portionUnit: Unit;
  plannedPortions: number | null;
  leftoverPolicy: LeftoverPolicy;
  allocationMethod?: CostAllocationMethod;
  approvedAt: string | null;
}

export interface ProductionConsumptionDetail {
  id: string;
  ingredientId: string;
  ingredientName: string;
  ingredientUnit: Unit;
  sourceLot: string | null;
  quantity: number;
  unit: Unit;
  quantityInIngredientUnit: number;
  unitPrice: number | null;
  priceValidFrom: string | null;
  priceMissing: boolean;
  fromPlan: boolean;
  lineCost: number | null;
  notes: string | null;
}

export interface ConsumptionPreviewItem {
  ingredientId: string;
  ingredientName: string;
  unit: Unit;
  plannedQuantity: number;
  recordedQuantity: number;
  currentStock: number;
  projectedStock: number | null;
  sufficient: boolean;
  divergent: boolean;
}

export interface ConsumptionPreviewOutput {
  sheetOutputId: string;
  itemId: string;
  itemName: string;
  unit: Unit;
  plannedQuantity: number;
  isPrimary: boolean;
  isByproduct: boolean;
  estimatedCost: number;
  estimatedUnitCost: number;
}

export interface ConsumptionPreview {
  status: ProductionStatus;
  items: ConsumptionPreviewItem[];
  outputs?: ConsumptionPreviewOutput[];
  hasConsumption: boolean;
  hasDivergence: boolean;
  hasInsufficientStock: boolean;
}

export interface CloseAllocationPreviewOutput {
  sheetOutputId: string;
  itemId: string;
  itemName: string;
  unit: Unit;
  isPrimary: boolean;
  isByproduct: boolean;
  plannedQuantity: number;
  goodQuantity: number;
  abnormalQuantity: number;
  wasteQuantity: number;
  allocatedCost: number;
  abnormalLossCost: number;
  wasteCost: number;
  unitCost: number;
  goodCost: number;
}

export interface CloseAllocationPreview {
  outputs: CloseAllocationPreviewOutput[];
  totalCost: number;
  costComplete: boolean;
  missingPrices: string[];
  abnormalLossCost: number;
  wasteCost: number;
  totalAllocated: number;
}

/** Saída planejada/real do lote (snapshot da revisão). */
export interface ProductionOutputDetail {
  id: string;
  sheetOutputId: string | null;
  itemId: string;
  itemName: string;
  itemUnit: Unit;
  sortOrder: number;
  isPrimary: boolean;
  isByproduct: boolean;
  unit: Unit;
  plannedQuantity: number;
  goodQuantity: number | null;
  abnormalQuantity: number;
  wasteQuantity: number;
  specificUnitCost: number;
  allocationValue: number | null;
  allocatedCost: number | null;
  abnormalLossCost: number;
  wasteCost: number;
  unitCost: number | null;
  stockLotId: string | null;
}

export type ProductionLossKind = 'ABNORMAL_LOSS' | 'WASTE';

export interface ProductionLossDetail {
  id: string;
  productionOutputId: string | null;
  itemId: string | null;
  itemName: string | null;
  kind: ProductionLossKind;
  quantity: number;
  unit: Unit;
  costValue: number;
  reason: string;
  createdBy: string;
  createdAt: string;
}

export interface ProductionControlDetail {
  id: string;
  orderId: string;
  stepId: string | null;
  type: ControlType;
  measuredAt: string;
  value: number;
  unit: string;
  limitMin: number | null;
  limitMax: number | null;
  popRef: string | null;
  operator: string | null;
  action: string | null;
  notes: string | null;
}

/** Desvio de qualidade vinculado ao lote (omitido para COOK pela API). */
export interface ProductionOrderDeviation {
  id: string;
  code: string;
  status: DeviationStatus;
  severity: Severity;
  requirement: string;
  openedAt: string;
}

/** Detalhe do lote devolvido pela API (datas em ISO no JSON). */
export interface ProductionOrderDetail {
  id: string;
  restaurantId: string;
  code: string;
  status: ProductionStatus;
  sheetRevisionId: string;
  plannedWeight: number | null;
  plannedPortions: number | null;
  actualWeight: number | null;
  actualPortions: number | null;
  rejectedPortions: number | null;
  leftoverWeight: number | null;
  leftoverDestination: string | null;
  packagingCost: number | null;
  otherCosts: number | null;
  equipment: string | null;
  program: string | null;
  gn: string | null;
  batches: number | null;
  shift: string | null;
  team: string | null;
  startAt: string | null;
  endAt: string | null;
  notes: string | null;
  version: number;
  createdBy: string;
  closedBy: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
  sheet: ProductionOrderSheet;
  revision: ProductionOrderRevision;
  consumptions: ProductionConsumptionDetail[];
  controls: ProductionControlDetail[];
  outputs?: ProductionOutputDetail[];
  losses?: ProductionLossDetail[];
  wipCost?: number;
  isWip?: boolean;
  abnormalLossCost?: number;
  businessDate?: string | null;
  deviations?: ProductionOrderDeviation[];
  summary: LotSummary;
}

/** Opção do seletor de revisão aprovada em `/producao/novo`. */
export interface ApprovedRevisionOption {
  id: string;
  revisionNumber: number;
  sheetId: string;
  sheet: { id: string; code: string; name: string };
  yieldWeight: number | null;
  yieldUnit: Unit;
  yieldMode?: YieldMode;
  standardPortion: number | null;
  portionUnit: Unit;
  plannedPortions: number | null;
  leftoverPolicy: LeftoverPolicy;
  allocationMethod?: CostAllocationMethod;
  approvedAt: string | null;
  outputs?: SheetOutput[];
}

/** Entrada da prévia de necessidade de compra (`POST /technical-sheets/calculate`). */
export interface ProductionPreviewInput {
  revisionId: string;
  plannedPortions?: number;
  plannedWeight?: number;
}

/** Resposta da prévia (mesma forma de `SheetTotals`). */
export type ProductionPreview = SheetTotals;

/** Payload de criação do lote (`POST /production/orders`). */
export interface CreateProductionOrderInput {
  code: string;
  sheetRevisionId: string;
  plannedPortions?: number;
  plannedWeight?: number;
  notes?: string;
  team?: string;
  shift?: string;
}

/** Payload de planejamento (`PATCH /production/orders/:id`). */
export interface UpdateProductionOrderInput {
  version: number;
  plannedWeight?: number;
  plannedPortions?: number;
  packagingCost?: number;
  otherCosts?: number;
  equipment?: string;
  program?: string;
  gn?: string;
  batches?: number;
  shift?: string;
  team?: string;
  startAt?: string;
  notes?: string;
}

/** Estado do formulário de novo lote (valores ainda como strings). */
export interface NewLotValues {
  code: string;
  sheetRevisionId: string;
  targetMode: 'portions' | 'weight';
  portions: string;
  weight: string;
  notes: string;
  team: string;
  shift: string;
}

/** Estado do formulário de planejamento (valores ainda como strings). */
export interface PlanningValues {
  targetMode: 'portions' | 'weight';
  plannedPortions: string;
  plannedWeight: string;
  packagingCost: string;
  otherCosts: string;
  equipment: string;
  program: string;
  gn: string;
  batches: string;
  shift: string;
  team: string;
  startAt: string;
  notes: string;
}

/** Payload de consumo (`POST /production/orders/:id/consumptions`). */
export interface ConsumptionInput {
  ingredientId: string;
  quantity: number;
  unit: Unit;
  sourceLot?: string;
  notes?: string;
}

/** Payload de edição de consumo (`PATCH .../consumptions/:consumptionId`). */
export interface ConsumptionUpdateInput {
  quantity?: number;
  unit?: Unit;
  sourceLot?: string;
  notes?: string;
}

/** Payload de controle do diário (`POST /production/orders/:id/controls`). */
export interface ControlInput {
  type: ControlType;
  measuredAt: string; // ISO
  value: number;
  unit: string;
  limitMin?: number;
  limitMax?: number;
  popRef?: string;
  operator?: string;
  action?: string;
  notes?: string;
}

export interface CloseProductionOutputInput {
  sheetOutputId: string;
  goodQuantity: number;
  abnormalLossQuantity?: number;
  wasteQuantity?: number;
  notes?: string;
}

export interface ProductionLossEntryInput {
  sheetOutputId?: string;
  itemId?: string;
  quantity: number;
  unit?: Unit;
  reason: string;
}

/** Payload de fechamento (`POST /production/orders/:id/close`). */
export interface CloseProductionOrderInput {
  actualWeight?: number;
  actualPortions?: number;
  rejectedPortions?: number;
  leftoverDestination?: string;
  packagingCost?: number;
  otherCosts?: number;
  notes?: string;
  confirmDivergence?: boolean;
  outputs?: CloseProductionOutputInput[];
  abnormalLosses?: ProductionLossEntryInput[];
  wastes?: ProductionLossEntryInput[];
}

/** Payload de correção auditada (`POST /production/orders/:id/correct`). */
export interface CorrectProductionOrderInput extends CloseProductionOrderInput {
  version: number;
  equipment?: string;
  program?: string;
  gn?: string;
  batches?: number | null;
  shift?: string;
  team?: string;
}

/** Estado do formulário de consumo (valores ainda como strings). */
export interface ConsumptionValues {
  ingredientId: string;
  quantity: string;
  unit: Unit;
  sourceLot: string;
  notes: string;
}

/** Estado do formulário de controle (valores ainda como strings). */
export interface ControlValues {
  type: ControlType;
  measuredAt: string; // datetime-local
  value: string;
  unit: string;
  limitMin: string;
  limitMax: string;
  popRef: string;
  operator: string;
  action: string;
  notes: string;
}

/** Estado dos campos de uma saída no fechamento/correção (strings). */
export interface OutputQuantityValues {
  goodQuantity: string;
  abnormalLossQuantity: string;
  wasteQuantity: string;
  notes: string;
}

/** Valores por saída indexados pela chave `sheetOutputId ?? id`. */
export type OutputValues = Record<string, OutputQuantityValues>;

/** Estado do formulário de fechamento por saídas (strings). */
export interface CloseLotValues {
  outputs: OutputValues;
  leftoverDestination: string;
  packagingCost: string;
  otherCosts: string;
  notes: string;
}

/** Estado do formulário de fechamento legado (valores ainda como strings). */
export interface CloseValues {
  actualWeight: string;
  actualPortions: string;
  rejectedPortions: string;
  leftoverDestination: string;
  packagingCost: string;
  otherCosts: string;
  notes: string;
}

/** Estado do formulário de correção (fechamento + produção). */
export interface CorrectValues extends CloseValues {
  equipment: string;
  program: string;
  gn: string;
  batches: string;
  shift: string;
  team: string;
}
