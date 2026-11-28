const { performance } = require("node:perf_hooks");
const { setTimeout: delay } = require("node:timers/promises");
const passwords = require("./passwords");
const jwt = require("jsonwebtoken");
const { fail } = require("../utils/errors");
const { transaction } = require("../database/db");
const { sessionDuration, signSession } = require("./session");
const { phoneService, normalizePhone } = require("./auth-phone");
const { emailService } = require("./auth-email");
function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}
function isValidEmail(correo) {
  return correo.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
}
function validateName(value, errors) {
  const nombre = typeof value === "string" ? value.trim() : "";
  if (nombre.length < 2 || nombre.length > 80)
    errors.nombre = "Escribe un nombre de 2 a 80 caracteres.";
  return nombre;
}
function validatePassword(
  password,
  confirmation,
  errors,
  field = "contrasena",
) {
  if (
    typeof password !== "string" ||
    [...password].length < 8 ||
    [...password].length > 64 ||
    Buffer.byteLength(password, "utf8") > 72
  )
    errors[field] = "Usa entre 8 y 64 caracteres, con máximo de 72 bytes.";
  if (typeof password !== "string" || confirmation !== password)
    errors.confirmacion = "Las contraseñas deben coincidir.";
}
function check(errors) {
  if (Object.keys(errors).length)
    fail(400, "DATOS_INVALIDOS", "Revisa los campos indicados.", errors);
}
let oauthClient;
async function verifyGoogleIdToken(options) {
  const { OAuth2Client } = require("google-auth-library");
  oauthClient ??= new OAuth2Client();
  const ticket = await oauthClient.verifyIdToken(options);
  return ticket.getPayload();
}
function invalidCredentials() {
  fail(401, "CREDENCIALES_INVALIDAS", "Correo o contraseña incorrectos.");
}
function invalidGoogle() {
  fail(401, "GOOGLE_INVALIDO", "La credencial de Google no es válida.");
}
const registrationToken = {
  algorithm: "HS256",
  issuer: "voybus",
  audience: "voybus-telefono-registro",
};

function authService(db, repo, config, verifyGoogle = verifyGoogleIdToken) {
  const google = Object.fromEntries(
    Object.entries(config.googleClientIds || {}).filter(([, id]) => id),
  );
  const audiences = Object.values(google);
  const phone = phoneService(config);
  const email = emailService(config);
  function userByPhone(telefono) {
    return db
      .prepare("SELECT id,activo FROM usuario WHERE telefono=?")
      .get(telefono);
  }
  function session(id, version = repo.sessionVersion(id)) {
    const usuario = repo.userById(id);
    const token = signSession(usuario, version, config.jwtSecret);
    return { token, usuario, expira_en: sessionDuration(usuario.rol) };
  }
  function revokeSessions(id) {
    db.prepare(
      "UPDATE usuario SET sesion_version=sesion_version+1 WHERE id=?",
    ).run(id);
  }
  function assertCurrent(id, version) {
    const user = db.prepare("SELECT * FROM usuario WHERE id=?").get(id);
    if (!user?.activo || user.sesion_version !== version)
      fail(401, "SESION_INVALIDA", "Tu sesión cambió. Vuelve a ingresar.");
    return user;
  }
  function lastMethod() {
    fail(409, "ULTIMO_METODO", "Conserva al menos un método de acceso.");
  }
  function availableEmail(id, value) {
    const correo = normalizeEmail(value);
    if (!isValidEmail(correo)) check({ correo: "Escribe un correo válido." });
    const owner = repo.userByEmail(correo);
    if (owner && owner.id !== id)
      fail(409, "CORREO_REGISTRADO", "Este correo ya tiene una cuenta.");
    return correo;
  }
  async function googleClaims(body) {
    if (!audiences.length)
      fail(503, "GOOGLE_NO_CONFIGURADO", "Google no está disponible.");
    if (typeof body.id_token !== "string" || !body.id_token) invalidGoogle();
    let claims;
    try {
      claims = await verifyGoogle({
        idToken: body.id_token,
        audience: audiences,
      });
    } catch {
      invalidGoogle();
    }
    const correo = normalizeEmail(claims?.email);
    const sub = claims?.sub;
    if (
      claims?.email_verified !== true ||
      typeof sub !== "string" ||
      !sub ||
      !isValidEmail(correo)
    )
      invalidGoogle();
    return { correo, sub, name: claims.name };
  }

  return {
    providers() {
      return {
        google: audiences.length ? google : null,
        telefono: phone.mode ? { modo: phone.mode } : null,
      };
    },
    async google(body) {
      const { correo, sub, name: googleName } = await googleClaims(body);
      return transaction(db, () => {
        const linked = db
          .prepare("SELECT id,activo FROM usuario WHERE google_sub=?")
          .get(sub);
        if (linked) {
          if (!linked.activo) invalidCredentials();
          return { ...session(linked.id), nuevo: false, vinculada: false };
        }
        const existing = repo.userByEmail(correo);
        if (existing) {
          if (!existing.activo) invalidCredentials();
          if (existing.google_sub !== null || !existing.google_auto_link)
            fail(
              409,
              "CUENTA_GOOGLE_DISTINTA",
              "Inicia sesión con un método de la cuenta para vincular Google.",
            );
          db.prepare(
            "UPDATE usuario SET google_sub=?,password_hash=NULL,sesion_version=sesion_version+1 WHERE id=?",
          ).run(sub, existing.id);
          return { ...session(existing.id), nuevo: false, vinculada: true };
        }
        const name =
          typeof googleName === "string"
            ? googleName.trim().slice(0, 80).trimEnd()
            : "";
        const nombre =
          name.length >= 2 ? name : correo.split("@")[0].slice(0, 80);
        const result = db
          .prepare(
            "INSERT INTO usuario(nombre,correo,google_sub,rol,creado_en) VALUES(?,?,?,'pasajero',?)",
          )
          .run(nombre, correo, sub, new Date().toISOString());
        return {
          ...session(Number(result.lastInsertRowid)),
          nuevo: true,
          vinculada: false,
        };
      });
    },
    async linkGoogle(id, body) {
      const version = repo.sessionVersion(id);
      const { sub } = await googleClaims(body);
      return transaction(db, () => {
        assertCurrent(id, version);
        const owner = db
          .prepare("SELECT id FROM usuario WHERE google_sub=?")
          .get(sub);
        if (owner && owner.id !== id)
          fail(
            409,
            "GOOGLE_EN_USO",
            "Esta cuenta de Google ya está vinculada.",
          );
        db.prepare(
          "UPDATE usuario SET google_sub=?,google_auto_link=0 WHERE id=?",
        ).run(sub, id);
        return repo.userById(id);
      });
    },
    unlinkGoogle(id) {
      return transaction(db, () => {
        const user = repo.userById(id);
        if (
          user.google &&
          !user.telefono &&
          !(user.correo && user.tiene_contrasena)
        )
          lastMethod();
        db.prepare(
          "UPDATE usuario SET google_sub=NULL,google_auto_link=0 WHERE id=?",
        ).run(id);
        return repo.userById(id);
      });
    },
    async linkPhone(id, body) {
      const version = repo.sessionVersion(id);
      const registered = (telefono) => {
        const owner = userByPhone(telefono);
        if (owner && owner.id !== id)
          fail(
            409,
            "TELEFONO_REGISTRADO",
            "Este teléfono ya tiene una cuenta.",
          );
      };
      registered(normalizePhone(body.telefono) || null);
      const telefono = await phone.verify(body.telefono, body.codigo);
      return transaction(db, () => {
        assertCurrent(id, version);
        registered(telefono);
        db.prepare("UPDATE usuario SET telefono=? WHERE id=?").run(
          telefono,
          id,
        );
        return repo.userById(id);
      });
    },
    unlinkPhone(id) {
      return transaction(db, () => {
        const user = repo.userById(id);
        if (
          user.telefono &&
          !user.google &&
          !(user.correo && user.tiene_contrasena)
        )
          lastMethod();
        db.prepare("UPDATE usuario SET telefono=NULL WHERE id=?").run(id);
        return repo.userById(id);
      });
    },
    emailCode(id, body, ip) {
      return email.send(id, availableEmail(id, body.correo), ip);
    },
    changeEmail(id, body) {
      return transaction(db, () => {
        const correo = availableEmail(id, body.correo);
        email.verify(id, correo, body.codigo);
        db.prepare(
          "UPDATE usuario SET correo=?,google_auto_link=0 WHERE id=?",
        ).run(correo, id);
        return repo.userById(id);
      });
    },
    phoneCode(body, ip) {
      return phone.send(body.telefono, ip);
    },
    async phoneVerify(body) {
      const telefono = await phone.verify(body.telefono, body.codigo);
      const user = userByPhone(telefono);
      if (user) {
        if (!user.activo) invalidCredentials();
        return { ...session(user.id), nuevo: false };
      }
      const registro = jwt.sign(
        { proposito: "telefono-registro" },
        config.jwtSecret,
        {
          ...registrationToken,
          subject: telefono,
          expiresIn: 600,
        },
      );
      return { nuevo: true, registro };
    },
    phoneRegister(body) {
      phone.requireMode();
      const errors = {};
      const nombre = validateName(body.nombre, errors);
      let telefono;
      try {
        const payload = jwt.verify(body.registro, config.jwtSecret, {
          algorithms: [registrationToken.algorithm],
          issuer: registrationToken.issuer,
          audience: registrationToken.audience,
        });
        if (payload.proposito === "telefono-registro")
          telefono = normalizePhone(payload.sub);
      } catch {
        // Missing, expired or invalid proofs use the same field error.
      }
      if (!telefono) errors.registro = "Vuelve a verificar tu teléfono.";
      check(errors);
      const result = db
        .prepare(
          `INSERT INTO usuario(nombre,telefono,rol,creado_en) VALUES(?,?,'pasajero',?)
         ON CONFLICT(telefono) DO NOTHING`,
        )
        .run(nombre, telefono, new Date().toISOString());
      if (!result.changes)
        fail(409, "TELEFONO_REGISTRADO", "Este teléfono ya tiene una cuenta.");
      return session(Number(result.lastInsertRowid));
    },
    async register(body) {
      // RF01
      const errors = {};
      const nombre = validateName(body.nombre, errors);
      const correo = normalizeEmail(body.correo);
      if (!isValidEmail(correo)) errors.correo = "Escribe un correo válido.";
      const password = body.contrasena;
      validatePassword(password, body.confirmacion, errors);
      if (Object.hasOwn(body, "rol"))
        errors.rol = "El registro público solo crea pasajeros.";
      check(errors);
      const hash = await passwords.hashPassword(password);
      let result;
      try {
        result = db
          .prepare(
            "INSERT INTO usuario(nombre,correo,password_hash,rol,creado_en) VALUES(?,?,?,'pasajero',?)",
          )
          .run(nombre, correo, hash, new Date().toISOString());
      } catch (error) {
        if (String(error.message).includes("UNIQUE"))
          fail(409, "CORREO_REGISTRADO", "Este correo ya tiene una cuenta.", {
            correo: "Usa otro correo o inicia sesión.",
          });
        throw error;
      }
      return repo.userById(Number(result.lastInsertRowid));
    },
    async login(body) {
      // RF02
      const start = performance.now();
      async function rejectLogin() {
        // Cover the bcrypt cost of a legacy account even for an unknown email.
        const remaining = 450 - (performance.now() - start);
        if (remaining > 0) await delay(remaining);
        invalidCredentials();
      }
      const user = repo.userByEmail(normalizeEmail(body.correo));
      const password =
        typeof body.contrasena === "string" ? body.contrasena : "";
      const hash = user?.password_hash;
      const acceptedLength = Buffer.byteLength(password) <= 72;
      const valid = await passwords.verifyPassword(
        acceptedLength ? password : "",
        acceptedLength ? hash ?? undefined : undefined,
      );
      if (!user?.activo || !hash || !valid || !acceptedLength)
        return rejectLogin();

      const select = db.prepare(
        "SELECT activo,password_hash,sesion_version FROM usuario WHERE id=?",
      );
      const sameSession = (current) =>
        current?.activo && current.sesion_version === user.sesion_version;
      let current = select.get(user.id);
      if (!sameSession(current)) return rejectLogin();
      if (passwords.isLegacy(hash) && current.password_hash === hash) {
        const upgraded = await passwords.hashPassword(password);
        const result = db
          .prepare(
            `UPDATE usuario SET password_hash=?
           WHERE id=? AND password_hash=? AND sesion_version=? AND activo=1`,
          )
          .run(upgraded, user.id, hash, user.sesion_version);
        if (result.changes) return session(user.id, user.sesion_version);
        current = select.get(user.id);
      }
      if (!sameSession(current)) return rejectLogin();
      if (current.password_hash !== hash) {
        // A concurrent login can migrate the same credential without revoking sessions.
        const migrated = current.password_hash;
        if (
          !passwords.isLegacy(hash) ||
          !migrated?.startsWith("scrypt$") ||
          !(await passwords.verifyPassword(password, migrated))
        )
          return rejectLogin();
        current = select.get(user.id);
        if (!sameSession(current) || current.password_hash !== migrated)
          return rejectLogin();
      }
      return session(user.id, user.sesion_version);
    },
    logout: revokeSessions,
    closeSessions(id) {
      return transaction(db, () => {
        revokeSessions(id);
        return session(id);
      });
    },
    async deleteAccount(id, body) {
      if (body.confirmacion !== "ELIMINAR")
        check({ confirmacion: 'Escribe "ELIMINAR" para continuar.' });
      const version = repo.sessionVersion(id);
      const user = assertCurrent(id, version);
      if (user.password_hash) {
        const password = body.contrasena;
        if (
          typeof password !== "string" ||
          Buffer.byteLength(password) > 72 ||
          !(await passwords.verifyPassword(password, user.password_hash))
        )
          fail(401, "CONTRASENA_INCORRECTA", "La contraseña no es correcta.");
      }
      transaction(db, () => {
        const current = assertCurrent(id, version);
        if (current.rol !== "pasajero")
          fail(
            403,
            "ACCESO_DENEGADO",
            "Solo los pasajeros pueden eliminar su cuenta.",
          );
        if (repo.activeLink(id) || repo.hasActiveRequest(id))
          fail(
            409,
            "VIAJE_ACTIVO",
            "Finaliza tu viaje o solicitud para eliminar la cuenta.",
          );
        repo.deleteHistory(id);
        db.prepare("DELETE FROM favorito WHERE usuario_id=?").run(id);
        db.prepare("DELETE FROM usuario_foto WHERE usuario_id=?").run(id);
        db.prepare(
          "DELETE FROM preferencia_notificacion WHERE usuario_id=?",
        ).run(id);
        db.prepare(
          "UPDATE evento_solicitud SET actor_id=NULL WHERE actor_id=?",
        ).run(id);
        db.prepare("DELETE FROM usuario WHERE id=?").run(id);
      });
    },
    update(id, body) {
      const errors = {};
      const nombre = validateName(body.nombre, errors);
      check(errors);
      db.prepare("UPDATE usuario SET nombre=? WHERE id=?").run(nombre, id);
      return repo.userById(id);
    },
    async password(id, body) {
      const previous = db
        .prepare("SELECT password_hash,sesion_version FROM usuario WHERE id=?")
        .get(id);
      if (
        previous.password_hash !== null &&
        !(await passwords.verifyPassword(
          typeof body.actual === "string" ? body.actual : "",
          previous.password_hash,
        ))
      )
        fail(
          403,
          "CONTRASENA_INCORRECTA",
          "La contraseña actual no es correcta.",
        );
      const errors = {};
      validatePassword(body.nueva, body.confirmacion, errors, "nueva");
      check(errors);
      const hash = await passwords.hashPassword(body.nueva);
      // Compare-and-swap: a concurrent password change cannot reuse the old credentials.
      const result = db
        .prepare(
          `UPDATE usuario SET password_hash=?,sesion_version=sesion_version+1
        WHERE id=? AND password_hash IS ? AND sesion_version=? AND activo=1`,
        )
        .run(hash, id, previous.password_hash, previous.sesion_version);
      if (!result.changes)
        fail(401, "SESION_INVALIDA", "Tu sesión cambió. Vuelve a ingresar.");
      return session(id, previous.sesion_version + 1);
    },
    photo(id) {
      const photo = db
        .prepare("SELECT tipo,datos FROM usuario_foto WHERE usuario_id=?")
        .get(id);
      if (!photo)
        fail(404, "FOTO_NO_DISPONIBLE", "No tienes una foto de perfil.");
      return photo;
    },
    putPhoto(id, body) {
      const { tipo, datos_base64 } = body;
      if (
        typeof datos_base64 !== "string" ||
        !["image/jpeg", "image/png"].includes(tipo)
      )
        fail(400, "FOTO_INVALIDA", "Envía una imagen JPEG o PNG en base64.");
      if (datos_base64.length > 4 * Math.ceil(524288 / 3))
        fail(413, "FOTO_EXTENSA", "La foto no puede superar 512 KB.");
      if (
        !datos_base64.length ||
        datos_base64.length % 4 ||
        !/^[A-Za-z0-9+/]*={0,2}$/.test(datos_base64)
      )
        fail(400, "FOTO_INVALIDA", "El contenido base64 no es válido.");
      const datos = Buffer.from(datos_base64, "base64");
      if (datos.length > 524288)
        fail(413, "FOTO_EXTENSA", "La foto no puede superar 512 KB.");
      const firma =
        tipo === "image/png"
          ? Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
          : Buffer.from([255, 216, 255]);
      if (
        datos.toString("base64") !== datos_base64 ||
        !datos.subarray(0, firma.length).equals(firma)
      )
        fail(
          400,
          "FOTO_INVALIDA",
          "El contenido no corresponde a una imagen JPEG o PNG válida.",
        );
      db.prepare(
        `INSERT INTO usuario_foto(usuario_id,tipo,datos,actualizada_en) VALUES(?,?,?,?)
        ON CONFLICT(usuario_id) DO UPDATE SET tipo=excluded.tipo,datos=excluded.datos,actualizada_en=excluded.actualizada_en`,
      ).run(id, tipo, datos, new Date().toISOString());
      return repo.userById(id);
    },
    deletePhoto(id) {
      db.prepare("DELETE FROM usuario_foto WHERE usuario_id=?").run(id);
    },
    preferences(id, body) {
      if (Object.hasOwn(body, "idioma") && !["es", "en"].includes(body.idioma))
        fail(400, "IDIOMA_INVALIDO", "Elige español o inglés.");
      if (
        Object.hasOwn(body, "notificaciones") &&
        (!body.notificaciones ||
          typeof body.notificaciones !== "object" ||
          Array.isArray(body.notificaciones) ||
          Object.entries(body.notificaciones).some(
            ([tipo, activa]) =>
              !["estado_linea_favorita", "solicitud"].includes(tipo) ||
              typeof activa !== "boolean",
          ))
      )
        fail(
          400,
          "PREFERENCIAS_INVALIDAS",
          "Indica un valor booleano para cada tipo de notificación.",
        );
      transaction(db, () => {
        if (body.idioma)
          db.prepare("UPDATE usuario SET idioma=? WHERE id=?").run(
            body.idioma,
            id,
          );
        for (const [tipo, activa] of Object.entries(body.notificaciones || {}))
          db.prepare(
            `INSERT INTO preferencia_notificacion(usuario_id,tipo,activa) VALUES(?,?,?)
            ON CONFLICT(usuario_id,tipo) DO UPDATE SET activa=excluded.activa`,
          ).run(id, tipo, Number(activa));
      });
      return repo.userById(id);
    },
  };
}
module.exports = {
  authService,
  normalizeEmail,
  isValidEmail,
  validateName,
  validatePassword,
  check,
};
