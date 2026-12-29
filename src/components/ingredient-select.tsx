'use client';

import { useItemLookups } from '@/hooks/use-items';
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
  const { data } = useItemLookups();
  const items = data ?? [];
  const options = items
    .filter(
      (item) =>
        item.isActive !== false &&
        (item.canIngredient || item.canPurchase),
    )
    .map((item) => ({
      label: item.name,
      value: item.id,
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
