import type { MeasurementBase } from '@/types/technical-sheet';
import type {
  FactorInput,
  FactorKind,
  FactorStatus,
  YieldFactor,
} from '@/types/yields';
import { parseDecimal } from './number';
import {
  dateInputToEndOfDayIso,
  dateInputToStartOfDayIso,
  isoToDateInput,
} from './datetime';

export const FACTOR_KIND_LABELS: Record<FactorKind, string> = {
  FC: 'FC',
  FCO: 'FCo',
  GLOBAL: 'Rendimento global',
};

export const FACTOR_STATUS_LABELS: Record<FactorStatus, string> = {
  REFERENCE: 'Referência',
  MEASURED: 'Medido',
  APPROVED: 'Homologado',
  INACTIVE: 'Inativo',
};

export type FactorStatusVariant = 'default' | 'secondary' | 'outline';

export const factorStatusVariant = (
  status: FactorStatus,
): FactorStatusVariant => {
  if (status === 'APPROVED') return 'default';
  if (status === 'MEASURED') return 'secondary';
  return 'outline';
};

const factorValueFormatter = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 4,
});

export const formatFactorValue = (value: number | null): string =>
  value === null ? '—' : factorValueFormatter.format(value);

const formatDayMonthYear = (iso: string): string => {
  const [year, month, day] = isoToDateInput(iso).split('-');
  return `${day}/${month}/${year}`;
};

export const formatFactorWindow = (
  validFrom: string | null,
  validTo: string | null,
): string => {
  if (validFrom && validTo) {
    return `${formatDayMonthYear(validFrom)} – ${formatDayMonthYear(validTo)}`;
  }
  if (validFrom) return `A partir de ${formatDayMonthYear(validFrom)}`;
  if (validTo) return `Até ${formatDayMonthYear(validTo)}`;
  return 'Sem vigência';
};

export const factorSourceLabel = (
  source: 'FACTOR' | 'MANUAL' | 'MIXED' | null | undefined,
): string => {
  switch (source) {
    case 'FACTOR':
      return 'Fator homologado';
    case 'MANUAL':
      return 'Manual';
    case 'MIXED':
      return 'Misto';
    default:
      return '—';
  }
};

export const isFactorInWindow = (
  factor: YieldFactor,
  now: Date = new Date(),
): boolean => {
  if (factor.validFrom && new Date(factor.validFrom) > now) return false;
  if (factor.validTo && new Date(factor.validTo) < now) return false;
  return true;
};

/**
 * Fator homologado elegível: mesmo insumo, mesmo kind, `APPROVED` e vigente.
 * Exige insumo exato (`ingredientId: null` nunca é elegível para herança).
 */
export const findEligibleFactor = (
  factors: YieldFactor[],
  params: { ingredientId: string; kind: FactorKind; now?: Date },
): YieldFactor | null => {
  const now = params.now ?? new Date();

  const eligible = factors
    .filter(
      (factor) =>
        factor.status === 'APPROVED' &&
        factor.ingredientId === params.ingredientId &&
        factor.kind === params.kind &&
        isFactorInWindow(factor, now),
    )
    .sort((a, b) => {
      const aApprovedAt = a.approvedAt ? new Date(a.approvedAt).getTime() : 0;
      const bApprovedAt = b.approvedAt ? new Date(b.approvedAt).getTime() : 0;
      if (bApprovedAt !== aApprovedAt) return bApprovedAt - aApprovedAt;
      return (
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    });

  return eligible[0] ?? null;
};

/** FC exige PL ou PC; FCo exige PC. */
export const automaticFactorKind = (
  base: MeasurementBase,
  kind: 'FC' | 'FCO',
): boolean => {
  if (kind === 'FC') return base === 'PL' || base === 'PC';
  return base === 'PC';
};

export interface FactorFormValues {
  ingredientId: string;
  kind: string;
  value: string;
  cut: string;
  method: string;
  equipment: string;
  weighingPoint: string;
  source: string;
  sourceRef: string;
  sampleSize: string;
  validFrom: string;
  validTo: string;
  notes: string;
}

const toFormNumber = (value: number | null): string =>
  value === null ? '' : String(value).replace('.', ',');

const optionalText = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
};

export const factorToFormValues = (factor: YieldFactor): FactorFormValues => ({
  ingredientId: factor.ingredientId ?? '',
  kind: factor.kind,
  value: toFormNumber(factor.value),
  cut: factor.cut ?? '',
  method: factor.method ?? '',
  equipment: factor.equipment ?? '',
  weighingPoint: factor.weighingPoint ?? '',
  source: factor.source ?? '',
  sourceRef: factor.sourceRef ?? '',
  sampleSize: toFormNumber(factor.sampleSize),
  validFrom: isoToDateInput(factor.validFrom),
  validTo: isoToDateInput(factor.validTo),
  notes: factor.notes ?? '',
});

export const toFactorInput = (values: FactorFormValues): FactorInput => {
  const value = parseDecimal(values.value);
  if (value === undefined) {
    throw new Error('Valor do fator inválido');
  }

  const input: FactorInput = {
    kind: values.kind as FactorKind,
    value,
  };

  const ingredientId = optionalText(values.ingredientId);
  if (ingredientId !== undefined) input.ingredientId = ingredientId;

  const cut = optionalText(values.cut);
  if (cut !== undefined) input.cut = cut;

  const method = optionalText(values.method);
  if (method !== undefined) input.method = method;

  const equipment = optionalText(values.equipment);
  if (equipment !== undefined) input.equipment = equipment;

  const weighingPoint = optionalText(values.weighingPoint);
  if (weighingPoint !== undefined) input.weighingPoint = weighingPoint;

  const source = optionalText(values.source);
  if (source !== undefined) input.source = source;

  const sourceRef = optionalText(values.sourceRef);
  if (sourceRef !== undefined) input.sourceRef = sourceRef;

  const sampleSize = parseDecimal(values.sampleSize);
  if (sampleSize !== undefined) input.sampleSize = sampleSize;

  const validFrom = dateInputToStartOfDayIso(values.validFrom);
  if (validFrom !== undefined) input.validFrom = validFrom;

  const validTo = dateInputToEndOfDayIso(values.validTo);
  if (validTo !== undefined) input.validTo = validTo;

  const notes = optionalText(values.notes);
  if (notes !== undefined) input.notes = notes;

  return input;
};
