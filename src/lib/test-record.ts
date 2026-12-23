/** Registros de teste são identificados por nomes/códigos com prefixo TESTE. */
export const isTestRecord = (
  ...values: Array<string | null | undefined>
): boolean =>
  values.some(
    (value) =>
      typeof value === 'string' &&
      value.trim().toUpperCase().startsWith('TESTE'),
  );
