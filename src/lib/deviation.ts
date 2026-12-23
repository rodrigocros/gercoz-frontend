import { dateTimeLocalToIso } from '@/lib/datetime';
import { parseDecimal } from '@/lib/number';
import type {
  CloseDeviationInput,
  CloseDeviationValues,
  CreateDeviationInput,
  CreateDeviationValues,
  DeviationActionValues,
  DeviationMovementType,
  GenerateDeviationMovementInput,
  GenerateDeviationMovementValues,
  DeviationPageAction,
  DeviationStatus,
  DeviationSummary,
  DeviationTransitionAction,
  DeviationTransitionInput,
  Severity,
  VerifyDeviationInput,
  VerifyDeviationValues,
} from '@/types/deviation';

export const deviationStatusLabel = (status: DeviationStatus): string => {
  switch (status) {
    case 'OPEN':
      return 'Aberto';
    case 'CONTAINED':
      return 'Contido';
    case 'IN_TREATMENT':
      return 'Em tratamento';
    case 'IN_VERIFICATION':
      return 'Em verificação';
    case 'CLOSED':
      return 'Encerrado';
  }
};

export const deviationStatusVariant = (
  status: DeviationStatus,
): 'default' | 'secondary' | 'outline' => {
  switch (status) {
    case 'OPEN':
      return 'default';
    case 'CONTAINED':
    case 'IN_TREATMENT':
      return 'secondary';
    case 'IN_VERIFICATION':
    case 'CLOSED':
      return 'outline';
  }
};

export const severityLabel = (severity: Severity): string => {
  switch (severity) {
    case 'LOW':
      return 'Baixa';
    case 'MEDIUM':
      return 'Média';
    case 'HIGH':
      return 'Alta';
    case 'CRITICAL':
      return 'Crítica';
  }
};

export const severityVariant = (
  severity: Severity,
): 'default' | 'secondary' | 'destructive' | 'outline' => {
  switch (severity) {
    case 'LOW':
      return 'outline';
    case 'MEDIUM':
      return 'secondary';
    case 'HIGH':
      return 'default';
    case 'CRITICAL':
      return 'destructive';
  }
};

const PAGE_ACTIONS: Record<DeviationStatus, readonly DeviationPageAction[]> = {
  OPEN: ['contain'],
  CONTAINED: ['treat'],
  IN_TREATMENT: ['treat', 'advance-verification'],
  IN_VERIFICATION: ['verify', 'close'],
  CLOSED: ['reopen'],
};

export const deviationPageActions = (
  status: DeviationStatus,
): DeviationPageAction[] => [...PAGE_ACTIONS[status]];

export const effectiveDueAt = (d: {
  dueAt: string | null;
  newDueAt: string | null;
}): string | null => d.newDueAt ?? d.dueAt;

export const isDeviationOverdue = (
  deviation: Pick<DeviationSummary, 'status' | 'dueAt' | 'newDueAt'>,
  now: Date = new Date(),
): boolean => {
  if (deviation.status === 'CLOSED') return false;
  const effective = effectiveDueAt(deviation);
  if (!effective) return false;
  return new Date(effective) < now;
};

export const validateCreateDeviation = (
  values: CreateDeviationValues,
): Partial<
  Record<
    'requirement' | 'severity' | 'impactedUnit' | 'description' | 'responsible' | 'dueAt',
    string
  >
> => {
  const errors: Partial<
    Record<
      'requirement' | 'severity' | 'impactedUnit' | 'description' | 'responsible' | 'dueAt',
      string
    >
  > = {};

  if (!values.requirement.trim()) errors.requirement = 'Informe o requisito';
  if (!values.severity) errors.severity = 'Escolha a gravidade';

  if (parseDecimal(values.impactedQuantity) !== undefined && !values.impactedUnit.trim()) {
    errors.impactedUnit = 'Informe a unidade da quantidade impactada';
  }

  if (!values.description.trim()) errors.description = 'Informe a descrição';
  if (!values.responsible.trim()) errors.responsible = 'Informe o responsável';
  if (!values.dueAt.trim()) errors.dueAt = 'Informe o prazo';

  return errors;
};

export const buildCreateDeviationInput = (
  values: CreateDeviationValues,
): CreateDeviationInput => {
  const input: CreateDeviationInput = {
    requirement: values.requirement.trim(),
    severity: values.severity as Severity,
    description: values.description.trim(),
    responsible: values.responsible.trim(),
    dueAt: dateTimeLocalToIso(values.dueAt.trim()),
  };

  if (values.orderId.trim()) input.orderId = values.orderId.trim();
  if (values.ingredientId.trim()) input.ingredientId = values.ingredientId.trim();
  if (values.originStep.trim()) input.originStep = values.originStep.trim();

  const quantity = parseDecimal(values.impactedQuantity);
  if (quantity !== undefined) input.impactedQuantity = quantity;

  if (values.impactedUnit.trim()) input.impactedUnit = values.impactedUnit.trim();

  return input;
};

export const validateTransition = (
  action: DeviationTransitionAction,
  values: DeviationActionValues,
): Partial<
  Record<'containment' | 'cause' | 'correctiveAction' | 'newDueAt' | 'notes', string>
> => {
  const errors: Partial<
    Record<'containment' | 'cause' | 'correctiveAction' | 'newDueAt' | 'notes', string>
  > = {};

  if (action === 'contain') {
    if (!values.containment.trim()) errors.containment = 'Informe a contenção';
  } else if (action === 'treat') {
    if (!values.cause.trim()) errors.cause = 'Informe a causa';
    if (!values.correctiveAction.trim()) {
      errors.correctiveAction = 'Informe a ação corretiva';
    }
  } else if (action === 'reopen') {
    const newDueAt = values.newDueAt.trim();
    if (!newDueAt) {
      errors.newDueAt = 'Informe um novo prazo';
    } else if (!(new Date(newDueAt) > new Date())) {
      errors.newDueAt = 'Informe um novo prazo futuro';
    }
    if (!values.notes.trim()) errors.notes = 'Informe a justificativa da reabertura';
  }

  return errors;
};

export const buildTransitionInput = (
  action: DeviationTransitionAction,
  version: number,
  values: DeviationActionValues,
): DeviationTransitionInput => {
  const input: DeviationTransitionInput = { action, version };

  if (values.containment.trim()) input.containment = values.containment.trim();
  if (values.cause.trim()) input.cause = values.cause.trim();
  if (values.correctiveAction.trim()) {
    input.correctiveAction = values.correctiveAction.trim();
  }
  if (values.disposition.trim()) input.disposition = values.disposition.trim();
  if (values.newDueAt.trim()) input.newDueAt = dateTimeLocalToIso(values.newDueAt.trim());
  if (values.notes.trim()) input.notes = values.notes.trim();

  return input;
};

export const validateVerify = (
  values: VerifyDeviationValues,
): Partial<
  Record<
    'verificationMethod' | 'verificationResult' | 'evidence' | 'verificationPassed',
    string
  >
> => {
  const errors: Partial<
    Record<
      'verificationMethod' | 'verificationResult' | 'evidence' | 'verificationPassed',
      string
    >
  > = {};

  if (!values.verificationMethod.trim()) {
    errors.verificationMethod = 'Informe o método de verificação';
  }
  if (!values.verificationResult.trim()) {
    errors.verificationResult = 'Informe o resultado da verificação';
  }
  if (!values.evidence.trim()) errors.evidence = 'Informe a evidência';
  if (!values.verificationPassed) {
    errors.verificationPassed = 'Informe se a eficácia foi comprovada';
  }

  return errors;
};

export const buildVerifyInput = (
  version: number,
  values: VerifyDeviationValues,
): VerifyDeviationInput => {
  const input: VerifyDeviationInput = {
    version,
    verificationMethod: values.verificationMethod.trim(),
    verificationResult: values.verificationResult.trim(),
    evidence: values.evidence.trim(),
    verificationPassed: values.verificationPassed === 'true',
  };

  if (values.notes.trim()) input.notes = values.notes.trim();

  return input;
};

export const validateClose = (
  values: CloseDeviationValues,
): Partial<Record<'disposition' | 'notes', string>> => {
  void values;
  return {};
};

export const buildCloseInput = (
  version: number,
  values: CloseDeviationValues,
): CloseDeviationInput => {
  const input: CloseDeviationInput = { version };

  if (values.disposition.trim()) input.disposition = values.disposition.trim();
  if (values.notes.trim()) input.notes = values.notes.trim();

  return input;
};

export const deviationMovementTypeLabel = (
  type: DeviationMovementType,
): string => (type === 'LOSS' ? 'Perda' : 'Ajuste');

export const validateGenerateDeviationMovement = (
  values: GenerateDeviationMovementValues,
): Partial<Record<'type' | 'quantity' | 'notes', string>> => {
  const errors: Partial<Record<'type' | 'quantity' | 'notes', string>> = {};

  if (values.type !== 'LOSS' && values.type !== 'ADJUSTMENT') {
    errors.type = 'Escolha o tipo de movimentação';
  }

  const quantity = parseDecimal(values.quantity);
  if (quantity === undefined) {
    errors.quantity = 'Informe a quantidade';
  } else if (quantity <= 0) {
    errors.quantity = 'A quantidade deve ser maior que zero';
  }

  return errors;
};

export const buildGenerateDeviationMovementInput = (
  values: GenerateDeviationMovementValues,
): GenerateDeviationMovementInput => {
  const input: GenerateDeviationMovementInput = {
    type: values.type,
    quantity: parseDecimal(values.quantity) ?? 0,
  };

  if (values.notes.trim()) input.notes = values.notes.trim();

  return input;
};
