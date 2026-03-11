# Trenes Espana Tiempo Real

Proyecto web estatico que muestra trenes de larga y media distancia en Espana sobre un mapa, con actualizacion periodica y visualizacion de rutas activas.

Esta pensado para publicarse tal cual en GitHub Pages, sin backend.

## Que ve el usuario

- Mapa interactivo de Espana con trenes en tiempo real.
- Estado de trenes (en hora o con retraso).
- Busqueda y filtros por tipo de servicio, retraso y accesibilidad.
- Lista de trenes con modo resumen y opcion de ver todos.
- Rutas activas dibujadas en el mapa.
- Foco de ruta al seleccionar un tren.
- Paginas legales incluidas (`terms.html` y `privacy.html`).

## Como funciona por dentro

- `js/app.js` es el motor principal.
- Se consulta periodicamente la flota de trenes (`flotaLD.json`) para posiciones y estado.
- Se consultan rutas (`trenesConEstacionesLD.json`) para dibujar trazados y paradas.
- El mapa usa Leaflet y clustering para mantener buena experiencia con muchos trenes.
- El sistema intenta varias fuentes en fallback para evitar bloqueos de CORS en entornos estaticos.
- Las estaciones se leen desde `estaciones.geojson` para resolver codigos a nombres.

## Estructura del proyecto

- `index.html`: entrada principal de la aplicacion.
- `css/styles.css`: estilos globales, responsive y componentes visuales.
- `js/app.js`: logica de datos, mapa, filtros, rutas y UI.
- `js/ga4.js`: analitica del sitio.
- `terms.html`: terminos y condiciones.
- `privacy.html`: politica de privacidad.
- `estaciones.geojson` y `data/estaciones.geojson`: catalogo de estaciones.

## Como usarlo en local

Al ser estatico, solo necesitas levantar un servidor simple en la carpeta del proyecto.

Ejemplo:

```bash
npx serve .
```

Despues abre la URL local que te indique el servidor.

## Publicacion en GitHub Pages

1. Sube el contenido del proyecto al repositorio.
2. En GitHub, activa Pages desde la rama principal y carpeta raiz.
3. Espera el despliegue y abre la URL publica de Pages.

## Creditos

Desarrollado bajo **TECNO BROS Studios**.

- Autor: **1ly4s0**
- Web: `https://tecnobros.es`
