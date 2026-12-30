'use client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { StockAlert } from '@/hooks/use-dashboard';
import { formatNumber } from '@/lib/number';

const isEligibleAlert = (alert: StockAlert): boolean =>
  Number.isFinite(alert.minStock) &&
  Number.isFinite(alert.stock) &&
  alert.minStock > 0;

export default function StockAlerts({ alerts }: { alerts: StockAlert[] }) {
  const visibleAlerts = alerts.filter(isEligibleAlert);
  if (visibleAlerts.length === 0) return null;

  return (
    <Card className="border-red-200">
      <CardHeader>
        <CardTitle className="whitespace-normal break-words text-sm text-red-700">
          Alertas de Estoque ({visibleAlerts.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2">
          {visibleAlerts.map((a) => (
            <li
              key={a.id}
              className="flex flex-wrap items-center justify-between gap-2 text-sm"
            >
              <span className="whitespace-normal break-words">{a.name}</span>
              <Badge variant="destructive" className="whitespace-normal">
                {formatNumber(a.stock)} / mínimo {formatNumber(a.minStock)}{' '}
                {a.unit}
              </Badge>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
