import { format } from 'date-fns';

const pad = (n: number): string => String(n).padStart(2, '0');

/** `2026-12-12` → ISO do início do dia local. */
export const dateInputToStartOfDayIso = (value?: string): string | undefined => {
  if (!value) return undefined;
  return new Date(`${value}T00:00:00`).toISOString();
};

/** `2026-12-12` → ISO do fim do dia local. */
export const dateInputToEndOfDayIso = (value?: string): string | undefined => {
  if (!value) return undefined;
  return new Date(`${value}T23:59:59.999`).toISOString();
};

/** `yyyy-MM-ddTHH:mm` local → ISO. */
export const dateTimeLocalToIso = (value: string): string =>
  new Date(value).toISOString();

/** ISO → `yyyy-MM-dd` local (sem `toISOString()`, que deslocaria o dia). */
export const isoToDateInput = (value: string | null): string => {
  if (!value) return '';
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** ISO → `yyyy-MM-ddTHH:mm` local. */
export const isoToDateTimeLocal = (value: string | null): string => {
  if (!value) return '';
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
};

export const formatDate = (iso: string | null): string =>
  iso ? format(new Date(iso), 'dd/MM/yyyy') : '—';

export const formatDateTime = (iso: string | null): string =>
  iso ? format(new Date(iso), 'dd/MM/yyyy HH:mm') : '—';
