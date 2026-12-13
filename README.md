# Ideal Casa — prototipo Angular

Prototipo exploratorio para consultar pisos en alquiler en Ronda con la API local existente. Incluye listado, filtros, búsqueda, paginación y detalle. No implementa SSR ni rutas SEO.

## Desarrollo local

El proxy Angular de `proxy.conf.json` envía `/api` a `http://127.0.0.1:3020`.

1. Inicia la API desde `ideal-casa-backend`, usando la SQLite existente y el directorio de fotos legacy para servir las imágenes:

   ```sh
   PORT=3020 DATABASE_PATH=../ideal-casa-database/data/ideal-casa.sqlite LEGACY_MEDIA_ROOT=../ideal-casa-source npm run start:dev
   ```

2. Inicia Angular desde este directorio:

   ```sh
   npm start
   ```

3. Abre `http://localhost:4300/`.

La API debe estar activa antes de abrir la aplicación. Si se usa otro puerto, actualiza el destino del proxy.

## Compilación

```sh
npm run build
```

Angular CLI 22 requiere Node.js 22.22.3 o posterior de la rama 24.15/26. El proyecto conserva los datos y las rutas de imágenes que devuelve la API; el frontend no los modifica.
