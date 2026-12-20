import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { CategoryQueryMapper } from '../../core/api/category-query-mapper';
import {
  AgencyProfile,
  PriceRange,
  PropertyCategory,
  PropertyFilterDefinition,
  PropertyQuery,
  PropertySummary,
} from '../../core/api/api.models';
import { PropertyApiService } from '../../core/api/property-api.service';

interface CategoryNode extends PropertyCategory {
  children: CategoryNode[];
}

@Component({
  selector: 'app-property-list-page',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './property-list.page.html',
  styleUrl: './property-list.page.css',
})
export class PropertyListPage {
  private readonly api = inject(PropertyApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);
  private searchTimer?: ReturnType<typeof setTimeout>;
  private currentRangeContext = '';

  agency: AgencyProfile | null = null;
  categories: PropertyCategory[] = [];
  categoryRoots: CategoryNode[] = [];
  filterDefinitions: PropertyFilterDefinition[] = [];
  properties: PropertySummary[] = [];
  pagination = { page: 1, pageSize: 50, total: 0, pageCount: 0 };
  range: PriceRange | null = null;
  searchText = '';
  selectedCategorySlug = 'pisos-ronda';
  selectedCategoryId: number | null = null;
  selectedCategoryPath: string | null = null;
  bedrooms: number | null = null;
  bathrooms: number | null = null;
  elevator: boolean | null = null;
  minPrice: number | null = null;
  maxPrice: number | null = null;
  sortBy = 'reference';
  direction: 'asc' | 'desc' = 'asc';
  pageSize = 50;
  loading = true;
  rangeLoading = true;
  categoryLoading = true;
  errorMessage = '';
  categoryError = '';
  rangeError = '';
  mobileFiltersOpen = false;
  readonly bedroomsOptions = [1, 2, 3, 4, 5];
  readonly bathroomsOptions = [1, 2, 3, 4];
  homeFeaturedText = '';
  isHomeFeaturedMode = false;
  private readonly failedImages = new Set<number>();
  private readonly expandedCategories = new Set<string>(['pisos-ronda']);

  constructor() {
    forkJoin({
      categories: this.api.getCategories().pipe(catchError(() => of(null))),
      filters: this.api.getFilters().pipe(catchError(() => of(null))),
      agency: this.api.getAgency().pipe(catchError(() => of(null))),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ categories, filters, agency }) => {
      if (agency) this.agency = agency;
      this.categoryLoading = false;
      if (categories) {
        this.categories = categories;
        this.categoryRoots = this.buildCategoryTree(categories);
      } else {
        this.categoryError = 'No se pudieron cargar las categorías.';
      }
      if (filters) this.filterDefinitions = filters;
      this.changeDetector.detectChanges();
    });

    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const path = params.get('categoryPath');
      if (!path) {
        this.selectedCategoryPath = null;
        this.selectedCategoryId = null;
        return;
      }
      if (path === this.selectedCategoryPath) return;
      this.selectedCategoryPath = path;
      this.api.getCategoryByPath(path).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (category) => {
          this.selectedCategoryId = Number((category as any).id);
          this.selectedCategorySlug = String((category as any).slug ?? this.selectedCategorySlug);
          this.loadProperties();
          this.loadPriceRange();
          this.changeDetector.detectChanges();
        },
        error: () => {
          this.selectedCategoryId = null;
          this.errorMessage = 'No se pudo cargar la categoría solicitada.';
          this.loading = false;
          this.changeDetector.detectChanges();
        },
      });
    });

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.readQueryState(params);
      if (this.route.snapshot.paramMap.get('categoryPath')) {
        if (this.selectedCategoryId) this.loadProperties();
        return;
      }
      this.loadProperties();
      const context = this.rangeContextKey();
      if (context !== this.currentRangeContext) {
        this.currentRangeContext = context;
        this.loadPriceRange();
      }
    });
  }

  get queryParamsForDetail() {
    return this.route.snapshot.queryParams;
  }

  get minSliderValue() {
    return this.minPrice ?? this.range?.min ?? 0;
  }

  get maxSliderValue() {
    return this.maxPrice ?? this.range?.max ?? 0;
  }

  get visibleCategoryRoots() {
    return this.categoryRoots;
  }

  get pageNumbers() {
    return Array.from({ length: this.pagination.pageCount }, (_, index) => index + 1);
  }

  categoryChildren(node: CategoryNode) {
    return node.children;
  }

  categoryCount(node: CategoryNode): number {
    return node.propertyCount + node.children.reduce((sum, child) => sum + this.categoryCount(child), 0);
  }

  toggleCategory(slug: string) {
    if (this.expandedCategories.has(slug)) this.expandedCategories.delete(slug);
    else this.expandedCategories.add(slug);
  }

  isExpanded(slug: string) {
    return this.expandedCategories.has(slug);
  }

  hasFilter(key: string) {
    return this.filterDefinitions.some((filter) => filter.key === key && filter.isFilterable && filter.isPublic);
  }

  isSelectedCategory(node: CategoryNode) {
    return !this.searchText.trim() && this.selectedCategorySlug === node.slug;
  }

  onSearchInput(value: string) {
    this.searchText = value;
    this.minPrice = null;
    this.maxPrice = null;
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.writeQueryState({ page: 1, minPrice: null, maxPrice: null }), 300);
  }

  submitSearch() {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.minPrice = null;
    this.maxPrice = null;
    this.writeQueryState({ page: 1, minPrice: null, maxPrice: null });
  }

  private categoryPathFor(category: PropertyCategory): string {
    const byId = new Map(this.categories.map((item) => [item.id, item]));
    const segments: string[] = [category.slug];
    let parentId = category.parentId;
    const seen = new Set<number>([category.id]);
    while (parentId !== null && parentId !== undefined) {
      if (seen.has(parentId)) break;
      seen.add(parentId);
      const parent = byId.get(parentId);
      if (!parent || parent.id === 1 || parent.id === 2) break;
      segments.unshift(parent.slug);
      parentId = parent.parentId;
    }
    return '/' + segments.join('/') + '/';
  }

  selectCategory(category: PropertyCategory) {
    this.searchText = '';
    this.minPrice = null;
    this.maxPrice = null;
    this.selectedCategoryId = category.id;
    this.selectedCategorySlug = category.slug;
    const path = this.categoryPathFor(category);
    void this.router.navigateByUrl(path);
  }

  selectBedrooms(value: number | null) {
    this.bedrooms = value;
    this.writeQueryState({ page: 1, bedrooms: value });
  }

  selectBathrooms(value: number | null) {
    this.bathrooms = value;
    this.writeQueryState({ page: 1, bathrooms: value });
  }

  selectElevator(value: boolean | null) {
    this.elevator = value;
    this.writeQueryState({ page: 1, elevator: value });
  }

  onMinPriceInput(value: string) {
    const min = Number(value);
    this.minPrice = Math.min(min, this.maxSliderValue);
    this.writeQueryState({ page: 1, minPrice: this.minPrice });
  }

  onMaxPriceInput(value: string) {
    const max = Number(value);
    this.maxPrice = Math.max(max, this.minSliderValue);
    this.writeQueryState({ page: 1, maxPrice: this.maxPrice });
  }

  setSort(value: string) {
    const [sortBy, direction] = value.split(':');
    this.sortBy = sortBy;
    this.direction = direction === 'desc' ? 'desc' : 'asc';
    this.writeQueryState({ page: 1 });
  }

  setPageSize(value: string) {
    this.pageSize = Number(value);
    this.writeQueryState({ page: 1 });
  }

  goToPage(page: number) {
    if (page < 1 || page > this.pagination.pageCount) return;
    this.writeQueryState({ page });
  }

  clearFilters() {
    this.searchText = '';
    this.selectedCategorySlug = 'pisos-ronda';
    this.selectedCategoryId = null;
    this.selectedCategoryPath = null;
    this.bedrooms = null;
    this.bathrooms = null;
    this.elevator = null;
    this.minPrice = null;
    this.maxPrice = null;
    void this.router.navigateByUrl('/');
  }

  imageFailed(propertyId: number) {
    this.failedImages.add(propertyId);
  }

  hasImageFailed(propertyId: number) {
    return this.failedImages.has(propertyId);
  }

  toggleMobileFilters() {
    this.mobileFiltersOpen = !this.mobileFiltersOpen;
  }

  formatPrice(price: number | null) {
    if (price === null || price === undefined) return 'Consultar';
    return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(price);
  }

  displayTitle(property: PropertySummary) {
    const title = this.plainText(property.title);
    if (!property.reference || title.includes(property.reference)) return title;
    return `${title} | ${property.reference}`;
  }

  plainText(value: string | null | undefined) {
    return (value ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/\s+/g, ' ').trim();
  }

  private readQueryState(params: import('@angular/router').ParamMap) {
    this.searchText = params.get('q') ?? '';
    this.selectedCategorySlug = params.get('category') ?? 'pisos-ronda';
    this.bedrooms = this.asNumber(params.get('bedrooms'));
    this.bathrooms = this.asNumber(params.get('bathrooms'));
    const elevator = params.get('elevator');
    this.elevator = elevator === 'true' ? true : elevator === 'false' ? false : null;
    this.minPrice = this.asNumber(params.get('minPrice'));
    this.maxPrice = this.asNumber(params.get('maxPrice'));
    this.pagination.page = this.asNumber(params.get('page')) ?? 1;
    this.pageSize = this.asNumber(params.get('pageSize')) ?? 50;
    this.pagination.pageSize = this.pageSize;
    this.sortBy = params.get('sortBy') ?? 'reference';
    this.direction = params.get('direction') === 'desc' ? 'desc' : 'asc';
  }

  private asNumber(value: string | null) {
    if (value === null || value.trim() === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private writeQueryState(overrides: Record<string, string | number | boolean | null>) {
    const queryParams: Record<string, string | number | boolean | null> = {
      q: this.searchText.trim() || null,
      category: this.selectedCategorySlug,
      bedrooms: this.bedrooms,
      bathrooms: this.bathrooms,
      elevator: this.elevator,
      minPrice: this.minPrice,
      maxPrice: this.maxPrice,
      page: this.pagination.page,
      pageSize: this.pageSize,
      sortBy: this.sortBy,
      direction: this.direction,
      ...overrides,
    };
    void this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
  }

  private buildQuery(): PropertyQuery {
    const query: PropertyQuery = {
      page: this.pagination.page,
      pageSize: this.pageSize,
      sortBy: this.sortBy,
      direction: this.direction,
    };
    const q = this.searchText.trim();
    if (q) {
      query.q = q;
    } else if (this.selectedCategoryId && this.selectedCategoryPath) {
      query['categoryId'] = this.selectedCategoryId;
    } else {
      const selected = this.categories.find((category) => category.slug === this.selectedCategorySlug) ?? null;
      Object.assign(query, CategoryQueryMapper.toQuery(selected, this.categories));
      if (!query.operation) query.operation = 'alquiler';
    }
    if (this.minPrice !== null) query.minPrice = this.minPrice;
    if (this.maxPrice !== null) query.maxPrice = this.maxPrice;
    if (this.bedrooms !== null) query['filters[bedrooms]'] = this.bedrooms;
    if (this.bathrooms !== null) query['filters[bathrooms]'] = this.bathrooms;
    if (this.elevator !== null) query['filters[elevator]'] = this.elevator;
    return query;
  }

  private buildRangeQuery(): PropertyQuery {
    const q = this.searchText.trim();
    if (q) return { q, sortBy: 'price', direction: 'asc' };
    if (this.selectedCategoryId && this.selectedCategoryPath) {
      return { categoryId: this.selectedCategoryId, sortBy: 'price', direction: 'asc' };
    }
    const selected = this.categories.find((category) => category.slug === this.selectedCategorySlug) ?? null;
    const query = CategoryQueryMapper.toQuery(selected, this.categories);
    if (!query.operation) query.operation = 'alquiler';
    return { ...query, sortBy: 'price', direction: 'asc' };
  }

  private rangeContextKey() {
    return `${this.searchText.trim()}|${this.selectedCategorySlug}`;
  }

  private isHomeRoot() {
    return !this.route.snapshot.paramMap.get('categoryPath');
  }

  private hasActiveFilters() {
    return Boolean(this.searchText.trim()) || this.bedrooms !== null || this.bathrooms !== null || this.elevator !== null || this.minPrice !== null || this.maxPrice !== null;
  }

  private loadHomeFeatured() {
    this.loading = true;
    this.errorMessage = '';
    this.isHomeFeaturedMode = true;
    this.api.getHome().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.properties = response.data;
        this.homeFeaturedText = response.featuredText || '';
        this.pagination = { page: 1, pageSize: response.data.length || 50, total: response.data.length, pageCount: 1 };
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.properties = [];
        this.homeFeaturedText = '';
        this.loading = false;
        this.errorMessage = 'No se pudo conectar con la API local. Comprueba que el backend esté activo.';
        this.changeDetector.detectChanges();
      },
    });
  }

  private loadProperties() {
    if (this.isHomeRoot() && !this.hasActiveFilters()) {
      this.loadHomeFeatured();
      return;
    }
    this.isHomeFeaturedMode = false;
    this.loading = true;
    this.errorMessage = '';
    this.api.getProperties(this.buildQuery()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (response) => {
        this.properties = response.data;
        this.pagination = response.pagination;
        this.loading = false;
        this.changeDetector.detectChanges();
      },
      error: () => {
        this.properties = [];
        this.loading = false;
        this.errorMessage = 'No se pudo conectar con la API local. Comprueba que el backend esté activo.';
        this.changeDetector.detectChanges();
      },
    });
  }

  private loadPriceRange() {
    this.rangeLoading = true;
    this.rangeError = '';
    this.api.getPriceRange(this.buildRangeQuery()).then((range) => {
      this.range = range;
      this.rangeLoading = false;
      this.changeDetector.detectChanges();
    }).catch(() => {
      this.range = null;
      this.rangeLoading = false;
      this.rangeError = 'No se pudo calcular el rango de precios.';
      this.changeDetector.detectChanges();
    });
  }

  private buildCategoryTree(categories: PropertyCategory[]): CategoryNode[] {
    const byId = new Map<number, CategoryNode>();
    for (const category of categories) byId.set(category.id, { ...category, children: [] });
    for (const category of categories) {
      const node = byId.get(category.id)!;
      const parent = category.parentId === null ? undefined : byId.get(category.parentId);
      if (parent) parent.children.push(node);
    }
    return [...byId.values()].filter((node) => {
      const parent = node.parentId === null ? undefined : byId.get(node.parentId);
      return this.isRondaNode(node) && (!parent || !this.isRondaNode(parent));
    }).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }

  private isRondaNode(node: PropertyCategory) {
    const normalized = `${node.name} ${node.slug}`.toLocaleLowerCase('es');
    return normalized.includes('ronda') && !normalized.includes('otros municipios');
  }
}
