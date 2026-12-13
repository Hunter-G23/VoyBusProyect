const { hashPassword } = require("./passwords");
const { transaction } = require("../database/db");
const { fail, positiveId } = require("../utils/errors");
const { lineColumns, publishLine } = require("./lineState");
const {
  normalizeEmail,
  isValidEmail,
  validateName,
  validatePassword,
  check,
} = require("./auth");

const userColumns = "id,nombre,correo,telefono,rol,activo,creado_en";
const roles = ["pasajero", "conductor", "administrador"];

function invalid(field, message) {
  fail(400, "DATOS_INVALIDOS", "Revisa los campos indicados.", {
    [field]: message,
  });
}

function role(value) {
  if (!roles.includes(value)) invalid("rol", "Elige un rol válido.");
  return value;
}

function idInput(value) {
  if (typeof value !== "string" && typeof value !== "number")
    invalid("id", "Indica un identificador entero positivo.");
  return positiveId(value);
}

function flag(value, field) {
  if (![true, false, 0, 1].includes(value))
    invalid(field, "Indica un valor booleano.");
  return Number(value);
}

function requiredText(value, field) {
  if (typeof value !== "string" || !value.trim())
    invalid(field, "Escribe un valor válido.");
  return value.trim();
}

function coordinate(value, field, max) {
  if (!Number.isFinite(value) || Math.abs(value) > max)
    invalid(field, `Indica un número entre -${max} y ${max}.`);
  return value;
}

function fields(body, previous, validators) {
  return Object.fromEntries(
    Object.entries(validators).map(([field, validate]) => [
      field,
      body[field] === undefined && previous && Object.hasOwn(previous, field)
        ? previous[field]
        : validate(body[field], field),
    ]),
  );
}

const code = (value, field) => requiredText(value, field).toUpperCase();
const color = (value, field) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value))
    invalid(field, "Indica un color hexadecimal de seis dígitos.");
  return value;
};

function adminService(db, visibleLines, invalidateNetwork) {
  function find(table, value, columns = "*") {
    const row = db
      .prepare(`SELECT ${columns} FROM ${table} WHERE id=?`)
      .get(idInput(value));
    if (!row)
      fail(404, "REGISTRO_NO_ENCONTRADO", "El registro no está disponible.");
    return row;
  }

  function unique(table, field, value, id) {
    if (
      db
        .prepare(
          `SELECT 1 FROM ${table} WHERE ${field}=? COLLATE NOCASE AND id<>?`,
        )
        .get(value, id)
    )
      fail(409, "VALOR_DUPLICADO", "Ese valor ya está registrado.", {
        [field]: "Usa otro valor.",
      });
  }

  function ensureNoActiveService(column, id) {
    if (
      db
        .prepare(
          `SELECT 1 FROM servicio s JOIN recorrido r ON r.id=s.recorrido_id
       WHERE s.estado='activo' AND ${column}=?`,
        )
        .get(id)
    )
      fail(
        409,
        "SERVICIO_ACTIVO",
        "Finaliza el servicio activo antes de realizar este cambio.",
      );
  }

  function save(table, row, id) {
    const columns = Object.keys(row);
    if (id !== undefined) {
      db.prepare(
        `UPDATE ${table} SET ${columns.map((c) => `${c}=?`).join(",")} WHERE id=?`,
      ).run(...Object.values(row), id);
    } else {
      id = Number(
        db
          .prepare(
            `INSERT INTO ${table}(${columns.join(",")})
        VALUES(${columns.map(() => "?").join(",")})`,
          )
          .run(...Object.values(row)).lastInsertRowid,
      );
    }
    return find(table, id);
  }

  function networkWrite(action) {
    const result = transaction(db, action);
    invalidateNetwork();
    return result;
  }

  function audit(adminId, previous, user) {
    const snapshot = ({ rol, activo }) => JSON.stringify({ rol, activo });
    db.prepare(
      `INSERT INTO usuario_admin_evento(usuario_id,admin_id,accion,anterior,nuevo,fecha)
      VALUES(?,?,?,?,?,?)`,
    ).run(
      user.id,
      adminId,
      previous ? "actualizacion" : "creacion",
      previous ? snapshot(previous) : null,
      snapshot(user),
      new Date().toISOString(),
    );
  }

  function sequence(id) {
    return db
      .prepare(
        `SELECT id,paradero_id,posicion FROM recorrido_paradero
      WHERE recorrido_id=? AND vigente=1 ORDER BY posicion`,
      )
      .all(id);
  }

  return {
    users(query) {
      const {
        q = "",
        rol,
        activo,
        pagina = query.page ?? "1",
        limite = query.limit ?? "25",
      } = query;
      const page = idInput(pagina);
      const limit = idInput(limite);
      const offset = (page - 1) * limit;
      if (limit > 100 || !Number.isSafeInteger(offset))
        invalid(
          "limite",
          "Indica una página y un límite válidos (máximo 100 por página).",
        );
      if (typeof q !== "string") invalid("q", "Indica un término de búsqueda.");
      const where = [];
      const params = [];
      if (q.trim()) {
        where.push(
          "(nombre LIKE ? ESCAPE '\\' OR correo LIKE ? ESCAPE '\\' OR telefono LIKE ? ESCAPE '\\')",
        );
        const pattern = `%${q.trim().replace(/[\\%_]/g, "\\$&")}%`;
        params.push(pattern, pattern, pattern);
      }
      if (rol !== undefined) {
        where.push("rol=?");
        params.push(role(rol));
      }
      if (activo !== undefined) {
        if (!["0", "1", "true", "false"].includes(activo))
          invalid("activo", "Indica un valor booleano.");
        where.push("activo=?");
        params.push(Number(activo === "1" || activo === "true"));
      }
      const from = `FROM usuario${where.length ? ` WHERE ${where.join(" AND ")}` : ""}`;
      return transaction(db, () => ({
        usuarios: db
          .prepare(`SELECT ${userColumns} ${from} ORDER BY id LIMIT ? OFFSET ?`)
          .all(...params, limit, offset),
        total: db.prepare(`SELECT COUNT(*) AS total ${from}`).get(...params)
          .total,
        pagina: page,
        limite: limit,
      }));
    },
    async createDriver(adminId, body) {
      const errors = {};
      const nombre = validateName(body.nombre, errors);
      const correo = normalizeEmail(body.correo);
      if (!isValidEmail(correo)) errors.correo = "Escribe un correo válido.";
      const password = body.contrasena;
      validatePassword(
        password,
        body.confirmacion === undefined ? password : body.confirmacion,
        errors,
      );
      if (Object.hasOwn(body, "rol"))
        errors.rol = "Esta operación solo crea conductores.";
      check(errors);

      const actor = db.prepare(
        "SELECT sesion_version FROM usuario WHERE id=? AND activo=1 AND rol='administrador'",
      );
      const version = actor.get(adminId)?.sesion_version;
      const hash = await hashPassword(password);
      return transaction(db, () => {
        if (
          version === undefined ||
          actor.get(adminId)?.sesion_version !== version
        )
          fail(401, "SESION_INVALIDA", "Vuelve a iniciar sesión.");
        if (
          db
            .prepare("SELECT 1 FROM usuario WHERE correo=? COLLATE NOCASE")
            .get(correo)
        )
          fail(409, "CORREO_REGISTRADO", "Este correo ya tiene una cuenta.");
        const user = db
          .prepare(
            `INSERT INTO usuario(nombre,correo,password_hash,rol,creado_en,google_auto_link)
          VALUES(?,?,?,'conductor',?,0) RETURNING ${userColumns}`,
          )
          .get(nombre, correo, hash, new Date().toISOString());
        audit(adminId, null, user);
        return user;
      });
    },
    updateUser(adminId, value, body) {
      return transaction(db, () => {
        const previous = find("usuario", value, userColumns);
        const { id } = previous;
        const next = fields(body, previous, { rol: role, activo: flag });
        const roleChanged = next.rol !== previous.rol;
        const activeChanged = next.activo !== previous.activo;
        if (!roleChanged && !activeChanged) return previous;
        if (
          previous.activo &&
          previous.rol === "administrador" &&
          (!next.activo || next.rol !== "administrador") &&
          !db
            .prepare(
              "SELECT 1 FROM usuario WHERE activo=1 AND rol='administrador' AND id<>?",
            )
            .get(id)
        )
          fail(
            409,
            "ULTIMO_ADMINISTRADOR",
            "Debe quedar al menos un administrador activo.",
          );
        if (previous.rol === "conductor")
          ensureNoActiveService("s.conductor_id", id);
        const user = db
          .prepare(
            `UPDATE usuario SET rol=?,activo=?,sesion_version=sesion_version+?
          WHERE id=? RETURNING ${userColumns}`,
          )
          .get(next.rol, next.activo, Number(roleChanged || !next.activo), id);
        audit(adminId, previous, user);
        return user;
      });
    },
    vehicles() {
      return db
        .prepare(
          `SELECT v.*,(SELECT COUNT(*) FROM incidencia i WHERE i.vehiculo_id=v.id AND i.estado='abierta') AS incidencias_abiertas
          FROM vehiculo v ORDER BY v.patente,v.id`,
        )
        .all();
    },
    saveVehicle(body, value) {
      return transaction(db, () => {
        const previous =
          value === undefined ? { activo: 1 } : find("vehiculo", value);
        const next = fields(body, previous, {
          patente: code,
          codigo_vinculacion: code,
          activo: flag,
        });
        unique("vehiculo", "patente", next.patente, previous.id ?? 0);
        unique(
          "vehiculo",
          "codigo_vinculacion",
          next.codigo_vinculacion,
          previous.id ?? 0,
        );
        if (previous.id && !next.activo)
          ensureNoActiveService("s.vehiculo_id", previous.id);
        return save("vehiculo", next, previous.id);
      });
    },
    lines() {
      return db.prepare("SELECT * FROM linea ORDER BY codigo,id").all();
    },
    saveLine(body, value) {
      return networkWrite(() => {
        const previous =
          value === undefined
            ? { activa: 1, electrica: 0 }
            : find("linea", value);
        const next = fields(body, previous, {
          codigo: code,
          nombre: requiredText,
          activa: flag,
          electrica: flag,
          color,
          color_texto: color,
        });
        unique("linea", "codigo", next.codigo, previous.id ?? 0);
        if (previous.id && body.activa !== undefined) {
          if (!next.activa) ensureNoActiveService("r.linea_id", previous.id);
          next.estado = next.activa ? "activa" : "inactiva";
          next.modo_estado = "manual";
        }
        return save("linea", next, previous.id);
      });
    },
    routes(lineId) {
      return lineId === undefined
        ? db.prepare("SELECT * FROM recorrido ORDER BY linea_id,id").all()
        : db
            .prepare("SELECT * FROM recorrido WHERE linea_id=? ORDER BY id")
            .all(idInput(lineId));
    },
    saveRoute(body, value) {
      return networkWrite(() => {
        const previous =
          value === undefined
            ? { activo: 1, variante: 0 }
            : find("recorrido", value);
        const next = fields(body, previous, {
          linea_id: idInput,
          nombre: requiredText,
          sentido: requiredText,
          origen: requiredText,
          destino: requiredText,
          activo: flag,
          variante: flag,
        });
        const line = find("linea", next.linea_id);
        next.codigo =
          body.codigo === undefined
            ? previous.id
              ? previous.codigo
              : line.codigo
            : code(body.codigo, "codigo");
        if (
          db
            .prepare(
              `SELECT 1 FROM recorrido WHERE linea_id=?
            AND COALESCE(codigo,?)=? COLLATE NOCASE AND sentido=? COLLATE NOCASE AND id<>?`,
            )
            .get(
              next.linea_id,
              line.codigo,
              next.codigo ?? line.codigo,
              next.sentido,
              previous.id ?? 0,
            )
        )
          fail(
            409,
            "VALOR_DUPLICADO",
            "Ese código y sentido ya existen en la línea.",
          );
        if (
          previous.id &&
          Object.keys(next).some((field) => next[field] !== previous[field])
        )
          ensureNoActiveService("s.recorrido_id", previous.id);
        return save("recorrido", next, previous.id);
      });
    },
    stops() {
      return db.prepare("SELECT * FROM paradero ORDER BY codigo,id").all();
    },
    saveStop(body, value) {
      return networkWrite(() => {
        const previous =
          value === undefined ? { activo: 1 } : find("paradero", value);
        const next = fields(body, previous, {
          codigo: code,
          nombre: requiredText,
          activo: flag,
          latitud: (v, field) => coordinate(v, field, 90),
          longitud: (v, field) => coordinate(v, field, 180),
        });
        unique("paradero", "codigo", next.codigo, previous.id ?? 0);
        return save("paradero", next, previous.id);
      });
    },
    routeStops(value) {
      return sequence(find("recorrido", value).id);
    },
    replaceRouteStops(value, { paraderos }) {
      if (!Array.isArray(paraderos))
        invalid("paraderos", "Envía una lista ordenada de ocurrencias.");
      return networkWrite(() => {
        const { id } = find("recorrido", value);
        ensureNoActiveService("s.recorrido_id", id);
        const positions = new Set();
        const next = paraderos
          .map((stop, index) => {
            const paraderoId = idInput(stop?.paradero_id);
            const position = idInput(
              stop?.posicion === undefined ? index + 1 : stop.posicion,
            );
            if (positions.has(position))
              invalid("posicion", "Cada posición debe aparecer una sola vez.");
            positions.add(position);
            find("paradero", paraderoId);
            return { paraderoId, position };
          })
          .sort((a, b) => a.position - b.position);
        const previous = new Map(
          sequence(id).map((stop) => [stop.posicion, stop]),
        );
        const retire = db.prepare(
          "UPDATE recorrido_paradero SET vigente=0 WHERE id=?",
        );
        const insert = db.prepare(
          "INSERT INTO recorrido_paradero(recorrido_id,paradero_id,posicion) VALUES(?,?,?)",
        );
        for (const { paraderoId, position } of next) {
          const stop = previous.get(position);
          if (stop?.paradero_id !== paraderoId) {
            if (stop) retire.run(stop.id);
            insert.run(id, paraderoId, position);
          }
          previous.delete(position);
        }
        for (const stop of previous.values()) retire.run(stop.id);
        return sequence(id);
      });
    },
    state(adminId, value, body) {
      const id = positiveId(value);
      const mode = body.modo_estado === undefined ? "manual" : body.modo_estado;
      if (
        (mode === "auto" && body.estado !== undefined) ||
        (mode === "manual" &&
          !["activa", "inactiva", "temporal"].includes(body.estado)) ||
        !["auto", "manual"].includes(mode)
      )
        fail(
          400,
          "ESTADO_INVALIDO",
          "Elige modo automático o un estado manual válido.",
        );
      return transaction(db, () => {
        const line = db.prepare(`SELECT ${lineColumns} FROM linea WHERE id=?`);
        const previous = line.get(id);
        if (!previous)
          fail(404, "LINEA_NO_DISPONIBLE", "Esta línea no está disponible.");
        const visible = visibleLines();
        const oldPublished = publishLine(previous, visible);
        const savedState = mode === "manual" ? body.estado : previous.estado;
        db.prepare("UPDATE linea SET estado=?,modo_estado=? WHERE id=?").run(
          savedState,
          mode,
          id,
        );
        const published = publishLine(
          line.get(id),
          mode === "auto" ? visibleLines() : visible,
        );
        if (
          previous.modo_estado !== mode ||
          oldPublished.estado !== published.estado
        )
          db.prepare(
            "INSERT INTO linea_estado_evento(linea_id,estado_anterior,estado_nuevo,admin_id,fecha,modo_anterior,modo_nuevo) VALUES(?,?,?,?,?,?,?)",
          ).run(
            id,
            oldPublished.estado,
            published.estado,
            adminId,
            new Date().toISOString(),
            previous.modo_estado,
            mode,
          );
        return published;
      });
    },
    // GET /api/admin/lineas/eventos: latest change per line, NOT full history.
    // Optional linea_id narrows to that line's latest change (zero or one).
    // admin_id/admin_nombre and fecha identify who made the last change and when.
    events(value) {
      const sql = `SELECT e.id,e.linea_id,e.estado_anterior,e.estado_nuevo,e.modo_anterior,e.modo_nuevo,e.admin_id,e.fecha,u.nombre AS admin_nombre
        FROM linea_estado_evento e JOIN usuario u ON u.id=e.admin_id`;
      return value === undefined
        ? db
            .prepare(
              sql +
                " WHERE e.id=(SELECT MAX(id) FROM linea_estado_evento WHERE linea_id=e.linea_id) ORDER BY e.id DESC",
            )
            .all()
        : db
            .prepare(sql + " WHERE e.linea_id=? ORDER BY e.id DESC LIMIT 1")
            .all(positiveId(value));
    },
  };
}
module.exports = { adminService };
