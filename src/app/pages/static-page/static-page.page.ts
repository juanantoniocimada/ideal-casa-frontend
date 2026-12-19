import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

const PAGES: Record<string, { title: string; body: string[] }> = {
  'quienes-somos': {
    title: '¿Quiénes somos?',
    body: [
      'Ideal Casa es una inmobiliaria en Ronda (Málaga).',
      'El contenido completo de esta página se migrará desde la web anterior cuando esté disponible la fuente.',
    ],
  },
  servicios: {
    title: 'Servicios',
    body: [
      'Servicios inmobiliarios en Ronda y alrededores.',
      'El contenido completo de esta página se migrará desde la web anterior cuando esté disponible la fuente.',
    ],
  },
  blog: {
    title: 'Blog',
    body: ['No hay artículos disponibles en este momento.'],
  },
  contactenos: {
    title: 'Contacto',
    body: [
      'Ideal Casa, Ronda (Málaga).',
      'Teléfono: 952 87 36 97',
      'Email: info@ideal-casa.es',
    ],
  },
};

@Component({
  selector: 'app-static-page',
  imports: [CommonModule, RouterLink],
  template: `
  <main style="max-width:760px;margin:4rem auto;padding:0 1rem;font-family:system-ui,sans-serif;">
    <p><a routerLink="/">Ideal Casa</a> · <a routerLink="/pisos-ronda/">Inmuebles</a></p>
    <h1>{{ page.title }}</h1>
    <p *ngFor="let paragraph of page.body">{{ paragraph }}</p>
    <p *ngIf="key === 'contactenos'"><a href="tel:+34952873697">Llamar</a> · <a href="mailto:info@ideal-casa.es">Enviar email</a></p>
  </main>
  `,
})
export class StaticPage {
  private readonly route = inject(ActivatedRoute);
  readonly key = String(this.route.snapshot.data['pageKey'] ?? 'blog');
  readonly page = PAGES[this.key] ?? PAGES['blog'];
}
