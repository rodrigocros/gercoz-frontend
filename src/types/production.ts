import type {
  LeftoverPolicy,
  RevisionStatus,
  SheetTotals,
  Unit,
} from '@/types/technical-sheet';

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
export type ProductionAction = 'edit-plan' | 'start' | 'cancel' | 'export';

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
  leftoverWeight: number | null;
  leftoverValue: number;
  costTotal: number;
  costComplete: boolean;
  missingPrices: string[];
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
  standardPortion: number | null;
  portionUnit: Unit;
  plannedPortions: number | null;
  leftoverPolicy: LeftoverPolicy;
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
  lineCost: number | null;
  notes: string | null;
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
  standardPortion: number | null;
  portionUnit: Unit;
  plannedPortions: number | null;
  leftoverPolicy: LeftoverPolicy;
  approvedAt: string | null;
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
