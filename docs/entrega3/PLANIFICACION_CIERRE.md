# Planificación al cierre de la entrega 3

Actualización: 9 de diciembre de 2026. Rama: `codex/rediseno-movilidad`, último commit 9e378dd del 28-11-2026. RF40 a RF45 y estos documentos están en el árbol de trabajo, sin commit.

Las fechas salen de `git log --all --date=short`. Se excluyen los dos commits automáticos «time-machine» del 09-12-2026, que son instantáneas de una herramienta y no trabajo del equipo. El responsable es el autor de los commits: Juan (SinLeekeUCN y SinLeekeUcn, mismo correo) o Benjamin (Hunter-G23). Cuando git no muestra autor se escribe «Equipo». Git no registra trabajo sin commit, como revisión, documentos externos o ensayos. El equipo debe completar ese reparto si corresponde.

![Gantt del proyecto](gantt.png)

## Fases reales

| Fase | Fechas reales (git) | Requisitos | Responsable según git | Avance real |
| --- | --- | --- | --- | --- |
| Repositorio inicial y README | 25-09 a 04-10 | Entrega 1 | Benjamin (9 commits) | Hecho |
| Sin commits en el repositorio | 05-10 a 10-11 | — | — | Cinco semanas sin cambios versionados |
| ERS 1.0 y flujo base | 11-11 | RF01, RF02, RF04–RF06, RF08–RF10, RF14 | Juan | 9 de 9 RF con 30 pruebas de API y 2 E2E |
| Paleta, planificación y presentación E2 | 12-11 a 17-11 | Paleta 1.0, gestión | Juan | Hecho. Se versionó el 17-11, después de la fecha de entrega indicada (16-11) |
| v2: datos GTFS, mapa, favoritos y perfil | 17-11 a 24-11 | RF07, RF23–RF25, RF27, RF28, RF33, RF34, RF36 | Juan | Unida a main el 24-11 (72 pruebas de servidor y 30 E2E según el registro del equipo) |
| v3 Costa/Pulso y trazados fieles | 24-11 a 25-11 | RF24, RNF09, RF26 | Juan | Hecho. RF26 queda parcial |
| Olas 1 a 7 con agentes | 28-11 | RF11–RF13, RF15–RF22, RF29–RF32, RF35, RF37–RF39, RNF03, RNF07 | Juan (35 commits, código generado por agentes que él coordinó, ver .orquestar/) | 122 pruebas de servidor, verificación de tipos y 80 E2E según .orquestar/cerebro.md |
| ERS 3.0 y 3.1 | 28-11 | RF01–RF39 | Juan | Hecho |
| Sin commits en el repositorio | 29-11 a 08-12 | — | — | Sin cambios versionados |
| RF40–RF45 | 09-12 | Turnos, incidencias, GPS, QR, monitoreo y comunicados | Equipo (sin commit) | En curso. Esquema, tipos y dependencias en el árbol de trabajo |
| Documentos de cierre E3 | 09-12 | ERS 3.2, modelo, matriz, tablero y guion | Equipo (sin commit) | En curso |
| Pruebas en teléfono | Sin fecha | P01, P18, RF26, RF35, RF37, RF42, RF43 | Equipo | Pendiente |
| Unión a main, commit de entrega, video y correo al cliente | Sin fecha | Entrega | Equipo | Pendiente. main está 51 commits detrás de la rama |

Estado al cierre: 42 de 45 RF implementados, 3 parciales (RF26, RF35, RF37) y 0 sin implementar. RNF: 6 de 9 cumplidos y 3 parciales (RNF02, RNF03, RNF05). El detalle por ID está en [matriz-trazabilidad.xlsx](matriz-trazabilidad.xlsx).

## Hitos

| Hito | Fecha | Fuente |
| --- | --- | --- |
| Entrega 1 | Por confirmar. El último commit de la etapa es del 04-10-2026 | git |
| Entrega 2 | 16-11-2026 | docs/entrega2/PLANIFICACION.md |
| Entrega 3 | Cierre de documentos el 09-12-2026. Fecha oficial por confirmar | Este documento |

## Plan contra lo ejecutado

docs/IMPLEMENTATION-PLAN.md, del 25-11, estimó de 4 a 5 semanas para cerrar la v3.

| Paso del plan | Plan | Real |
| --- | --- | --- |
| P01 Prueba en iPhone | Fase 0, semana 1 | Pendiente |
| P02 Revisar 16 tramos GTFS en terreno | Fase 0 | Pendiente. Tramos listados en docs/designs/gtfs-tramos.md |
| P03 Unir la v3 a main | Fase 0 | Pendiente. main se quedó en el merge del 24-11 |
| P04–P07 RF11 y RF12 | Fase 1, 1 semana | Hecho el 28-11 |
| P08–P11 RF13 y RF15 | Fase 2, 1 a 2 semanas | Hecho el 28-11 |
| P12–P16 RF16 a RF18 | Fase 3, 1 a 2 semanas | Hecho el 28-11 |
| P17 RNF03 | Fase 4 | Parcial. Faltan las solicitudes y la propagación a la bandeja |
| P18 RNF05 en teléfono | Fase 4 | Pendiente |
| P19 README reproducible | Fase 4 | Hecho el 28-11 (ola carga-readme) |
| P20–P23 Carga del mapa, logo de Google, animaciones de Ayuda, doble verificación en Expo Go | Siguiente iteración | Sin cierre en git. MapLoading.tsx tiene cambios sin commit |
| RF40–RF45 | No estaban en el plan | Agregados por la rúbrica de Entrega 3 |

## Desviaciones

1. Alcance. La ERS pasó de 18 RF en la versión 1.0 a 45 RF en la 3.2: 19 en la 3.0, 2 en la 3.1 y 6 en la 3.2. Los RF40–RF45 se agregaron al final porque los pide la rúbrica de Entrega 3.
2. Fechas. Los documentos de Entrega 2 se versionaron el 17-11, un día después de la fecha de entrega indicada. Hubo dos períodos sin commits: del 05-10 al 10-11 y del 29-11 al 08-12.
3. Plan comprimido. Las fases 1 a 3 del plan, estimadas en 3 a 5 semanas, se hicieron el 28-11 en olas paralelas de agentes. Lo que requiere dispositivo o personas no avanzó: iPhone, revisión de tramos en terreno, lector de pantalla y unión a main.
4. Paleta. La paleta 1.0 se reemplazó por Costa/Pulso el 24-11 sin aprobación del cliente registrada.
5. Reparto. Desde el 11-11 todos los commits son de un mismo autor. El reparto real debe declararse en la presentación.
6. Gestión. No hay evidencia de un tablero en línea. TABLERO.md y tablero.csv son el estado exportado.

## Incidencias resueltas

| Fecha | Incidencia | Solución | Fuente |
| --- | --- | --- | --- |
| 11-11 | backend/.env estaba versionado | Se excluyó la configuración local y se retiró el archivo | commit «fix(git): excluir la configuración local…» |
| 17-11 | El contrato de líneas cambió al cargar el GTFS, la foto se limitaba antes de autenticar y el token seguía válido al salir | Corrección de revisión y revocación al cerrar sesión (RF03) | commit «fix(api): conservar el contrato de líneas…» |
| 24-11 | El token de color `error` del tema pisaba el estado de error de almacenamiento | El proveedor expone `storageError` | .orquestar/cerebro.md |
| 25-11 | El trazado GTFS muestreado 1 de cada N se desviaba hasta 471 m | Douglas-Peucker con 5 m de tolerancia y prueba en gtfs.test.js (RNF09) | .orquestar/cerebro.md |
| 25-11 | El único GTFS oficial de la DTPR (Antofagasta20250307) está vencido | La app avisa la vigencia y el desvío de la 129. Hay un script para regenerar los datos | .orquestar/cerebro.md |
| 28-11 | Login con p95 de 5795,68 ms porque bcryptjs bloqueaba el hilo principal | scrypt asíncrono con migración perezosa. p95 de 477,62 ms aislado | docs/entrega3/RNF03-carga.md |
| 28-11 | Quitar con `--force` los worktrees de las olas borró el node_modules del repositorio, enlazado desde ellos | Reinstalación. Regla: quitar los enlaces antes de borrar un worktree | .orquestar/cerebro.md |
| 28-11 | El sandbox de Codex no tiene red: no instala dependencias ni corre Playwright | Instalar antes de la ola y compartir node_modules. El coordinador corre los E2E | .orquestar/cerebro.md |
| 28-11 | Antigravity sin ola.py no podía escribir archivos en modo headless | Lanzarlo siempre con ola.py | .orquestar/cerebro.md |

Siguen abiertas P20 (carga del mapa en Expo Go) y P23 (la doble verificación no aparece en Expo Go), registradas en docs/IMPLEMENTATION-PLAN.md.

## Aprendizajes

1. Un contrato escrito antes de repartir el trabajo (auth, perfil, viaje, confirmaciones y entrega3) permitió que varios agentes programaran en paralelo sin chocar en la API.
2. Las pruebas en web no reemplazan al teléfono. Ubicación, cámara, lector de pantalla, Google nativo y la carga del mapa fallaron o quedaron sin probar en Expo Go aunque los E2E pasaban.
3. Medir antes de optimizar: la prueba de carga encontró el bloqueo de bcrypt, que ninguna prueba funcional mostraba.
4. Hay que verificar los datos abiertos. El GTFS oficial estaba vencido y el muestreo simple deformaba los trazados. Una prueba con tolerancia en metros evitó repetir el error.
5. Los worktrees con enlaces y los sandboxes sin red necesitan reglas escritas. Hoy están en .orquestar/cerebro.md.
6. Hacer commit seguido. Los dos períodos sin commits y RF40–RF45 sin versionar dificultan demostrar el avance y el aporte de cada integrante.
7. La gestión con el cliente debe quedar en evidencia. Un borrador de correo no enviado no sirve como aprobación.

## Pendiente para el equipo

- Fijar la fecha oficial de Entrega 1 y Entrega 3 en el Gantt.
- Hacer commit de RF40–RF45 y de estos documentos, unir a main y registrar el hash entregado.
- Probar en teléfono P01, P18, RF26, RF37, RF42 y RF43 y actualizar la matriz.
- Enviar el correo al cliente y registrar la respuesta en la ERS 3.2 (sección Aprobaciones del cliente).
- Configurar el tablero en línea importando tablero.csv o declarar que no se usó.
- Grabar el video según GUION_VIDEO.md y agregar el enlace.
