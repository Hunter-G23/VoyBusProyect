import { registerDictionary } from './index';
const base = {
  es: { title: 'Estado de líneas', intro: 'En modo automático, una línea está activa mientras tenga micros visibles en el mapa. También puedes fijar su estado manualmente.', auto: 'Automático', selector: 'Estado de línea {code}', change: 'Cambiar estado', confirm: 'Confirmar cambio', cancel: 'Cancelar', question: '¿Cambiar la línea {code} a {state}? El cambio será visible para los pasajeros.', questionAuto: '¿Activar el modo automático para la línea {code}? Su estado dependerá de las micros visibles en el mapa.', last: 'Último cambio: {name} · {date}', noChanges: 'Sin cambios registrados.', empty: 'No hay líneas disponibles', emptyHelp: 'Vuelve a intentar más tarde.', invalidDate: 'Fecha no disponible', saved: 'Estado guardado.' },
  en: { title: 'Line status', intro: 'In automatic mode, a line is active while it has buses visible on the map. You can also set its status manually.', auto: 'Automatic', selector: 'Status of line {code}', change: 'Change status', confirm: 'Confirm change', cancel: 'Cancel', question: 'Change line {code} to {state}? Passengers will see this change.', questionAuto: 'Switch line {code} to automatic mode? Its status will depend on whether buses are visible on the map.', last: 'Last change: {name} · {date}', noChanges: 'No recorded changes.', empty: 'No lines available', emptyHelp: 'Please try again later.', invalidDate: 'Date unavailable', saved: 'Status saved.' },
};
registerDictionary('admin', {
  es: {
    ...base.es,
    reports: 'Reportes', reportFilter: 'Filtrar reportes', 'reportStatus.nuevo': 'Nuevos', 'reportStatus.revisado': 'Revisados',
    markReviewed: 'Marcar como revisado', markReportReviewed: 'Marcar reporte #{id} como revisado', reportHeading: 'Reporte #{id} · {type}',
    guestReport: 'Sin sesión', reportUser: 'Usuario #{id}', noReports: 'No hay reportes',
    noReportsHelp: 'Los reportes de este estado aparecerán aquí.', reportReviewed: 'Reporte marcado como revisado.',
  },
  en: {
    ...base.en,
    reports: 'Reports', reportFilter: 'Filter reports', 'reportStatus.nuevo': 'New', 'reportStatus.revisado': 'Reviewed',
    markReviewed: 'Mark as reviewed', markReportReviewed: 'Mark report #{id} as reviewed', reportHeading: 'Report #{id} · {type}',
    guestReport: 'Signed-out visitor', reportUser: 'User #{id}', noReports: 'No reports',
    noReportsHelp: 'Reports with this status will appear here.', reportReviewed: 'Report marked as reviewed.',
  },
});
