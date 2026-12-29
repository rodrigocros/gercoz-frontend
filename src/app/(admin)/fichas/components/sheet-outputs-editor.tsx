'use client';

import { useItemLookups } from '@/hooks/use-items';
import type { ItemLookup } from '@/types/item';
import type { CostAllocationMethod, Unit } from '@/types/technical-sheet';
import type { DraftOutput, DraftState } from '@/lib/sheet-payload';
import {
  nextRowKey,
  sheetOutputConflicts,
} from '@/lib/sheet-payload';
import {
  COST_ALLOCATION_METHODS,
  NO_OUTPUT_WARNING,
} from '@/lib/sheet-outputs';
import { formatBRL, formatNumber } from '@/lib/number';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import SearchableSelect from '@/components/searchable-select';

const UNITS: Unit[] = ['G', 'KG', 'ML', 'L', 'UN'];

type InlineOutputField =
  | 'itemId'
  | 'plannedQuantity'
  | 'unit'
  | 'specificUnitCost'
  | 'allocationValue'
  | 'notes';

const INLINE_OUTPUT_FIELDS = new Set<string>([
  'itemId',
  'plannedQuantity',
  'unit',
  'specificUnitCost',
  'allocationValue',
  'notes',
]);

interface SheetOutputsEditorProps {
  draft: DraftState;
  onChange: (next: DraftState) => void;
  fieldErrors?: Record<string, string>;
}

const blankOutput = (isPrimary: boolean): DraftOutput => ({
  rowKey: nextRowKey(),
  itemId: null,
  plannedQuantity: '',
  unit: 'KG',
  isPrimary,
  isByproduct: false,
  specificUnitCost: '',
  allocationValue: '',
  notes: '',
});

const allocationFieldLabel = (
  method: CostAllocationMethod,
  isByproduct: boolean,
  row: number,
): string => {
  switch (method) {
    case 'ECONOMIC_VALUE':
      return `Valor econômico unitário (R$) ${row}`;
    case 'PREDEFINED_PERCENTAGE':
      return `Percentual de rateio (%) ${row}`;
    case 'BYPRODUCT_SPECIFIC_VALUE':
      return isByproduct
        ? `Valor específico do subproduto (R$/un) ${row}`
        : `Peso equivalente ${row}`;
    case 'WEIGHT_OR_QUANTITY':
    default:
      return `Peso equivalente ${row}`;
  }
};

const allocationFieldHint = (method: CostAllocationMethod): string => {
  switch (method) {
    case 'ECONOMIC_VALUE':
      return 'Valor econômico unitário em R$ (opcional se o SKU vendável tiver preço de venda).';
    case 'PREDEFINED_PERCENTAGE':
      return 'Percentual de 0 a 100; a soma das saídas não-subproduto deve ser 100%.';
    case 'BYPRODUCT_SPECIFIC_VALUE':
      return 'Subprodutos exigem valor específico em R$/unidade; demais saídas aceitam peso equivalente opcional.';
    case 'WEIGHT_OR_QUANTITY':
    default:
      return 'Peso equivalente opcional quando as unidades das saídas forem incompatíveis.';
  }
};

export default function SheetOutputsEditor({
  draft,
  onChange,
  fieldErrors = {},
}: SheetOutputsEditorProps) {
  const { data } = useItemLookups('produce');
  const lookups: ItemLookup[] = data ?? [];
  const producibleItems = lookups.filter(
    (item) => item.isActive !== false && item.canProduce,
  );
  const hasOutputSku = draft.outputs.some((output) => !!output.itemId);
  const conflicts = sheetOutputConflicts(draft);

  const payloadDraftIndexes = draft.outputs.reduce<number[]>(
    (indexes, output, draftIndex) => {
      if (output.itemId) indexes.push(draftIndex);
      return indexes;
    },
    [],
  );
  const payloadIndexByDraftIndex = new Map(
    payloadDraftIndexes.map((draftIndex, payloadIndex) => [
      draftIndex,
      payloadIndex,
    ]),
  );

  const rowError = (
    draftIndex: number,
    field: InlineOutputField,
  ): string | undefined => {
    const payloadIndex = payloadIndexByDraftIndex.get(draftIndex);
    if (payloadIndex === undefined) return undefined;
    return fieldErrors[`outputs.${payloadIndex}.${field}`];
  };

  const genericOutputErrors = Object.entries(fieldErrors).filter(([key]) => {
    if (key === 'allocationMethod') return false;
    if (!key.startsWith('outputs')) return true;
    if (key === 'outputs') return true;
    const parts = key.split('.');
    if (parts.length < 3) return true;
    const payloadIndex = Number(parts[1]);
    if (!Number.isInteger(payloadIndex) || payloadIndex < 0) return true;
    const draftIndex = payloadDraftIndexes[payloadIndex];
    if (draftIndex === undefined) return true;
    return !INLINE_OUTPUT_FIELDS.has(parts[2]);
  });

  const updateOutput = (index: number, patch: Partial<DraftOutput>) => {
    onChange({
      ...draft,
      outputs: draft.outputs.map((output, outputIndex) =>
        outputIndex === index ? { ...output, ...patch } : output,
      ),
    });
  };

  const selectItem = (index: number, itemId: string) => {
    const item = producibleItems.find((candidate) => candidate.id === itemId);
    updateOutput(index, {
      itemId,
      ...(item ? { unit: item.unit } : {}),
    });
  };

  const addOutput = () => {
    const hasPrimary = draft.outputs.some((output) => output.isPrimary);
    onChange({
      ...draft,
      outputs: [...draft.outputs, blankOutput(!hasPrimary)],
    });
  };

  const removeOutput = (index: number) => {
    const remaining = draft.outputs.filter(
      (_, outputIndex) => outputIndex !== index,
    );
    const hasPrimary = remaining.some((output) => output.isPrimary);
    onChange({
      ...draft,
      outputs:
        remaining.length > 0 && !hasPrimary
          ? remaining.map((output, outputIndex) =>
              outputIndex === 0 ? { ...output, isPrimary: true } : output,
            )
          : remaining,
    });
  };

  const setPrimary = (index: number) => {
    onChange({
      ...draft,
      outputs: draft.outputs.map((output, outputIndex) => ({
        ...output,
        isPrimary: outputIndex === index,
      })),
    });
  };

  const moveOutput = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.outputs.length) return;
    const outputs = [...draft.outputs];
    [outputs[index], outputs[target]] = [outputs[target], outputs[index]];
    onChange({ ...draft, outputs });
  };

  const selectedItem = (itemId: string | null): ItemLookup | undefined =>
    itemId
      ? producibleItems.find((item) => item.id === itemId)
      : undefined;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Saídas</h2>
      </div>

      <div className="max-w-md space-y-1.5">
        <Label htmlFor="allocation-method">Método de rateio</Label>
        <Select
          value={draft.allocationMethod}
          items={COST_ALLOCATION_METHODS.map(({ value, label }) => ({
            value,
            label,
          }))}
          onValueChange={(next) => {
            const method = next as CostAllocationMethod;
            if (method === draft.allocationMethod) return;
            onChange({
              ...draft,
              allocationMethod: method,
              outputs: draft.outputs.map((output) => ({
                ...output,
                allocationValue: '',
              })),
            });
          }}
        >
          <SelectTrigger
            id="allocation-method"
            aria-label="Método de rateio"
            className="h-11 w-full"
            aria-invalid={fieldErrors.allocationMethod ? true : undefined}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {COST_ALLOCATION_METHODS.map((method) => (
              <SelectItem key={method.value} value={method.value}>
                {method.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {
            COST_ALLOCATION_METHODS.find(
              (method) => method.value === draft.allocationMethod,
            )?.helper
          }
        </p>
        {fieldErrors.allocationMethod ? (
          <p className="text-xs text-destructive">
            {fieldErrors.allocationMethod}
          </p>
        ) : null}
      </div>

      {hasOutputSku ? null : (
        <p className="text-sm text-amber-600">{NO_OUTPUT_WARNING}</p>
      )}

      {conflicts.length > 0 ? (
        <div role="alert" className="space-y-1 text-sm text-destructive">
          {conflicts.map((conflict) => (
            <p key={`${conflict.row ?? 'all'}-${conflict.message}`}>
              {conflict.message}
            </p>
          ))}
        </div>
      ) : null}

      {genericOutputErrors.length > 0 ? (
        <ul className="space-y-1 text-sm text-destructive">
          {genericOutputErrors.map(([key, message]) => (
            <li key={key}>{message}</li>
          ))}
        </ul>
      ) : null}

      {draft.outputs.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma saída informada.
        </p>
      ) : null}

      <ul className="space-y-4">
        {draft.outputs.map((output, index) => {
          const row = index + 1;
          const usedByOthers = new Set(
            draft.outputs
              .filter((_, outputIndex) => outputIndex !== index)
              .map((candidate) => candidate.itemId)
              .filter((id): id is string => Boolean(id)),
          );
          const selected = selectedItem(output.itemId);
          const options = producibleItems.map((item) => ({
            value: item.id,
            label: item.name,
            description: `${item.unit} · ${formatBRL(item.costPrice)}`,
            disabled: usedByOthers.has(item.id),
          }));

          return (
            <li
              key={output.rowKey ?? index}
              className="space-y-3 rounded-lg border border-border p-3"
            >
              <div className="space-y-1.5">
                <Label htmlFor={`output-item-${index}`}>
                  SKU de saída {row}
                </Label>
                <SearchableSelect
                  id={`output-item-${index}`}
                  ariaLabel={`SKU de saída ${row}`}
                  value={output.itemId}
                  onChange={(itemId) => selectItem(index, itemId)}
                  options={options}
                  placeholder="Selecione o SKU"
                  searchPlaceholder="Digite para buscar..."
                  emptyMessage="Nenhum SKU produzível encontrado."
                  invalid={!!rowError(index, 'itemId')}
                />
                {selected ? (
                  <p className="text-xs text-muted-foreground">
                    Unidade: {selected.unit} · Custo médio:{' '}
                    {formatBRL(selected.costPrice)}
                  </p>
                ) : null}
                {rowError(index, 'itemId') ? (
                  <p className="text-xs text-destructive">
                    {rowError(index, 'itemId')}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor={`output-quantity-${index}`}>
                    Quantidade prevista {row}
                  </Label>
                  <Input
                    id={`output-quantity-${index}`}
                    className="h-11"
                    inputMode="decimal"
                    aria-invalid={
                      rowError(index, 'plannedQuantity') ? true : undefined
                    }
                    value={output.plannedQuantity}
                    onChange={(event) =>
                      updateOutput(index, {
                        plannedQuantity: event.target.value,
                      })
                    }
                  />
                  {rowError(index, 'plannedQuantity') ? (
                    <p className="text-xs text-destructive">
                      {rowError(index, 'plannedQuantity')}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <span className="text-sm font-medium">
                    Unidade da saída {row}
                  </span>
                  <Select
                    value={output.unit}
                    items={UNITS.map((unit) => ({ value: unit, label: unit }))}
                    onValueChange={(next) =>
                      updateOutput(index, { unit: next as Unit })
                    }
                  >
                    <SelectTrigger
                      aria-label={`Unidade da saída ${row}`}
                      className="h-11 w-full"
                      aria-invalid={
                        rowError(index, 'unit') ? true : undefined
                      }
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {UNITS.map((unit) => (
                        <SelectItem key={unit} value={unit}>
                          {unit}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {rowError(index, 'unit') ? (
                    <p className="text-xs text-destructive">
                      {rowError(index, 'unit')}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`output-specific-cost-${index}`}>
                    Custo específico unitário {row}
                  </Label>
                  <Input
                    id={`output-specific-cost-${index}`}
                    className="h-11"
                    inputMode="decimal"
                    aria-invalid={
                      rowError(index, 'specificUnitCost') ? true : undefined
                    }
                    value={output.specificUnitCost}
                    onChange={(event) =>
                      updateOutput(index, {
                        specificUnitCost: event.target.value,
                      })
                    }
                  />
                  {rowError(index, 'specificUnitCost') ? (
                    <p className="text-xs text-destructive">
                      {rowError(index, 'specificUnitCost')}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`output-allocation-${index}`}>
                    {allocationFieldLabel(
                      draft.allocationMethod,
                      output.isByproduct,
                      row,
                    )}
                  </Label>
                  <Input
                    id={`output-allocation-${index}`}
                    className="h-11"
                    inputMode="decimal"
                    aria-invalid={
                      rowError(index, 'allocationValue') ? true : undefined
                    }
                    value={output.allocationValue}
                    onChange={(event) =>
                      updateOutput(index, {
                        allocationValue: event.target.value,
                      })
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    {allocationFieldHint(draft.allocationMethod)}
                  </p>
                  {rowError(index, 'allocationValue') ? (
                    <p className="text-xs text-destructive">
                      {rowError(index, 'allocationValue')}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`output-notes-${index}`}>
                    Observações {row}
                  </Label>
                  <Input
                    id={`output-notes-${index}`}
                    className="h-11"
                    value={output.notes}
                    onChange={(event) =>
                      updateOutput(index, { notes: event.target.value })
                    }
                  />
                  {rowError(index, 'notes') ? (
                    <p className="text-xs text-destructive">
                      {rowError(index, 'notes')}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-6">
                  <Label
                    htmlFor={`output-primary-${index}`}
                    className="min-h-11"
                  >
                    <input
                      id={`output-primary-${index}`}
                      type="radio"
                      name="sheet-output-primary"
                      className="size-5"
                      checked={output.isPrimary}
                      onChange={() => setPrimary(index)}
                    />
                    Principal {row}
                  </Label>
                  <Label
                    htmlFor={`output-byproduct-${index}`}
                    className="min-h-11"
                  >
                    <input
                      id={`output-byproduct-${index}`}
                      type="checkbox"
                      className="size-5"
                      checked={output.isByproduct}
                      onChange={(event) =>
                        updateOutput(index, {
                          isByproduct: event.target.checked,
                        })
                      }
                    />
                    Subproduto {row}
                  </Label>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  aria-label={`Mover saída ${row} para cima`}
                  disabled={index === 0}
                  onClick={() => moveOutput(index, -1)}
                >
                  Mover para cima
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  aria-label={`Mover saída ${row} para baixo`}
                  disabled={index === draft.outputs.length - 1}
                  onClick={() => moveOutput(index, 1)}
                >
                  Mover para baixo
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11"
                  aria-label={`Remover saída ${row}`}
                  onClick={() => removeOutput(index)}
                >
                  Remover saída {row}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      {draft.allocationMethod === 'PREDEFINED_PERCENTAGE' ? (
        <p className="text-xs text-muted-foreground">
          Soma dos percentuais (não-subproduto):{' '}
          {formatNumber(
            draft.outputs
              .filter((output) => Boolean(output.itemId) && !output.isByproduct)
              .reduce((total, output) => {
                const value = Number(
                  output.allocationValue.trim().replace(',', '.'),
                );
                return Number.isFinite(value) ? total + value : total;
              }, 0),
          )}
          %
        </p>
      ) : null}

      <Button
        type="button"
        className="h-11"
        disabled={producibleItems.length === 0}
        onClick={addOutput}
      >
        Adicionar saída
      </Button>

      {producibleItems.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum SKU disponível para produzir.
        </p>
      ) : null}
    </section>
  );
}
