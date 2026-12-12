'use client';

import { useState } from 'react';
import {
  useApproveYieldFactor,
  useDeactivateYieldFactor,
  useYieldFactors,
} from '@/hooks/use-yields';
import { useIngredients } from '@/hooks/use-ingredients';
import type { Ingredient } from '@/hooks/use-ingredients';
import type { FactorStatus, YieldFactor } from '@/types/yields';
import {
  FACTOR_KIND_LABELS,
  FACTOR_STATUS_LABELS,
  factorStatusVariant,
  formatFactorValue,
  formatFactorWindow,
} from '@/lib/yields';
import { extractApiError } from '@/lib/api-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { ConfirmDialog } from '@/components/confirm-dialog';
import FactorDialog from './factor-dialog';

const STATUS_ITEMS: { label: string; value: FactorStatus | '' }[] = [
  { label: 'Todos', value: '' },
  { label: 'Referência', value: 'REFERENCE' },
  { label: 'Medido', value: 'MEASURED' },
  { label: 'Homologado', value: 'APPROVED' },
  { label: 'Inativo', value: 'INACTIVE' },
];

const APPROVE_DESCRIPTION = 'O fator passa a valer em novas revisões.';
const MEASURED_APPROVE_DESCRIPTION =
  'Fator medido exige ao menos 3 ensaios comparáveis.';

interface FactorsTabProps {
  ingredientId: string;
  onIngredientChange: (ingredientId: string) => void;
}

export default function FactorsTab({
  ingredientId,
  onIngredientChange,
}: FactorsTabProps) {
  const [status, setStatus] = useState<FactorStatus | ''>('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<YieldFactor | null>(null);
  const [approving, setApproving] = useState<YieldFactor | null>(null);
  const [deactivating, setDeactivating] = useState<YieldFactor | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const approve = useApproveYieldFactor();
  const deactivate = useDeactivateYieldFactor();
  const { data: ingredientsData } = useIngredients();
  const ingredients = (ingredientsData ?? []) as Ingredient[];

  const { data: factors = [], isLoading } = useYieldFactors({
    ...(ingredientId ? { ingredientId } : {}),
    ...(status ? { status } : {}),
  });

  const ingredientName = (id: string | null): string => {
    if (!id) return 'Geral';
    return ingredients.find((ingredient) => ingredient.id === id)?.name ?? '—';
  };

  const openForm = (factor: YieldFactor | null) => {
    setEditing(factor);
    setFormOpen(true);
  };

  const openApprove = (factor: YieldFactor) => {
    setActionError(null);
    setApproving(factor);
  };

  const openDeactivate = (factor: YieldFactor) => {
    setActionError(null);
    setDeactivating(factor);
  };

  const confirmApprove = () => {
    if (!approving) return;
    approve.mutate(
      { id: approving.id },
      {
        onSuccess: () => {
          setApproving(null);
          setActionError(null);
        },
        onError: (error) => setActionError(extractApiError(error)),
      },
    );
  };

  const confirmDeactivate = () => {
    if (!deactivating) return;
    deactivate.mutate(
      { id: deactivating.id },
      {
        onSuccess: () => {
          setDeactivating(null);
          setActionError(null);
        },
        onError: (error) => setActionError(extractApiError(error)),
      },
    );
  };

  const hasFilters = Boolean(ingredientId || status);

  const ingredientItems = [
    { label: 'Todos os insumos', value: '' },
    ...ingredients.map((ingredient) => ({
      label: ingredient.name,
      value: ingredient.id,
    })),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap gap-4">
          <div className="w-56 space-y-2">
            <Label htmlFor="factors-ingredient">Insumo</Label>
            <Select
              items={ingredientItems}
              value={ingredientId || null}
              onValueChange={(value) =>
                onIngredientChange((value as string) ?? '')
              }
            >
              <SelectTrigger id="factors-ingredient" className="h-11 w-full">
                <SelectValue placeholder="Todos os insumos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Todos os insumos</SelectItem>
                {ingredients.map((ingredient) => (
                  <SelectItem key={ingredient.id} value={ingredient.id}>
                    {ingredient.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="w-48 space-y-2">
            <Label htmlFor="factors-status">Status</Label>
            <Select
              items={STATUS_ITEMS}
              value={status || null}
              onValueChange={(value) =>
                setStatus((value as FactorStatus) ?? '')
              }
            >
              <SelectTrigger id="factors-status" className="h-11 w-full">
                <SelectValue placeholder="Todos" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button className="h-11" onClick={() => openForm(null)}>
          Novo fator
        </Button>
      </div>

      {isLoading ? (
        <p className="text-gray-500">Carregando...</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Insumo</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Valor</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Vigência</TableHead>
              <TableHead>Amostras</TableHead>
              <TableHead>Origem</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {factors.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="py-6 text-center text-gray-500"
                >
                  {hasFilters
                    ? 'Nenhum fator encontrado para os filtros.'
                    : 'Nenhum fator cadastrado.'}
                </TableCell>
              </TableRow>
            ) : (
              factors.map((factor) => {
                const canEdit =
                  factor.status === 'REFERENCE' || factor.status === 'MEASURED';
                return (
                  <TableRow key={factor.id}>
                    <TableCell className="font-medium">
                      {ingredientName(factor.ingredientId)}
                    </TableCell>
                    <TableCell>{FACTOR_KIND_LABELS[factor.kind]}</TableCell>
                    <TableCell>{formatFactorValue(factor.value)}</TableCell>
                    <TableCell>
                      <Badge variant={factorStatusVariant(factor.status)}>
                        {FACTOR_STATUS_LABELS[factor.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {formatFactorWindow(factor.validFrom, factor.validTo)}
                    </TableCell>
                    <TableCell>{factor.sampleSize ?? '—'}</TableCell>
                    <TableCell>{factor.source ?? '—'}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {canEdit ? (
                          <>
                            <Button
                              variant="outline"
                              className="h-11"
                              onClick={() => openForm(factor)}
                            >
                              Editar
                            </Button>
                            <Button
                              variant="outline"
                              className="h-11"
                              onClick={() => openApprove(factor)}
                            >
                              Homologar
                            </Button>
                          </>
                        ) : null}
                        {factor.status !== 'INACTIVE' ? (
                          <Button
                            variant="outline"
                            className="h-11"
                            onClick={() => openDeactivate(factor)}
                          >
                            Inativar
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      )}

      {formOpen ? (
        <FactorDialog
          factor={editing}
          ingredientId={ingredientId}
          onClose={() => setFormOpen(false)}
        />
      ) : null}

      <ConfirmDialog
        open={!!approving}
        title="Homologar fator"
        description={
          approving?.status === 'MEASURED'
            ? `${APPROVE_DESCRIPTION} ${MEASURED_APPROVE_DESCRIPTION}`
            : APPROVE_DESCRIPTION
        }
        confirmVariant="default"
        confirmDisabled={approve.isPending}
        error={actionError ?? undefined}
        onConfirm={confirmApprove}
        onOpenChange={(open) => {
          if (!open) {
            setApproving(null);
            setActionError(null);
          }
        }}
      />

      <ConfirmDialog
        open={!!deactivating}
        title="Inativar fator"
        description="O fator deixa de valer em novas revisões."
        confirmDisabled={deactivate.isPending}
        error={actionError ?? undefined}
        onConfirm={confirmDeactivate}
        onOpenChange={(open) => {
          if (!open) {
            setDeactivating(null);
            setActionError(null);
          }
        }}
      />
    </div>
  );
}
