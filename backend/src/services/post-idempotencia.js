const { createHash } = require("node:crypto");
const { transaction } = require("../database/db");
const { AppError, fail } = require("../utils/errors");

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  return value;
}

function postTransaction(db, userId, operation, key, body, action) {
  if (key === undefined) return { data: transaction(db, action) };
  if (typeof key !== "string" || !/^[\x21-\x7e]{1,255}$/.test(key))
    fail(400, "CLAVE_INVALIDA", "La clave de reintento no es válida.");

  const hash = createHash("sha256")
    .update(JSON.stringify(canonical(body)))
    .digest("hex");
  const outcome = transaction(db, () => {
    const previous = db
      .prepare(
        "SELECT huella,respuesta FROM post_idempotencia WHERE usuario_id=? AND operacion=? AND clave=?",
      )
      .get(userId, operation, key);
    if (previous) {
      if (previous.huella !== hash)
        fail(409, "CLAVE_REUTILIZADA", "Esta clave ya se usó con otro cuerpo.");
      return { ...JSON.parse(previous.respuesta), replay: true };
    }

    db.exec("SAVEPOINT peticion");
    let result;
    try {
      result = { data: action() };
    } catch (error) {
      if (!(error instanceof AppError) || error.status === 429) throw error;
      db.exec("ROLLBACK TO peticion");
      result = {
        error: {
          status: error.status,
          codigo: error.codigo,
          mensaje: error.message,
          campos: error.campos,
        },
      };
    }
    db.exec("RELEASE peticion");
    db.prepare(
      "INSERT INTO post_idempotencia(usuario_id,operacion,clave,huella,respuesta) VALUES(?,?,?,?,?)",
    ).run(userId, operation, key, hash, JSON.stringify(result));
    return result;
  });
  if (outcome.error) {
    const { status, codigo, mensaje, campos } = outcome.error;
    fail(status, codigo, mensaje, campos);
  }
  return outcome;
}

module.exports = { postTransaction };
