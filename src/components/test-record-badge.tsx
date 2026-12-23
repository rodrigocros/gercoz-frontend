import { Badge } from '@/components/ui/badge';
import { isTestRecord } from '@/lib/test-record';

interface TestRecordBadgeProps {
  values: Array<string | null | undefined>;
  className?: string;
}

/** Selo para destacar registros de teste/treinamento nas listas. */
export default function TestRecordBadge({
  values,
  className,
}: TestRecordBadgeProps) {
  if (!isTestRecord(...values)) return null;
  return (
    <Badge variant="outline" className={className}>
      TESTE
    </Badge>
  );
}
