import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type SupplierHomologationStatus = 'PENDING' | 'APPROVED' | 'BLOCKED';

export type TaxRegime =
  | 'MEI'
  | 'SIMPLES_NACIONAL'
  | 'LUCRO_PRESUMIDO'
  | 'LUCRO_REAL'
  | 'OUTRO';

export interface SupplierLicense {
  id: string;
  supplierId?: string;
  name: string;
  number?: string | null;
  issuedAt?: string | null;
  expiresAt?: string | null;
  attachmentUrl?: string | null;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  document?: string;
  zipCode?: string;
  address?: string;
  addressNumber?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  country: string;
  notes?: string;
  isActive: boolean;
  homologationStatus?: SupplierHomologationStatus;
  taxRegime?: TaxRegime | null;
  stateRegistration?: string | null;
  municipalRegistration?: string | null;
  cnae?: string | null;
  paymentTerms?: string | null;
  deliveryLeadTimeDays?: number | null;
  homologatedAt?: string | null;
  homologatedBy?: string | null;
  licenses?: SupplierLicense[];
  createdAt?: string;
  updatedAt?: string;
}

const invalidateSupplierQueries = (qc: {
  invalidateQueries: (filters: { queryKey: string[] }) => unknown;
}) => {
  qc.invalidateQueries({ queryKey: ['suppliers'] });
  qc.invalidateQueries({ queryKey: ['purchase-orders'] });
};

export const useSuppliers = (params?: {
  isActive?: boolean;
  name?: string;
  homologationStatus?: string;
}) =>
  useQuery({
    queryKey: ['suppliers', params],
    queryFn: () => api.get('/suppliers', { params }).then((r) => r.data),
  });

export const useSupplier = (id: string) =>
  useQuery({
    queryKey: ['suppliers', id],
    queryFn: () => api.get(`/suppliers/${id}`).then((r) => r.data),
    enabled: !!id,
  });

export const useCreateSupplier = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Supplier>) =>
      api.post('/suppliers', data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['suppliers'] }),
  });
};

export const useUpdateSupplier = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...data }: Partial<Supplier> & { id: string }) =>
      api.patch(`/suppliers/${id}`, data).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['suppliers'] }),
  });
};

export const useDeleteSupplier = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/suppliers/${id}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['suppliers'] }),
  });
};

export const useSetSupplierHomologation = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: SupplierHomologationStatus;
    }) => api.patch(`/suppliers/${id}/homologation`, { status }).then((r) => r.data),
    onSuccess: () => invalidateSupplierQueries(qc),
  });
};

export const useAddSupplierLicense = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      supplierId,
      ...data
    }: Partial<SupplierLicense> & { supplierId: string }) =>
      api.post(`/suppliers/${supplierId}/licenses`, data).then((r) => r.data),
    onSuccess: () => invalidateSupplierQueries(qc),
  });
};

export const useUpdateSupplierLicense = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      supplierId,
      licenseId,
      ...data
    }: Partial<SupplierLicense> & { supplierId: string; licenseId: string }) =>
      api
        .patch(`/suppliers/${supplierId}/licenses/${licenseId}`, data)
        .then((r) => r.data),
    onSuccess: () => invalidateSupplierQueries(qc),
  });
};

export const useDeleteSupplierLicense = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      supplierId,
      licenseId,
    }: {
      supplierId: string;
      licenseId: string;
    }) =>
      api
        .delete(`/suppliers/${supplierId}/licenses/${licenseId}`)
        .then((r) => r.data),
    onSuccess: () => invalidateSupplierQueries(qc),
  });
};
