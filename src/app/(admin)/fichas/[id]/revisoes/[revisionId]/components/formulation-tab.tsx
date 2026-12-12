'use client';

import type {
  MeasurementBase,
  SheetItemKind,
  Unit,
} from '@/types/technical-sheet';
import type { DraftAllergen, DraftItem, DraftState } from '@/lib/sheet-payload';
import { nextRowKey } from '@/lib/sheet-payload';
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
import IngredientSelect from '@/components/ingredient-select';
import SubrecipeSelect from './subrecipe-select';

const BASES: { value: MeasurementBase; label: string }[] = [
  { value: 'PB', label: 'PB — peso bruto' },
  { value: 'PL', label: 'PL — peso líquido' },
  { value: 'PC', label: 'PC — peso cozido' },
];

const UNITS: Unit[] = ['G', 'KG', 'ML', 'L', 'UN'];

const ITEM_KINDS: { value: SheetItemKind; label: string }[] = [
  { value: 'INGREDIENT', label: 'Insumo' },
  { value: 'SUBRECIPE', label: 'Subreceita' },
];

interface FormulationTabProps {
  draft: DraftState;
  onChange: (next: DraftState) => void;
}

const blankItem = (): DraftItem => ({
  rowKey: nextRowKey(),
  kind: 'INGREDIENT',
  ingredientId: null,
  subrecipeRevisionId: null,
  subrecipeSheetId: null,
  base: 'PC',
  quantity: '',
  unit: 'KG',
  fc: '',
  fco: '',
  notes: '',
});

const blankAllergen = (): DraftAllergen => ({
  rowKey: nextRowKey(),
  name: '',
  crossContaminationRisk: false,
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

  const updateAllergen = (index: number, patch: Partial<DraftAllergen>) => {
    onChange({
      ...draft,
      allergens: draft.allergens.map((allergen, allergenIndex) =>
        allergenIndex === index ? { ...allergen, ...patch } : allergen,
      ),
    });
  };

  const removeAllergen = (index: number) => {
    onChange({
      ...draft,
      allergens: draft.allergens.filter(
        (_, allergenIndex) => allergenIndex !== index,
      ),
    });
  };

  const addAllergen = () => {
    onChange({ ...draft, allergens: [...draft.allergens, blankAllergen()] });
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
              key={item.rowKey ?? index}
              className="space-y-3 rounded-lg border border-border p-3"
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <span className="text-sm font-medium">Tipo {row}</span>
                  <Select
                    value={item.kind}
                    onValueChange={(next) =>
                      updateItem(index, {
                        kind: next as SheetItemKind,
                        ingredientId: null,
                        subrecipeRevisionId: null,
                      })
                    }
                  >
                    <SelectTrigger
                      aria-label={`Tipo ${row}`}
                      className="h-11 w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ITEM_KINDS.map((kind) => (
                        <SelectItem key={kind.value} value={kind.value}>
                          {kind.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <span className="text-sm font-medium">
                    {item.kind === 'SUBRECIPE'
                      ? `Subreceita ${row}`
                      : `Insumo ${row}`}
                  </span>
                  {item.kind === 'SUBRECIPE' ? (
                    <SubrecipeSelect
                      value={item.subrecipeRevisionId}
                      initialSheetId={item.subrecipeSheetId}
                      onChange={(revisionId) =>
                        updateItem(index, {
                          kind: 'SUBRECIPE',
                          subrecipeRevisionId: revisionId,
                          ingredientId: null,
                        })
                      }
                    />
                  ) : (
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
                  )}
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

      <section className="space-y-3">
        <h3 className="text-lg font-semibold">Alergênicos</h3>

        {draft.allergens.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nenhum alergênico informado.
          </p>
        ) : null}

        <ul className="space-y-3">
          {draft.allergens.map((allergen, index) => {
            const row = index + 1;

            return (
              <li
                key={allergen.rowKey ?? index}
                className="space-y-3 rounded-lg border border-border p-3"
              >
                <div className="space-y-1.5">
                  <Label htmlFor={`allergen-name-${index}`}>
                    Alergênico {row}
                  </Label>
                  <Input
                    id={`allergen-name-${index}`}
                    className="h-11"
                    value={allergen.name}
                    onChange={(event) =>
                      updateAllergen(index, { name: event.target.value })
                    }
                  />
                </div>

                <Label
                  htmlFor={`allergen-risk-${index}`}
                  className="min-h-11"
                >
                  <input
                    id={`allergen-risk-${index}`}
                    type="checkbox"
                    className="size-5"
                    checked={allergen.crossContaminationRisk}
                    onChange={(event) =>
                      updateAllergen(index, {
                        crossContaminationRisk: event.target.checked,
                      })
                    }
                  />
                  Risco de contaminação cruzada {row}
                </Label>

                <Button
                  type="button"
                  variant="ghost"
                  className="h-11"
                  aria-label={`Remover alergênico ${row}`}
                  onClick={() => removeAllergen(index)}
                >
                  Remover alergênico {row}
                </Button>
              </li>
            );
          })}
        </ul>

        <Button type="button" className="h-11" onClick={addAllergen}>
          Adicionar alergênico
        </Button>
      </section>
    </div>
  );
}
