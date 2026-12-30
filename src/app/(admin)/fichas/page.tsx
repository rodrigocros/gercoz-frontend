'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import {
  useDeactivateTechnicalSheet,
  useTechnicalSheetDetails,
  useTechnicalSheets,
} from '@/hooks/use-technical-sheets';
import type {
  TechnicalSheet,
  TechnicalSheetDetail,
  TechnicalSheetRevision,
} from '@/types/technical-sheet';
import { revisionStatusLabel, revisionStatusVariant } from '@/lib/sheet-status';
import { extractApiError } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ConfirmDialog } from '@/components/confirm-dialog';
import TestRecordBadge from '@/components/test-record-badge';

const formatApprovedAt = (sheet: TechnicalSheet) =>
  sheet.latestRevision?.approvedAt
    ? format(new Date(sheet.latestRevision.approvedAt), 'dd/MM/yyyy')
    : '—';

const revisionUsesItem = (
  revision: TechnicalSheetRevision | null | undefined,
  itemId: string,
): boolean => {
  if (!revision) return false;
  const usesItem = (revision.items ?? []).some(
    (item) => item.itemId === itemId || item.ingredientId === itemId,
  );
  if (usesItem) return true;
  return (revision.outputs ?? []).some((output) => output.itemId === itemId);
};

const sheetMatchesItem = (
  sheet: TechnicalSheet,
  detail: TechnicalSheetDetail | undefined,
  itemId: string,
): boolean => {
  if (detail) {
    return detail.revisions.some((revision) =>
      revisionUsesItem(revision, itemId),
    );
  }
  return revisionUsesItem(sheet.latestRevision, itemId);
};

function FichasContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const itemId = searchParams.get('itemId') ?? '';
  const [search, setSearch] = useState('');
  const [mostrarInativas, setMostrarInativas] = useState(false);
  const [sheetToDeactivate, setSheetToDeactivate] =
    useState<TechnicalSheet | null>(null);
  const [deactivateError, setDeactivateError] = useState<string | null>(null);

  const { data: sheets = [], isLoading } = useTechnicalSheets({
    isActive: mostrarInativas ? undefined : true,
  });
  const sheetIds = itemId ? sheets.map((sheet) => sheet.id) : [];
  const detailQueries = useTechnicalSheetDetails(sheetIds) ?? [];
  const detailsLoading =
    !!itemId && detailQueries.some((query) => query?.isLoading);
  const deactivate = useDeactivateTechnicalSheet();

  const detailsById = new Map<string, TechnicalSheetDetail>();
  sheetIds.forEach((id, index) => {
    const detail = detailQueries[index]?.data;
    if (detail) detailsById.set(id, detail);
  });

  const term = search.trim().toLowerCase();
  const filtered = sheets.filter((sheet) => {
    if (
      itemId &&
      !sheetMatchesItem(sheet, detailsById.get(sheet.id), itemId)
    ) {
      return false;
    }
    return (
      sheet.code.toLowerCase().includes(term) ||
      sheet.name.toLowerCase().includes(term)
    );
  });

  const emptyMessage = itemId
    ? term
      ? 'Nenhuma ficha encontrada.'
      : 'Nenhuma ficha técnica encontrada para este item.'
    : 'Nenhuma ficha encontrada.';

  return (
    <div className="p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Fichas Técnicas</h1>
        <Button className="h-11" onClick={() => router.push('/fichas/nova')}>
          Nova ficha
        </Button>
      </div>

      {itemId && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          <p>Exibindo fichas técnicas vinculadas ao item selecionado.</p>
          <Button
            variant="outline"
            className="h-9"
            onClick={() => router.push('/fichas')}
          >
            Limpar filtro
          </Button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <Input
          placeholder="Buscar por nome ou código"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-11 w-64"
          aria-label="Buscar por nome ou código"
        />
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={mostrarInativas}
            onChange={(e) => setMostrarInativas(e.target.checked)}
            className="h-5 w-5 cursor-pointer"
          />
          Mostrar inativas
        </label>
      </div>

      {isLoading || detailsLoading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>Setor</TableHead>
              <TableHead>Revisão</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Aprovada em</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-muted-foreground">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((sheet) => {
                const revision = sheet.latestRevision;
                return (
                  <TableRow key={sheet.id}>
                    <TableCell className="font-medium">
                      <span className="flex items-center gap-2">
                        {sheet.code}
                        <TestRecordBadge values={[sheet.code, sheet.name]} />
                      </span>
                    </TableCell>
                    <TableCell>{sheet.name}</TableCell>
                    <TableCell>{sheet.sector ?? '—'}</TableCell>
                    <TableCell>
                      {revision ? `v${revision.revisionNumber}` : 'Sem revisão'}
                    </TableCell>
                    <TableCell>
                      {revision ? (
                        <Badge
                          variant={revisionStatusVariant(
                            revision.status,
                            revision.supersededAt,
                          )}
                        >
                          {revisionStatusLabel(
                            revision.status,
                            revision.supersededAt,
                          )}
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>{formatApprovedAt(sheet)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-11"
                          onClick={() => router.push(`/fichas/${sheet.id}`)}
                        >
                          Abrir
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-11"
                          onClick={() =>
                            router.push(`/fichas/nova?copiar=${sheet.id}`)
                          }
                        >
                          Duplicar
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-11"
                          onClick={() => {
                            setDeactivateError(null);
                            setSheetToDeactivate(sheet);
                          }}
                        >
                          Desativar
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      )}

      <ConfirmDialog
        open={!!sheetToDeactivate}
        title="Desativar ficha?"
        description={
          sheetToDeactivate
            ? `A ficha ${sheetToDeactivate.code} — ${sheetToDeactivate.name} deixará de aparecer na lista padrão.`
            : ''
        }
        confirmLabel="Confirmar"
        error={deactivateError ?? undefined}
        onConfirm={() => {
          if (!sheetToDeactivate) return;
          deactivate.mutate(sheetToDeactivate.id, {
            onSuccess: () => setSheetToDeactivate(null),
            onError: (error) => setDeactivateError(extractApiError(error)),
          });
        }}
        onOpenChange={(open) => {
          if (!open) {
            setSheetToDeactivate(null);
            setDeactivateError(null);
          }
        }}
      />
    </div>
  );
}

export default function FichasPage() {
  return (
    <Suspense fallback={<p className="p-6 text-gray-500">Carregando...</p>}>
      <FichasContent />
    </Suspense>
  );
}
