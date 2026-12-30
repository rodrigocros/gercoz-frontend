export const formatDateBR = (value: string | null | undefined): string => {
  if (!value) return '—';
  const datePart = value.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return value;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
};

export const formatDateTimeBR = (value: string | null | undefined): string => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
};

export const formatMonthLabel = (month: string): string => {
  const [year, monthNumber] = month.split('-');
  if (!year || !monthNumber) return month;
  return `${monthNumber}/${year}`;
};
