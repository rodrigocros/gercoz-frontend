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
import { extractApiError } from '@/lib/api-error';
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

const REQUIRED_MESSAGE = 'Preencha todos os campos obrigatórios';

const TextField = ({
  id,
  label,
  value,
  onChange,
  listId,
  inputMode,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  listId?: string;
  inputMode?: 'decimal' | 'numeric';
}) => (
  <div className="space-y-2">
    <Label htmlFor={id}>{label}</Label>
    <Input
      id={id}
      className="h-11"
      value={value}
      list={listId}
      inputMode={inputMode}
      onChange={(event) => onChange(event.target.value)}
    />
  </div>
);

export default function CatalogFactorDialog({
  factor,
  meta,
  onClose,
}: CatalogFactorDialogProps) {
  const create = useCreateCatalogFactor();
  const update = useUpdateCatalogFactor();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState<CatalogFactorFormValues>(() =>
    factor ? catalogFactorToFormValues(factor) : emptyCatalogFactorForm(),
  );

  const setField = (key: keyof CatalogFactorFormValues, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    try {
      const input = toCatalogFactorInput(values);
      if (
        !input.category ||
        !input.food ||
        !input.method ||
        !input.factorType ||
        !input.baseDenominador ||
        !input.baseNumerador ||
        !input.fonte
      ) {
        throw new Error(REQUIRED_MESSAGE);
      }

      setSaving(true);
      if (factor) {
        await update.mutateAsync({ id: factor.id, ...input });
      } else {
        await create.mutateAsync(input);
      }
      onClose();
    } catch (err) {
      setError(extractApiError(err));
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
            />
            <TextField
              id="catalog-form-food"
              label="Alimento"
              value={values.food}
              onChange={(value) => setField('food', value)}
              listId="catalog-food-options"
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
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="catalog-form-method"
              label="Método"
              value={values.method}
              onChange={(value) => setField('method', value)}
              listId="catalog-method-options"
            />
            <TextField
              id="catalog-form-method-original"
              label="Método original"
              value={values.metodoOriginal}
              onChange={(value) => setField('metodoOriginal', value)}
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
            />
            <TextField
              id="catalog-form-presentation"
              label="Apresentação"
              value={values.presentation}
              onChange={(value) => setField('presentation', value)}
              listId="catalog-presentation-options"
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
            />
            <TextField
              id="catalog-form-yield"
              label="Rendimento (%)"
              value={values.rendimentoPercentual}
              onChange={(value) => setField('rendimentoPercentual', value)}
              inputMode="decimal"
            />
            <TextField
              id="catalog-form-residues"
              label="Fator com resíduos"
              value={values.fatorComResiduos}
              onChange={(value) => setField('fatorComResiduos', value)}
              inputMode="decimal"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              id="catalog-form-sample"
              label="Amostras"
              value={values.sampleSize}
              onChange={(value) => setField('sampleSize', value)}
              inputMode="numeric"
            />
            <TextField
              id="catalog-form-uncertainty"
              label="Incerteza"
              value={values.incerteza}
              onChange={(value) => setField('incerteza', value)}
            />
            <TextField
              id="catalog-form-temp"
              label="Temperatura central (°C)"
              value={values.tempCentroEstudoC}
              onChange={(value) => setField('tempCentroEstudoC', value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="catalog-form-min"
              label="Fator mínimo"
              value={values.minFactor}
              onChange={(value) => setField('minFactor', value)}
              inputMode="decimal"
            />
            <TextField
              id="catalog-form-max"
              label="Fator máximo"
              value={values.maxFactor}
              onChange={(value) => setField('maxFactor', value)}
              inputMode="decimal"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="catalog-form-denominator"
              label="Base denominador"
              value={values.baseDenominador}
              onChange={(value) => setField('baseDenominador', value)}
              listId="catalog-denominator-options"
            />
            <TextField
              id="catalog-form-numerator"
              label="Base numerador"
              value={values.baseNumerador}
              onChange={(value) => setField('baseNumerador', value)}
              listId="catalog-numerator-options"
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
            />
            <TextField
              id="catalog-form-url"
              label="URL da fonte"
              value={values.url}
              onChange={(value) => setField('url', value)}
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
            />
            <TextField
              id="catalog-form-status"
              label="Status"
              value={values.status}
              onChange={(value) => setField('status', value)}
              listId="catalog-status-options"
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
