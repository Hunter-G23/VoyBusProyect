# Carga inicial del mapa (P20)

## Causa raíz

1. El esqueleto dibujaba una geografía inventada (franja de mar al 18 %, costa con óvalos recortados, calles rotadas con porcentajes). No coincidía con el mapa real: el mar real ocupa casi la mitad izquierda en el zoom 13. Durante el fundido de 250 ms se veían dos mapas distintos superpuestos, y las calles cambiaban de ángulo y largo según el alto de la pantalla (en iPhone se veían estiradas o cortadas).
2. Al llegar `loaded`, el esqueleto cambiaba su propio contenido justo durante el fundido: `loading=false` quitaba de golpe la banda de barrido y la píldora. Ese corte se veía a través del mapa semitransparente como un parpadeo.
3. En cargas rápidas (con caché), la píldora «Cargando mapa…» entraba y salía en menos de 300 ms.

## Secuencia nueva

1. Primer cuadro: el contenedor, el `WebView` (`backgroundColor`), el `html/body` del WebView y el esqueleto usan el mismo `mapPalette(scheme).land`, que también es el color de la capa `background` del estilo. Así no hay flash blanco ni negro ni cambio de color.
2. El esqueleto es solo ese color, con un barrido suave y ancho (7 franjas graduadas, `translateX`). La píldora aparece después de `spinnerDelay` (300 ms) con su entrada normal.
3. El mapa se monta oculto (`opacity 0`, sin toques). `loaded` llega cuando el estilo, las capas de paraderos y recorridos y los primeros tiles ya están pintados (`load`/`idle`).
4. Un solo fundido del mapa de 0 a 1 (250 ms) sobre el esqueleto, que no cambia mientras dura. Después el esqueleto se desmonta.
5. Con reducir movimiento: no hay barrido ni fundido. El mapa aparece de una vez sobre el mismo color.

## Archivos

- `front/src/MapLoading.tsx`: esqueleto con el color de tierra liso, sin prop `loading`, y píldora diferida.
- `front/src/MapCanvas.tsx` y `front/src/MapCanvas.web.tsx`: renderizan `<MapLoading />` sin cambiarlo durante el fundido. Se quitó el estado `loading`, que no se usaba en nativo.

## Verificación

- Web a 390 × 844, claro y oscuro: capturas antes/después en `.orquestar/logs/mapa-loading-v2/` (`antes-*`, `despues-*`; `a*` = esqueleto, `b*` = fundido).
- iPhone (Expo Go): pendiente. Revisar que no haya flash blanco al abrir la pestaña Mapa y que el cambio de tema no deje el mapa en blanco.
