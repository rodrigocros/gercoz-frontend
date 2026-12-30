'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { inventoryViewForRole } from '@/types/inventory';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import InventoryAgenda from './components/inventory-agenda';
import InventoryCounts from './components/inventory-counts';
import SectorPolicies from './components/sector-policies';

const ALLOWED_ROLES = ['ADMIN', 'CHEF', 'COOK'];

type TabValue = 'agenda' | 'counts' | 'policies';

export default function InventarioPage() {
  const { user, isInitializing } = useAuth();
  const [tab, setTab] = useState<TabValue>('agenda');

  if (isInitializing) {
    return (
      <div className="p-6">
        <p role="status" className="text-sm text-muted-foreground">
          Carregando...
        </p>
      </div>
    );
  }

  const role = user?.role;
  if (!role) return null;

  if (!ALLOWED_ROLES.includes(role)) {
    return (
      <div className="p-6">
        <p role="alert" className="text-sm text-destructive">
          Acesso restrito ao inventário.
        </p>
      </div>
    );
  }

  const isManager = role === 'ADMIN' || role === 'CHEF';
  const view = inventoryViewForRole(role);

  return (
    <div className="p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">Inventário</h1>
        <p className="text-sm text-muted-foreground">
          {isManager
            ? 'Agenda, contagens e validação do gestor.'
            : 'Contagem cega de inventário.'}
        </p>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as TabValue)}
        className="mb-4"
      >
        <TabsList>
          <TabsTrigger value="agenda">Agenda</TabsTrigger>
          <TabsTrigger value="counts">Contagens</TabsTrigger>
          {isManager ? (
            <TabsTrigger value="policies">Políticas de setor</TabsTrigger>
          ) : null}
        </TabsList>
      </Tabs>

      {tab === 'agenda' ? <InventoryAgenda view={view} /> : null}
      {tab === 'counts' ? (
        <InventoryCounts view={view} canCreate={isManager} />
      ) : null}
      {tab === 'policies' && isManager ? <SectorPolicies /> : null}
    </div>
  );
}
