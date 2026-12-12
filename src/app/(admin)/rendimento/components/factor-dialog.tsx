'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  useCreateYieldFactor,
  useUpdateYieldFactor,
} from '@/hooks/use-yields';
import { useIngredients } from '@/hooks/use-ingredients';
import type { Ingredient } from '@/hooks/use-ingredients';
import type { YieldFactor } from '@/types/yields';
import {
  FACTOR_KIND_LABELS,
  factorToFormValues,
  toFactorInput,
} from '@/lib/yields';
import type { FactorFormValues } from '@/lib/yields';
import { extractApiError } from '@/lib/api-error';
import { parseDecimal } from '@/lib/number';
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
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';

const schema = z
  .object({
    ingredientId: z.string(),
    kind: z.enum(['FC', 'FCO', 'GLOBAL']),
    value: z
      .string()
      .refine((value) => {
        const parsed = parseDecimal(value);
        return parsed !== undefined && parsed > 0;
      }, 'Valor deve ser maior que zero'),
    cut: z.string(),
    method: z.string(),
    equipment: z.string(),
    weighingPoint: z.string(),
    source: z.string(),
    sourceRef: z.string(),
    sampleSize: z.string().refine((value) => {
      if (!value.trim()) return true;
      const parsed = parseDecimal(value);
      return parsed !== undefined && Number.isInteger(parsed) && parsed >= 1;
    }, 'Amostras deve ser um inteiro maior ou igual a 1'),
    validFrom: z.string(),
    validTo: z.string(),
    notes: z.string(),
  })
  .refine(
    (values) =>
      !values.validFrom || !values.validTo || values.validFrom <= values.validTo,
    {
      message: 'Vigência final deve ser depois do início',
      path: ['validTo'],
    },
  );

type FormData = z.infer<typeof schema>;

const KIND_ITEMS = (['FC', 'FCO', 'GLOBAL'] as const).map((kind) => ({
  label: FACTOR_KIND_LABELS[kind],
  value: kind,
}));

interface FactorDialogProps {
  factor: YieldFactor | null;
  ingredientId: string;
  onClose: () => void;
}

const defaultValues = (
  factor: YieldFactor | null,
  ingredientId: string,
): FormData => {
  if (factor) {
    const values = factorToFormValues(factor);
    return { ...values, kind: values.kind as FormData['kind'] };
  }

  return {
    ingredientId,
    kind: 'FC',
    value: '',
    cut: '',
    method: '',
    equipment: '',
    weighingPoint: '',
    source: '',
    sourceRef: '',
    sampleSize: '',
    validFrom: '',
    validTo: '',
    notes: '',
  };
};

export default function FactorDialog({
  factor,
  ingredientId,
  onClose,
}: FactorDialogProps) {
  const create = useCreateYieldFactor();
  const update = useUpdateYieldFactor();
  const { data } = useIngredients();
  const ingredients = (data ?? []) as Ingredient[];

  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues(factor, ingredientId),
  });

  const ingredientItems = [
    { label: 'Geral (sem insumo)', value: '' },
    ...ingredients.map((ingredient) => ({
      label: ingredient.name,
      value: ingredient.id,
    })),
  ];

  const onSubmit = async (values: FormData) => {
    setError(null);

    try {
      const input = toFactorInput(values as FactorFormValues);
      if (factor) {
        await update.mutateAsync({ id: factor.id, ...input });
      } else {
        await create.mutateAsync(input);
      }
      onClose();
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogTitle>{factor ? 'Editar fator' : 'Novo fator'}</DialogTitle>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="factor-ingredient">Insumo</Label>
            <Select
              items={ingredientItems}
              value={watch('ingredientId') || null}
              onValueChange={(value) =>
                setValue('ingredientId', (value as string) ?? '')
              }
            >
              <SelectTrigger id="factor-ingredient" className="h-11 w-full">
                <SelectValue placeholder="Geral (sem insumo)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Geral (sem insumo)</SelectItem>
                {ingredients.map((ingredient) => (
                  <SelectItem key={ingredient.id} value={ingredient.id}>
                    {ingredient.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="factor-kind">Tipo</Label>
              <Select
                items={KIND_ITEMS}
                value={watch('kind')}
                onValueChange={(value) =>
                  setValue('kind', value as FormData['kind'])
                }
              >
                <SelectTrigger id="factor-kind" className="h-11 w-full">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {KIND_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="factor-value">Valor</Label>
              <Input
                id="factor-value"
                className="h-11"
                inputMode="decimal"
                {...register('value')}
              />
              {errors.value ? (
                <p className="text-sm text-destructive">{errors.value.message}</p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="factor-cut">Corte</Label>
              <Input id="factor-cut" className="h-11" {...register('cut')} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="factor-method">Método</Label>
              <Input id="factor-method" className="h-11" {...register('method')} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="factor-equipment">Equipamento</Label>
              <Input
                id="factor-equipment"
                className="h-11"
                {...register('equipment')}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="factor-weighing-point">Ponto de pesagem</Label>
              <Input
                id="factor-weighing-point"
                className="h-11"
                {...register('weighingPoint')}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="factor-source">Fonte</Label>
              <Input id="factor-source" className="h-11" {...register('source')} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="factor-source-ref">Referência da fonte</Label>
              <Input
                id="factor-source-ref"
                className="h-11"
                {...register('sourceRef')}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="factor-sample-size">Amostras</Label>
              <Input
                id="factor-sample-size"
                className="h-11"
                inputMode="numeric"
                {...register('sampleSize')}
              />
              {errors.sampleSize ? (
                <p className="text-sm text-destructive">
                  {errors.sampleSize.message}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="factor-valid-from">Vigência de</Label>
              <Input
                id="factor-valid-from"
                type="date"
                className="h-11"
                {...register('validFrom')}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="factor-valid-to">Vigência até</Label>
              <Input
                id="factor-valid-to"
                type="date"
                className="h-11"
                {...register('validTo')}
              />
              {errors.validTo ? (
                <p className="text-sm text-destructive">{errors.validTo.message}</p>
              ) : null}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="factor-notes">Observações</Label>
            <Input id="factor-notes" className="h-11" {...register('notes')} />
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="h-11 w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Salvando...' : 'Salvar'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
