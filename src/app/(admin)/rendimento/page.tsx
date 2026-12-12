'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import FactorsTab from './components/factors-tab';
import TrialsTab from './components/trials-tab';

type RendimentoTab = 'fatores' | 'ensaios';

function RendimentoContent() {
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<RendimentoTab>(() =>
    searchParams.get('aba') === 'ensaios' ? 'ensaios' : 'fatores',
  );
  const [ingredientId, setIngredientId] = useState(
    () => searchParams.get('ingrediente') ?? '',
  );

  return (
    <div className="p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Rendimento</h1>
        <p className="text-sm text-gray-500">
          Fatores de rendimento e ensaios AF-R07
        </p>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as RendimentoTab)}
      >
        <TabsList className="h-auto p-1">
          <TabsTrigger value="fatores" className="h-11 px-4">
            Fatores
          </TabsTrigger>
          <TabsTrigger value="ensaios" className="h-11 px-4">
            Ensaios
          </TabsTrigger>
        </TabsList>
        <TabsContent value="fatores">
          <FactorsTab
            ingredientId={ingredientId}
            onIngredientChange={setIngredientId}
          />
        </TabsContent>
        <TabsContent value="ensaios">
          <TrialsTab
            ingredientId={ingredientId}
            onIngredientChange={setIngredientId}
            onFactorCreated={() => {
              setTab('fatores');
            }}
          />
        </TabsContent>
      </Tabs>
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
