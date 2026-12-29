'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  useApprovedRevisions,
  useCalculateProductionPreview,
  useCreateProductionOrder,
} from '@/hooks/use-production';
import { buildCreateInput, suggestedLotCode, validateNewLot } from '@/lib/production';
import { extractApiError } from '@/lib/api-error';
import { formatBRL, formatQuantity, parseDecimal } from '@/lib/number';
import {
  TotalsSummary,
  yieldModeLabel,
} from '@/components/calculation-memory';
import type {
  NewLotValues,
  ProductionPreview,
  ProductionPreviewInput,
} from '@/types/production';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type FieldErrors = ReturnType<typeof validateNewLot>;

interface FieldProps {
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  inputMode?: 'numeric' | 'decimal';
}

function Field({ id, label, value, error, onChange, inputMode }: FieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputMode={inputMode}
        aria-invalid={error ? true : undefined}
        autoComplete="off"
      />
      {error ? <p className="text-sm text-red-500">{error}</p> : null}
    </div>
  );
}

export default function NewLotForm() {
  const router = useRouter();
  const { data: revisions = [] } = useApprovedRevisions();
  const preview = useCalculateProductionPreview();
  const create = useCreateProductionOrder();

  const [values, setValues] = useState<NewLotValues>({
    code: suggestedLotCode(new Date()),
    sheetRevisionId: '',
    targetMode: 'portions',
    portions: '',
    weight: '',
    notes: '',
    team: '',
    shift: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<ProductionPreview | null>(
    null,
  );
  const [previewError, setPreviewError] = useState<string | null>(null);

  const eligibleRevisions = revisions.filter(
    (r) => (r.outputs?.length ?? 0) > 0,
  );
  const hasRevisionsWithoutOutputs = revisions.some(
    (r) => (r.outputs?.length ?? 0) === 0,
  );
  const revision =
    eligibleRevisions.find((r) => r.id === values.sheetRevisionId) ?? null;
  const plannedOutputs = [...(revision?.outputs ?? [])].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );

  const update = (field: keyof NewLotValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (apiError) setApiError(null);
    const errorKey = field as keyof FieldErrors;
    setErrors((prev) => {
      if (!prev[errorKey]) return prev;
      const next = { ...prev };
      delete next[errorKey];
      return next;
    });
    if (field === 'portions' || field === 'weight') {
      setPreviewResult(null);
      setPreviewError(null);
    }
  };

  const setRevision = (revisionId: string) => {
    update('sheetRevisionId', revisionId);
    setPreviewResult(null);
    setPreviewError(null);
  };

  const setTargetMode = (mode: 'portions' | 'weight') => {
    setValues((prev) => ({ ...prev, targetMode: mode }));
    setPreviewResult(null);
    setPreviewError(null);
  };

  const handlePreview = async () => {
    if (!values.sheetRevisionId) return;
    setApiError(null);
    setPreviewError(null);

    let plannedPortions: number | undefined;
    let plannedWeight: number | undefined;

    if (values.targetMode === 'portions') {
      const parsed = Number(values.portions.trim());
      if (
        !values.portions.trim() ||
        !Number.isInteger(parsed) ||
        parsed <= 0
      ) {
        setPreviewError('Informe as porções (inteiro maior que zero)');
        return;
      }
      plannedPortions = parsed;
    } else {
      const parsed = parseDecimal(values.weight);
      if (parsed === undefined || parsed <= 0) {
        setPreviewError('Informe o peso (maior que zero)');
        return;
      }
      plannedWeight = parsed;
    }

    const input: ProductionPreviewInput = {
      revisionId: values.sheetRevisionId,
      ...(plannedPortions !== undefined ? { plannedPortions } : {}),
      ...(plannedWeight !== undefined ? { plannedWeight } : {}),
    };

    try {
      const result = await preview.mutateAsync(input);
      setPreviewResult(result as ProductionPreview);
    } catch (error) {
      setPreviewError(extractApiError(error));
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError(null);

    const nextErrors = validateNewLot(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const input = buildCreateInput(values);
    try {
      const result = await create.mutateAsync(input);
      router.push(`/producao/${result.id}`);
    } catch (error) {
      setApiError(extractApiError(error));
    }
  };

  const revisionItems = eligibleRevisions.map((r) => ({
    label: `${r.sheet.code} · ${r.sheet.name} — rev. ${r.revisionNumber}`,
    value: r.id,
  }));

  const weightLabel = revision
    ? `Peso (${revision.yieldUnit.toLowerCase()})`
    : 'Peso';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto w-full max-w-xl space-y-4"
    >
      <Field
        id="lot-code"
        label="Código do lote"
        value={values.code}
        error={errors.code}
        onChange={(value) => update('code', value)}
      />

      <div className="space-y-2">
        <Label htmlFor="revision">Revisão aprovada</Label>
        <Select
          items={revisionItems}
          value={values.sheetRevisionId || null}
          onValueChange={(value) => setRevision((value as string) ?? '')}
        >
          <SelectTrigger id="revision" className="h-11 w-full">
            <SelectValue placeholder="Selecione a revisão" />
          </SelectTrigger>
          <SelectContent>
            {eligibleRevisions.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.sheet.code} · {r.sheet.name} — rev. {r.revisionNumber}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.sheetRevisionId ? (
          <p className="text-sm text-red-500">{errors.sheetRevisionId}</p>
        ) : null}
        {eligibleRevisions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhuma revisão aprovada com SKU de saída. Cadastre uma saída na
            ficha técnica e aprove a revisão para abrir um lote.
          </p>
        ) : null}
        {hasRevisionsWithoutOutputs ? (
          <p className="text-xs text-muted-foreground">
            Revisões sem SKU de saída não abrem lote e ficam disponíveis apenas
            para simulação.
          </p>
        ) : null}
      </div>

      {revision ? (
        <div className="space-y-1 rounded-lg border border-border p-3 text-sm">
          <p>
            Modo de rendimento:{' '}
            {yieldModeLabel(revision.yieldMode ?? 'FORMULATION')}
          </p>
          <p>
            Rendimento (snapshot):{' '}
            {formatQuantity(revision.yieldWeight, revision.yieldUnit)}
          </p>
          <p>
            Porção padrão:{' '}
            {formatQuantity(revision.standardPortion, revision.portionUnit)}
          </p>
          <p>
            Porções planejadas (snapshot):{' '}
            {revision.plannedPortions ?? '—'}
          </p>
        </div>
      ) : null}

      {revision ? (
        <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
          <h2 className="font-medium">Saídas planejadas</h2>
          <ul className="space-y-2">
            {plannedOutputs.map((output) => {
              const previewOutput = previewResult?.outputs?.find(
                (item) =>
                  item.sheetOutputId === output.id ||
                  item.itemId === output.itemId,
              );
              const estimatedCost =
                previewOutput?.estimatedCost ?? output.estimatedCost;
              const estimatedUnitCost =
                previewOutput?.estimatedUnitCost ?? output.estimatedUnitCost;
              return (
                <li
                  key={output.id}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="font-medium">
                    {output.item?.name ?? output.itemId}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    {output.isPrimary ? (
                      <span className="text-xs text-muted-foreground">
                        Principal
                      </span>
                    ) : null}
                    {output.isByproduct ? (
                      <span className="text-xs text-muted-foreground">
                        Subproduto
                      </span>
                    ) : null}
                    <span>
                      {formatQuantity(output.plannedQuantity, output.unit)}
                    </span>
                    {output.specificUnitCost > 0 ? (
                      <span className="text-xs text-muted-foreground">
                        Custo específico:{' '}
                        {formatBRL(output.specificUnitCost)}
                      </span>
                    ) : null}
                    {estimatedCost !== undefined &&
                    estimatedCost !== null ? (
                      <span className="text-xs text-muted-foreground">
                        Custo estimado: {formatBRL(estimatedCost)}
                        {estimatedUnitCost !== undefined &&
                        estimatedUnitCost !== null
                          ? ` · ${formatBRL(estimatedUnitCost)} / ${output.unit.toLowerCase()}`
                          : ''}
                      </span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div className="space-y-2">
        <Label>Meta</Label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={values.targetMode === 'portions' ? 'default' : 'outline'}
            className="h-11"
            aria-pressed={values.targetMode === 'portions'}
            onClick={() => setTargetMode('portions')}
          >
            Porções
          </Button>
          <Button
            type="button"
            variant={values.targetMode === 'weight' ? 'default' : 'outline'}
            className="h-11"
            aria-pressed={values.targetMode === 'weight'}
            onClick={() => setTargetMode('weight')}
          >
            Peso
          </Button>
        </div>
      </div>

      {values.targetMode === 'portions' ? (
        <Field
          id="portions"
          label="Porções"
          inputMode="numeric"
          value={values.portions}
          error={errors.portions}
          onChange={(value) => update('portions', value)}
        />
      ) : (
        <Field
          id="weight"
          label={weightLabel}
          inputMode="decimal"
          value={values.weight}
          error={errors.weight}
          onChange={(value) => update('weight', value)}
        />
      )}

      <Button
        type="button"
        variant="outline"
        className="h-11 w-full"
        disabled={preview.isPending}
        onClick={handlePreview}
      >
        Calcular consumo previsto
      </Button>

      {previewError ? (
        <p className="text-sm text-red-500">{previewError}</p>
      ) : null}

      {previewResult ? (
        <div className="space-y-3">
          <h2 className="font-medium">Prévia da meta</h2>
          <TotalsSummary totals={previewResult} />
          {previewResult.outputs && previewResult.outputs.length > 0 ? (
            <div className="space-y-2">
              <h2 className="font-medium">Saídas previstas</h2>
              <p className="text-sm text-muted-foreground">
                Custo estimado da meta: {formatBRL(previewResult.costTotal)}
              </p>
              <ul className="space-y-1 text-sm">
                {previewResult.outputs.map((output) => {
                  const reference = revision?.outputs?.find(
                    (item) =>
                      item.id === output.sheetOutputId ||
                      item.itemId === output.itemId,
                  );
                  return (
                    <li
                      key={output.sheetOutputId}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <span>
                        {reference?.item?.name ?? output.itemId}
                      </span>
                      <span className="flex flex-wrap items-center gap-2">
                        <span>
                          {formatQuantity(output.plannedQuantity, output.unit)}
                        </span>
                        {output.estimatedCost !== undefined ? (
                          <span className="text-xs text-muted-foreground">
                            Custo estimado: {formatBRL(output.estimatedCost)}
                            {output.estimatedUnitCost !== undefined
                              ? ` · ${formatBRL(output.estimatedUnitCost)} / ${output.unit.toLowerCase()}`
                              : ''}
                          </span>
                        ) : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
          <h2 className="font-medium">Consumo previsto</h2>
          {previewResult.missingPrices.length > 0 ? (
            <p className="text-sm text-amber-600">
              Insumos sem preço: {previewResult.missingPrices.length}
            </p>
          ) : null}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Insumo</TableHead>
                <TableHead>Quantidade</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {previewResult.purchaseNeeds.map((need) => (
                <TableRow key={need.ingredientId}>
                  <TableCell>{need.ingredientName}</TableCell>
                  <TableCell>{formatQuantity(need.quantity, need.unit)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          id="team"
          label="Equipe"
          value={values.team}
          onChange={(value) => update('team', value)}
        />
        <Field
          id="shift"
          label="Turno"
          value={values.shift}
          onChange={(value) => update('shift', value)}
        />
      </div>

      <Field
        id="notes"
        label="Observações"
        value={values.notes}
        onChange={(value) => update('notes', value)}
      />

      {apiError ? (
        <p role="alert" className="text-sm text-red-500">
          {apiError}
        </p>
      ) : null}

      <Button
        type="submit"
        className="h-11 w-full"
        disabled={create.isPending || eligibleRevisions.length === 0}
      >
        Criar lote
      </Button>
    </form>
  );
}
