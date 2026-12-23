const pad = (value: number): string => String(value).padStart(2, '0');

/** Data local de hoje no formato `yyyy-MM-dd` para inputs type="date". */
export const todayLocalISO = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};
