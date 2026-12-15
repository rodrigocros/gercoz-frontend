'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCreatePurchase } from '@/hooks/use-purchases';
import type { Ingredient } from '@/hooks/use-ingredients';
import { useSuppliers } from '@/hooks/use-suppliers';
import type { Supplier } from '@/hooks/use-suppliers';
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

const schema = z.object({
  supplierId: z.string().min(1, 'Fornecedor obrigatório'),
  quantity: z.coerce.number().positive('Quantidade deve ser positiva'),
  totalValue: z.coerce.number().positive('Valor total deve ser positivo'),
  purchasedAt: z.string().min(1, 'Data obrigatória'),
  notes: z.string().optional(),
});

type FormInput = z.input<typeof schema>;
type FormData = z.infer<typeof schema>;

function todayISO(): string {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

interface Props {
  ingredient: Ingredient;
  onSuccess: () => void;
}

export default function PurchaseForm({ ingredient, onSuccess }: Props) {
  const create = useCreatePurchase(ingredient.id);
  const { data: suppliersData } = useSuppliers({});

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      supplierId: ingredient.supplierId ?? '',
      quantity: 0,
      totalValue: 0,
      purchasedAt: todayISO(),
      notes: '',
    },
  });

  const suppliers = (suppliersData ?? []) as Supplier[];
  const quantity = Number(watch('quantity'));
  const totalValue = Number(watch('totalValue'));
  const unitPrice = quantity > 0 ? totalValue / quantity : 0;

  const onSubmit = async (data: FormData) => {
    await create.mutateAsync({
      supplierId: data.supplierId,
      quantity: data.quantity,
      totalValue: data.totalValue,
      purchasedAt: new Date(`${data.purchasedAt}T12:00:00`).toISOString(),
      notes: data.notes || undefined,
    });
    onSuccess();
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-2" noValidate>
      <div>
        <Label htmlFor="supplier">Fornecedor</Label>
        <Select
          value={watch('supplierId') || null}
          items={suppliers.map((s) => ({
            value: s.id,
            label: s.isActive ? s.name : `${s.name} (inativo)`,
          }))}
          onValueChange={(v) =>
            setValue('supplierId', (v as string) ?? '', { shouldValidate: true })
          }
        >
          <SelectTrigger id="supplier" className="w-full">
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {suppliers.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.isActive ? s.name : `${s.name} (inativo)`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.supplierId && (
          <p className="text-red-500 text-sm">{errors.supplierId.message}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="quantity">Quantidade</Label>
          <Input id="quantity" type="number" step="0.001" {...register('quantity')} />
          {errors.quantity && (
            <p className="text-red-500 text-sm">{errors.quantity.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="totalValue">Valor total (R$)</Label>
          <Input id="totalValue" type="number" step="0.01" {...register('totalValue')} />
          {errors.totalValue && (
            <p className="text-red-500 text-sm">{errors.totalValue.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="purchasedAt">Data</Label>
          <Input id="purchasedAt" type="date" {...register('purchasedAt')} />
          {errors.purchasedAt && (
            <p className="text-red-500 text-sm">{errors.purchasedAt.message}</p>
          )}
        </div>
        <div>
          <Label>Preço unitário</Label>
          <p className="text-sm text-muted-foreground">
            {unitPrice > 0
              ? unitPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
              : '—'}
          </p>
        </div>
      </div>

      <div>
        <Label htmlFor="notes">Observação</Label>
        <Input id="notes" {...register('notes')} />
      </div>

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Salvando...' : 'Salvar'}
      </Button>
    </form>
  );
}
