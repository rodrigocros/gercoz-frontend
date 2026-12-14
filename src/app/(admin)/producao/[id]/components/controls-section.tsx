'use client';

import { useState } from 'react';
import { useAddControl } from '@/hooks/use-production';
import {
  buildControlInput,
  controlTypeLabel,
  isOutOfLimits,
  validateControl,
} from '@/lib/production';
import { extractApiError, isConflictError } from '@/lib/api-error';
import { formatDateTime } from '@/lib/datetime';
import { Badge } from '@/components/ui/badge';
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
import type {
  ControlType,
  ControlValues,
  ProductionOrderDetail,
} from '@/types/production';

interface ControlsSectionProps {
  order: ProductionOrderDetail;
  onConflict?: () => void;
}

type ControlErrors = Partial<
  Record<'type' | 'measuredAt' | 'value' | 'unit' | 'limitMax', string>
>;

const TYPE_OPTIONS: { value: ControlType; label: string }[] = (
  [
    'TEMPERATURE',
    'TIME',
    'WEIGHT',
    'PH',
    'SENSORY',
    'OTHER',
  ] as ControlType[]
).map((type) => ({ value: type, label: controlTypeLabel(type) }));

const emptyValues = (): ControlValues => ({
  type: 'TEMPERATURE',
  measuredAt: '',
  value: '',
  unit: '',
  limitMin: '',
  limitMax: '',
  popRef: '',
  operator: '',
  action: '',
  notes: '',
});

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: 'numeric' | 'decimal';
  type?: string;
  error?: string;
}

function Field({
  id,
  label,
  value,
  onChange,
  inputMode,
  type,
  error,
}: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        inputMode={inputMode}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

const limitLabel = (
  min: number | null,
  max: number | null,
  unit: string,
): string | null => {
  if (min === null && max === null) return null;
  if (min !== null && max !== null) {
    return `Limites ${min}–${max} ${unit}`;
  }
  if (min !== null) return `Mínimo ${min} ${unit}`;
  return `Máximo ${max} ${unit}`;
};

export default function ControlsSection({
  order,
  onConflict,
}: ControlsSectionProps) {
  const add = useAddControl();
  const writable = order.status === 'IN_PROGRESS';

  const [values, setValues] = useState<ControlValues>(emptyValues);
  const [errors, setErrors] = useState<ControlErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const updateField = (field: keyof ControlValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (apiError) setApiError(null);
  };

  const handleSubmit = async () => {
    setApiError(null);
    const nextErrors = validateControl(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await add.mutateAsync({ id: order.id, ...buildControlInput(values) });
      setValues(emptyValues());
    } catch (err) {
      setApiError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Controles do diário</h2>

      {order.controls.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum controle registrado.
        </p>
      ) : (
        <ol className="space-y-2">
          {order.controls.map((control) => {
            const outOfLimits = isOutOfLimits(control);
            const limits = limitLabel(
              control.limitMin,
              control.limitMax,
              control.unit,
            );
            return (
              <li
                key={control.id}
                className="rounded-lg border p-3 text-sm"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">
                    {formatDateTime(control.measuredAt)}
                  </span>
                  <span>{controlTypeLabel(control.type)}</span>
                  <span className="font-semibold">
                    {control.value} {control.unit}
                  </span>
                  {outOfLimits ? (
                    <Badge variant="destructive">Fora dos limites</Badge>
                  ) : null}
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                  {limits ? <span>{limits}</span> : null}
                  {control.popRef ? (
                    <span>Pop: {control.popRef}</span>
                  ) : null}
                  {control.operator ? (
                    <span>Operador: {control.operator}</span>
                  ) : null}
                  {control.action ? (
                    <span>Ação: {control.action}</span>
                  ) : null}
                  {control.notes ? <span>{control.notes}</span> : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {writable ? (
        <div className="space-y-4 rounded-lg border p-4">
          <h3 className="text-sm font-semibold">Registrar controle</h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <span className="text-sm font-medium">Tipo</span>
              <Select
                items={TYPE_OPTIONS}
                value={values.type}
                onValueChange={(next) =>
                  updateField('type', next as ControlType)
                }
              >
                <SelectTrigger aria-label="Tipo de controle" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Field
              id="control-measured-at"
              label="Data e hora"
              type="datetime-local"
              value={values.measuredAt}
              onChange={(v) => updateField('measuredAt', v)}
              error={errors.measuredAt}
            />
            <Field
              id="control-value"
              label="Valor"
              inputMode="decimal"
              value={values.value}
              onChange={(v) => updateField('value', v)}
              error={errors.value}
            />
            <Field
              id="control-unit"
              label="Unidade"
              value={values.unit}
              onChange={(v) => updateField('unit', v)}
              error={errors.unit}
            />
            <Field
              id="control-limit-min"
              label="Limite mínimo"
              inputMode="decimal"
              value={values.limitMin}
              onChange={(v) => updateField('limitMin', v)}
            />
            <Field
              id="control-limit-max"
              label="Limite máximo"
              inputMode="decimal"
              value={values.limitMax}
              onChange={(v) => updateField('limitMax', v)}
              error={errors.limitMax}
            />
            <Field
              id="control-pop-ref"
              label="Referência POP"
              value={values.popRef}
              onChange={(v) => updateField('popRef', v)}
            />
            <Field
              id="control-operator"
              label="Operador"
              value={values.operator}
              onChange={(v) => updateField('operator', v)}
            />
            <Field
              id="control-action"
              label="Ação"
              value={values.action}
              onChange={(v) => updateField('action', v)}
            />
          </div>

          <Field
            id="control-notes"
            label="Observação"
            value={values.notes}
            onChange={(v) => updateField('notes', v)}
          />

          {apiError ? (
            <p role="alert" className="text-sm text-destructive">
              {apiError}
            </p>
          ) : null}

          <Button
            className="h-11"
            disabled={add.isPending}
            onClick={handleSubmit}
          >
            Registrar controle
          </Button>
        </div>
      ) : null}
    </section>
  );
}
