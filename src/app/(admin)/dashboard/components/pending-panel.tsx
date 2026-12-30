'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useDashboardPending } from '@/hooks/use-dashboard';
import {
  PENDING_TYPES,
  type PendingGroup,
  type PendingType,
} from '@/hooks/use-dashboard';
import { extractApiError } from '@/lib/api-error';

export const normalizePendingLink = (link: string): string =>
  link.replace(/^\/inventario\/contagens\//, '/inventario/');

export const PENDING_TYPE_LABELS: Record<PendingType, string> = {
  SEM_FICHA: 'Sem ficha',
  SEM_CUSTO: 'Sem custo cadastrado',
  SEM_PRECO: 'Sem preço',
  SEM_ESTOQUE: 'Sem estoque',
  SEM_ESTOQUE_MINIMO: 'Sem estoque mínimo',
  DIVERGENCIA_INVENTARIO: 'Divergência de inventário',
  LOTE_SEM_CONSUMO: 'Lote sem consumo',
  CONSUMO_DIVERGENTE: 'Consumo divergente',
  LOTE_ABERTO: 'Lote aberto',
  PERIODO_ABERTO: 'Período aberto',
  CONTAGEM_PENDENTE: 'Contagem pendente',
  PEDIDO_PENDENTE: 'Pedido pendente',
};

export default function PendingPanel() {
  const { data, isLoading, isError, error } = useDashboardPending();
  const groups = data ?? [];
  const orderedGroups = PENDING_TYPES.map((type) =>
    groups.find((group) => group.type === type),
  ).filter((group): group is PendingGroup => Boolean(group));
  const total = groups.reduce(
    (sum, group) => sum + (group.count ?? group.items?.length ?? 0),
    0,
  );
  const nonEmptyGroups = orderedGroups.filter(
    (group) => group.count > 0 || (group.items?.length ?? 0) > 0,
  );

  return (
    <Card data-testid="pending-panel">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="whitespace-normal break-words">
            Pendências
          </CardTitle>
          {!isLoading && !isError ? (
            <Badge
              data-testid="pending-total"
              variant={total > 0 ? 'destructive' : 'secondary'}
            >
              {total} {total === 1 ? 'pendência' : 'pendências'}
            </Badge>
          ) : null}
        </div>
        <p className="whitespace-normal break-words text-xs text-muted-foreground">
          Pendências globais do restaurante, não filtradas pelo período.
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p role="status" className="text-sm text-muted-foreground">
            Carregando pendências...
          </p>
        ) : isError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar as pendências:{' '}
            {extractApiError(error)}
          </p>
        ) : nonEmptyGroups.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma pendência</p>
        ) : (
          <div className="space-y-4">
            {nonEmptyGroups.map((group) => (
              <section
                key={group.type}
                aria-label={PENDING_TYPE_LABELS[group.type]}
                className="space-y-1"
              >
                <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                  <span className="whitespace-normal break-words">
                    {PENDING_TYPE_LABELS[group.type]}
                  </span>
                  <Badge variant="secondary">{group.count}</Badge>
                </h3>
                <ul className="space-y-1">
                  {(group.items ?? []).map((item) => (
                    <li
                      key={`${group.type}-${item.id}`}
                      className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm"
                    >
                      <Link
                        href={normalizePendingLink(item.link)}
                        className="whitespace-normal break-words font-medium text-blue-700 hover:underline"
                      >
                        {item.name}
                      </Link>
                      {item.detail ? (
                        <span className="whitespace-normal break-words text-xs text-muted-foreground">
                          {item.detail}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
