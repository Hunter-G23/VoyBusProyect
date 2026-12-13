function repository(db) {
  const vehicleQuery = (linkable) =>
    db.prepare(
      `SELECT s.id AS servicio_id,v.codigo_vinculacion AS vehiculo,l.codigo AS linea,
      s.recorrido_id,r.sentido,p.latitud,p.longitud,p.medida_en,p.origen
      FROM servicio s JOIN vehiculo v ON v.id=s.vehiculo_id
      JOIN recorrido r ON r.id=s.recorrido_id JOIN linea l ON l.id=r.linea_id
      LEFT JOIN posicion_vehiculo p ON p.id=(
        SELECT id FROM posicion_vehiculo WHERE servicio_id=s.id ORDER BY medida_en DESC,id DESC LIMIT 1
      )
      WHERE s.estado='activo' AND v.activo=1
      ${
        linkable
          ? `AND r.activo=1 AND l.activa=1 AND EXISTS(
        SELECT 1 FROM usuario u WHERE u.id=s.conductor_id AND u.activo=1 AND u.rol='conductor'
      )`
          : ""
      } ORDER BY v.codigo_vinculacion`,
    );
  const vehicles = vehicleQuery(false);
  const linkableVehicles = vehicleQuery(true);
  return {
    activeVehicles: (linkable = false) =>
      (linkable ? linkableVehicles : vehicles).all(),
    routeStops: (recorridoId) =>
      db
        .prepare(
          `SELECT p.latitud,p.longitud FROM recorrido_paradero rp
      JOIN paradero p ON p.id=rp.paradero_id WHERE rp.recorrido_id=? AND rp.vigente=1 ORDER BY rp.posicion`,
        )
        .all(recorridoId),
    addPosition: (servicioId, latitud, longitud, medidaEn, origen = "gps") =>
      db
        .prepare(
          "INSERT INTO posicion_vehiculo(servicio_id,latitud,longitud,medida_en,origen) VALUES(?,?,?,?,?)",
        )
        .run(servicioId, latitud, longitud, medidaEn, origen),
    hasGpsSince: (servicioId, sinceIso) =>
      db
        .prepare(
          "SELECT 1 FROM posicion_vehiculo WHERE servicio_id=? AND origen='gps' AND medida_en>? LIMIT 1",
        )
        .get(servicioId, sinceIso) !== undefined,
    userById(id) {
      const user = db
        .prepare(
          `SELECT id,nombre,correo,telefono,rol,activo,idioma,
        password_hash IS NOT NULL AS tiene_contrasena, google_sub IS NOT NULL AS google,
        EXISTS(SELECT 1 FROM usuario_foto WHERE usuario_id=usuario.id) AS tiene_foto
        FROM usuario WHERE id=?`,
        )
        .get(id);
      if (!user) return undefined;
      user.tiene_foto = Boolean(user.tiene_foto);
      user.tiene_contrasena = Boolean(user.tiene_contrasena);
      user.google = Boolean(user.google);
      user.notificaciones = { estado_linea_favorita: false, solicitud: false };
      for (const p of db
        .prepare(
          "SELECT tipo,activa FROM preferencia_notificacion WHERE usuario_id=?",
        )
        .all(id))
        user.notificaciones[p.tipo] = Boolean(p.activa);
      return user;
    },
    sessionVersion: (id) =>
      db.prepare("SELECT sesion_version FROM usuario WHERE id=?").get(id)
        ?.sesion_version,
    userByEmail: (correo) =>
      db.prepare("SELECT * FROM usuario WHERE correo=?").get(correo),
    activeLink: (userId) =>
      db
        .prepare(
          `SELECT v.*,s.recorrido_id,s.ultima_posicion,s.estado AS servicio_estado,
      ve.codigo_vinculacion,ve.patente,r.nombre AS recorrido,r.sentido,l.codigo AS linea
      FROM vinculo_viaje v JOIN servicio s ON s.id=v.servicio_id JOIN vehiculo ve ON ve.id=s.vehiculo_id
      JOIN recorrido r ON r.id=s.recorrido_id JOIN linea l ON l.id=r.linea_id
      WHERE v.pasajero_id=? AND v.estado='activo'`,
        )
        .get(userId),
    activeRequest: (linkId) =>
      db
        .prepare(
          "SELECT id FROM solicitud_parada WHERE vinculo_id=? AND estado IN ('pendiente','reconocida')",
        )
        .get(linkId),
    hasActiveRequest: (userId) =>
      db
        .prepare(
          `SELECT 1 FROM solicitud_parada s JOIN vinculo_viaje v ON v.id=s.vinculo_id
        WHERE v.pasajero_id=? AND s.estado IN ('pendiente','reconocida') LIMIT 1`,
        )
        .get(userId) !== undefined,
    deleteHistory(userId) {
      const closedRequests = `SELECT s.id FROM solicitud_parada s JOIN vinculo_viaje v ON v.id=s.vinculo_id
        WHERE v.pasajero_id=? AND s.estado IN ('atendida','cancelada','expirada')`;
      db.prepare(
        `DELETE FROM evento_solicitud WHERE solicitud_id IN (${closedRequests})`,
      ).run(userId);
      const requests = db
        .prepare(`DELETE FROM solicitud_parada WHERE id IN (${closedRequests})`)
        .run(userId);
      const links = db
        .prepare(
          `DELETE FROM vinculo_viaje WHERE pasajero_id=? AND estado='cerrado'
        AND NOT EXISTS (SELECT 1 FROM solicitud_parada WHERE vinculo_id=vinculo_viaje.id)`,
        )
        .run(userId);
      return requests.changes + links.changes;
    },
    request: (id, userId) =>
      db
        .prepare(
          `SELECT s.id,s.estado,s.creada_en,s.actualizada_en,s.destino_id,s.clave_idempotencia,
      p.codigo AS paradero_codigo,p.nombre AS paradero,rp.posicion,v.servicio_id,ve.codigo_vinculacion,l.codigo AS linea,r.sentido
      FROM solicitud_parada s JOIN vinculo_viaje v ON v.id=s.vinculo_id
      JOIN recorrido_paradero rp ON rp.id=s.destino_id JOIN paradero p ON p.id=rp.paradero_id
      JOIN servicio se ON se.id=v.servicio_id JOIN vehiculo ve ON ve.id=se.vehiculo_id
      JOIN recorrido r ON r.id=se.recorrido_id JOIN linea l ON l.id=r.linea_id
      WHERE s.id=? AND v.pasajero_id=?`,
        )
        .get(id, userId),
  };
}
module.exports = { repository };
