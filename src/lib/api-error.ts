const FALLBACK_MESSAGE = 'Não foi possível concluir a operação';

export const extractApiError = (error: unknown): string => {
  const message = (
    error as { response?: { data?: { message?: unknown } } } | null | undefined
  )?.response?.data?.message;

  if (typeof message === 'string' && message.length > 0) return message;
  if (Array.isArray(message) && message.length > 0) return message.join(', ');

  return FALLBACK_MESSAGE;
};

export const isConflictError = (error: unknown): boolean =>
  (error as { response?: { status?: number } }).response?.status === 409;
