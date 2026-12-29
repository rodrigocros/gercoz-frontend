'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  useTechnicalSheet,
  useTechnicalSheetRevision,
  useUpdateRevision,
} from '@/hooks/use-technical-sheets';
import { useSheetTotals } from '@/hooks/use-sheet-totals';
import { useCatalogFactors } from '@/hooks/use-yields';
import type { DraftState } from '@/lib/sheet-payload';
import { buildRevisionPayload, draftFromRevision, sheetFactorConflicts, sheetOutputConflicts } from '@/lib/sheet-payload';
import { extractApiError, extractFieldErrors } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import FormulationTab from './formulation-tab';
import ProcessTab from './process-tab';
import YieldTab from './yield-tab';
import CostsTab from './costs-tab';
import SheetOutputsEditor from '../../../../components/sheet-outputs-editor';
import TotalsFooter from './totals-footer';
import SheetHeader from '../../../../components/sheet-header';

interface DraftEditorProps {
  sheetId: string;
  revisionId: string;
}

export default function DraftEditor({ sheetId, revisionId }: DraftEditorProps) {
  const router = useRouter();
  const { data: sheet } = useTechnicalSheet(sheetId);
  const { data: revision } = useTechnicalSheetRevision(sheetId, revisionId);
  const { mutateAsync: updateRevision, isPending } = useUpdateRevision();

  const [draft, setDraft] = useState<DraftState | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [outputFieldErrors, setOutputFieldErrors] = useState<
    Record<string, string>
  >({});
  const [saved, setSaved] = useState(false);
  const hydratedRevisionId = useRef<string | null>(null);

  useEffect(() => {
    if (!revision || hydratedRevisionId.current === revision.id) return;

    hydratedRevisionId.current = revision.id;
    setDraft(draftFromRevision(revision));
  }, [revision]);

  useEffect(() => {
    if (revision && revision.status !== 'DRAFT') {
      router.replace(`/fichas/${sheetId}`);
    }
  }, [revision, router, sheetId]);

  const usedFactorIds = useMemo(
    () =>
      Array.from(
        new Set(
          (draft?.items ?? [])
            .map((item) => item.fcoFactorId)
            .filter((id): id is string => Boolean(id)),
        ),
      ).sort(),
    [draft],
  );

  const {
    data: factorsData,
    isLoading: factorsLoading,
    error: factorsError,
  } = useCatalogFactors(
    usedFactorIds.length > 0
      ? { ids: usedFactorIds.join(','), pageSize: Math.min(200, usedFactorIds.length) }
      : { ids: '' },
    { enabled: usedFactorIds.length > 0 },
  );
  const factors = useMemo(
    () => (Array.isArray(factorsData) ? factorsData : factorsData?.items ?? []),
    [factorsData],
  );

  const payload = useMemo(
    () => (draft ? buildRevisionPayload(draft) : null),
    [draft],
  );

  const conflicts = useMemo(
    () => (draft ? sheetFactorConflicts(draft, factors) : []),
    [draft, factors],
  );

  const outputConflicts = useMemo(
    () => (draft ? sheetOutputConflicts(draft) : []),
    [draft],
  );

  const { totals, isCalculating, error: totalsError } = useSheetTotals(payload);

  const handleChange = (next: DraftState) => {
    setDraft(next);
    setSaved(false);
    if (Object.keys(outputFieldErrors).length > 0) setOutputFieldErrors({});
  };

  const handleSave = async () => {
    if (!draft) return;

    setSaveError(null);
    setOutputFieldErrors({});
    setSaved(false);

    try {
      await updateRevision({
        sheetId,
        revisionId,
        ...buildRevisionPayload(draft),
      });
      setSaved(true);
    } catch (error) {
      const fieldErrors = extractFieldErrors(error);
      const entries = Object.entries(fieldErrors);
      const outputEntries = entries.filter(
        ([key]) =>
          key === 'allocationMethod' ||
          key === 'outputs' ||
          key.startsWith('outputs.'),
      );
      if (outputEntries.length > 0) {
        setOutputFieldErrors(Object.fromEntries(outputEntries));
      }
      const hasUnmapped = outputEntries.length < entries.length;
      if (entries.length === 0 || hasUnmapped) {
        setSaveError(extractApiError(error));
      }
    }
  };

  if (!revision || revision.status !== 'DRAFT') {
    return null;
  }

  if (!draft) {
    return <p className="p-6 text-muted-foreground">Carregando…</p>;
  }

  return (
    <div className="flex min-h-screen flex-col p-6">
      <SheetHeader
        code={sheet?.code ?? 'Ficha técnica'}
        name={sheet?.name ?? ''}
        sector={sheet?.sector}
        isActive={sheet?.isActive}
        status={revision.status}
        supersededAt={revision.supersededAt}
        revisionNumber={revision.revisionNumber}
      />

      <Tabs defaultValue="formulacao" className="flex-1 gap-4">
        <TabsList>
          <TabsTrigger value="formulacao">Formulação</TabsTrigger>
          <TabsTrigger value="processo">Processo</TabsTrigger>
          <TabsTrigger value="rendimento">Rendimento</TabsTrigger>
          <TabsTrigger value="saidas">Saídas</TabsTrigger>
          <TabsTrigger value="custos">Custos</TabsTrigger>
        </TabsList>

        <TabsContent value="formulacao" keepMounted>
          <FormulationTab
            draft={draft}
            onChange={handleChange}
            factors={factors}
            totals={totals}
          />
        </TabsContent>

        <TabsContent value="processo" keepMounted>
          <ProcessTab draft={draft} onChange={handleChange} />
        </TabsContent>

        <TabsContent value="rendimento" keepMounted>
          <YieldTab draft={draft} onChange={handleChange} totals={totals} />
        </TabsContent>

        <TabsContent value="saidas" keepMounted>
          <SheetOutputsEditor
            draft={draft}
            onChange={handleChange}
            fieldErrors={outputFieldErrors}
          />
        </TabsContent>

        <TabsContent value="custos" keepMounted>
          <CostsTab draft={draft} onChange={handleChange} totals={totals} />
        </TabsContent>
      </Tabs>

      <footer className="sticky bottom-0 mt-6 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
        <TotalsFooter
          totals={totals}
          isCalculating={isCalculating}
          error={totalsError}
        />

        <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
          {factorsLoading ? (
            <p className="text-sm text-muted-foreground">Carregando fatores…</p>
          ) : null}

          {factorsError ? (
            <p role="alert" className="text-sm text-destructive">
              Não foi possível carregar os fatores.
            </p>
          ) : null}

          {conflicts.map((conflict) => (
            <p
              key={`${conflict.row}-${conflict.field}`}
              role="alert"
              className="text-sm text-destructive"
            >
              {conflict.message}
            </p>
          ))}

          {outputConflicts.map((conflict) => (
            <p
              key={`output-${conflict.row ?? 'all'}-${conflict.message}`}
              role="alert"
              className="text-sm text-destructive"
            >
              {conflict.message}
            </p>
          ))}

          {saveError ? (
            <p role="alert" className="text-sm text-destructive">
              {saveError}
            </p>
          ) : null}

          {saved ? (
            <p className="text-sm text-green-600">Rascunho salvo</p>
          ) : null}

          <Button
            type="button"
            className="h-11"
            onClick={handleSave}
            disabled={
              isPending ||
              factorsLoading ||
              !!factorsError ||
              conflicts.length > 0 ||
              outputConflicts.length > 0
            }
          >
            Salvar rascunho
          </Button>
        </div>
      </footer>
    </div>
  );
}
