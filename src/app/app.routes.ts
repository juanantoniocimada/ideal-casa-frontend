import { Routes, UrlSegment } from '@angular/router';
import { PropertyListPage } from './pages/property-list/property-list.page';
import { PropertyDetailPage } from './pages/property-detail/property-detail.page';

export function legacyPropertyMatcher(segments: UrlSegment[]) {
  if (segments.length !== 1) return null;
  const match = /^(.+)\.html$/.exec(segments[0].path);
  if (!match) return null;
  return { consumed: segments, posParams: { slug: new UrlSegment(match[1], {}) } };
}

export function legacyCategoryMatcher(segments: UrlSegment[]) {
  if (segments.length < 1) return null;
  const last = segments[segments.length - 1].path;
  if (last.endsWith('.html') || last.endsWith('.htm')) return null;
  if (segments[0].path === 'properties' || segments[0].path === 'api') return null;
  const path = segments.map((segment) => segment.path).join('/');
  return { consumed: segments, posParams: { categoryPath: new UrlSegment(path, {}) } };
}

export const routes: Routes = [
  { path: '', component: PropertyListPage, title: 'Pisos en alquiler en Ronda | Ideal Casa' },
  { path: 'index.php', redirectTo: '', pathMatch: 'full' },
  { path: 'properties/:id', component: PropertyDetailPage, title: 'Inmueble | Ideal Casa' },
  { matcher: legacyPropertyMatcher, component: PropertyDetailPage, title: 'Inmueble | Ideal Casa' },
  { matcher: legacyCategoryMatcher, component: PropertyListPage, title: 'Inmuebles | Ideal Casa' },
  { path: '**', redirectTo: '' },
];
