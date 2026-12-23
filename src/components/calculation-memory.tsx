import type {
  MeasurementBase,
  SheetTotals,
  TotalsMemoryItem,
  YieldMode,
  YieldRole,
} from '@/types/technical-sheet';
import { formatBRL, formatNumber, formatQuantity } from '@/lib/number';
import { formatFactorValue } from '@/lib/yields';

export const yieldRoleLabel = (role: YieldRole): string => {
  switch (role) {
    case 'CONTRIBUTING':
      return 'Contribuinte';
    case 'AUXILIARY':
      return 'Auxiliar';
    case 'INCORPORATED':
      return 'Incorporado';
  }
};

export const measurementBaseLabel = (base: MeasurementBase): string => {
  switch (base) {
    case 'PB':
      return 'PB';
    case 'PL':
      return 'PL';
    case 'PC':
      return 'PC';
    case 'DIRECT':
      return 'Direto';
  }
};

export const yieldModeLabel = (mode: YieldMode): string => {
  switch (mode) {
    case 'FORMULATION':
      return 'Formulação (peso medido em teste)';
    case 'COMPONENT':
      return 'Componente (derivado dos fatores)';
  }
};

const MISSING = '—';

const quantityOrDash = (value: number | null, unit: TotalsMemoryItem['unit']) =>
  value === null ? MISSING : formatQuantity(value, unit);

interface MemoryRowProps {
  item: TotalsMemoryItem;
  depth?: number;
}

function MemoryRow({ item, depth = 0 }: MemoryRowProps) {
  const missingPrice = item.kind === 'INGREDIENT' && item.price === null;

  return (
    <tr className="border-b border-border align-top">
      <td className="py-2 pr-3">
        <span style={{ paddingLeft: `${depth * 12}px` }}>
          {depth > 0 ? '↳ ' : ''}
          {item.name}
        </span>
      </td>
      <td className="py-2 pr-3">{yieldRoleLabel(item.yieldRole)}</td>
      <td className="py-2 pr-3">{measurementBaseLabel(item.base)}</td>
      <td className="py-2 pr-3">
        {formatQuantity(item.inputQuantity, item.inputUnit)}
      </td>
      <td className="py-2 pr-3">{formatFactorValue(item.fc)}</td>
      <td className="py-2 pr-3">{formatFactorValue(item.fco)}</td>
      <td className="py-2 pr-3">{quantityOrDash(item.pb, item.unit)}</td>
      <td className="py-2 pr-3">{quantityOrDash(item.pl, item.unit)}</td>
      <td className="py-2 pr-3">{quantityOrDash(item.pc, item.unit)}</td>
      <td
        className={`py-2 pr-3 ${missingPrice ? 'font-medium text-destructive' : ''}`}
      >
        {missingPrice
          ? 'Sem preço'
          : item.price === null
            ? MISSING
            : formatBRL(item.price)}
      </td>
      <td className="py-2 pr-3">{item.priceOrigin ?? MISSING}</td>
      <td
        className={`py-2 ${item.lineCost === null ? 'text-destructive' : ''}`}
      >
        {item.lineCost === null ? MISSING : formatBRL(item.lineCost)}
      </td>
    </tr>
  );
}

function MemoryRows({ item, depth = 0 }: MemoryRowProps) {
  return (
    <>
      <MemoryRow item={item} depth={depth} />
      {(item.children ?? []).map((child, index) => (
        <MemoryRows
          key={`${item.name}-child-${index}`}
          item={child}
          depth={depth + 1}
        />
      ))}
    </>
  );
}

interface CalculationMemoryTableProps {
  items: TotalsMemoryItem[];
  packagingCost: number;
  otherCosts: number;
}

export function CalculationMemoryTable({
  items,
  packagingCost,
  otherCosts,
}: CalculationMemoryTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[56rem] text-left text-sm">
        <thead>
          <tr className="border-b border-border text-xs text-muted-foreground">
            <th className="py-2 pr-3 font-medium">Item</th>
            <th className="py-2 pr-3 font-medium">Papel</th>
            <th className="py-2 pr-3 font-medium">Base</th>
            <th className="py-2 pr-3 font-medium">Qtd informada</th>
            <th className="py-2 pr-3 font-medium">FC</th>
            <th className="py-2 pr-3 font-medium">FCo</th>
            <th className="py-2 pr-3 font-medium">PB</th>
            <th className="py-2 pr-3 font-medium">PL</th>
            <th className="py-2 pr-3 font-medium">PC</th>
            <th className="py-2 pr-3 font-medium">Preço</th>
            <th className="py-2 pr-3 font-medium">Origem</th>
            <th className="py-2 font-medium">Custo</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <MemoryRows key={`${item.name}-${index}`} item={item} />
          ))}
          <tr className="border-b border-border">
            <td className="py-2 pr-3">Embalagem</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2">{formatBRL(packagingCost)}</td>
          </tr>
          <tr className="border-b border-border">
            <td className="py-2 pr-3">Outros custos</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2 pr-3">{MISSING}</td>
            <td className="py-2">{formatBRL(otherCosts)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

const formatScale = (scale: number): string => formatNumber(scale);

export interface TotalsSummaryProps {
  totals: SheetTotals;
  /** Mostra também custo dos insumos e embalagem/outros separados. */
  detailed?: boolean;
}

export function TotalsSummary({ totals, detailed = false }: TotalsSummaryProps) {
  const inputsCost = totals.costTotal - totals.packagingCost - totals.otherCosts;

  const entry = (label: string, value: string) => (
    <div className="space-y-1" key={label}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium">{value}</dd>
    </div>
  );

  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {detailed ? (
        <>
          {entry('Custo dos insumos', formatBRL(inputsCost))}
          {entry('Embalagem', formatBRL(totals.packagingCost))}
          {entry('Outros custos', formatBRL(totals.otherCosts))}
        </>
      ) : null}
      {entry('Custo total', formatBRL(totals.costTotal))}
      {entry(
        'Rendimento útil',
        formatQuantity(totals.usefulWeight, totals.yieldUnit),
      )}
      {entry(
        'Meta útil',
        formatQuantity(totals.targetUseful, totals.yieldUnit),
      )}
      {entry('Escala', formatScale(totals.scale))}
      {entry('Custo/kg útil', formatBRL(totals.costPerKgUseful))}
      {entry('Porções', totals.plannedPortions?.toString() ?? MISSING)}
      {entry(
        'Sobra (peso)',
        totals.leftover === null
          ? MISSING
          : formatQuantity(totals.leftover, totals.yieldUnit),
      )}
      {entry('Sobra (valor)', formatBRL(totals.leftoverValue))}
      {entry(
        'Custo atribuído às porções',
        formatBRL(totals.costAssignedToPortions),
      )}
      {entry('Custo por porção', formatBRL(totals.costPerPortion))}
    </dl>
  );
}
