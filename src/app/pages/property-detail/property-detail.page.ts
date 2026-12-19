import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PropertyDetail, PropertyImage } from '../../core/api/api.models';
import { PropertyApiService } from '../../core/api/property-api.service';

@Component({
  selector: 'app-property-detail-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './property-detail.page.html',
  styleUrl: './property-detail.page.css',
})
export class PropertyDetailPage {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(PropertyApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly changeDetector = inject(ChangeDetectorRef);

  property: PropertyDetail | null = null;
  selectedImage: PropertyImage | null = null;
  loading = true;
  errorMessage = '';
  failedImages = new Set<number>();

  get queryParamsForBack() {
    return this.route.snapshot.queryParams;
  }

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const slug = params.get('slug');
      const id = Number(params.get('id'));
      const request = slug
        ? this.api.getPropertyBySlug(slug)
        : Number.isInteger(id) && id >= 1
          ? this.api.getProperty(id)
          : null;
      if (!request) {
        this.loading = false;
        this.errorMessage = 'La referencia del inmueble no es válida.';
        return;
      }
      this.loading = true;
      this.errorMessage = '';
      request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (property) => {
          this.property = property;
          this.selectedImage = property.images.find((image) => image.isCover) ?? property.images[0] ?? null;
          this.loading = false;
          this.changeDetector.detectChanges();
        },
        error: () => {
          this.property = null;
          this.loading = false;
          this.errorMessage = 'No se pudo cargar el detalle. El inmueble puede no estar disponible en la API local.';
          this.changeDetector.detectChanges();
        },
      });
    });
  }

  formatPrice(price: number | null) {
    if (price === null || price === undefined) return 'Consultar';
    return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(price);
  }

  formatFeatureValue(value: string | number | boolean | null, unit?: string | null) {
    if (value === null || value === undefined || value === '') return '—';
    const formatted = typeof value === 'boolean' ? (value ? 'Sí' : 'No') : String(value);
    return unit ? `${formatted} ${unit}` : formatted;
  }

  plainText(value: string | null | undefined) {
    return (value ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/\s+/g, ' ').trim();
  }

  imageFailed(imageId: number) {
    this.failedImages.add(imageId);
  }
}
