'use client';
import { useState } from 'react';
import { useSuppliers, useDeleteSupplier } from '@/hooks/use-suppliers';
import type { Supplier } from '@/hooks/use-suppliers';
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
import { Dialog, DialogContent } from '@/components/ui/dialog';
import SupplierForm from './components/supplier-form';
import TestRecordBadge from '@/components/test-record-badge';

export default function SuppliersPage() {
  const [search, setSearch] = useState('');
  const { data: suppliers = [], isLoading } = useSuppliers();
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
        <div className="flex gap-3">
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
        <DialogContent className="max-w-lg">
          <SupplierForm supplier={editing} onSuccess={() => setFormOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
