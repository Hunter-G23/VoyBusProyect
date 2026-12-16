# Prueba en iPhone: lo que falta para cerrar NF03 y NTF-002

Levanta la API con `npm run dev:api` y la app con `npm run dev:app`, y escanea el QR con Expo Go. Marca cada punto y anota el resultado. Si falla algo, anota en qué pantalla.

## NF03: VoiceOver (Ajustes > Accesibilidad > VoiceOver)

- [ ] Mapa: al deslizar, VoiceOver lee cada micro con su línea, sentido y estado. El botón «Mi ubicación» tiene nombre.
- [ ] Pestañas: lee «Mapa», «Líneas», «Favoritos» y «Mi viaje» e indica cuál está seleccionada.
- [ ] Líneas: lee el número, el nombre y el estado de cada línea. El buscador se anuncia como campo de búsqueda.
- [ ] Ingreso y registro: cada campo lee su etiqueta. Los errores se anuncian al aparecer.
- [ ] Mi viaje: se puede vincular escribiendo el código, elegir un paradero y enviar la solicitud solo con VoiceOver. El comprobante anuncia el cambio de estado.
- [ ] Conductor: la bandeja lee cada paradero con su número de solicitudes. «Reconocida» y «Atendida» se pueden activar.
- [ ] Perfil > Preferencias: con el texto en «Muy grande», ninguna pantalla corta texto ni tapa botones.
- [ ] Con «Reducir movimiento» activado en el iPhone, la pantalla de inicio y el cambio de pestaña no se deslizan.

## NTF-002: avisos locales

- [ ] Perfil > Notificaciones: activa «Estado de mis solicitudes» y acepta el permiso de iOS.
- [ ] Envía una solicitud de parada. Desde otro dispositivo, como conductor, márcala «Reconocida». Llega el aviso al iPhone con la app abierta.
- [ ] Activa «Estado de líneas favoritas». Desde el panel de administración, cambia el estado de una línea favorita. Llega el aviso.
- [ ] Niega el permiso en Ajustes de iOS. Al activar un aviso, la app muestra «No se activaron las notificaciones. Revisa el permiso en los ajustes del dispositivo.»

Cuando todo esté marcado, cambia NF03 y NTF-002 a «Completo» en la ERS 4.0 y la R a «C» en la matriz.
