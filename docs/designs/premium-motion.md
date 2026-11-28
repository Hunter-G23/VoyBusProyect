# Sistema de Movimiento Premium — VoyBus

Reglas base: **solo `transform` y `opacity`** (GPU/compositor), nunca animar layout (`width`, `height`, `top`, `left`), cero bucles decorativos en reposo, cero bloqueo de interacción (`pointerEvents` inmediato) y todo interrumpible (`stopAnimation` / retarget con spring). `expo-haptics` no está instalado en el proyecto, por lo que no se agrega dependencia nueva.

## Tokens de la casa (`front/src/motion.ts`)

| Token | Valor | Uso |
| --- | --- | --- |
| `press` / `pressOut` | `120 ms` / `150 ms` | Feedback táctil al presionar y soltar (`pressScale: 0.97`) |
| `fast` / `base` | `160 ms` / `200 ms` | Foco de campos, estado `busy` de botones, chips y controles |
| `screen` / `enter` | `210 ms` / `240 ms` | Entradas de pantallas, pasos, avisos y listas |
| `exit` | `140 ms` | Salidas más cortas y asimétricas (`StepTransition`, `Launch`, píldoras) |
| `sheet` / `appIn` / `theme` | `320 ms` / `320 ms` / `220 ms` | Panel inferior del mapa, entrada tras `Launch`, cambio Costa/Pulso |
| `reduced` | `120 ms` | Fundido de opacidad sin desplazamiento cuando reducir movimiento está activo |
| `staggerDelays` | `[0, 45, 80, 110, 135, 155] ms` | Stagger corto no uniforme (brechas decrecientes, < 300 ms percibidos) |
| `easeOut` (`easing`, `pressEasing`) | `cubic-bezier(0.23, 1, 0.32, 1)` | Curva de salida firme para pulsaciones, entradas y salidas |
| `easeInOut` | `cubic-bezier(0.77, 0, 0.175, 1)` | Transiciones continuas en pantalla |
| `sheetEasing` | `cubic-bezier(0.32, 0.72, 0, 1)` | Asentamiento tipo iOS del panel del mapa |
| `panelSpring` | `{ damping: 24, stiffness: 260, mass: 0.9 }` | Indicador activo de pestañas, `Segmented`, marca inicial y `PhotoStep` |

## Dónde se usan

- **`front/src/motion.ts`**: `usePressScale` / `ScalePressable` (0.97, reseteo seguro al deshabilitar), `ScreenFade` direccional (`up`/`down`/`left`/`right`), `StepTransition` direccional con salida corta (`140 ms`), `useChoreography` (roles `lead`/`support`/`fade`), `useListEntrance` y `ScrollReveal` (`260 ms`, `16 px`).
- **`front/src/ui.tsx`**:
  - `Button`: escala `0.97` y transición cruzada texto ↔ spinner sin cambiar ancho (`160 ms` entrada / `140 ms` salida).
  - `Segmented`: píldora activa con deslizamiento direccional (`panelSpring`) + escala suave (`0.94 → 1`).
  - `MenuRow` y `LinePlate`: escala táctil y empuje sutil de chevron (`3 px`) al presionar/pasar cursor; `StatusDot` con pulso único al montar (sin bucle infinito).
  - `StatusChip`: transición cruzada con escala (`0.94 ↔ 1`) y traslación vertical (`3 px`).
  - `Field`: anillo de foco animado (`opacity` + `scale 0.99 → 1`), entrada de alerta y micro-sacudida horizontal (`210 ms`) al aparecer error.
  - `Notice` y `Empty`: entrada `useFadeSlideEntrance` (`240 ms easeOut`) y asentamiento del ícono.
  - `SkeletonRows` y `front/src/MapLoading.tsx`: barrido horizontal sobrio (`translateX`) solo durante carga activa.
  - `Avatar`: fundido y escala (`0.95 → 1`) cuando decodifica la foto sobre la silueta base.
- **`front/App.tsx`**: `TabBar` con cápsula e indicador superior deslizante (`panelSpring`), ícono activo con resorte suave y `ScreenFade` direccional según orden de pestaña o subpantalla.
- **Coreografía inicial**: `Launch.tsx` (marca con `panelSpring` + letras escalonadas, `560 ms`, sin bloquear toques al estar listo), `CoastHero.tsx` (fondo + título `lead` + subtítulo `support`), `Auth.tsx` (`StepTransition` direccional + `useChoreography`), `PhotoStep.tsx` (avatar con `panelSpring` + textos + acciones) y `Lines.tsx` (controles, catálogo inicial, detalle y paraderos).

## Reducir movimiento

`useReducedMotion()` combina `AccessibilityInfo` (`prefers-reduced-motion`) con `reduceMotion` de `usePreferences` (`system` | `on` | `off`). Cuando está activo: se eliminan `translate`, `scale`, `rotate`, springs, staggers y shimmer, dejando únicamente fundidos de opacidad (`120 ms`) o estado estático.
