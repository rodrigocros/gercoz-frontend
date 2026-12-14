'use client';

import Link from 'next/link';
import {
  deviationStatusLabel,
  deviationStatusVariant,
  severityLabel,
  severityVariant,
} from '@/lib/deviation';
import { formatDateTime } from '@/lib/datetime';
import { Badge } from '@/components/ui/badge';
import type { ProductionOrderDetail } from '@/types/production';

interface DeviationsSectionProps {
  order: ProductionOrderDetail;
}

export default function DeviationsSection({ order }: DeviationsSectionProps) {
  if (!order.deviations) return null;

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold">Desvios do lote</h2>

      {order.deviations.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum desvio registrado.
        </p>
      ) : (
        <ul className="space-y-2">
          {order.deviations.map((deviation) => (
            <li key={deviation.id} className="rounded-lg border p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/desvios/${deviation.id}`}
                  className="font-medium text-primary hover:underline"
                >
                  {deviation.code}
                </Link>
                <Badge variant={severityVariant(deviation.severity)}>
                  {severityLabel(deviation.severity)}
                </Badge>
                <Badge variant={deviationStatusVariant(deviation.status)}>
                  {deviationStatusLabel(deviation.status)}
                </Badge>
              </div>
              <p className="mt-1 text-muted-foreground">
                {deviation.requirement}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Aberto em {formatDateTime(deviation.openedAt)}
              </p>
            </li>
          ))}
        </ul>
      )}

      <Link
        href={`/desvios?novo=1&orderId=${order.id}`}
        className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/80"
      >
        Abrir desvio
      </Link>
    </section>
  );
}
