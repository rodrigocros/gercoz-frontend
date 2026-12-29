'use client';

import { Suspense, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  useCreateTechnicalSheet,
  useTechnicalSheet,
  useTechnicalSheetRevision,
} from '@/hooks/use-technical-sheets';
import type { CreateTechnicalSheetInput } from '@/hooks/use-technical-sheets';
import type { TechnicalSheetRevision } from '@/types/technical-sheet';
import { buildCopyPayload } from '@/lib/copy-sheet';
import { extractApiError } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import CopySourceNote from './components/copy-source-note';
import SheetHeader from '../components/sheet-header';

const latestApprovedRevision = (
  revisions: TechnicalSheetRevision[] | undefined,
): TechnicalSheetRevision | undefined =>
  revisions
    ?.filter((revision) => revision.status === 'APPROVED')
    .reduce<TechnicalSheetRevision | undefined>(
      (latest, revision) =>
        !latest || revision.revisionNumber > latest.revisionNumber
          ? revision
          : latest,
      undefined,
    );

function NovaFichaForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const copyId = searchParams.get('copiar') ?? '';

  const { data: sourceSheet } = useTechnicalSheet(copyId);
  const approvedRevision = latestApprovedRevision(sourceSheet?.revisions);
  const { data: sourceRevision } = useTechnicalSheetRevision(
    copyId,
    approvedRevision?.id ?? '',
  );

  const { mutateAsync, isPending } = useCreateTechnicalSheet();

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [commercialName, setCommercialName] = useState('');
  const [category, setCategory] = useState('');
  const [sector, setSector] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [prefilledFromCopy, setPrefilledFromCopy] = useState(false);

  useEffect(() => {
    if (!sourceSheet || !sourceRevision || prefilledFromCopy) return;

    const copy = buildCopyPayload(sourceSheet, sourceRevision);
    setCode(copy.code);
    setName(copy.name);
    setPrefilledFromCopy(true);
  }, [sourceSheet, sourceRevision, prefilledFromCopy]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (copyId && (!sourceSheet || !sourceRevision)) {
      setError('Aguarde o carregamento da ficha de origem.');
      return;
    }

    const revision =
      sourceSheet && sourceRevision
        ? buildCopyPayload(sourceSheet, sourceRevision).revision
        : { allocationMethod: 'WEIGHT_OR_QUANTITY' as const, outputs: [] };

    const payload: CreateTechnicalSheetInput = {
      code: code.trim(),
      name: name.trim(),
      revision,
    };

    const commercialNameValue = commercialName.trim();
    if (commercialNameValue) payload.commercialName = commercialNameValue;

    const categoryValue = category.trim();
    if (categoryValue) payload.category = categoryValue;

    const sectorValue = sector.trim();
    if (sectorValue) payload.sector = sectorValue;

    try {
      const created = await mutateAsync(payload);
      router.push(
        `/fichas/${created.id}/revisoes/${created.revisions[0].id}`,
      );
    } catch (err) {
      setError(extractApiError(err));
    }
  };

  return (
    <div className="p-6">
      <SheetHeader
        code={code.trim() || 'Nova ficha'}
        name={name.trim() || 'Ficha técnica'}
        sector={sector.trim() || null}
        badge={
          <Badge variant="outline">Cadastro</Badge>
        }
      />

      {sourceSheet && approvedRevision ? (
        <CopySourceNote
          sheetId={sourceSheet.id}
          code={sourceSheet.code}
          revisionNumber={approvedRevision.revisionNumber}
        />
      ) : null}

      <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
        <div className="space-y-2">
          <Label htmlFor="code">Código</Label>
          <Input
            id="code"
            className="h-11"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">Nome</Label>
          <Input
            id="name"
            className="h-11"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="commercial-name">Nome comercial</Label>
          <Input
            id="commercial-name"
            className="h-11"
            value={commercialName}
            onChange={(event) => setCommercialName(event.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="category">Categoria</Label>
          <Input
            id="category"
            className="h-11"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="sector">Setor</Label>
          <Input
            id="sector"
            className="h-11"
            value={sector}
            onChange={(event) => setSector(event.target.value)}
          />
        </div>

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="h-11" disabled={isPending}>
          Criar ficha
        </Button>
      </form>
    </div>
  );
}

export default function NovaFichaPage() {
  return (
    <Suspense fallback={<p className="p-6 text-gray-500">Carregando...</p>}>
      <NovaFichaForm />
    </Suspense>
  );
}
