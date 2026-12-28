import type {
  SupplierHomologationStatus,
  TaxRegime,
} from '@/hooks/use-suppliers';

export const HOMOLOGATION_LABELS: Record<SupplierHomologationStatus, string> = {
  PENDING: 'Em análise',
  APPROVED: 'Homologado',
  BLOCKED: 'Bloqueado',
};

export const TAX_REGIME_LABELS: Record<TaxRegime, string> = {
  MEI: 'MEI',
  SIMPLES_NACIONAL: 'Simples Nacional',
  LUCRO_PRESUMIDO: 'Lucro Presumido',
  LUCRO_REAL: 'Lucro Real',
  OUTRO: 'Outro',
};

export const isLicenseExpired = (
  expiresAt: string | null | undefined,
  todayISO: string,
): boolean => {
  if (!expiresAt) return false;
  return expiresAt.slice(0, 10) < todayISO;
};
