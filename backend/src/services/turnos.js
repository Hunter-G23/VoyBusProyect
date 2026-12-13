const { transaction } = require("../database/db");
const { fail } = require("../utils/errors");
const { invalid, idField, isoField } = require("../utils/validacion");

const DAY = 24 * 60 * 60 * 1000;
const MAX_SHIFT = 12 * 60 * 60 * 1000;
const select = `SELECT t.id,t.inicio,t.fin,t.estado,u.id AS conductor_id,u.nombre AS conductor,
  v.id AS vehiculo_id,v.patente,v.codigo_vinculacion,v.estado_operativo,
  r.id AS recorrido_id,r.nombre AS recorrido,r.sentido,l.codigo AS linea,l.color,
  (SELECT s.id FROM servicio s WHERE s.turno_id=t.id ORDER BY s.id DESC LIMIT 1) AS servicio_id
  FROM turno t JOIN usuario u ON u.id=t.conductor_id JOIN vehiculo v ON v.id=t.vehiculo_id
  JOIN recorrido r ON r.id=t.recorrido_id JOIN linea l ON l.id=r.linea_id`;

function shape(row) {
  return {
    id: row.id,
    inicio: row.inicio,
    fin: row.fin,
    estado: row.estado,
    conductor: { id: row.conductor_id, nombre: row.conductor },
    vehiculo: {
      id: row.vehiculo_id,
      patente: row.patente,
      codigo_vinculacion: row.codigo_vinculacion,
      estado_operativo: row.estado_operativo,
    },
    recorrido: {
      id: row.recorrido_id,
      nombre: row.recorrido,
      sentido: row.sentido,
      linea: row.linea,
      color: row.color,
    },
    servicio_id: row.servicio_id,
  };
}

function turnosService(db, now = () => new Date()) {
  const rows = (where, params) =>
    db
      .prepare(`${select} WHERE ${where} ORDER BY t.inicio,t.id`)
      .all(...params)
      .map(shape);
  const one = (id) => rows("t.id=?", [id])[0];

  function range(query) {
    const date = now().getTime();
    for (const key of ["desde", "hasta"])
      if (query[key] !== undefined && typeof query[key] !== "string")
        invalid(key, "Indica una fecha ISO en UTC.");
    const desde =
      query.desde === undefined
        ? new Date(date - DAY).toISOString()
        : isoField(query.desde, "desde");
    const hasta =
      query.hasta === undefined
        ? new Date(date + 7 * DAY).toISOString()
        : isoField(query.hasta, "hasta");
    if (hasta <= desde) invalid("hasta", "Debe ser posterior a «desde».");
    return [desde, hasta];
  }

  // Validates the final state of a shift (new or edited) against catalog and overlap rules.
  function check(next, ignoreId = 0) {
    const ms = Date.parse(next.fin) - Date.parse(next.inicio);
    if (ms <= 0) invalid("fin", "El fin debe ser posterior al inicio.");
    if (ms > MAX_SHIFT) invalid("fin", "Un turno dura como máximo 12 horas.");
    if (
      !db
        .prepare(
          "SELECT 1 FROM usuario WHERE id=? AND rol='conductor' AND activo=1",
        )
        .get(next.conductor_id)
    )
      fail(404, "CONDUCTOR_NO_DISPONIBLE", "El conductor no está disponible.");
    const vehicle = db
      .prepare("SELECT estado_operativo FROM vehiculo WHERE id=? AND activo=1")
      .get(next.vehiculo_id);
    if (!vehicle)
      fail(404, "VEHICULO_NO_DISPONIBLE", "El vehículo no está disponible.");
    if (
      !db
        .prepare(
          `SELECT 1 FROM recorrido r JOIN linea l ON l.id=r.linea_id
         WHERE r.id=? AND r.activo=1 AND l.activa=1`,
        )
        .get(next.recorrido_id)
    )
      fail(404, "RECORRIDO_NO_DISPONIBLE", "El recorrido no está disponible.");
    if (vehicle.estado_operativo === "fuera_de_servicio")
      fail(
        409,
        "VEHICULO_FUERA_DE_SERVICIO",
        "El vehículo está fuera de servicio.",
      );
    if (
      db
        .prepare(
          `SELECT 1 FROM turno WHERE estado<>'cancelado' AND id<>? AND inicio<? AND fin>?
         AND (conductor_id=? OR vehiculo_id=?)`,
        )
        .get(
          ignoreId,
          next.fin,
          next.inicio,
          next.conductor_id,
          next.vehiculo_id,
        )
    )
      fail(
        409,
        "TURNO_SOLAPADO",
        "El conductor o el vehículo ya tiene un turno en ese horario.",
      );
  }

  const parse = (body, previous = {}) => {
    const pick = (key) => (body[key] === undefined ? previous[key] : body[key]);
    return {
      conductor_id: idField(pick("conductor_id"), "conductor_id"),
      vehiculo_id: idField(pick("vehiculo_id"), "vehiculo_id"),
      recorrido_id: idField(pick("recorrido_id"), "recorrido_id"),
      inicio: isoField(pick("inicio"), "inicio"),
      fin: isoField(pick("fin"), "fin"),
    };
  };

  return {
    query: rows,
    list(query) {
      const [desde, hasta] = range(query);
      return { turnos: rows("t.fin>? AND t.inicio<?", [desde, hasta]) };
    },
    forDriver(userId) {
      const [desde, hasta] = range({});
      return {
        turnos: rows(
          "t.conductor_id=? AND t.estado<>'cancelado' AND t.fin>? AND t.inicio<?",
          [userId, desde, hasta],
        ),
      };
    },
    create(adminId, body) {
      const next = parse(body);
      return transaction(db, () => {
        check(next);
        const { id } = db
          .prepare(
            `INSERT INTO turno(conductor_id,vehiculo_id,recorrido_id,inicio,fin,creado_por,creado_en)
           VALUES(?,?,?,?,?,?,?) RETURNING id`,
          )
          .get(
            next.conductor_id,
            next.vehiculo_id,
            next.recorrido_id,
            next.inicio,
            next.fin,
            adminId,
            now().toISOString(),
          );
        return one(id);
      });
    },
    update(value, body) {
      const id = idField(value, "id");
      const fieldsGiven = [
        "conductor_id",
        "vehiculo_id",
        "recorrido_id",
        "inicio",
        "fin",
      ].filter((key) => body[key] !== undefined);
      if (body.estado !== undefined && body.estado !== "cancelado")
        invalid("estado", "Solo se puede cambiar el estado a «cancelado».");
      if (body.estado === undefined && !fieldsGiven.length)
        invalid("estado", "Indica qué cambiar.");
      return transaction(db, () => {
        const previous = db.prepare("SELECT * FROM turno WHERE id=?").get(id);
        if (!previous)
          fail(
            404,
            "REGISTRO_NO_ENCONTRADO",
            "El registro no está disponible.",
          );
        if (previous.estado !== "programado")
          fail(
            409,
            "TURNO_NO_EDITABLE",
            "Solo se puede modificar un turno programado.",
          );
        if (body.estado === "cancelado") {
          db.prepare("UPDATE turno SET estado='cancelado' WHERE id=?").run(id);
          return one(id);
        }
        const next = parse(body, previous);
        check(next, id);
        db.prepare(
          `UPDATE turno SET conductor_id=?,vehiculo_id=?,recorrido_id=?,inicio=?,fin=? WHERE id=?`,
        ).run(
          next.conductor_id,
          next.vehiculo_id,
          next.recorrido_id,
          next.inicio,
          next.fin,
          id,
        );
        return one(id);
      });
    },
  };
}
module.exports = { turnosService };
