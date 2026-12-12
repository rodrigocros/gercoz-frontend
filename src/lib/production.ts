import { dateTimeLocalToIso } from '@/lib/datetime';
import { parseDecimal } from '@/lib/number';
import type {
  ControlType,
  CreateProductionOrderInput,
  NewLotValues,
  PlanningValues,
  ProductionAction,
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
      return ['cancel', 'export'];
    case 'CLOSED':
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
