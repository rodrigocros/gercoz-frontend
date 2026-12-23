const FALLBACK_MESSAGE = 'Não foi possível concluir a operação';

export const extractApiError = (error: unknown): string => {
  const message = (
    error as { response?: { data?: { message?: unknown } } } | null | undefined
  )?.response?.data?.message;

  if (typeof message === 'string' && message.length > 0) return message;
  if (Array.isArray(message) && message.length > 0) return message.join(', ');

  return FALLBACK_MESSAGE;
};

/** Erros de validação por campo devolvidos pelo backend (`fieldErrors`). */
export const extractFieldErrors = (
  error: unknown,
): Record<string, string> => {
  const fieldErrors = (
    error as
      | { response?: { data?: { fieldErrors?: unknown } } }
      | null
      | undefined
  )?.response?.data?.fieldErrors;

  if (
    !fieldErrors ||
    typeof fieldErrors !== 'object' ||
    Array.isArray(fieldErrors)
  ) {
    return {};
  }

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(
    fieldErrors as Record<string, unknown>,
  )) {
    if (typeof value === 'string' && value.length > 0) {
      result[key] = value;
    }
  }
  return result;
};

export const isConflictError = (error: unknown): boolean =>
  (error as { response?: { status?: number } }).response?.status === 409;
