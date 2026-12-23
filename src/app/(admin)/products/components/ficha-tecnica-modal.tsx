'use client';
import { useFichaTecnica } from '@/hooks/use-products';
import {
  Dialog,
  DialogContent,
  DialogHeader,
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
import { Badge } from '@/components/ui/badge';
import { formatBRL, formatNumber, formatPercent } from '@/lib/number';

interface Props {
  productId: string | null;
  onClose: () => void;
}

export default function FichaTecnicaModal({ productId, onClose }: Props) {
  const { data, isLoading } = useFichaTecnica(productId ?? '');

  const marginPct = data
    ? ((data.salePrice - data.totalCost) / data.salePrice) * 100
    : 0;
  const roi = data && data.totalCost > 0
    ? ((data.salePrice - data.totalCost) / data.totalCost) * 100
    : 0;

  return (
    <Dialog open={!!productId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ficha Tecnica -- {data?.productName}</DialogTitle>
        </DialogHeader>

        {isLoading && <p className="text-gray-500">Carregando...</p>}

        {data && (
          <div className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Insumo</TableHead>
                  <TableHead>Quantidade</TableHead>
                  <TableHead>Unidade</TableHead>
                  <TableHead>Custo Unit.</TableHead>
                  <TableHead>Custo Parcial</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items?.map(
                  (item: {
                    ingredientName: string;
                    quantity: number;
                    unit: string;
                    unitCost: number;
                    totalCost: number;
                  }) => (
                    <TableRow key={item.ingredientName}>
                      <TableCell>{item.ingredientName}</TableCell>
                      <TableCell>{formatNumber(item.quantity, 4)}</TableCell>
                      <TableCell>{item.unit}</TableCell>
                      <TableCell>R$ {formatNumber(item.unitCost, 4, 2)}</TableCell>
                      <TableCell>{formatBRL(item.totalCost)}</TableCell>
                    </TableRow>
                  ),
                )}
              </TableBody>
            </Table>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
              <div className="border rounded p-3">
                <p className="text-gray-500">Custo Total</p>
                <p className="font-bold text-lg">{formatBRL(data.totalCost)}</p>
              </div>
              <div className="border rounded p-3">
                <p className="text-gray-500">Preco de Venda</p>
                <p className="font-bold text-lg">{formatBRL(data.salePrice)}</p>
              </div>
              <div className="border rounded p-3">
                <p className="text-gray-500">Margem</p>
                <Badge
                  variant={
                    marginPct >= 40
                      ? 'default'
                      : marginPct >= 20
                        ? 'secondary'
                        : 'destructive'
                  }
                  className="text-base px-2 py-1"
                >
                  {formatPercent(marginPct)}
                </Badge>
              </div>
              <div className="border rounded p-3">
                <p className="text-gray-500">ROI</p>
                <p className="font-bold text-lg">{formatPercent(roi)}</p>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
