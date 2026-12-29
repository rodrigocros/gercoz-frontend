'use client';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  useCreateSupplier,
  useUpdateSupplier,
  useSetSupplierHomologation,
} from '@/hooks/use-suppliers';
import type {
  Supplier,
  SupplierHomologationStatus,
  TaxRegime,
} from '@/hooks/use-suppliers';
import { useAuth } from '@/contexts/auth-context';
import { BRAZILIAN_STATES, getCitiesByState } from '@/lib/brazil-locations';
import { extractApiError, extractFieldErrors } from '@/lib/api-error';
import {
  HOMOLOGATION_LABELS,
  TAX_REGIME_LABELS,
} from '@/lib/supplier-homologation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import SupplierLicenses from './supplier-licenses';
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
  taxRegime: z.string().optional(),
  stateRegistration: z.string().optional(),
  municipalRegistration: z.string().optional(),
  cnae: z.string().optional(),
  paymentTerms: z.string().optional(),
  deliveryLeadTimeDays: z
    .string()
    .optional()
    .refine(
      (value) => !value || /^\d+$/.test(value.trim()),
      'Prazo de entrega deve ser um número inteiro',
    ),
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

const TAX_REGIME_ITEMS = (
  Object.keys(TAX_REGIME_LABELS) as TaxRegime[]
).map((value) => ({ value, label: TAX_REGIME_LABELS[value] }));

export default function SupplierForm({ supplier, onSuccess }: Props) {
  const { user } = useAuth();
  const create = useCreateSupplier();
  const update = useUpdateSupplier();
  const setHomologation = useSetSupplierHomologation();
  const [apiError, setApiError] = useState<string | null>(null);
  const [homologationError, setHomologationError] = useState<string | null>(
    null,
  );
  const [homologationStatus, setHomologationStatus] =
    useState<SupplierHomologationStatus>(
      supplier?.homologationStatus ?? 'PENDING',
    );
  const [changingHomologation, setChangingHomologation] = useState(false);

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
      taxRegime: supplier?.taxRegime ?? '',
      stateRegistration: supplier?.stateRegistration ?? '',
      municipalRegistration: supplier?.municipalRegistration ?? '',
      cnae: supplier?.cnae ?? '',
      paymentTerms: supplier?.paymentTerms ?? '',
      deliveryLeadTimeDays:
        supplier?.deliveryLeadTimeDays !== null &&
        supplier?.deliveryLeadTimeDays !== undefined
          ? String(supplier.deliveryLeadTimeDays)
          : '',
    },
  });

  const state = watch('state');
  const cities = getCitiesByState(state);

  const onSubmit = async (data: FormData) => {
    setApiError(null);
    clearErrors();
    const payload = {
      ...data,
      taxRegime: (data.taxRegime || undefined) as TaxRegime | undefined,
      stateRegistration: data.stateRegistration?.trim() || undefined,
      municipalRegistration: data.municipalRegistration?.trim() || undefined,
      cnae: data.cnae?.trim() || undefined,
      paymentTerms: data.paymentTerms?.trim() || undefined,
      deliveryLeadTimeDays:
        data.deliveryLeadTimeDays && data.deliveryLeadTimeDays.trim() !== ''
          ? Number(data.deliveryLeadTimeDays)
          : undefined,
    };
    try {
      if (supplier) {
        await update.mutateAsync({ id: supplier.id, ...payload });
      } else {
        await create.mutateAsync(payload);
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

  const handleHomologation = async (status: SupplierHomologationStatus) => {
    if (!supplier) return;
    setHomologationError(null);
    setChangingHomologation(true);
    try {
      await setHomologation.mutateAsync({ id: supplier.id, status });
      setHomologationStatus(status);
    } catch (error) {
      setHomologationError(extractApiError(error));
    } finally {
      setChangingHomologation(false);
    }
  };

  const isAdmin = user?.role === 'ADMIN';

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-2" noValidate>
      <h2 className="text-lg font-semibold">
        {supplier ? 'Editar Fornecedor' : 'Novo Fornecedor'}
      </h2>

      <h3 className="text-base font-semibold">Dados cadastrais</h3>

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

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="tax-regime">Regime tributário</Label>
          <Select
            items={TAX_REGIME_ITEMS}
            value={watch('taxRegime') || null}
            onValueChange={(v) =>
              setValue('taxRegime', (v as string) ?? '', {
                shouldValidate: true,
              })
            }
          >
            <SelectTrigger
              id="tax-regime"
              aria-label="Regime tributário"
              aria-invalid={!!errors.taxRegime}
            >
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {TAX_REGIME_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.taxRegime && (
            <p className="text-red-500 text-sm">{errors.taxRegime.message}</p>
          )}
        </div>
        <div>
          <Label htmlFor="stateRegistration">Inscrição estadual</Label>
          <Input
            id="stateRegistration"
            aria-invalid={!!errors.stateRegistration}
            {...register('stateRegistration')}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="municipalRegistration">Inscrição municipal</Label>
          <Input
            id="municipalRegistration"
            aria-invalid={!!errors.municipalRegistration}
            {...register('municipalRegistration')}
          />
        </div>
        <div>
          <Label htmlFor="cnae">CNAE</Label>
          <Input id="cnae" aria-invalid={!!errors.cnae} {...register('cnae')} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label htmlFor="paymentTerms">Condições de pagamento</Label>
          <Input
            id="paymentTerms"
            aria-invalid={!!errors.paymentTerms}
            {...register('paymentTerms')}
          />
        </div>
        <div>
          <Label htmlFor="deliveryLeadTimeDays">
            Prazo de entrega (dias)
          </Label>
          <Input
            id="deliveryLeadTimeDays"
            inputMode="numeric"
            aria-invalid={!!errors.deliveryLeadTimeDays}
            {...register('deliveryLeadTimeDays')}
          />
          {errors.deliveryLeadTimeDays && (
            <p className="text-red-500 text-sm">
              {errors.deliveryLeadTimeDays.message}
            </p>
          )}
        </div>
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

      <section className="space-y-2 border-t border-border pt-4">
        <h3 className="text-base font-semibold">Homologação</h3>
        {supplier ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  homologationStatus === 'APPROVED'
                    ? 'default'
                    : homologationStatus === 'BLOCKED'
                      ? 'destructive'
                      : 'secondary'
                }
              >
                {HOMOLOGATION_LABELS[homologationStatus]}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {homologationStatus === 'APPROVED'
                  ? 'Fornecedor homologado para compras.'
                  : 'Compras bloqueadas enquanto o fornecedor não estiver homologado.'}
              </span>
            </div>
            {isAdmin ? (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={
                    changingHomologation || homologationStatus === 'APPROVED'
                  }
                  onClick={() => handleHomologation('APPROVED')}
                >
                  Homologar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={
                    changingHomologation || homologationStatus === 'BLOCKED'
                  }
                  onClick={() => handleHomologation('BLOCKED')}
                >
                  Bloquear
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={
                    changingHomologation || homologationStatus === 'PENDING'
                  }
                  onClick={() => handleHomologation('PENDING')}
                >
                  Voltar para em análise
                </Button>
              </div>
            ) : null}
            {homologationError ? (
              <p role="alert" className="text-sm text-destructive">
                {homologationError}
              </p>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Salve o fornecedor para gerenciar a homologação.
          </p>
        )}
      </section>

      {supplier ? (
        <div className="border-t border-border pt-4">
          <SupplierLicenses
            supplierId={supplier.id}
            licenses={supplier.licenses ?? []}
          />
        </div>
      ) : (
        <section className="space-y-2 border-t border-border pt-4">
          <h3 className="text-base font-semibold">Licenças</h3>
          <p className="text-sm text-muted-foreground">
            Salve o fornecedor para adicionar licenças.
          </p>
        </section>
      )}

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
