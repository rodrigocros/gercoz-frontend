'use client';

import { useEffect, useState } from 'react';
import { useCreateDeviation } from '@/hooks/use-deviations';
import { useIngredients } from '@/hooks/use-ingredients';
import {
  buildCreateDeviationInput,
  validateCreateDeviation,
} from '@/lib/deviation';
import { extractApiError } from '@/lib/api-error';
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
import SearchableSelect from '@/components/searchable-select';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { CreateDeviationValues, Severity } from '@/types/deviation';
import type { ProductionOrderDetail } from '@/types/production';

interface OpenDeviationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orders: ProductionOrderDetail[];
  defaultOrderId?: string;
  onCreated?: (id: string) => void;
}

const SEVERITY_ITEMS: { label: string; value: Severity }[] = [
  { label: 'Baixa', value: 'LOW' },
  { label: 'Média', value: 'MEDIUM' },
  { label: 'Alta', value: 'HIGH' },
  { label: 'Crítica', value: 'CRITICAL' },
];

const initialValues = (defaultOrderId?: string): CreateDeviationValues => ({
  orderId: defaultOrderId ?? '',
  ingredientId: '',
  originStep: '',
  requirement: '',
  severity: '',
  impactedQuantity: '',
  impactedUnit: '',
  description: '',
  responsible: '',
  dueAt: '',
});

type CreateErrors = ReturnType<typeof validateCreateDeviation>;

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: 'numeric' | 'decimal';
  type?: string;
  error?: string;
}

function Field({ id, label, value, onChange, inputMode, type, error }: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        inputMode={inputMode}
        autoComplete="off"
        className="h-11"
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

export default function OpenDeviationDialog({
  open,
  onOpenChange,
  orders,
  defaultOrderId,
  onCreated,
}: OpenDeviationDialogProps) {
  const create = useCreateDeviation();
  const { data: ingredients = [] } = useIngredients({ isActive: true });
  const ingredientOptions = [
    { value: '', label: 'Sem insumo' },
    ...ingredients.map((ingredient: { id: string; name: string; unit?: string }) => ({
      value: ingredient.id,
      label: ingredient.name,
    })),
  ];
  const [values, setValues] = useState<CreateDeviationValues>(() =>
    initialValues(defaultOrderId),
  );
  const [errors, setErrors] = useState<CreateErrors>({});
  const [error, setError] = useState<string | null>(null);

  // Reset when the dialog opens. `defaultOrderId` is intentionally read only at
  // open time: it seeds the batch from the query param / Lote filter, and must
  // not re-run (and wipe in-progress input) if that filter changes while the
  // dialog is still open.
  useEffect(() => {
    if (open) {
      setValues(initialValues(defaultOrderId));
      setErrors({});
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const orderOptions = [
    { label: 'Sem lote', value: '' },
    ...orders.map((order) => ({ label: order.code, value: order.id })),
  ];

  const updateField = (field: keyof CreateDeviationValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async () => {
    setError(null);
    const nextErrors = validateCreateDeviation(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      const data = await create.mutateAsync(buildCreateDeviationInput(values));
      onCreated?.(data.id);
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Abrir desvio</DialogTitle>
          <DialogDescription>
            Registre uma não conformidade e a ação corretiva associada.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="dev-order">Lote</Label>
            <Select
              items={orderOptions}
              value={values.orderId || null}
              onValueChange={(value) => updateField('orderId', value ?? '')}
            >
              <SelectTrigger id="dev-order" className="h-11 w-full">
                <SelectValue placeholder="Sem lote" />
              </SelectTrigger>
              <SelectContent>
                {orderOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Insumo (opcional)</Label>
            <SearchableSelect
              ariaLabel="Insumo (opcional)"
              value={values.ingredientId || ''}
              options={ingredientOptions}
              onChange={(value) => updateField('ingredientId', value)}
              placeholder="Sem insumo"
              searchPlaceholder="Buscar insumo..."
              emptyMessage="Nenhum insumo encontrado."
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              id="dev-origin-step"
              label="Etapa de origem"
              value={values.originStep}
              onChange={(v) => updateField('originStep', v)}
            />
            <Field
              id="dev-requirement"
              label="Requisito"
              value={values.requirement}
              onChange={(v) => updateField('requirement', v)}
              error={errors.requirement}
            />

            <div className="space-y-2">
              <Label htmlFor="dev-severity">Gravidade</Label>
              <Select
                items={SEVERITY_ITEMS}
                value={values.severity || null}
                onValueChange={(value) =>
                  updateField('severity', (value as Severity) ?? '')
                }
              >
                <SelectTrigger id="dev-severity" className="h-11 w-full">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {SEVERITY_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.severity ? (
                <p className="text-xs text-destructive">{errors.severity}</p>
              ) : null}
            </div>

            <Field
              id="dev-quantity"
              label="Quantidade impactada"
              inputMode="decimal"
              value={values.impactedQuantity}
              onChange={(v) => updateField('impactedQuantity', v)}
            />
            <Field
              id="dev-unit"
              label="Unidade"
              value={values.impactedUnit}
              onChange={(v) => updateField('impactedUnit', v)}
              error={errors.impactedUnit}
            />
            <Field
              id="dev-responsible"
              label="Responsável"
              value={values.responsible}
              onChange={(v) => updateField('responsible', v)}
              error={errors.responsible}
            />
            <Field
              id="dev-due-at"
              label="Prazo"
              type="datetime-local"
              value={values.dueAt}
              onChange={(v) => updateField('dueAt', v)}
              error={errors.dueAt}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="dev-description">Descrição</Label>
            <textarea
              id="dev-description"
              value={values.description}
              autoComplete="off"
              onChange={(e) => updateField('description', e.target.value)}
              className="min-h-24 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30"
            />
            {errors.description ? (
              <p className="text-xs text-destructive">{errors.description}</p>
            ) : null}
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              className="h-11"
              disabled={create.isPending}
              onClick={handleSubmit}
            >
              Abrir desvio
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
