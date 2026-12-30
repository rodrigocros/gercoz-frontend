'use client';

import { cn } from '@/lib/utils';
import { formatDateBR } from '../format';

export type CmvViewMode = 'daily' | 'weekly' | 'monthly' | 'custom';

export interface CmvPeriodSelection {
  mode: CmvViewMode;
  date: string;
  month: string;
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
  return Number.isNaN(date.getTime()) ? null : date;
};

const addUTCDays = (date: Date, days: number): Date =>
  new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + days,
    ),
  );

export const computeWeekRange = (
  dateValue: string,
): { from: string; to: string } => {
  const date = parseISODate(dateValue);
  if (!date) {
    const today = toISODate(new Date());
    return { from: today, to: today };
  }
  const dayOfWeek = date.getUTCDay();
  const diffToMonday = (dayOfWeek + 6) % 7;
  const monday = addUTCDays(date, -diffToMonday);
  const sunday = addUTCDays(monday, 6);
  return {
    from: monday.toISOString().slice(0, 10),
    to: sunday.toISOString().slice(0, 10),
  };
};

export const computeMonthRange = (
  monthValue: string,
): { from: string; to: string } => {
  const match = /^(\d{4})-(\d{2})$/.exec(monthValue);
  if (!match) {
    const today = new Date();
    const from = new Date(today.getFullYear(), today.getMonth(), 1);
    const to = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    return { from: toISODate(from), to: toISODate(to) };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const from = new Date(Date.UTC(year, month - 1, 1));
  const to = new Date(Date.UTC(year, month, 0));
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
};

export const resolveCmvRange = (
  selection: CmvPeriodSelection,
): { from: string; to: string } => {
  switch (selection.mode) {
    case 'daily':
      return { from: selection.date, to: selection.date };
    case 'weekly':
      return computeWeekRange(selection.date);
    case 'monthly':
      return computeMonthRange(selection.month);
    case 'custom':
    default:
      return { from: selection.from, to: selection.to };
  }
};

export const createDefaultSelection = (
  referenceDate: Date = new Date(),
): CmvPeriodSelection => {
  const date = toISODate(referenceDate);
  const month = date.slice(0, 7);
  const { from, to } = computeMonthRange(month);
  return { mode: 'monthly', date, month, from, to };
};

const MODE_OPTIONS: Array<{ value: CmvViewMode; label: string }> = [
  { value: 'daily', label: 'Diário' },
  { value: 'weekly', label: 'Semanal' },
  { value: 'monthly', label: 'Mensal' },
  { value: 'custom', label: 'Intervalo personalizado' },
];

interface PeriodSelectorProps {
  value: CmvPeriodSelection;
  onChange: (next: CmvPeriodSelection) => void;
}

export default function PeriodSelector({
  value,
  onChange,
}: PeriodSelectorProps) {
  const range = resolveCmvRange(value);
  const invertedCustom =
    value.mode === 'custom' &&
    Boolean(range.from && range.to) &&
    range.from > range.to;

  const handleModeChange = (mode: CmvViewMode) => {
    const current = resolveCmvRange(value);
    const next: CmvPeriodSelection = { ...value, mode };
    if (mode === 'daily' || mode === 'weekly') {
      if (current.from) next.date = current.from;
    } else if (mode === 'monthly') {
      if (current.from) next.month = current.from.slice(0, 7);
    } else if (mode === 'custom') {
      if (current.from) next.from = current.from;
      if (current.to) next.to = current.to;
    }
    onChange(next);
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

        <div className="flex flex-wrap items-end gap-3">
          {value.mode === 'daily' ? (
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Data
              <input
                type="date"
                aria-label="Data"
                value={value.date}
                onChange={(event) =>
                  onChange({ ...value, date: event.target.value })
                }
                className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
              />
            </label>
          ) : null}

          {value.mode === 'weekly' ? (
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Data de referência
              <input
                type="date"
                aria-label="Data de referência"
                value={value.date}
                onChange={(event) =>
                  onChange({ ...value, date: event.target.value })
                }
                className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
              />
            </label>
          ) : null}

          {value.mode === 'monthly' ? (
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Mês
              <input
                type="month"
                aria-label="Mês"
                value={value.month}
                onChange={(event) =>
                  onChange({ ...value, month: event.target.value })
                }
                className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
              />
            </label>
          ) : null}

          {value.mode === 'custom' ? (
            <>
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
            </>
          ) : null}
        </div>
      </div>

      <p
        data-testid="cmv-range-label"
        className="mt-3 text-sm font-medium text-foreground"
      >
        Período selecionado: {formatDateBR(range.from)} a {formatDateBR(range.to)}
      </p>
      {invertedCustom ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          A data inicial deve ser anterior ou igual à data final.
        </p>
      ) : null}
    </div>
  );
}
