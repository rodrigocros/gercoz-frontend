'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/auth-context';
import {
  TEST_CLEANUP_TYPES,
  totalCleanupCount,
  useArchiveTestRecords,
  useTestCleanupPreview,
} from '@/hooks/use-test-cleanup';
import type { TestCleanupArchiveResult } from '@/hooks/use-test-cleanup';
import { extractApiError } from '@/lib/api-error';
import { formatDateTime } from '@/lib/datetime';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const validatePrefix = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return 'Informe o prefixo dos registros de teste';
  if (!trimmed.toUpperCase().startsWith('TESTE')) {
    return 'O prefixo precisa começar com TESTE para evitar arquivamento acidental';
  }
  return null;
};

export default function LimpezaDeTestesPage() {
  const { user } = useAuth();
  const [prefixInput, setPrefixInput] = useState('');
  const [activePrefix, setActivePrefix] = useState('');
  const [prefixError, setPrefixError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [result, setResult] = useState<TestCleanupArchiveResult | null>(null);

  const preview = useTestCleanupPreview(activePrefix);
  const archive = useArchiveTestRecords();

  const handlePreview = () => {
    const validation = validatePrefix(prefixInput);
    setPrefixError(validation);
    setResult(null);
    if (validation) return;
    setActivePrefix(prefixInput.trim());
  };

  const handleArchive = async () => {
    setArchiveError(null);
    try {
      const archived = await archive.mutateAsync(activePrefix);
      setResult(archived);
      setConfirmOpen(false);
      setActivePrefix('');
      setPrefixInput('');
    } catch (error) {
      setArchiveError(extractApiError(error));
    }
  };

  if (user && user.role !== 'ADMIN') {
    return (
      <div className="space-y-4 p-6">
        <h1 className="text-2xl font-bold">Limpeza de testes</h1>
        <p role="alert" className="text-sm text-destructive">
          Acesso restrito a administradores.
        </p>
      </div>
    );
  }

  const previewData = preview.data;
  const total = previewData ? totalCleanupCount(previewData.counts) : 0;

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Limpeza de testes</h1>
          <p className="text-sm text-muted-foreground">
            Arquiva em lote os registros identificados pelo prefixo TESTE. Os
            dados saem das listas e relatórios, mas permanecem no banco para
            auditoria.
          </p>
        </div>
        <Link
          href="/modulos"
          className="inline-flex h-11 items-center rounded-md border border-input px-4 text-sm font-medium hover:bg-accent"
        >
          Voltar aos módulos
        </Link>
      </div>

      <section className="space-y-3 rounded-lg border border-border p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1 space-y-2">
            <Label htmlFor="cleanup-prefix">Prefixo dos registros de teste</Label>
            <Input
              id="cleanup-prefix"
              className="h-11"
              placeholder="Ex.: TESTE_PIZZA"
              value={prefixInput}
              aria-invalid={!!prefixError}
              onChange={(event) => {
                setPrefixInput(event.target.value);
                if (prefixError) setPrefixError(null);
              }}
            />
            {prefixError ? (
              <p role="alert" className="text-sm text-destructive">
                {prefixError}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                O prefixo precisa começar com TESTE.
              </p>
            )}
          </div>
          <Button className="h-11" onClick={handlePreview}>
            Pré-visualizar
          </Button>
        </div>
      </section>

      {activePrefix ? (
        <section className="space-y-4 rounded-lg border border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">
                Prévia — prefixo {previewData?.prefix ?? activePrefix}
              </h2>
              {previewData ? (
                <p className="text-sm text-muted-foreground">
                  {total} registro(s) encontrado(s) para arquivamento.
                </p>
              ) : null}
            </div>
            <Button
              variant="destructive"
              className="h-11"
              disabled={!previewData || total === 0 || preview.isFetching}
              onClick={() => {
                setArchiveError(null);
                setConfirmOpen(true);
              }}
            >
              Arquivar registros
            </Button>
          </div>

          {preview.isLoading || preview.isFetching ? (
            <p className="text-sm text-muted-foreground">Carregando...</p>
          ) : preview.error ? (
            <p role="alert" className="text-sm text-destructive">
              {extractApiError(preview.error)}
            </p>
          ) : previewData ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Quantidade</TableHead>
                    <TableHead>Exemplos</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {TEST_CLEANUP_TYPES.map((type) => {
                    const samples = previewData.samples[type.key] ?? [];
                    return (
                      <TableRow key={type.key}>
                        <TableCell className="font-medium">
                          {type.label}
                        </TableCell>
                        <TableCell>{previewData.counts[type.key]}</TableCell>
                        <TableCell>
                          {samples.length > 0 ? samples.join(' · ') : '—'}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : null}
        </section>
      ) : null}

      {result ? (
        <section
          role="status"
          className="space-y-2 rounded-lg border border-border p-4"
        >
          <h2 className="text-lg font-semibold">
            Registros arquivados — {result.prefix}
          </h2>
          <p className="text-sm text-muted-foreground">
            Arquivado em {formatDateTime(result.archivedAt)}.
          </p>
          <ul className="space-y-1 text-sm">
            {TEST_CLEANUP_TYPES.map((type) => (
              <li key={type.key}>
                {type.label}: {result.counts[type.key]}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ConfirmDialog
        open={confirmOpen}
        title="Arquivar registros de teste?"
        description={`Os registros com prefixo ${activePrefix} deixarão de aparecer em listas e relatórios. O histórico é preservado para auditoria e a ação fica registrada no log.`}
        confirmLabel="Arquivar"
        error={archiveError ?? undefined}
        confirmDisabled={archive.isPending}
        onConfirm={handleArchive}
        onOpenChange={(open) => {
          setConfirmOpen(open);
          if (!open) setArchiveError(null);
        }}
      />
    </div>
  );
}
