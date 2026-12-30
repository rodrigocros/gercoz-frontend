'use client';

import { useState } from 'react';
import {
  useExcludeItem,
  useRequestRecount,
  useValidateCount,
} from '@/hooks/use-inventory';
import { extractApiError, isConflictError } from '@/lib/api-error';
import { formatDateTime } from '@/lib/datetime';
import {
  formatBRL,
  formatNumber,
  formatQuantity,
  parseDecimal,
} from '@/lib/number';
import {
  inventoryCountItemStatusLabel,
  type CountItemAdjustmentInput,
  type ManagerCount,
  type ManagerCountItem,
  type ValidateCountInput,
} from '@/types/inventory';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface CountManagerViewProps {
  count: ManagerCount;
  onRefresh?: () => void;
}

const ACTIVE_STATUSES = ['OPEN', 'COUNTING', 'REVIEW'];

const round6 = (value: number): number =>
  Math.round((value + Number.EPSILON) * 1e6) / 1e6;

const itemNameOf = (item: ManagerCountItem): string =>
  item.item?.name ?? item.itemId;

const computeDivergence = (item: ManagerCountItem): number | null => {
  const latest = item.recountQuantity ?? item.countedQuantity;
  if (latest === null || latest === undefined) return null;
  return round6(latest - item.expectedQuantity);
};

const signedNumber = (value: number | null): string => {
  if (value === null) return '—';
  const formatted = formatNumber(value, 3);
  return value > 0 ? `+${formatted}` : formatted;
};

const itemStatusVariant = (
  status: ManagerCountItem['status'],
): 'default' | 'secondary' | 'destructive' | 'outline' => {
  switch (status) {
    case 'PENDING':
      return 'destructive';
    case 'RECOUNT_REQUIRED':
      return 'destructive';
    case 'COUNTED':
      return 'secondary';
    case 'VALIDATED':
      return 'secondary';
    default:
      return 'outline';
  }
};

export default function CountManagerView({
  count,
  onRefresh,
}: CountManagerViewProps) {
  const requestRecount = useRequestRecount();
  const excludeItem = useExcludeItem();
  const validate = useValidateCount();

  const [decisions, setDecisions] = useState<Record<string, boolean>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [costs, setCosts] = useState<Record<string, string>>({});
  const [batchApprove, setBatchApprove] = useState(true);

  const [recountTarget, setRecountTarget] = useState<ManagerCountItem | null>(
    null,
  );
  const [recountReason, setRecountReason] = useState('');
  const [recountError, setRecountError] = useState<string | null>(null);

  const [excludeTarget, setExcludeTarget] = useState<ManagerCountItem | null>(
    null,
  );
  const [excludeReason, setExcludeReason] = useState('');
  const [excludeError, setExcludeError] = useState<string | null>(null);

  const [validateOpen, setValidateOpen] = useState(false);
  const [validateError, setValidateError] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);

  const countActive = ACTIVE_STATUSES.includes(count.status);
  const effectiveApprove = (itemId: string): boolean => {
    const decision = decisions[itemId];
    return decision !== undefined ? decision : batchApprove;
  };
  const pendingItems = count.items.filter((item) => item.status === 'PENDING');
  const recountItems = count.items.filter(
    (item) => item.status === 'RECOUNT_REQUIRED',
  );
  const movedItems = count.items.filter(
    (item) => item.status === 'COUNTED' && item.movedDuringCount,
  );
  const openingCostItems = count.items.filter((item) => {
    if (item.status !== 'COUNTED') return false;
    const divergence = computeDivergence(item);
    if (divergence === null || divergence <= 0) return false;
    if (item.item && item.item.costPrice > 0) return false;
    if (
      item.countedUnitCost !== null &&
      item.countedUnitCost !== undefined &&
      item.countedUnitCost > 0
    ) {
      return false;
    }
    return effectiveApprove(item.itemId);
  });

  const handleRequestRecount = async () => {
    if (!recountTarget) return;
    setRecountError(null);
    const trimmed = recountReason.trim();
    try {
      await requestRecount.mutateAsync({
        id: count.id,
        itemId: recountTarget.itemId,
        ...(trimmed ? { reason: trimmed } : {}),
      });
      setRecountTarget(null);
      setRecountReason('');
    } catch (error) {
      setRecountError(extractApiError(error));
    }
  };

  const handleExclude = async () => {
    if (!excludeTarget) return;
    const reason = excludeReason.trim();
    if (!reason) {
      setExcludeError('Informe o motivo');
      return;
    }
    setExcludeError(null);
    try {
      await excludeItem.mutateAsync({
        id: count.id,
        itemId: excludeTarget.itemId,
        reason,
      });
      setExcludeTarget(null);
      setExcludeReason('');
    } catch (error) {
      setExcludeError(extractApiError(error));
    }
  };

  const handleValidate = async () => {
    setValidateError(null);
    const itemAdjustments: CountItemAdjustmentInput[] = [];

    for (const item of count.items) {
      if (item.status !== 'COUNTED') continue;
      const divergence = computeDivergence(item);
      if (divergence === null || divergence === 0) continue;

      const name = itemNameOf(item);
      const decision = decisions[item.itemId];
      const approve = decision !== undefined ? decision : batchApprove;
      const reason = (reasons[item.itemId] ?? '').trim();

      let unitCost: number | undefined;
      if (approve) {
        const rawCost = (costs[item.itemId] ?? '').trim();
        if (rawCost) {
          const parsed = parseDecimal(rawCost);
          if (
            parsed === undefined ||
            !Number.isFinite(parsed) ||
            parsed < 0
          ) {
            setValidateError(`Custo unitário inválido para ${name}`);
            return;
          }
          unitCost = parsed;
        }
      }

      const noCost = !item.item || item.item.costPrice <= 0;
      const needsOpeningCost = approve && noCost && divergence > 0;
      const hasCountedCost =
        item.countedUnitCost !== null &&
        item.countedUnitCost !== undefined &&
        item.countedUnitCost > 0;

      if (
        needsOpeningCost &&
        !hasCountedCost &&
        (unitCost === undefined || unitCost <= 0)
      ) {
        setValidateError(
          `Informe o custo unitário para dar entrada no saldo inicial de ${name}`,
        );
        return;
      }

      const include =
        decision !== undefined ||
        reason !== '' ||
        unitCost !== undefined ||
        (approve && needsOpeningCost && !hasCountedCost);
      if (!include) continue;

      const adjustment: CountItemAdjustmentInput = {
        itemId: item.itemId,
        approve,
      };
      if (reason) adjustment.reason = reason;
      if (unitCost !== undefined) adjustment.unitCost = unitCost;
      itemAdjustments.push(adjustment);
    }

    const payload: ValidateCountInput & { id: string } = {
      id: count.id,
      approveAdjustments: batchApprove,
    };
    if (itemAdjustments.length > 0) payload.itemAdjustments = itemAdjustments;

    setValidating(true);
    try {
      await validate.mutateAsync(payload);
      setValidateOpen(false);
    } catch (error) {
      setValidateError(extractApiError(error));
      if (isConflictError(error)) onRefresh?.();
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Aprove ajustes individuais ou em lote e valide a contagem ao final.
        </p>
        {countActive ? (
          <Button
            className="h-11"
            onClick={() => {
              setValidateError(null);
              setValidateOpen(true);
            }}
          >
            Validar contagem
          </Button>
        ) : null}
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead>Esperado</TableHead>
              <TableHead>Contado</TableHead>
              <TableHead>Divergência</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Ajuste</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {count.items.map((item) => {
              const name = itemNameOf(item);
              const divergence = computeDivergence(item);
              const unit = item.item?.unit ?? item.countedUnit ?? 'UN';
              const approve = effectiveApprove(item.itemId);
              const canAdjust =
                countActive &&
                item.status === 'COUNTED' &&
                divergence !== null &&
                divergence !== 0;
              const noCost = !item.item || item.item.costPrice <= 0;
              const needsOpeningCost =
                divergence !== null && noCost && divergence > 0;
              const itemActive =
                countActive &&
                item.status !== 'VALIDATED' &&
                item.status !== 'EXCLUDED';

              return (
                <TableRow key={item.id} data-testid={`manager-item-${item.itemId}`}>
                  <TableCell className="min-w-56 align-top whitespace-normal">
                    <p className="font-medium">{name}</p>
                    {item.item ? (
                      <>
                        <p className="text-xs text-muted-foreground">
                          Unidade: {item.item.unit}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Estoque atual:{' '}
                          {formatQuantity(item.item.stock, item.item.unit)} ·
                          Custo: {formatBRL(item.item.costPrice)}
                        </p>
                        {item.item.storageSector ? (
                          <p className="text-xs text-muted-foreground">
                            Setor: {item.item.storageSector}
                          </p>
                        ) : null}
                      </>
                    ) : null}
                    {item.movedDuringCount ? (
                      <div className="mt-2 space-y-1">
                        <Badge variant="destructive">
                          Movimentado durante o inventário
                        </Badge>
                        {item.movementNote ? (
                          <p className="text-xs">Movimentação: {item.movementNote}</p>
                        ) : null}
                      </div>
                    ) : null}
                    {item.exclusionReason ? (
                      <p className="mt-2 text-xs">
                        Motivo da exclusão: {item.exclusionReason}
                      </p>
                    ) : null}
                    {item.notes ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Observação do contador: {item.notes}
                      </p>
                    ) : null}
                  </TableCell>

                  <TableCell className="align-top">
                    <span data-testid={`manager-expected-${item.itemId}`}>
                      {formatNumber(item.expectedQuantity, 3)}
                    </span>{' '}
                    {unit}
                  </TableCell>

                  <TableCell className="align-top">
                    <span data-testid={`manager-counted-${item.itemId}`}>
                      {item.countedQuantity === null
                        ? '—'
                        : formatNumber(item.countedQuantity, 3)}
                    </span>
                    {item.countedQuantity !== null ? ` ${unit}` : ''}
                    {item.recountQuantity !== null ? (
                      <div className="mt-1 space-y-1 text-xs text-muted-foreground">
                        <p>
                          Recontagem: {formatQuantity(item.recountQuantity, unit)}
                        </p>
                        {item.recountBy ? (
                          <p>
                            Recontado por {item.recountBy}
                            {item.recountAt
                              ? ` em ${formatDateTime(item.recountAt)}`
                              : ''}
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </TableCell>

                  <TableCell className="align-top">
                    <span data-testid={`manager-divergence-${item.itemId}`}>
                      {signedNumber(divergence)}
                    </span>
                  </TableCell>

                  <TableCell className="align-top">
                    <Badge variant={itemStatusVariant(item.status)}>
                      {inventoryCountItemStatusLabel(item.status)}
                    </Badge>
                  </TableCell>

                  <TableCell className="min-w-64 align-top whitespace-normal">
                    {canAdjust ? (
                      <div className="space-y-2">
                        <label
                          htmlFor={`approve-${item.itemId}`}
                          className="flex items-center gap-2 text-sm"
                        >
                          <input
                            id={`approve-${item.itemId}`}
                            type="checkbox"
                            aria-label={`Aprovar ajuste de ${name}`}
                            checked={approve}
                            onChange={(event) =>
                              setDecisions((prev) => ({
                                ...prev,
                                [item.itemId]: event.target.checked,
                              }))
                            }
                          />
                          Aprovar ajuste
                        </label>

                        <div className="space-y-1">
                          <Label htmlFor={`reason-${item.itemId}`}>
                            Motivo do ajuste
                          </Label>
                          <Input
                            id={`reason-${item.itemId}`}
                            aria-label={`Motivo do ajuste de ${name}`}
                            value={reasons[item.itemId] ?? ''}
                            onChange={(event) =>
                              setReasons((prev) => ({
                                ...prev,
                                [item.itemId]: event.target.value,
                              }))
                            }
                          />
                        </div>

                        {needsOpeningCost ? (
                          <div className="space-y-1">
                            <Label htmlFor={`cost-${item.itemId}`}>
                              Custo unitário do saldo inicial
                            </Label>
                            <Input
                              id={`cost-${item.itemId}`}
                              aria-label={`Custo unitário do saldo inicial de ${name}`}
                              inputMode="decimal"
                              placeholder="0,00"
                              value={costs[item.itemId] ?? ''}
                              onChange={(event) =>
                                setCosts((prev) => ({
                                  ...prev,
                                  [item.itemId]: event.target.value,
                                }))
                              }
                            />
                            <p className="text-xs text-muted-foreground">
                              Item sem custo cadastrado com ajuste positivo.
                              {item.countedUnitCost !== null &&
                              item.countedUnitCost !== undefined
                                ? ` Custo informado na contagem: ${formatBRL(item.countedUnitCost)}.`
                                : ''}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {item.adjustmentApprovedAt ||
                    item.adjustmentQuantity !== null ||
                    item.adjustmentApprovedBy ||
                    item.adjustmentMovementId ||
                    item.adjustmentReason ? (
                      <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                        {item.adjustmentQuantity !== null ? (
                          <p>
                            Ajuste aprovado:{' '}
                            {signedNumber(item.adjustmentQuantity)} {unit}
                          </p>
                        ) : null}
                        {item.adjustmentReason ? (
                          <p>Motivo do ajuste: {item.adjustmentReason}</p>
                        ) : null}
                        {item.adjustmentApprovedBy ? (
                          <p>
                            Aprovado por {item.adjustmentApprovedBy}
                            {item.adjustmentApprovedAt
                              ? ` em ${formatDateTime(item.adjustmentApprovedAt)}`
                              : ''}
                          </p>
                        ) : null}
                        {item.adjustmentMovementId ? (
                          <p>Movimento de ajuste: {item.adjustmentMovementId}</p>
                        ) : null}
                      </div>
                    ) : null}
                  </TableCell>

                  <TableCell className="min-w-44 align-top">
                    {itemActive ? (
                      <div className="flex flex-col gap-2">
                        {item.status === 'COUNTED' ? (
                          <Button
                            variant="outline"
                            className="h-9"
                            aria-label={`Pedir recontagem de ${name}`}
                            onClick={() => {
                              setRecountReason('');
                              setRecountError(null);
                              setRecountTarget(item);
                            }}
                          >
                            Pedir recontagem
                          </Button>
                        ) : null}
                        <Button
                          variant="outline"
                          className="h-9"
                          aria-label={`Excluir item ${name}`}
                          onClick={() => {
                            setExcludeReason('');
                            setExcludeError(null);
                            setExcludeTarget(item);
                          }}
                        >
                          Excluir item
                        </Button>
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <Dialog
        open={!!recountTarget}
        onOpenChange={(open) => {
          if (!open && !requestRecount.isPending) {
            setRecountTarget(null);
            setRecountError(null);
            setRecountReason('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pedir recontagem</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Solicitar nova contagem de{' '}
            <span className="font-medium text-foreground">
              {recountTarget ? itemNameOf(recountTarget) : ''}
            </span>
            .
          </p>
          <div className="space-y-1">
            <Label htmlFor="recount-reason">
              Motivo da recontagem (opcional)
            </Label>
            <Input
              id="recount-reason"
              value={recountReason}
              onChange={(event) => setRecountReason(event.target.value)}
            />
          </div>
          {recountError ? (
            <p role="alert" className="text-sm text-destructive">
              {recountError}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              className="h-11"
              onClick={() => {
                setRecountTarget(null);
                setRecountError(null);
                setRecountReason('');
              }}
              disabled={requestRecount.isPending}
            >
              Cancelar
            </Button>
            <Button
              className="h-11"
              onClick={handleRequestRecount}
              disabled={requestRecount.isPending}
            >
              {requestRecount.isPending
                ? 'Solicitando...'
                : 'Solicitar recontagem'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!excludeTarget}
        onOpenChange={(open) => {
          if (!open && !excludeItem.isPending) {
            setExcludeTarget(null);
            setExcludeError(null);
            setExcludeReason('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir item</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Excluir{' '}
            <span className="font-medium text-foreground">
              {excludeTarget ? itemNameOf(excludeTarget) : ''}
            </span>{' '}
            da contagem exige um motivo.
          </p>
          <div className="space-y-1">
            <Label htmlFor="exclude-reason">Motivo da exclusão</Label>
            <Input
              id="exclude-reason"
              value={excludeReason}
              onChange={(event) => setExcludeReason(event.target.value)}
            />
          </div>
          {excludeError ? (
            <p role="alert" className="text-sm text-destructive">
              {excludeError}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              className="h-11"
              onClick={() => {
                setExcludeTarget(null);
                setExcludeError(null);
                setExcludeReason('');
              }}
              disabled={excludeItem.isPending}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              className="h-11"
              onClick={handleExclude}
              disabled={excludeItem.isPending}
            >
              {excludeItem.isPending ? 'Excluindo...' : 'Confirmar exclusão'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={validateOpen}
        onOpenChange={(open) => {
          if (!open && !validating) {
            setValidateOpen(false);
            setValidateError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Validar contagem</DialogTitle>
          </DialogHeader>

          {pendingItems.length > 0 ? (
            <div className="space-y-1 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">
                Itens não contados não serão zerados
              </p>
              <p>
                Eles permanecem pendentes e bloqueiam o fechamento mensal. A
                contagem será validada — e ficará não editável — quando não
                restarem itens contados ou em recontagem; depois disso os itens
                pendentes não poderão mais ser contados.
              </p>
              <ul className="list-disc pl-5">
                {pendingItems.map((item) => (
                  <li key={item.id}>{itemNameOf(item)}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {recountItems.length > 0 ? (
            <div className="space-y-1 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">
                Itens com recontagem solicitada precisam ser recontados antes da
                validação.
              </p>
              <p>
                Enquanto houver itens em recontagem, a contagem fica em revisão
                e não é validada definitivamente.
              </p>
              <ul className="list-disc pl-5">
                {recountItems.map((item) => (
                  <li key={item.id}>{itemNameOf(item)}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {movedItems.length > 0 ? (
            <div className="space-y-1 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-medium">
                Itens movimentados durante o inventário precisam de nova
                contagem antes de validar.
              </p>
              <ul className="list-disc pl-5">
                {movedItems.map((item) => (
                  <li key={item.id}>{itemNameOf(item)}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {openingCostItems.length > 0 ? (
            <div className="space-y-2 rounded-md border border-border p-3">
              <p className="text-sm font-medium">
                Custo unitário do saldo inicial
              </p>
              <p className="text-xs text-muted-foreground">
                Itens sem custo cadastrado com ajuste positivo exigem o custo
                unitário para dar entrada no saldo inicial.
              </p>
              {openingCostItems.map((item) => {
                const name = itemNameOf(item);
                return (
                  <div key={item.id} className="space-y-1">
                    <Label htmlFor={`dialog-cost-${item.itemId}`}>
                      Custo unitário do saldo inicial de {name}
                    </Label>
                    <Input
                      id={`dialog-cost-${item.itemId}`}
                      aria-label={`Custo unitário do saldo inicial de ${name}`}
                      inputMode="decimal"
                      placeholder="0,00"
                      value={costs[item.itemId] ?? ''}
                      onChange={(event) =>
                        setCosts((prev) => ({
                          ...prev,
                          [item.itemId]: event.target.value,
                        }))
                      }
                    />
                  </div>
                );
              })}
            </div>
          ) : null}

          <label
            htmlFor="validate-batch"
            className="flex items-center gap-2 text-sm"
          >
            <input
              id="validate-batch"
              type="checkbox"
              aria-label="Aprovar todos os ajustes em lote"
              checked={batchApprove}
              onChange={(event) => setBatchApprove(event.target.checked)}
            />
            Aprovar todos os ajustes em lote
          </label>

          <p className="text-sm text-muted-foreground">
            Confirme para validar a contagem e gerar os ajustes aprovados.
          </p>

          {validateError ? (
            <p role="alert" className="text-sm text-destructive">
              {validateError}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              variant="outline"
              className="h-11"
              onClick={() => {
                setValidateOpen(false);
                setValidateError(null);
              }}
              disabled={validating}
            >
              Cancelar
            </Button>
            <Button
              className="h-11"
              onClick={handleValidate}
              disabled={validating}
            >
              {validating ? 'Validando...' : 'Confirmar validação'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
