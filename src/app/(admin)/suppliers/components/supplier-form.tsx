'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useCreateSupplier, useUpdateSupplier } from '@/hooks/use-suppliers';
import type { Supplier } from '@/hooks/use-suppliers';
import { BRAZILIAN_STATES, getCitiesByState } from '@/lib/brazil-locations';
import { extractApiError, extractFieldErrors } from '@/lib/api-error';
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

const RequiredMark = () => (
  <span aria-hidden="true" className="text-destructive">
    *
  </span>
);

const FieldLabel = ({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) => (
  <div className="flex items-center gap-1">
    <Label htmlFor={htmlFor}>{children}</Label>
    <RequiredMark />
  </div>
);

export default function SupplierForm({ supplier, onSuccess }: Props) {
  const create = useCreateSupplier();
  const update = useUpdateSupplier();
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
    setApiError(null);
    clearErrors();
    try {
      if (supplier) {
        await update.mutateAsync({ id: supplier.id, ...data });
      } else {
        await create.mutateAsync(data);
      }
      onSuccess();
    } catch (error) {
      const fieldErrors = extractFieldErrors(error);
      const fields = Object.keys(schema.shape) as Array<keyof FormData>;
      let mapped = false;
      for (const [field, message] of Object.entries(fieldErrors)) {
        if ((fields as string[]).includes(field)) {
          setError(field as keyof FormData, { type: 'server', message });
          mapped = true;
        }
      }
      setApiError(mapped ? null : extractApiError(error));
    }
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
          <FieldLabel htmlFor="name">Nome</FieldLabel>
          <Input
            id="name"
            aria-invalid={!!errors.name}
            {...register('name')}
          />
          {errors.name && (
            <p className="text-red-500 text-sm">{errors.name.message}</p>
          )}
        </div>
        <div>
          <FieldLabel htmlFor="contactName">Contato</FieldLabel>
          <Input
            id="contactName"
            aria-invalid={!!errors.contactName}
            {...register('contactName')}
          />
          {errors.contactName && (
            <p className="text-red-500 text-sm">{errors.contactName.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="phone">Telefone</Label>
          <Input
            id="phone"
            aria-invalid={!!errors.phone}
            {...register('phone')}
          />
          {errors.phone && (
            <p className="text-red-500 text-sm">{errors.phone.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            aria-invalid={!!errors.email}
            {...register('email')}
          />
          {errors.email && (
            <p className="text-red-500 text-sm">{errors.email.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="document">CNPJ/CPF</Label>
          <Input
            id="document"
            aria-invalid={!!errors.document}
            {...register('document')}
          />
          {errors.document && (
            <p className="text-red-500 text-sm">{errors.document.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="zipCode">CEP</Label>
          <Input
            id="zipCode"
            aria-invalid={!!errors.zipCode}
            {...register('zipCode')}
          />
          {errors.zipCode && (
            <p className="text-red-500 text-sm">{errors.zipCode.message}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <FieldLabel htmlFor="address">Endereço</FieldLabel>
          <Input
            id="address"
            aria-invalid={!!errors.address}
            {...register('address')}
          />
          {errors.address && (
            <p className="text-red-500 text-sm">{errors.address.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="addressNumber">Número</Label>
          <Input
            id="addressNumber"
            aria-invalid={!!errors.addressNumber}
            {...register('addressNumber')}
          />
          {errors.addressNumber && (
            <p className="text-red-500 text-sm">
              {errors.addressNumber.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="complement">Complemento</Label>
          <Input
            id="complement"
            aria-invalid={!!errors.complement}
            {...register('complement')}
          />
        </div>
        <div>
          <Label htmlFor="neighborhood">Bairro</Label>
          <Input
            id="neighborhood"
            aria-invalid={!!errors.neighborhood}
            {...register('neighborhood')}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <FieldLabel htmlFor="supplier-state">Estado</FieldLabel>
          <Select
            items={BRAZILIAN_STATES.map((s) => ({ label: s.name, value: s.uf }))}
            value={watch('state') ?? null}
            onValueChange={(v) => handleStateChange(v as string | null)}
          >
            <SelectTrigger
              id="supplier-state"
              aria-label="Estado"
              aria-invalid={!!errors.state}
            >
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
          <FieldLabel htmlFor="supplier-city">Cidade</FieldLabel>
          <Select
            items={cities.map((c) => ({ label: c, value: c }))}
            value={watch('city') ?? null}
            onValueChange={(v) => setValue('city', (v as string) ?? '')}
            disabled={!state}
          >
            <SelectTrigger
              id="supplier-city"
              aria-label="Cidade"
              aria-invalid={!!errors.city}
            >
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
        <FieldLabel htmlFor="country">País</FieldLabel>
        <input type="hidden" {...register('country')} />
        <Input
          id="country"
          disabled
          value="Brasil"
          aria-invalid={!!errors.country}
        />
        {errors.country && (
          <p className="text-red-500 text-sm">{errors.country.message}</p>
        )}
      </div>

      <div>
        <Label htmlFor="notes">Observações</Label>
        <Input
          id="notes"
          aria-invalid={!!errors.notes}
          {...register('notes')}
        />
      </div>

      <div className="flex items-center gap-2">
        <input id="isActive" type="checkbox" {...register('isActive')} />
        <Label htmlFor="isActive">Ativo</Label>
      </div>

      {apiError ? (
        <p role="alert" className="text-sm text-destructive">
          {apiError}
        </p>
      ) : null}

      <Button type="submit" disabled={isSubmitting} className="w-full">
        {isSubmitting ? 'Salvando...' : 'Salvar'}
      </Button>
    </form>
  );
}
