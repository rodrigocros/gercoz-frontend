'use client';

import { useIngredients } from '@/hooks/use-ingredients';
import type { Ingredient } from '@/hooks/use-ingredients';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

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
  const items = ingredients.map((ingredient) => ({
    label: ingredient.name,
    value: ingredient.id,
  }));

  return (
    <Select
      items={items}
      value={value}
      onValueChange={(next) => onChange(next as string)}
    >
      <SelectTrigger aria-label={ariaLabel} className="h-11 w-full">
        <SelectValue placeholder="Selecione o insumo" />
      </SelectTrigger>
      <SelectContent>
        {ingredients.map((ingredient) => (
          <SelectItem key={ingredient.id} value={ingredient.id}>
            {ingredient.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
