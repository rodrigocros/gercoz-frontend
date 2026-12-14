'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  useCloseDeviation,
  useTransitionDeviation,
  useVerifyDeviation,
} from '@/hooks/use-deviations';
import {
  buildCloseInput,
  buildTransitionInput,
  buildVerifyInput,
  validateClose,
  validateTransition,
  validateVerify,
} from '@/lib/deviation';
import { extractApiError, isConflictError } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type {
  CloseDeviationValues,
  DeviationActionValues,
  DeviationDetail,
  VerifyDeviationValues,
} from '@/types/deviation';

export interface DeviationDialogProps {
  deviation: DeviationDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConflict?: () => void;
}

interface TreatmentDialogProps extends DeviationDialogProps {
  mode: 'first' | 'retreat';
}

const PASSED_ITEMS: { label: string; value: 'true' | 'false' }[] = [
  { label: 'Sim', value: 'true' },
  { label: 'Não', value: 'false' },
];

const TEXTAREA_CLASSES =
  'min-h-24 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30';

const emptyActionValues = (): DeviationActionValues => ({
  containment: '',
  cause: '',
  correctiveAction: '',
  disposition: '',
  newDueAt: '',
  notes: '',
});

const emptyVerifyValues = (): VerifyDeviationValues => ({
  verificationMethod: '',
  verificationResult: '',
  evidence: '',
  verificationPassed: '',
  notes: '',
});

const emptyCloseValues = (): CloseDeviationValues => ({
  disposition: '',
  notes: '',
});

type FieldErrors<TValues> = Partial<Record<keyof TValues, string>>;

function useDeviationForm<TValues extends object>(
  open: boolean,
  emptyValues: () => TValues,
  validate: (values: TValues) => FieldErrors<TValues>,
  submit: (values: TValues) => Promise<unknown>,
  onOpenChange: (open: boolean) => void,
  onConflict?: () => void,
) {
  const [values, setValues] = useState<TValues>(emptyValues);
  const [errors, setErrors] = useState<FieldErrors<TValues>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(emptyValues());
      setErrors({});
      setError(null);
    }
  }, [open, emptyValues]);

  const updateField = (field: keyof TValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (error) setError(null);
  };

  const handleSubmit = async () => {
    setError(null);
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    try {
      await submit(values);
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  return { values, errors, error, updateField, handleSubmit };
}

interface DialogShellProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  submitLabel: string;
  isPending: boolean;
  error: string | null;
  onSubmit: () => void;
  children: ReactNode;
}

function DialogShell({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  isPending,
  error,
  onSubmit,
  children,
}: DialogShellProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">{children}</div>

        <ApiError error={error} />

        <DialogFooter>
          <Button className="h-11" disabled={isPending} onClick={onSubmit}>
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface FieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  error?: string;
}

function Field({ id, label, value, onChange, type, error }: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        autoComplete="off"
        className="h-11"
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

interface TextareaFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

function TextareaField({ id, label, value, onChange, error }: TextareaFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        value={value}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
        className={TEXTAREA_CLASSES}
      />
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}

function ApiError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  );
}

export function ContainDialog({
  deviation,
  open,
  onOpenChange,
  onConflict,
}: DeviationDialogProps) {
  const transition = useTransitionDeviation();
  const form = useDeviationForm(
    open,
    emptyActionValues,
    (values) => validateTransition('contain', values),
    (values) =>
      transition.mutateAsync({
        id: deviation.id,
        ...buildTransitionInput('contain', deviation.version, values),
      }),
    onOpenChange,
    onConflict,
  );

  return (
    <DialogShell
      open={open}
      onOpenChange={onOpenChange}
      title="Registrar contenção"
      description={`Informe a ação imediata para conter o desvio ${deviation.code}.`}
      submitLabel="Conter"
      isPending={transition.isPending}
      error={form.error}
      onSubmit={form.handleSubmit}
    >
      <TextareaField
        id="containment"
        label="Contenção"
        value={form.values.containment}
        onChange={(v) => form.updateField('containment', v)}
        error={form.errors.containment}
      />
    </DialogShell>
  );
}

export function TreatmentDialog({
  deviation,
  open,
  onOpenChange,
  onConflict,
  mode,
}: TreatmentDialogProps) {
  const transition = useTransitionDeviation();
  const form = useDeviationForm(
    open,
    emptyActionValues,
    (values) => validateTransition('treat', values),
    (values) =>
      transition.mutateAsync({
        id: deviation.id,
        ...buildTransitionInput('treat', deviation.version, values),
      }),
    onOpenChange,
    onConflict,
  );

  const title = mode === 'first' ? 'Tratar desvio' : 'Revisar tratamento';
  const description =
    mode === 'first'
      ? 'Registre a causa e a ação corretiva do desvio.'
      : 'Revise a causa e a ação corretiva do tratamento.';
  const submitLabel = mode === 'first' ? 'Tratar' : 'Revisar tratamento';

  return (
    <DialogShell
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      submitLabel={submitLabel}
      isPending={transition.isPending}
      error={form.error}
      onSubmit={form.handleSubmit}
    >
      <TextareaField
        id="treat-cause"
        label="Causa"
        value={form.values.cause}
        onChange={(v) => form.updateField('cause', v)}
        error={form.errors.cause}
      />
      <TextareaField
        id="treat-corrective"
        label="Ação corretiva"
        value={form.values.correctiveAction}
        onChange={(v) => form.updateField('correctiveAction', v)}
        error={form.errors.correctiveAction}
      />
      <Field
        id="treat-disposition"
        label="Disposição"
        value={form.values.disposition}
        onChange={(v) => form.updateField('disposition', v)}
        error={form.errors.disposition}
      />
      <Field
        id="treat-notes"
        label="Observações"
        value={form.values.notes}
        onChange={(v) => form.updateField('notes', v)}
        error={form.errors.notes}
      />
    </DialogShell>
  );
}

export function VerificationDialog({
  deviation,
  open,
  onOpenChange,
  onConflict,
}: DeviationDialogProps) {
  const verify = useVerifyDeviation();
  const form = useDeviationForm(
    open,
    emptyVerifyValues,
    validateVerify,
    (values) =>
      verify.mutateAsync({
        id: deviation.id,
        ...buildVerifyInput(deviation.version, values),
      }),
    onOpenChange,
    onConflict,
  );

  return (
    <DialogShell
      open={open}
      onOpenChange={onOpenChange}
      title="Verificar desvio"
      description="Registre o resultado da verificação de eficácia."
      submitLabel="Verificar"
      isPending={verify.isPending}
      error={form.error}
      onSubmit={form.handleSubmit}
    >
      <Field
        id="verify-method"
        label="Método"
        value={form.values.verificationMethod}
        onChange={(v) => form.updateField('verificationMethod', v)}
        error={form.errors.verificationMethod}
      />
      <TextareaField
        id="verify-result"
        label="Resultado"
        value={form.values.verificationResult}
        onChange={(v) => form.updateField('verificationResult', v)}
        error={form.errors.verificationResult}
      />
      <TextareaField
        id="verify-evidence"
        label="Evidência"
        value={form.values.evidence}
        onChange={(v) => form.updateField('evidence', v)}
        error={form.errors.evidence}
      />

      <div className="space-y-2">
        <Label htmlFor="verify-passed">Eficácia comprovada</Label>
        <Select
          items={PASSED_ITEMS}
          value={form.values.verificationPassed || null}
          onValueChange={(value) =>
            form.updateField(
              'verificationPassed',
              (value as 'true' | 'false') ?? '',
            )
          }
        >
          <SelectTrigger id="verify-passed" className="h-11 w-full">
            <SelectValue placeholder="Selecione" />
          </SelectTrigger>
          <SelectContent>
            {PASSED_ITEMS.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {form.errors.verificationPassed ? (
          <p className="text-xs text-destructive">
            {form.errors.verificationPassed}
          </p>
        ) : null}
      </div>

      <Field
        id="verify-notes"
        label="Observações"
        value={form.values.notes}
        onChange={(v) => form.updateField('notes', v)}
      />
    </DialogShell>
  );
}

export function CloseDeviationDialog({
  deviation,
  open,
  onOpenChange,
  onConflict,
}: DeviationDialogProps) {
  const close = useCloseDeviation();
  const form = useDeviationForm(
    open,
    emptyCloseValues,
    validateClose,
    (values) =>
      close.mutateAsync({
        id: deviation.id,
        ...buildCloseInput(deviation.version, values),
      }),
    onOpenChange,
    onConflict,
  );

  return (
    <DialogShell
      open={open}
      onOpenChange={onOpenChange}
      title="Encerrar desvio"
      description={`Registre a disposição final do desvio ${deviation.code}.`}
      submitLabel="Encerrar"
      isPending={close.isPending}
      error={form.error}
      onSubmit={form.handleSubmit}
    >
      <Field
        id="close-disposition"
        label="Disposição"
        value={form.values.disposition}
        onChange={(v) => form.updateField('disposition', v)}
      />
      <Field
        id="close-notes"
        label="Observações"
        value={form.values.notes}
        onChange={(v) => form.updateField('notes', v)}
      />
    </DialogShell>
  );
}

export function ReopenDialog({
  deviation,
  open,
  onOpenChange,
  onConflict,
}: DeviationDialogProps) {
  const transition = useTransitionDeviation();
  const form = useDeviationForm(
    open,
    emptyActionValues,
    (values) => validateTransition('reopen', values),
    (values) =>
      transition.mutateAsync({
        id: deviation.id,
        ...buildTransitionInput('reopen', deviation.version, values),
      }),
    onOpenChange,
    onConflict,
  );

  return (
    <DialogShell
      open={open}
      onOpenChange={onOpenChange}
      title="Reabrir desvio"
      description={`O desvio ${deviation.code} voltará a ser tratado.`}
      submitLabel="Reabrir"
      isPending={transition.isPending}
      error={form.error}
      onSubmit={form.handleSubmit}
    >
      <Field
        id="reopen-due"
        label="Novo prazo"
        type="datetime-local"
        value={form.values.newDueAt}
        onChange={(v) => form.updateField('newDueAt', v)}
        error={form.errors.newDueAt}
      />
      <TextareaField
        id="reopen-notes"
        label="Justificativa"
        value={form.values.notes}
        onChange={(v) => form.updateField('notes', v)}
        error={form.errors.notes}
      />
    </DialogShell>
  );
}
