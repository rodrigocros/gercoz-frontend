'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  useApproveRevision,
  useCreateRevision,
  useDeactivateTechnicalSheet,
  useExportRevisionCsv,
  useSubmitRevision,
  useTechnicalSheet,
} from '@/hooks/use-technical-sheets';
import { useRevisionTotals } from '@/hooks/use-sheet-totals';
import { extractApiError } from '@/lib/api-error';
import { yieldPcCoherence } from '@/lib/sheet-coherence';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import ApproveDialog from './components/approve-dialog';
import NewRevisionDialog from './components/new-revision-dialog';
import RevisionView from './components/revision-view';
import SheetHeader from '../components/sheet-header';

export default function FichaDetalhePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const { data: sheet, isLoading, isError } = useTechnicalSheet(id);
  const current = sheet?.revisions[0] ?? null;
  const { data: totals } = useRevisionTotals(id, current?.id ?? '');

  const { mutateAsync: submit, isPending: isSubmitting } = useSubmitRevision();
  const { mutateAsync: approve, isPending: isApproving } = useApproveRevision();
  const { mutateAsync: createRevision, isPending: isCreatingRevision } =
    useCreateRevision();
  const { mutateAsync: exportCsv, isPending: isExporting } =
    useExportRevisionCsv();
  const { mutate: deactivate, isPending: isDeactivating } =
    useDeactivateTechnicalSheet();

  const [actionError, setActionError] = useState<string | null>(null);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);
  const [approveOpen, setApproveOpen] = useState(false);
  const [newRevisionOpen, setNewRevisionOpen] = useState(false);
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  if (isLoading) {
    return <p className="p-6 text-muted-foreground">Carregando...</p>;
  }

  if (isError || !sheet) {
    return (
      <div className="space-y-3 p-6">
        <h1 className="text-2xl font-bold">Ficha não encontrada</h1>
        <Link
          href="/fichas"
          className="inline-flex h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Voltar para fichas
        </Link>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!current) return;

    setActionError(null);
    try {
      await submit({ sheetId: id, revisionId: current.id });
    } catch (error) {
      setActionError(extractApiError(error));
    }
  };

  const handleApprove = async () => {
    if (!current) return;

    setActionError(null);
    try {
      await approve({ sheetId: id, revisionId: current.id });
      setApproveOpen(false);
    } catch (error) {
      setActionError(extractApiError(error));
      setApproveOpen(false);
    }
  };

  const handleCreateRevision = async (changeReason: string) => {
    setActionError(null);
    try {
      const created = (await createRevision({
        sheetId: id,
        changeReason,
      })) as { id: string };
      setNewRevisionOpen(false);
      router.push(`/fichas/${id}/revisoes/${created.id}`);
    } catch (error) {
      setActionError(extractApiError(error));
      setNewRevisionOpen(false);
    }
  };

  const handleExport = async () => {
    if (!current) return;

    setActionError(null);
    try {
      await exportCsv({
        sheetId: id,
        revisionId: current.id,
        filename: `${sheet.code}-r${current.revisionNumber}.csv`,
      });
    } catch (error) {
      setActionError(extractApiError(error));
    }
  };

  const handleDeactivate = () => {
    setDeactivateError(null);
    deactivate(id, {
      onSuccess: () => {
        setDeactivateOpen(false);
        router.push('/fichas');
      },
      onError: (error) => setDeactivateError(extractApiError(error)),
    });
  };

  const noItems = current ? (current.items ?? []).length === 0 : true;
  const coherence = current
    ? yieldPcCoherence({
        yieldMode: current.yieldMode,
        yieldWeight: current.yieldWeight,
        contributingPcTotal: totals?.contributingPcTotal,
        yieldUnit: current.yieldUnit,
      })
    : { status: 'ok' as const, message: null };

  return (
    <div className="p-6">
      <SheetHeader
        code={sheet.code}
        name={sheet.name}
        sector={sheet.sector}
        isActive={sheet.isActive}
        status={current?.status}
        supersededAt={current?.supersededAt}
      />

      {actionError ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {actionError}
        </p>
      ) : null}

      {coherence.status !== 'ok' && coherence.message ? (
        <p
          role="alert"
          className={
            coherence.status === 'blocked'
              ? 'mb-3 text-sm font-medium text-destructive'
              : 'mb-3 text-sm text-amber-600'
          }
        >
          {coherence.message}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        {current?.status === 'DRAFT' ? (
          <>
            <Button
              className="h-11"
              onClick={() => router.push(`/fichas/${id}/revisoes/${current.id}`)}
            >
              Editar rascunho
            </Button>
            <Button
              variant="outline"
              className="h-11"
              disabled={isSubmitting}
              onClick={handleSubmit}
            >
              Enviar para revisão
            </Button>
          </>
        ) : null}

        {current?.status === 'IN_REVIEW' ? (
          <>
            <Button
              className="h-11"
              disabled={noItems || isApproving || coherence.status === 'blocked'}
              onClick={() => {
                setActionError(null);
                setApproveOpen(true);
              }}
            >
              Aprovar
            </Button>
            {noItems ? (
              <p className="text-sm text-muted-foreground">
                Adicione ao menos um item para aprovar
              </p>
            ) : null}
            {coherence.status === 'blocked' ? (
              <p className="text-sm text-destructive">
                Ajuste o rendimento antes de aprovar
              </p>
            ) : null}
          </>
        ) : null}

        {current?.status === 'APPROVED' ? (
          <Button
            className="h-11"
            disabled={isCreatingRevision}
            onClick={() => setNewRevisionOpen(true)}
          >
            Criar nova revisão
          </Button>
        ) : null}

        {current ? (
          <Button
            variant="outline"
            className="h-11"
            disabled={isExporting}
            onClick={handleExport}
          >
            Exportar CSV
          </Button>
        ) : (
          <p className="text-muted-foreground">Sem revisões</p>
        )}

        {sheet.isActive ? (
          <Button
            variant="destructive"
            className="h-11"
            disabled={isDeactivating}
            onClick={() => {
              setDeactivateError(null);
              setDeactivateOpen(true);
            }}
          >
            Desativar ficha
          </Button>
        ) : null}
      </div>

      {current ? (
        <div className="mt-6">
          <RevisionView
            revision={current}
            totals={totals ?? null}
            revisions={sheet.revisions}
          />
        </div>
      ) : null}

      {current ? (
        <ApproveDialog
          open={approveOpen}
          revisionNumber={current.revisionNumber}
          changeReason={current.changeReason}
          isPending={isApproving}
          onConfirm={handleApprove}
          onOpenChange={setApproveOpen}
        />
      ) : null}

      <NewRevisionDialog
        open={newRevisionOpen}
        isPending={isCreatingRevision}
        onCreate={handleCreateRevision}
        onOpenChange={setNewRevisionOpen}
      />

      <ConfirmDialog
        open={deactivateOpen}
        title="Desativar ficha?"
        description={`A ficha ${sheet.code} — ${sheet.name} deixará de aparecer na lista padrão.`}
        confirmLabel="Confirmar"
        error={deactivateError ?? undefined}
        confirmDisabled={isDeactivating}
        onConfirm={handleDeactivate}
        onOpenChange={(open) => {
          setDeactivateOpen(open);
          if (!open) setDeactivateError(null);
        }}
      />
    </div>
  );
}
