'use client';

import type {
  LeftoverPolicy,
  SheetTotals,
  Unit,
  YieldMode,
} from '@/types/technical-sheet';
import type { DraftState } from '@/lib/sheet-payload';
import { normalizeLeftoverPolicy } from '@/lib/sheet-payload';
import { formatQuantity, parseDecimal } from '@/lib/number';
import { yieldPcCoherence } from '@/lib/sheet-coherence';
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

const YIELD_MODES: { value: YieldMode; label: string }[] = [
  { value: 'FORMULATION', label: 'Formulação — peso medido em teste' },
  { value: 'COMPONENT', label: 'Componente — derivado dos fatores' },
];

const LEFTOVER_POLICIES: { value: LeftoverPolicy; label: string }[] = [
  { value: 'ALL_TO_PORTIONS', label: 'Tudo em porções' },
  { value: 'LEFTOVER_SEPARATE', label: 'Sobra separada' },
];

interface YieldTabProps {
  draft: DraftState;
  onChange: (next: DraftState) => void;
  totals?: SheetTotals | null;
}

export default function YieldTab({ draft, onChange, totals }: YieldTabProps) {
  const isComponent = draft.yieldMode === 'COMPONENT';
  const policy = normalizeLeftoverPolicy(draft.leftoverPolicy);
  const coherence = yieldPcCoherence({
    yieldMode: draft.yieldMode,
    yieldWeight: parseDecimal(draft.yieldWeight),
    contributingPcTotal: totals?.contributingPcTotal,
    yieldUnit: draft.yieldUnit,
  });

  return (
    <div className="space-y-4">
      {coherence.status !== 'ok' && coherence.message ? (
        <p
          role="alert"
          className={
            coherence.status === 'blocked'
              ? 'text-sm font-medium text-destructive'
              : 'text-sm text-amber-600'
          }
        >
          {coherence.message}
          {coherence.status === 'blocked'
            ? ' A aprovação desta revisão será bloqueada.'
            : null}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Modo de rendimento</span>
          <Select
            value={draft.yieldMode}
            items={YIELD_MODES}
            onValueChange={(next) =>
              onChange({ ...draft, yieldMode: next as YieldMode })
            }
          >
            <SelectTrigger
              aria-label="Modo de rendimento"
              className="h-11 w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {YIELD_MODES.map((mode) => (
                <SelectItem key={mode.value} value={mode.value}>
                  {mode.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {isComponent
              ? 'O rendimento é a soma dos PCs dos itens contribuintes (subreceitas entram pelo rendimento). Embalagem e outros custos não alteram o rendimento.'
              : 'Informe o rendimento medido no teste. Porções em branco usam o máximo inteiro possível.'}
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="yield-weight">Rendimento</Label>
          {isComponent ? (
            <Input
              id="yield-weight"
              className="h-11"
              readOnly
              value={
                totals?.yieldWeight === null || totals?.yieldWeight === undefined
                  ? ''
                  : formatQuantity(totals.yieldWeight, draft.yieldUnit)
              }
            />
          ) : (
            <Input
              id="yield-weight"
              className="h-11"
              inputMode="decimal"
              value={draft.yieldWeight}
              onChange={(event) =>
                onChange({ ...draft, yieldWeight: event.target.value })
              }
            />
          )}
          {isComponent ? (
            <p className="text-xs text-muted-foreground">
              Derivado dos itens contribuintes na unidade {draft.yieldUnit}.
            </p>
          ) : null}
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
          {isComponent ? (
            <Input
              id="planned-portions"
              className="h-11"
              readOnly
              value={totals?.plannedPortions?.toString() ?? ''}
            />
          ) : (
            <Input
              id="planned-portions"
              className="h-11"
              inputMode="numeric"
              value={draft.plannedPortions}
              onChange={(event) =>
                onChange({ ...draft, plannedPortions: event.target.value })
              }
            />
          )}
          {isComponent ? (
            <p className="text-xs text-muted-foreground">
              Automático: máximo inteiro de porções que cabe no rendimento.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Em branco = máximo inteiro de porções.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <span className="text-sm font-medium">Política de sobra</span>
          <Select
            value={policy}
            items={LEFTOVER_POLICIES}
            onValueChange={(next) =>
              onChange({ ...draft, leftoverPolicy: next as LeftoverPolicy })
            }
          >
            <SelectTrigger
              aria-label="Política de sobra"
              className="h-11 w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEFTOVER_POLICIES.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {policy === 'ALL_TO_PORTIONS'
              ? 'Tudo em porções: todo o custo é dividido entre as porções.'
              : 'Sobra separada: o valor da sobra é apropriado separadamente e abatido do custo das porções.'}
          </p>
        </div>
      </div>
    </div>
  );
}
