export interface YieldCatalogOption {
  id: string;
  name: string;
}

export interface YieldCatalogFoodOption {
  id: string;
  name: string;
  categoryIds: string[];
}

export interface YieldCatalogSourceOption extends YieldCatalogOption {
  url: string | null;
}

export interface YieldCatalogMeta {
  categories: YieldCatalogOption[];
  foods: YieldCatalogFoodOption[];
  methods: YieldCatalogOption[];
  factorTypes: YieldCatalogOption[];
  presentations: YieldCatalogOption[];
  statuses: YieldCatalogOption[];
  sources: YieldCatalogSourceOption[];
  denominators: YieldCatalogOption[];
  numerators: YieldCatalogOption[];
}

export interface YieldCatalogFactor {
  id: string;
  category: YieldCatalogOption;
  food: YieldCatalogOption;
  descricaoOriginal: string;
  method: YieldCatalogOption;
  metodoOriginal: string;
  presentation: YieldCatalogOption;
  factorType: YieldCatalogOption;
  fator: number;
  rendimentoPercentual: number;
  fatorComResiduos: number | null;
  sampleSize: number | null;
  incerteza: string | null;
  minFactor: number | null;
  maxFactor: number | null;
  tempCentroEstudoC: string | null;
  denominator: YieldCatalogOption;
  numerator: YieldCatalogOption;
  source: YieldCatalogSourceOption;
  localizador: string | null;
  status: YieldCatalogOption;
  observacao: string | null;
  isManual: boolean;
  createdAt: string;
}

export interface CatalogFilters {
  categoryId?: string;
  foodId?: string;
  methodId?: string;
  factorTypeId?: string;
  search?: string;
  ids?: string;
  page?: number;
  pageSize?: number;
}

export interface PaginatedCatalogFactors {
  items: YieldCatalogFactor[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Dimensões normalizadas informadas por nome; o backend reaproveita ou cria. */
export interface CatalogFactorInput {
  category: string;
  food: string;
  descricaoOriginal?: string;
  method: string;
  metodoOriginal?: string;
  presentation?: string;
  factorType: string;
  fator: number;
  rendimentoPercentual?: number;
  fatorComResiduos?: number;
  sampleSize?: number;
  incerteza?: string;
  minFactor?: number;
  maxFactor?: number;
  tempCentroEstudoC?: string;
  baseDenominador: string;
  baseNumerador: string;
  fonte: string;
  url?: string;
  localizador?: string;
  status?: string;
  observacao?: string;
}
