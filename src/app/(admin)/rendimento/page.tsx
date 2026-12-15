'use client';

import { Suspense } from 'react';
import CatalogSection from './components/catalog-section';

function RendimentoContent() {
  return (
    <div className="space-y-8 p-6">
      <div>
        <h1 className="text-2xl font-bold">Rendimento</h1>
        <p className="text-sm text-gray-500">
          Catálogo de referência e fatores cadastrados
        </p>
      </div>

      <section className="space-y-3">
        <div>
          <h2 className="text-lg font-semibold">Catálogo de fatores</h2>
          <p className="text-sm text-gray-500">
            Referências bibliográficas e fatores cadastrados disponíveis para
            as fichas técnicas.
          </p>
        </div>
        <CatalogSection />
      </section>
    </div>
  );
}

export default function RendimentoPage() {
  return (
    <Suspense fallback={<p className="p-6 text-gray-500">Carregando...</p>}>
      <RendimentoContent />
    </Suspense>
  );
}
