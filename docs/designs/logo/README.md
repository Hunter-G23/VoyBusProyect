# Logo VoyBus

VoyBus ayuda a quienes se mueven en micro por Antofagasta. Los tres conceptos usan geometría simple y conservan el rayo eléctrico de la identidad Costa y Pulso.

| Concepto | Idea | Lectura a 16 px |
| --- | --- | --- |
| [Micro eléctrica](01-micro-electrica.svg) | El rayo calado hace de parabrisas en el frente de una micro. | El rayo y la separación entre ruedas se distinguen en una sola tinta y en reverso. |
| [Paradero](02-paradero.svg) | Una señal de parada con un rayo calado y un poste ancho. | La base mantiene la silueta, pero el rayo pierde definición antes que en la micro. |
| [V de recorrido](03-v-de-recorrido.svg) | La V del logo anterior incorpora un quiebre eléctrico en el brazo derecho. | La inicial sigue siendo clara. La referencia a la micro es indirecta. |

**Elegido: Micro eléctrica.** La silueta frontal sitúa la marca en el transporte público y el rayo ocupa el centro de la figura. El calado revela el fondo y permite usar el mismo dibujo con una tinta sobre blanco, en reverso y con el teñido de la app.

En Costa, la acción azul `#123FC4` va sobre el fondo marfil `#FFFEFA`. En Pulso, la acción lima `#C8F477` va sobre el fondo `#0D191F`. Los colores GTFS siguen identificando recorridos.

## Pruebas

Abre la [hoja de pruebas](pruebas.html) en un navegador. Compara la escala de 16 a 256 px, la ampliación de píxeles, la tinta negra, el reverso blanco y los fondos Costa y Pulso. La auditoría de la skill dejó el original final sin hallazgos. El export adaptativo mantiene todo el dibujo dentro del círculo seguro central de 66 dp de un lienzo de 108 dp.

## Traspaso

El original está en [front/assets/logo-mark.svg](../../../front/assets/logo-mark.svg). Los PNG de la app conservan sus tamaños de 112 × 96, 224 × 192 y 336 × 288 px. El icono y el foreground adaptativo son de 1024 × 1024 px, el favicon de 48 × 48 px y la imagen de inicio de 512 × 512 px.

Expo 58 registra la imagen de inicio en `web.splash`. Queda pendiente habilitarla y comprobarla en compilaciones nativas. Ese paso requiere incorporar el plugin `expo-splash-screen`. [Documentación de Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/splash-screen/#configuration)
