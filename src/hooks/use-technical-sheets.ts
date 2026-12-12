import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import {
  TechnicalSheet,
  TechnicalSheetDetail,
  TechnicalSheetRevision,
} from '@/types/technical-sheet';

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
