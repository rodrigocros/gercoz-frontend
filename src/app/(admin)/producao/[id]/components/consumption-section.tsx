'use client';

import { useState } from 'react';
import {
  useAddConsumption,
  useRemoveConsumption,
  useUpdateConsumption,
} from '@/hooks/use-production';
import {
  buildConsumptionInput,
  buildConsumptionUpdateInput,
  convertQuantity,
  validateConsumption,
} from '@/lib/production';
import { useIngredients } from '@/hooks/use-ingredients';
import type { Ingredient } from '@/hooks/use-ingredients';
import { formatBRL, formatQuantity, parseDecimal } from '@/lib/number';
import {
  extractApiError,
  extractFieldErrors,
  isConflictError,
} from '@/lib/api-error';
import { formatDate } from '@/lib/datetime';
import IngredientSelect from '@/components/ingredient-select';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type {
  ConsumptionValues,
  ProductionConsumptionDetail,
  ProductionOrderDetail,
} from '@/types/production';
import type { Unit } from '@/types/technical-sheet';

interface ConsumptionSectionProps {
  order: ProductionOrderDetail;
  onConflict?: () => void;
}

type ConsumptionErrors = Partial<Record<'ingredientId' | 'quantity', string>>;

const UNIT_OPTIONS: { value: Unit; label: string }[] = [
  { value: 'G', label: 'g' },
  { value: 'KG', label: 'kg' },
  { value: 'ML', label: 'ml' },
  { value: 'L', label: 'l' },
  { value: 'UN', label: 'un' },
];

const emptyValues = (): ConsumptionValues => ({
  ingredientId: '',
  quantity: '',
  unit: 'G',
  sourceLot: '',
  notes: '',
});

const toDecimalInput = (value: number | null): string =>
  value === null ? '' : String(value).replace('.', ',');

const valuesFromConsumption = (
  consumption: ProductionConsumptionDetail,
): ConsumptionValues => ({
  ingredientId: consumption.ingredientId,
  quantity: toDecimalInput(consumption.quantity),
  unit: consumption.unit,
  sourceLot: consumption.sourceLot ?? '',
  notes: consumption.notes ?? '',
});

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: 'numeric' | 'decimal';
  error?: string;
}

function Field({ id, label, value, onChange, inputMode, error }: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        inputMode={inputMode}
        autoComplete="off"
        aria-invalid={!!error}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

function UnitSelect({
  value,
  onChange,
}: {
  value: Unit;
  onChange: (value: Unit) => void;
}) {
  return (
    <div className="space-y-2">
      <span className="text-sm font-medium">Unidade</span>
      <Select
        items={UNIT_OPTIONS}
        value={value}
        onValueChange={(next) => onChange(next as Unit)}
      >
        <SelectTrigger aria-label="Unidade" className="h-11 w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {UNIT_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export default function ConsumptionSection({
  order,
  onConflict,
}: ConsumptionSectionProps) {
  const add = useAddConsumption();
  const update = useUpdateConsumption();
  const remove = useRemoveConsumption();

  const writable = order.status === 'IN_PROGRESS';
  const { data: ingredientsData } = useIngredients({ isActive: true });
  const ingredients = (ingredientsData ?? []) as Ingredient[];
  const [values, setValues] = useState<ConsumptionValues>(emptyValues);
  const [errors, setErrors] = useState<ConsumptionErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const selectedIngredient =
    ingredients.find((item) => item.id === values.ingredientId) ?? null;

  const [editing, setEditing] =
    useState<ProductionConsumptionDetail | null>(null);
  const [editValues, setEditValues] = useState<ConsumptionValues>(emptyValues);
  const [editErrors, setEditErrors] = useState<ConsumptionErrors>({});
  const [editError, setEditError] = useState<string | null>(null);

  const [removing, setRemoving] =
    useState<ProductionConsumptionDetail | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  const updateField = (field: keyof ConsumptionValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (apiError) setApiError(null);
  };

  const handleIngredientChange = (ingredientId: string) => {
    setValues((prev) => {
      const ingredient = ingredients.find((item) => item.id === ingredientId);
      return {
        ...prev,
        ingredientId,
        unit: (ingredient?.unit as Unit | undefined) ?? prev.unit,
      };
    });
    if (apiError) setApiError(null);
  };

  const updateEditField = (field: keyof ConsumptionValues, value: string) => {
    setEditValues((prev) => ({ ...prev, [field]: value }));
    if (editError) setEditError(null);
  };

  const handleAdd = async () => {
    setApiError(null);
    const nextErrors = validateConsumption(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await add.mutateAsync({
        id: order.id,
        ...buildConsumptionInput(values),
      });
      setValues(emptyValues());
    } catch (err) {
      const fieldErrors = extractFieldErrors(err);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors((current) => ({ ...current, ...fieldErrors }));
      }
      setApiError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  const openEdit = (consumption: ProductionConsumptionDetail) => {
    setEditing(consumption);
    setEditValues(valuesFromConsumption(consumption));
    setEditErrors({});
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!editing) return;
    setEditError(null);
    const nextErrors = validateConsumption(editValues);
    setEditErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await update.mutateAsync({
        id: order.id,
        consumptionId: editing.id,
        ...buildConsumptionUpdateInput(editValues),
      });
      setEditing(null);
    } catch (err) {
      const fieldErrors = extractFieldErrors(err);
      if (Object.keys(fieldErrors).length > 0) {
        setEditErrors((current) => ({ ...current, ...fieldErrors }));
      }
      setEditError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  const handleRemove = async () => {
    if (!removing) return;
    setRemoveError(null);
    try {
      await remove.mutateAsync({ id: order.id, consumptionId: removing.id });
      setRemoving(null);
    } catch (err) {
      setRemoveError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  const consumptionPreview = (() => {
    if (!selectedIngredient || typeof selectedIngredient.stock !== 'number') {
      return null;
    }
    const parsed = parseDecimal(values.quantity);
    if (parsed === undefined || parsed <= 0) return null;
    let quantityInBase: number;
    try {
      quantityInBase = convertQuantity(
        parsed,
        values.unit,
        selectedIngredient.unit as Unit,
      );
    } catch {
      return {
        incompatible: true as const,
        stock: selectedIngredient.stock,
        after: null as number | null,
        quantityInBase: null as number | null,
      };
    }
    const after = selectedIngredient.stock - quantityInBase;
    return {
      incompatible: false as const,
      stock: selectedIngredient.stock,
      after,
      quantityInBase,
    };
  })();
  const stockBlocked =
    consumptionPreview !== null &&
    !consumptionPreview.incompatible &&
    (consumptionPreview.after ?? 0) < -1e-9;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Consumo</h2>
      </div>

      {order.consumptions.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {order.status === 'IN_PROGRESS'
            ? 'Nenhum consumo registrado. Os consumos previstos são gerados ao iniciar o lote.'
            : 'Nenhum consumo registrado.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Insumo</TableHead>
                <TableHead>Quantidade</TableHead>
                <TableHead>Preço</TableHead>
                <TableHead>Custo</TableHead>
                <TableHead>Origem</TableHead>
                <TableHead>Observação</TableHead>
                {writable ? <TableHead>Ações</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.consumptions.map((consumption) => (
                <TableRow key={consumption.id}>
                  <TableCell className="font-medium">
                    {consumption.ingredientName}
                  </TableCell>
                  <TableCell>
                    {formatQuantity(
                      consumption.quantityInIngredientUnit,
                      consumption.ingredientUnit,
                    )}
                    {consumption.unit !== consumption.ingredientUnit ? (
                      <span className="block text-xs text-muted-foreground">
                        Consumido:{' '}
                        {formatQuantity(consumption.quantity, consumption.unit)}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {consumption.priceMissing ? (
                      <Badge variant="destructive">Preço ausente</Badge>
                    ) : (
                      <div className="space-y-0.5">
                        <div>{formatBRL(consumption.unitPrice)}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatDate(consumption.priceValidFrom)}
                        </div>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>{formatBRL(consumption.lineCost)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1">
                      {consumption.fromPlan ? (
                        <Badge variant="outline">Previsto</Badge>
                      ) : null}
                      {consumption.sourceLot ? (
                        <span>{consumption.sourceLot}</span>
                      ) : null}
                      {!consumption.fromPlan && !consumption.sourceLot
                        ? '—'
                        : null}
                    </div>
                  </TableCell>
                  <TableCell>{consumption.notes ?? '—'}</TableCell>
                  {writable ? (
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          className="h-11"
                          onClick={() => openEdit(consumption)}
                        >
                          Editar {consumption.ingredientName}
                        </Button>
                        <Button
                          variant="destructive"
                          className="h-11"
                          onClick={() => {
                            setRemoveError(null);
                            setRemoving(consumption);
                          }}
                        >
                          Remover {consumption.ingredientName}
                        </Button>
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {writable ? (
        <div className="space-y-4 rounded-lg border p-4">
          <h3 className="text-sm font-semibold">Registrar consumo</h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <span className="text-sm font-medium">Insumo</span>
              <IngredientSelect
                value={values.ingredientId || null}
                onChange={handleIngredientChange}
                ariaLabel="Insumo consumido"
              />
              {errors.ingredientId ? (
                <p className="text-xs text-destructive">{errors.ingredientId}</p>
              ) : null}
            </div>
            <Field
              id="consumption-quantity"
              label="Quantidade"
              inputMode="decimal"
              value={values.quantity}
              onChange={(v) => updateField('quantity', v)}
              error={errors.quantity}
            />
            <UnitSelect
              value={values.unit}
              onChange={(unit) => updateField('unit', unit)}
            />
            <Field
              id="consumption-source-lot"
              label="Lote de origem"
              value={values.sourceLot}
              onChange={(v) => updateField('sourceLot', v)}
            />
          </div>

          <Field
            id="consumption-notes"
            label="Observação"
            value={values.notes}
            onChange={(v) => updateField('notes', v)}
          />

          {consumptionPreview ? (
            consumptionPreview.incompatible ? (
              <p role="alert" className="text-sm text-destructive">
                Unidade {values.unit} não é compatível com a unidade do insumo
                ({selectedIngredient?.unit}).
              </p>
            ) : (
              <div className="space-y-1 text-sm">
                <p className="text-muted-foreground">
                  Estoque atual: {formatQuantity(consumptionPreview.stock, selectedIngredient?.unit as Unit)} →
                  após o consumo:{' '}
                  {formatQuantity(
                    Math.max(consumptionPreview.after ?? 0, 0),
                    selectedIngredient?.unit as Unit,
                  )}
                </p>
                {stockBlocked ? (
                  <p role="alert" className="font-medium text-destructive">
                    Estoque insuficiente para {selectedIngredient?.name}:
                    disponível{' '}
                    {formatQuantity(
                      consumptionPreview.stock,
                      selectedIngredient?.unit as Unit,
                    )}
                    , necessário{' '}
                    {formatQuantity(
                      consumptionPreview.quantityInBase ?? 0,
                      selectedIngredient?.unit as Unit,
                    )}
                    . Reduza a quantidade ou registre uma compra.
                  </p>
                ) : null}
              </div>
            )
          ) : null}

          {apiError ? (
            <p role="alert" className="text-sm text-destructive">
              {apiError}
            </p>
          ) : null}

          <Button
            className="h-11"
            disabled={add.isPending || stockBlocked}
            onClick={handleAdd}
          >
            Registrar consumo
          </Button>
        </div>
      ) : null}

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Editar consumo</DialogTitle>
            <DialogDescription>
              Ajuste o consumo de {editing?.ingredientName}.
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              id="edit-consumption-quantity"
              label="Quantidade"
              inputMode="decimal"
              value={editValues.quantity}
              onChange={(v) => updateEditField('quantity', v)}
              error={editErrors.quantity}
            />
            <UnitSelect
              value={editValues.unit}
              onChange={(unit) => updateEditField('unit', unit)}
            />
            <Field
              id="edit-consumption-source-lot"
              label="Lote de origem"
              value={editValues.sourceLot}
              onChange={(v) => updateEditField('sourceLot', v)}
            />
            <Field
              id="edit-consumption-notes"
              label="Observação"
              value={editValues.notes}
              onChange={(v) => updateEditField('notes', v)}
            />
          </div>

          {editError ? (
            <p role="alert" className="text-sm text-destructive">
              {editError}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              className="h-11"
              disabled={update.isPending}
              onClick={handleSaveEdit}
            >
              Salvar consumo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!removing}
        title="Remover consumo?"
        description={`O consumo de ${removing?.ingredientName ?? ''} será removido.`}
        confirmLabel="Remover"
        error={removeError ?? undefined}
        confirmDisabled={remove.isPending}
        onConfirm={handleRemove}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
      />
    </section>
  );
}
