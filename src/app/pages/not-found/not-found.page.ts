import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
  <main style="max-width:760px;margin:4rem auto;padding:0 1rem;font-family:system-ui,sans-serif;">
    <p><a routerLink="/">Ideal Casa</a></p>
    <h1>Página no encontrada</h1>
    <p>La dirección no existe o ya no está disponible.</p>
    <p><a routerLink="/">Volver a la portada</a></p>
  </main>
  `,
})
export class NotFoundPage {}
