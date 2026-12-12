import {
  dateInputToEndOfDayIso,
  dateInputToStartOfDayIso,
  dateTimeLocalToIso,
  formatDate,
  formatDateTime,
  isoToDateInput,
  isoToDateTimeLocal,
} from './datetime';

describe('datetime', () => {
  it('faz round-trip de dateInput para ISO e de volta', () => {
    expect(isoToDateInput(dateInputToStartOfDayIso('2026-12-12')!)).toBe(
      '2026-12-12',
    );
    expect(isoToDateInput(dateInputToEndOfDayIso('2026-12-12')!)).toBe(
      '2026-12-12',
    );
  });

  it('retorna undefined para entrada de data vazia', () => {
    expect(dateInputToStartOfDayIso(undefined)).toBeUndefined();
    expect(dateInputToEndOfDayIso(undefined)).toBeUndefined();
    expect(dateInputToStartOfDayIso('')).toBeUndefined();
    expect(dateInputToEndOfDayIso('')).toBeUndefined();
  });

  it('faz round-trip de dateTimeLocal', () => {
    expect(isoToDateTimeLocal(dateTimeLocalToIso('2026-12-12T14:30'))).toBe(
      '2026-12-12T14:30',
    );
  });

  it('retorna string vazia para ISO nulo nas conversões inversas', () => {
    expect(isoToDateInput(null)).toBe('');
    expect(isoToDateTimeLocal(null)).toBe('');
  });

  it('formata datas com dd/MM/yyyy e dd/MM/yyyy HH:mm', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate(dateInputToStartOfDayIso('2026-12-12')!)).toBe(
      '12/12/2026',
    );
    expect(formatDateTime(dateTimeLocalToIso('2026-12-12T14:30'))).toBe(
      '12/12/2026 14:30',
    );
  });
});
