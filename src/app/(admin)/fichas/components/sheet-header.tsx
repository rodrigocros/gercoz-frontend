'use client';

import type { ReactNode } from 'react';
import type { RevisionStatus } from '@/types/technical-sheet';
import { revisionStatusLabel, revisionStatusVariant } from '@/lib/sheet-status';
import { Badge } from '@/components/ui/badge';

interface SheetHeaderProps {
  code: string;
  name: string;
  sector?: string | null;
  isActive?: boolean;
  status?: RevisionStatus;
  supersededAt?: string | null;
  revisionNumber?: number;
  badge?: ReactNode;
}

export default function SheetHeader({
  code,
  name,
  sector,
  isActive,
  status,
  supersededAt = null,
  revisionNumber,
  badge,
}: SheetHeaderProps) {
  return (
    <header className="mb-4 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">{code}</h1>
        {isActive !== undefined ? (
          <Badge variant={isActive ? 'default' : 'outline'}>
            {isActive ? 'Ativa' : 'Inativa'}
          </Badge>
        ) : null}
        {revisionNumber !== undefined ? (
          <Badge variant="outline">Revisão {revisionNumber}</Badge>
        ) : null}
        {status ? (
          <Badge variant={revisionStatusVariant(status, supersededAt)}>
            {revisionStatusLabel(status, supersededAt)}
          </Badge>
        ) : null}
        {badge}
      </div>
      <p className="text-lg">{name}</p>
      <p className="text-sm text-muted-foreground">
        Setor: {sector ?? '—'}
      </p>
    </header>
  );
}
