import { dateTimeLocalToIso } from '@/lib/datetime';
import { parseDecimal } from '@/lib/number';
import type { LeftoverPolicy } from '@/types/technical-sheet';
import type {
  CloseProductionOrderInput,
  CloseValues,
  ConsumptionInput,
  ConsumptionUpdateInput,
  ConsumptionValues,
  ControlInput,
  ControlType,
  ControlValues,
  CorrectProductionOrderInput,
  CorrectValues,
  CreateProductionOrderInput,
  NewLotValues,
  PlanningValues,
  ProductionAction,
  ProductionControlDetail,
  ProductionOrderDetail,
  ProductionRole,
  ProductionStatus,
  UpdateProductionOrderInput,
} from '@/types/production';

export type ProductionStatusVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'outline';

export const productionStatusLabel = (status: ProductionStatus): string => {
  switch (status) {
    case 'PLANNED':
      return 'Planejado';
    case 'IN_PROGRESS':
      return 'Em andamento';
    case 'CLOSED':
      return 'Fechado';
    case 'CANCELLED':
      return 'Cancelado';
  }
};

export const productionStatusVariant = (
  status: ProductionStatus,
): ProductionStatusVariant => {
  switch (status) {
    case 'PLANNED':
      return 'secondary';
    case 'IN_PROGRESS':
      return 'default';
    case 'CLOSED':
      return 'outline';
    case 'CANCELLED':
      return 'destructive';
  }
};

export const controlTypeLabel = (type: ControlType): string => {
  switch (type) {
    case 'TEMPERATURE':
      return 'Temperatura';
    case 'TIME':
      return 'Tempo';
    case 'WEIGHT':
      return 'Peso';
    case 'PH':
      return 'pH';
    case 'SENSORY':
      return 'Sensorial';
    case 'OTHER':
      return 'Outro';
  }
};

export const allowedActions = (
  status: ProductionStatus,
  role: ProductionRole,
): ProductionAction[] => {
  if (role !== 'ADMIN' && role !== 'CHEF') {
    return ['export'];
  }

  switch (status) {
    case 'PLANNED':
      return ['edit-plan', 'start', 'cancel', 'export'];
    case 'IN_PROGRESS':
      return ['close', 'cancel', 'export'];
    case 'CLOSED':
      return role === 'ADMIN' ? ['export', 'correct'] : ['export'];
    case 'CANCELLED':
      return ['export'];
  }
};

const pad = (n: number): string => String(n).padStart(2, '0');

export const suggestedLotCode = (now: Date): string =>
  `LOTE-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate(),
  )}-${pad(now.getHours())}${pad(now.getMinutes())}`;

export const validateNewLot = (
  values: NewLotValues,
): Partial<Record<'code' | 'sheetRevisionId' | 'portions' | 'weight', string>> => {
  const errors: Partial<
    Record<'code' | 'sheetRevisionId' | 'portions' | 'weight', string>
  > = {};

  if (!values.code.trim()) {
    errors.code = 'Informe o código do lote';
  }

  if (!values.sheetRevisionId) {
    errors.sheetRevisionId = 'Escolha a revisão aprovada';
  }

  if (values.targetMode === 'portions') {
    const portions = Number(values.portions.trim());
    if (!values.portions.trim() || !Number.isInteger(portions) || portions <= 0) {
      errors.portions = 'Informe as porções (inteiro maior que zero)';
    }
  } else {
    const weight = parseDecimal(values.weight);
    if (weight === undefined || weight <= 0) {
      errors.weight = 'Informe o peso (maior que zero)';
    }
  }

  return errors;
};

export const buildCreateInput = (
  values: NewLotValues,
): CreateProductionOrderInput => {
  const input: CreateProductionOrderInput = {
    code: values.code.trim(),
    sheetRevisionId: values.sheetRevisionId,
  };

  if (values.targetMode === 'portions') {
    const portions = Number(values.portions.trim());
    if (Number.isInteger(portions)) {
      input.plannedPortions = portions;
    }
  } else {
    const weight = parseDecimal(values.weight);
    if (weight !== undefined) {
      input.plannedWeight = weight;
    }
  }

  if (values.notes.trim()) input.notes = values.notes.trim();
  if (values.team.trim()) input.team = values.team.trim();
  if (values.shift.trim()) input.shift = values.shift.trim();

  return input;
};

export const buildPlanningInput = (
  detail: Pick<ProductionOrderDetail, 'version'>,
  values: PlanningValues,
): UpdateProductionOrderInput => {
  const input: UpdateProductionOrderInput = { version: detail.version };

  if (values.plannedPortions.trim()) {
    const portions = Number(values.plannedPortions.trim());
    if (Number.isInteger(portions)) {
      input.plannedPortions = portions;
    }
  }

  const plannedWeight = parseDecimal(values.plannedWeight);
  if (plannedWeight !== undefined) {
    input.plannedWeight = plannedWeight;
  }

  const packagingCost = parseDecimal(values.packagingCost);
  if (packagingCost !== undefined) {
    input.packagingCost = packagingCost;
  }

  const otherCosts = parseDecimal(values.otherCosts);
  if (otherCosts !== undefined) {
    input.otherCosts = otherCosts;
  }

  if (values.equipment.trim()) input.equipment = values.equipment.trim();
  if (values.program.trim()) input.program = values.program.trim();
  if (values.gn.trim()) input.gn = values.gn.trim();

  if (values.batches.trim()) {
    const batches = Number(values.batches.trim());
    if (Number.isInteger(batches)) {
      input.batches = batches;
    }
  }

  if (values.shift.trim()) input.shift = values.shift.trim();
  if (values.team.trim()) input.team = values.team.trim();

  if (values.startAt.trim()) {
    input.startAt = dateTimeLocalToIso(values.startAt.trim());
  }

  if (values.notes.trim()) input.notes = values.notes.trim();

  return input;
};

const percentFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'percent',
  maximumFractionDigits: 1,
});

export const formatAttainment = (fraction: number | null): string =>
  fraction === null ? '—' : percentFormatter.format(fraction);

export const formatDeviation = (value: number | null): string => {
  if (value === null) return '—';
  if (value === 0) return '0';
  return value > 0 ? `+${value}` : `${value}`;
};

export const leftoverPolicyLabel = (policy: LeftoverPolicy): string => {
  switch (policy) {
    case 'ALL_TO_PORTIONS':
      return 'Tudo em porções';
    case 'LEFTOVER_SEPARATE':
      return 'Sobra separada';
    case 'DISCOUNT_FROM_COST':
      return 'Descontar do custo';
  }
};

export const isOutOfLimits = (
  control: Pick<ProductionControlDetail, 'value' | 'limitMin' | 'limitMax'>,
): boolean =>
  (control.limitMin !== null && control.value < control.limitMin) ||
  (control.limitMax !== null && control.value > control.limitMax);

const parseInteger = (value: string): number | undefined => {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) ? parsed : undefined;
};

export const validateConsumption = (
  values: ConsumptionValues,
): Partial<Record<'ingredientId' | 'quantity', string>> => {
  const errors: Partial<Record<'ingredientId' | 'quantity', string>> = {};

  if (!values.ingredientId) errors.ingredientId = 'Escolha o insumo';

  const quantity = parseDecimal(values.quantity);
  if (quantity === undefined || quantity <= 0) {
    errors.quantity = 'Informe a quantidade (maior que zero)';
  }

  return errors;
};

export const buildConsumptionInput = (
  values: ConsumptionValues,
): ConsumptionInput => {
  const input: ConsumptionInput = {
    ingredientId: values.ingredientId,
    quantity: parseDecimal(values.quantity) ?? 0,
    unit: values.unit,
  };

  if (values.sourceLot.trim()) input.sourceLot = values.sourceLot.trim();
  if (values.notes.trim()) input.notes = values.notes.trim();

  return input;
};

export const buildConsumptionUpdateInput = (
  values: ConsumptionValues,
): ConsumptionUpdateInput => ({
  quantity: parseDecimal(values.quantity) ?? 0,
  unit: values.unit,
  sourceLot: values.sourceLot.trim(),
  notes: values.notes.trim(),
});

export const validateControl = (
  values: ControlValues,
): Partial<Record<'type' | 'measuredAt' | 'value' | 'unit' | 'limitMax', string>> => {
  const errors: Partial<
    Record<'type' | 'measuredAt' | 'value' | 'unit' | 'limitMax', string>
  > = {};

  if (!values.measuredAt.trim()) errors.measuredAt = 'Informe a data e hora';
  if (parseDecimal(values.value) === undefined) errors.value = 'Informe o valor';
  if (!values.unit.trim()) errors.unit = 'Informe a unidade';

  const min = parseDecimal(values.limitMin);
  const max = parseDecimal(values.limitMax);
  if (min !== undefined && max !== undefined && min > max) {
    errors.limitMax = 'Limite mínimo não pode exceder o máximo';
  }

  return errors;
};

export const buildControlInput = (values: ControlValues): ControlInput => {
  const input: ControlInput = {
    type: values.type,
    measuredAt: dateTimeLocalToIso(values.measuredAt.trim()),
    value: parseDecimal(values.value) ?? 0,
    unit: values.unit.trim(),
  };

  const min = parseDecimal(values.limitMin);
  if (min !== undefined) input.limitMin = min;

  const max = parseDecimal(values.limitMax);
  if (max !== undefined) input.limitMax = max;

  if (values.popRef.trim()) input.popRef = values.popRef.trim();
  if (values.operator.trim()) input.operator = values.operator.trim();
  if (values.action.trim()) input.action = values.action.trim();
  if (values.notes.trim()) input.notes = values.notes.trim();

  return input;
};

export type CloseErrors = Partial<
  Record<
    | 'general'
    | 'actualWeight'
    | 'actualPortions'
    | 'rejectedPortions'
    | 'leftoverWeight'
    | 'packagingCost'
    | 'otherCosts',
    string
  >
>;

export const validateClose = (values: CloseValues): CloseErrors => {
  const errors: CloseErrors = {};

  const weightText = values.actualWeight.trim();
  const portionsText = values.actualPortions.trim();
  const weight = parseDecimal(values.actualWeight);
  const portions = parseInteger(values.actualPortions);

  if (!weightText && !portionsText) {
    errors.general = 'Informe o peso ou as porções reais';
  }

  if (weightText && (weight === undefined || weight <= 0)) {
    errors.actualWeight = 'Peso real deve ser maior que zero';
  }

  if (portionsText && (portions === undefined || portions < 0)) {
    errors.actualPortions =
      'Porções reais devem ser um inteiro maior ou igual a zero';
  }

  const rejectedText = values.rejectedPortions.trim();
  const rejected = parseInteger(values.rejectedPortions);
  if (rejectedText && (rejected === undefined || rejected < 0)) {
    errors.rejectedPortions =
      'Porções rejeitadas devem ser um inteiro maior ou igual a zero';
  } else if (rejected !== undefined && rejected > 0) {
    if (!portionsText) {
      errors.rejectedPortions =
        'Informe as porções reais para registrar rejeitadas';
    } else if (portions !== undefined && rejected > portions) {
      errors.rejectedPortions =
        'Porções rejeitadas não podem exceder as realizadas';
    }
  }

  const leftover = parseDecimal(values.leftoverWeight);
  if (values.leftoverWeight.trim() && (leftover === undefined || leftover < 0)) {
    errors.leftoverWeight = 'Sobra deve ser maior ou igual a zero';
  }

  const packaging = parseDecimal(values.packagingCost);
  if (values.packagingCost.trim() && (packaging === undefined || packaging < 0)) {
    errors.packagingCost = 'Valor deve ser maior ou igual a zero';
  }

  const other = parseDecimal(values.otherCosts);
  if (values.otherCosts.trim() && (other === undefined || other < 0)) {
    errors.otherCosts = 'Valor deve ser maior ou igual a zero';
  }

  return errors;
};

export const buildCloseInput = (
  values: CloseValues,
): CloseProductionOrderInput => {
  const input: CloseProductionOrderInput = {};

  const weight = parseDecimal(values.actualWeight);
  if (weight !== undefined) input.actualWeight = weight;

  const portions = parseInteger(values.actualPortions);
  if (portions !== undefined) input.actualPortions = portions;

  const rejected = parseInteger(values.rejectedPortions);
  if (rejected !== undefined) input.rejectedPortions = rejected;

  const leftover = parseDecimal(values.leftoverWeight);
  if (leftover !== undefined) input.leftoverWeight = leftover;

  if (values.leftoverDestination.trim()) {
    input.leftoverDestination = values.leftoverDestination.trim();
  }

  const packaging = parseDecimal(values.packagingCost);
  if (packaging !== undefined) input.packagingCost = packaging;

  const other = parseDecimal(values.otherCosts);
  if (other !== undefined) input.otherCosts = other;

  if (values.notes.trim()) input.notes = values.notes.trim();

  return input;
};

export const validateCorrect = (
  values: CorrectValues,
): CloseErrors & { batches?: string } => {
  const errors: CloseErrors & { batches?: string } = {
    ...validateClose(values),
  };

  const batches = parseInteger(values.batches);
  if (values.batches.trim() && (batches === undefined || batches <= 0)) {
    errors.batches = 'Bateladas devem ser um inteiro maior que zero';
  }

  return errors;
};

export const buildCorrectInput = (
  order: Pick<ProductionOrderDetail, 'version'>,
  values: CorrectValues,
): CorrectProductionOrderInput => {
  const input: CorrectProductionOrderInput = {
    version: order.version,
    ...buildCloseInput(values),
  };

  if (values.equipment.trim()) input.equipment = values.equipment.trim();
  if (values.program.trim()) input.program = values.program.trim();
  if (values.gn.trim()) input.gn = values.gn.trim();

  const batches = parseInteger(values.batches);
  if (batches !== undefined) input.batches = batches;

  if (values.shift.trim()) input.shift = values.shift.trim();
  if (values.team.trim()) input.team = values.team.trim();

  return input;
};
