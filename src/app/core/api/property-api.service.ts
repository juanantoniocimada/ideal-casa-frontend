import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { firstValueFrom, map } from 'rxjs';
import {
  AgencyProfile,
  ApiEnvelope,
  HomeResponse,
  PriceRange,
  PropertyCategory,
  PropertyDetail,
  PropertyFilterDefinition,
  PropertyListResponse,
  PropertyQuery,
} from './api.models';

@Injectable({ providedIn: 'root' })
export class PropertyApiService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly apiBase = isPlatformServer(this.platformId)
    ? `${(globalThis.process?.env?.['BACKEND_URL'] ?? 'http://backend:3000').replace(/\/$/, '')}/api/v1`
    : '/api/v1';

  getCategories() {
    return this.http.get<ApiEnvelope<PropertyCategory[]>>(`${this.apiBase}/categories`).pipe(map((response) => response.data));
  }

  getFilters() {
    return this.http.get<ApiEnvelope<PropertyFilterDefinition[]>>(`${this.apiBase}/filters`).pipe(map((response) => response.data));
  }

  getAgency() {
    return this.http.get<ApiEnvelope<AgencyProfile>>(`${this.apiBase}/agency`).pipe(map((response) => response.data));
  }

  getHome() {
    return this.http.get<HomeResponse>(`${this.apiBase}/home`);
  }

  getProperties(query: PropertyQuery) {
    return this.http.get<PropertyListResponse>(`${this.apiBase}/properties`, { params: this.toParams(query) });
  }

  getProperty(id: number) {
    return this.http.get<ApiEnvelope<PropertyDetail>>(`${this.apiBase}/properties/${id}`).pipe(map((response) => response.data));
  }

  getPropertyBySlug(slug: string) {
    return this.http.get<ApiEnvelope<PropertyDetail>>(`${this.apiBase}/properties/by-slug/${encodeURIComponent(slug)}`).pipe(map((response) => response.data));
  }

  getCategoryByPath(path: string) {
    return this.http
      .get<ApiEnvelope<PropertyCategory & { path?: string[]; ancestors?: PropertyCategory[]; children?: PropertyCategory[] }>>(
        `${this.apiBase}/categories/by-path`,
        { params: new HttpParams().set('path', path) },
      )
      .pipe(map((response) => response.data));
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
