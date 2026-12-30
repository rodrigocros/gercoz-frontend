'use client';

import { cn } from '@/lib/utils';
import { formatDateBR } from '../../cmv/format';

export type DashboardPeriodMode = 'today' | '7d' | 'month' | 'custom';

export interface DashboardPeriodSelection {
  mode: DashboardPeriodMode;
  /** Data de referência (local, YYYY-MM-DD) para Hoje/7 dias/Mês corrente. */
  date: string;
  from: string;
  to: string;
}

export interface DashboardDateRange {
  from: string;
  to: string;
}

const toISODate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseISODate = (value: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  if (Number.isNaN(date.getTime())) return null;
  const normalized = date.toISOString().slice(0, 10);
  return normalized === value ? date : null;
};

const addUTCDays = (date: Date, days: number): Date =>
  new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + days,
    ),
  );

const toISODateUTC = (date: Date): string => date.toISOString().slice(0, 10);

export const computeDashboardMonthRange = (
  dateValue: string,
): DashboardDateRange => {
  const parsed = parseISODate(dateValue);
  const reference = parsed ?? parseISODate(toISODate(new Date()));
  if (!reference) return { from: '', to: '' };
  const year = reference.getUTCFullYear();
  const month = reference.getUTCMonth();
  return {
    from: toISODateUTC(new Date(Date.UTC(year, month, 1))),
    to: toISODateUTC(new Date(Date.UTC(year, month + 1, 0))),
  };
};

export const resolveDashboardRange = (
  selection: DashboardPeriodSelection,
): DashboardDateRange => {
  switch (selection.mode) {
    case 'today':
      return { from: selection.date, to: selection.date };
    case '7d': {
      const reference = parseISODate(selection.date);
      if (!reference) return { from: selection.date, to: selection.date };
      return {
        from: toISODateUTC(addUTCDays(reference, -6)),
        to: selection.date,
      };
    }
    case 'month':
      return computeDashboardMonthRange(selection.date);
    case 'custom':
    default:
      return { from: selection.from, to: selection.to };
  }
};

export const isDashboardRangeInverted = (
  selection: DashboardPeriodSelection,
): boolean => {
  if (selection.mode !== 'custom') return false;
  return Boolean(
    selection.from && selection.to && selection.from > selection.to,
  );
};

export const isDashboardRangeValid = (range: DashboardDateRange): boolean =>
  Boolean(range.from && range.to && range.from <= range.to);

export const createDashboardPeriodSelection = (
  referenceDate: Date = new Date(),
): DashboardPeriodSelection => {
  const date = toISODate(referenceDate);
  const { from, to } = computeDashboardMonthRange(date);
  return { mode: 'month', date, from, to };
};

const MODE_OPTIONS: Array<{ value: DashboardPeriodMode; label: string }> = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: 'month', label: 'Mês corrente' },
  { value: 'custom', label: 'Intervalo personalizado' },
];

interface DashboardPeriodSelectorProps {
  value: DashboardPeriodSelection;
  onChange: (next: DashboardPeriodSelection) => void;
  referenceDate?: Date;
}

export default function DashboardPeriodSelector({
  value,
  onChange,
  referenceDate,
}: DashboardPeriodSelectorProps) {
  const range = resolveDashboardRange(value);
  const invertedCustom = isDashboardRangeInverted(value);

  const handleModeChange = (mode: DashboardPeriodMode) => {
    if (mode === 'custom') {
      const current = resolveDashboardRange(value);
      onChange({
        ...value,
        mode,
        from: current.from,
        to: current.to,
      });
      return;
    }
    const today = toISODate(referenceDate ?? new Date());
    onChange({ ...value, mode, date: today });
  };

  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="group"
          aria-label="Período"
          className="flex flex-wrap gap-1 rounded-lg bg-muted p-1"
        >
          {MODE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={value.mode === option.value}
              onClick={() => handleModeChange(option.value)}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                value.mode === option.value
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        {value.mode === 'custom' ? (
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              De
              <input
                type="date"
                aria-label="De"
                value={value.from}
                onChange={(event) =>
                  onChange({ ...value, from: event.target.value })
                }
                className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Até
              <input
                type="date"
                aria-label="Até"
                value={value.to}
                onChange={(event) =>
                  onChange({ ...value, to: event.target.value })
                }
                className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
              />
            </label>
          </div>
        ) : null}
      </div>

      <p
        data-testid="dashboard-range-label"
        className="mt-3 whitespace-normal break-words text-sm font-medium text-foreground"
      >
        Período selecionado: {formatDateBR(range.from)} a{' '}
        {formatDateBR(range.to)}
      </p>
      {invertedCustom ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          A data inicial deve ser anterior ou igual à data final.
        </p>
      ) : null}
    </div>
  );
}
