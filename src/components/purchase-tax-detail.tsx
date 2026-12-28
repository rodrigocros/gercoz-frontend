'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  TAX_FIELDS,
  type TaxComponentDraft,
  type TaxComponentKey,
  type TaxDetailDraft,
} from '@/lib/invoice-tax';

interface PurchaseTaxDetailProps {
  idPrefix: string;
  value: TaxDetailDraft;
  onChange: (next: TaxDetailDraft) => void;
  disabledOutside?: boolean;
}

const GROUPS: Array<{
  key: 'porDentro' | 'porFora' | 'reforma';
  title: string;
}> = [
  { key: 'porDentro', title: 'Por dentro do preço (não somam ao total)' },
  {
    key: 'porFora',
    title: 'Por fora do preço (somam ao total e ao custo)',
  },
  {
    key: 'reforma',
    title:
      'Reforma tributária (IBS e CBS por dentro; Imposto Seletivo por fora)',
  },
];

const COMPONENT_FIELDS: Array<{
  field: keyof TaxComponentDraft;
  label: string;
}> = [
  { field: 'cst', label: 'CST' },
  { field: 'base', label: 'base de cálculo' },
  { field: 'rate', label: 'alíquota' },
  { field: 'value', label: 'valor' },
];

export default function PurchaseTaxDetail({
  idPrefix,
  value,
  onChange,
  disabledOutside = false,
}: PurchaseTaxDetailProps) {
  const updateComponent = (
    key: TaxComponentKey,
    field: keyof TaxComponentDraft,
    fieldValue: string,
  ) => {
    onChange({
      ...value,
      components: {
        ...value.components,
        [key]: { ...value.components[key], [field]: fieldValue },
      },
    });
  };

  return (
    <details className="rounded-lg border border-border p-3">
      <summary className="cursor-pointer text-sm font-medium">
        Detalhamento fiscal (opcional)
      </summary>
      <div className="mt-3 space-y-4">
        {disabledOutside ? (
          <p className="text-xs text-muted-foreground">
            Limpe &quot;Impostos por fora (R$)&quot; para detalhar por item
          </p>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor={`${idPrefix}-ncm`}>NCM</Label>
            <Input
              id={`${idPrefix}-ncm`}
              value={value.ncm}
              onChange={(event) =>
                onChange({ ...value, ncm: event.target.value })
              }
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${idPrefix}-cfop`}>CFOP</Label>
            <Input
              id={`${idPrefix}-cfop`}
              value={value.cfop}
              onChange={(event) =>
                onChange({ ...value, cfop: event.target.value })
              }
            />
          </div>
        </div>

        {GROUPS.map((group) => {
          const fields = TAX_FIELDS.filter(
            (item) => item.group === group.key,
          );
          return (
            <fieldset key={group.key} className="space-y-3">
              <legend className="text-xs font-semibold uppercase text-muted-foreground">
                {group.title}
              </legend>
              {fields.map((tax) => {
                const draft = value.components[tax.key];
                const disabled = disabledOutside && tax.outside;
                return (
                  <div key={tax.key} className="space-y-1">
                    <p className="text-sm font-medium">{tax.label}</p>
                    <div className="grid gap-2 sm:grid-cols-4">
                      {COMPONENT_FIELDS.map(({ field, label }) => {
                        const id = `${idPrefix}-${tax.key}-${field}`;
                        const ariaLabel = `${tax.label} ${label}`;
                        return (
                          <div key={field} className="space-y-1">
                            <Label htmlFor={id} className="text-xs">
                              {ariaLabel}
                            </Label>
                            <Input
                              id={id}
                              aria-label={ariaLabel}
                              inputMode={
                                field === 'cst' ? 'text' : 'decimal'
                              }
                              disabled={disabled}
                              value={draft[field]}
                              onChange={(event) =>
                                updateComponent(
                                  tax.key,
                                  field,
                                  event.target.value,
                                )
                              }
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </fieldset>
          );
        })}
      </div>
    </details>
  );
}
