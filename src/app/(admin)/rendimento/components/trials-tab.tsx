'use client';

import { useRouter } from 'next/navigation';
import { useYieldTrials } from '@/hooks/use-yields';
import { useIngredients } from '@/hooks/use-ingredients';
import type { Ingredient } from '@/hooks/use-ingredients';
import { formatFactorValue } from '@/lib/yields';
import { formatQuantity } from '@/lib/number';
import { formatDateTime } from '@/lib/datetime';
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
import AggregatePanel from './aggregate-panel';

interface TrialsTabProps {
  ingredientId: string;
  onIngredientChange: (id: string) => void;
  onFactorCreated: () => void;
}

export default function TrialsTab({
  ingredientId,
  onIngredientChange,
  onFactorCreated,
}: TrialsTabProps) {
  const router = useRouter();
  const { data: ingredientsData } = useIngredients();
  const ingredients = (ingredientsData ?? []) as Ingredient[];

  const { data: trials = [], isLoading } = useYieldTrials(
    ingredientId ? { ingredientId } : {},
  );

  const ingredientName = (id: string | null): string => {
    if (!id) return '—';
    return ingredients.find((ingredient) => ingredient.id === id)?.name ?? '—';
  };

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
        <div className="w-56 space-y-2">
          <Label htmlFor="trials-ingredient">Insumo</Label>
          <Select
            items={ingredientItems}
            value={ingredientId || null}
            onValueChange={(value) =>
              onIngredientChange((value as string) ?? '')
            }
          >
            <SelectTrigger id="trials-ingredient" className="h-11 w-full">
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

        <Button
          className="h-11"
          onClick={() => router.push('/rendimento/ensaios/novo')}
        >
          Novo ensaio
        </Button>
      </div>

      {isLoading ? (
        <p className="text-gray-500">Carregando...</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data</TableHead>
              <TableHead>Insumo</TableHead>
              <TableHead>Lote</TableHead>
              <TableHead>PB</TableHead>
              <TableHead>PL</TableHead>
              <TableHead>PC</TableHead>
              <TableHead>FC</TableHead>
              <TableHead>FCo</TableHead>
              <TableHead>Rend. global</TableHead>
              <TableHead>Operador</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {trials.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={10}
                  className="py-6 text-center text-gray-500"
                >
                  Nenhum ensaio registrado.
                </TableCell>
              </TableRow>
            ) : (
              trials.map((trial) => (
                <TableRow key={trial.id}>
                  <TableCell>{formatDateTime(trial.performedAt)}</TableCell>
                  <TableCell className="font-medium">
                    {ingredientName(trial.ingredientId)}
                  </TableCell>
                  <TableCell>{trial.lotCode || '—'}</TableCell>
                  <TableCell>{formatQuantity(trial.pb, 'KG')}</TableCell>
                  <TableCell>{formatQuantity(trial.pl, 'KG')}</TableCell>
                  <TableCell>{formatQuantity(trial.pc, 'KG')}</TableCell>
                  <TableCell>{formatFactorValue(trial.fc)}</TableCell>
                  <TableCell>{formatFactorValue(trial.fco)}</TableCell>
                  <TableCell>{formatFactorValue(trial.globalYield)}</TableCell>
                  <TableCell>{trial.operator || '—'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      )}

      <AggregatePanel ingredientId={ingredientId} onCreated={onFactorCreated} />
    </div>
  );
}
