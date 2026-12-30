import type { InventoryFrequency } from './item';
import type { Unit } from './technical-sheet';

export type { InventoryFrequency };
export type InventoryView = 'blind' | 'manager';

export type InventoryCountType =
  | 'DAILY'
  | 'WEEKLY'
  | 'MONTHLY'
  | 'EXTRAORDINARY';

export const INVENTORY_COUNT_TYPES: InventoryCountType[] = [
  'DAILY',
  'WEEKLY',
  'MONTHLY',
  'EXTRAORDINARY',
];

export const INVENTORY_COUNT_TYPE_LABELS: Record<
  InventoryCountType,
  string
> = {
  DAILY: 'Diária',
  WEEKLY: 'Semanal',
  MONTHLY: 'Mensal',
  EXTRAORDINARY: 'Extraordinária',
};

export const inventoryCountTypeLabel = (
  type: InventoryCountType | string | null | undefined,
): string => {
  if (!type) return '—';
  return INVENTORY_COUNT_TYPE_LABELS[type as InventoryCountType] ?? type;
};

export type InventoryCountStatus =
  | 'OPEN'
  | 'COUNTING'
  | 'REVIEW'
  | 'VALIDATED'
  | 'CANCELLED';

export const INVENTORY_COUNT_STATUSES: InventoryCountStatus[] = [
  'OPEN',
  'COUNTING',
  'REVIEW',
  'VALIDATED',
  'CANCELLED',
];

export const INVENTORY_COUNT_STATUS_LABELS: Record<
  InventoryCountStatus,
  string
> = {
  OPEN: 'Aberta',
  COUNTING: 'Em contagem',
  REVIEW: 'Em revisão',
  VALIDATED: 'Validada',
  CANCELLED: 'Cancelada',
};

export const inventoryCountStatusLabel = (
  status: InventoryCountStatus | string | null | undefined,
): string => {
  if (!status) return '—';
  return INVENTORY_COUNT_STATUS_LABELS[status as InventoryCountStatus] ?? status;
};

export type InventoryCountStatusVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline';

export const inventoryCountStatusVariant = (
  status: InventoryCountStatus | string | null | undefined,
): InventoryCountStatusVariant => {
  switch (status) {
    case 'COUNTING':
      return 'default';
    case 'REVIEW':
      return 'secondary';
    case 'VALIDATED':
      return 'secondary';
    case 'CANCELLED':
      return 'destructive';
    default:
      return 'outline';
  }
};

export type InventoryCountItemStatus =
  | 'PENDING'
  | 'COUNTED'
  | 'RECOUNT_REQUIRED'
  | 'VALIDATED'
  | 'EXCLUDED';

export const INVENTORY_COUNT_ITEM_STATUS_LABELS: Record<
  InventoryCountItemStatus,
  string
> = {
  PENDING: 'Não contado',
  COUNTED: 'Contado',
  RECOUNT_REQUIRED: 'Recontagem solicitada',
  VALIDATED: 'Validado',
  EXCLUDED: 'Excluído',
};

export const inventoryCountItemStatusLabel = (
  status: InventoryCountItemStatus | string | null | undefined,
): string => {
  if (!status) return '—';
  return (
    INVENTORY_COUNT_ITEM_STATUS_LABELS[
      status as InventoryCountItemStatus
    ] ?? status
  );
};

export const inventoryViewForRole = (role: string | null | undefined): InventoryView =>
  role === 'ADMIN' || role === 'CHEF' ? 'manager' : 'blind';

export interface ScheduleLastValidated {
  countId: string;
  type: InventoryCountType;
  businessDate: string | null;
  validatedAt: string | null;
}

export interface ScheduleOpenCount {
  countId: string;
  status: InventoryCountStatus;
}

export interface ScheduleItem {
  itemId: string;
  name: string;
  unit: Unit;
  frequency: InventoryFrequency;
  stock?: number;
  sector: string | null;
  categoryId: string | null;
  categoryName: string | null;
  lastValidated: ScheduleLastValidated | null;
  openCount: ScheduleOpenCount | null;
}

export interface ScheduleGroup {
  frequency: InventoryFrequency;
  sector: string | null;
  categoryId: string | null;
  categoryName: string | null;
  items: ScheduleItem[];
}

export interface InventorySchedule {
  date: string;
  weekKey: string;
  monthKey: string;
  groups: ScheduleGroup[];
}

export interface BlindCountItem {
  itemId: string;
  name: string;
  unit: Unit | null;
  status: InventoryCountItemStatus;
  countedQuantity: number | null;
  recountQuantity: number | null;
  notes: string | null;
  countedAt: string | null;
  recountAt?: string | null;
}

export interface BlindCount {
  id: string;
  type: InventoryCountType;
  status: InventoryCountStatus;
  scheduledFor: string | null;
  cutoffAt: string;
  businessDate: string | null;
  notes: string | null;
  items: BlindCountItem[];
}

export interface ManagerCountItemInfo {
  id: string;
  name: string;
  unit: Unit;
  stock: number;
  costPrice: number;
  categoryId: string | null;
  categoryName: string | null;
  storageSector: string | null;
}

export interface ManagerCountItem {
  id: string;
  itemId: string;
  status: InventoryCountItemStatus;
  expectedQuantity: number;
  countedQuantity: number | null;
  countedUnit: Unit | null;
  countedUnitCost: number | null;
  countedBy: string | null;
  countedAt: string | null;
  recountQuantity: number | null;
  recountBy: string | null;
  recountAt: string | null;
  movedDuringCount: boolean;
  movementNote: string | null;
  divergenceQuantity: number | null;
  adjustmentQuantity: number | null;
  adjustmentApprovedBy: string | null;
  adjustmentApprovedAt: string | null;
  adjustmentMovementId: string | null;
  adjustmentReason: string | null;
  exclusionReason: string | null;
  notes: string | null;
  item: ManagerCountItemInfo | null;
}

export interface ManagerCount {
  id: string;
  restaurantId: string;
  type: InventoryCountType;
  status: InventoryCountStatus;
  scheduledFor: string | null;
  cutoffAt: string;
  businessDate: string | null;
  createdBy: string;
  validatedBy: string | null;
  validatedAt: string | null;
  notes: string | null;
  items: ManagerCountItem[];
}

export type InventoryCountView = ManagerCount | BlindCount;

export interface SectorPolicy {
  id: string;
  sector: string;
  frequency: InventoryFrequency;
}

export interface CreateCountScope {
  sector?: string;
  categoryId?: string;
  frequency?: InventoryFrequency;
}

export interface CreateCountInput {
  type: InventoryCountType;
  itemIds?: string[];
  scope?: CreateCountScope;
  scheduledFor?: string;
  notes?: string;
}

export interface CountItemInput {
  quantity?: number | null;
  unit?: Unit;
  unitCost?: number;
  recount?: boolean;
  notes?: string;
}

export interface CountItemAdjustmentInput {
  itemId: string;
  approve: boolean;
  reason?: string;
  unitCost?: number;
}

export interface ValidateCountInput {
  approveAdjustments?: boolean;
  itemAdjustments?: CountItemAdjustmentInput[];
  openingZero?: boolean;
}

export interface UpsertSectorPolicyInput {
  sector: string;
  frequency: InventoryFrequency;
}

export interface InventoryCountFilters {
  type?: InventoryCountType;
  status?: InventoryCountStatus;
  view?: InventoryView;
}
