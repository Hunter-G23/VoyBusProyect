const { fail, positiveId } = require("../utils/errors");

const hour = 3600_000;

function reportesService(db) {
  // shortcut: cuotas por proceso; compartirlas en almacenamiento si se escala la API.
  const sends = new Map();
  let nextCleanup = 0;
  function validateState(estado) {
    if (!["nuevo", "revisado"].includes(estado))
      fail(400, "ESTADO_INVALIDO", "Elige un estado válido para el reporte.");
  }

  return {
    create(userId, ip, body) {
      const { tipo, plataforma, version_app } = body;
      const mensaje =
        typeof body.mensaje === "string" ? body.mensaje.trim() : "";
      const length = [...mensaje].length;
      if (
        !["error", "sugerencia", "otro"].includes(tipo) ||
        length < 10 ||
        length > 1000 ||
        mensaje.includes("\0")
      )
        fail(
          400,
          "DATOS_INVALIDOS",
          "Elige un tipo y escribe un mensaje de 10 a 1000 caracteres.",
        );

      const now = Date.now();
      if (now >= nextCleanup) {
        for (const [key, times] of sends)
          if (times.at(-1) <= now - hour) sends.delete(key);
        nextCleanup = now + 60_000;
      }
      const keys = [`ip:${ip}`];
      if (userId != null) keys.push(`usuario:${userId}`);
      const recent = keys.map((key) =>
        (sends.get(key) || []).filter((time) => time > now - hour),
      );
      if (recent.some((times) => times.length >= 5))
        fail(
          429,
          "DEMASIADOS_INTENTOS",
          "Espera antes de enviar otro reporte.",
        );

      const reporte = db
        .prepare(
          `INSERT INTO reporte(usuario_id,tipo,mensaje,plataforma,version_app,creado_en)
        VALUES(?,?,?,?,?,?) RETURNING *`,
        )
        .get(
          userId ?? null,
          tipo,
          mensaje,
          typeof plataforma === "string"
            ? plataforma.trim().slice(0, 80) || null
            : null,
          typeof version_app === "string"
            ? version_app.trim().slice(0, 80) || null
            : null,
          new Date(now).toISOString(),
        );
      keys.forEach((key, index) => sends.set(key, [...recent[index], now]));
      return reporte;
    },
    list(estado) {
      if (estado === undefined)
        return db.prepare("SELECT * FROM reporte ORDER BY id DESC").all();
      validateState(estado);
      return db
        .prepare("SELECT * FROM reporte WHERE estado=? ORDER BY id DESC")
        .all(estado);
    },
    update(value, estado) {
      const id = positiveId(value);
      validateState(estado);
      const reporte = db
        .prepare("UPDATE reporte SET estado=? WHERE id=? RETURNING *")
        .get(estado, id);
      if (!reporte)
        fail(404, "REPORTE_NO_DISPONIBLE", "No encontramos ese reporte.");
      return reporte;
    },
  };
}

module.exports = { reportesService };
