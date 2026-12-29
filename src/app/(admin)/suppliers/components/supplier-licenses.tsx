'use client';

import { useState } from 'react';
import {
  useAddSupplierLicense,
  useDeleteSupplierLicense,
  useUpdateSupplierLicense,
} from '@/hooks/use-suppliers';
import type { SupplierLicense } from '@/hooks/use-suppliers';
import { extractApiError } from '@/lib/api-error';
import { todayLocalISO } from '@/lib/date-input';
import { formatDate, isoToDateInput } from '@/lib/datetime';
import { isLicenseExpired } from '@/lib/supplier-homologation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Props {
  supplierId: string;
  licenses: SupplierLicense[];
}

interface LicenseFormState {
  name: string;
  number: string;
  issuedAt: string;
  expiresAt: string;
  attachmentUrl: string;
  notes: string;
}

const emptyForm = (): LicenseFormState => ({
  name: '',
  number: '',
  issuedAt: '',
  expiresAt: '',
  attachmentUrl: '',
  notes: '',
});

const formFromLicense = (license: SupplierLicense): LicenseFormState => ({
  name: license.name ?? '',
  number: license.number ?? '',
  issuedAt: isoToDateInput(license.issuedAt ?? null),
  expiresAt: isoToDateInput(license.expiresAt ?? null),
  attachmentUrl: license.attachmentUrl ?? '',
  notes: license.notes ?? '',
});

export default function SupplierLicenses({ supplierId, licenses }: Props) {
  const addLicense = useAddSupplierLicense();
  const updateLicense = useUpdateSupplierLicense();
  const deleteLicense = useDeleteSupplierLicense();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierLicense | null>(null);
  const [form, setForm] = useState<LicenseFormState>(emptyForm());
  const [formError, setFormError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError(null);
    setApiError(null);
    setFormOpen(true);
  };

  const openEdit = (license: SupplierLicense) => {
    setEditing(license);
    setForm(formFromLicense(license));
    setFormError(null);
    setApiError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
    setApiError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setApiError(null);
    const name = form.name.trim();
    if (!name) {
      setFormError('Nome da licença é obrigatório');
      return;
    }
    const payload = {
      name,
      number: form.number.trim() || undefined,
      issuedAt: form.issuedAt || undefined,
      expiresAt: form.expiresAt || undefined,
      attachmentUrl: form.attachmentUrl.trim() || undefined,
      notes: form.notes.trim() || undefined,
    };
    setSaving(true);
    try {
      if (editing) {
        await updateLicense.mutateAsync({
          supplierId,
          licenseId: editing.id,
          ...payload,
        });
      } else {
        await addLicense.mutateAsync({ supplierId, ...payload });
      }
      closeForm();
    } catch (error) {
      setApiError(extractApiError(error));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (licenseId: string) => {
    setApiError(null);
    setDeletingId(licenseId);
    try {
      await deleteLicense.mutateAsync({ supplierId, licenseId });
    } catch (error) {
      setApiError(extractApiError(error));
    } finally {
      setDeletingId(null);
    }
  };

  const today = todayLocalISO();

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold">Licenças</h3>
        <Button type="button" variant="outline" onClick={openAdd}>
          Adicionar licença
        </Button>
      </div>

      {licenses.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma licença cadastrada.
        </p>
      ) : (
        <ul className="space-y-2">
          {licenses.map((license) => (
            <li
              key={license.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border p-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{license.name}</span>
                  {isLicenseExpired(license.expiresAt, today) ? (
                    <Badge variant="destructive">Vencida</Badge>
                  ) : null}
                  {license.number ? (
                    <span className="text-xs text-muted-foreground">
                      {license.number}
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-muted-foreground">
                  Validade: {formatDate(license.expiresAt ?? null)}
                </p>
                {license.attachmentUrl ? (
                  <a
                    href={license.attachmentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-primary underline underline-offset-4"
                  >
                    Abrir anexo
                  </a>
                ) : null}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => openEdit(license)}
                >
                  Editar
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={deletingId === license.id}
                  onClick={() => handleRemove(license.id)}
                >
                  Remover
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {apiError && !formOpen ? (
        <p role="alert" className="text-sm text-destructive">
          {apiError}
        </p>
      ) : null}

      {formOpen ? (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-lg border border-border p-3"
          noValidate
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="license-name">Nome da licença</Label>
              <Input
                id="license-name"
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({ ...current, name: event.target.value }))
                }
              />
              {formError ? (
                <p role="alert" className="text-xs text-destructive">
                  {formError}
                </p>
              ) : null}
            </div>
            <div className="space-y-1">
              <Label htmlFor="license-number">Número</Label>
              <Input
                id="license-number"
                value={form.number}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    number: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="license-issued-at">Emissão</Label>
              <Input
                id="license-issued-at"
                type="date"
                value={form.issuedAt}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    issuedAt: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="license-expires-at">Validade</Label>
              <Input
                id="license-expires-at"
                type="date"
                value={form.expiresAt}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    expiresAt: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="license-attachment-url">Link do anexo</Label>
              <Input
                id="license-attachment-url"
                value={form.attachmentUrl}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    attachmentUrl: event.target.value,
                  }))
                }
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="license-notes">Observações</Label>
              <Input
                id="license-notes"
                value={form.notes}
                onChange={(event) =>
                  setForm((current) => ({ ...current, notes: event.target.value }))
                }
              />
            </div>
          </div>

          {apiError ? (
            <p role="alert" className="text-sm text-destructive">
              {apiError}
            </p>
          ) : null}

          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar licença'}
            </Button>
            <Button type="button" variant="outline" onClick={closeForm}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
