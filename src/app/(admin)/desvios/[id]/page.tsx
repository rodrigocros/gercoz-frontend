'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useDeviation, useTransitionDeviation } from '@/hooks/use-deviations';
import {
  deviationPageActions,
  deviationStatusLabel,
  deviationStatusVariant,
  effectiveDueAt,
  isDeviationOverdue,
  severityLabel,
  severityVariant,
} from '@/lib/deviation';
import { formatDateTime } from '@/lib/datetime';
import { formatNumber } from '@/lib/number';
import { extractApiError, isConflictError } from '@/lib/api-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  CloseDeviationDialog,
  ContainDialog,
  ReopenDialog,
  TreatmentDialog,
  VerificationDialog,
} from './components/deviation-dialogs';
import GenerateMovementDialog from './components/generate-movement-dialog';
function SummaryItem({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function TextValue({ value }: { value: string | null }) {
  return <p className="text-sm whitespace-pre-wrap">{value ?? '—'}</p>;
}

function VerificationLabel({ passed }: { passed: boolean | null }) {
  if (passed === null) return <span>—</span>;
  return passed ? (
    <Badge variant="secondary">Aprovada</Badge>
  ) : (
    <Badge variant="destructive">Reprovada</Badge>
  );
}

export default function DesvioDetalhePage() {
  const { id } = useParams<{ id: string }>();
  const {
    data: deviation,
    isLoading,
    isError,
    error: queryError,
    refetch,
  } = useDeviation(id);
  const advance = useTransitionDeviation();

  const [containOpen, setContainOpen] = useState(false);
  const [treatOpen, setTreatOpen] = useState(false);
  const [advanceOpen, setAdvanceOpen] = useState(false);
  const [advanceError, setAdvanceError] = useState<string | null>(null);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [movementOpen, setMovementOpen] = useState(false);

  if (isLoading) {
    return <p className="p-6 text-muted-foreground">Carregando...</p>;
  }

  if (isError || !deviation) {
    return (
      <div className="space-y-3 p-6">
        <h1 className="text-2xl font-bold">Desvio não encontrado</h1>
        {queryError ? (
          <p role="alert" className="text-sm text-destructive">
            {extractApiError(queryError)}
          </p>
        ) : null}
        <Link
          href="/desvios"
          className="inline-flex h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Voltar para desvios
        </Link>
      </div>
    );
  }

  const actions = deviationPageActions(deviation.status);

  const hasStaleVerification =
    deviation.verificationPassed === true &&
    !!deviation.reopenedAt &&
    (!deviation.verifiedAt ||
      new Date(deviation.verifiedAt) <= new Date(deviation.reopenedAt));

  const hasVerification =
    deviation.verificationMethod !== null ||
    deviation.verificationResult !== null ||
    deviation.verificationPassed !== null ||
    deviation.evidence !== null ||
    deviation.verifiedBy !== null ||
    deviation.verifiedAt !== null;

  const hasReopening =
    deviation.reopenedAt !== null || deviation.newDueAt !== null;

  const impactedQuantity =
    deviation.impactedQuantity === null
      ? '—'
      : `${formatNumber(deviation.impactedQuantity, 4)}${
          deviation.impactedUnit ? ` ${deviation.impactedUnit}` : ''
        }`;

  const handleAdvance = async () => {
    setAdvanceError(null);
    try {
      await advance.mutateAsync({
        id: deviation.id,
        action: 'verify',
        version: deviation.version,
      });
      setAdvanceOpen(false);
    } catch (err) {
      setAdvanceError(extractApiError(err));
      if (isConflictError(err)) refetch();
    }
  };

  return (
    <div className="p-6">
      <Link
        href="/desvios"
        className="mb-4 inline-flex h-11 items-center gap-2 text-sm text-primary underline-offset-4 hover:underline"
      >
        ← Desvios
      </Link>

      <header className="mb-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{deviation.code}</h1>
          <Badge variant={deviationStatusVariant(deviation.status)}>
            {deviationStatusLabel(deviation.status)}
          </Badge>
          <Badge variant={severityVariant(deviation.severity)}>
            {severityLabel(deviation.severity)}
          </Badge>
        </div>
        <p className="text-lg">{deviation.requirement}</p>
        <p className="text-sm text-muted-foreground">
          Aberto em {formatDateTime(deviation.openedAt)}
        </p>
      </header>

      {hasStaleVerification ? (
        <p role="status" className="mb-4 text-sm text-amber-600">
          A verificação anterior à reabertura não encerra o desvio — verifique
          novamente.
        </p>
      ) : null}

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <SummaryItem
          label="Lote"
          value={
            deviation.order ? (
              <Link
                href={`/producao/${deviation.order.id}`}
                className="text-primary hover:underline"
              >
                {deviation.order.code}
              </Link>
            ) : (
              '—'
            )
          }
        />
        <SummaryItem
          label="Responsável"
          value={deviation.responsible ?? '—'}
        />
        <SummaryItem
          label="Insumo"
          value={
            deviation.ingredient
              ? `${deviation.ingredient.name} (${deviation.ingredient.unit})`
              : '—'
          }
        />
        <SummaryItem
          label="Prazo"
          value={
            <span className="inline-flex items-center gap-2">
              {formatDateTime(effectiveDueAt(deviation))}
              {isDeviationOverdue(deviation) ? (
                <Badge variant="destructive">Atrasado</Badge>
              ) : null}
            </span>
          }
        />
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        {actions.includes('contain') ? (
          <Button className="h-11" onClick={() => setContainOpen(true)}>
            Conter
          </Button>
        ) : null}
        {actions.includes('treat') ? (
          <Button className="h-11" onClick={() => setTreatOpen(true)}>
            {deviation.status === 'CONTAINED' ? 'Tratar' : 'Revisar tratamento'}
          </Button>
        ) : null}
        {actions.includes('advance-verification') ? (
          <Button
            className="h-11"
            onClick={() => {
              setAdvanceError(null);
              setAdvanceOpen(true);
            }}
          >
            Enviar para verificação
          </Button>
        ) : null}
        {actions.includes('verify') ? (
          <Button className="h-11" onClick={() => setVerifyOpen(true)}>
            Verificar
          </Button>
        ) : null}
        {actions.includes('close') ? (
          <Button className="h-11" onClick={() => setCloseOpen(true)}>
            Encerrar
          </Button>
        ) : null}
        {actions.includes('reopen') ? (
          <Button className="h-11" onClick={() => setReopenOpen(true)}>
            Reabrir
          </Button>
        ) : null}
        {deviation.ingredientId && deviation.ingredient ? (
          <Button
            className="h-11"
            variant="outline"
            onClick={() => setMovementOpen(true)}
          >
            Gerar movimentação
          </Button>
        ) : null}
      </div>

      <div className="mt-8 space-y-8">
        <Section title="Descrição">
          <TextValue value={deviation.description} />
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            <SummaryItem
              label="Etapa de origem"
              value={deviation.originStep ?? '—'}
            />
            <SummaryItem
              label="Quantidade impactada"
              value={impactedQuantity}
            />
          </div>
        </Section>

        <Section title="Contenção">
          <TextValue value={deviation.containment} />
        </Section>

        <Section title="Causa e ação corretiva">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Causa</p>
              <TextValue value={deviation.cause} />
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Ação corretiva</p>
              <TextValue value={deviation.correctiveAction} />
            </div>
          </div>
        </Section>

        <Section title="Disposição">
          <TextValue value={deviation.disposition} />
        </Section>

        {hasVerification ? (
          <Section title="Verificação">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              <SummaryItem
                label="Método"
                value={deviation.verificationMethod ?? '—'}
              />
              <SummaryItem
                label="Eficácia"
                value={
                  <VerificationLabel passed={deviation.verificationPassed} />
                }
              />
              <SummaryItem
                label="Verificador"
                value={deviation.verifiedBy ?? '—'}
              />
              <SummaryItem
                label="Verificado em"
                value={formatDateTime(deviation.verifiedAt)}
              />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Resultado</p>
                <TextValue value={deviation.verificationResult} />
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Evidência</p>
                <TextValue value={deviation.evidence} />
              </div>
            </div>
          </Section>
        ) : null}

        {hasReopening ? (
          <Section title="Reabertura">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              <SummaryItem
                label="Reaberto em"
                value={formatDateTime(deviation.reopenedAt)}
              />
              <SummaryItem
                label="Novo prazo"
                value={formatDateTime(deviation.newDueAt)}
              />
            </div>
          </Section>
        ) : null}

        <Section title="Linha do tempo">
          <ul className="space-y-3">
            {deviation.events.map((event) => (
              <li key={event.id} className="rounded-lg border p-3">
                <p className="text-sm font-medium">
                  {event.fromStatus
                    ? `${deviationStatusLabel(event.fromStatus)} → ${deviationStatusLabel(event.toStatus)}`
                    : deviationStatusLabel(event.toStatus)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {event.userName} · {formatDateTime(event.at)}
                </p>
                {event.notes ? (
                  <p className="mt-1 text-sm whitespace-pre-wrap">{event.notes}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <ConfirmDialog
        open={advanceOpen}
        title="Enviar para verificação?"
        description={`O desvio ${deviation.code} passará para em verificação.`}
        confirmLabel="Confirmar"
        confirmVariant="default"
        error={advanceError ?? undefined}
        confirmDisabled={advance.isPending}
        onConfirm={handleAdvance}
        onOpenChange={(open) => {
          setAdvanceOpen(open);
          if (!open) setAdvanceError(null);
        }}
      />

      <ContainDialog
        deviation={deviation}
        open={containOpen}
        onOpenChange={setContainOpen}
        onConflict={() => refetch()}
      />
      <TreatmentDialog
        deviation={deviation}
        open={treatOpen}
        onOpenChange={setTreatOpen}
        onConflict={() => refetch()}
        mode={deviation.status === 'CONTAINED' ? 'first' : 'retreat'}
      />
      <VerificationDialog
        deviation={deviation}
        open={verifyOpen}
        onOpenChange={setVerifyOpen}
        onConflict={() => refetch()}
      />
      <CloseDeviationDialog
        deviation={deviation}
        open={closeOpen}
        onOpenChange={setCloseOpen}
        onConflict={() => refetch()}
      />
      <ReopenDialog
        deviation={deviation}
        open={reopenOpen}
        onOpenChange={setReopenOpen}
        onConflict={() => refetch()}
      />
      <GenerateMovementDialog
        deviation={deviation}
        open={movementOpen}
        onOpenChange={setMovementOpen}
      />
    </div>
  );
}
