'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  useTechnicalSheetRevision,
  useUpdateRevision,
} from '@/hooks/use-technical-sheets';
import { useSheetTotals } from '@/hooks/use-sheet-totals';
import type { DraftState } from '@/lib/sheet-payload';
import { buildRevisionPayload, draftFromRevision } from '@/lib/sheet-payload';
import { extractApiError } from '@/lib/api-error';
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
import TotalsFooter from './totals-footer';

interface DraftEditorProps {
  sheetId: string;
  revisionId: string;
}

export default function DraftEditor({ sheetId, revisionId }: DraftEditorProps) {
  const router = useRouter();
  const { data: revision } = useTechnicalSheetRevision(sheetId, revisionId);
  const { mutateAsync: updateRevision, isPending } = useUpdateRevision();

  const [draft, setDraft] = useState<DraftState | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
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

  const payload = useMemo(
    () => (draft ? buildRevisionPayload(draft) : null),
    [draft],
  );

  const { totals, isCalculating, error: totalsError } = useSheetTotals(payload);

  const handleChange = (next: DraftState) => {
    setDraft(next);
    setSaved(false);
  };

  const handleSave = async () => {
    if (!draft) return;

    setSaveError(null);
    setSaved(false);

    try {
      await updateRevision({
        sheetId,
        revisionId,
        ...buildRevisionPayload(draft),
      });
      setSaved(true);
    } catch (error) {
      setSaveError(extractApiError(error));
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
      <header className="mb-4">
        <h1 className="text-2xl font-bold">
          Revisão {revision.revisionNumber} — rascunho
        </h1>
      </header>

      <Tabs defaultValue="formulacao" className="flex-1 gap-4">
        <TabsList>
          <TabsTrigger value="formulacao">Formulação</TabsTrigger>
          <TabsTrigger value="processo">Processo</TabsTrigger>
          <TabsTrigger value="rendimento">Rendimento</TabsTrigger>
          <TabsTrigger value="custos">Custos</TabsTrigger>
        </TabsList>

        <TabsContent value="formulacao" keepMounted>
          <FormulationTab draft={draft} onChange={handleChange} />
        </TabsContent>

        <TabsContent value="processo" keepMounted>
          <ProcessTab draft={draft} onChange={handleChange} />
        </TabsContent>

        <TabsContent value="rendimento" keepMounted>
          <YieldTab draft={draft} onChange={handleChange} />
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
            disabled={isPending}
          >
            Salvar rascunho
          </Button>
        </div>
      </footer>
    </div>
  );
}
