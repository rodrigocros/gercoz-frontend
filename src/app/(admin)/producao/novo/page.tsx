'use client';

import Link from 'next/link';
import NewLotForm from './components/new-lot-form';

export default function NovoProducaoPage() {
  return (
    <div className="p-6">
      <div className="mb-4 space-y-2">
        <Link
          href="/producao"
          className="inline-flex h-11 items-center gap-2 text-sm text-primary underline-offset-4 hover:underline"
        >
          ← Produção
        </Link>
        <h1 className="text-2xl font-bold">Novo lote</h1>
        <p className="text-sm text-gray-500">
          Escolha a revisão aprovada e a meta para criar um lote
        </p>
      </div>
      <NewLotForm />
    </div>
  );
}
