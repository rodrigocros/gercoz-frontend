import { dateTimeLocalToIso } from '@/lib/datetime';
import { parseDecimal } from '@/lib/number';
import type {
  LeftoverPolicy,
  SheetTotals,
  Unit,
} from '@/types/technical-sheet';
import type {
  CloseLotValues,
  CloseProductionOrderInput,
  CloseProductionOutputInput,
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
  OutputQuantityValues,
  OutputValues,
  PlanningValues,
  ProductionAction,
  ProductionControlDetail,
  ProductionOrderDetail,
  ProductionOutputDetail,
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

const UNIT_FACTOR: Record<Unit, { dimension: 'MASS' | 'VOLUME' | 'COUNT'; factor: number }> = {
  G: { dimension: 'MASS', factor: 1 },
  KG: { dimension: 'MASS', factor: 1000 },
  ML: { dimension: 'VOLUME', factor: 1 },
  L: { dimension: 'VOLUME', factor: 1000 },
  UN: { dimension: 'COUNT', factor: 1 },
};

export const convertQuantity = (
  quantity: number,
  from: Unit,
  to: Unit,
): number => {
  const source = UNIT_FACTOR[from];
  const target = UNIT_FACTOR[to];
  if (source.dimension !== target.dimension) {
    throw new Error(`Não é possível converter ${from} em ${to}`);
  }
  return (quantity * source.factor) / target.factor;
};

/**
 * Sobra calculada no fechamento: peso real − (porções reais × porção padrão),
 * convertida para a unidade de rendimento. Negativa é erro.
 */
export const calculatedLeftover = (
  weight: number,
  portions: number,
  standardPortion: number,
  portionUnit: Unit,
  yieldUnit: Unit,
): number => {
  if (!(standardPortion > 0)) {
    throw new Error('Porção padrão da revisão deve ser maior que zero');
  }
  const portionedWeight = convertQuantity(
    portions * standardPortion,
    portionUnit,
    yieldUnit,
  );
  const raw = weight - portionedWeight;
  if (raw < -1e-9) {
    throw new Error('Sobra não pode ser negativa');
  }
  return Math.abs(raw) < 1e-9 ? 0 : raw;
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

export type PlanningErrors = Partial<
  Record<
    | 'general'
    | 'plannedPortions'
    | 'plannedWeight'
    | 'packagingCost'
    | 'otherCosts'
    | 'batches'
    | 'startAt',
    string
  >
>;

export const validatePlanning = (
  values: PlanningValues,
): PlanningErrors => {
  const errors: PlanningErrors = {};

  if (values.targetMode === 'portions') {
    const trimmed = values.plannedPortions.trim();
    const portions = Number(trimmed);
    if (!trimmed || !Number.isInteger(portions) || portions <= 0) {
      errors.plannedPortions = 'Informe as porções (inteiro maior que zero)';
    }
  } else {
    const weight = parseDecimal(values.plannedWeight);
    if (values.plannedWeight.trim() === '' || weight === undefined || weight <= 0) {
      errors.plannedWeight = 'Informe o peso (maior que zero)';
    }
  }

  const packaging = parseDecimal(values.packagingCost);
  if (values.packagingCost.trim() && (packaging === undefined || packaging < 0)) {
    errors.packagingCost = 'Valor deve ser maior ou igual a zero';
  }

  const other = parseDecimal(values.otherCosts);
  if (values.otherCosts.trim() && (other === undefined || other < 0)) {
    errors.otherCosts = 'Valor deve ser maior ou igual a zero';
  }

  if (values.batches.trim()) {
    const batches = parseInteger(values.batches);
    if (batches === undefined || batches <= 0) {
      errors.batches = 'Bateladas devem ser um inteiro maior que zero';
    }
  }

  return errors;
};

export const planningMetaInput = (
  values: PlanningValues,
): Pick<UpdateProductionOrderInput, 'plannedPortions' | 'plannedWeight'> => {
  if (values.targetMode === 'portions') {
    const portions = parseInteger(values.plannedPortions);
    return portions !== undefined ? { plannedPortions: portions } : {};
  }
  const weight = parseDecimal(values.plannedWeight);
  return weight !== undefined ? { plannedWeight: weight } : {};
};

/** Verifica o par peso/porções contra a porção padrão da revisão. */
export const planningMetaConsistent = (
  weight: number,
  portions: number,
  standardPortion: number,
  portionUnit: Unit,
  yieldUnit: Unit,
): boolean => {
  if (!(standardPortion > 0)) return false;
  try {
    const portioned = convertQuantity(
      portions * standardPortion,
      portionUnit,
      yieldUnit,
    );
    return Math.abs(weight - portioned) <= 1e-6;
  } catch {
    return false;
  }
};

export const buildPlanningInput = (
  detail: Pick<ProductionOrderDetail, 'version'>,
  values: PlanningValues,
  options: { includeCosts?: boolean } = {},
): UpdateProductionOrderInput => {
  const { includeCosts = true } = options;
  const input: UpdateProductionOrderInput = {
    version: detail.version,
    ...planningMetaInput(values),
  };

  if (includeCosts) {
    const packagingCost = parseDecimal(values.packagingCost);
    if (packagingCost !== undefined) {
      input.packagingCost = packagingCost;
    }

    const otherCosts = parseDecimal(values.otherCosts);
    if (otherCosts !== undefined) {
      input.otherCosts = otherCosts;
    }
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
    case 'DISCOUNT_FROM_COST':
      return 'Sobra separada';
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
    | 'leftover'
    | 'packagingCost'
    | 'otherCosts',
    string
  >
>;

export interface CloseRevisionContext {
  standardPortion: number | null;
  portionUnit: Unit;
  yieldUnit: Unit;
}

export const validateClose = (
  values: CloseValues,
  revision?: CloseRevisionContext,
): CloseErrors => {
  const errors: CloseErrors = {};

  const weightText = values.actualWeight.trim();
  const portionsText = values.actualPortions.trim();
  const weight = parseDecimal(values.actualWeight);
  const portions = parseInteger(values.actualPortions);

  if (!weightText && !portionsText) {
    errors.general = 'Informe peso e porções reais';
  } else if (!weightText) {
    errors.actualWeight = 'Informe o peso real';
  } else if (!portionsText) {
    errors.actualPortions = 'Informe as porções reais';
  }

  if (weightText && (weight === undefined || weight <= 0)) {
    errors.actualWeight = 'Peso real deve ser maior que zero';
  }

  if (portionsText && (portions === undefined || portions < 0)) {
    errors.actualPortions =
      'Porções reais devem ser um inteiro maior ou igual a zero';
  }

  if (
    revision &&
    !errors.actualWeight &&
    !errors.actualPortions &&
    weight !== undefined &&
    portions !== undefined
  ) {
    if (revision.standardPortion === null || !(revision.standardPortion > 0)) {
      errors.leftover = 'Porção padrão da revisão deve ser maior que zero';
    } else {
      try {
        calculatedLeftover(
          weight,
          portions,
          revision.standardPortion,
          revision.portionUnit,
          revision.yieldUnit,
        );
      } catch (error) {
        errors.leftover =
          error instanceof Error ? error.message : 'Sobra inválida';
      }
    }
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
  confirmDivergence = false,
): CloseProductionOrderInput => {
  const input: CloseProductionOrderInput = {};
  if (confirmDivergence) input.confirmDivergence = true;

  const weight = parseDecimal(values.actualWeight);
  if (weight !== undefined) input.actualWeight = weight;

  const portions = parseInteger(values.actualPortions);
  if (portions !== undefined) input.actualPortions = portions;

  const rejected = parseInteger(values.rejectedPortions);
  if (rejected !== undefined) input.rejectedPortions = rejected;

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

/**
 * Ajusta a prévia do planejamento quando o usuário edita embalagem/outros
 * custos na tela (override manual). A prévia do servidor usa os custos da
 * revisão escalados; este ajuste é apenas de exibição.
 */
export const applyPlanningCostPreview = (
  totals: SheetTotals,
  values: PlanningValues,
  leftoverPolicy: LeftoverPolicy,
): SheetTotals => {
  const packagingInput = parseDecimal(values.packagingCost);
  const otherInput = parseDecimal(values.otherCosts);
  const packagingCost = packagingInput ?? totals.packagingCost;
  const otherCosts = otherInput ?? totals.otherCosts;
  const inputsCost =
    totals.costTotal - totals.packagingCost - totals.otherCosts;
  const costTotal = inputsCost + packagingCost + otherCosts;
  const costPerKgUseful =
    totals.targetUseful > 0 ? costTotal / totals.targetUseful : null;
  const leftoverValue =
    totals.leftover !== null &&
    totals.leftover > 0 &&
    costPerKgUseful !== null
      ? totals.leftover * costPerKgUseful
      : 0;
  const costAssignedToPortions =
    leftoverPolicy === 'LEFTOVER_SEPARATE' ||
    leftoverPolicy === 'DISCOUNT_FROM_COST'
      ? costTotal - leftoverValue
      : costTotal;
  const costPerPortion =
    totals.plannedPortions !== null && totals.plannedPortions > 0
      ? costAssignedToPortions / totals.plannedPortions
      : null;

  return {
    ...totals,
    packagingCost,
    otherCosts,
    costTotal,
    costPerKgUseful,
    leftoverValue,
    costAssignedToPortions,
    costPerPortion,
  };
};

export const PRODUCTION_NO_GOOD_MESSAGE =
  'Informe ao menos uma quantidade boa produzida; se houve perda total, cancele o lote e registre a perda.';

export const outputKey = (
  output: Pick<ProductionOutputDetail, 'id' | 'sheetOutputId'>,
): string => output.sheetOutputId ?? output.id;

const formatOutputQuantityInput = (
  value: number | null | undefined,
): string => {
  if (value === null || value === undefined) return '';
  return String(value).replace('.', ',');
};

const formatDecimalInputValue = (value: number | null): string =>
  value === null ? '' : String(value).replace('.', ',');

export interface OutputLossReasons {
  abnormal: string[];
  waste: string[];
}

export const outputLossReasons = (
  order: Pick<ProductionOrderDetail, 'losses'>,
  output: ProductionOutputDetail,
): OutputLossReasons => {
  const abnormal: string[] = [];
  const waste: string[] = [];
  for (const loss of order.losses ?? []) {
    const matchesOutput =
      loss.productionOutputId === output.id ||
      (loss.productionOutputId === null && loss.itemId === output.itemId);
    if (!matchesOutput) continue;
    const reason = loss.reason?.trim();
    if (!reason) continue;
    const bucket =
      loss.kind === 'ABNORMAL_LOSS'
        ? abnormal
        : loss.kind === 'WASTE'
          ? waste
          : null;
    if (bucket && !bucket.includes(reason)) bucket.push(reason);
  }
  return { abnormal, waste };
};

const initialOutputValues = (
  order: Pick<ProductionOrderDetail, 'outputs' | 'losses'>,
): OutputValues => {
  const values: OutputValues = {};
  for (const output of order.outputs ?? []) {
    values[outputKey(output)] = {
      goodQuantity: formatOutputQuantityInput(output.goodQuantity),
      abnormalLossQuantity: formatOutputQuantityInput(output.abnormalQuantity),
      wasteQuantity: formatOutputQuantityInput(output.wasteQuantity),
      notes: '',
    };
  }
  return values;
};

export const initialCloseLotValues = (
  order: ProductionOrderDetail,
): CloseLotValues => ({
  outputs: initialOutputValues(order),
  leftoverDestination: order.leftoverDestination ?? '',
  packagingCost: formatDecimalInputValue(order.packagingCost),
  otherCosts: formatDecimalInputValue(order.otherCosts),
  notes: order.notes ?? '',
});

export const initialOutputValuesForOrder = (
  order: ProductionOrderDetail,
): OutputValues => initialOutputValues(order);

type SnapshotOrderFields = Pick<ProductionOrderDetail, 'id' | 'outputs'> &
  Partial<
    Pick<
      ProductionOrderDetail,
      | 'leftoverDestination'
      | 'packagingCost'
      | 'otherCosts'
      | 'rejectedPortions'
      | 'notes'
      | 'equipment'
      | 'program'
      | 'gn'
      | 'batches'
      | 'shift'
      | 'team'
      | 'losses'
    >
  >;

export const outputSnapshotSignature = (order: SnapshotOrderFields): string => {
  const outputs = [...(order.outputs ?? [])]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
    .map((output) =>
      [
        output.id,
        output.sheetOutputId ?? '',
        output.itemId,
        output.plannedQuantity,
        output.sortOrder,
        output.isPrimary ? 1 : 0,
        output.isByproduct ? 1 : 0,
        output.goodQuantity ?? '',
        output.abnormalQuantity,
        output.wasteQuantity,
      ].join(':'),
    )
    .join('|');
  const losses = [...(order.losses ?? [])]
    .map((loss) =>
      [
        loss.kind,
        loss.productionOutputId ?? '',
        loss.itemId ?? '',
        loss.reason ?? '',
        loss.quantity,
        loss.costValue,
      ].join(':'),
    )
    .sort()
    .join('|');
  const fields = [
    order.leftoverDestination ?? '',
    order.packagingCost ?? '',
    order.otherCosts ?? '',
    order.rejectedPortions ?? '',
    order.notes ?? '',
    order.equipment ?? '',
    order.program ?? '',
    order.gn ?? '',
    order.batches ?? '',
    order.shift ?? '',
    order.team ?? '',
  ].join('#');
  return `${order.id}#${fields}#${outputs}#${losses}`;
};

export type OutputFieldErrors = Partial<
  Record<'goodQuantity' | 'abnormalLossQuantity' | 'wasteQuantity', string>
>;

export interface OutputValuesErrors {
  general?: string;
  outputs: Record<string, OutputFieldErrors>;
}

const parseOutputQuantity = (
  raw: string,
  label: string,
  negativeMessage: string,
): { value: number; error?: string } => {
  const trimmed = raw.trim();
  if (!trimmed) return { value: 0 };
  const parsed = parseDecimal(trimmed);
  if (parsed === undefined) {
    return { value: 0, error: `${label} deve ser um número` };
  }
  if (parsed < 0) {
    return { value: 0, error: negativeMessage };
  }
  return { value: parsed };
};

export const validateOutputValues = (
  outputs: ProductionOutputDetail[],
  values: OutputValues,
): OutputValuesErrors => {
  const fields: Record<string, OutputFieldErrors> = {};
  let totalGood = 0;
  let hasFieldError = false;

  for (const output of outputs) {
    const key = outputKey(output);
    const entry = values[key] ?? {
      goodQuantity: '',
      abnormalLossQuantity: '',
      wasteQuantity: '',
      notes: '',
    };
    const errors: OutputFieldErrors = {};
    const good = parseOutputQuantity(
      entry.goodQuantity,
      'Quantidade boa',
      'Quantidade boa não pode ser negativa',
    );
    if (good.error) errors.goodQuantity = good.error;
    else totalGood += good.value;

    const abnormal = parseOutputQuantity(
      entry.abnormalLossQuantity,
      'Perda anormal',
      'Perda anormal não pode ser negativa',
    );
    if (abnormal.error) errors.abnormalLossQuantity = abnormal.error;

    const waste = parseOutputQuantity(
      entry.wasteQuantity,
      'Descarte',
      'Descarte não pode ser negativo',
    );
    if (waste.error) errors.wasteQuantity = waste.error;

    if (Object.keys(errors).length > 0) {
      hasFieldError = true;
      fields[key] = errors;
    }
  }

  if (!hasFieldError && !(totalGood > 0)) {
    return { general: PRODUCTION_NO_GOOD_MESSAGE, outputs: fields };
  }
  return { outputs: fields };
};

export interface CloseLotErrors extends OutputValuesErrors {
  packagingCost?: string;
  otherCosts?: string;
  rejectedPortions?: string;
}

const validateCostFields = (
  values: { packagingCost: string; otherCosts: string },
): Pick<CloseLotErrors, 'packagingCost' | 'otherCosts'> => {
  const errors: Pick<CloseLotErrors, 'packagingCost' | 'otherCosts'> = {};
  const packaging = parseDecimal(values.packagingCost);
  if (
    values.packagingCost.trim() &&
    (packaging === undefined || packaging < 0)
  ) {
    errors.packagingCost = 'Valor deve ser maior ou igual a zero';
  }
  const other = parseDecimal(values.otherCosts);
  if (values.otherCosts.trim() && (other === undefined || other < 0)) {
    errors.otherCosts = 'Valor deve ser maior ou igual a zero';
  }
  return errors;
};

export const validateCloseLot = (
  values: CloseLotValues,
  outputs: ProductionOutputDetail[],
): CloseLotErrors => ({
  ...validateOutputValues(outputs, values.outputs),
  ...validateCostFields(values),
});

export const buildOutputsPayload = (
  outputs: ProductionOutputDetail[],
  values: OutputValues,
): CloseProductionOutputInput[] =>
  outputs.map((output) => {
    const key = outputKey(output);
    const entry: OutputQuantityValues = values[key] ?? {
      goodQuantity: '',
      abnormalLossQuantity: '',
      wasteQuantity: '',
      notes: '',
    };
    const payload: CloseProductionOutputInput = {
      sheetOutputId: key,
      goodQuantity: parseDecimal(entry.goodQuantity) ?? 0,
    };
    const abnormal = parseDecimal(entry.abnormalLossQuantity) ?? 0;
    const waste = parseDecimal(entry.wasteQuantity) ?? 0;
    if (abnormal > 0) payload.abnormalLossQuantity = abnormal;
    if (waste > 0) payload.wasteQuantity = waste;
    if (entry.notes.trim()) payload.notes = entry.notes.trim();
    return payload;
  });

type CloseLotOrderFields = Partial<
  Pick<
    ProductionOrderDetail,
    'leftoverDestination' | 'packagingCost' | 'otherCosts' | 'notes'
  >
>;

const applyCloseLotTopFields = (
  input: CloseProductionOrderInput,
  values: CloseLotValues,
  order?: CloseLotOrderFields,
): void => {
  const setText = (
    field: 'leftoverDestination' | 'notes',
    raw: string,
  ): void => {
    const trimmed = raw.trim();
    if (trimmed) input[field] = trimmed;
    else if (order?.[field]) input[field] = '';
  };

  setText('leftoverDestination', values.leftoverDestination);
  const packaging = parseDecimal(values.packagingCost);
  if (packaging !== undefined) input.packagingCost = packaging;
  else if (order?.packagingCost) input.packagingCost = 0;
  const other = parseDecimal(values.otherCosts);
  if (other !== undefined) input.otherCosts = other;
  else if (order?.otherCosts) input.otherCosts = 0;
  setText('notes', values.notes);
};

export const buildCloseLotInput = (
  values: CloseLotValues,
  outputs: ProductionOutputDetail[],
  confirmDivergence = false,
  order?: CloseLotOrderFields,
): CloseProductionOrderInput => {
  const input: CloseProductionOrderInput = {
    outputs: buildOutputsPayload(outputs, values.outputs),
  };
  if (confirmDivergence) input.confirmDivergence = true;
  applyCloseLotTopFields(input, values, order);
  return input;
};

export const buildAllocationPreviewInput = (
  values: CloseLotValues,
  outputs: ProductionOutputDetail[],
  order?: CloseLotOrderFields,
): CloseProductionOrderInput | null => {
  if (outputs.length === 0) return null;
  const outputErrors = validateOutputValues(outputs, values.outputs);
  const costErrors = validateCostFields(values);
  if (
    outputErrors.general ||
    Object.keys(outputErrors.outputs).length > 0 ||
    Object.keys(costErrors).length > 0
  ) {
    return null;
  }
  const payloadOutputs = buildOutputsPayload(outputs, values.outputs).map(
    (output) => {
      const entry: CloseProductionOutputInput = {
        sheetOutputId: output.sheetOutputId,
        goodQuantity: output.goodQuantity,
      };
      if (output.abnormalLossQuantity !== undefined) {
        entry.abnormalLossQuantity = output.abnormalLossQuantity;
      }
      if (output.wasteQuantity !== undefined) {
        entry.wasteQuantity = output.wasteQuantity;
      }
      return entry;
    },
  );
  const input: CloseProductionOrderInput = { outputs: payloadOutputs };
  applyCloseLotTopFields(input, values, order);
  return input;
};

export const validateCorrectWithOutputs = (
  values: CorrectValues,
  outputValues: OutputValues,
  outputs: ProductionOutputDetail[],
): CloseLotErrors & { batches?: string } => {
  const errors: CloseLotErrors & { batches?: string } = {
    ...validateOutputValues(outputs, outputValues),
    ...validateCostFields(values),
  };
  const rejectedText = values.rejectedPortions.trim();
  const rejected = parseInteger(values.rejectedPortions);
  if (rejectedText && (rejected === undefined || rejected < 0)) {
    errors.rejectedPortions =
      'Porções rejeitadas devem ser um inteiro maior ou igual a zero';
  }
  const batches = parseInteger(values.batches);
  if (values.batches.trim() && (batches === undefined || batches <= 0)) {
    errors.batches = 'Bateladas devem ser um inteiro maior que zero';
  }
  return errors;
};

type CorrectOrderFields = Pick<ProductionOrderDetail, 'version'> &
  Partial<
    Pick<
      ProductionOrderDetail,
      | 'packagingCost'
      | 'otherCosts'
      | 'rejectedPortions'
      | 'notes'
      | 'leftoverDestination'
      | 'equipment'
      | 'program'
      | 'gn'
      | 'batches'
      | 'shift'
      | 'team'
    >
  >;

const applyCorrectClearingFields = (
  input: CorrectProductionOrderInput,
  order: CorrectOrderFields,
  values: CorrectValues,
): void => {
  const setText = (
    field:
      | 'notes'
      | 'leftoverDestination'
      | 'equipment'
      | 'program'
      | 'gn'
      | 'shift'
      | 'team',
    raw: string,
  ) => {
    const trimmed = raw.trim();
    if (trimmed) input[field] = trimmed;
    else if (order[field]) input[field] = '';
  };

  if (values.packagingCost.trim()) {
    const packaging = parseDecimal(values.packagingCost);
    if (packaging !== undefined) input.packagingCost = packaging;
  } else {
    input.packagingCost = 0;
  }
  if (values.otherCosts.trim()) {
    const other = parseDecimal(values.otherCosts);
    if (other !== undefined) input.otherCosts = other;
  } else {
    input.otherCosts = 0;
  }

  const rejectedText = values.rejectedPortions.trim();
  if (rejectedText) {
    const rejected = parseInteger(rejectedText);
    if (rejected !== undefined) input.rejectedPortions = rejected;
  } else if (order.rejectedPortions) {
    input.rejectedPortions = 0;
  }

  setText('notes', values.notes);
  setText('leftoverDestination', values.leftoverDestination);
  setText('equipment', values.equipment);
  setText('program', values.program);
  setText('gn', values.gn);
  setText('shift', values.shift);
  setText('team', values.team);

  const batchesText = values.batches.trim();
  if (batchesText) {
    const batches = parseInteger(batchesText);
    if (batches !== undefined) input.batches = batches;
  } else if (order.batches !== null && order.batches !== undefined) {
    input.batches = null;
  }
};

export const buildCorrectWithOutputsInput = (
  order: Pick<ProductionOrderDetail, 'version' | 'outputs'> &
    Omit<CorrectOrderFields, 'version'>,
  values: CorrectValues,
  outputValues: OutputValues,
): CorrectProductionOrderInput => {
  const outputs = order.outputs ?? [];
  const input: CorrectProductionOrderInput = {
    version: order.version,
    outputs: buildOutputsPayload(outputs, outputValues),
  };
  applyCorrectClearingFields(input, order, values);
  return input;
};

export const validateCorrect = (
  values: CorrectValues,
  revision?: CloseRevisionContext,
): CloseErrors & { batches?: string } => {
  const errors: CloseErrors & { batches?: string } = {
    ...validateClose(values, revision),
  };

  const batches = parseInteger(values.batches);
  if (values.batches.trim() && (batches === undefined || batches <= 0)) {
    errors.batches = 'Bateladas devem ser um inteiro maior que zero';
  }

  return errors;
};

export const buildCorrectInput = (
  order: CorrectOrderFields,
  values: CorrectValues,
): CorrectProductionOrderInput => {
  const input: CorrectProductionOrderInput = {
    version: order.version,
    ...buildCloseInput(values),
  };
  applyCorrectClearingFields(input, order, values);
  return input;
};
