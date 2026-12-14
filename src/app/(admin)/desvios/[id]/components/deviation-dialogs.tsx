'use client';

import { useEffect, useState } from 'react';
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
  const [values, setValues] = useState<DeviationActionValues>(emptyActionValues);
  const [errors, setErrors] = useState<ReturnType<typeof validateTransition>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(emptyActionValues());
      setErrors({});
      setError(null);
    }
  }, [open]);

  const updateField = (field: keyof DeviationActionValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async () => {
    setError(null);
    const nextErrors = validateTransition('contain', values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    try {
      await transition.mutateAsync({
        id: deviation.id,
        ...buildTransitionInput('contain', deviation.version, values),
      });
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar contenção</DialogTitle>
          <DialogDescription>
            Informe a ação imediata para conter o desvio {deviation.code}.
          </DialogDescription>
        </DialogHeader>

        <TextareaField
          id="containment"
          label="Contenção"
          value={values.containment}
          onChange={(v) => updateField('containment', v)}
          error={errors.containment}
        />

        <ApiError error={error} />

        <DialogFooter>
          <Button
            className="h-11"
            disabled={transition.isPending}
            onClick={handleSubmit}
          >
            Conter
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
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
  const [values, setValues] = useState<DeviationActionValues>(emptyActionValues);
  const [errors, setErrors] = useState<ReturnType<typeof validateTransition>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(emptyActionValues());
      setErrors({});
      setError(null);
    }
  }, [open]);

  const updateField = (field: keyof DeviationActionValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async () => {
    setError(null);
    const nextErrors = validateTransition('treat', values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    try {
      await transition.mutateAsync({
        id: deviation.id,
        ...buildTransitionInput('treat', deviation.version, values),
      });
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  const title = mode === 'first' ? 'Tratar desvio' : 'Revisar tratamento';
  const description =
    mode === 'first'
      ? 'Registre a causa e a ação corretiva do desvio.'
      : 'Revise a causa e a ação corretiva do tratamento.';
  const submitLabel = mode === 'first' ? 'Tratar' : 'Revisar tratamento';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <TextareaField
            id="treat-cause"
            label="Causa"
            value={values.cause}
            onChange={(v) => updateField('cause', v)}
            error={errors.cause}
          />
          <TextareaField
            id="treat-corrective"
            label="Ação corretiva"
            value={values.correctiveAction}
            onChange={(v) => updateField('correctiveAction', v)}
            error={errors.correctiveAction}
          />
          <Field
            id="treat-disposition"
            label="Disposição"
            value={values.disposition}
            onChange={(v) => updateField('disposition', v)}
          />
          <Field
            id="treat-notes"
            label="Observações"
            value={values.notes}
            onChange={(v) => updateField('notes', v)}
          />
        </div>

        <ApiError error={error} />

        <DialogFooter>
          <Button
            className="h-11"
            disabled={transition.isPending}
            onClick={handleSubmit}
          >
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function VerificationDialog({
  deviation,
  open,
  onOpenChange,
  onConflict,
}: DeviationDialogProps) {
  const verify = useVerifyDeviation();
  const [values, setValues] = useState<VerifyDeviationValues>(emptyVerifyValues);
  const [errors, setErrors] = useState<ReturnType<typeof validateVerify>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(emptyVerifyValues());
      setErrors({});
      setError(null);
    }
  }, [open]);

  const updateField = (field: keyof VerifyDeviationValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async () => {
    setError(null);
    const nextErrors = validateVerify(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    try {
      await verify.mutateAsync({
        id: deviation.id,
        ...buildVerifyInput(deviation.version, values),
      });
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Verificar desvio</DialogTitle>
          <DialogDescription>
            Registre o resultado da verificação de eficácia.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field
            id="verify-method"
            label="Método"
            value={values.verificationMethod}
            onChange={(v) => updateField('verificationMethod', v)}
            error={errors.verificationMethod}
          />
          <TextareaField
            id="verify-result"
            label="Resultado"
            value={values.verificationResult}
            onChange={(v) => updateField('verificationResult', v)}
            error={errors.verificationResult}
          />
          <TextareaField
            id="verify-evidence"
            label="Evidência"
            value={values.evidence}
            onChange={(v) => updateField('evidence', v)}
            error={errors.evidence}
          />

          <div className="space-y-2">
            <Label htmlFor="verify-passed">Eficácia comprovada</Label>
            <Select
              items={PASSED_ITEMS}
              value={values.verificationPassed || null}
              onValueChange={(value) =>
                updateField(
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
            {errors.verificationPassed ? (
              <p className="text-xs text-destructive">{errors.verificationPassed}</p>
            ) : null}
          </div>

          <Field
            id="verify-notes"
            label="Observações"
            value={values.notes}
            onChange={(v) => updateField('notes', v)}
          />
        </div>

        <ApiError error={error} />

        <DialogFooter>
          <Button
            className="h-11"
            disabled={verify.isPending}
            onClick={handleSubmit}
          >
            Verificar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CloseDeviationDialog({
  deviation,
  open,
  onOpenChange,
  onConflict,
}: DeviationDialogProps) {
  const close = useCloseDeviation();
  const [values, setValues] = useState<CloseDeviationValues>(emptyCloseValues);
  const [errors, setErrors] = useState<ReturnType<typeof validateClose>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(emptyCloseValues());
      setErrors({});
      setError(null);
    }
  }, [open]);

  const updateField = (field: keyof CloseDeviationValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async () => {
    setError(null);
    const nextErrors = validateClose(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    try {
      await close.mutateAsync({
        id: deviation.id,
        ...buildCloseInput(deviation.version, values),
      });
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Encerrar desvio</DialogTitle>
          <DialogDescription>
            Registre a disposição final do desvio {deviation.code}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field
            id="close-disposition"
            label="Disposição"
            value={values.disposition}
            onChange={(v) => updateField('disposition', v)}
          />
          <Field
            id="close-notes"
            label="Observações"
            value={values.notes}
            onChange={(v) => updateField('notes', v)}
          />
        </div>

        <ApiError error={error} />

        <DialogFooter>
          <Button
            className="h-11"
            disabled={close.isPending}
            onClick={handleSubmit}
          >
            Encerrar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ReopenDialog({
  deviation,
  open,
  onOpenChange,
  onConflict,
}: DeviationDialogProps) {
  const transition = useTransitionDeviation();
  const [values, setValues] = useState<DeviationActionValues>(emptyActionValues);
  const [errors, setErrors] = useState<ReturnType<typeof validateTransition>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setValues(emptyActionValues());
      setErrors({});
      setError(null);
    }
  }, [open]);

  const updateField = (field: keyof DeviationActionValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (error) setError(null);
  };

  const handleSubmit = async () => {
    setError(null);
    const nextErrors = validateTransition('reopen', values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    try {
      await transition.mutateAsync({
        id: deviation.id,
        ...buildTransitionInput('reopen', deviation.version, values),
      });
      onOpenChange(false);
    } catch (err) {
      setError(extractApiError(err));
      if (isConflictError(err)) onConflict?.();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Reabrir desvio</DialogTitle>
          <DialogDescription>
            O desvio {deviation.code} voltará a ser tratado.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field
            id="reopen-due"
            label="Novo prazo"
            type="datetime-local"
            value={values.newDueAt}
            onChange={(v) => updateField('newDueAt', v)}
            error={errors.newDueAt}
          />
          <TextareaField
            id="reopen-notes"
            label="Justificativa"
            value={values.notes}
            onChange={(v) => updateField('notes', v)}
            error={errors.notes}
          />
        </div>

        <ApiError error={error} />

        <DialogFooter>
          <Button
            className="h-11"
            disabled={transition.isPending}
            onClick={handleSubmit}
          >
            Reabrir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
