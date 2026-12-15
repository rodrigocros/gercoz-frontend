import type { MeasurementBase } from '@/types/technical-sheet';
import type {
  CatalogFactorInput,
  YieldCatalogFactor,
} from '@/types/yields';
import { parseDecimal } from './number';

const factorValueFormatter = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 4,
});

export const formatFactorValue = (value: number | null): string =>
  value === null ? '—' : factorValueFormatter.format(value);

export const factorSourceLabel = (
  source: 'FACTOR' | 'MANUAL' | 'MIXED' | null | undefined,
): string => {
  switch (source) {
    case 'FACTOR':
      return 'Fator do catálogo';
    case 'MANUAL':
      return 'Manual';
    case 'MIXED':
      return 'Misto';
    default:
      return '—';
  }
};

/** FC aplica-se a PL ou PC; FCo somente a PC. */
export const factorAppliesToBase = (
  base: MeasurementBase,
  field: 'FC' | 'FCO',
): boolean => {
  if (field === 'FC') return base === 'PL' || base === 'PC';
  return base === 'PC';
};

const numberToText = (value: number | null | undefined): string =>
  value === null || value === undefined ? '' : String(value).replace('.', ',');

const optionalText = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
};

const optionalNumber = (value: string): number | undefined => {
  if (!value.trim()) return undefined;
  const parsed = parseDecimal(value);
  if (parsed === undefined) throw new Error('Número inválido');
  return parsed;
};

export interface CatalogFactorFormValues {
  category: string;
  food: string;
  descricaoOriginal: string;
  method: string;
  metodoOriginal: string;
  presentation: string;
  factorType: string;
  fator: string;
  rendimentoPercentual: string;
  fatorComResiduos: string;
  sampleSize: string;
  incerteza: string;
  minFactor: string;
  maxFactor: string;
  tempCentroEstudoC: string;
  baseDenominador: string;
  baseNumerador: string;
  fonte: string;
  url: string;
  localizador: string;
  status: string;
  observacao: string;
}

export const emptyCatalogFactorForm = (): CatalogFactorFormValues => ({
  category: '',
  food: '',
  descricaoOriginal: '',
  method: '',
  metodoOriginal: '',
  presentation: '',
  factorType: '',
  fator: '',
  rendimentoPercentual: '',
  fatorComResiduos: '',
  sampleSize: '',
  incerteza: '',
  minFactor: '',
  maxFactor: '',
  tempCentroEstudoC: '',
  baseDenominador: '',
  baseNumerador: '',
  fonte: '',
  url: '',
  localizador: '',
  status: '',
  observacao: '',
});

export const catalogFactorToFormValues = (
  factor: YieldCatalogFactor,
): CatalogFactorFormValues => ({
  category: factor.category.name,
  food: factor.food.name,
  descricaoOriginal: factor.descricaoOriginal,
  method: factor.method.name,
  metodoOriginal: factor.metodoOriginal,
  presentation: factor.presentation.name,
  factorType: factor.factorType.name,
  fator: numberToText(factor.fator),
  rendimentoPercentual: numberToText(factor.rendimentoPercentual),
  fatorComResiduos: numberToText(factor.fatorComResiduos),
  sampleSize: numberToText(factor.sampleSize),
  incerteza: factor.incerteza ?? '',
  minFactor: numberToText(factor.minFactor),
  maxFactor: numberToText(factor.maxFactor),
  tempCentroEstudoC: factor.tempCentroEstudoC ?? '',
  baseDenominador: factor.denominator.name,
  baseNumerador: factor.numerator.name,
  fonte: factor.source.name,
  url: factor.source.url ?? '',
  localizador: factor.localizador ?? '',
  status: factor.status.name,
  observacao: factor.observacao ?? '',
});

export const toCatalogFactorInput = (
  values: CatalogFactorFormValues,
): CatalogFactorInput => {
  const fator = parseDecimal(values.fator);
  if (fator === undefined || fator <= 0) {
    throw new Error('Valor do fator inválido');
  }

  const input: CatalogFactorInput = {
    category: values.category.trim(),
    food: values.food.trim(),
    method: values.method.trim(),
    factorType: values.factorType.trim(),
    fator,
    baseDenominador: values.baseDenominador.trim(),
    baseNumerador: values.baseNumerador.trim(),
    fonte: values.fonte.trim(),
  };

  const descricaoOriginal = optionalText(values.descricaoOriginal);
  if (descricaoOriginal !== undefined) input.descricaoOriginal = descricaoOriginal;

  const metodoOriginal = optionalText(values.metodoOriginal);
  if (metodoOriginal !== undefined) input.metodoOriginal = metodoOriginal;

  const presentation = optionalText(values.presentation);
  if (presentation !== undefined) input.presentation = presentation;

  const rendimentoPercentual = optionalNumber(values.rendimentoPercentual);
  if (rendimentoPercentual !== undefined) {
    input.rendimentoPercentual = rendimentoPercentual;
  }

  const fatorComResiduos = optionalNumber(values.fatorComResiduos);
  if (fatorComResiduos !== undefined) input.fatorComResiduos = fatorComResiduos;

  const sampleSize = optionalNumber(values.sampleSize);
  if (sampleSize !== undefined) input.sampleSize = sampleSize;

  const minFactor = optionalNumber(values.minFactor);
  if (minFactor !== undefined) input.minFactor = minFactor;

  const maxFactor = optionalNumber(values.maxFactor);
  if (maxFactor !== undefined) input.maxFactor = maxFactor;

  for (const key of [
    'incerteza',
    'tempCentroEstudoC',
    'url',
    'localizador',
    'status',
    'observacao',
  ] as const) {
    const value = optionalText(values[key]);
    if (value !== undefined) input[key] = value;
  }

  return input;
};
