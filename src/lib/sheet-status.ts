import type { RevisionStatus } from '@/types/technical-sheet';

export type RevisionStatusVariant = 'default' | 'secondary' | 'outline';

export const revisionStatusLabel = (
  status: RevisionStatus,
  supersededAt: string | null,
): string => {
  switch (status) {
    case 'DRAFT':
      return 'Rascunho';
    case 'IN_REVIEW':
      return 'Em revisão';
    case 'APPROVED':
      return supersededAt ? 'Substituída' : 'Aprovada';
    case 'ARCHIVED':
      return 'Arquivada';
  }
};

export const revisionStatusVariant = (
  status: RevisionStatus,
  supersededAt: string | null,
): RevisionStatusVariant => {
  if (status === 'APPROVED') {
    return supersededAt ? 'outline' : 'default';
  }
  if (status === 'ARCHIVED') {
    return 'outline';
  }
  return 'secondary';
};
