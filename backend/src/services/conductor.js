const { transaction } = require("../database/db");
const { fail, positiveId } = require("../utils/errors");
const { postTransaction } = require("./post-idempotencia");
const { setRequestState } = require("./solicitud-estado");
const { visibleNotices } = require("./operacion");

const EARLY_START_MS = 30 * 60 * 1000;

function conductorService(db, now = () => new Date()) {
  function activeService(userId) {
    return db
      .prepare(
        "SELECT * FROM servicio WHERE conductor_id=? AND estado='activo'",
      )
      .get(userId);
  }

  function expireNotices(date) {
    db.prepare(
      "UPDATE aviso_espera SET estado='expirado' WHERE estado='activo' AND vence_en<=?",
    ).run(date);
  }

  return {
    options() {
      const vehiculos = db
        .prepare(
          `SELECT id,patente,codigo_vinculacion FROM vehiculo v WHERE activo=1
         AND estado_operativo<>'fuera_de_servicio' AND NOT EXISTS(SELECT 1 FROM servicio s WHERE s.vehiculo_id=v.id AND s.estado='activo')
         ORDER BY codigo_vinculacion`,
        )
        .all();
      const recorridos = db
        .prepare(
          `SELECT r.*,l.codigo AS linea FROM recorrido r JOIN linea l ON l.id=r.linea_id
         WHERE r.activo=1 AND l.activa=1 ORDER BY l.codigo,r.id`,
        )
        .all();
      return { vehiculos, recorridos };
    },
    startService(userId, body, key) {
      return postTransaction(db, userId, "servicio", key, body, () => {
        let turno;
        let vehiculoId;
        let recorridoId;
        if (body.turno_id !== undefined) {
          turno = db
            .prepare("SELECT * FROM turno WHERE id=? AND conductor_id=?")
            .get(positiveId(body.turno_id), userId);
          if (!turno)
            fail(404, "TURNO_NO_DISPONIBLE", "No encontramos ese turno.");
          ({ vehiculo_id: vehiculoId, recorrido_id: recorridoId } = turno);
        } else {
          vehiculoId = positiveId(body.vehiculo_id);
          recorridoId = positiveId(body.recorrido_id);
        }
        const active = activeService(userId);
        if (active) {
          if (
            turno
              ? active.turno_id === turno.id
              : active.vehiculo_id === vehiculoId &&
                active.recorrido_id === recorridoId
          )
            return { servicio: active, creado: false };
          fail(409, "CONDUCTOR_OCUPADO", "Ya tienes un servicio activo.", {
            servicio: active,
          });
        }
        if (turno) {
          if (turno.estado !== "programado")
            fail(
              409,
              "TURNO_NO_DISPONIBLE",
              "Este turno ya no se puede iniciar.",
            );
          const date = now().toISOString();
          if (
            date <
              new Date(
                Date.parse(turno.inicio) - EARLY_START_MS,
              ).toISOString() ||
            date > turno.fin
          )
            fail(
              409,
              "TURNO_FUERA_DE_HORARIO",
              "Solo puedes iniciar el turno desde 30 minutos antes de su inicio y hasta su fin.",
            );
        }
        const occupied = db
          .prepare(
            "SELECT id,vehiculo_id,recorrido_id,estado FROM servicio WHERE vehiculo_id=? AND estado='activo'",
          )
          .get(vehiculoId);
        if (occupied)
          fail(
            409,
            "VEHICULO_OCUPADO",
            "El vehículo ya tiene un servicio activo.",
            { servicio: occupied },
          );
        const vehicle = db
          .prepare(
            "SELECT estado_operativo FROM vehiculo WHERE id=? AND activo=1",
          )
          .get(vehiculoId);
        if (!vehicle)
          fail(
            404,
            "VEHICULO_NO_DISPONIBLE",
            "El vehículo no está disponible.",
          );
        if (vehicle.estado_operativo === "fuera_de_servicio")
          fail(
            409,
            "VEHICULO_FUERA_DE_SERVICIO",
            "El vehículo está fuera de servicio.",
          );
        if (
          !db
            .prepare(
              `SELECT 1 FROM recorrido r JOIN linea l ON l.id=r.linea_id
           WHERE r.id=? AND r.activo=1 AND l.activa=1`,
            )
            .get(recorridoId)
        )
          fail(
            404,
            "RECORRIDO_NO_DISPONIBLE",
            "El recorrido no está disponible.",
          );
        const servicio = db
          .prepare(
            `INSERT INTO servicio(vehiculo_id,conductor_id,recorrido_id,estado,inicio,turno_id)
           VALUES(?,?,?,'activo',?,?) RETURNING *`,
          )
          .get(
            vehiculoId,
            userId,
            recorridoId,
            now().toISOString(),
            turno?.id ?? null,
          );
        if (turno)
          db.prepare("UPDATE turno SET estado='en_curso' WHERE id=?").run(
            turno.id,
          );
        return { servicio, creado: true };
      });
    },
    closeService(userId, body, key) {
      return postTransaction(db, userId, "servicio/cerrar", key, body, () => {
        const active = activeService(userId);
        if (!active) {
          const last = db
            .prepare(
              "SELECT * FROM servicio WHERE conductor_id=? AND estado='finalizado' ORDER BY fin DESC,id DESC LIMIT 1",
            )
            .get(userId);
          return { servicio: last || null };
        }
        const date = now().toISOString();
        const requests = db
          .prepare(
            `SELECT s.id,s.estado FROM solicitud_parada s JOIN vinculo_viaje v ON v.id=s.vinculo_id
           WHERE v.servicio_id=? AND s.estado IN ('pendiente','reconocida')`,
          )
          .all(active.id);
        for (const request of requests)
          setRequestState(
            db,
            request.id,
            userId,
            request.estado,
            "expirada",
            date,
          );
        db.prepare(
          "UPDATE vinculo_viaje SET estado='cerrado',fin=? WHERE servicio_id=? AND estado='activo'",
        ).run(date, active.id);
        expireNotices(date);
        db.prepare(
          `UPDATE aviso_espera AS a SET estado='expirado' WHERE a.estado='activo'
           AND EXISTS(SELECT 1 FROM recorrido_paradero rp JOIN recorrido r ON r.id=rp.recorrido_id
             WHERE r.id=? AND rp.vigente=1 AND rp.paradero_id=a.paradero_id AND rp.posicion>=?
               AND (a.linea_id IS NULL OR a.linea_id=r.linea_id))`,
        ).run(active.recorrido_id, active.ultima_posicion);
        const servicio = db
          .prepare(
            "UPDATE servicio SET estado='finalizado',fin=? WHERE id=? RETURNING *",
          )
          .get(date, active.id);
        if (servicio.turno_id)
          db.prepare(
            "UPDATE turno SET estado='completado' WHERE id=? AND estado='en_curso'",
          ).run(servicio.turno_id);
        return { servicio };
      });
    },
    advanceService(userId, body, key) {
      return postTransaction(db, userId, "servicio/avance", key, body, () => {
        const { posicion } = body;
        if (!Number.isSafeInteger(posicion) || posicion < 0)
          fail(
            400,
            "POSICION_INVALIDA",
            "Indica una posición entera no negativa.",
          );
        const active = activeService(userId);
        if (!active) fail(409, "SIN_SERVICIO", "No tienes un servicio activo.");
        if (posicion < active.ultima_posicion)
          fail(409, "AVANCE_INVALIDO", "El servicio no puede retroceder.", {
            servicio: active,
          });
        if (posicion === active.ultima_posicion) return { servicio: active };

        expireNotices(now().toISOString());
        db.prepare(
          `UPDATE aviso_espera AS a SET estado='atendido' WHERE a.estado='activo'
           AND EXISTS(SELECT 1 FROM recorrido_paradero rp JOIN recorrido r ON r.id=rp.recorrido_id
             WHERE r.id=? AND rp.vigente=1 AND rp.paradero_id=a.paradero_id AND rp.posicion>=? AND rp.posicion<?
               AND (a.linea_id IS NULL OR a.linea_id=r.linea_id))`,
        ).run(active.recorrido_id, active.ultima_posicion, posicion);
        const servicio = db
          .prepare(
            "UPDATE servicio SET ultima_posicion=? WHERE id=? RETURNING *",
          )
          .get(posicion, active.id);
        return { servicio };
      });
    },
    updateRequest(userId, value, body) {
      const id = positiveId(value);
      const { estado } = body;
      return transaction(db, () => {
        const solicitud = db
          .prepare(
            `SELECT s.id,s.estado,s.creada_en,s.actualizada_en,s.destino_id,se.estado AS servicio_estado
           FROM solicitud_parada s JOIN vinculo_viaje v ON v.id=s.vinculo_id
           JOIN servicio se ON se.id=v.servicio_id WHERE s.id=? AND se.conductor_id=?`,
          )
          .get(id, userId);
        if (!solicitud)
          fail(
            404,
            "SOLICITUD_NO_DISPONIBLE",
            "No encontramos esa solicitud en tu servicio.",
          );
        const { servicio_estado, ...receipt } = solicitud;
        if (estado === "reconocida" || estado === "atendida") {
          if (receipt.estado === estado) return { solicitud: receipt };
          if (
            servicio_estado === "activo" &&
            (receipt.estado === "pendiente" ||
              (receipt.estado === "reconocida" && estado === "atendida"))
          ) {
            const date = now().toISOString();
            setRequestState(db, id, userId, receipt.estado, estado, date);
            return { solicitud: { ...receipt, estado, actualizada_en: date } };
          }
        }
        fail(
          409,
          "ESTADO_INVALIDO",
          "No se puede cambiar la solicitud a ese estado.",
          { estado: receipt.estado },
        );
      });
    },
    inbox(userId, requestedService) {
      // RF14
      const servicio = db
        .prepare(
          `SELECT s.id,s.recorrido_id,s.ultima_posicion,s.turno_id,v.estado_operativo,v.codigo_vinculacion,v.patente,r.nombre AS recorrido,r.sentido,l.codigo AS linea
        FROM servicio s JOIN vehiculo v ON v.id=s.vehiculo_id JOIN recorrido r ON r.id=s.recorrido_id JOIN linea l ON l.id=r.linea_id
        WHERE s.conductor_id=? AND s.estado='activo'`,
        )
        .get(userId);
      if (
        requestedService !== undefined &&
        (!servicio || positiveId(requestedService) !== servicio.id)
      )
        fail(
          403,
          "SERVICIO_AJENO",
          "Solo puedes consultar tu servicio asignado.",
        );
      const lineId = servicio
        ? db
            .prepare("SELECT linea_id FROM recorrido WHERE id=?")
            .get(servicio.recorrido_id).linea_id
        : undefined;
      const comunicados = visibleNotices(db, now(), "conductor", lineId);
      if (!servicio)
        return {
          servicio: null,
          solicitudes: [],
          paraderos: [],
          avisos: [],
          comunicados,
        };
      const solicitudes = db
        .prepare(
          `SELECT s.id,s.estado,s.creada_en,s.actualizada_en,s.destino_id,rp.posicion,p.codigo AS paradero_codigo,p.nombre AS paradero
        FROM solicitud_parada s JOIN vinculo_viaje v ON v.id=s.vinculo_id JOIN recorrido_paradero rp ON rp.id=s.destino_id
        JOIN paradero p ON p.id=rp.paradero_id WHERE v.servicio_id=? AND s.estado IN ('pendiente','reconocida') ORDER BY rp.posicion,s.creada_en,s.id`,
        )
        .all(servicio.id);
      const groups = new Map();
      for (const s of solicitudes) {
        if (!groups.has(s.destino_id))
          groups.set(s.destino_id, {
            destino_id: s.destino_id,
            posicion: s.posicion,
            codigo: s.paradero_codigo,
            nombre: s.paradero,
            cantidad: 0,
          });
        groups.get(s.destino_id).cantidad++;
      }
      expireNotices(now().toISOString());
      const avisos = db
        .prepare(
          `SELECT a.id,a.paradero_id,a.linea_id,a.estado,a.creado_en,a.vence_en,
           MIN(rp.posicion) AS posicion,p.codigo AS paradero_codigo,p.nombre AS paradero
         FROM aviso_espera a JOIN recorrido_paradero rp ON rp.paradero_id=a.paradero_id
         JOIN recorrido r ON r.id=rp.recorrido_id JOIN paradero p ON p.id=a.paradero_id
         WHERE a.estado='activo' AND r.id=? AND rp.vigente=1 AND rp.posicion>? AND (a.linea_id IS NULL OR a.linea_id=r.linea_id)
         GROUP BY a.id ORDER BY posicion,a.creado_en,a.id`,
        )
        .all(servicio.recorrido_id, servicio.ultima_posicion);
      return {
        servicio,
        solicitudes,
        paraderos: [...groups.values()],
        avisos,
        comunicados,
      };
    },
  };
}
module.exports = { conductorService };
