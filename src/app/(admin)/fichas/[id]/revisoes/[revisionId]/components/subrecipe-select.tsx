'use client';

import { useEffect, useState } from 'react';
import {
  useTechnicalSheetRevisions,
  useTechnicalSheets,
} from '@/hooks/use-technical-sheets';
import type {
  TechnicalSheet,
  TechnicalSheetRevision,
} from '@/types/technical-sheet';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface SubrecipeSelectProps {
  value: string | null;
  onChange: (revisionId: string | null) => void;
  initialSheetId?: string | null;
}

const revisionLabel = (revision: TechnicalSheetRevision): string =>
  revision.supersededAt
    ? `v${revision.revisionNumber} (substituída)`
    : `v${revision.revisionNumber}`;

export function SubrecipeSelect({
  value,
  onChange,
  initialSheetId = null,
}: SubrecipeSelectProps) {
  const [sheetId, setSheetId] = useState<string | null>(initialSheetId);
  const { data: sheets } = useTechnicalSheets({ isActive: true });
  const { data: revisions } = useTechnicalSheetRevisions(sheetId ?? '');

  const activeSheets = (sheets ?? []) as TechnicalSheet[];
  const approvedRevisions = ((revisions ?? []) as TechnicalSheetRevision[]).filter(
    (revision) => revision.status === 'APPROVED',
  );
  const hasChosenSheet = sheetId !== null;
  const revisionsLoaded = revisions !== undefined;
  const hasApprovedRevision = approvedRevisions.length > 0;

  const sheetItems = activeSheets.map((sheet) => ({
    value: sheet.id,
    label: `${sheet.code} — ${sheet.name}`,
  }));
  const revisionItems = approvedRevisions.map((revision) => ({
    value: revision.id,
    label: revisionLabel(revision),
  }));

  useEffect(() => {
    setSheetId(initialSheetId);
  }, [initialSheetId]);

  const handleSheetChange = (nextSheetId: string | null) => {
    setSheetId(nextSheetId);
    onChange(null);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <span className="text-sm font-medium">Subreceita</span>
        <Select
          value={sheetId}
          items={sheetItems}
          onValueChange={handleSheetChange}
        >
          <SelectTrigger
            aria-label="Ficha da subreceita"
            className="h-11 w-full"
          >
            <SelectValue placeholder="Selecione a ficha" />
          </SelectTrigger>
          <SelectContent>
            {activeSheets.map((sheet) => (
              <SelectItem key={sheet.id} value={sheet.id}>
                {`${sheet.code} — ${sheet.name}`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {hasChosenSheet && revisionsLoaded && !hasApprovedRevision ? (
        <p className="text-sm text-muted-foreground">Nenhuma revisão aprovada</p>
      ) : null}

      {hasChosenSheet && hasApprovedRevision ? (
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Revisão</span>
          <Select
            value={value}
            items={revisionItems}
            onValueChange={(next) => onChange(next as string)}
          >
            <SelectTrigger
              aria-label="Revisão da subreceita"
              className="h-11 w-full"
            >
              <SelectValue placeholder="Selecione a revisão" />
            </SelectTrigger>
            <SelectContent>
              {approvedRevisions.map((revision) => (
                <SelectItem key={revision.id} value={revision.id}>
                  {revisionLabel(revision)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}
    </div>
  );
}

export default SubrecipeSelect;
