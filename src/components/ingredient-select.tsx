'use client';

import { useItemLookups } from '@/hooks/use-items';
import type { ItemLookup } from '@/types/item';
import { formatBRL } from '@/lib/number';
import SearchableSelect from '@/components/searchable-select';

interface IngredientSelectProps {
  value: string | null;
  onChange: (ingredientId: string) => void;
  ariaLabel: string;
  /**
   * Modo ficha técnica: exige canIngredient (inclui intermediários produzidos)
   * e exibe unidade e custo médio do item nas opções.
   */
  ingredientOnly?: boolean;
}

export default function IngredientSelect({
  value,
  onChange,
  ariaLabel,
  ingredientOnly = false,
}: IngredientSelectProps) {
  const { data } = useItemLookups(ingredientOnly ? 'ingredient' : undefined);
  const items: ItemLookup[] = data ?? [];
  const options = items
    .filter(
      (item) =>
        item.isActive !== false &&
        (ingredientOnly
          ? item.canIngredient
          : item.canIngredient || item.canPurchase),
    )
    .map((item) => ({
      label: item.name,
      value: item.id,
      ...(ingredientOnly
        ? { description: `${item.unit} · ${formatBRL(item.costPrice)}` }
        : {}),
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
