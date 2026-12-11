'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCreateSupplier, useUpdateSupplier } from '@/hooks/use-suppliers';
import type { Supplier } from '@/hooks/use-suppliers';
import { BRAZILIAN_STATES, getCitiesByState } from '@/lib/brazil-locations';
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
  name: z.string().min(1, 'Nome obrigatório'),
  contactName: z.string().min(1, 'Contato obrigatório'),
  phone: z.string().optional(),
  email: z.string().optional(),
  document: z.string().optional(),
  zipCode: z.string().optional(),
  address: z.string().min(1, 'Endereço obrigatório'),
  addressNumber: z.string().optional(),
  complement: z.string().optional(),
  neighborhood: z.string().optional(),
  city: z.string().min(1, 'Cidade obrigatória'),
  state: z.string().min(1, 'Estado obrigatório'),
  country: z.string().min(1, 'País obrigatório'),
  notes: z.string().optional(),
  isActive: z.boolean(),
});

type FormData = z.infer<typeof schema>;

interface Props {
  supplier?: Supplier | null;
  onSuccess: () => void;
}

export default function SupplierForm({ supplier, onSuccess }: Props) {
  const create = useCreateSupplier();
  const update = useUpdateSupplier();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: supplier?.name ?? '',
      contactName: supplier?.contactName ?? '',
      phone: supplier?.phone ?? '',
      email: supplier?.email ?? '',
      document: supplier?.document ?? '',
      zipCode: supplier?.zipCode ?? '',
      address: supplier?.address ?? '',
      addressNumber: supplier?.addressNumber ?? '',
      complement: supplier?.complement ?? '',
      neighborhood: supplier?.neighborhood ?? '',
      city: supplier?.city ?? '',
      state: supplier?.state ?? '',
      country: supplier?.country ?? 'Brasil',
      notes: supplier?.notes ?? '',
      isActive: supplier?.isActive ?? true,
    },
  });

  const state = watch('state');
  const cities = getCitiesByState(state);

  const onSubmit = async (data: FormData) => {
    if (supplier) {
      await update.mutateAsync({ id: supplier.id, ...data });
    } else {
      await create.mutateAsync(data);
    }
    onSuccess();
  };

  const handleStateChange = (value: string | null) => {
    setValue('state', value ?? '', { shouldValidate: true });
    setValue('city', '');
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-2" noValidate>
      <h2 className="text-lg font-semibold">
        {supplier ? 'Editar Fornecedor' : 'Novo Fornecedor'}
      </h2>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="name">Nome</Label>
          <Input id="name" {...register('name')} />
          {errors.name && <p className="text-red-500 text-sm">{errors.name.message}</p>}
        </div>
        <div>
          <Label htmlFor="contactName">Contato</Label>
          <Input id="contactName" {...register('contactName')} />
          {errors.contactName && (
            <p className="text-red-500 text-sm">{errors.contactName.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="phone">Telefone</Label>
          <Input id="phone" {...register('phone')} />
        </div>
        <div>
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" {...register('email')} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="document">CNPJ/CPF</Label>
          <Input id="document" {...register('document')} />
        </div>
        <div>
          <Label htmlFor="zipCode">CEP</Label>
          <Input id="zipCode" {...register('zipCode')} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="address">Endereço</Label>
          <Input id="address" {...register('address')} />
          {errors.address && (
            <p className="text-red-500 text-sm">{errors.address.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="addressNumber">Número</Label>
          <Input id="addressNumber" {...register('addressNumber')} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="complement">Complemento</Label>
          <Input id="complement" {...register('complement')} />
        </div>
        <div>
          <Label htmlFor="neighborhood">Bairro</Label>
          <Input id="neighborhood" {...register('neighborhood')} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label>Estado</Label>
          <Select
            items={BRAZILIAN_STATES.map((s) => ({ label: s.name, value: s.uf }))}
            value={watch('state') ?? null}
            onValueChange={(v) => handleStateChange(v as string | null)}
          >
            <SelectTrigger aria-label="Estado">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {BRAZILIAN_STATES.map((s) => (
                <SelectItem key={s.uf} value={s.uf}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.state && (
            <p className="text-red-500 text-sm">{errors.state.message}</p>
          )}
        </div>
        <div>
          <Label>Cidade</Label>
          <Select
            items={cities.map((c) => ({ label: c, value: c }))}
            value={watch('city') ?? null}
            onValueChange={(v) => setValue('city', (v as string) ?? '')}
            disabled={!state}
          >
            <SelectTrigger aria-label="Cidade">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {cities.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.city && (
            <p className="text-red-500 text-sm">{errors.city.message}</p>
          )}
        </div>
      </div>

      <div>
        <Label htmlFor="country">País</Label>
        <input type="hidden" {...register('country')} />
        <Input id="country" disabled value="Brasil" />
      </div>

      <div>
        <Label htmlFor="notes">Observações</Label>
        <Input id="notes" {...register('notes')} />
      </div>

      <div className="flex items-center gap-2">
        <input id="isActive" type="checkbox" {...register('isActive')} />
        <Label htmlFor="isActive">Ativo</Label>
      </div>

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Salvando...' : 'Salvar'}
      </Button>
    </form>
  );
}
