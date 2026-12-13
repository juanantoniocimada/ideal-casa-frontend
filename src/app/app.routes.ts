import { Routes } from '@angular/router';
import { PropertyListPage } from './pages/property-list/property-list.page';
import { PropertyDetailPage } from './pages/property-detail/property-detail.page';

export const routes: Routes = [
  { path: '', component: PropertyListPage, title: 'Pisos en alquiler en Ronda | Ideal Casa' },
  { path: 'properties/:id', component: PropertyDetailPage, title: 'Inmueble | Ideal Casa' },
  { path: '**', redirectTo: '' },
];
