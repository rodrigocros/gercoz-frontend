'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useCreateYieldTrial } from '@/hooks/use-yields';
import IngredientSelect from '@/components/ingredient-select';
import { extractApiError } from '@/lib/api-error';
import { dateTimeLocalToIso, isoToDateTimeLocal } from '@/lib/datetime';
import { parseDecimal } from '@/lib/number';
import { formatFactorValue } from '@/lib/yields';
import type { TrialInput, YieldTrial } from '@/types/yields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type TrialResult = Pick<YieldTrial, 'fc' | 'fco' | 'globalYield'>;

type FormStatus = 'form' | 'success';

interface FormValues {
  ingredientId: string;
  performedAt: string;
  pb: string;
  pl: string;
  pc: string;
  trimmings: string;
  broth: string;
  lotCode: string;
  operator: string;
  method: string;
  equipment: string;
  weighingPoint: string;
  notes: string;
}

type FieldErrors = Partial<Record<keyof FormValues, string>>;

const nowLocal = (): string => isoToDateTimeLocal(new Date().toISOString());

const initialValues = (): FormValues => ({
  ingredientId: '',
  performedAt: nowLocal(),
  pb: '',
  pl: '',
  pc: '',
  trimmings: '',
  broth: '',
  lotCode: '',
  operator: '',
  method: '',
  equipment: '',
  weighingPoint: '',
  notes: '',
});

const trimOptional = (value: string): string | undefined => {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
};

const validate = (values: FormValues): FieldErrors => {
  const errors: FieldErrors = {};

  if (!values.ingredientId) errors.ingredientId = 'Informe o insumo';
  if (!values.performedAt) errors.performedAt = 'Informe a data e hora';

  const masses: Array<['pb' | 'pl' | 'pc', string, string]> = [
    ['pb', values.pb, 'PB'],
    ['pl', values.pl, 'PL'],
    ['pc', values.pc, 'PC'],
  ];

  for (const [field, raw, label] of masses) {
    const parsed = parseDecimal(raw);
    if (parsed === undefined || parsed <= 0) {
      errors[field] = `${label} deve ser maior que zero`;
    }
  }

  const optionalMasses: Array<['trimmings' | 'broth', string, string]> = [
    ['trimmings', values.trimmings, 'Aparas'],
    ['broth', values.broth, 'Caldo'],
  ];

  for (const [field, raw, label] of optionalMasses) {
    if (!raw.trim()) continue;
    const parsed = parseDecimal(raw);
    if (parsed === undefined || parsed < 0) {
      errors[field] = `${label} deve ser zero ou maior`;
    }
  }

  return errors;
};

interface FieldProps {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  type?: string;
  inputMode?: 'decimal';
}

function Field({
  id,
  label,
  value,
  error,
  onChange,
  type = 'text',
  inputMode,
}: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-14 text-base"
        aria-invalid={error ? true : undefined}
        autoComplete="off"
      />
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
    </div>
  );
}

export default function TrialForm() {
  const router = useRouter();
  const { mutateAsync, isPending } = useCreateYieldTrial();

  const [status, setStatus] = useState<FormStatus>('form');
  const [values, setValues] = useState<FormValues>(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [result, setResult] = useState<TrialResult | null>(null);

  const update = (field: keyof FormValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (apiError) setApiError(null);
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError(null);

    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const pb = parseDecimal(values.pb);
    const pl = parseDecimal(values.pl);
    const pc = parseDecimal(values.pc);
    if (pb === undefined || pl === undefined || pc === undefined) return;

    const payload: TrialInput = {
      ingredientId: values.ingredientId,
      performedAt: dateTimeLocalToIso(values.performedAt),
      pb,
      pl,
      pc,
    };

    const lotCode = trimOptional(values.lotCode);
    if (lotCode !== undefined) payload.lotCode = lotCode;

    const operator = trimOptional(values.operator);
    if (operator !== undefined) payload.operator = operator;

    const method = trimOptional(values.method);
    if (method !== undefined) payload.method = method;

    const equipment = trimOptional(values.equipment);
    if (equipment !== undefined) payload.equipment = equipment;

    const weighingPoint = trimOptional(values.weighingPoint);
    if (weighingPoint !== undefined) payload.weighingPoint = weighingPoint;

    const trimmings = parseDecimal(values.trimmings);
    if (trimmings !== undefined) payload.trimmings = trimmings;

    const broth = parseDecimal(values.broth);
    if (broth !== undefined) payload.broth = broth;

    const notes = trimOptional(values.notes);
    if (notes !== undefined) payload.notes = notes;

    try {
      const created = (await mutateAsync(payload)) as TrialResult;
      setResult(created);
      setStatus('success');
    } catch (error) {
      setApiError(extractApiError(error));
    }
  };

  const handleRegisterAnother = () => {
    setValues((prev) => ({
      ...initialValues(),
      ingredientId: prev.ingredientId,
      operator: prev.operator,
      method: prev.method,
      equipment: prev.equipment,
      weighingPoint: prev.weighingPoint,
    }));
    setErrors({});
    setApiError(null);
    setResult(null);
    setStatus('form');
  };

  const handleViewTrials = () => {
    router.push('/rendimento?aba=ensaios');
  };

  if (status === 'success' && result) {
    return (
      <div className="mx-auto w-full max-w-xl space-y-4 p-4 sm:p-6">
        <div className="space-y-4 rounded-lg border border-border p-4">
          <h2 className="text-lg font-semibold">Ensaio registrado</h2>
          <dl className="grid grid-cols-3 gap-3">
            <div>
              <dt className="text-sm text-muted-foreground">FC</dt>
              <dd className="text-base font-medium">
                {formatFactorValue(result.fc)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">FCo</dt>
              <dd className="text-base font-medium">
                {formatFactorValue(result.fco)}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">
                Rendimento global
              </dt>
              <dd className="text-base font-medium">
                {formatFactorValue(result.globalYield)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="button"
            className="h-14 w-full sm:flex-1"
            onClick={handleRegisterAnother}
          >
            Registrar outro ensaio
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-14 w-full sm:flex-1"
            onClick={handleViewTrials}
          >
            Ver ensaios
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto w-full max-w-xl space-y-4 p-4 sm:p-6"
    >
      <div className="space-y-2">
        <Label>Insumo</Label>
        <IngredientSelect
          value={values.ingredientId || null}
          onChange={(ingredientId) => update('ingredientId', ingredientId)}
          ariaLabel="Insumo"
        />
        {errors.ingredientId ? (
          <p className="text-sm text-red-500">{errors.ingredientId}</p>
        ) : null}
      </div>

      <Field
        id="trial-performed-at"
        label="Data e hora"
        type="datetime-local"
        value={values.performedAt}
        error={errors.performedAt}
        onChange={(value) => update('performedAt', value)}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field
          id="trial-pb"
          label="PB"
          inputMode="decimal"
          value={values.pb}
          error={errors.pb}
          onChange={(value) => update('pb', value)}
        />
        <Field
          id="trial-pl"
          label="PL"
          inputMode="decimal"
          value={values.pl}
          error={errors.pl}
          onChange={(value) => update('pl', value)}
        />
        <Field
          id="trial-pc"
          label="PC"
          inputMode="decimal"
          value={values.pc}
          error={errors.pc}
          onChange={(value) => update('pc', value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="trial-trimmings"
          label="Aparas"
          inputMode="decimal"
          value={values.trimmings}
          error={errors.trimmings}
          onChange={(value) => update('trimmings', value)}
        />
        <Field
          id="trial-broth"
          label="Caldo"
          inputMode="decimal"
          value={values.broth}
          error={errors.broth}
          onChange={(value) => update('broth', value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="trial-lot"
          label="Lote"
          value={values.lotCode}
          onChange={(value) => update('lotCode', value)}
        />
        <Field
          id="trial-operator"
          label="Operador"
          value={values.operator}
          onChange={(value) => update('operator', value)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="trial-method"
          label="Método"
          value={values.method}
          onChange={(value) => update('method', value)}
        />
        <Field
          id="trial-equipment"
          label="Equipamento"
          value={values.equipment}
          onChange={(value) => update('equipment', value)}
        />
      </div>

      <Field
        id="trial-weighing-point"
        label="Ponto de pesagem"
        value={values.weighingPoint}
        onChange={(value) => update('weighingPoint', value)}
      />

      <Field
        id="trial-notes"
        label="Observações"
        value={values.notes}
        onChange={(value) => update('notes', value)}
      />

      {apiError ? (
        <p role="alert" className="text-sm text-red-500">
          {apiError}
        </p>
      ) : null}

      <div className="sticky bottom-0 -mx-4 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <Button type="submit" className="h-14 w-full" disabled={isPending}>
          {isPending ? 'Registrando...' : 'Registrar ensaio'}
        </Button>
      </div>
    </form>
  );
}
