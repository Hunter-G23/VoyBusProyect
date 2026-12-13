const { transaction } = require("../database/db");
const { fail } = require("../utils/errors");
const {
  invalid,
  idField,
  isoField,
  textField,
  enumField,
} = require("../utils/validacion");

const FRESH_MS = 30_000;
const MIN_GAP_MS = 2_000;
const MAX_ACCURACY = 100;
const DAY = 24 * 60 * 60 * 1000;
const TIMEZONE = "America/Santiago";
const states = ["operativo", "con_falla", "fuera_de_servicio"];
const types = [
  "falla_mecanica",
  "accidente",
  "congestion",
  "desvio",
  "aseo",
  "otro",
];
const severities = ["baja", "media", "alta"];
const audiences = ["todos", "pasajeros", "conductores"];

const incidentSelect = `SELECT i.id,i.tipo,i.gravedad,i.descripcion,i.estado,i.creada_en,i.resuelta_en,i.servicio_id,
  v.id AS vehiculo_id,v.patente,u.id AS conductor_id,u.nombre AS conductor
  FROM incidencia i JOIN vehiculo v ON v.id=i.vehiculo_id JOIN usuario u ON u.id=i.conductor_id`;
const incident = (r) => ({
  id: r.id,
  tipo: r.tipo,
  gravedad: r.gravedad,
  descripcion: r.descripcion,
  estado: r.estado,
  creada_en: r.creada_en,
  resuelta_en: r.resuelta_en,
  vehiculo: { id: r.vehiculo_id, patente: r.patente },
  conductor: { id: r.conductor_id, nombre: r.conductor },
  servicio_id: r.servicio_id,
});

const noticeSelect = `SELECT c.id,c.titulo,c.mensaje,c.audiencia,c.linea_id,l.codigo AS linea,c.activo,c.inicio,c.fin,c.creado_en
  FROM comunicado c LEFT JOIN linea l ON l.id=c.linea_id`;
const notice = (r) => ({
  id: r.id,
  titulo: r.titulo,
  mensaje: r.mensaje,
  audiencia: r.audiencia,
  linea: r.linea_id === null ? null : { id: r.linea_id, codigo: r.linea },
  activo: Boolean(r.activo),
  inicio: r.inicio,
  fin: r.fin,
  creado_en: r.creado_en,
});

// Notices visible now for a role (visitors count as passengers), optionally narrowed to a line.
function visibleNotices(db, date, rol, lineaId) {
  const allowed =
    rol === "administrador"
      ? audiences
      : ["todos", rol === "conductor" ? "conductores" : "pasajeros"];
  const iso = date.toISOString();
  return db
    .prepare(
      `${noticeSelect} WHERE c.activo=1 AND c.inicio<=? AND (c.fin IS NULL OR c.fin>?)
       AND c.audiencia IN (${allowed.map(() => "?").join(",")})
       ${lineaId === undefined ? "" : "AND (c.linea_id IS NULL OR c.linea_id=?)"}
       ORDER BY c.inicio DESC,c.id DESC LIMIT 20`,
    )
    .all(iso, iso, ...allowed, ...(lineaId === undefined ? [] : [lineaId]))
    .map(notice);
}

function operacionService(db, repo, turnos, now = () => new Date()) {
  const activeService = (userId) =>
    db
      .prepare(
        "SELECT id,vehiculo_id FROM servicio WHERE conductor_id=? AND estado='activo'",
      )
      .get(userId);
  const incidentById = (id) => {
    const row = db.prepare(`${incidentSelect} WHERE i.id=?`).get(id);
    if (!row)
      fail(404, "REGISTRO_NO_ENCONTRADO", "El registro no está disponible.");
    return incident(row);
  };
  const noticeById = (id) => {
    const row = db.prepare(`${noticeSelect} WHERE c.id=?`).get(id);
    if (!row)
      fail(404, "REGISTRO_NO_ENCONTRADO", "El registro no está disponible.");
    return notice(row);
  };
  const localDay = (date) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(date);

  function openIncidents() {
    return db
      .prepare(
        `${incidentSelect} WHERE i.estado='abierta' ORDER BY i.creada_en DESC,i.id DESC`,
      )
      .all()
      .map(incident);
  }

  function noticeFields(body, previous) {
    const pick = (key) =>
      body[key] === undefined ? previous?.[key] : body[key];
    const inicio =
      body.inicio === undefined && !previous
        ? now().toISOString()
        : isoField(pick("inicio"), "inicio");
    const fin = pick("fin") == null ? null : isoField(pick("fin"), "fin");
    if (fin !== null && fin <= inicio)
      invalid("fin", "El fin debe ser posterior al inicio.");
    return { inicio, fin };
  }

  return {
    // RF45
    notices(user, query) {
      const lineaId =
        query.linea_id === undefined
          ? undefined
          : idField(query.linea_id, "linea_id");
      return { comunicados: visibleNotices(db, now(), user?.rol, lineaId) };
    },
    adminNotices() {
      return {
        comunicados: db
          .prepare(`${noticeSelect} ORDER BY c.id DESC`)
          .all()
          .map(notice),
      };
    },
    createNotice(adminId, body) {
      const row = {
        titulo: textField(body.titulo, "titulo", 3, 80),
        mensaje: textField(body.mensaje, "mensaje", 10, 500),
        audiencia: enumField(body.audiencia, "audiencia", audiences),
        linea_id:
          body.linea_id == null ? null : idField(body.linea_id, "linea_id"),
        ...noticeFields(body),
      };
      return transaction(db, () => {
        if (
          row.linea_id !== null &&
          !db.prepare("SELECT 1 FROM linea WHERE id=?").get(row.linea_id)
        )
          invalid("linea_id", "No existe esa línea.");
        const { id } = db
          .prepare(
            `INSERT INTO comunicado(titulo,mensaje,audiencia,linea_id,inicio,fin,creado_por,creado_en)
             VALUES(?,?,?,?,?,?,?,?) RETURNING id`,
          )
          .get(
            row.titulo,
            row.mensaje,
            row.audiencia,
            row.linea_id,
            row.inicio,
            row.fin,
            adminId,
            now().toISOString(),
          );
        return noticeById(id);
      });
    },
    updateNotice(value, body) {
      const id = idField(value, "id");
      if (
        !["activo", "titulo", "mensaje", "fin"].some(
          (k) => body[k] !== undefined,
        )
      )
        invalid("activo", "Indica qué cambiar.");
      if (body.activo !== undefined && typeof body.activo !== "boolean")
        invalid("activo", "Indica un valor booleano.");
      return transaction(db, () => {
        const previous = db
          .prepare("SELECT * FROM comunicado WHERE id=?")
          .get(id);
        if (!previous)
          fail(
            404,
            "REGISTRO_NO_ENCONTRADO",
            "El registro no está disponible.",
          );
        const { fin } = noticeFields({ fin: body.fin }, previous);
        db.prepare(
          "UPDATE comunicado SET activo=?,titulo=?,mensaje=?,fin=? WHERE id=?",
        ).run(
          body.activo === undefined ? previous.activo : Number(body.activo),
          body.titulo === undefined
            ? previous.titulo
            : textField(body.titulo, "titulo", 3, 80),
          body.mensaje === undefined
            ? previous.mensaje
            : textField(body.mensaje, "mensaje", 10, 500),
          fin,
          id,
        );
        return noticeById(id);
      });
    },

    // RF41
    setVehicleState(userId, body) {
      const estado = enumField(
        body.estado_operativo,
        "estado_operativo",
        states,
      );
      let tipo = null;
      let gravedad = null;
      let descripcion = "";
      if (estado !== "operativo") {
        tipo = enumField(body.tipo, "tipo", types);
        gravedad = enumField(body.gravedad, "gravedad", severities);
        if (body.descripcion != null)
          descripcion = textField(body.descripcion, "descripcion", 0, 500);
      }
      return transaction(db, () => {
        const active = activeService(userId);
        if (!active) fail(409, "SIN_SERVICIO", "No tienes un servicio activo.");
        db.prepare("UPDATE vehiculo SET estado_operativo=? WHERE id=?").run(
          estado,
          active.vehiculo_id,
        );
        if (estado === "operativo")
          return { estado_operativo: estado, incidencia: null };
        const { id } = db
          .prepare(
            `INSERT INTO incidencia(vehiculo_id,conductor_id,servicio_id,tipo,gravedad,descripcion,creada_en)
             VALUES(?,?,?,?,?,?,?) RETURNING id`,
          )
          .get(
            active.vehiculo_id,
            userId,
            active.id,
            tipo,
            gravedad,
            descripcion,
            now().toISOString(),
          );
        return { estado_operativo: estado, incidencia: incidentById(id) };
      });
    },
    driverIncidents(userId) {
      return {
        incidencias: db
          .prepare(
            `${incidentSelect} WHERE i.conductor_id=? AND i.creada_en>=? ORDER BY i.creada_en DESC,i.id DESC`,
          )
          .all(userId, new Date(now().getTime() - 7 * DAY).toISOString())
          .map(incident),
      };
    },
    incidents(query) {
      if (query.estado !== undefined)
        enumField(query.estado, "estado", ["abierta", "resuelta"]);
      return {
        incidencias: db
          .prepare(
            `${incidentSelect} ${query.estado ? "WHERE i.estado=?" : ""} ORDER BY i.creada_en DESC,i.id DESC LIMIT 200`,
          )
          .all(...(query.estado ? [query.estado] : []))
          .map(incident),
      };
    },
    resolveIncident(adminId, value, body) {
      const id = idField(value, "id");
      enumField(body.estado, "estado", ["resuelta"]);
      return transaction(db, () => {
        const current = incidentById(id);
        if (current.estado === "resuelta") return current;
        db.prepare(
          "UPDATE incidencia SET estado='resuelta',resuelta_en=?,resuelta_por=? WHERE id=?",
        ).run(now().toISOString(), adminId, id);
        if (
          !db
            .prepare(
              "SELECT 1 FROM incidencia WHERE vehiculo_id=? AND estado='abierta'",
            )
            .get(current.vehiculo.id)
        )
          db.prepare(
            "UPDATE vehiculo SET estado_operativo='operativo' WHERE id=?",
          ).run(current.vehiculo.id);
        return incidentById(id);
      });
    },

    // RF42
    addPosition(userId, body) {
      const { latitud, longitud, precision } = body;
      const range = (v, max) => typeof v === "number" && Math.abs(v) <= max;
      if (!range(latitud, 90))
        invalid("latitud", "Indica un número entre -90 y 90.");
      if (!range(longitud, 180))
        invalid("longitud", "Indica un número entre -180 y 180.");
      if (
        precision != null &&
        !(typeof precision === "number" && precision >= 0)
      )
        invalid("precision", "Indica una precisión en metros.");
      if (precision > MAX_ACCURACY)
        fail(
          422,
          "PRECISION_INSUFICIENTE",
          "La precisión del GPS es insuficiente para publicar la posición.",
        );
      return transaction(db, () => {
        const active = activeService(userId);
        if (!active) fail(409, "SIN_SERVICIO", "No tienes un servicio activo.");
        const date = now();
        if (
          repo.hasGpsSince(
            active.id,
            new Date(date.getTime() - MIN_GAP_MS).toISOString(),
          )
        )
          fail(
            429,
            "DEMASIADAS_POSICIONES",
            "Envía la posición como máximo cada 2 segundos.",
          );
        repo.addPosition(
          active.id,
          latitud,
          longitud,
          date.toISOString(),
          "gps",
        );
      });
    },

    // RF44
    monitoring() {
      const date = now();
      const iso = date.toISOString();
      const fresh = new Date(date.getTime() - FRESH_MS).toISOString();
      const late = new Date(date.getTime() - 15 * 60_000).toISOString();
      const services = db
        .prepare(
          `SELECT s.id,s.inicio,s.turno_id,s.ultima_posicion,u.id AS conductor_id,u.nombre AS conductor,
            v.id AS vehiculo_id,v.patente,v.codigo_vinculacion,v.estado_operativo,
            l.codigo AS linea,l.color,r.id AS recorrido_id,r.nombre AS recorrido,r.sentido,
            p.latitud,p.longitud,p.medida_en,p.origen,
            (SELECT COUNT(*) FROM vinculo_viaje vv WHERE vv.servicio_id=s.id AND vv.estado='activo') AS pasajeros,
            (SELECT COUNT(*) FROM solicitud_parada sp JOIN vinculo_viaje vv ON vv.id=sp.vinculo_id
              WHERE vv.servicio_id=s.id AND sp.estado IN ('pendiente','reconocida')) AS solicitudes
           FROM servicio s JOIN usuario u ON u.id=s.conductor_id JOIN vehiculo v ON v.id=s.vehiculo_id
           JOIN recorrido r ON r.id=s.recorrido_id JOIN linea l ON l.id=r.linea_id
           LEFT JOIN posicion_vehiculo p ON p.id=(
             SELECT id FROM posicion_vehiculo WHERE servicio_id=s.id ORDER BY medida_en DESC,id DESC LIMIT 1)
           WHERE s.estado='activo' ORDER BY v.codigo_vinculacion`,
        )
        .all()
        .map((s) => ({
          id: s.id,
          inicio: s.inicio,
          turno_id: s.turno_id,
          conductor: { id: s.conductor_id, nombre: s.conductor },
          vehiculo: {
            id: s.vehiculo_id,
            patente: s.patente,
            codigo_vinculacion: s.codigo_vinculacion,
            estado_operativo: s.estado_operativo,
          },
          linea: { codigo: s.linea, color: s.color },
          recorrido: {
            id: s.recorrido_id,
            nombre: s.recorrido,
            sentido: s.sentido,
          },
          posicion:
            s.medida_en === null
              ? null
              : {
                  latitud: s.latitud,
                  longitud: s.longitud,
                  medida_en: s.medida_en,
                  origen: s.origen,
                },
          posicion_fresca: s.medida_en !== null && s.medida_en > fresh,
          ultima_parada: s.ultima_posicion,
          pasajeros: s.pasajeros,
          solicitudes_activas: s.solicitudes,
        }));
      const fleet = Object.fromEntries(
        db
          .prepare(
            "SELECT estado_operativo,COUNT(*) AS n FROM vehiculo WHERE activo=1 GROUP BY estado_operativo",
          )
          .all()
          .map((r) => [r.estado_operativo, r.n]),
      );
      const incidencias = openIncidents();
      const today = localDay(date);
      const nearby = db
        .prepare(
          "SELECT inicio FROM turno WHERE estado<>'cancelado' AND inicio>? AND inicio<?",
        )
        .all(
          new Date(date.getTime() - 36 * 3600_000).toISOString(),
          new Date(date.getTime() + 36 * 3600_000).toISOString(),
        );
      // A shift that never started and already ended is history, not an alert.
      const pending = db
        .prepare(
          "SELECT COUNT(*) AS n FROM turno WHERE estado='programado' AND inicio<=? AND fin>?",
        )
        .get(iso, iso).n;
      const lateShifts = turnos.query(
        "t.estado='programado' AND t.inicio<? AND t.fin>?",
        [late, iso],
      );
      return {
        generado_en: iso,
        resumen: {
          servicios_activos: services.length,
          vehiculos_operativos: fleet.operativo ?? 0,
          vehiculos_con_falla: fleet.con_falla ?? 0,
          vehiculos_fuera_de_servicio: fleet.fuera_de_servicio ?? 0,
          incidencias_abiertas: incidencias.length,
          solicitudes_activas: services.reduce(
            (n, s) => n + s.solicitudes_activas,
            0,
          ),
          turnos_hoy: nearby.filter(
            (t) => localDay(new Date(t.inicio)) === today,
          ).length,
          turnos_sin_iniciar: pending,
        },
        servicios: services,
        incidencias,
        turnos_atrasados: lateShifts,
      };
    },
  };
}
module.exports = { operacionService, visibleNotices };
