import type { ProductionStatus } from './production';

export type DeviationStatus =
  | 'OPEN' | 'CONTAINED' | 'IN_TREATMENT' | 'IN_VERIFICATION' | 'CLOSED';
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

/** Ações da tela de detalhe (a transição `verify` vira `advance-verification`). */
export type DeviationPageAction =
  | 'contain' | 'treat' | 'advance-verification' | 'verify' | 'close' | 'reopen';
export type DeviationTransitionAction = 'contain' | 'treat' | 'verify' | 'reopen';

export interface DeviationOrderRef {
  id: string;
  code: string;
  status?: ProductionStatus;
}

export interface DeviationIngredientRef {
  id: string;
  name: string;
  unit: string;
}

export type DeviationMovementType = 'LOSS' | 'ADJUSTMENT';

export interface DeviationSummary {
  id: string;
  code: string;
  status: DeviationStatus;
  severity: Severity;
  requirement: string;
  responsible: string;
  dueAt: string;
  newDueAt: string | null;
  openedAt: string;
  order: DeviationOrderRef | null;
  ingredient: DeviationIngredientRef | null;
}

export interface DeviationEvent {
  id: string;
  fromStatus: DeviationStatus | null;
  toStatus: DeviationStatus;
  userId: string;
  userName: string;
  at: string;
  notes: string | null;
}

export interface DeviationDetail extends Omit<DeviationSummary, 'order'> {
  orderId: string | null;
  order: DeviationOrderRef | null;
  ingredientId: string | null;
  ingredient: DeviationIngredientRef | null;
  originStep: string | null;
  impactedQuantity: number | null;
  impactedUnit: string | null;
  description: string;
  containment: string | null;
  cause: string | null;
  correctiveAction: string | null;
  disposition: string | null;
  verificationMethod: string | null;
  verificationResult: string | null;
  verificationPassed: boolean | null;
  evidence: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  closedAt: string | null;
  reopenedAt: string | null;
  version: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  events: DeviationEvent[];
}

export interface DeviationListFilters {
  status?: DeviationStatus;
  severity?: Severity;
  orderId?: string;
}

export interface CreateDeviationInput {
  orderId?: string;
  ingredientId?: string;
  originStep?: string;
  requirement: string;
  severity: Severity;
  impactedQuantity?: number;
  impactedUnit?: string;
  description: string;
  responsible: string;
  dueAt: string;
}

export interface DeviationTransitionInput {
  action: DeviationTransitionAction;
  version: number;
  containment?: string;
  cause?: string;
  correctiveAction?: string;
  disposition?: string;
  newDueAt?: string;
  notes?: string;
}

export interface VerifyDeviationInput {
  version: number;
  verificationMethod: string;
  verificationResult: string;
  evidence: string;
  verificationPassed: boolean;
  notes?: string;
}

export interface CloseDeviationInput {
  version: number;
  disposition?: string;
  notes?: string;
}

export interface CreateDeviationValues {
  orderId: string;
  ingredientId: string;
  originStep: string;
  requirement: string;
  severity: Severity | '';
  impactedQuantity: string;
  impactedUnit: string;
  description: string;
  responsible: string;
  dueAt: string;
}

export interface DeviationActionValues {
  containment: string;
  cause: string;
  correctiveAction: string;
  disposition: string;
  newDueAt: string;
  notes: string;
}

export interface VerifyDeviationValues {
  verificationMethod: string;
  verificationResult: string;
  evidence: string;
  verificationPassed: 'true' | 'false' | '';
  notes: string;
}

export interface CloseDeviationValues {
  disposition: string;
  notes: string;
}

export interface GenerateDeviationMovementInput {
  type: DeviationMovementType;
  quantity: number;
  notes?: string;
}

export interface GenerateDeviationMovementValues {
  type: DeviationMovementType;
  quantity: string;
  notes: string;
}
