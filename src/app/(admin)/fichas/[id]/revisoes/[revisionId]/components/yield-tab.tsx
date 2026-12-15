'use client';

import type { LeftoverPolicy, Unit } from '@/types/technical-sheet';
import type { DraftState } from '@/lib/sheet-payload';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const UNITS: Unit[] = ['G', 'KG', 'ML', 'L', 'UN'];

const LEFTOVER_POLICIES: { value: LeftoverPolicy; label: string }[] = [
  { value: 'ALL_TO_PORTIONS', label: 'Tudo em porções' },
  { value: 'LEFTOVER_SEPARATE', label: 'Sobra separada' },
  { value: 'DISCOUNT_FROM_COST', label: 'Descontar do custo' },
];

interface YieldTabProps {
  draft: DraftState;
  onChange: (next: DraftState) => void;
}

export default function YieldTab({ draft, onChange }: YieldTabProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="yield-weight">Rendimento</Label>
        <Input
          id="yield-weight"
          className="h-11"
          inputMode="decimal"
          value={draft.yieldWeight}
          onChange={(event) =>
            onChange({ ...draft, yieldWeight: event.target.value })
          }
        />
      </div>

      <div className="space-y-1.5">
        <span className="text-sm font-medium">Unidade do rendimento</span>
        <Select
          value={draft.yieldUnit}
          items={UNITS.map((unit) => ({ value: unit, label: unit }))}
          onValueChange={(next) =>
            onChange({ ...draft, yieldUnit: next as Unit })
          }
        >
          <SelectTrigger
            aria-label="Unidade do rendimento"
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
        <Label htmlFor="standard-portion">Porção padrão</Label>
        <Input
          id="standard-portion"
          className="h-11"
          inputMode="decimal"
          value={draft.standardPortion}
          onChange={(event) =>
            onChange({ ...draft, standardPortion: event.target.value })
          }
        />
      </div>

      <div className="space-y-1.5">
        <span className="text-sm font-medium">Unidade da porção</span>
        <Select
          value={draft.portionUnit}
          items={UNITS.map((unit) => ({ value: unit, label: unit }))}
          onValueChange={(next) =>
            onChange({ ...draft, portionUnit: next as Unit })
          }
        >
          <SelectTrigger
            aria-label="Unidade da porção"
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
        <Label htmlFor="planned-portions">Porções previstas</Label>
        <Input
          id="planned-portions"
          className="h-11"
          inputMode="numeric"
          value={draft.plannedPortions}
          onChange={(event) =>
            onChange({ ...draft, plannedPortions: event.target.value })
          }
        />
      </div>

      <div className="space-y-1.5">
        <span className="text-sm font-medium">Política de sobra</span>
        <Select
          value={draft.leftoverPolicy}
          items={LEFTOVER_POLICIES}
          onValueChange={(next) =>
            onChange({ ...draft, leftoverPolicy: next as LeftoverPolicy })
          }
        >
          <SelectTrigger aria-label="Política de sobra" className="h-11 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LEFTOVER_POLICIES.map((policy) => (
              <SelectItem key={policy.value} value={policy.value}>
                {policy.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
