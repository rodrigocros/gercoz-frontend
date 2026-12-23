import type { StockMovementType } from '@/hooks/use-stock-movements';
import { stockMovementLabel } from '@/hooks/use-stock-movements';
import { Badge } from '@/components/ui/badge';

export function StockMovementTypeBadge({ type }: { type: string }) {
  const label = stockMovementLabel(type as StockMovementType);
  if (type === 'LOSS' || type === 'CONSUMPTION' || type === 'PURCHASE_REVERSAL') {
    return <Badge variant="secondary">{label}</Badge>;
  }
  return <Badge>{label}</Badge>;
}
