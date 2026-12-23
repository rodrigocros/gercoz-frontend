'use client';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMemo, useEffect } from 'react';
import { useIngredients } from '@/hooks/use-ingredients';
import type { Ingredient } from '@/hooks/use-ingredients';
import { useCreateProduct, useUpdateProduct, useCategories } from '@/hooks/use-products';
import type { Product, Category } from '@/hooks/use-products';
import { formatBRL, formatPercent, parseDecimal, round2, round4 } from '@/lib/number';
import SearchableSelect from '@/components/searchable-select';
import { convertItemQuantity } from '@/lib/units';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const decimal = (value: unknown) =>
  typeof value === 'string' ? parseDecimal(value) : value;

const recipeItemSchema = z.object({
  ingredientId: z.string().min(1, 'Selecione um insumo'),
  quantity: z.preprocess(
    decimal,
    z.number({ message: 'Quantidade inválida' }).min(0.001, 'Quantidade deve ser maior que 0'),
  ),
  unit: z.enum(['G', 'KG', 'ML', 'L', 'UN']),
});

const schema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  description: z.string().optional().transform((v) => v || undefined),
  categoryId: z.string().optional().transform((v) => v || undefined),
  salePrice: z.preprocess(
    decimal,
    z.number({ message: 'Preço inválido' }).min(0, 'Preço inválido'),
  ),
  preparationTime: z.preprocess(
    decimal,
    z.number({ message: 'Tempo inválido' }).min(1, 'Tempo inválido').default(15),
  ),
  recipeItems: z.array(recipeItemSchema).min(1, 'Adicione pelo menos 1 insumo à receita'),
});

type FormInput = z.input<typeof schema>;
type FormData = z.infer<typeof schema>;

interface Props {
  product?: Product | null;
  onSuccess: () => void;
}

export default function ProductForm({ product, onSuccess }: Props) {
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const { data: categories = [] } = useCategories();
  const { data: ingredients = [] } = useIngredients({ isActive: true });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: product?.name ?? '',
      description: product?.description ?? '',
      categoryId: product?.categoryId ?? '',
      salePrice: product?.salePrice ?? 0,
      preparationTime: product?.preparationTime ?? 15,
      recipeItems: (product?.recipeItems ?? []).map((i) => ({
        ingredientId: i.ingredientId,
        quantity: i.quantity,
        unit: i.unit as 'G' | 'KG' | 'ML' | 'L' | 'UN',
      })),
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'recipeItems' });

  useEffect(() => {
    reset({
      name: product?.name ?? '',
      description: product?.description ?? '',
      categoryId: product?.categoryId ?? '',
      salePrice: product?.salePrice ?? 0,
      preparationTime: product?.preparationTime ?? 15,
      recipeItems: (product?.recipeItems ?? []).map((i) => ({
        ingredientId: i.ingredientId,
        quantity: i.quantity,
        unit: i.unit as 'G' | 'KG' | 'ML' | 'L' | 'UN',
      })),
    });
  }, [product?.id, reset]);
  const watchedItems = watch('recipeItems');
  const watchedCategoryId = watch('categoryId');
  const watchedSalePrice = watch('salePrice');

  const calculatedCost = useMemo(() => {
    const total = (watchedItems ?? []).reduce((sum, item) => {
      const ing = ingredients.find((i: Ingredient) => i.id === item.ingredientId);
      if (!ing) return sum;
      const quantity = Number(
        typeof item.quantity === 'string'
          ? parseDecimal(item.quantity) ?? 0
          : item.quantity ?? 0,
      );
      const baseQuantity = round4(convertItemQuantity(quantity, item.unit, ing.unit));
      return sum + Number(ing.costPrice) * baseQuantity;
    }, 0);
    return round2(total);
  }, [watchedItems, ingredients]);

  const salePrice = Number(
    typeof watchedSalePrice === 'string'
      ? parseDecimal(watchedSalePrice) ?? 0
      : watchedSalePrice ?? 0,
  );
  const margin = round2(salePrice - calculatedCost);
  const marginPct = salePrice > 0 ? (margin / salePrice) * 100 : 0;

  const onSubmit = async (data: FormData) => {
    if (product) {
      await update.mutateAsync({ id: product.id, ...data });
    } else {
      await create.mutateAsync(data);
    }
    onSuccess();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-2 max-h-[80vh] overflow-y-auto" noValidate>
      <div>
        <h2 className="text-lg font-semibold">
          {product ? 'Editar Produto' : 'Novo Produto'}
        </h2>
        {!product ? (
          <p className="text-xs text-muted-foreground">
            O produto será criado como rascunho. Publique no cardápio depois de revisar.
          </p>
        ) : null}
      </div>

      <div>
        <Label htmlFor="prod-name">Nome</Label>
        <Input id="prod-name" {...register('name')} />
        {errors.name && <p className="text-red-500 text-sm">{errors.name.message}</p>}
      </div>

      <div>
        <Label htmlFor="description">Descrição</Label>
        <Input id="description" {...register('description')} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <Label>Categoria</Label>
          <Select
            value={watchedCategoryId ?? ''}
            onValueChange={(v) => setValue('categoryId', v as string)}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Selecione">
                {watchedCategoryId &&
                  categories.find((c: Category) => c.id === watchedCategoryId)?.name}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {categories.map((c: Category) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="preparationTime">Tempo de Preparo (min)</Label>
          <Input id="preparationTime" type="text" inputMode="numeric" {...register('preparationTime')} />
          {errors.preparationTime && (
            <p className="text-red-500 text-sm">{errors.preparationTime.message}</p>
          )}
        </div>
      </div>

      <div>
        <Label htmlFor="salePrice">Preço de Venda (R$)</Label>
        <Input id="salePrice" type="text" inputMode="decimal" {...register('salePrice')} />
        {errors.salePrice && (
          <p className="text-red-500 text-sm">{errors.salePrice.message}</p>
        )}
      </div>

      <div className="border rounded p-3 space-y-3">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="font-medium text-sm">Receita</h3>
            {errors.recipeItems?.root?.message && (
              <p className="text-red-500 text-xs mt-0.5">{errors.recipeItems.root.message}</p>
            )}
            {typeof errors.recipeItems?.message === 'string' && (
              <p className="text-red-500 text-xs mt-0.5">{errors.recipeItems.message}</p>
            )}
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => append({ ingredientId: '', quantity: 0, unit: 'KG' })}
          >
            + Insumo
          </Button>
        </div>

        {fields.map((field, idx) => (
          <div key={field.id} className="grid grid-cols-[1fr_80px_64px_36px] gap-2 items-end">
            <div>
              <Label className="text-xs">Insumo</Label>
              <SearchableSelect
                ariaLabel={`Insumo ${idx + 1}`}
                value={watchedItems[idx]?.ingredientId ?? ''}
                placeholder="Selecione"
                searchPlaceholder="Buscar insumo..."
                emptyMessage="Nenhum insumo encontrado."
                options={ingredients.map((i: Ingredient) => ({
                  value: i.id,
                  label: i.name,
                }))}
                onChange={(v) => {
                  setValue(`recipeItems.${idx}.ingredientId`, v);
                  const ing = ingredients.find((i: Ingredient) => i.id === v);
                  if (ing) setValue(`recipeItems.${idx}.unit`, ing.unit as 'G' | 'KG' | 'ML' | 'L' | 'UN');
                }}
              />
            </div>
            <div>
              <Label className="text-xs">Qtd</Label>
              <Input
                type="text"
                inputMode="decimal"
                {...register(`recipeItems.${idx}.quantity`)}
              />
            </div>
            <div>
              <Label className="text-xs">Und</Label>
              <Input
                type="text"
                value={watchedItems[idx]?.unit ?? ''}
                readOnly
                className="bg-muted cursor-not-allowed text-center"
                onChange={() => {}}
              />
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-red-500"
              onClick={() => remove(idx)}
            >
              x
            </Button>
          </div>
        ))}

        <div className="pt-2 border-t text-sm space-y-1">
          <p>
            Custo calculado:{' '}
            <span className="font-semibold">{formatBRL(calculatedCost)}</span>
          </p>
          <p className="flex items-center gap-2">
            Margem:{' '}
            <Badge
              variant={marginPct >= 40 ? 'default' : marginPct >= 20 ? 'secondary' : 'destructive'}
            >
              {formatPercent(marginPct)}
            </Badge>
          </p>
        </div>
      </div>

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Salvando...' : 'Salvar'}
      </Button>
    </form>
  );
}
