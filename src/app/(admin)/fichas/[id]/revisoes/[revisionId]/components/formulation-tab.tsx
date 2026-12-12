'use client';

import type { MeasurementBase, Unit } from '@/types/technical-sheet';
import type { DraftItem, DraftState } from '@/lib/sheet-payload';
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
import IngredientSelect from './ingredient-select';

const BASES: { value: MeasurementBase; label: string }[] = [
  { value: 'PB', label: 'PB — peso bruto' },
  { value: 'PL', label: 'PL — peso líquido' },
  { value: 'PC', label: 'PC — peso cozido' },
];

const UNITS: Unit[] = ['G', 'KG', 'ML', 'L', 'UN'];

interface FormulationTabProps {
  draft: DraftState;
  onChange: (next: DraftState) => void;
}

const blankItem = (): DraftItem => ({
  kind: 'INGREDIENT',
  ingredientId: null,
  subrecipeRevisionId: null,
  base: 'PC',
  quantity: '',
  unit: 'KG',
  fc: '',
  fco: '',
  notes: '',
});

export default function FormulationTab({
  draft,
  onChange,
}: FormulationTabProps) {
  const updateItem = (index: number, patch: Partial<DraftItem>) => {
    onChange({
      ...draft,
      items: draft.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    });
  };

  const removeItem = (index: number) => {
    onChange({
      ...draft,
      items: draft.items.filter((_, itemIndex) => itemIndex !== index),
    });
  };

  const addItem = () => {
    onChange({ ...draft, items: [...draft.items, blankItem()] });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Formulação</h2>
        <a
          href="/ingredients"
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Cadastrar insumo
        </a>
      </div>

      {draft.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum insumo na formulação. Use “Adicionar item” para começar.
        </p>
      ) : null}

      <ul className="space-y-4">
        {draft.items.map((item, index) => {
          const row = index + 1;

          return (
            <li
              key={index}
              className="space-y-3 rounded-lg border border-border p-3"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="text-sm font-medium">Insumo {row}</span>
                  <IngredientSelect
                    ariaLabel={`Insumo ${row}`}
                    value={item.ingredientId}
                    onChange={(ingredientId) =>
                      updateItem(index, {
                        kind: 'INGREDIENT',
                        ingredientId,
                        subrecipeRevisionId: null,
                      })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-sm font-medium">Base {row}</span>
                  <Select
                    value={item.base}
                    onValueChange={(next) =>
                      updateItem(index, { base: next as MeasurementBase })
                    }
                  >
                    <SelectTrigger
                      aria-label={`Base ${row}`}
                      className="h-11 w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BASES.map((base) => (
                        <SelectItem key={base.value} value={base.value}>
                          {base.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                <div className="space-y-1.5">
                  <Label htmlFor={`item-quantity-${index}`}>
                    Quantidade {row}
                  </Label>
                  <Input
                    id={`item-quantity-${index}`}
                    className="h-11"
                    inputMode="decimal"
                    value={item.quantity}
                    onChange={(event) =>
                      updateItem(index, { quantity: event.target.value })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="text-sm font-medium">Unidade {row}</span>
                  <Select
                    value={item.unit}
                    onValueChange={(next) =>
                      updateItem(index, { unit: next as Unit })
                    }
                  >
                    <SelectTrigger
                      aria-label={`Unidade ${row}`}
                      className="h-11 w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {UNITS.map((unit) => (
                        <SelectItem key={unit} value={unit}>
                          {unit}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`item-fc-${index}`}>FC {row}</Label>
                  <Input
                    id={`item-fc-${index}`}
                    className="h-11"
                    inputMode="decimal"
                    value={item.fc}
                    onChange={(event) =>
                      updateItem(index, { fc: event.target.value })
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`item-fco-${index}`}>FCo {row}</Label>
                  <Input
                    id={`item-fco-${index}`}
                    className="h-11"
                    inputMode="decimal"
                    value={item.fco}
                    onChange={(event) =>
                      updateItem(index, { fco: event.target.value })
                    }
                  />
                </div>
              </div>

              <Button
                type="button"
                variant="ghost"
                className="h-11"
                aria-label={`Remover item ${row}`}
                onClick={() => removeItem(index)}
              >
                Remover item {row}
              </Button>
            </li>
          );
        })}
      </ul>

      <Button type="button" className="h-11" onClick={addItem}>
        Adicionar item
      </Button>
    </div>
  );
}
