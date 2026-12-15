'use client';

import { useState } from 'react';
import type {
  MeasurementBase,
  SheetItemKind,
  Unit,
} from '@/types/technical-sheet';
import type { YieldCatalogFactor } from '@/types/yields';
import type { DraftAllergen, DraftItem, DraftState } from '@/lib/sheet-payload';
import { nextRowKey } from '@/lib/sheet-payload';
import { factorAppliesToBase, formatFactorValue } from '@/lib/yields';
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
import FactorPickerDialog from './factor-picker-dialog';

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
  factors?: YieldCatalogFactor[];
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
  fcoFactorId: null,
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
  factors = [],
}: FormulationTabProps) {
  const [picker, setPicker] = useState<{
    index: number;
    row: number;
    field: 'FC' | 'FCO';
  } | null>(null);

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

  const selectFactor = (
    index: number,
    field: 'FC' | 'FCO',
    factor: YieldCatalogFactor,
  ) => {
    const formatted = String(factor.fator).replace('.', ',');
    updateItem(index, { fcoFactorId: factor.id, fco: formatted });
  };

  const renderFactorField = (
    index: number,
    row: number,
    item: DraftItem,
    field: 'FC' | 'FCO',
  ) => {
    const isFc = field === 'FC';
    const label = isFc ? 'FC' : 'FCo';
    const text = isFc ? item.fc : item.fco;
    const supportsFactor = !isFc && item.kind === 'INGREDIENT';
    const factorId = supportsFactor ? item.fcoFactorId : null;
    const selectedFactor = factorId
      ? factors.find((factor) => factor.id === factorId) ?? null
      : null;
    const applies = supportsFactor && factorAppliesToBase(item.base, field);
    const inputId = isFc ? `item-fc-${index}` : `item-fco-${index}`;

    const clearFactor = () => updateItem(index, { fcoFactorId: null });

    const setText = (value: string) =>
      updateItem(index, isFc ? { fc: value } : { fco: value });

    const helper = isFc
      ? 'Informe o fator de correção manualmente'
      : item.base === 'PC'
        ? 'Informe o FCo manualmente ou escolha um fator do catálogo'
        : 'FCo só se aplica na base PC';

    return (
      <div className="space-y-1.5" key={field}>
        <Label htmlFor={inputId}>
          {label} {row}
        </Label>

        {supportsFactor && factorId ? (
          <>
            <Input
              id={inputId}
              className="h-11"
              inputMode="decimal"
              readOnly
              value={
                selectedFactor ? formatFactorValue(selectedFactor.fator) : text
              }
            />
            {selectedFactor ? (
              <p className="text-xs text-muted-foreground">
                Fator: {selectedFactor.food.name} —{' '}
                {selectedFactor.method.name} ({selectedFactor.id})
              </p>
            ) : (
              <p className="text-xs text-destructive">
                Fator selecionado não está mais disponível.
              </p>
            )}
            {!applies ? (
              <p className="text-xs text-destructive">
                O fator de {label} não se aplica à base {item.base}.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {applies && selectedFactor ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => setPicker({ index, row, field })}
                >
                  Trocar fator {label} {row}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="ghost"
                className="h-11"
                onClick={clearFactor}
              >
                Informar manualmente {label} {row}
              </Button>
            </div>
          </>
        ) : (
          <>
            <Input
              id={inputId}
              className="h-11"
              inputMode="decimal"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">{helper}</p>
            {supportsFactor && applies ? (
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => setPicker({ index, row, field })}
              >
                Escolher fator {label} {row}
              </Button>
            ) : null}
          </>
        )}
      </div>
    );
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
                    items={ITEM_KINDS}
                    onValueChange={(next) =>
                      updateItem(index, {
                        kind: next as SheetItemKind,
                        ingredientId: null,
                        subrecipeRevisionId: null,
                        fcoFactorId: null,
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
                    items={BASES}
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
                    items={UNITS.map((unit) => ({ value: unit, label: unit }))}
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

                {renderFactorField(index, row, item, 'FC')}
                {renderFactorField(index, row, item, 'FCO')}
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

      {picker ? (
        <FactorPickerDialog
          title={`Escolher fator de ${picker.field === 'FC' ? 'FC' : 'FCo'} — item ${picker.row}`}
          factors={factors}
          onSelect={(factor) =>
            selectFactor(picker.index, picker.field, factor)
          }
          onClose={() => setPicker(null)}
        />
      ) : null}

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
