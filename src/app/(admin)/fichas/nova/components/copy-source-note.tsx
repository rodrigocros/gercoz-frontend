import Link from 'next/link';

interface Props {
  sheetId: string;
  code: string;
  revisionNumber: number;
}

export default function CopySourceNote({
  sheetId,
  code,
  revisionNumber,
}: Props) {
  return (
    <p className="mb-4 text-sm text-muted-foreground">
      Copiado de{' '}
      <Link
        href={`/fichas/${sheetId}`}
        className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4"
      >
        {code}
      </Link>{' '}
      — revisão {revisionNumber}
    </p>
  );
}
