# RNF03 · Prueba de carga

Medición del 28 de noviembre de 2026 con Windows 10.0.26200 x64, Intel Core i5-10400 a 2,90 GHz, 16 GiB de RAM y Node v24.14.1. La API y los clientes compartieron proceso en loopback HTTP (127.0.0.1). Se usó una base SQLite temporal con datos demo, sin simulación GPS ni muestras de posición.

`node scripts/carga.cjs` ejecuta la mezcla de seis rutas. Para repetir las mediciones aisladas, ejecutar `node scripts/carga.cjs --solo <tipo>` con `lineas`, `mapa`, `vehiculos`, `llegadas`, `login` o `viaje`. Cada corrida usa 20 clientes concurrentes y 100 operaciones por tipo. El login de preparación queda fuera del cronómetro. Los percentiles usan rango más próximo e incluyen la lectura completa de la respuesta. Hubo cero errores en todas las corridas.

## p95 antes y después (ms)

| Operación | Aislada antes | Aislada después | Mixta antes | Mixta después |
| --- | ---: | ---: | ---: | ---: |
| GET /red/lineas | 47,17 | 39,95 | 972,20 | 41,94 |
| GET /red/mapa | 382,47 | 185,61 | 973,39 | 45,42 |
| GET /red/vehiculos | 61,72 | 37,82 | 987,82 | 43,21 |
| GET /red/paraderos/:id/llegadas | 157,42 | 136,50 | 988,97 | 43,10 |
| POST /auth/login | 5795,68 | 477,62 | 2462,07 | 551,71 |
| GET /viaje/actual | 46,67 | 80,25 | 978,38 | 41,43 |

El monitor del event loop (resolución de 10 ms) registró un p95 de 4049,60 → 21,07 ms en login aislado y de 606,60 → 22,18 ms en carga mixta. Antes del cambio, cada GET aislado tardó menos que en la mezcla. El login aislado reprodujo el bloqueo sin los GET, lo que confirma el coste de ejecutar bcryptjs en el hilo principal.

Las contraseñas se derivan con scrypt asíncrono en el pool de Node. Un worker dedicado verifica bcrypt y el primer login correcto migra el hash sin revocar sesiones. Se probó la migración concurrente y que el tiempo de rechazo de un correo ausente, una contraseña scrypt incorrecta y una bcrypt incorrecta quedó dentro de 100 ms en intentos secuenciales. Se aplica un mínimo de 450 ms al rechazo y se ejecuta scrypt con un hash ficticio para cuentas sin contraseña. La espera en la cola bcrypt bajo concurrencia puede superar ese mínimo.

El mapa reutiliza el JSON serializado mientras se mantengan la red y el estado publicado. Llegadas reutiliza las visitas agrupadas por paradero y descarta recorridos irrelevantes antes de proyectar la posición. La geometría ya se cacheaba por red. `EXPLAIN QUERY PLAN` confirmó que la consulta de vehículos usa el índice parcial de servicios activos y el índice de última posición, y la geometría usa el índice parcial para paradas vigentes. Los barridos de líneas y paraderos leen el catálogo necesario. Se reutilizan las consultas preparadas de catálogo y vehículos.

## Criterio y traspaso

**Las seis rutas medidas cumplen p95 ≤ 2000 ms y cero errores.** La mezcla final se ejecutó a las 05:55:44 UTC y `npm test && node scripts/carga.cjs` terminó con código 0 tras 122 pruebas correctas y 600 operaciones de carga. El umbral de la ERS aplica al catálogo y a la creación y lectura de solicitudes. Queda pendiente medir estas operaciones de solicitudes y la propagación a la bandeja RF14 en ≤ 7 s. Los tiempos corresponden al equipo local y a la red loopback.

## Solicitudes y propagación a la bandeja (13-12-2026)

`node scripts/carga.cjs` ahora agrega una fase de solicitudes. Prepara 100 pasajeros, cada uno con su sesión y su vínculo a BUS001, fuera del cronómetro. Después, 20 clientes concurrentes crean una solicitud por pasajero y leen su comprobante. Mientras tanto, la cuenta del conductor consulta la bandeja cada 5 s, igual que la app. La propagación se mide desde que empieza el envío de cada solicitud hasta la primera consulta de la bandeja que la muestra. La mezcla de seis rutas se ejecutó en la misma corrida.

| Operación | p50 | p95 | p99 | Máximo | Errores |
| --- | ---: | ---: | ---: | ---: | --- |
| GET /red/lineas | 1,09 | 30,13 | 147,04 | 151,85 | 0 |
| GET /red/mapa | 4,01 | 35,41 | 149,72 | 154,10 | 0 |
| GET /red/vehiculos | 1,46 | 30,14 | 145,50 | 150,49 | 0 |
| GET /red/paraderos/:id/llegadas | 1,46 | 31,59 | 146,08 | 151,01 | 0 |
| POST /auth/login | 404,98 | 423,99 | 428,91 | 429,84 | 0 |
| GET /viaje/actual | 1,58 | 28,99 | 146,53 | 151,27 | 0 |
| POST /viaje/solicitudes | 61,10 | 65,50 | 65,87 | 66,24 | 0 |
| GET /viaje/solicitudes/:id | 21,17 | 29,96 | 60,09 | 63,10 | 0 |
| GET /conductor/servicio/solicitudes | 3,72 | 59,29 | 59,29 | 59,29 | 0 |

Las 100 solicitudes llegaron a la bandeja. La propagación tuvo un p50 de 4,92 s, un p95 de 5,08 s y un máximo de 5,08 s, dentro del límite de 7 s. Casi todo ese tiempo corresponde a la espera entre consultas de la bandeja, no a la API.

**RNF03 queda completo:** catálogo, creación y lectura de solicitudes cumplen p95 ≤ 2000 ms con cero errores, y la propagación a la bandeja (RF14) se mantiene en 7 s o menos. Las mediciones son locales y sobre loopback; una red móvil real agrega su propia latencia.
