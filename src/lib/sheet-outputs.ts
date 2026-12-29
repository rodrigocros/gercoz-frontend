import type { CostAllocationMethod } from '@/types/technical-sheet';

export const NO_OUTPUT_WARNING =
  'Sem SKU de saída: ficha não pode abrir lote; apenas simulação';

export const COST_ALLOCATION_METHODS: {
  value: CostAllocationMethod;
  label: string;
  helper: string;
}[] = [
  {
    value: 'WEIGHT_OR_QUANTITY',
    label: 'Peso ou quantidade',
    helper:
      'Rateia pelo peso ou quantidade das saídas; informe o peso equivalente quando as unidades forem incompatíveis.',
  },
  {
    value: 'ECONOMIC_VALUE',
    label: 'Valor econômico',
    helper:
      'Rateia pelo valor econômico unitário informado ou, na ausência dele, pelo preço de venda do SKU.',
  },
  {
    value: 'PREDEFINED_PERCENTAGE',
    label: 'Percentual predefinido',
    helper:
      'Os percentuais das saídas não-subproduto precisam somar 100% (tolerância de 0,01).',
  },
  {
    value: 'BYPRODUCT_SPECIFIC_VALUE',
    label: 'Valorização específica de subproduto',
    helper:
      'Subprodutos entram pelo valor específico (R$/unidade) e são deduzidos do custo comum antes do rateio.',
  },
];

export const costAllocationMethodLabel = (
  method: CostAllocationMethod | null | undefined,
): string =>
  COST_ALLOCATION_METHODS.find((option) => option.value === method)?.label ??
  'Peso ou quantidade';
