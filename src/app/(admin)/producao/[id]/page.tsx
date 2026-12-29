'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  useProductionOrder,
  useCancelProductionOrder,
  useExportProductionOrderCsv,
} from '@/hooks/use-production';
import { useAuth } from '@/contexts/auth-context';
import {
  allowedActions,
  leftoverPolicyLabel,
  productionStatusLabel,
  productionStatusVariant,
  formatAttainment,
  formatDeviation,
} from '@/lib/production';
import { formatBRL, formatQuantity } from '@/lib/number';
import { formatDateTime } from '@/lib/datetime';
import { extractApiError, isConflictError } from '@/lib/api-error';
import type { ProductionRole } from '@/types/production';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/confirm-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import PlanningDialog from './components/planning-dialog';
import ConsumptionSection from './components/consumption-section';
import ControlsSection from './components/controls-section';
import DeviationsSection from './components/deviations-section';
import StartDialog from './components/start-dialog';
import CloseDialog from './components/close-dialog';
import CloseLotDialog from './components/close-lot-dialog';
import CorrectDialog from './components/correct-dialog';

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

export default function ProducaoDetalhePage() {
  const { id } = useParams<{ id: string }>();
  const {
    data: order,
    isLoading,
    isError,
    error: queryError,
    refetch,
  } = useProductionOrder(id);
  const { user } = useAuth();

  const cancel = useCancelProductionOrder();
  const exportCsv = useExportProductionOrderCsv();

  const [planningOpen, setPlanningOpen] = useState(false);
  const [startOpen, setStartOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [closeOpen, setCloseOpen] = useState(false);
  const [correctOpen, setCorrectOpen] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  if (isLoading) {
    return <p className="p-6 text-muted-foreground">Carregando...</p>;
  }

  if (isError || !order) {
    return (
      <div className="space-y-3 p-6">
        <h1 className="text-2xl font-bold">Lote não encontrado</h1>
        {queryError ? (
          <p role="alert" className="text-sm text-destructive">
            {extractApiError(queryError)}
          </p>
        ) : null}
        <Link
          href="/producao"
          className="inline-flex h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Voltar para produção
        </Link>
      </div>
    );
  }

  const actions = allowedActions(
    order.status,
    user?.role as ProductionRole,
  );
  const isWip = order.isWip === true || order.status === 'IN_PROGRESS';
  const outputs = order.outputs ?? [];
  const losses = order.losses ?? [];
  const abnormalLosses = losses.filter(
    (loss) => loss.kind === 'ABNORMAL_LOSS',
  );
  const wasteLosses = losses.filter((loss) => loss.kind === 'WASTE');
  const missingPriceNames = order.consumptions
    .filter((consumption) => consumption.priceMissing)
    .map((consumption) => consumption.ingredientName);

  const handleCancel = async () => {
    setCancelError(null);
    try {
      await cancel.mutateAsync(order.id);
      setCancelOpen(false);
    } catch (error) {
      setCancelError(extractApiError(error));
      if (isConflictError(error)) refetch();
    }
  };

  const handleExport = async () => {
    setExportError(null);
    try {
      await exportCsv.mutateAsync({ id: order.id, code: order.code });
    } catch (error) {
      setExportError(extractApiError(error));
    }
  };

  return (
    <div className="p-6">
      <Link
        href="/producao"
        className="mb-4 inline-flex h-11 items-center gap-2 text-sm text-primary underline-offset-4 hover:underline"
      >
        ← Produção
      </Link>

      <header className="mb-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{order.code}</h1>
          <Badge variant={productionStatusVariant(order.status)}>
            {productionStatusLabel(order.status)}
          </Badge>
          {isWip ? <Badge variant="outline">WIP</Badge> : null}
        </div>
        <p className="text-lg">
          {order.sheet.code} — rev. {order.revision.revisionNumber}
        </p>
        <p className="text-sm text-muted-foreground">{order.sheet.name}</p>
        <div className="text-sm text-muted-foreground">
          Criado em {formatDateTime(order.createdAt)}
          {order.startAt ? (
            <> · Início {formatDateTime(order.startAt)}</>
          ) : null}
          {order.endAt ? <> · Fim {formatDateTime(order.endAt)}</> : null}
        </div>
      </header>

      {exportError ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {exportError}
        </p>
      ) : null}

      <div className="mb-6 flex flex-wrap items-center gap-3">
        {actions.includes('edit-plan') ? (
          <Button className="h-11" onClick={() => setPlanningOpen(true)}>
            Editar planejamento
          </Button>
        ) : null}
        {actions.includes('start') ? (
          <Button
            className="h-11"
            onClick={() => setStartOpen(true)}
          >
            Iniciar
          </Button>
        ) : null}
        {actions.includes('cancel') ? (
          <Button
            variant="destructive"
            className="h-11"
            onClick={() => {
              setCancelError(null);
              setCancelOpen(true);
            }}
          >
            Cancelar lote
          </Button>
        ) : null}
        {actions.includes('close') ? (
          <Button className="h-11" onClick={() => setCloseOpen(true)}>
            Fechar lote
          </Button>
        ) : null}
        {actions.includes('correct') ? (
          <Button
            variant="outline"
            className="h-11"
            onClick={() => setCorrectOpen(true)}
          >
            Corrigir lote
          </Button>
        ) : null}
        {actions.includes('export') ? (
          <Button
            variant="outline"
            className="h-11"
            disabled={exportCsv.isPending}
            onClick={handleExport}
          >
            Exportar CSV
          </Button>
        ) : null}
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-lg font-semibold">Resumo</h2>

        {order.summary.costComplete === false ? (
          <p role="status" className="mb-3 text-sm text-amber-600">
            Custo incompleto — há insumos sem preço.
            {missingPriceNames.length > 0
              ? ` Sem preço: ${missingPriceNames.join(', ')}`
              : ''}
          </p>
        ) : (
          <p role="status" className="mb-3 text-sm text-emerald-700">
            Custo completo.
          </p>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          <SummaryItem
            label="Peso planejado"
            value={formatQuantity(
              order.summary.plannedWeight,
              order.revision.yieldUnit,
            )}
          />
          <SummaryItem
            label="Peso realizado"
            value={formatQuantity(
              order.summary.actualWeight,
              order.revision.yieldUnit,
            )}
          />
          <SummaryItem
            label="Porções planejadas"
            value={order.summary.plannedPortions ?? '—'}
          />
          <SummaryItem
            label="Porções realizadas"
            value={order.summary.actualPortions ?? '—'}
          />
          <SummaryItem
            label="Aderência"
            value={formatAttainment(order.summary.adherence)}
          />
          <SummaryItem
            label="Desvio (porções)"
            value={formatDeviation(order.summary.deviationPortions)}
          />
          <SummaryItem
            label="Porções conformes"
            value={order.summary.conformingPortions ?? '—'}
          />
          <SummaryItem
            label="Porções rejeitadas"
            value={order.summary.rejectedPortions ?? '—'}
          />
          <SummaryItem
            label="Rendimento útil"
            value={formatQuantity(
              order.summary.usefulWeight,
              order.revision.yieldUnit,
            )}
          />
          <SummaryItem
            label="Sobra"
            value={formatQuantity(
              order.summary.leftoverWeight,
              order.revision.yieldUnit,
            )}
          />
          <SummaryItem
            label="Valor da sobra"
            value={formatBRL(order.summary.leftoverValue)}
          />
          <SummaryItem
            label="Destino da sobra"
            value={order.leftoverDestination ?? '—'}
          />
          <SummaryItem
            label="Política de sobra"
            value={leftoverPolicyLabel(order.revision.leftoverPolicy)}
          />
          <SummaryItem
            label="Custo total"
            value={formatBRL(order.summary.costTotal)}
          />
          {isWip ? (
            <SummaryItem
              label="Custo WIP"
              value={formatBRL(order.wipCost ?? 0)}
            />
          ) : null}
          <SummaryItem
            label="Custo/kg útil"
            value={formatBRL(order.summary.costPerKgUseful)}
          />
          <SummaryItem
            label="Custo atribuído às porções"
            value={formatBRL(order.summary.costAssignedToPortions)}
          />
          {order.summary.costPerPortion !== null ? (
            <SummaryItem
              label="Custo por porção"
              value={formatBRL(order.summary.costPerPortion)}
            />
          ) : null}
        </div>
      </section>

      {outputs.length > 0 ? (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Saídas planejadas</h2>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Saída</TableHead>
                <TableHead>Planejado</TableHead>
                <TableHead>Boa</TableHead>
                <TableHead>Perda anormal</TableHead>
                <TableHead>Descarte</TableHead>
                <TableHead>Custo alocado</TableHead>
                <TableHead>Custo unitário</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {outputs.map((output) => (
                <TableRow key={output.id}>
                  <TableCell>
                    <div className="font-medium">{output.itemName}</div>
                    <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
                      {output.isPrimary ? <span>Principal</span> : null}
                      {output.isByproduct ? <span>Subproduto</span> : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    {formatQuantity(output.plannedQuantity, output.unit)}
                  </TableCell>
                  <TableCell>
                    {formatQuantity(output.goodQuantity, output.unit)}
                  </TableCell>
                  <TableCell>
                    {formatQuantity(output.abnormalQuantity, output.unit)}
                  </TableCell>
                  <TableCell>
                    {formatQuantity(output.wasteQuantity, output.unit)}
                  </TableCell>
                  <TableCell>{formatBRL(output.allocatedCost)}</TableCell>
                  <TableCell>{formatBRL(output.unitCost)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ) : null}

      {losses.length > 0 ? (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Perdas e descartes</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {abnormalLosses.length > 0 ? (
              <div className="rounded-lg border p-3">
                <h3 className="mb-2 text-sm font-semibold">Perda anormal</h3>
                <ul className="space-y-2 text-sm">
                  {abnormalLosses.map((loss) => (
                    <li key={loss.id}>
                      <span className="font-medium">
                        {loss.itemName ?? 'Saída'}
                      </span>
                      : {formatQuantity(loss.quantity, loss.unit)} ·{' '}
                      {formatBRL(loss.costValue)} · {loss.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {wasteLosses.length > 0 ? (
              <div className="rounded-lg border p-3">
                <h3 className="mb-2 text-sm font-semibold">Descarte</h3>
                <ul className="space-y-2 text-sm">
                  {wasteLosses.map((loss) => (
                    <li key={loss.id}>
                      <span className="font-medium">
                        {loss.itemName ?? 'Saída'}
                      </span>
                      : {formatQuantity(loss.quantity, loss.unit)} ·{' '}
                      {formatBRL(loss.costValue)} · {loss.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      <div className="mt-8 space-y-8">
        <ConsumptionSection order={order} onConflict={() => refetch()} />
        <ControlsSection order={order} onConflict={() => refetch()} />
        <DeviationsSection order={order} />
      </div>

      <StartDialog
        order={order}
        open={startOpen}
        onOpenChange={setStartOpen}
        onConflict={() => refetch()}
      />

      <ConfirmDialog
        open={cancelOpen}
        title="Cancelar lote?"
        description={`O lote ${order.code} será cancelado e não poderá ser retomado.`}
        confirmLabel="Confirmar"
        confirmVariant="destructive"
        error={cancelError ?? undefined}
        confirmDisabled={cancel.isPending}
        onConfirm={handleCancel}
        onOpenChange={(open) => {
          setCancelOpen(open);
          if (!open) setCancelError(null);
        }}
      />

      <PlanningDialog
        order={order}
        open={planningOpen}
        onOpenChange={setPlanningOpen}
        onConflict={() => refetch()}
      />

      {outputs.length > 0 ? (
        <CloseLotDialog
          order={order}
          open={closeOpen}
          onOpenChange={setCloseOpen}
          onConflict={() => refetch()}
        />
      ) : (
        <CloseDialog
          order={order}
          open={closeOpen}
          onOpenChange={setCloseOpen}
          onConflict={() => refetch()}
        />
      )}

      <CorrectDialog
        order={order}
        open={correctOpen}
        onOpenChange={setCorrectOpen}
        onConflict={() => refetch()}
      />
    </div>
  );
}
