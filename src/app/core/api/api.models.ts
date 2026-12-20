export interface ApiEnvelope<T> {
  data: T;
}

export interface PropertyCategory {
  id: number;
  parentId: number | null;
  name: string;
  slug: string;
  propertyCount: number;
}

export interface PropertyFilterDefinition {
  key: string;
  label: string;
  valueType: 'number' | 'boolean' | 'text' | 'select' | string;
  options: string[] | null;
  operators: string[];
  isFilterable: boolean;
  isPublic: boolean;
  sortOrder: number;
}

export interface AgencyProfile {
  id: number;
  name: string;
  streetAddress: string;
  postalCode: string;
  locality: string;
  province: string;
  phone: string;
  email: string;
  openingHours: string;
  updatedAt?: string | null;
}

export interface PropertyImage {
  id: number;
  path: string | null;
  originalPath: string | null;
  storageKey: string | null;
  position: number;
  isCover: boolean;
  url: string;
}

export interface PropertyFeature {
  id?: number;
  key?: string | null;
  value: string | number | boolean | null;
  originalName: string;
  originalValue: string;
  unit?: string | null;
}

export interface PropertySummary {
  id: number;
  reference: string | null;
  title: string;
  slug: string | null;
  propertyType: string | null;
  operation: string | null;
  locality: string | null;
  price: number | null;
  active: boolean;
  builtAreaM2: number | null;
  plotAreaM2: number | null;
  shortDescriptionOriginal: string | null;
  descriptionOriginal: string | null;
  coverImage: PropertyImage | null;
  isFeatured?: boolean;
  featuredPosition?: number | null;
}

export interface HomeResponse {
  data: PropertySummary[];
  featuredText: string;
}

export interface PropertyDetail extends Omit<PropertySummary, 'coverImage'> {
  categories: Array<{ id: number; name: string; slug: string }>;
  features: PropertyFeature[];
  images: PropertyImage[];
}

export interface PropertyListResponse {
  data: PropertySummary[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    pageCount: number;
  };
}

export interface PropertyQuery {
  page?: number;
  pageSize?: number;
  sortBy?: string;
  direction?: string;
  q?: string;
  propertyType?: string;
  operation?: string;
  locality?: string;
  minPrice?: number;
  maxPrice?: number;
  [key: string]: string | number | boolean | null | undefined;
}

export interface PriceRange {
  min: number;
  max: number;
}
