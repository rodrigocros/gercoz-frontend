export type FactorKind = 'FC' | 'FCO' | 'GLOBAL';

export type FactorStatus = 'REFERENCE' | 'MEASURED' | 'APPROVED' | 'INACTIVE';

export interface YieldFactor {
  id: string;
  restaurantId: string;
  ingredientId: string | null;
  kind: FactorKind;
  value: number;
  cut: string | null;
  method: string | null;
  equipment: string | null;
  weighingPoint: string | null;
  source: string | null;
  sourceRef: string | null;
  notes: string | null;
  sampleSize: number | null;
  validFrom: string | null;
  validTo: string | null;
  status: FactorStatus;
  createdBy: string;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface YieldTrial {
  id: string;
  restaurantId: string;
  sheetRevisionId: string | null;
  ingredientId: string | null;
  factorId: string | null;
  lotCode: string | null;
  operator: string | null;
  method: string | null;
  equipment: string | null;
  weighingPoint: string | null;
  notes: string | null;
  performedAt: string;
  pb: number;
  pl: number;
  pc: number;
  trimmings: number | null;
  broth: number | null;
  fc: number;
  fco: number;
  globalYield: number;
  createdAt: string;
}

/** Espelha CreateYieldFactorDto (datas em ISO). */
export interface FactorInput {
  ingredientId?: string;
  kind: FactorKind;
  value: number;
  cut?: string;
  method?: string;
  equipment?: string;
  weighingPoint?: string;
  source?: string;
  sourceRef?: string;
  sampleSize?: number;
  validFrom?: string;
  validTo?: string;
  notes?: string;
}

/** Espelha CreateYieldTrialDto: apenas as massas; FC/FCo/global são calculados no servidor. */
export interface TrialInput {
  sheetRevisionId?: string;
  ingredientId?: string;
  factorId?: string;
  lotCode?: string;
  performedAt: string;
  operator?: string;
  method?: string;
  equipment?: string;
  weighingPoint?: string;
  pb: number;
  pl: number;
  pc: number;
  trimmings?: number;
  broth?: number;
  notes?: string;
}

/** Espelha AggregateTrialsDto. */
export interface AggregateCriteria {
  ingredientId: string;
  method?: string;
  equipment?: string;
  weighingPoint?: string;
  performedFrom?: string;
  performedTo?: string;
}

export interface AggregatedTrials {
  count: number;
  totalPb: number;
  totalPl: number;
  totalPc: number;
  fc: number | null;
  fco: number | null;
  globalYield: number | null;
  minFco: number | null;
  maxFco: number | null;
}

/** Espelha CreateFactorFromTrialsDto. */
export interface MeasuredFactorInput {
  kind: FactorKind;
  ingredientId: string;
  method?: string;
  equipment?: string;
  weighingPoint?: string;
  performedFrom?: string;
  performedTo?: string;
  source?: string;
  sourceRef?: string;
  validFrom?: string;
  validTo?: string;
  notes?: string;
}
