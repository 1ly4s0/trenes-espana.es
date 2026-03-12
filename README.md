# Trenes España Tiempo Real

Visor web que muestra trenes de larga y media distancia sobre un mapa de España, con actualización continua y foco por tren/ruta.

## Qué ve el usuario

- Mapa interactivo con trenes activos.
- Estado de retraso por color.
- Lista de trenes y rutas activas.
- Foco de mapa al seleccionar un tren.
- Vista de ruta individual o de todas las rutas.
- Páginas legales (`terms.html` y `privacy.html`).

## Cómo funciona por dentro

- `js/app.js` gestiona mapa, filtros, rutas, tarjetas y refrescos.
- La app consulta:
  - `flotaLD.json` para posiciones y estado.
  - `trenesConEstacionesLD.json` para trazados y paradas.
- El frontend usa un proxy en misma origen para evitar CORS:
  - `GET /trenes/api/renfe?url={url}`

## Arquitectura recomendada para tiempo real

No usar GitHub Pages como entorno principal si necesitas datos en segundos.

Usa hosting con funciones edge/serverless (por ejemplo Cloudflare Pages + Functions) y expón:

- `functions/api/renfe.js`
- `worker.js` (entrypoint compatible con Cloudflare Workers)

El endpoint filtra host/rutas permitidas de Renfe, desactiva caché fuerte y devuelve cabeceras CORS correctas.
Publica el Worker en la ruta `https://tu-dominio/trenes/*`.

## Estructura del proyecto

- `index.html`: entrada principal.
- `css/styles.css`: estilos y responsive.
- `js/app.js`: lógica del visor y refresco de datos.
- `functions/api/renfe.js`: proxy edge para producción en vivo.
- `worker.js`: entrypoint Worker.
- `data/estaciones.geojson`: catálogo de estaciones.
- `terms.html`: términos y condiciones.
- `privacy.html`: política de privacidad.

## Uso local

```bash
npx serve .
```

Abre la URL local que te muestre el servidor.

Para datos en vivo en local, expón también `/trenes/api/renfe` o define `window.__RENFE_PROXY_BASE__`.

## Créditos

Desarrollado bajo **TECNO BROS Studios**.

- Autor: **1ly4s0**
- Web: `https://tecnobros.es`
