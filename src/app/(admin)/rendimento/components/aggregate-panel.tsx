'use client';

import { useEffect, useState } from 'react';
import {
  useAggregateTrials,
  useCreateFactorFromTrials,
  useYieldTrials,
} from '@/hooks/use-yields';
import type {
  AggregateCriteria,
  AggregatedTrials,
  FactorKind,
} from '@/types/yields';
import {
  dateInputToEndOfDayIso,
  dateInputToStartOfDayIso,
} from '@/lib/datetime';
import { formatQuantity } from '@/lib/number';
import { formatFactorValue } from '@/lib/yields';
import { extractApiError } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ConfirmDialog } from '@/components/confirm-dialog';

const FACTOR_KIND_ITEMS: { label: string; value: FactorKind }[] = [
  { label: 'FC (ΣPB÷ΣPL)', value: 'FC' },
  { label: 'FCo (ΣPC÷ΣPL)', value: 'FCO' },
  { label: 'Rendimento global (ΣPC÷ΣPB)', value: 'GLOBAL' },
];

interface AggregatePanelProps {
  ingredientId: string;
  onCreated: () => void;
}

interface AggregateView {
  data: AggregatedTrials;
  criteria: AggregateCriteria;
}

const uniqueValues = (values: (string | null)[]): string[] =>
  Array.from(
    new Set(values.filter((value): value is string => Boolean(value?.trim()))),
  );

export default function AggregatePanel({
  ingredientId,
  onCreated,
}: AggregatePanelProps) {
  const [method, setMethod] = useState('');
  const [equipment, setEquipment] = useState('');
  const [weighingPoint, setWeighingPoint] = useState('');
  const [performedFrom, setPerformedFrom] = useState('');
  const [performedTo, setPerformedTo] = useState('');
  const [result, setResult] = useState<AggregateView | null>(null);
  const [aggregateError, setAggregateError] = useState<string | null>(null);
  const [kind, setKind] = useState<FactorKind>('FCO');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [created, setCreated] = useState(false);

  const { data: trials = [] } = useYieldTrials(
    ingredientId ? { ingredientId } : {},
  );
  const aggregate = useAggregateTrials();
  const createFactor = useCreateFactorFromTrials();

  useEffect(() => {
    setMethod('');
    setEquipment('');
    setWeighingPoint('');
    setPerformedFrom('');
    setPerformedTo('');
    setResult(null);
    setAggregateError(null);
    setConfirmOpen(false);
    setCreateError(null);
    setCreated(false);
  }, [ingredientId]);

  const methods = uniqueValues(trials.map((trial) => trial.method));
  const equipments = uniqueValues(trials.map((trial) => trial.equipment));
  const weighingPoints = uniqueValues(
    trials.map((trial) => trial.weighingPoint),
  );

  const clearCalculation = () => {
    setResult(null);
    setAggregateError(null);
    setCreated(false);
  };

  const changeMethod = (value: string) => {
    setMethod(value);
    clearCalculation();
  };

  const changeEquipment = (value: string) => {
    setEquipment(value);
    clearCalculation();
  };

  const changeWeighingPoint = (value: string) => {
    setWeighingPoint(value);
    clearCalculation();
  };

  const changePerformedFrom = (value: string) => {
    setPerformedFrom(value);
    clearCalculation();
  };

  const changePerformedTo = (value: string) => {
    setPerformedTo(value);
    clearCalculation();
  };

  const buildCriteria = (): AggregateCriteria => {
    const criteria: AggregateCriteria = { ingredientId };

    if (method) criteria.method = method;
    if (equipment) criteria.equipment = equipment;
    if (weighingPoint) criteria.weighingPoint = weighingPoint;

    const performedFromIso = dateInputToStartOfDayIso(performedFrom);
    if (performedFromIso) criteria.performedFrom = performedFromIso;

    const performedToIso = dateInputToEndOfDayIso(performedTo);
    if (performedToIso) criteria.performedTo = performedToIso;

    return criteria;
  };

  const handleAggregate = async () => {
    if (!ingredientId) return;

    const criteria = buildCriteria();
    setAggregateError(null);
    setCreated(false);

    try {
      const data = (await aggregate.mutateAsync(criteria)) as AggregatedTrials;
      setResult({ data, criteria });
    } catch (error) {
      setResult(null);
      setAggregateError(extractApiError(error));
    }
  };

  const openCreateDialog = () => {
    setCreateError(null);
    setConfirmOpen(true);
  };

  const handleCreateFactor = async () => {
    if (!result) return;

    setCreateError(null);

    try {
      await createFactor.mutateAsync({ ...result.criteria, kind });
      setConfirmOpen(false);
      setCreated(true);
    } catch (error) {
      setCreateError(extractApiError(error));
    }
  };

  return (
    <div className="space-y-4">
      {!ingredientId ? (
        <p className="text-gray-500">Selecione um insumo para agregar.</p>
      ) : null}

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-44 space-y-2">
          <Label htmlFor="aggregate-method">Método</Label>
          <Select
            items={[
              { label: 'Todos', value: '' },
              ...methods.map((value) => ({ label: value, value })),
            ]}
            value={method || null}
            onValueChange={(value) => changeMethod((value as string) ?? '')}
          >
            <SelectTrigger id="aggregate-method" className="h-11 w-full">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todos</SelectItem>
              {methods.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-44 space-y-2">
          <Label htmlFor="aggregate-equipment">Equipamento</Label>
          <Select
            items={[
              { label: 'Todos', value: '' },
              ...equipments.map((value) => ({ label: value, value })),
            ]}
            value={equipment || null}
            onValueChange={(value) => changeEquipment((value as string) ?? '')}
          >
            <SelectTrigger id="aggregate-equipment" className="h-11 w-full">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todos</SelectItem>
              {equipments.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-48 space-y-2">
          <Label htmlFor="aggregate-weighing-point">Ponto de pesagem</Label>
          <Select
            items={[
              { label: 'Todos', value: '' },
              ...weighingPoints.map((value) => ({ label: value, value })),
            ]}
            value={weighingPoint || null}
            onValueChange={(value) =>
              changeWeighingPoint((value as string) ?? '')
            }
          >
            <SelectTrigger
              id="aggregate-weighing-point"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todos</SelectItem>
              {weighingPoints.map((value) => (
                <SelectItem key={value} value={value}>
                  {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-40 space-y-2">
          <Label htmlFor="aggregate-from">De</Label>
          <Input
            id="aggregate-from"
            type="date"
            className="h-11"
            value={performedFrom}
            onChange={(event) => changePerformedFrom(event.target.value)}
          />
        </div>

        <div className="w-40 space-y-2">
          <Label htmlFor="aggregate-to">Até</Label>
          <Input
            id="aggregate-to"
            type="date"
            className="h-11"
            value={performedTo}
            onChange={(event) => changePerformedTo(event.target.value)}
          />
        </div>

        <Button
          className="h-11"
          disabled={!ingredientId || aggregate.isPending}
          onClick={handleAggregate}
        >
          Calcular agregado
        </Button>
      </div>

      {aggregateError ? (
        <p role="alert" className="text-sm text-destructive">
          {aggregateError}
        </p>
      ) : null}

      {result ? (
        result.data.count === 0 ? (
          <div className="space-y-3 rounded-lg border p-4">
            <p className="text-gray-500">Nenhum ensaio comparável.</p>
            <Button className="h-11" disabled>
              Criar fator medido
            </Button>
          </div>
        ) : (
          <div className="space-y-4 rounded-lg border p-4">
            <p className="font-medium">{result.data.count} ensaios</p>

            <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <div>
                <dt className="text-xs text-gray-500">Σ PB</dt>
                <dd className="font-medium">
                  {formatQuantity(result.data.totalPb, 'KG')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Σ PL</dt>
                <dd className="font-medium">
                  {formatQuantity(result.data.totalPl, 'KG')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Σ PC</dt>
                <dd className="font-medium">
                  {formatQuantity(result.data.totalPc, 'KG')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">FC</dt>
                <dd className="font-medium">
                  {formatFactorValue(result.data.fc)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">FCo</dt>
                <dd className="font-medium">
                  {formatFactorValue(result.data.fco)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Rend. global</dt>
                <dd className="font-medium">
                  {formatFactorValue(result.data.globalYield)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">FCo mín.</dt>
                <dd className="font-medium">
                  {formatFactorValue(result.data.minFco)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">FCo máx.</dt>
                <dd className="font-medium">
                  {formatFactorValue(result.data.maxFco)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-end gap-4">
              <div className="w-56 space-y-2">
                <Label htmlFor="aggregate-factor-kind">Tipo do fator</Label>
                <Select
                  items={FACTOR_KIND_ITEMS}
                  value={kind}
                  onValueChange={(value) => setKind(value as FactorKind)}
                >
                  <SelectTrigger
                    id="aggregate-factor-kind"
                    className="h-11 w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FACTOR_KIND_ITEMS.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button className="h-11" onClick={openCreateDialog}>
                Criar fator medido
              </Button>
            </div>
          </div>
        )
      ) : null}

      {created ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-green-700">
            Fator medido criado. Homologue na aba Fatores.
          </p>
          <Button variant="outline" className="h-11" onClick={onCreated}>
            Ver fator na aba Fatores
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title="Criar fator medido"
        description="O fator nasce como medido e precisa de homologação."
        confirmVariant="default"
        confirmDisabled={createFactor.isPending}
        error={createError ?? undefined}
        onConfirm={handleCreateFactor}
        onOpenChange={(open) => {
          setConfirmOpen(open);
          if (!open) setCreateError(null);
        }}
      />
    </div>
  );
}
