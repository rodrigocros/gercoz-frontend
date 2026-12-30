export type CmvPeriodType = 'WEEKLY' | 'MONTHLY';
export type CmvPeriodStatus = 'OPEN' | 'CLOSED' | 'REOPENED';
export type CmvClass =
  | 'MATERIA_PRIMA'
  | 'INTERMEDIARIO'
  | 'WIP'
  | 'ACABADO';
export type CmvChannel = 'MESA' | 'BALCAO';
export type CmvGroupBy = 'item' | 'category' | 'channel';
export type CmvSource = 'LIVE' | 'SNAPSHOT';
export type CmvImpactKind =
  | 'SALE'
  | 'LOSS'
  | 'WASTE'
  | 'INTERNAL_CONSUMPTION'
  | 'ADJUSTMENT'
  | 'ABNORMAL_LOSS';

export interface ClassBalance {
  quantity: number;
  value: number;
}

export type InventoryClassValues = Record<CmvClass, ClassBalance>;

export interface ClassReconciliation {
  openingQuantity: number;
  openingValue: number;
  entriesQuantity: number;
  entriesValue: number;
  exitsQuantity: number;
  exitsValue: number;
  closingQuantity: number;
  closingValue: number;
  deviationQuantity: number;
  deviationValue: number;
}

export interface CmvCoverageItem {
  itemId: string;
  name: string;
  reason?: string;
}

export interface CmvPeriodRef {
  id: string;
  type: CmvPeriodType;
  periodKey: string;
  startDate: string;
  endDate: string;
  version: number;
}

export interface CmvSummary {
  period: CmvPeriodRef;
  salesNet: number;
  cmvTeorico: number;
  cmvEfetivo: number;
  cmvEfetivoVendas: number;
  grossMarginValue: number;
  grossMarginPct: number;
  consumoApuradoInventario: number;
  saidasConhecidas: number;
  desvioCmv: number;
  desvioTeoricoEfetivo: number;
  coverage: {
    required: number;
    counted: number;
    estimatedItems: number;
    pendingCount: number;
    percent: number;
  };
  warningsCount: number;
}

export interface CmvDayItemRow {
  itemId?: string;
  name?: string;
  categoryId?: string | null;
  categoryName?: string;
  channel?: CmvChannel | null;
  quantity: number;
  salesNet: number;
  cmvTeorico: number;
  cmvEfetivoVendas: number;
  losses: number;
  waste: number;
  internalConsumption: number;
  abnormalLoss: number;
  adjustments: number;
}

export interface CmvDayRow {
  date: string;
  salesNet: number;
  grossRevenue: number;
  discounts: number;
  cmvTeorico: number;
  cmvEfetivoVendas: number;
  losses: number;
  waste: number;
  internalConsumption: number;
  abnormalLoss: number;
  adjustments: number;
  items: CmvDayItemRow[];
}

export interface CmvRolledForwardMovement {
  itemId: string;
  name: string;
  type: string;
  quantity: number;
  value: number;
  businessDate: string;
  reason: string;
}

export interface CmvClassItemValue {
  itemId: string;
  name: string;
  categoryId: string | null;
  categoryName: string;
  class: CmvClass;
  quantity: number;
  value: number;
  estimated?: boolean;
}

export interface CmvWipOrderSnapshot {
  orderId: string;
  overhead: number;
  consumptionValue: number;
  value: number;
  quantity: number;
}

export interface CmvSnapshotPayload {
  period: CmvPeriodRef & { startDate: string; endDate: string };
  coverage: {
    required: number;
    counted: number;
    estimatedItems: number;
    pending: Array<{ itemId: string; name: string; reason: string }>;
  };
  opening: InventoryClassValues;
  closing: InventoryClassValues;
  purchasesNet: number;
  conversionCosts: number;
  production: {
    inputs: number;
    outputs: number;
    wipDelta: number;
    abnormalLoss: number;
    waste: number;
  };
  wipOrders: CmvWipOrderSnapshot[];
  sales: {
    grossRevenue: number;
    discounts: number;
    netRevenue: number;
    orders: number;
    items: number;
  };
  cmvTeorico: number;
  cmvEfetivoVendas: number;
  losses: {
    loss: number;
    waste: number;
    internalConsumption: number;
    abnormalLoss: number;
  };
  adjustments: {
    positive: number;
    negative: number;
    netOutflow: number;
  };
  consumoApuradoInventario: number;
  saidasConhecidas: number;
  desvioCmv: number;
  desvioTeoricoEfetivo: number;
  byClass: Record<CmvClass, ClassReconciliation>;
  byCategory: Array<{
    categoryId: string | null;
    categoryName: string;
    cmvTeorico: number;
    cmvEfetivoVendas: number;
    salesNet: number;
    desvio: number;
  }>;
  byChannel: Array<{
    channel: CmvChannel;
    salesNet: number;
    cmvTeorico: number;
    cmvEfetivoVendas: number;
  }>;
  byItem: Array<{
    itemId: string;
    name: string;
    categoryId: string | null;
    categoryName: string;
    quantitySold: number;
    quantity: number;
    salesNet: number;
    cmvTeorico: number;
    cmvEfetivoVendas: number;
    losses: number;
    waste: number;
    internalConsumption: number;
    abnormalLoss: number;
    adjustments: number;
    margin: number;
  }>;
  byDay: CmvDayRow[];
  topImpacts: Array<{
    itemId: string;
    name: string;
    kind: CmvImpactKind;
    value: number;
    quantity: number;
  }>;
  rolledForwardMovements: CmvRolledForwardMovement[];
  warnings: string[];
  openingItems?: CmvClassItemValue[];
  closingItems?: CmvClassItemValue[];
}

export interface CmvSnapshot {
  id: string;
  periodId: string;
  version: number;
  payload: CmvSnapshotPayload;
  summary: CmvSummary;
  createdBy: string;
  createdAt: string | null;
}

export interface CmvPeriod {
  id: string;
  restaurantId: string;
  type: CmvPeriodType;
  periodKey: string;
  startDate: string;
  endDate: string;
  status: CmvPeriodStatus;
  version: number;
  closedBy: string | null;
  closedAt: string | null;
  reopenedBy: string | null;
  reopenedAt: string | null;
  reopenReason: string | null;
  latestSnapshot: CmvSnapshot | null;
}

export interface CmvPeriodDetail extends CmvPeriod {
  snapshots: CmvSnapshot[];
}

export interface CmvBreakdownRow {
  itemId?: string;
  categoryId?: string | null;
  channel?: CmvChannel;
  label: string;
  quantity: number;
  salesNet: number;
  cmvTeorico: number;
  cmvEfetivoVendas: number;
  losses: number;
  waste: number;
  internalConsumption: number;
  abnormalLoss: number;
  adjustments: number;
}

export interface CmvDailyDay {
  date: string;
  source: CmvSource;
  periodId: string | null;
  periodType: CmvPeriodType | null;
  snapshotVersion: number | null;
  salesNet: number;
  grossRevenue: number;
  discounts: number;
  cmvTeorico: number;
  cmvEfetivoVendas: number;
  losses: number;
  waste: number;
  internalConsumption: number;
  abnormalLoss: number;
  adjustments: number;
  breakdown: CmvBreakdownRow[];
}

export interface CmvSummaryPeriodRef {
  id: string;
  type: CmvPeriodType;
  periodKey: string;
  version: number;
  status: CmvPeriodStatus;
  startDate: string;
  endDate: string;
}

export interface CmvSummaryResponse {
  period: { from: string; to: string };
  source: CmvSource;
  base?: string;
  status: 'OPEN' | 'CLOSED';
  salesNet: number;
  cmvTeorico: number;
  cmvEfetivo: number;
  cmvEfetivoVendas: number;
  grossMarginValue: number;
  grossMarginPct: number;
  consumoApuradoInventario: number;
  saidasConhecidas: number;
  desvioCmv: number;
  desvioTeoricoEfetivo: number;
  coverage: {
    required: number;
    counted: number;
    estimatedItems: number;
    pendingCount: number;
    percent: number;
  };
  warningsCount: number;
  periods: CmvSummaryPeriodRef[];
}

export interface CmvOpeningInfo {
  valid: boolean;
  source: string | null;
  previousPeriodId?: string;
}

export interface CmvCoverageView {
  required: number;
  counted: number;
  estimatedItems: number;
  missing: Array<{ itemId: string; name: string }>;
  pending: CmvCoverageItem[];
  estimated: Array<{ itemId: string; name: string }>;
  percent: number;
}

export interface CmvBlockers {
  canClose: boolean;
  missingCoverage: Array<{ itemId: string; name: string }>;
  pending: CmvCoverageItem[];
  openCounts: Array<Record<string, unknown>>;
  openingIssue?: string;
}

export interface CmvPreview {
  period: CmvPeriod;
  coverage: CmvCoverageView;
  opening: CmvOpeningInfo;
  blockers: CmvBlockers;
  payload: CmvSnapshotPayload;
}

export interface CmvSalesCompositionRow {
  itemId: string;
  name: string;
  categoryId: string | null;
  categoryName: string;
  quantity: number;
  salesNet: number;
  cmvTeorico: number;
  cmvEfetivoVendas: number;
  marginValue: number;
  marginPct: number;
}

export interface CmvSummaryQueryParams {
  date?: string;
  from?: string;
  to?: string;
}

export interface CmvDailyQueryParams {
  from: string;
  to: string;
  groupBy: CmvGroupBy;
}

export interface CmvPeriodFilters {
  type?: CmvPeriodType;
  status?: CmvPeriodStatus;
}

export interface EnsurePeriodInput {
  type: CmvPeriodType;
  date: string;
}

export interface ClosePeriodInput {
  id: string;
  openingZero?: boolean;
}

export interface ReopenPeriodInput {
  id: string;
  reason: string;
}

export const CMV_CLASS_LABELS: Record<CmvClass, string> = {
  MATERIA_PRIMA: 'MP — Matéria-prima',
  INTERMEDIARIO: 'INT — Intermediário',
  WIP: 'WIP — Em andamento',
  ACABADO: 'PA — Produto acabado',
};

export const CMV_CLASS_ORDER: CmvClass[] = [
  'MATERIA_PRIMA',
  'INTERMEDIARIO',
  'WIP',
  'ACABADO',
];

export const CMV_PERIOD_TYPE_LABELS: Record<CmvPeriodType, string> = {
  WEEKLY: 'Semanal',
  MONTHLY: 'Mensal',
};

export const CMV_PERIOD_STATUS_LABELS: Record<CmvPeriodStatus, string> = {
  OPEN: 'Aberto',
  CLOSED: 'Fechado',
  REOPENED: 'Reaberto',
};

export const CMV_GROUP_BY_LABELS: Record<CmvGroupBy, string> = {
  item: 'Produto',
  category: 'Categoria',
  channel: 'Canal',
};

export const CMV_CHANNEL_LABELS: Record<CmvChannel, string> = {
  MESA: 'Mesa',
  BALCAO: 'Balcão',
};
