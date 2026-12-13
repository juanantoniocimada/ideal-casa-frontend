import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';
import {
  AgencyProfile,
  ApiEnvelope,
  PriceRange,
  PropertyCategory,
  PropertyDetail,
  PropertyFilterDefinition,
  PropertyListResponse,
  PropertyQuery,
} from './api.models';

const API_BASE = '/api/v1';

@Injectable({ providedIn: 'root' })
export class PropertyApiService {
  private readonly http = inject(HttpClient);

  getCategories() {
    return this.http.get<ApiEnvelope<PropertyCategory[]>>(`${API_BASE}/categories`).pipe(map((response) => response.data));
  }

  getFilters() {
    return this.http.get<ApiEnvelope<PropertyFilterDefinition[]>>(`${API_BASE}/filters`).pipe(map((response) => response.data));
  }

  getAgency() {
    return this.http.get<ApiEnvelope<AgencyProfile>>(`${API_BASE}/agency`).pipe(map((response) => response.data));
  }

  getProperties(query: PropertyQuery) {
    return this.http.get<PropertyListResponse>(`${API_BASE}/properties`, { params: this.toParams(query) });
  }

  getProperty(id: number) {
    return this.http.get<ApiEnvelope<PropertyDetail>>(`${API_BASE}/properties/${id}`).pipe(map((response) => response.data));
  }

  getMediaUrl(path: string | null | undefined) {
    if (!path) return null;
    return path.startsWith('http') ? path : path;
  }

  async getPriceRange(query: PropertyQuery): Promise<PriceRange | null> {
    const base: PropertyQuery = { ...query, page: 1, pageSize: 100 };
    delete base.minPrice;
    delete base.maxPrice;

    const first = await firstValueFrom(this.getProperties(base));
    const pages = Array.from({ length: Math.max(0, first.pagination.pageCount - 1) }, (_, index) => index + 2);
    const rest = await Promise.all(pages.map((page) => firstValueFrom(this.getProperties({ ...base, page }))));
    const prices = [first, ...rest]
      .flatMap((response) => response.data.map((property) => property.price))
      .filter((price): price is number => typeof price === 'number' && Number.isFinite(price));

    if (!prices.length) return null;
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }

  private toParams(query: PropertyQuery) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value === null || value === undefined || value === '') continue;
      params = params.set(key, String(value));
    }
    return params;
  }
}
