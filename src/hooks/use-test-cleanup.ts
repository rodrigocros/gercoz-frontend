import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateInventoryQueries } from '@/lib/invalidation';

export interface TestCleanupCounts {
  suppliers: number;
  ingredients: number;
  yieldCatalogFactors: number;
  technicalSheets: number;
  productionOrders: number;
  products: number;
}

export interface TestCleanupPreview {
  prefix: string;
  counts: TestCleanupCounts;
  samples: Record<keyof TestCleanupCounts, string[]>;
}

export interface TestCleanupArchiveResult {
  prefix: string;
  archivedAt: string;
  counts: TestCleanupCounts;
}

export const TEST_CLEANUP_TYPES: Array<{
  key: keyof TestCleanupCounts;
  label: string;
}> = [
  { key: 'suppliers', label: 'Fornecedores' },
  { key: 'ingredients', label: 'Insumos' },
  { key: 'yieldCatalogFactors', label: 'Fatores do catálogo' },
  { key: 'technicalSheets', label: 'Fichas técnicas' },
  { key: 'productionOrders', label: 'Lotes de produção' },
  { key: 'products', label: 'Produtos' },
];

export const totalCleanupCount = (counts: TestCleanupCounts): number =>
  TEST_CLEANUP_TYPES.reduce((sum, type) => sum + counts[type.key], 0);

export const useTestCleanupPreview = (prefix: string) =>
  useQuery<TestCleanupPreview>({
    queryKey: ['test-cleanup', 'preview', prefix],
    queryFn: () =>
      api
        .get('/test-cleanup/preview', { params: { prefix } })
        .then((response) => response.data),
    enabled: prefix.trim().length > 0,
    retry: false,
  });

export const useArchiveTestRecords = () => {
  const qc = useQueryClient();
  return useMutation<TestCleanupArchiveResult, unknown, string>({
    mutationFn: (prefix) =>
      api
        .post('/test-cleanup/archive', { prefix })
        .then((response) => response.data),
    onSuccess: () => {
      invalidateInventoryQueries(qc);
      qc.invalidateQueries({ queryKey: ['test-cleanup'] });
    },
  });
};
