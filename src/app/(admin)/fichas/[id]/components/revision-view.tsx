'use client';

import { format } from 'date-fns';
import type {
  LeftoverPolicy,
  SheetTotals,
  TechnicalSheetRevision,
} from '@/types/technical-sheet';
import { revisionStatusLabel, revisionStatusVariant } from '@/lib/sheet-status';
import { formatBRL, formatNumber, formatQuantity } from '@/lib/number';
import { factorSourceLabel, formatFactorValue } from '@/lib/yields';
import { normalizeLeftoverPolicy } from '@/lib/sheet-payload';
import {
  costAllocationMethodLabel,
  NO_OUTPUT_WARNING,
} from '@/lib/sheet-outputs';
import {
  CalculationMemoryTable,
  measurementBaseLabel,
  TotalsSummary,
  yieldModeLabel,
  yieldRoleLabel,
} from '@/components/calculation-memory';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const LEFTOVER_POLICIES: Record<LeftoverPolicy, string> = {
  ALL_TO_PORTIONS: 'Tudo em porções',
  LEFTOVER_SEPARATE: 'Sobra separada',
  DISCOUNT_FROM_COST: 'Sobra separada',
};

const formatApprovedAt = (approvedAt: string | null): string =>
  approvedAt ? format(new Date(approvedAt), 'dd/MM/yyyy') : '—';

const itemLabel = (item: NonNullable<TechnicalSheetRevision['items']>[number]) =>
  item.kind === 'SUBRECIPE'
    ? item.subrecipeRevision?.sheet.code ?? '—'
    : item.item?.name ?? item.ingredient?.name ?? '—';

interface RevisionViewProps {
  revision: TechnicalSheetRevision;
  totals: SheetTotals | null;
  revisions: TechnicalSheetRevision[];
}

export default function RevisionView({
  revision,
  totals,
  revisions,
}: RevisionViewProps) {
  const items = revision.items ?? [];
  const outputs = revision.outputs ?? [];
  const steps = revision.steps ?? [];
  const allergens = revision.allergens ?? [];
  const purchaseNeeds = totals?.purchaseNeeds ?? [];
  const missingPrices = totals?.missingPrices ?? [];
  const costIncomplete = totals ? !totals.costComplete : false;

  return (
    <Tabs defaultValue="formulacao" className="gap-4">
      <TabsList className="h-auto flex-wrap">
        <TabsTrigger value="formulacao" className="h-11 px-3">
          Formulação
        </TabsTrigger>
        <TabsTrigger value="processo" className="h-11 px-3">
          Processo
        </TabsTrigger>
        <TabsTrigger value="rendimento" className="h-11 px-3">
          Rendimento
        </TabsTrigger>
        <TabsTrigger value="custos" className="h-11 px-3">
          Custos
        </TabsTrigger>
        <TabsTrigger value="historico" className="h-11 px-3">
          Histórico
        </TabsTrigger>
      </TabsList>

      <TabsContent value="formulacao">
        <div className="space-y-6">
          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Formulação</h2>

            {items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum item na formulação.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table className="min-w-[64rem]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Insumo</TableHead>
                        <TableHead>Papel</TableHead>
                        <TableHead>Base</TableHead>
                        <TableHead>Qtd informada</TableHead>
                        <TableHead>FC</TableHead>
                        <TableHead>FCo</TableHead>
                        <TableHead>PB</TableHead>
                        <TableHead>PL</TableHead>
                        <TableHead>PC</TableHead>
                        <TableHead>Preço</TableHead>
                        <TableHead>Custo da linha</TableHead>
                        <TableHead>Origem</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((item, index) => {
                        const memory = totals?.items?.[index] ?? null;
                        const missingPrice =
                          memory?.kind === 'INGREDIENT' &&
                          memory.price === null;
                        return (
                          <TableRow key={item.id}>
                            <TableCell>{itemLabel(item)}</TableCell>
                            <TableCell>
                              {memory
                                ? yieldRoleLabel(memory.yieldRole)
                                : item.yieldRole
                                  ? yieldRoleLabel(item.yieldRole)
                                  : '—'}
                            </TableCell>
                            <TableCell>
                              {measurementBaseLabel(memory?.base ?? item.base)}
                            </TableCell>
                            <TableCell>
                              {formatQuantity(item.quantity, item.unit)}
                            </TableCell>
                            <TableCell>{formatFactorValue(item.fc)}</TableCell>
                            <TableCell>{formatFactorValue(item.fco)}</TableCell>
                            <TableCell>
                              {!memory
                                ? 'Calculando...'
                                : memory.pb === null
                                  ? '—'
                                  : formatQuantity(memory.pb, memory.unit)}
                            </TableCell>
                            <TableCell>
                              {!memory
                                ? 'Calculando...'
                                : memory.pl === null
                                  ? '—'
                                  : formatQuantity(memory.pl, memory.unit)}
                            </TableCell>
                            <TableCell>
                              {!memory
                                ? 'Calculando...'
                                : memory.pc === null
                                  ? '—'
                                  : formatQuantity(memory.pc, memory.unit)}
                            </TableCell>
                            <TableCell
                              className={
                                missingPrice ? 'text-destructive' : undefined
                              }
                            >
                              {!memory
                                ? 'Calculando...'
                                : missingPrice
                                  ? 'Sem preço'
                                  : memory.price === null
                                    ? '—'
                                    : formatBRL(memory.price)}
                            </TableCell>
                            <TableCell
                              className={
                                memory?.lineCost === null
                                  ? 'text-destructive'
                                  : undefined
                              }
                            >
                              {memory
                                ? memory.lineCost === null
                                  ? '—'
                                  : formatBRL(memory.lineCost)
                                : 'Calculando...'}
                            </TableCell>
                            <TableCell>
                              {factorSourceLabel(item.factorSource)}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                </Table>
              </div>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="text-base font-semibold">Alergênicos</h3>

            {allergens.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum alergênico informado.
              </p>
            ) : (
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {allergens.map((allergen) => (
                  <li key={allergen.id}>
                    {allergen.name}
                    {allergen.crossContaminationRisk
                      ? ' — risco de contaminação cruzada'
                      : ''}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </TabsContent>

      <TabsContent value="processo">
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Processo</h2>

          {steps.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma etapa no processo.
            </p>
          ) : (
            <ol className="space-y-3">
              {steps.map((step, index) => (
                <li
                  key={step.id}
                  className="space-y-1 rounded-lg border border-border p-3"
                >
                  <p className="font-medium">
                    {index + 1}. {step.procedure}
                  </p>
                  <dl className="grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
                    {step.parameter ? (
                      <div>
                        <dt className="inline font-medium">Parâmetro: </dt>
                        <dd className="inline">{step.parameter}</dd>
                      </div>
                    ) : null}
                    {step.controlPoint ? (
                      <div>
                        <dt className="inline font-medium">Ponto de controle: </dt>
                        <dd className="inline">{step.controlPoint}</dd>
                      </div>
                    ) : null}
                    {step.criterion ? (
                      <div>
                        <dt className="inline font-medium">Critério: </dt>
                        <dd className="inline">{step.criterion}</dd>
                      </div>
                    ) : null}
                    {step.responsible ? (
                      <div>
                        <dt className="inline font-medium">Responsável: </dt>
                        <dd className="inline">{step.responsible}</dd>
                      </div>
                    ) : null}
                    {step.equipment ? (
                      <div>
                        <dt className="inline font-medium">Equipamento: </dt>
                        <dd className="inline">{step.equipment}</dd>
                      </div>
                    ) : null}
                    {step.notes ? (
                      <div className="sm:col-span-2">
                        <dt className="inline font-medium">Observações: </dt>
                        <dd className="inline">{step.notes}</dd>
                      </div>
                    ) : null}
                  </dl>
                </li>
              ))}
            </ol>
          )}
        </div>
      </TabsContent>

      <TabsContent value="rendimento">
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Rendimento</h2>

          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <dt className="text-sm text-muted-foreground">
                Modo de rendimento
              </dt>
              <dd className="font-medium">
                {yieldModeLabel(revision.yieldMode ?? 'FORMULATION')}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-sm text-muted-foreground">Rendimento útil</dt>
              <dd className="font-medium">
                {formatQuantity(revision.yieldWeight, revision.yieldUnit)}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-sm text-muted-foreground">Porção padrão</dt>
              <dd className="font-medium">
                {formatQuantity(
                  revision.standardPortion,
                  revision.portionUnit,
                )}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-sm text-muted-foreground">
                Porções previstas
              </dt>
              <dd className="font-medium">
                {revision.plannedPortions ?? '—'}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-sm text-muted-foreground">Política de sobra</dt>
              <dd className="font-medium">
                {LEFTOVER_POLICIES[normalizeLeftoverPolicy(revision.leftoverPolicy)]}
              </dd>
            </div>
            <div className="space-y-1">
              <dt className="text-sm text-muted-foreground">Método de rateio</dt>
              <dd className="font-medium">
                {costAllocationMethodLabel(
                  revision.allocationMethod ?? 'WEIGHT_OR_QUANTITY',
                )}
              </dd>
            </div>
          </dl>

          {outputs.length === 0 ? (
            <p className="text-sm text-amber-600">{NO_OUTPUT_WARNING}</p>
          ) : (
            <section className="space-y-2">
              <h3 className="text-base font-semibold">Saídas</h3>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Quantidade prevista</TableHead>
                    <TableHead>Principal</TableHead>
                    <TableHead>Subproduto</TableHead>
                    <TableHead>Custo específico</TableHead>
                    <TableHead>Valor de rateio</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {outputs.map((output) => (
                    <TableRow key={output.id}>
                      <TableCell>
                        {output.item?.name ?? output.itemId}
                      </TableCell>
                      <TableCell>
                        {formatQuantity(output.plannedQuantity, output.unit)}
                      </TableCell>
                      <TableCell>{output.isPrimary ? 'Sim' : 'Não'}</TableCell>
                      <TableCell>
                        {output.isByproduct ? 'Sim' : 'Não'}
                      </TableCell>
                      <TableCell>
                        {formatBRL(output.specificUnitCost)}
                      </TableCell>
                      <TableCell>
                        {output.allocationValue === null
                          ? '—'
                          : formatNumber(output.allocationValue)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </section>
          )}

          <p className="text-sm text-muted-foreground">
            FC e FCo ficam congelados na aprovação.
          </p>
        </div>
      </TabsContent>

      <TabsContent value="custos">
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">Custos</h2>

          {costIncomplete ? (
            <p className="text-sm text-amber-600">
              {`Custo incompleto — preço ausente: ${missingPrices.join(', ')}`}
            </p>
          ) : null}

          {totals ? (
            <>
              <section className="space-y-2">
                <h3 className="text-base font-semibold">Memória de cálculo</h3>
                <CalculationMemoryTable
                  items={totals.items}
                  packagingCost={totals.packagingCost}
                  otherCosts={totals.otherCosts}
                />
              </section>
              <section className="space-y-3">
                <h3 className="text-base font-semibold">Totais da ficha</h3>
                <TotalsSummary totals={totals} detailed />
              </section>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Calculando...</p>
          )}

          <section className="space-y-2">
            <h3 className="text-base font-semibold">Consumo previsto</h3>

            {purchaseNeeds.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum consumo previsto.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Insumo</TableHead>
                    <TableHead>Quantidade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchaseNeeds.map((need) => (
                    <TableRow key={need.ingredientId}>
                      <TableCell>{need.ingredientName}</TableCell>
                      <TableCell>
                        {formatQuantity(need.quantity, need.unit)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>

          {missingPrices.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-base font-semibold">Preços ausentes</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {missingPrices.map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </TabsContent>

      <TabsContent value="historico">
        <div className="space-y-2">
          <h2 className="text-lg font-semibold">Histórico</h2>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Revisão</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Motivo</TableHead>
                <TableHead>Aprovada em</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {revisions.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>{`v${entry.revisionNumber}`}</TableCell>
                  <TableCell>
                    <Badge
                      variant={revisionStatusVariant(
                        entry.status,
                        entry.supersededAt,
                      )}
                    >
                      {revisionStatusLabel(entry.status, entry.supersededAt)}
                    </Badge>
                  </TableCell>
                  <TableCell>{entry.changeReason ?? '—'}</TableCell>
                  <TableCell>{formatApprovedAt(entry.approvedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </TabsContent>
    </Tabs>
  );
}
