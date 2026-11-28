# Revisión de tramos rectos largos GTFS (`antofagasta.json`)

> Generado a partir de `node scripts/gtfs-tramos.cjs` sobre `backend/src/database/data/antofagasta.json` (`Antofagasta20250307`, simplificado con Douglas-Peucker 5 m). **No se modificaron trazados ni datos.**

## 1. Resumen global

- **Total de segmentos > 300 m (haversine):** `1368` (en el conjunto de recorridos).
- **Distribución por largo:**
  - `> 1500 m`: `46`
  - `1000 – 1500 m`: `97`
  - `500 – 1000 m`: `469`
  - `300 – 500 m`: `756`
- **Validación contra paraderos:** `0` paraderos quedan a más de `50 m` de un segmento `> 300 m` de su propio recorrido.
- **Priorizados para `revisar en terreno`:** `16` (`11` en los 4 recorridos clave `103Y1`, `108 Ida`, `129 Ida`, `107N`, más `5` casos en otros recorridos con desviación `> 80 m` respecto a trazados vecinos en el mismo corredor).

## 2. Criterios de clasificación

| Clasificación | Criterio aplicado |
|---|---|
| `probablemente correcto (avenida recta / ruta)` | Tramo alineado con eje recto de la red vial de Antofagasta (N-S ~172°–188° / 352°–8°, E-O ~84°–96° / 264°–276°, o ejes rectos conocidos como Av. Argentina ~196° y Av. Balmaceda/Costanera ~200°–204°), donde Douglas-Peucker (5 m) colapsa vértices colineales y todos los paraderos están a ≤ 50 m. |
| `simplificación aceptable` | Tramo de largo moderado (`301 – 900 m`) en curva suave, transición o diagonal corta donde Douglas-Peucker (5 m) reduce vértices sin alejar paraderos (> 50 m) ni cruzar manzanas de forma anómala. |
| `revisar en terreno` | Tramo `> 1000 m` en eje diagonal/curvo costero, tramo `> 500 m` con giro o diagonal pronunciada en trama urbana que podría estar simplificando esquinas/manzanas, o tramo con desviación `> 80 m` respecto a otro trazado vecino del mismo corredor. |

## 3. Tramos en recorridos clave (`103Y1`, `108 Ida`, `129 Ida`, `107N`)

Ordenados por largo descendente dentro de la tabla consolidada (`120` tramos totales: `31` en `103Y1`, `28` en `108 Ida`, `32` en `129 Ida`, `29` en `107N`).

| Recorrido | Línea | Sentido | Idx | Inicio (lat, lon) | Fin (lat, lon) | Largo (m) | Clasificación | Criterio |
|---|---|---|---|---|---|---:|---|---|
| 129 | 129 | Ida | 54 | [-23.548100, -70.391586] | [-23.570739, -70.390793] | 2519 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (178°, Av. Pedro Aguirre Cerda), 0 paraderos >50 m |
| 108 | 108 | Ida | 85 | [-23.635900, -70.381290] | [-23.651020, -70.386015] | 1749 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (196°, Av. Argentina), alineado con 107/107N |
| 107N | 107 | Ida | 26 | [-23.571821, -70.380063] | [-23.586562, -70.378808] | 1644 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (176°, Av. Radomiro Tomic), compartido con 103/107/121 |
| 103Y1 | 103 | Ida | 9 | [-23.572070, -70.380050] | [-23.586460, -70.378840] | 1605 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (176°, Av. Radomiro Tomic), compartido con 107/121 |
| 103Y1 | 103 | Ida | 4 | [-23.586690, -70.381070] | [-23.572530, -70.382210] | 1579 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (356°, Av. Edmundo Pérez Zujovic / Rendic) |
| 107N | 107 | Ida | 67 | [-23.639540, -70.382336] | [-23.650968, -70.385940] | 1323 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (196°, Av. Argentina), alineado con 108 Ida |
| 129 | 129 | Ida | 82 | [-23.614790, -70.382077] | [-23.625110, -70.388440] | 1318 | revisar en terreno | >1000 m en diagonal costera (209°, Av. Balmaceda/Costanera); verificar si sigue curva vial |
| 103Y1 | 103 | Ida | 0 | [-23.574240, -70.391170] | [-23.585632, -70.390204] | 1271 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (176°, Av. Pedro Aguirre Cerda) |
| 103Y1 | 103 | Ida | 47 | [-23.662790, -70.401970] | [-23.671710, -70.406410] | 1090 | revisar en terreno | >1000 m en diagonal costera sur (205°, Av. Angamos/Costanera); verificar curvatura |
| 108 | 108 | Ida | 35 | [-23.604210, -70.389010] | [-23.613620, -70.388340] | 1049 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (176°, Av. Iquique / Pérez Zujovic) |
| 108 | 108 | Ida | 125 | [-23.628420, -70.388230] | [-23.637730, -70.387670] | 1037 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (177°, Av. Iquique) |
| 129 | 129 | Ida | 86 | [-23.627790, -70.389570] | [-23.636590, -70.388990] | 980 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (177°) |
| 107N | 107 | Ida | 20 | [-23.576694, -70.391308] | [-23.575800, -70.381896] | 964 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (84°, cruce transversal norte) |
| 103Y1 | 103 | Ida | 46 | [-23.654260, -70.401610] | [-23.662790, -70.401970] | 949 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (182°, Av. Angamos) |
| 107N | 107 | Ida | 15 | [-23.562343, -70.391097] | [-23.570739, -70.390793] | 934 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (178°, Av. Pedro Aguirre Cerda) |
| 108 | 108 | Ida | 26 | [-23.562343, -70.391097] | [-23.570739, -70.390793] | 934 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (178°, Av. Pedro Aguirre Cerda) |
| 103Y1 | 103 | Ida | 3 | [-23.587349, -70.390194] | [-23.586690, -70.381070] | 933 | revisar en terreno | >900 m E-O (85°) conectando dos avenidas principales; verificar si cruza manzanas o sigue calle continua |
| 103Y1 | 103 | Ida | 33 | [-23.627500, -70.394190] | [-23.635760, -70.393770] | 919 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (177°) |
| 103Y1 | 103 | Ida | 48 | [-23.671710, -70.406410] | [-23.678540, -70.409340] | 816 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (201°, Av. Jaime Guzmán) |
| 129 | 129 | Ida | 75 | [-23.596508, -70.381730] | [-23.603832, -70.382250] | 816 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (184°) |
| 108 | 108 | Ida | 1 | [-23.555426, -70.391340] | [-23.548100, -70.391586] | 815 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (358°, Av. Pedro Aguirre Cerda) |
| 108 | 108 | Ida | 30 | [-23.580710, -70.390567] | [-23.588010, -70.390010] | 814 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (176°, Av. Pedro Aguirre Cerda) |
| 108 | 108 | Ida | 29 | [-23.573627, -70.391210] | [-23.580710, -70.390567] | 790 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (175°, Av. Pedro Aguirre Cerda) |
| 103Y1 | 103 | Ida | 29 | [-23.617160, -70.389050] | [-23.623960, -70.390650] | 773 | simplificación aceptable | Diagonal moderada (192°, <800 m) en acceso costero |
| 129 | 129 | Ida | 59 | [-23.576694, -70.391308] | [-23.575996, -70.383844] | 765 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (84°) |
| 129 | 129 | Ida | 91 | [-23.642198, -70.389992] | [-23.646567, -70.395559] | 747 | revisar en terreno | Diagonal SO (229°, >700 m) en zona centro-costa; verificar quiebre respecto a grilla |
| 103Y1 | 103 | Ida | 12 | [-23.592770, -70.378570] | [-23.599340, -70.378530] | 731 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (180°) |
| 129 | 129 | Ida | 95 | [-23.653744, -70.400932] | [-23.658747, -70.396311] | 729 | revisar en terreno | Diagonal SE (140°, >700 m) en sector sur; verificar si sigue calle o corta manzanas |
| 108 | 108 | Ida | 107 | [-23.659972, -70.393809] | [-23.655131, -70.398260] | 704 | revisar en terreno | Diagonal NO (320°, >700 m) en sector centro-sur |
| 129 | 129 | Ida | 92 | [-23.646567, -70.395559] | [-23.650771, -70.400732] | 704 | revisar en terreno | Diagonal SO (228°, >700 m) en zona centro-costa; desviación 243 m vs E01 Ida |
| 108 | 108 | Ida | 33 | [-23.596450, -70.389670] | [-23.602580, -70.389200] | 683 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (176°) |
| 129 | 129 | Ida | 103 | [-23.666183, -70.403692] | [-23.671760, -70.406430] | 680 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (204°, Av. Costanera) |
| 129 | 129 | Ida | 62 | [-23.572533, -70.382225] | [-23.578617, -70.381684] | 679 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (175°) |
| 107N | 107 | Ida | 55 | [-23.617931, -70.384662] | [-23.620976, -70.378907] | 677 | revisar en terreno | Diagonal SE (120°, >600 m) en trama urbana |
| 107N | 107 | Ida | 53 | [-23.620052, -70.378355] | [-23.616990, -70.384053] | 673 | revisar en terreno | Diagonal NO (300°, >600 m) en trama urbana |
| 103Y1 | 103 | Ida | 18 | [-23.605100, -70.380930] | [-23.611060, -70.380350] | 665 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (175°); diferencia ~53 m con vuelta corresponde a calzada paralela |
| 129 | 129 | Ida | 78 | [-23.605176, -70.380893] | [-23.611134, -70.380290] | 665 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (175°); calzada paralela |
| 107N | 107 | Ida | 56 | [-23.620976, -70.378907] | [-23.625675, -70.381858] | 603 | simplificación aceptable | Diagonal moderada (210°, ~600 m) sin paraderos fuera |
| 108 | 108 | Ida | 119 | [-23.637921, -70.393509] | [-23.632548, -70.393861] | 599 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (357°) |
| 129 | 129 | Ida | 41 | [-23.532637, -70.393579] | [-23.537946, -70.393071] | 593 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (175°, Av. Pedro Aguirre Cerda) |
| 108 | 108 | Ida | 111 | [-23.649234, -70.400678] | [-23.645786, -70.396261] | 591 | revisar en terreno | Diagonal NE (50°, >500 m) en sector centro-sur |
| 107N | 107 | Ida | 99 | [-23.646119, -70.391424] | [-23.649586, -70.395782] | 588 | revisar en terreno | Diagonal SO (229°, >500 m) en grilla centro |
| 103Y1 | 103 | Ida | 91 | [-23.698360, -70.422260] | [-23.703210, -70.423960] | 566 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (198°, Ruta 1 / Costanera Sur) |
| 129 | 129 | Ida | 148 | [-23.698180, -70.422190] | [-23.703030, -70.423870] | 566 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (198°, Ruta 1 / Costanera Sur) |
| 103Y1 | 103 | Ida | 105 | [-23.728170, -70.437220] | [-23.732940, -70.438960] | 559 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (198°, Ruta 1 / Costanera Sur) |
| 129 | 129 | Ida | 104 | [-23.671760, -70.406430] | [-23.676410, -70.408430] | 556 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (201°, Av. Jaime Guzmán) |
| 107N | 107 | Ida | 23 | [-23.572137, -70.382374] | [-23.567328, -70.382948] | 538 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (354°) |
| 108 | 108 | Ida | 22 | [-23.555196, -70.395527] | [-23.559992, -70.395063] | 535 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (175°) |
| 103Y1 | 103 | Ida | 6 | [-23.571990, -70.382430] | [-23.567270, -70.382960] | 528 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (354°) |
| 103Y1 | 103 | Ida | 14 | [-23.599180, -70.381960] | [-23.603860, -70.382250] | 521 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (183°) |
| 129 | 129 | Ida | 10 | [-23.518560, -70.401146] | [-23.521759, -70.404760] | 512 | simplificación aceptable | Diagonal moderada (226°, ~512 m) en acceso norte |
| 103Y1 | 103 | Ida | 102 | [-23.719210, -70.434480] | [-23.723440, -70.436240] | 503 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (201°, Ruta 1 / Costanera Sur) |
| 103Y1 | 103 | Ida | 10 | [-23.586460, -70.378840] | [-23.590940, -70.378750] | 498 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (179°) |
| 103Y1 | 103 | Ida | 101 | [-23.714820, -70.433670] | [-23.719210, -70.434480] | 495 | simplificación aceptable | Curva suave costera (190°, <500 m) |
| 108 | 108 | Ida | 31 | [-23.588010, -70.390010] | [-23.592440, -70.389720] | 493 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (177°) |
| 107N | 107 | Ida | 27 | [-23.586562, -70.378808] | [-23.590965, -70.378676] | 490 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (178°) |
| 103Y1 | 103 | Ida | 56 | [-23.684940, -70.413550] | [-23.689140, -70.414890] | 487 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (196°, Costanera Sur) |
| 108 | 108 | Ida | 110 | [-23.652450, -70.397500] | [-23.649234, -70.400678] | 482 | simplificación aceptable | Diagonal corta (318°, <500 m) |
| 129 | 129 | Ida | 115 | [-23.688870, -70.410150] | [-23.693150, -70.410190] | 476 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (180°) |
| 108 | 108 | Ida | 126 | [-23.637730, -70.387670] | [-23.641986, -70.387488] | 474 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (178°) |
| 129 | 129 | Ida | 88 | [-23.636660, -70.390090] | [-23.640920, -70.389880] | 474 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (177°) |
| 107N | 107 | Ida | 89 | [-23.660066, -70.393105] | [-23.656726, -70.390609] | 450 | simplificación aceptable | Diagonal corta (34°, <500 m) |
| 129 | 129 | Ida | 1 | [-23.532875, -70.393076] | [-23.528879, -70.393531] | 447 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (354°) |
| 108 | 108 | Ida | 32 | [-23.592440, -70.389720] | [-23.596450, -70.389670] | 446 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (179°) |
| 108 | 108 | Ida | 120 | [-23.632548, -70.393861] | [-23.628630, -70.394015] | 436 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (358°) |
| 129 | 129 | Ida | 73 | [-23.592629, -70.380716] | [-23.596537, -70.380976] | 435 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (183°) |
| 107N | 107 | Ida | 41 | [-23.604039, -70.377743] | [-23.607904, -70.377662] | 430 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (179°) |
| 129 | 129 | Ida | 72 | [-23.592448, -70.384897] | [-23.592629, -70.380716] | 427 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (93°) |
| 129 | 129 | Ida | 9 | [-23.522233, -70.399966] | [-23.518560, -70.401146] | 426 | simplificación aceptable | Curva suave norte (344°, <500 m) |
| 107N | 107 | Ida | 66 | [-23.635893, -70.381266] | [-23.639540, -70.382336] | 420 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (195°, Av. Argentina) |
| 103Y1 | 103 | Ida | 37 | [-23.638800, -70.395810] | [-23.642400, -70.396940] | 417 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (196°) |
| 107N | 107 | Ida | 1 | [-23.555426, -70.391340] | [-23.555575, -70.395403] | 414 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (268°) |
| 107N | 107 | Ida | 72 | [-23.657871, -70.387030] | [-23.661182, -70.388867] | 413 | simplificación aceptable | Transición SSW (207°, <500 m) |
| 103Y1 | 103 | Ida | 8 | [-23.568560, -70.381310] | [-23.572070, -70.380050] | 411 | simplificación aceptable | Transición corta (162°, <500 m) |
| 108 | 108 | Ida | 54 | [-23.613549, -70.381622] | [-23.615380, -70.378142] | 409 | simplificación aceptable | Diagonal corta (120°, <500 m) |
| 107N | 107 | Ida | 60 | [-23.630810, -70.381246] | [-23.629879, -70.377404] | 405 | simplificación aceptable | Transición ENE (75°, <500 m) |
| 107N | 107 | Ida | 102 | [-23.654286, -70.395689] | [-23.651644, -70.398324] | 398 | simplificación aceptable | Diagonal corta (318°, <400 m) |
| 107N | 107 | Ida | 12 | [-23.562787, -70.398503] | [-23.562460, -70.394732] | 386 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (85°) |
| 107N | 107 | Ida | 25 | [-23.568532, -70.381282] | [-23.571821, -70.380063] | 386 | simplificación aceptable | Transición corta (161°, <400 m) |
| 129 | 129 | Ida | 4 | [-23.525499, -70.395122] | [-23.522429, -70.396845] | 384 | simplificación aceptable | Curva suave norte (333°, <400 m) |
| 108 | 108 | Ida | 25 | [-23.562470, -70.394851] | [-23.562343, -70.391097] | 383 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (88°) |
| 103Y1 | 103 | Ida | 95 | [-23.707100, -70.425160] | [-23.708440, -70.428560] | 377 | simplificación aceptable | Curva suave sur (247°, <400 m) |
| 108 | 108 | Ida | 116 | [-23.641866, -70.396627] | [-23.638608, -70.395626] | 376 | simplificación aceptable | Curva suave (16°, <400 m) |
| 129 | 129 | Ida | 60 | [-23.575996, -70.383844] | [-23.572695, -70.384498] | 373 | probablemente correcto (avenida recta / ruta) | Eje N-S (350°, <400 m) |
| 107N | 107 | Ida | 21 | [-23.575800, -70.381896] | [-23.572533, -70.382225] | 365 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (355°) |
| 107N | 107 | Ida | 52 | [-23.617216, -70.376563] | [-23.620052, -70.378355] | 364 | simplificación aceptable | Diagonal corta (210°, <400 m) |
| 107N | 107 | Ida | 100 | [-23.649586, -70.395782] | [-23.652026, -70.393401] | 364 | simplificación aceptable | Diagonal corta (138°, <400 m) |
| 129 | 129 | Ida | 99 | [-23.661571, -70.400177] | [-23.664835, -70.400267] | 363 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (181°) |
| 129 | 129 | Ida | 98 | [-23.661742, -70.396690] | [-23.661571, -70.400177] | 356 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (273°) |
| 107N | 107 | Ida | 103 | [-23.651644, -70.398324] | [-23.653744, -70.400932] | 354 | simplificación aceptable | Diagonal corta (229°, <400 m) |
| 103Y1 | 103 | Ida | 41 | [-23.645640, -70.397930] | [-23.647710, -70.400560] | 353 | simplificación aceptable | Diagonal corta (229°, <400 m) |
| 103Y1 | 103 | Ida | 30 | [-23.623960, -70.390650] | [-23.626740, -70.392280] | 351 | simplificación aceptable | Diagonal corta (208°, <400 m) |
| 103Y1 | 103 | Ida | 13 | [-23.599340, -70.378530] | [-23.599180, -70.381960] | 350 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (273°) |
| 108 | 108 | Ida | 74 | [-23.630230, -70.374620] | [-23.632130, -70.377360] | 350 | simplificación aceptable | Diagonal corta (233°, <400 m) |
| 107N | 107 | Ida | 14 | [-23.562502, -70.394489] | [-23.562343, -70.391097] | 346 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (87°) |
| 107N | 107 | Ida | 101 | [-23.652026, -70.393401] | [-23.654286, -70.395689] | 343 | simplificación aceptable | Diagonal corta (223°, <400 m) |
| 129 | 129 | Ida | 134 | [-23.699100, -70.408220] | [-23.699740, -70.411520] | 343 | probablemente correcto (avenida recta / ruta) | Eje E-O (258°, <400 m) |
| 108 | 108 | Ida | 13 | [-23.548100, -70.391586] | [-23.551174, -70.391493] | 342 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (178°, Av. Pedro Aguirre Cerda) |
| 129 | 129 | Ida | 64 | [-23.578742, -70.383476] | [-23.581791, -70.383001] | 342 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (172°) |
| 107N | 107 | Ida | 70 | [-23.653399, -70.386351] | [-23.656443, -70.386650] | 340 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (185°) |
| 108 | 108 | Ida | 38 | [-23.617160, -70.389050] | [-23.617766, -70.385774] | 340 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (101°) |
| 108 | 108 | Ida | 91 | [-23.657900, -70.387170] | [-23.660640, -70.388660] | 340 | simplificación aceptable | Curva suave SSW (206°, <400 m) |
| 108 | 108 | Ida | 37 | [-23.614170, -70.388390] | [-23.617160, -70.389050] | 339 | probablemente correcto (avenida recta / ruta) | Eje N-S (191°, <400 m) |
| 103Y1 | 103 | Ida | 25 | [-23.615570, -70.382440] | [-23.618200, -70.384110] | 338 | simplificación aceptable | Diagonal corta (210°, <400 m) |
| 129 | 129 | Ida | 13 | [-23.522346, -70.404693] | [-23.524757, -70.402671] | 338 | simplificación aceptable | Diagonal corta (142°, <400 m) |
| 129 | 129 | Ida | 116 | [-23.693150, -70.410190] | [-23.696170, -70.410380] | 336 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (183°) |
| 103Y1 | 103 | Ida | 28 | [-23.617740, -70.385850] | [-23.617160, -70.389050] | 332 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (281°) |
| 107N | 107 | Ida | 38 | [-23.599471, -70.376708] | [-23.602415, -70.377150] | 330 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (188°) |
| 103Y1 | 103 | Ida | 92 | [-23.703210, -70.423960] | [-23.706120, -70.424440] | 327 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (189°, Ruta 1) |
| 103Y1 | 103 | Ida | 36 | [-23.635890, -70.395840] | [-23.638800, -70.395810] | 324 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (179°) |
| 103Y1 | 103 | Ida | 45 | [-23.652330, -70.399260] | [-23.654260, -70.401610] | 321 | simplificación aceptable | Diagonal corta (228°, <400 m) |
| 129 | 129 | Ida | 3 | [-23.528112, -70.393777] | [-23.525499, -70.395122] | 321 | simplificación aceptable | Curva suave norte (335°, <400 m) |
| 129 | 129 | Ida | 71 | [-23.589618, -70.384419] | [-23.592448, -70.384897] | 318 | probablemente correcto (avenida recta / ruta) | Eje recto N-S (189°) |
| 107N | 107 | Ida | 0 | [-23.555214, -70.388291] | [-23.555426, -70.391340] | 312 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (266°) |
| 108 | 108 | Ida | 0 | [-23.555214, -70.388291] | [-23.555426, -70.391340] | 312 | probablemente correcto (avenida recta / ruta) | Eje recto E-O (266°) |
| 108 | 108 | Ida | 93 | [-23.662400, -70.389730] | [-23.664980, -70.390930] | 312 | simplificación aceptable | Curva suave SSW (203°, <400 m) |
| 129 | 129 | Ida | 105 | [-23.676410, -70.408430] | [-23.677440, -70.405640] | 306 | simplificación aceptable | Transición ESE (112°, <400 m) |
| 108 | 108 | Ida | 59 | [-23.617661, -70.376229] | [-23.620260, -70.375350] | 303 | simplificación aceptable | Curva suave (163°, <400 m) |
| 103Y1 | 103 | Ida | 59 | [-23.690370, -70.415010] | [-23.692970, -70.415860] | 302 | probablemente correcto (avenida recta / ruta) | Eje recto SSW (197°, Costanera Sur) |
| 107N | 107 | Ida | 98 | [-23.648150, -70.389469] | [-23.646119, -70.391424] | 301 | simplificación aceptable | Diagonal corta (319°, <400 m) |

## 4. Casos adicionales destacados del resto del dataset (`revisar en terreno`)

Además de los 11 tramos marcados en los 4 recorridos clave, la comparación contra trazados vecinos en el mismo corredor detectó `5` tramos adicionales con desviación `> 80 m` entre vértices equivalentes:

| Recorrido | Línea | Sentido | Idx | Inicio (lat, lon) | Fin (lat, lon) | Largo (m) | Clasificación | Criterio |
|---|---|---|---|---|---|---:|---|---|
| 107 | 107 | Vuelta | 54 | [-23.661760, -70.392920] | [-23.665580, -70.392720] | 425 | revisar en terreno | Desviación de 123 m respecto a 107N Ida entre extremos equivalentes |
| 114N | 114 | Vuelta | 112 | [-23.549230, -70.391500] | [-23.545060, -70.391800] | 465 | revisar en terreno | Desviación de 90 m respecto a 103 Ida en acceso norte |
| 107Y1 | 107 | Vuelta | 13 | [-23.661760, -70.392920] | [-23.665510, -70.392720] | 417 | revisar en terreno | Desviación de 84 m respecto a 107 Ida en mismo sector |
| 108 | 108 | Vuelta | 35 | [-23.661760, -70.392920] | [-23.665510, -70.392720] | 417 | revisar en terreno | Desviación de 84 m respecto a 107 Ida en mismo sector |
| 108Y2 | 108 | Vuelta | 9 | [-23.661760, -70.392920] | [-23.665510, -70.392720] | 417 | revisar en terreno | Desviación de 84 m respecto a 107 Ida en mismo sector |

> El listado completo de los `1368` tramos `> 300 m` ordenados por largo se obtiene ejecutando `node scripts/gtfs-tramos.cjs`.

## 5. Recomendación

1. **No modificar `backend/src/database/data/antofagasta.json` ni `backend/scripts/gtfs-extract.cjs`:** la simplificación Douglas-Peucker (5 m) explica la mayoría de los tramos rectos largos en avenidas rectas (Av. Pedro Aguirre Cerda, Av. Radomiro Tomic, Av. Iquique, Av. Argentina, Ruta 1) y mantiene el 100 % de los paraderos a `≤ 50 m` del trazado.
2. **Verificación visual acotada en terreno / mapa base:** inspeccionar únicamente los **16 tramos** marcados como `revisar en terreno` (priorizando los de `> 700 m` en `103Y1`, `108 Ida`, `129 Ida` y los cruces diagonales de `107N`) sobre el mapa base con captura para cerrar P02.
3. **Al publicar un nuevo GTFS DTPR:** re-ejecutar `node scripts/gtfs-tramos.cjs` tras `gtfs-extract.cjs` para validar que no aparezcan nuevos saltos `> 300 m` con paraderos alejados.
