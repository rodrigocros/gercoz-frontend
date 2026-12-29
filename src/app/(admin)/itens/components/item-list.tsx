'use client';
import Link from 'next/link';
import type { ItemView } from '@/types/item';
import { deriveItemKind, itemKindLabel, inventoryFrequencyLabel } from '@/types/item';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import TestRecordBadge from '@/components/test-record-badge';
import { formatBRL, formatQuantity } from '@/lib/number';

interface Props {
  items: ItemView[];
  onEdit: (item: ItemView) => void;
  onArchive: (item: ItemView) => void;
  archiveDisabled?: boolean;
}

const PERMISSION_BADGES: Array<{
  field: 'canPurchase' | 'canProduce' | 'canIngredient' | 'canSell';
  label: string;
}> = [
  { field: 'canPurchase', label: 'Comprado' },
  { field: 'canProduce', label: 'Produzido' },
  { field: 'canIngredient', label: 'Ingrediente' },
  { field: 'canSell', label: 'Vendido' },
];

const pendingIssues = (item: ItemView): string[] => {
  if (!item.isActive) return [];
  const issues: string[] = [];
  const stockable =
    item.canPurchase || item.canProduce || item.canIngredient || item.canSell;
  if (stockable && item.costPrice <= 0) issues.push('Sem custo');
  if (item.canSell && item.salePrice <= 0) issues.push('Sem preço');
  if (item.canSell && item.stock <= 0) issues.push('Sem estoque');
  if ((item.canPurchase || item.canIngredient) && item.minStock <= 0) {
    issues.push('Sem estoque mínimo');
  }
  return issues;
};

export default function ItemList({
  items,
  onEdit,
  onArchive,
  archiveDisabled = false,
}: Props) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Código</TableHead>
          <TableHead>Nome</TableHead>
          <TableHead>Categoria</TableHead>
          <TableHead>Classificação</TableHead>
          <TableHead>Permissões</TableHead>
          <TableHead>Unidade</TableHead>
          <TableHead>Saldo</TableHead>
          <TableHead>Mín.</TableHead>
          <TableHead>Custo médio</TableHead>
          <TableHead>Venda</TableHead>
          <TableHead>Setor</TableHead>
          <TableHead>Frequência</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Pendências</TableHead>
          <TableHead>Ações</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {items.map((item) => {
          const kind = item.kind ?? deriveItemKind(item);
          const issues = pendingIssues(item);
          return (
            <TableRow key={item.id}>
              <TableCell>{item.code || '—'}</TableCell>
              <TableCell className="font-medium">
                <span className="flex items-center gap-2">
                  {item.name}
                  <TestRecordBadge values={[item.name, item.code]} />
                </span>
              </TableCell>
              <TableCell>{item.categoryName || '—'}</TableCell>
              <TableCell>
                <Badge variant="outline">{itemKindLabel(kind)}</Badge>
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {PERMISSION_BADGES.filter((badge) => item[badge.field]).map(
                    (badge) => (
                      <Badge key={badge.field} variant="secondary">
                        {badge.label}
                      </Badge>
                    ),
                  )}
                </div>
              </TableCell>
              <TableCell>{item.unit}</TableCell>
              <TableCell>
                <span className="flex items-center gap-2">
                  {formatQuantity(item.stock, item.unit)}
                  {item.minStock > 0 && item.stock <= item.minStock && (
                    <Badge variant="destructive">Baixo</Badge>
                  )}
                </span>
              </TableCell>
              <TableCell>{formatQuantity(item.minStock, item.unit)}</TableCell>
              <TableCell>{formatBRL(item.costPrice)}</TableCell>
              <TableCell>{formatBRL(item.salePrice)}</TableCell>
              <TableCell>{item.storageSector || '—'}</TableCell>
              <TableCell>
                {inventoryFrequencyLabel(item.inventoryFrequency)}
              </TableCell>
              <TableCell>
                <Badge variant={item.isActive ? 'default' : 'secondary'}>
                  {item.isActive ? 'Ativo' : 'Inativo'}
                </Badge>
              </TableCell>
              <TableCell>
                {issues.length === 0 ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <div className="flex flex-wrap gap-1">
                    {issues.map((issue) => (
                      <Badge key={issue} variant="destructive">
                        {issue}
                      </Badge>
                    ))}
                  </div>
                )}
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEdit(item)}
                  >
                    Editar
                  </Button>
                  {item.canProduce && (
                    <Link
                      href={`/fichas?itemId=${item.id}`}
                      className="inline-flex h-7 items-center rounded-lg border border-border px-2.5 text-xs font-medium hover:bg-muted"
                    >
                      Ficha técnica
                    </Link>
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => onArchive(item)}
                    disabled={archiveDisabled}
                  >
                    Arquivar
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
