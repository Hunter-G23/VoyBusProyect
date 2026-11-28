const { transaction } = require("../database/db");
const { fail, positiveId } = require("../utils/errors");
const { haversine } = require("../utils/haversine");
const { FRESHNESS_MS } = require("./mapTraffic");
const { hasMapPosition } = require("./lineState");
const { postTransaction } = require("./post-idempotencia");
const { setRequestState } = require("./solicitud-estado");

const TEN_MINUTES = 10 * 60 * 1000;
const TWENTY_MINUTES = 2 * TEN_MINUTES;
// Compensa el redondeo de punto flotante al comparar los límites inclusivos.
const DISTANCE_EPSILON = 1e-6;
const queryNumber = (value) =>
  typeof value === "string" && value.trim() ? Number(value) : NaN;

function checkLocation({ latitud, longitud, precision_m }) {
  if (
    !Number.isFinite(latitud) ||
    Math.abs(latitud) > 90 ||
    !Number.isFinite(longitud) ||
    Math.abs(longitud) > 180 ||
    !Number.isFinite(precision_m) ||
    precision_m < 0 ||
    precision_m > 50
  )
    fail(
      422,
      "UBICACION_INVALIDA",
      "Indica una ubicación válida con precisión de hasta 50 m.",
    );
}

function viajeService(db, repo, now = () => new Date()) {
  const attempts = new Map();
  let nextCleanup = 0;
  function countAttempt(operation, userId, time) {
    const cutoff = time - TEN_MINUTES;
    if (time >= nextCleanup) {
      for (const [key, dates] of attempts)
        if (dates.at(-1) <= cutoff) attempts.delete(key);
      nextCleanup = time + TEN_MINUTES;
    }
    const key = `${operation}:${userId}`;
    const recent = (attempts.get(key) || []).filter((date) => date > cutoff);
    if (recent.length >= 10)
      fail(
        429,
        "DEMASIADOS_INTENTOS",
        "Espera antes de volver a enviar tu ubicación.",
      );
    attempts.set(key, [...recent, time]);
  }

  function writeLink(userId, serviceId, date) {
    // BEGIN IMMEDIATE serializes this check and the insert across connections.
    const active = repo.activeLink(userId);
    if (active) {
      if (active.servicio_id !== serviceId)
        fail(409, "VINCULO_EXISTENTE", "Ya estás vinculado a otro vehículo.", {
          vinculo: active,
        });
      return { vinculo: active, creado: false };
    }
    db.prepare(
      "INSERT INTO vinculo_viaje(pasajero_id,servicio_id,estado,inicio) VALUES(?,?,'activo',?)",
    ).run(userId, serviceId, date);
    return { vinculo: repo.activeLink(userId), creado: true };
  }

  function nearby(location, time, serviceId) {
    return repo
      .activeVehicles(true)
      .filter((vehicle) => {
        if (serviceId !== undefined && vehicle.servicio_id !== serviceId)
          return false;
        const age = time - Date.parse(vehicle.medida_en);
        return hasMapPosition(vehicle) && age >= 0 && age <= FRESHNESS_MS;
      })
      .map(
        ({
          servicio_id,
          vehiculo,
          linea,
          recorrido_id,
          sentido,
          ...position
        }) => ({
          servicio_id,
          vehiculo,
          linea,
          recorrido_id,
          sentido,
          distancia_m: haversine(location, position),
        }),
      )
      .filter((vehicle) => vehicle.distancia_m <= 40 + DISTANCE_EPSILON)
      .sort((a, b) => a.distancia_m - b.distancia_m);
  }

  function activeNotice(userId, date) {
    db.prepare(
      "UPDATE aviso_espera SET estado='expirado' WHERE pasajero_id=? AND estado='activo' AND vence_en<=?",
    ).run(userId, date);
    return db
      .prepare(
        "SELECT * FROM aviso_espera WHERE pasajero_id=? AND estado='activo'",
      )
      .get(userId);
  }

  function getRequest(userId, value) {
    const result = repo.request(positiveId(value), userId);
    if (!result)
      fail(404, "SOLICITUD_NO_DISPONIBLE", "No encontramos esa solicitud.");
    return result;
  }

  return {
    history(userId, includeActive = false) {
      const vinculos = db
        .prepare(
          `SELECT v.id,v.servicio_id,v.estado,v.inicio,v.fin,s.recorrido_id,
        ve.codigo_vinculacion,r.nombre AS recorrido,r.sentido,l.codigo AS linea
        FROM vinculo_viaje v JOIN servicio s ON s.id=v.servicio_id
        JOIN vehiculo ve ON ve.id=s.vehiculo_id JOIN recorrido r ON r.id=s.recorrido_id
        JOIN linea l ON l.id=r.linea_id WHERE v.pasajero_id=? ${includeActive ? "" : "AND v.estado='cerrado'"}
        ORDER BY COALESCE(v.fin,v.inicio) DESC,v.id DESC`,
        )
        .all(userId);
      const solicitudes = db
        .prepare(
          `SELECT s.id FROM solicitud_parada s JOIN vinculo_viaje v ON v.id=s.vinculo_id
        WHERE v.pasajero_id=? ORDER BY s.creada_en DESC,s.id DESC`,
        )
        .all(userId)
        .map((s) => repo.request(s.id, userId));
      return { vinculos, solicitudes };
    },
    deleteHistory(userId) {
      return transaction(db, () => ({ borrados: repo.deleteHistory(userId) }));
    },
    current(userId) {
      const vinculo = repo.activeLink(userId) || null;
      const solicitud = vinculo
        ? db
            .prepare(
              "SELECT id FROM solicitud_parada WHERE vinculo_id=? ORDER BY id DESC LIMIT 1",
            )
            .get(vinculo.id)
        : null;
      return {
        vinculo,
        solicitud: solicitud ? repo.request(solicitud.id, userId) : null,
      };
    },
    link(userId, body, key) {
      return postTransaction(db, userId, "vincular", key, body, () => {
        // RF08
        const codigo =
          typeof body.codigo_vehiculo === "string"
            ? body.codigo_vehiculo.trim().toUpperCase()
            : "";
        if (!/^[A-Z0-9]{4,12}$/.test(codigo))
          fail(
            400,
            "CODIGO_INVALIDO",
            "Escribe un código de 4 a 12 letras o números.",
            { codigo_vehiculo: "Por ejemplo, BUS001." },
          );
        const servicio = db
          .prepare(
            `SELECT s.id FROM servicio s JOIN vehiculo v ON v.id=s.vehiculo_id
          JOIN recorrido r ON r.id=s.recorrido_id JOIN linea l ON l.id=r.linea_id
          JOIN usuario u ON u.id=s.conductor_id
          WHERE v.codigo_vinculacion=? AND v.activo=1 AND s.estado='activo' AND r.activo=1 AND l.activa=1 AND u.activo=1 AND u.rol='conductor'`,
          )
          .get(codigo);
        if (!servicio)
          fail(
            404,
            "VEHICULO_NO_DISPONIBLE",
            "No encontramos un servicio activo para ese código.",
          );
        return writeLink(userId, servicio.id, now().toISOString());
      });
    },
    createRequest(userId, body, key) {
      return postTransaction(db, userId, "solicitudes", key, body, () => {
        // RF09
        const destino = positiveId(body.destino_id);
        const legacyKey = body.clave_idempotencia;
        if (
          (legacyKey !== undefined || key === undefined) &&
          (typeof legacyKey !== "string" ||
            !/^[A-Za-z0-9_-]{16,100}$/.test(legacyKey))
        )
          fail(400, "CLAVE_INVALIDA", "La clave de reintento no es válida.");
        const clave = legacyKey ?? `header:${key}`;
        const link = repo.activeLink(userId);
        if (!link)
          fail(
            409,
            "SIN_VINCULO",
            "Vincúlate a un vehículo antes de solicitar una parada.",
          );
        // Recover the original receipt before checking mutable service/position state.
        const previous = db
          .prepare(
            "SELECT id,destino_id FROM solicitud_parada WHERE vinculo_id=? AND clave_idempotencia=?",
          )
          .get(link.id, clave);
        if (previous) {
          if (previous.destino_id !== destino)
            fail(
              409,
              "REINTENTO_DIFERENTE",
              "Este intento ya se usó para otro destino.",
            );
          return {
            solicitud: repo.request(previous.id, userId),
            creada: false,
          };
        }
        if (link.servicio_estado !== "activo")
          fail(409, "SERVICIO_FINALIZADO", "El servicio ya finalizó.");
        const stop = db
          .prepare(
            "SELECT rp.* FROM recorrido_paradero rp JOIN paradero p ON p.id=rp.paradero_id WHERE rp.id=? AND rp.vigente=1 AND p.activo=1",
          )
          .get(destino);
        if (
          !stop ||
          stop.recorrido_id !== link.recorrido_id ||
          stop.posicion <= link.ultima_posicion
        )
          fail(
            400,
            "DESTINO_INVALIDO",
            "Elige un paradero que aún no haya pasado en este recorrido.",
          );
        const active = repo.activeRequest(link.id);
        if (active)
          fail(
            409,
            "SOLICITUD_ACTIVA",
            "Ya tienes una solicitud activa. Consulta su seguimiento.",
            { solicitud: repo.request(active.id, userId) },
          );
        const date = now().toISOString();
        const result = db
          .prepare(
            "INSERT INTO solicitud_parada(vinculo_id,destino_id,clave_idempotencia,estado,creada_en,actualizada_en) VALUES(?,?,?,'pendiente',?,?)",
          )
          .run(link.id, destino, clave, date, date);
        db.prepare(
          "INSERT INTO evento_solicitud(solicitud_id,actor_id,estado_nuevo,fecha) VALUES(?,?,'pendiente',?)",
        ).run(result.lastInsertRowid, userId, date);
        return {
          solicitud: repo.request(Number(result.lastInsertRowid), userId),
          creada: true,
        };
      });
    },
    getRequest,
    cancelRequest(userId, body, key, id) {
      const requestId = positiveId(id);
      return postTransaction(
        db,
        userId,
        `solicitudes/${requestId}/cancelar`,
        key,
        body,
        () => {
          const solicitud = getRequest(userId, requestId);
          if (solicitud.estado === "cancelada") return { solicitud };
          if (solicitud.estado !== "pendiente")
            fail(
              409,
              "ESTADO_INVALIDO",
              "Solo puedes cancelar una solicitud pendiente.",
              { estado: solicitud.estado, solicitud },
            );
          setRequestState(
            db,
            requestId,
            userId,
            solicitud.estado,
            "cancelada",
            now().toISOString(),
          );
          return { solicitud: getRequest(userId, requestId) };
        },
      );
    },
    unlink(userId, body, key) {
      return postTransaction(db, userId, "desvincular", key, body, () => {
        const link = repo.activeLink(userId);
        const active = link && repo.activeRequest(link.id);
        if (active) {
          const solicitud = repo.request(active.id, userId);
          fail(409, "SOLICITUD_ACTIVA", "Tienes una solicitud activa.", {
            estado: solicitud.estado,
            solicitud,
          });
        }
        if (link) {
          const vinculo = db
            .prepare(
              "UPDATE vinculo_viaje SET estado='cerrado',fin=? WHERE id=? RETURNING *",
            )
            .get(now().toISOString(), link.id);
          return { vinculo };
        }
        const vinculo = db
          .prepare(
            "SELECT * FROM vinculo_viaje WHERE pasajero_id=? AND estado='cerrado' ORDER BY fin DESC,id DESC LIMIT 1",
          )
          .get(userId);
        return { vinculo: vinculo || null };
      });
    },
    nearby(query) {
      const location = {
        latitud: queryNumber(query.lat),
        longitud: queryNumber(query.lon),
        precision_m: queryNumber(query.precision),
      };
      checkLocation(location);
      return { vehiculos: nearby(location, now().getTime()) };
    },
    linkNearby(userId, body, key) {
      return postTransaction(db, userId, "vincular-cercania", key, body, () => {
        const date = now();
        // shortcut: GPS declarado por el pasajero, limitado a usuarios autenticados e intentos acotados.
        countAttempt("vincular-cercania", userId, date.getTime());
        checkLocation(body);
        const serviceId = positiveId(body.servicio_id);
        if (!nearby(body, date.getTime(), serviceId).length)
          fail(
            422,
            "VEHICULO_NO_CERCANO",
            "El vehículo está lejos o su ubicación no está actualizada.",
          );
        return writeLink(userId, serviceId, date.toISOString());
      });
    },
    currentNotice(userId) {
      return { aviso: activeNotice(userId, now().toISOString()) || null };
    },
    createNotice(userId, body, key) {
      return postTransaction(db, userId, "avisos", key, body, () => {
        const date = now();
        const vinculo = repo.activeLink(userId);
        if (vinculo)
          fail(409, "VIAJE_ACTIVO", "Ya estás vinculado a un vehículo.", {
            vinculo,
          });
        countAttempt("avisos", userId, date.getTime());
        const paraderoId = positiveId(body.paradero_id);
        const lineaId =
          body.linea_id == null ? null : positiveId(body.linea_id);
        const active = activeNotice(userId, date.toISOString());
        if (
          active &&
          (active.paradero_id !== paraderoId || active.linea_id !== lineaId)
        )
          fail(409, "AVISO_ACTIVO", "Ya tienes un aviso de espera activo.", {
            aviso: active,
          });
        checkLocation(body);
        const stop = db
          .prepare(
            "SELECT latitud,longitud FROM paradero WHERE id=? AND activo=1",
          )
          .get(paraderoId);
        if (!stop)
          fail(
            404,
            "PARADERO_NO_DISPONIBLE",
            "Este paradero no está disponible.",
          );
        if (haversine(body, stop) > 60 + DISTANCE_EPSILON)
          fail(
            422,
            "PARADERO_NO_CERCANO",
            "Debes estar a 60 m o menos del paradero.",
          );
        if (active) return { aviso: active, creado: false };
        if (
          lineaId !== null &&
          !db
            .prepare(
              `SELECT 1 FROM recorrido_paradero rp JOIN recorrido r ON r.id=rp.recorrido_id
           WHERE rp.paradero_id=? AND rp.vigente=1 AND r.linea_id=? AND r.activo=1`,
            )
            .get(paraderoId, lineaId)
        )
          fail(
            422,
            "LINEA_NO_DISPONIBLE",
            "La línea no pasa por este paradero.",
          );
        const aviso = db
          .prepare(
            `INSERT INTO aviso_espera(pasajero_id,paradero_id,linea_id,estado,creado_en,vence_en)
           VALUES(?,?,?,'activo',?,?) RETURNING *`,
          )
          .get(
            userId,
            paraderoId,
            lineaId,
            date.toISOString(),
            new Date(date.getTime() + TWENTY_MINUTES).toISOString(),
          );
        return { aviso, creado: true };
      });
    },
    cancelNotice(userId) {
      return transaction(db, () => {
        const active = activeNotice(userId, now().toISOString());
        if (active)
          db.prepare(
            "UPDATE aviso_espera SET estado='cancelado' WHERE id=?",
          ).run(active.id);
      });
    },
  };
}
module.exports = { viajeService };
