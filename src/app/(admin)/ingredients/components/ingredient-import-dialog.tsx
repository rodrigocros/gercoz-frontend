'use client';

import { useEffect, useRef, useState } from 'react';
import {
  useImportIngredients,
  usePreviewIngredientImport,
  type IngredientImportPreview,
  type IngredientImportResult,
  type IngredientImportStatus,
} from '@/hooks/use-ingredients';
import { extractApiError } from '@/lib/api-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface IngredientImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STATUS_LABELS: Record<IngredientImportStatus, string> = {
  NEW: 'Novo',
  EXISTING: 'Existente',
  DUPLICATE: 'Duplicado',
  INVALID: 'Inválido',
};

export default function IngredientImportDialog({
  open,
  onOpenChange,
}: IngredientImportDialogProps) {
  const previewMutation = usePreviewIngredientImport();
  const importMutation = useImportIngredients();

  const [csv, setCsv] = useState<string | null>(null);
  const [filename, setFilename] = useState<string | undefined>(undefined);
  const [preview, setPreview] = useState<IngredientImportPreview | null>(null);
  const [result, setResult] = useState<IngredientImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const reset = () => {
    setCsv(null);
    setFilename(undefined);
    setPreview(null);
    setResult(null);
    setError(null);
    setReading(false);
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useEffect(() => {
    if (!open) reset();
  }, [open]);

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setPreview(null);
    setResult(null);
    setReading(true);
    try {
      const content = await file.text();
      setCsv(content);
      setFilename(file.name);
      const data = await previewMutation.mutateAsync({
        csv: content,
        filename: file.name,
      });
      setPreview(data as IngredientImportPreview);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setReading(false);
    }
  };

  const handleImport = async () => {
    if (!csv || !preview || preview.newCount === 0) return;
    setError(null);
    setImporting(true);
    try {
      const data = await importMutation.mutateAsync({ csv, filename });
      setResult(data as IngredientImportResult);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    onOpenChange(false);
  };

  const busy = reading || importing;
  const newCount = preview?.newCount ?? 0;
  const importLabel = `Importar ${newCount} ${
    newCount === 1 ? 'insumo' : 'insumos'
  }`;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogTitle>Importar insumos via CSV</DialogTitle>

        {result ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-sm font-medium">
                {result.createdCount} insumos importados
              </p>
              <p className="text-sm text-muted-foreground">
                {result.skippedCount} ignorados
              </p>
            </div>
            <Button type="button" onClick={handleClose}>
              Fechar
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ingredient-import-file">Arquivo CSV</Label>
              <Input
                ref={fileInputRef}
                id="ingredient-import-file"
                aria-label="Arquivo CSV"
                type="file"
                accept=".csv,text/csv"
                disabled={busy}
                onChange={handleFileChange}
              />
            </div>

            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}

            {reading ? (
              <p className="text-sm text-muted-foreground">
                Lendo arquivo...
              </p>
            ) : null}

            {preview ? (
              <div className="space-y-4">
                <h3 className="text-base font-semibold">
                  Prévia da importação
                </h3>
                <div className="grid gap-2 text-sm sm:grid-cols-5">
                  <span>Total: {preview.totalRows} linhas</span>
                  <span>Novos: {preview.newCount}</span>
                  <span>Existentes: {preview.existingCount}</span>
                  <span>Duplicados: {preview.duplicateCount}</span>
                  <span>Inválidos: {preview.invalidCount}</span>
                </div>

                {preview.byCategory.length > 0 ? (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Categoria</TableHead>
                          <TableHead>Quantidade</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {preview.byCategory.map((entry) => (
                          <TableRow key={entry.category}>
                            <TableCell>{entry.category}</TableCell>
                            <TableCell>{entry.count}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : null}

                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Linha</TableHead>
                        <TableHead>Nome</TableHead>
                        <TableHead>Categoria</TableHead>
                        <TableHead>Unidade</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Erros</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {preview.rows.map((row, index) => (
                        <TableRow key={`${row.line}-${index}`}>
                          <TableCell>{row.line}</TableCell>
                          <TableCell>{row.name}</TableCell>
                          <TableCell>{row.category || '—'}</TableCell>
                          <TableCell>{row.unit || '—'}</TableCell>
                          <TableCell>{STATUS_LABELS[row.status]}</TableCell>
                          <TableCell>
                            {row.errors.length > 0
                              ? row.errors.join('; ')
                              : '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                <Button
                  type="button"
                  disabled={newCount === 0 || busy}
                  onClick={handleImport}
                >
                  {importing ? 'Importando...' : importLabel}
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
