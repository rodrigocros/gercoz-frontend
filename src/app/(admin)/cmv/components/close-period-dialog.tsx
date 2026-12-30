'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useClosePeriod, usePreviewPeriod } from '@/hooks/use-cmv';
import { extractApiError } from '@/lib/api-error';
import { formatBRL, formatPercent } from '@/lib/number';
import {
  CMV_CLASS_LABELS,
  CMV_CLASS_ORDER,
  CMV_PERIOD_TYPE_LABELS,
  type CmvPeriod,
  type CmvPreview,
} from '@/types/cmv';
import { formatDateBR } from '../format';

const OPENING_SOURCE_LABELS: Record<string, string> = {
  PREVIOUS_CLOSED: 'Abertura encadeada do fechamento anterior',
  OPENING_COUNT: 'Contagem inicial',
  LAST_COUNT_PLUS_MOVEMENTS: 'Última contagem validada + movimentos',
  OPENING_ZERO: 'Abertura zero',
};

const openingLabel = (source: string | null): string =>
  source && OPENING_SOURCE_LABELS[source]
    ? OPENING_SOURCE_LABELS[source]
    : 'Sem abertura válida';

interface ClosePeriodDialogProps {
  open: boolean;
  period: CmvPeriod | null;
  onOpenChange: (open: boolean) => void;
}

export default function ClosePeriodDialog({
  open,
  period,
  onOpenChange,
}: ClosePeriodDialogProps) {
  const { mutateAsync: previewAsync, isPending: previewPending } =
    usePreviewPeriod();
  const { mutateAsync: closeAsync, isPending: closePending } =
    useClosePeriod();

  const [preview, setPreview] = useState<CmvPreview | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [openingZero, setOpeningZero] = useState(false);

  const applyPreview = (data: CmvPreview) => {
    setPreview(data);
    if (data.opening.valid) setOpeningZero(false);
  };

  useEffect(() => {
    if (!open || !period?.id) return;
    let cancelled = false;
    setPreview(null);
    setPreviewError('');
    setSubmitError('');
    setOpeningZero(false);
    previewAsync(period.id)
      .then((data) => {
        if (!cancelled) applyPreview(data);
      })
      .catch((error) => {
        if (!cancelled) setPreviewError(extractApiError(error));
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, period?.id]);

  const blockers = preview?.blockers;
  const coverageBlocked = Boolean(
    blockers &&
      (blockers.missingCoverage.length > 0 ||
        blockers.pending.length > 0 ||
        blockers.openCounts.length > 0),
  );
  const openingBlocked = preview ? !preview.opening.valid : true;
  const otherBlocked = Boolean(
    preview && !preview.blockers.canClose && !openingBlocked,
  );
  const canConfirm = Boolean(
    preview &&
      !coverageBlocked &&
      !otherBlocked &&
      (!openingBlocked || openingZero) &&
      !closePending,
  );
  const needsOpeningZero = Boolean(preview && !preview.opening.valid);

  const handleConfirm = async () => {
    if (!period || !canConfirm) return;
    setSubmitError('');
    try {
      await closeAsync({
        id: period.id,
        ...(needsOpeningZero && openingZero ? { openingZero: true } : {}),
      });
      onOpenChange(false);
    } catch (error) {
      setSubmitError(extractApiError(error));
      previewAsync(period.id)
        .then((data) => applyPreview(data))
        .catch((previewError) =>
          setPreviewError(extractApiError(previewError)),
        );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Fechar período</DialogTitle>
          <DialogDescription>
            {period
              ? `${CMV_PERIOD_TYPE_LABELS[period.type]} ${period.periodKey} (${formatDateBR(period.startDate)} a ${formatDateBR(period.endDate)})`
              : 'Confirme o fechamento do período selecionado.'}
          </DialogDescription>
        </DialogHeader>

        {previewError ? (
          <p role="alert" className="text-sm text-destructive">
            {previewError}
          </p>
        ) : null}

        {previewPending && !preview ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando prévia...
          </p>
        ) : null}

        {preview ? (
          <div className="space-y-4">
            <p className="text-sm font-medium">Prévia do fechamento</p>

            <section
              data-testid="preview-coverage"
              className="rounded-md border p-3 text-sm"
            >
              <h3 className="mb-1 font-medium">Cobertura</h3>
              <p>
                {preview.coverage.counted} de {preview.coverage.required}{' '}
                contados ({formatPercent(preview.coverage.percent, 0)}) ·{' '}
                {preview.coverage.estimatedItems} estimados ·{' '}
                {preview.coverage.pending.length} pendentes
              </p>
              {preview.coverage.missing.length > 0 ? (
                <p className="mt-1 text-destructive">
                  Faltam contagens: {preview.coverage.missing
                    .map((entry) => entry.name)
                    .join(', ')}
                </p>
              ) : null}
              {preview.coverage.pending.length > 0 ? (
                <ul className="mt-1 list-disc pl-5 text-destructive">
                  {preview.coverage.pending.map((entry) => (
                    <li key={`${entry.itemId}-${entry.reason ?? ''}`}>
                      {entry.name}
                      {entry.reason ? ` — ${entry.reason}` : ''}
                    </li>
                  ))}
                </ul>
              ) : null}
              {preview.coverage.estimated.length > 0 ? (
                <p className="mt-1 text-muted-foreground">
                  Estimados: {preview.coverage.estimated
                    .map((entry) => entry.name)
                    .join(', ')}
                </p>
              ) : null}
            </section>

            <section
              data-testid="preview-blockers"
              className="rounded-md border p-3 text-sm"
            >
              <h3 className="mb-1 font-medium">Bloqueios</h3>
              {coverageBlocked ||
              otherBlocked ||
              preview.blockers.openingIssue ? (
                <ul className="list-disc space-y-1 pl-5 text-destructive">
                  {preview.blockers.missingCoverage.map((entry) => (
                    <li key={`missing-${entry.itemId}`}>
                      Sem contagem validada: {entry.name}
                    </li>
                  ))}
                  {preview.blockers.pending.map((entry) => (
                    <li key={`pending-${entry.itemId}`}>
                      Pendência: {entry.name}
                      {entry.reason ? ` — ${entry.reason}` : ''}
                    </li>
                  ))}
                  {preview.blockers.openCounts.length > 0 ? (
                    <li>
                      Contagem aberta no período (
                      {preview.blockers.openCounts.length})
                    </li>
                  ) : null}
                  {preview.blockers.openingIssue ? (
                    <li>{preview.blockers.openingIssue}</li>
                  ) : null}
                </ul>
              ) : (
                <p className="text-muted-foreground">
                  Nenhum bloqueio identificado.
                </p>
              )}
            </section>

            <section
              data-testid="preview-opening"
              className="rounded-md border p-3 text-sm"
            >
              <h3 className="mb-1 font-medium">Abertura</h3>
              <p>{openingLabel(preview.opening.source)}</p>
              <ul className="mt-1 grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                {CMV_CLASS_ORDER.map((cls) => (
                  <li key={cls}>
                    {CMV_CLASS_LABELS[cls]}:{' '}
                    {formatBRL(preview.payload.opening[cls].value)}
                  </li>
                ))}
              </ul>
              {!preview.opening.valid ? (
                <>
                  <label className="mt-3 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={openingZero}
                      onChange={(event) => setOpeningZero(event.target.checked)}
                      aria-label="Abertura zero"
                    />
                    Abertura zero
                  </label>
                  {openingZero ? (
                    <p className="mt-1 text-xs text-destructive">
                      Com Abertura zero, o estoque inicial será considerado zero
                      para este fechamento.
                    </p>
                  ) : null}
                </>
              ) : null}
            </section>

            <section
              data-testid="preview-totals"
              className="grid grid-cols-2 gap-2 rounded-md border p-3 text-sm"
            >
              <div>
                <span className="text-muted-foreground">Vendas líquidas: </span>
                {formatBRL(preview.payload.sales.netRevenue)}
              </div>
              <div>
                <span className="text-muted-foreground">CMV teórico: </span>
                {formatBRL(preview.payload.cmvTeorico)}
              </div>
              <div>
                <span className="text-muted-foreground">CMV efetivo: </span>
                {formatBRL(preview.payload.cmvEfetivoVendas)}
              </div>
              <div>
                <span className="text-muted-foreground">Consumo apurado: </span>
                {formatBRL(preview.payload.consumoApuradoInventario)}
              </div>
              <div>
                <span className="text-muted-foreground">Desvio CMV: </span>
                {formatBRL(preview.payload.desvioCmv)}
              </div>
              <div>
                <span className="text-muted-foreground">
                  Desvio teórico-efetivo:{' '}
                </span>
                {formatBRL(preview.payload.desvioTeoricoEfetivo)}
              </div>
            </section>

            <section
              data-testid="preview-warnings"
              className="rounded-md border p-3 text-sm"
            >
              <h3 className="mb-1 font-medium">Avisos</h3>
              {preview.payload.warnings.length > 0 ? (
                <ul className="list-disc space-y-1 pl-5">
                  {preview.payload.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">Sem avisos.</p>
              )}
            </section>
          </div>
        ) : null}

        {submitError ? (
          <p role="alert" className="text-sm text-destructive">
            {submitError}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={closePending}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            disabled={!canConfirm}
            onClick={handleConfirm}
          >
            Confirmar fechamento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
