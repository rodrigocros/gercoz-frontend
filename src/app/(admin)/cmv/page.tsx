'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/auth-context';
import {
  useCmvDaily,
  useCmvPeriod,
  useCmvPeriods,
  useCmvSummary,
  useEnsurePeriod,
  useSalesComposition,
} from '@/hooks/use-cmv';
import { extractApiError } from '@/lib/api-error';
import { formatBRL, formatPercent } from '@/lib/number';
import {
  CMV_CHANNEL_LABELS,
  CMV_GROUP_BY_LABELS,
  CMV_PERIOD_STATUS_LABELS,
  CMV_PERIOD_TYPE_LABELS,
  type CmvGroupBy,
  type CmvPeriodType,
  type CmvPeriodStatus,
} from '@/types/cmv';
import ClosePeriodDialog from './components/close-period-dialog';
import CmvSnapshotView from './components/cmv-snapshot-view';
import PeriodSelector, {
  createDefaultSelection,
  resolveCmvRange,
  type CmvPeriodSelection,
} from './components/period-selector';
import ReopenPeriodDialog from './components/reopen-period-dialog';
import { formatDateBR } from './format';

const ALLOWED_ROLES = ['ADMIN', 'CHEF'];

const STATUS_BADGE_CLASS: Record<CmvPeriodStatus, string> = {
  OPEN: 'bg-blue-100 text-blue-800',
  CLOSED: 'bg-green-100 text-green-800',
  REOPENED: 'bg-amber-100 text-amber-800',
};

function CmvContent({ role }: { role: string }) {
  const [selection, setSelection] = useState<CmvPeriodSelection>(() =>
    createDefaultSelection(),
  );
  const [groupBy, setGroupBy] = useState<CmvGroupBy>('item');
  const [selectedPeriodId, setSelectedPeriodId] = useState<string | null>(null);
  const [ensureType, setEnsureType] = useState<CmvPeriodType>('MONTHLY');
  const [ensureDate, setEnsureDate] = useState(
    () => createDefaultSelection().from,
  );
  const [ensureError, setEnsureError] = useState('');
  const [closeOpen, setCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);

  const range = resolveCmvRange(selection);
  const rangeValid = Boolean(
    range.from && range.to && range.from <= range.to,
  );
  const from = rangeValid ? range.from : '';
  const to = rangeValid ? range.to : '';

  const summaryQuery = useCmvSummary({ from, to });
  const dailyQuery = useCmvDaily({ from, to, groupBy });
  const salesQuery = useSalesComposition({ from, to });
  const periodsQuery = useCmvPeriods();
  const periods = periodsQuery.data ?? [];

  const effectivePeriodId = selectedPeriodId ?? periods[0]?.id ?? '';
  const periodDetailQuery = useCmvPeriod(effectivePeriodId);
  const periodDetail = periodDetailQuery.data;
  const selectedPeriod =
    (periodDetail && periodDetail.id === effectivePeriodId
      ? periodDetail
      : null) ??
    periods.find((period) => period.id === effectivePeriodId) ??
    null;

  const ensurePeriod = useEnsurePeriod();
  const summary = summaryQuery.data;
  const days = dailyQuery.data ?? [];
  const salesComposition = salesQuery.data ?? [];

  const handleEnsure = async () => {
    setEnsureError('');
    try {
      const period = await ensurePeriod.mutateAsync({
        type: ensureType,
        date: ensureDate,
      });
      setSelectedPeriodId(period.id);
    } catch (error) {
      setEnsureError(extractApiError(error));
    }
  };

  const canClose =
    selectedPeriod !== null &&
    (selectedPeriod.status === 'OPEN' ||
      selectedPeriod.status === 'REOPENED');
  const canReopen =
    role === 'ADMIN' &&
    selectedPeriod !== null &&
    selectedPeriod.status === 'CLOSED';

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">CMV</h1>
        <p className="text-sm text-muted-foreground">
          Custo da mercadoria vendida — visão diária, fechamentos e snapshot
          congelado.
        </p>
      </div>

      <PeriodSelector value={selection} onChange={setSelection} />

      <section aria-label="Resumo do CMV" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">Resumo</h2>
          {summary ? (
            <Badge data-testid="cmv-source-badge" variant="outline">
              {summary.source === 'SNAPSHOT'
                ? 'Congelado (SNAPSHOT)'
                : 'Ao vivo (LIVE)'}
            </Badge>
          ) : null}
        </div>

        {summaryQuery.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando resumo...
          </p>
        ) : null}
        {summaryQuery.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar o resumo do CMV.
          </p>
        ) : null}

        {summary ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">CMV teórico</p>
              <p
                data-testid="summary-cmv-teorico"
                className="text-lg font-semibold"
              >
                {formatBRL(summary.cmvTeorico)}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">CMV efetivo</p>
              <p
                data-testid="summary-cmv-efetivo"
                className="text-lg font-semibold"
              >
                {formatBRL(summary.cmvEfetivo)}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Consumo apurado</p>
              <p
                data-testid="summary-consumo-apurado"
                className="text-lg font-semibold"
              >
                {formatBRL(summary.consumoApuradoInventario)}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Desvio de CMV</p>
              <p
                data-testid="summary-desvio-cmv"
                className="text-lg font-semibold"
              >
                {formatBRL(summary.desvioCmv)}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">
                Desvio teórico-efetivo
              </p>
              <p
                data-testid="summary-desvio-teorico"
                className="text-lg font-semibold"
              >
                {formatBRL(summary.desvioTeoricoEfetivo)}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Vendas líquidas</p>
              <p
                data-testid="summary-vendas-liquidas"
                className="text-lg font-semibold"
              >
                {formatBRL(summary.salesNet)}
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Margem bruta</p>
              <p
                data-testid="summary-margem-bruta"
                className="text-lg font-semibold"
              >
                {formatBRL(summary.grossMarginValue)} (
                {formatPercent(summary.grossMarginPct)})
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Cobertura</p>
              <p data-testid="summary-coverage" className="text-sm font-medium">
                {summary.coverage.counted} de {summary.coverage.required} (
                {formatPercent(summary.coverage.percent, 0)}) ·{' '}
                {summary.coverage.estimatedItems} estimados ·{' '}
                {summary.coverage.pendingCount} pendentes
              </p>
            </div>
            <div className="rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Avisos</p>
              <p data-testid="summary-warnings" className="text-lg font-semibold">
                {summary.warningsCount}
              </p>
            </div>
          </div>
        ) : null}
      </section>

      <section aria-label="Visão diária" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Visão diária</h2>
          <label className="flex items-center gap-2 text-sm">
            Agrupar por
            <select
              aria-label="Agrupar por"
              value={groupBy}
              onChange={(event) =>
                setGroupBy(event.target.value as CmvGroupBy)
              }
              className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="item">{CMV_GROUP_BY_LABELS.item}</option>
              <option value="category">{CMV_GROUP_BY_LABELS.category}</option>
              <option value="channel">{CMV_GROUP_BY_LABELS.channel}</option>
            </select>
          </label>
        </div>

        {dailyQuery.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando visão diária...
          </p>
        ) : null}
        {dailyQuery.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar a visão diária do CMV.
          </p>
        ) : null}
        {!dailyQuery.isLoading && !dailyQuery.isError && days.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sem movimentações no período selecionado.
          </p>
        ) : null}

        <div className="space-y-3">
          {days.map((day) => {
            const labelHeader = CMV_GROUP_BY_LABELS[groupBy];
            return (
              <div
                key={day.date}
                data-testid={`day-${day.date}`}
                className="rounded-lg border bg-card p-3"
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <h3 className="font-medium">{formatDateBR(day.date)}</h3>
                  <Badge variant="outline">
                    {day.source === 'SNAPSHOT'
                      ? `Congelado v${day.snapshotVersion ?? ''}`
                      : 'Ao vivo'}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                  <span>Vendas líquidas: {formatBRL(day.salesNet)}</span>
                  <span>CMV teórico: {formatBRL(day.cmvTeorico)}</span>
                  <span>CMV efetivo: {formatBRL(day.cmvEfetivoVendas)}</span>
                  <span>Perdas: {formatBRL(day.losses)}</span>
                  <span>Descarte: {formatBRL(day.waste)}</span>
                  <span>
                    Consumo interno: {formatBRL(day.internalConsumption)}
                  </span>
                  <span>Perda anormal: {formatBRL(day.abnormalLoss)}</span>
                  <span>Ajustes: {formatBRL(day.adjustments)}</span>
                </div>

                {day.breakdown.length > 0 ? (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b text-xs text-muted-foreground">
                          <th className="py-1 pr-3">{labelHeader}</th>
                          <th className="py-1 pr-3">Qtd</th>
                          <th className="py-1 pr-3">Vendas</th>
                          <th className="py-1 pr-3">CMV teórico</th>
                          <th className="py-1 pr-3">CMV efetivo</th>
                          <th className="py-1 pr-3">Perdas</th>
                          <th className="py-1 pr-3">Descarte</th>
                          <th className="py-1 pr-3">Consumo interno</th>
                          <th className="py-1 pr-3">Perda anormal</th>
                          <th className="py-1 pr-3">Ajustes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {day.breakdown.map((row, index) => (
                          <tr
                            key={`${row.itemId ?? row.categoryId ?? row.channel ?? row.label}-${index}`}
                            className="border-b last:border-b-0"
                          >
                            <td className="py-1 pr-3 font-medium">
                              {row.channel &&
                              (row.label === row.channel ||
                                groupBy === 'channel')
                                ? CMV_CHANNEL_LABELS[row.channel]
                                : row.label}
                            </td>
                            <td className="py-1 pr-3">{row.quantity}</td>
                            <td className="py-1 pr-3">
                              {formatBRL(row.salesNet)}
                            </td>
                            <td className="py-1 pr-3">
                              {formatBRL(row.cmvTeorico)}
                            </td>
                            <td className="py-1 pr-3">
                              {formatBRL(row.cmvEfetivoVendas)}
                            </td>
                            <td className="py-1 pr-3">
                              {formatBRL(row.losses)}
                            </td>
                            <td className="py-1 pr-3">
                              {formatBRL(row.waste)}
                            </td>
                            <td className="py-1 pr-3">
                              {formatBRL(row.internalConsumption)}
                            </td>
                            <td className="py-1 pr-3">
                              {formatBRL(row.abnormalLoss)}
                            </td>
                            <td className="py-1 pr-3">
                              {formatBRL(row.adjustments)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Sem movimentações detalhadas neste dia.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section
        aria-label="Composição de vendas"
        data-testid="sales-composition"
        className="space-y-3"
      >
        <h2 className="text-lg font-semibold">Composição de vendas</h2>
        {salesQuery.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando composição de vendas...
          </p>
        ) : null}
        {salesQuery.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar a composição de vendas.
          </p>
        ) : null}
        {!salesQuery.isLoading &&
        !salesQuery.isError &&
        salesComposition.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Sem vendas no período selecionado.
          </p>
        ) : null}
        {!salesQuery.isError && salesComposition.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b text-xs text-muted-foreground">
                  <th className="p-2">Item</th>
                  <th className="p-2">Categoria</th>
                  <th className="p-2">Qtd</th>
                  <th className="p-2">Vendas líquidas</th>
                  <th className="p-2">CMV teórico</th>
                  <th className="p-2">CMV efetivo</th>
                  <th className="p-2">Margem</th>
                </tr>
              </thead>
              <tbody>
                {salesComposition.map((row) => (
                  <tr key={row.itemId} className="border-b last:border-b-0">
                    <td className="p-2 font-medium">{row.name}</td>
                    <td className="p-2">{row.categoryName}</td>
                    <td className="p-2">{row.quantity}</td>
                    <td className="p-2">{formatBRL(row.salesNet)}</td>
                    <td className="p-2">{formatBRL(row.cmvTeorico)}</td>
                    <td className="p-2">{formatBRL(row.cmvEfetivoVendas)}</td>
                    <td className="p-2">
                      {formatBRL(row.marginValue)} (
                      {formatPercent(row.marginPct)})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>

      <section
        aria-label="Fechamentos"
        data-testid="periods-panel"
        className="space-y-3 rounded-lg border bg-card p-4"
      >
        <h2 className="text-lg font-semibold">Fechamentos</h2>

        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Tipo do período
            <select
              aria-label="Tipo do período"
              value={ensureType}
              onChange={(event) =>
                setEnsureType(event.target.value as CmvPeriodType)
              }
              className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            >
              <option value="MONTHLY">Mensal</option>
              <option value="WEEKLY">Semanal</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted-foreground">
            Data do período
            <input
              type="date"
              aria-label="Data do período"
              value={ensureDate}
              onChange={(event) => setEnsureDate(event.target.value)}
              className="h-8 rounded-md border border-input bg-background px-2 text-sm"
            />
          </label>
          <Button
            type="button"
            variant="outline"
            disabled={ensurePeriod.isPending}
            onClick={handleEnsure}
          >
            Criar período
          </Button>
        </div>
        {ensureError ? (
          <p role="alert" className="text-sm text-destructive">
            {ensureError}
          </p>
        ) : null}

        {periodsQuery.isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando períodos...
          </p>
        ) : null}
        {periodsQuery.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar os períodos.
          </p>
        ) : null}
        {!periodsQuery.isLoading && periods.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum período cadastrado. Crie um período para fechar o CMV.
          </p>
        ) : null}

        {periods.length > 0 ? (
          <ul className="space-y-2">
            {periods.map((period) => {
              const active = period.id === effectivePeriodId;
              return (
                <li
                  key={period.id}
                  data-testid={`period-${period.id}`}
                  className={
                    active
                      ? 'flex flex-wrap items-center justify-between gap-2 rounded-md border border-primary p-3'
                      : 'flex flex-wrap items-center justify-between gap-2 rounded-md border p-3'
                  }
                >
                  <div className="space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">
                        {CMV_PERIOD_TYPE_LABELS[period.type]} {period.periodKey}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs ${STATUS_BADGE_CLASS[period.status]}`}
                      >
                        {CMV_PERIOD_STATUS_LABELS[period.status]}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        v{period.version}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDateBR(period.startDate)} a{' '}
                      {formatDateBR(period.endDate)}
                      {period.latestSnapshot
                        ? ` · Snapshot v${period.latestSnapshot.version} · Cobertura ${period.latestSnapshot.summary.coverage.counted}/${period.latestSnapshot.summary.coverage.required} (${formatPercent(period.latestSnapshot.summary.coverage.percent, 0)})`
                        : ''}
                    </p>
                    {period.reopenReason ? (
                      <p className="text-xs text-muted-foreground">
                        Motivo da reabertura: {period.reopenReason}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={active ? 'default' : 'outline'}
                    onClick={() => setSelectedPeriodId(period.id)}
                  >
                    Selecionar
                  </Button>
                </li>
              );
            })}
          </ul>
        ) : null}

        {selectedPeriod ? (
          <div className="space-y-3 border-t pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">
                Período selecionado:{' '}
                {CMV_PERIOD_TYPE_LABELS[selectedPeriod.type]}{' '}
                {selectedPeriod.periodKey} —{' '}
                {CMV_PERIOD_STATUS_LABELS[selectedPeriod.status]}
              </p>
              <div className="flex flex-wrap gap-2">
                {canClose ? (
                  <Button type="button" onClick={() => setCloseOpen(true)}>
                    Fechar período
                  </Button>
                ) : null}
                {canReopen ? (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setReopenOpen(true)}
                  >
                    Reabrir período
                  </Button>
                ) : null}
              </div>
            </div>

            {periodDetailQuery.isLoading ? (
              <p role="status" className="text-sm text-muted-foreground">
                Carregando período...
              </p>
            ) : null}
            {periodDetailQuery.isError ? (
              <p role="alert" className="text-sm text-destructive">
                Não foi possível carregar o detalhe do período.
              </p>
            ) : null}
            {periodDetail ? <CmvSnapshotView period={periodDetail} /> : null}
          </div>
        ) : null}
      </section>

      <ClosePeriodDialog
        open={closeOpen}
        period={selectedPeriod}
        onOpenChange={setCloseOpen}
      />
      <ReopenPeriodDialog
        open={reopenOpen}
        period={selectedPeriod}
        onOpenChange={setReopenOpen}
      />
    </div>
  );
}

export default function CmvPage() {
  const { user, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <div className="p-6">
        <p role="status" className="text-sm text-muted-foreground">
          Carregando...
        </p>
      </div>
    );
  }

  const role = user?.role;
  if (!role) return null;

  if (!ALLOWED_ROLES.includes(role)) {
    return (
      <div className="p-6">
        <p role="alert" className="text-sm text-destructive">
          Acesso restrito ao CMV.
        </p>
      </div>
    );
  }

  return <CmvContent role={role} />;
}
