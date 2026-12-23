'use client';

import { useState } from 'react';
import {
  useCreateCatalogFactor,
  useUpdateCatalogFactor,
} from '@/hooks/use-yields';
import type {
  YieldCatalogFactor,
  YieldCatalogMeta,
} from '@/types/yields';
import {
  catalogFactorToFormValues,
  emptyCatalogFactorForm,
  toCatalogFactorInput,
} from '@/lib/yields';
import type { CatalogFactorFormValues } from '@/lib/yields';
import { parseDecimal } from '@/lib/number';
import { extractApiError, extractFieldErrors } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface CatalogFactorDialogProps {
  factor: YieldCatalogFactor | null;
  meta?: YieldCatalogMeta;
  onClose: () => void;
}

const REQUIRED_FIELDS: Array<{
  key: keyof CatalogFactorFormValues;
  label: string;
  message: string;
}> = [
  { key: 'category', label: 'Categoria', message: 'Categoria é obrigatória' },
  { key: 'food', label: 'Alimento', message: 'Alimento é obrigatório' },
  { key: 'method', label: 'Método', message: 'Método é obrigatório' },
  {
    key: 'factorType',
    label: 'Tipo de fator',
    message: 'Tipo de fator é obrigatório',
  },
  {
    key: 'baseDenominador',
    label: 'Base denominador',
    message: 'Base denominador é obrigatória',
  },
  {
    key: 'baseNumerador',
    label: 'Base numerador',
    message: 'Base numerador é obrigatória',
  },
  { key: 'fonte', label: 'Fonte', message: 'Fonte é obrigatória' },
];

const TextField = ({
  id,
  label,
  value,
  onChange,
  listId,
  inputMode,
  required,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  listId?: string;
  inputMode?: 'decimal' | 'numeric';
  required?: boolean;
  error?: string;
}) => (
  <div className="space-y-2">
    <div className="flex items-center gap-1">
      <Label htmlFor={id}>{label}</Label>
      {required ? (
        <span aria-hidden="true" className="text-destructive">
          *
        </span>
      ) : null}
    </div>
    <Input
      id={id}
      className="h-11"
      value={value}
      list={listId}
      inputMode={inputMode}
      aria-invalid={!!error}
      aria-describedby={error ? `${id}-error` : undefined}
      onChange={(event) => onChange(event.target.value)}
    />
    {error ? (
      <p id={`${id}-error`} className="text-sm text-destructive">
        {error}
      </p>
    ) : null}
  </div>
);

const validateValues = (
  values: CatalogFactorFormValues,
): Record<string, string> => {
  const errors: Record<string, string> = {};

  for (const field of REQUIRED_FIELDS) {
    if (!values[field.key].trim()) {
      errors[field.key] = field.message;
    }
  }

  if (!values.fator.trim()) {
    errors.fator = 'Fator é obrigatório';
  } else {
    const fator = parseDecimal(values.fator);
    if (fator === undefined) {
      errors.fator = 'Fator deve ser um número';
    } else if (fator <= 0) {
      errors.fator = 'Fator deve ser maior que zero';
    }
  }

  const optionalNumbers: Array<{
    key: keyof CatalogFactorFormValues;
    label: string;
    rule?: 'nonNegative' | 'positive' | 'positiveInt';
  }> = [
    { key: 'rendimentoPercentual', label: 'Rendimento', rule: 'nonNegative' },
    { key: 'fatorComResiduos', label: 'Fator com resíduos', rule: 'positive' },
    { key: 'sampleSize', label: 'Amostras', rule: 'positiveInt' },
    { key: 'minFactor', label: 'Fator mínimo', rule: 'nonNegative' },
    { key: 'maxFactor', label: 'Fator máximo', rule: 'nonNegative' },
  ];

  for (const field of optionalNumbers) {
    const raw = values[field.key];
    if (!raw.trim()) continue;
    const parsed = parseDecimal(raw);
    if (parsed === undefined) {
      errors[field.key] = `${field.label} deve ser um número`;
    } else if (field.rule === 'nonNegative' && parsed < 0) {
      errors[field.key] = `${field.label} não pode ser negativo`;
    } else if (field.rule === 'positive' && parsed <= 0) {
      errors[field.key] = `${field.label} deve ser maior que zero`;
    } else if (
      field.rule === 'positiveInt' &&
      (!Number.isInteger(parsed) || parsed < 1)
    ) {
      errors[field.key] = `${field.label} deve ser um número inteiro maior que zero`;
    }
  }

  return errors;
};

export default function CatalogFactorDialog({
  factor,
  meta,
  onClose,
}: CatalogFactorDialogProps) {
  const create = useCreateCatalogFactor();
  const update = useUpdateCatalogFactor();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState<CatalogFactorFormValues>(() =>
    factor ? catalogFactorToFormValues(factor) : emptyCatalogFactorForm(),
  );

  const setField = (key: keyof CatalogFactorFormValues, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setFieldErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const validation = validateValues(values);
    setFieldErrors(validation);
    if (Object.keys(validation).length > 0) return;

    let input;
    try {
      input = toCatalogFactorInput(values);
    } catch (err) {
      setError(extractApiError(err));
      return;
    }

    setSaving(true);
    try {
      if (factor) {
        await update.mutateAsync({ id: factor.id, ...input });
      } else {
        await create.mutateAsync(input);
      }
      onClose();
    } catch (err) {
      const serverFieldErrors = extractFieldErrors(err);
      const knownFields = Object.keys(values) as string[];
      const mapped: Record<string, string> = {};
      for (const [field, message] of Object.entries(serverFieldErrors)) {
        if (knownFields.includes(field)) mapped[field] = message;
      }
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      } else {
        setError(extractApiError(err));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{factor ? 'Editar fator' : 'Novo fator'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="catalog-form-category"
              label="Categoria"
              value={values.category}
              onChange={(value) => setField('category', value)}
              listId="catalog-category-options"
              required
              error={fieldErrors.category}
            />
            <TextField
              id="catalog-form-food"
              label="Alimento"
              value={values.food}
              onChange={(value) => setField('food', value)}
              listId="catalog-food-options"
              required
              error={fieldErrors.food}
            />
          </div>

          <datalist id="catalog-category-options">
            {(meta?.categories ?? []).map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>
          <datalist id="catalog-food-options">
            {(meta?.foods ?? []).map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>

          <TextField
            id="catalog-form-description"
            label="Descrição"
            value={values.descricaoOriginal}
            onChange={(value) => setField('descricaoOriginal', value)}
            error={fieldErrors.descricaoOriginal}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="catalog-form-method"
              label="Método"
              value={values.method}
              onChange={(value) => setField('method', value)}
              listId="catalog-method-options"
              required
              error={fieldErrors.method}
            />
            <TextField
              id="catalog-form-method-original"
              label="Método original"
              value={values.metodoOriginal}
              onChange={(value) => setField('metodoOriginal', value)}
              error={fieldErrors.metodoOriginal}
            />
          </div>
          <datalist id="catalog-method-options">
            {(meta?.methods ?? []).map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="catalog-form-type"
              label="Tipo de fator"
              value={values.factorType}
              onChange={(value) => setField('factorType', value)}
              listId="catalog-factor-type-options"
              required
              error={fieldErrors.factorType}
            />
            <TextField
              id="catalog-form-presentation"
              label="Apresentação"
              value={values.presentation}
              onChange={(value) => setField('presentation', value)}
              listId="catalog-presentation-options"
              error={fieldErrors.presentation}
            />
          </div>
          <datalist id="catalog-form-type-options">
            {(meta?.factorTypes ?? []).map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>
          <datalist id="catalog-presentation-options">
            {(meta?.presentations ?? []).map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>

          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              id="catalog-form-value"
              label="Fator"
              value={values.fator}
              onChange={(value) => setField('fator', value)}
              inputMode="decimal"
              required
              error={fieldErrors.fator}
            />
            <TextField
              id="catalog-form-yield"
              label="Rendimento (%)"
              value={values.rendimentoPercentual}
              onChange={(value) => setField('rendimentoPercentual', value)}
              inputMode="decimal"
              error={fieldErrors.rendimentoPercentual}
            />
            <TextField
              id="catalog-form-residues"
              label="Fator com resíduos"
              value={values.fatorComResiduos}
              onChange={(value) => setField('fatorComResiduos', value)}
              inputMode="decimal"
              error={fieldErrors.fatorComResiduos}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              id="catalog-form-sample"
              label="Amostras"
              value={values.sampleSize}
              onChange={(value) => setField('sampleSize', value)}
              inputMode="numeric"
              error={fieldErrors.sampleSize}
            />
            <TextField
              id="catalog-form-uncertainty"
              label="Incerteza"
              value={values.incerteza}
              onChange={(value) => setField('incerteza', value)}
              error={fieldErrors.incerteza}
            />
            <TextField
              id="catalog-form-temp"
              label="Temperatura central (°C)"
              value={values.tempCentroEstudoC}
              onChange={(value) => setField('tempCentroEstudoC', value)}
              error={fieldErrors.tempCentroEstudoC}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="catalog-form-min"
              label="Fator mínimo"
              value={values.minFactor}
              onChange={(value) => setField('minFactor', value)}
              inputMode="decimal"
              error={fieldErrors.minFactor}
            />
            <TextField
              id="catalog-form-max"
              label="Fator máximo"
              value={values.maxFactor}
              onChange={(value) => setField('maxFactor', value)}
              inputMode="decimal"
              error={fieldErrors.maxFactor}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="catalog-form-denominator"
              label="Base denominador"
              value={values.baseDenominador}
              onChange={(value) => setField('baseDenominador', value)}
              listId="catalog-denominator-options"
              required
              error={fieldErrors.baseDenominador}
            />
            <TextField
              id="catalog-form-numerator"
              label="Base numerador"
              value={values.baseNumerador}
              onChange={(value) => setField('baseNumerador', value)}
              listId="catalog-numerator-options"
              required
              error={fieldErrors.baseNumerador}
            />
          </div>
          <datalist id="catalog-denominator-options">
            {(meta?.denominators ?? []).map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>
          <datalist id="catalog-numerator-options">
            {(meta?.numerators ?? []).map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="catalog-form-source"
              label="Fonte"
              value={values.fonte}
              onChange={(value) => setField('fonte', value)}
              listId="catalog-source-options"
              required
              error={fieldErrors.fonte}
            />
            <TextField
              id="catalog-form-url"
              label="URL da fonte"
              value={values.url}
              onChange={(value) => setField('url', value)}
              error={fieldErrors.url}
            />
          </div>
          <datalist id="catalog-source-options">
            {(meta?.sources ?? []).map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="catalog-form-locator"
              label="Localizador"
              value={values.localizador}
              onChange={(value) => setField('localizador', value)}
              error={fieldErrors.localizador}
            />
            <TextField
              id="catalog-form-status"
              label="Status"
              value={values.status}
              onChange={(value) => setField('status', value)}
              listId="catalog-status-options"
              error={fieldErrors.status}
            />
          </div>
          <datalist id="catalog-status-options">
            {(meta?.statuses ?? []).map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>

          <TextField
            id="catalog-form-notes"
            label="Observação"
            value={values.observacao}
            onChange={(value) => setField('observacao', value)}
            error={fieldErrors.observacao}
          />

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="h-11 w-full" disabled={saving}>
            {saving ? 'Salvando...' : 'Salvar'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
