'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCreateItem, useUpdateItem } from '@/hooks/use-items';
import { useCategories } from '@/hooks/use-products';
import { useSuppliers } from '@/hooks/use-suppliers';
import type { Supplier } from '@/hooks/use-suppliers';
import {
  INVENTORY_FREQUENCIES,
  ITEM_PERMISSION_LABELS,
  deriveItemKind,
  inventoryFrequencyLabel,
  itemKindLabel,
} from '@/types/item';
import type {
  CreateItemInput,
  InventoryFrequency,
  ItemView,
} from '@/types/item';
import type { Unit } from '@/types/technical-sheet';
import { extractApiError, extractFieldErrors } from '@/lib/api-error';
import { formatBRL, formatQuantity, parseDecimal } from '@/lib/number';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SearchableSelect from '@/components/searchable-select';

const UNITS: Unit[] = ['G', 'KG', 'ML', 'L', 'UN'];

const schema = z
  .object({
    name: z.string().trim().min(1, 'Nome obrigatório'),
    code: z.string(),
    description: z.string(),
    categoryId: z.string(),
    unit: z.enum(['G', 'KG', 'ML', 'L', 'UN']),
    canPurchase: z.boolean(),
    canProduce: z.boolean(),
    canIngredient: z.boolean(),
    canSell: z.boolean(),
    stock: z.string(),
    costPrice: z.string(),
    minStock: z.string(),
    salePrice: z.string(),
    supplierId: z.string(),
    storageSector: z.string(),
    inventoryFrequency: z.string(),
    preparationTime: z.string(),
    isActive: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (
      !data.canPurchase &&
      !data.canProduce &&
      !data.canIngredient &&
      !data.canSell
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['canPurchase'],
        message: 'Pelo menos uma permissão deve ser marcada',
      });
    }
    const checkNumeric = (
      field: 'stock' | 'costPrice' | 'minStock' | 'salePrice' | 'preparationTime',
      raw: string,
      label: string,
      options?: { integer?: boolean },
    ): boolean => {
      const trimmed = raw.trim();
      if (!trimmed) return true;
      const parsed = parseDecimal(trimmed);
      if (parsed === undefined || !Number.isFinite(parsed)) {
        ctx.addIssue({
          code: 'custom',
          path: [field],
          message: `${label} deve ser um número`,
        });
        return false;
      }
      if (parsed < 0) {
        ctx.addIssue({
          code: 'custom',
          path: [field],
          message: `${label} não pode ser negativo`,
        });
        return false;
      }
      if (options?.integer && !Number.isInteger(parsed)) {
        ctx.addIssue({
          code: 'custom',
          path: [field],
          message: `${label} inválido`,
        });
        return false;
      }
      return true;
    };

    checkNumeric('stock', data.stock, 'Saldo inicial');
    const costValid = checkNumeric(
      'costPrice',
      data.costPrice,
      'Custo unitário',
    );
    checkNumeric('minStock', data.minStock, 'Estoque mínimo');
    if (data.canSell) {
      checkNumeric('salePrice', data.salePrice, 'Preço de venda');
    }
    checkNumeric(
      'preparationTime',
      data.preparationTime,
      'Tempo de preparo',
      { integer: true },
    );

    const stock = parseDecimal(data.stock) ?? 0;
    const cost = parseDecimal(data.costPrice) ?? 0;
    if (stock > 0 && cost <= 0 && costValid) {
      ctx.addIssue({
        code: 'custom',
        path: ['costPrice'],
        message: 'Informe o custo unitário para o saldo inicial',
      });
    }
  });

type FormData = z.infer<typeof schema>;

const FORM_FIELDS: Array<keyof FormData> = [
  'name',
  'code',
  'description',
  'categoryId',
  'unit',
  'canPurchase',
  'canProduce',
  'canIngredient',
  'canSell',
  'stock',
  'costPrice',
  'minStock',
  'salePrice',
  'supplierId',
  'storageSector',
  'inventoryFrequency',
  'preparationTime',
  'isActive',
];

interface Props {
  item?: ItemView | null;
  onSuccess: () => void;
}

export default function ItemForm({ item, onSuccess }: Props) {
  const create = useCreateItem();
  const update = useUpdateItem();
  const { data: categories = [] } = useCategories();
  const { data: suppliersData = [] } = useSuppliers();
  const suppliers = (suppliersData ?? []) as Supplier[];
  const [apiError, setApiError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: item?.name ?? '',
      code: item?.code ?? '',
      description: item?.description ?? '',
      categoryId: item?.categoryId ?? '',
      unit: item?.unit ?? 'KG',
      canPurchase: item?.canPurchase ?? false,
      canProduce: item?.canProduce ?? false,
      canIngredient: item?.canIngredient ?? false,
      canSell: item?.canSell ?? false,
      stock: '',
      costPrice: '',
      minStock: String(item?.minStock ?? 0),
      salePrice: String(item?.salePrice ?? 0),
      supplierId: item?.supplierId ?? '',
      storageSector: item?.storageSector ?? '',
      inventoryFrequency: item?.inventoryFrequency ?? '',
      preparationTime: String(item?.preparationTime ?? 15),
      isActive: item?.isActive ?? true,
    },
  });

  const canPurchase = watch('canPurchase');
  const canProduce = watch('canProduce');
  const canIngredient = watch('canIngredient');
  const canSell = watch('canSell');
  const categoryId = watch('categoryId');
  const supplierId = watch('supplierId');
  const unit = watch('unit');
  const inventoryFrequency = watch('inventoryFrequency');

  const previewKind = deriveItemKind({
    canPurchase,
    canProduce,
    canIngredient,
    canSell,
  });

  const errorProps = (field: keyof FormData) => ({
    'aria-invalid': !!errors[field] || undefined,
    'aria-describedby': errors[field] ? `item-${field}-error` : undefined,
  });

  const renderError = (field: keyof FormData) => {
    const message = (
      errors[field] as { message?: string } | undefined
    )?.message;
    if (!message) return null;
    return (
      <p id={`item-${field}-error`} className="text-sm text-red-500">
        {message}
      </p>
    );
  };

  const categoryOptions = [
    ...((categories ?? []) as Array<{ id: string; name: string }>).map((c) => ({
      value: c.id,
      label: c.name,
    })),
  ];

  const supplierOptions = suppliers.map((supplier) => ({
    value: supplier.id,
    label: supplier.name,
  }));

  const unitOptions = UNITS.map((value) => ({ value, label: value }));

  const frequencyOptions = INVENTORY_FREQUENCIES.map((value) => ({
    value,
    label: inventoryFrequencyLabel(value),
  }));

  const onSubmit = async (data: FormData) => {
    setApiError(null);
    clearErrors();

    const basePayload = {
      name: data.name.trim(),
      code: data.code.trim() || null,
      description: data.description.trim() || null,
      categoryId: data.categoryId || null,
      unit: data.unit as Unit,
      canPurchase: data.canPurchase,
      canProduce: data.canProduce,
      canIngredient: data.canIngredient,
      canSell: data.canSell,
      minStock: parseDecimal(data.minStock) ?? 0,
      salePrice: data.canSell ? (parseDecimal(data.salePrice) ?? 0) : 0,
      supplierId: data.canPurchase ? data.supplierId || null : null,
      storageSector: data.storageSector.trim() || null,
      inventoryFrequency:
        (data.inventoryFrequency as InventoryFrequency) || null,
      preparationTime: Math.round(parseDecimal(data.preparationTime) ?? 15),
      isActive: data.isActive,
    };

    try {
      if (item) {
        await update.mutateAsync({ id: item.id, ...basePayload });
      } else {
        const payload: CreateItemInput = {
          ...basePayload,
          stock: parseDecimal(data.stock) ?? 0,
          costPrice: parseDecimal(data.costPrice) ?? 0,
        };
        await create.mutateAsync(payload);
      }
      onSuccess();
    } catch (error) {
      const fieldErrors = extractFieldErrors(error);
      let mapped = false;
      let unmapped = false;
      for (const [field, message] of Object.entries(fieldErrors)) {
        let target = field as keyof FormData;
        if (!FORM_FIELDS.includes(target)) {
          if (field === 'permissions') {
            target = 'canPurchase';
          } else {
            unmapped = true;
            continue;
          }
        }
        setError(target, { type: 'server', message });
        if (
          (target === 'supplierId' && !canPurchase) ||
          (target === 'salePrice' && !canSell)
        ) {
          unmapped = true;
        }
        mapped = true;
      }
      setApiError(!mapped || unmapped ? extractApiError(error) : null);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-2" noValidate>
      <h2 className="text-lg font-semibold">
        {item ? 'Editar Item' : 'Novo Item'}
      </h2>

      <section className="space-y-4">
        <h3 className="text-base font-semibold">Identificação</h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="item-name">Nome</Label>
            <Input
              id="item-name"
              {...register('name')}
              {...errorProps('name')}
            />
            {renderError('name')}
          </div>
          <div>
            <Label htmlFor="item-code">Código</Label>
            <Input
              id="item-code"
              {...register('code')}
              {...errorProps('code')}
            />
            {renderError('code')}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="item-category">Categoria</Label>
            <SearchableSelect
              id="item-category"
              ariaLabel="Categoria"
              value={categoryId || null}
              onChange={(next) =>
                setValue('categoryId', next, { shouldValidate: true })
              }
              options={categoryOptions}
              placeholder="Selecione"
              emptyMessage="Nenhuma categoria encontrada."
              invalid={!!errors.categoryId}
              describedBy={
                errors.categoryId ? 'item-categoryId-error' : undefined
              }
            />
            {renderError('categoryId')}
          </div>
          <div className="space-y-1">
            <Label htmlFor="item-unit">Unidade</Label>
            <SearchableSelect
              id="item-unit"
              ariaLabel="Unidade"
              value={unit}
              onChange={(next) =>
                setValue('unit', next as FormData['unit'], {
                  shouldValidate: true,
                })
              }
              options={unitOptions}
              placeholder="Selecione"
              invalid={!!errors.unit}
              describedBy={errors.unit ? 'item-unit-error' : undefined}
            />
            {renderError('unit')}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="item-sector">Setor de armazenamento</Label>
            <Input
              id="item-sector"
              {...register('storageSector')}
              {...errorProps('storageSector')}
            />
            {renderError('storageSector')}
          </div>
          <div className="space-y-1">
            <Label htmlFor="item-frequency">Frequência de inventário</Label>
            <SearchableSelect
              id="item-frequency"
              ariaLabel="Frequência de inventário"
              value={inventoryFrequency || null}
              onChange={(next) =>
                setValue('inventoryFrequency', next, { shouldValidate: true })
              }
              options={frequencyOptions}
              placeholder="Selecione"
              invalid={!!errors.inventoryFrequency}
              describedBy={
                errors.inventoryFrequency
                  ? 'item-inventoryFrequency-error'
                  : undefined
              }
            />
            {renderError('inventoryFrequency')}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="item-description">Descrição</Label>
            <Input
              id="item-description"
              {...register('description')}
              {...errorProps('description')}
            />
            {renderError('description')}
          </div>
          <div>
            <Label htmlFor="item-preparation-time">Tempo de preparo (min)</Label>
            <Input
              id="item-preparation-time"
              type="number"
              min={0}
              step="1"
              {...register('preparationTime')}
              {...errorProps('preparationTime')}
            />
            {renderError('preparationTime')}
          </div>
        </div>

        <div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              {...register('isActive')}
              {...errorProps('isActive')}
            />
            Ativo
          </label>
          {renderError('isActive')}
        </div>
      </section>

      <section className="space-y-2">
        <h3 className="text-base font-semibold">Permissões</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              {...register('canPurchase')}
              {...errorProps('canPurchase')}
            />
            {ITEM_PERMISSION_LABELS.purchase}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('canProduce')} />
            {ITEM_PERMISSION_LABELS.produce}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('canIngredient')} />
            {ITEM_PERMISSION_LABELS.ingredient}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register('canSell')} />
            {ITEM_PERMISSION_LABELS.sell}
          </label>
        </div>
        {renderError('canPurchase')}
        <p className="text-sm text-muted-foreground">
          Classificação:{' '}
          <span data-testid="item-kind-preview">{itemKindLabel(previewKind)}</span>
        </p>
      </section>

      <section className="space-y-4">
        <h3 className="text-base font-semibold">Estoque e custo</h3>

        <div>
          <Label htmlFor="item-min-stock">Estoque mínimo</Label>
          <Input
            id="item-min-stock"
            type="number"
            min={0}
            step="0.001"
            {...register('minStock')}
            {...errorProps('minStock')}
          />
          {renderError('minStock')}
        </div>

        {item ? (
          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div
                data-testid="item-stock-readonly"
                className="rounded-md border border-border px-3 py-2 text-sm"
              >
                Saldo atual: {formatQuantity(item.stock, item.unit)}
              </div>
              <div
                data-testid="item-cost-readonly"
                className="rounded-md border border-border px-3 py-2 text-sm"
              >
                Custo médio: {formatBRL(item.costPrice)}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Saldo e custo são alterados por movimentações de estoque e
              inventário.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="item-stock">Saldo inicial</Label>
              <Input
                id="item-stock"
                type="number"
                min={0}
                step="0.001"
                {...register('stock')}
                {...errorProps('stock')}
              />
              {renderError('stock')}
            </div>
            <div>
              <Label htmlFor="item-cost-price">Custo unitário</Label>
              <Input
                id="item-cost-price"
                type="number"
                min={0}
                step="0.01"
                {...register('costPrice')}
                {...errorProps('costPrice')}
              />
              {renderError('costPrice')}
            </div>
          </div>
        )}

        {canSell && (
          <div>
            <Label htmlFor="item-sale-price">Preço de venda</Label>
            <Input
              id="item-sale-price"
              type="number"
              min={0}
              step="0.01"
              {...register('salePrice')}
              {...errorProps('salePrice')}
            />
            {renderError('salePrice')}
          </div>
        )}
      </section>

      {canPurchase && (
        <section className="space-y-1">
          <Label htmlFor="item-supplier">Fornecedor</Label>
          <SearchableSelect
            id="item-supplier"
            ariaLabel="Fornecedor"
            value={supplierId || null}
            onChange={(next) =>
              setValue('supplierId', next, { shouldValidate: true })
            }
            options={supplierOptions}
            placeholder="Selecione"
            emptyMessage="Nenhum fornecedor encontrado."
            invalid={!!errors.supplierId}
            describedBy={
              errors.supplierId ? 'item-supplierId-error' : undefined
            }
          />
          {renderError('supplierId')}
        </section>
      )}

      {canProduce && (
        <Link
          href="/fichas"
          className="inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Abrir ficha técnica
        </Link>
      )}

      {apiError && (
        <p role="alert" className="text-sm text-destructive">
          {apiError}
        </p>
      )}

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Salvando...' : 'Salvar'}
      </Button>
    </form>
  );
}
