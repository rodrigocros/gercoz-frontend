import {
  useQueries,
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { api } from '@/lib/api';
import { downloadBlob } from '@/lib/download';
import {
  RevisionPayload,
  TechnicalSheet,
  TechnicalSheetDetail,
  TechnicalSheetRevision,
} from '@/types/technical-sheet';

export interface CreateTechnicalSheetInput {
  code: string;
  name: string;
  commercialName?: string;
  category?: string;
  sector?: string;
  revision: RevisionPayload;
}

const invalidateTechnicalSheets = (qc: ReturnType<typeof useQueryClient>) =>
  qc.invalidateQueries({ queryKey: ['technical-sheets'] });

const seedRevisionTotals = (
  qc: ReturnType<typeof useQueryClient>,
  sheetId: string,
  response: unknown,
) => {
  if (!response || typeof response !== 'object') return;
  const data = response as {
    id?: string;
    totals?: unknown;
  };
  if (data.id && data.totals) {
    qc.setQueryData(
      ['technical-sheets', sheetId, 'revisions', data.id, 'totals'],
      data.totals,
    );
  }
};

export const useTechnicalSheets = (
  params: { isActive?: boolean; name?: string } = {},
) =>
  useQuery<TechnicalSheet[]>({
    queryKey: ['technical-sheets', params],
    queryFn: () => api.get('/technical-sheets', { params }).then((r) => r.data),
  });

export const useTechnicalSheet = (id: string) =>
  useQuery<TechnicalSheetDetail>({
    queryKey: ['technical-sheets', id],
    queryFn: () => api.get(`/technical-sheets/${id}`).then((r) => r.data),
    enabled: !!id,
  });

export const useTechnicalSheetDetails = (ids: string[]) =>
  useQueries({
    queries: ids.map((id) => ({
      queryKey: ['technical-sheets', id],
      queryFn: () =>
        api
          .get(`/technical-sheets/${id}`)
          .then((r) => r.data as TechnicalSheetDetail),
      enabled: !!id,
    })),
  });

export const useTechnicalSheetRevisions = (sheetId: string) =>
  useQuery<TechnicalSheetRevision[]>({
    queryKey: ['technical-sheets', sheetId, 'revisions'],
    queryFn: () =>
      api.get(`/technical-sheets/${sheetId}/revisions`).then((r) => r.data),
    enabled: !!sheetId,
  });

export const useTechnicalSheetRevision = (
  sheetId: string,
  revisionId: string,
) =>
  useQuery<TechnicalSheetRevision>({
    queryKey: ['technical-sheets', sheetId, 'revisions', revisionId],
    queryFn: () =>
      api
        .get(`/technical-sheets/${sheetId}/revisions/${revisionId}`)
        .then((r) => r.data),
    enabled: !!sheetId && !!revisionId,
  });

export const useCreateTechnicalSheet = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateTechnicalSheetInput) =>
      api.post('/technical-sheets', data).then((r) => r.data),
    onSuccess: (created) => {
      invalidateTechnicalSheets(qc);
      if (created?.id) seedRevisionTotals(qc, created.id, created);
      const firstRevision = created?.revisions?.[0];
      if (firstRevision?.id) {
        seedRevisionTotals(qc, created.id, firstRevision);
      }
    },
  });
};

export const useUpdateTechnicalSheet = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...data
    }: Partial<Omit<CreateTechnicalSheetInput, 'revision'>> & { id: string }) =>
      api.patch(`/technical-sheets/${id}`, data).then((r) => r.data),
    onSuccess: () => invalidateTechnicalSheets(qc),
  });
};

export const useDeactivateTechnicalSheet = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete(`/technical-sheets/${id}`).then((r) => r.data),
    onSuccess: () => invalidateTechnicalSheets(qc),
  });
};

export const useCreateRevision = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      sheetId,
      ...data
    }: RevisionPayload & { sheetId: string }) =>
      api.post(`/technical-sheets/${sheetId}/revisions`, data).then((r) => r.data),
    onSuccess: (created, variables) => {
      invalidateTechnicalSheets(qc);
      seedRevisionTotals(qc, variables.sheetId, created);
    },
  });
};

export const useUpdateRevision = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      sheetId,
      revisionId,
      ...data
    }: RevisionPayload & { sheetId: string; revisionId: string }) =>
      api
        .patch(`/technical-sheets/${sheetId}/revisions/${revisionId}`, data)
        .then((r) => r.data),
    onSuccess: (saved, variables) => {
      invalidateTechnicalSheets(qc);
      seedRevisionTotals(qc, variables.sheetId, saved);
      if (saved && typeof saved === 'object') {
        const revision = {
          ...(saved as Record<string, unknown>),
        };
        delete revision.totals;
        if (typeof revision.id === 'string' && revision.id) {
          qc.setQueryData(
            [
              'technical-sheets',
              variables.sheetId,
              'revisions',
              variables.revisionId,
            ],
            revision,
          );
        }
      }
    },
  });
};

export const useSubmitRevision = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      sheetId,
      revisionId,
    }: {
      sheetId: string;
      revisionId: string;
    }) =>
      api
        .post(`/technical-sheets/${sheetId}/revisions/${revisionId}/submit`)
        .then((r) => r.data),
    onSuccess: (submitted, variables) => {
      invalidateTechnicalSheets(qc);
      seedRevisionTotals(qc, variables.sheetId, submitted);
    },
  });
};

export const useApproveRevision = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      sheetId,
      revisionId,
    }: {
      sheetId: string;
      revisionId: string;
    }) =>
      api
        .post(`/technical-sheets/${sheetId}/revisions/${revisionId}/approve`)
        .then((r) => r.data),
    onSuccess: (approved, variables) => {
      invalidateTechnicalSheets(qc);
      seedRevisionTotals(qc, variables.sheetId, { ...approved, id: approved?.id ?? variables.revisionId });
    },
  });
};

export const useExportRevisionCsv = () =>
  useMutation({
    mutationFn: ({
      sheetId,
      revisionId,
      filename,
    }: {
      sheetId: string;
      revisionId: string;
      filename: string;
    }) =>
      api
        .get(`/technical-sheets/${sheetId}/revisions/${revisionId}/export`, {
          params: { format: 'csv' },
          responseType: 'blob',
        })
        .then((r) => {
          downloadBlob(r.data, filename);
          return r.data;
        }),
  });
