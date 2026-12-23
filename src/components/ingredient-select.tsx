'use client';

import { useIngredients } from '@/hooks/use-ingredients';
import type { Ingredient } from '@/hooks/use-ingredients';
import SearchableSelect from '@/components/searchable-select';

interface IngredientSelectProps {
  value: string | null;
  onChange: (ingredientId: string) => void;
  ariaLabel: string;
}

export default function IngredientSelect({
  value,
  onChange,
  ariaLabel,
}: IngredientSelectProps) {
  const { data } = useIngredients({ isActive: true });
  const ingredients = (data ?? []) as Ingredient[];
  const options = ingredients.map((ingredient) => ({
    label: ingredient.name,
    value: ingredient.id,
  }));

  return (
    <SearchableSelect
      value={value}
      onChange={onChange}
      options={options}
      ariaLabel={ariaLabel}
      placeholder="Selecione o insumo"
      searchPlaceholder="Digite para buscar..."
      emptyMessage="Nenhum insumo encontrado."
    />
  );
}
