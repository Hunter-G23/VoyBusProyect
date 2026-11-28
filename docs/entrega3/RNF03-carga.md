# RNF03: prueba de carga

Fecha: 2026-11-28T05:36:18.543Z. Equipo: Windows_NT 10.0.26200, x64, Intel(R) Core(TM) i5-10400 CPU @ 2.90GHz, 16 GiB RAM; Node v24.14.1. Red: loopback HTTP 127.0.0.1, API y clientes en el mismo proceso. Base temporal con seed, GPS simulado desactivado.

20 clientes concurrentes, 100 operaciones por tipo; tiempos en milisegundos, incluyendo lectura de la respuesta. Percentiles por rango más próximo; errores incluidos en los tiempos.

| Operación | p50 | p95 | p99 | Máximo | Errores |
| --- | ---: | ---: | ---: | ---: | --- |
| GET /red/lineas | 861.74 | 991.05 | 1013.39 | 1271.64 | 0 |
| GET /red/mapa | 858.15 | 989.62 | 1015.43 | 1272.65 | 0 |
| GET /red/vehiculos | 845.80 | 980.81 | 991.05 | 1015.78 | 0 |
| GET /red/paraderos/:id/llegadas | 865.98 | 989.67 | 1015.61 | 1305.80 | 0 |
| POST /auth/login | 1855.61 | 2402.71 | 2507.60 | 2522.87 | 0 |
| GET /viaje/actual | 867.41 | 987.20 | 1003.54 | 1042.32 | 0 |

Resultado: **no cumple** el criterio aplicado de p95 ≤ 2000 ms y 0 errores en todas las rutas medidas. La ERS establece el límite para catálogo y creación/lectura de solicitudes; esta prueba incluye rutas adicionales y no mide solicitudes ni la propagación a la bandeja (≤ 7 s), que quedan pendientes. Loopback no representa una red real.
