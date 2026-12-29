'use client';
import { useState } from 'react';
import { useSuppliers, useDeleteSupplier } from '@/hooks/use-suppliers';
import type { Supplier, SupplierHomologationStatus } from '@/hooks/use-suppliers';
import { HOMOLOGATION_LABELS } from '@/lib/supplier-homologation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import SupplierForm from './components/supplier-form';
import TestRecordBadge from '@/components/test-record-badge';

const ALL_HOMOLOGATION = 'ALL';

const HOMOLOGATION_FILTER_ITEMS = [
  { value: ALL_HOMOLOGATION, label: 'Todas' },
  { value: 'PENDING', label: HOMOLOGATION_LABELS.PENDING },
  { value: 'APPROVED', label: HOMOLOGATION_LABELS.APPROVED },
  { value: 'BLOCKED', label: HOMOLOGATION_LABELS.BLOCKED },
];

export default function SuppliersPage() {
  const [search, setSearch] = useState('');
  const [homologationFilter, setHomologationFilter] = useState<
    SupplierHomologationStatus | ''
  >('');
  const { data: suppliers = [], isLoading } = useSuppliers(
    homologationFilter
      ? { homologationStatus: homologationFilter }
      : undefined,
  );
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const deleteSupplier = useDeleteSupplier();

  const filtered = suppliers.filter((s: Supplier) =>
    s.name.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">Fornecedores</h1>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-52 space-y-1">
            <Label htmlFor="homologation-filter">
              Filtrar por homologação
            </Label>
            <Select
              items={HOMOLOGATION_FILTER_ITEMS}
              value={homologationFilter || ALL_HOMOLOGATION}
              onValueChange={(value) =>
                setHomologationFilter(
                  value === ALL_HOMOLOGATION
                    ? ''
                    : ((value as SupplierHomologationStatus) ?? ''),
                )
              }
            >
              <SelectTrigger
                id="homologation-filter"
                aria-label="Filtrar por homologação"
                className="h-11 w-full"
              >
                <SelectValue placeholder="Todas" />
              </SelectTrigger>
              <SelectContent>
                {HOMOLOGATION_FILTER_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Input
            placeholder="Buscar..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-48"
          />
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Novo Fornecedor
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-gray-500">Carregando...</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Contato</TableHead>
              <TableHead>Telefone</TableHead>
              <TableHead>Cidade/UF</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Homologação</TableHead>
              <TableHead>Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((sup: Supplier) => (
              <TableRow key={sup.id}>
                <TableCell className="font-medium">
                  <span className="flex items-center gap-2">
                    {sup.name}
                    <TestRecordBadge values={[sup.name]} />
                  </span>
                </TableCell>
                <TableCell>{sup.contactName || '—'}</TableCell>
                <TableCell>{sup.phone || '—'}</TableCell>
                <TableCell>{`${sup.city ?? '—'}/${sup.state ?? '—'}`}</TableCell>
                <TableCell>
                  <Badge variant={sup.isActive ? 'default' : 'secondary'}>
                    {sup.isActive ? 'Ativo' : 'Inativo'}
                  </Badge>
                </TableCell>
                <TableCell>
                  {(() => {
                    const status = sup.homologationStatus ?? 'APPROVED';
                    return (
                      <Badge
                        variant={
                          status === 'APPROVED'
                            ? 'default'
                            : status === 'BLOCKED'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {HOMOLOGATION_LABELS[status]}
                      </Badge>
                    );
                  })()}
                </TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditing(sup);
                        setFormOpen(true);
                      }}
                    >
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => deleteSupplier.mutate(sup.id)}
                    >
                      Desativar
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <SupplierForm supplier={editing} onSuccess={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
