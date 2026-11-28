const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { openDatabase, migrate } = require("../src/database/db");
const { createApp } = require("../src/app");
const { signSession } = require("../src/services/session");
const { fixtures, password } = require("./fixtures");

const config = {
  jwtSecret: "fixture-secret-at-least-thirty-two-characters",
  origins: ["http://localhost:8081"],
  googleClientIds: { web: "test-web" },
};
const passenger = signSession({ id: 1, rol: "pasajero" }, 0, config.jwtSecret);
const second = signSession({ id: 2, rol: "pasajero" }, 0, config.jwtSecret);
const driver = signSession({ id: 4, rol: "conductor" }, 0, config.jwtSecret);
const admin = signSession({ id: 6, rol: "administrador" }, 0, config.jwtSecret);
let db, server, base, claims;

beforeEach(() => {
  db = openDatabase(":memory:");
  migrate(db);
  fixtures(db);
  claims = {};
});

afterEach(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  server = undefined;
  db.close();
});

async function start(overrides = {}) {
  server = createApp(
    db,
    { ...config, ...overrides },
    undefined,
    async ({ idToken, audience }) => {
      assert.deepEqual(audience, ["test-web"]);
      return claims[idToken];
    },
  ).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
}

async function call(method, path, token, body) {
  const response = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    headers: response.headers,
    data:
      response.status === 204 ? await response.text() : await response.json(),
  };
}

function error(response, status, code) {
  assert.equal(response.status, status);
  assert.equal(response.data.error.codigo, code);
}

function devCodes(t) {
  const log = t.mock.method(console, "log", () => {});
  return () => /: (\d{6})$/.exec(log.mock.calls.at(-1).arguments[0])[1];
}

function addHistory() {
  db.exec(`
    INSERT INTO vinculo_viaje VALUES
      (10,1,1,'cerrado','2026-11-20','2026-11-21'),
      (11,1,1,'activo','2026-11-22',NULL),
      (12,2,1,'cerrado','2026-11-20','2026-11-21');
    INSERT INTO solicitud_parada VALUES
      (20,10,2,'test-idempotency-20','atendida','2026-11-20','2026-11-21'),
      (21,11,2,'test-idempotency-21','pendiente','2026-11-22','2026-11-22'),
      (22,12,2,'test-idempotency-22','expirada','2026-11-20','2026-11-21'),
      (23,11,3,'test-idempotency-23','cancelada','2026-11-22','2026-11-22');
    INSERT INTO evento_solicitud VALUES
      (30,20,1,NULL,'atendida','2026-11-21'),
      (31,21,1,NULL,'pendiente','2026-11-22'),
      (32,22,2,NULL,'expirada','2026-11-21'),
      (33,23,1,NULL,'cancelada','2026-11-22');
  `);
}

test("vincula Google sin cambiar el correo y protege el último método", async () => {
  await start();
  claims.free = {
    sub: "free",
    email: "google@example.test",
    email_verified: true,
  };
  claims.same = {
    sub: "same",
    email: "pasajero@example.test",
    email_verified: true,
  };
  claims.used = { ...claims.free, sub: "used" };
  db.exec("UPDATE usuario SET google_sub='used',password_hash=NULL WHERE id=2");

  const link = (id_token, token = passenger) =>
    call("POST", "/auth/me/google", token, { id_token });
  error(await link("invalid"), 401, "GOOGLE_INVALIDO");
  error(await link("used"), 409, "GOOGLE_EN_USO");
  const linked = await link("free");
  assert.equal(linked.status, 200);
  assert.equal(linked.data.usuario.correo, "pasajero@example.test");
  assert.equal(linked.data.usuario.google, true);
  assert.equal(linked.data.usuario.tiene_contrasena, true);
  assert.equal((await link("same")).status, 200);

  const unlink = (token) => call("DELETE", "/auth/me/google", token);
  error(await unlink(second), 409, "ULTIMO_METODO");
  assert.equal((await unlink(passenger)).data.usuario.google, false);
  assert.equal(
    (await call("POST", "/auth/google", null, { id_token: "same" })).status,
    409,
  );
  assert.equal((await link("same")).status, 200);
});

test("agrega, cambia y quita el teléfono con códigos SMS", async (t) => {
  await start();
  const code = devCodes(t);
  const add = (telefono, codigo) =>
    call("POST", "/auth/me/telefono", passenger, { telefono, codigo });
  const send = (telefono) =>
    call("POST", "/auth/telefono/codigo", null, { telefono });
  const unlink = (token) => call("DELETE", "/auth/me/telefono", token);
  db.exec(
    "UPDATE usuario SET telefono='+56991705412',correo=NULL,password_hash=NULL WHERE id=2",
  );
  error(await add("+56991705412", "123456"), 409, "TELEFONO_REGISTRADO");
  error(await unlink(second), 409, "ULTIMO_METODO");

  const first = "912345678";
  assert.equal((await send(first)).status, 200);
  error(await add(first, "incorrecto"), 400, "DATOS_INVALIDOS");
  assert.equal(
    (await add(first, code())).data.usuario.telefono,
    "+56912345678",
  );
  error(await add(first, code()), 400, "DATOS_INVALIDOS");
  const next = "+56987654321";
  assert.equal((await send(next)).status, 200);
  assert.equal((await add(next, code())).data.usuario.telefono, next);
  assert.equal((await unlink(passenger)).data.usuario.telefono, null);
});

test("normaliza el correo, verifica un código dev de un solo uso y mantiene Google", async (t) => {
  await start();
  const code = devCodes(t);
  db.exec(
    "UPDATE usuario SET correo='MiXtO@example.test' WHERE id=2; UPDATE usuario SET google_sub='linked' WHERE id=1",
  );
  const send = (correo) =>
    call("POST", "/auth/me/correo/codigo", passenger, { correo });
  const change = (correo, codigo, token = passenger) =>
    call("POST", "/auth/me/correo", token, { correo, codigo });
  error(await send("sin-arroba"), 400, "DATOS_INVALIDOS");
  error(await send("  MIXTO@example.test "), 409, "CORREO_REGISTRADO");
  error(await change("mixto@example.test", "123456"), 409, "CORREO_REGISTRADO");
  assert.deepEqual((await send("  NUEVO@example.test  ")).data, {
    enviado: true,
    expira_en: 600,
    modo: "dev",
  });
  error(await send("nuevo@example.test"), 429, "DEMASIADOS_INTENTOS");
  error(
    await change("nuevo@example.test", code(), second),
    400,
    "DATOS_INVALIDOS",
  );
  const changed = await change("NUEVO@example.test", code());
  assert.equal(changed.status, 200);
  assert.equal(changed.data.usuario.correo, "nuevo@example.test");
  assert.equal(changed.data.usuario.google, true);
  error(await change("nuevo@example.test", code()), 400, "DATOS_INVALIDOS");
  claims.linked = {
    sub: "linked",
    email: "pasajero@example.test",
    email_verified: true,
  };
  const google = await call("POST", "/auth/google", null, {
    id_token: "linked",
  });
  assert.equal(google.data.usuario.id, 1);
  assert.equal(google.data.usuario.correo, "nuevo@example.test");
});

test("en producción el correo exige Resend", async () => {
  await start({ production: true });
  const body = { correo: "nuevo@example.test", codigo: "123456" };
  error(
    await call("POST", "/auth/me/correo/codigo", passenger, body),
    503,
    "CORREO_NO_CONFIGURADO",
  );
  error(
    await call("POST", "/auth/me/correo", passenger, body),
    503,
    "CORREO_NO_CONFIGURADO",
  );
});

test("envía el código por REST con Resend y agrega un correo a una cuenta sin correo", async (t) => {
  const from = "VoyBus <info@example.test>";
  await start({ production: true, resend: { apiKey: "test-key", from } });
  db.exec(
    "UPDATE usuario SET correo=NULL,password_hash=NULL,telefono='+56912345678' WHERE id=1",
  );
  const http = globalThis.fetch;
  let codigo;
  t.mock.method(globalThis, "fetch", (url, options) => {
    if (url !== "https://api.resend.com/emails") return http(url, options);
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer test-key");
    const mail = JSON.parse(options.body);
    assert.equal(mail.from, from);
    assert.deepEqual(mail.to, ["nuevo@example.test"]);
    codigo = /\b\d{6}\b/.exec(mail.text)[0];
    return Promise.resolve(Response.json({ id: "email-id" }));
  });
  const correo = "nuevo@example.test";
  const sent = await call("POST", "/auth/me/correo/codigo", passenger, {
    correo,
  });
  assert.equal(sent.status, 200);
  assert.equal(sent.data.modo, "resend");
  assert.equal(
    (await call("POST", "/auth/me/correo", passenger, { correo, codigo })).data
      .usuario.correo,
    correo,
  );
});

test("cerrar sesiones revoca los tokens anteriores y devuelve la sesión de este dispositivo", async (t) => {
  await start();
  const initial = Date.now();
  t.mock.method(Date, "now", () => initial + 301_000);
  const closed = await call("POST", "/auth/me/cerrar-sesiones", admin);
  assert.equal(closed.status, 200);
  assert.equal(closed.data.expira_en, 3600);
  assert.equal(closed.data.usuario.id, 6);
  assert.equal(closed.headers.get("x-session-token"), null);
  assert.match(closed.headers.get("set-cookie"), /voybus_session=/);
  error(await call("GET", "/auth/me", admin), 401, "SESION_INVALIDA");
  assert.equal((await call("GET", "/auth/me", closed.data.token)).status, 200);
});

test("elimina la cuenta solo con confirmación y clave correctas y sin actividad", async () => {
  await start();
  addHistory();
  db.exec(`
    INSERT INTO favorito(usuario_id,linea_id,creado_en) VALUES(1,1,'fecha');
    INSERT INTO usuario_foto VALUES(1,'image/png',X'89504E470D0A1A0A','fecha');
    INSERT INTO preferencia_notificacion VALUES(1,'solicitud',1);
    INSERT INTO reporte(usuario_id,tipo,mensaje,creado_en) VALUES(1,'otro','Un mensaje válido','fecha');
  `);
  const remove = (token, body) => call("DELETE", "/auth/me", token, body);
  const body = { confirmacion: "ELIMINAR", contrasena: password };
  error(await remove(passenger), 400, "DATOS_INVALIDOS");
  error(
    await remove(passenger, { ...body, confirmacion: "eliminar" }),
    400,
    "DATOS_INVALIDOS",
  );
  error(
    await remove(passenger, { confirmacion: "ELIMINAR" }),
    401,
    "CONTRASENA_INCORRECTA",
  );
  error(
    await remove(passenger, { ...body, contrasena: "incorrecta" }),
    401,
    "CONTRASENA_INCORRECTA",
  );
  error(await remove(driver, body), 403, "ACCESO_DENEGADO");
  error(await remove(admin, body), 403, "ACCESO_DENEGADO");
  error(await remove(passenger, body), 409, "VIAJE_ACTIVO");
  db.exec("UPDATE vinculo_viaje SET estado='cerrado' WHERE id=11");
  error(await remove(passenger, body), 409, "VIAJE_ACTIVO");
  db.exec("UPDATE solicitud_parada SET estado='atendida' WHERE id=21");
  const deleted = await remove(passenger, body);
  assert.equal(deleted.status, 204);
  assert.equal(deleted.data, "");
  assert.match(deleted.headers.get("set-cookie"), /voybus_session=;/);
  error(await call("GET", "/auth/me", passenger), 401, "SESION_INVALIDA");
  for (const [table, field] of [
    ["usuario", "id"],
    ["favorito", "usuario_id"],
    ["usuario_foto", "usuario_id"],
    ["preferencia_notificacion", "usuario_id"],
    ["vinculo_viaje", "pasajero_id"],
    ["evento_solicitud", "actor_id"],
  ]) {
    assert.equal(
      db.prepare(`SELECT count(*) AS n FROM ${table} WHERE ${field}=1`).get().n,
      0,
    );
  }
  assert.deepEqual(
    db
      .prepare("SELECT id FROM solicitud_parada")
      .all()
      .map((row) => row.id),
    [22],
  );
  assert.equal(
    db.prepare("SELECT usuario_id FROM reporte").get().usuario_id,
    null,
  );

  db.exec(
    "UPDATE usuario SET telefono='+56912345678',password_hash=NULL WHERE id=2",
  );
  assert.equal(
    (await remove(second, { confirmacion: "ELIMINAR" })).status,
    204,
  );
});

test("un token de una cuenta borrada no funciona para una cuenta nueva", async () => {
  await start();
  claims.one = { sub: "one", email: "one@example.test", email_verified: true };
  claims.two = { sub: "two", email: "two@example.test", email_verified: true };
  const google = (id_token) => call("POST", "/auth/google", null, { id_token });
  const old = (await google("one")).data;
  const deleted = await call("DELETE", "/auth/me", old.token, {
    confirmacion: "ELIMINAR",
  });
  assert.equal(deleted.status, 204);
  const next = (await google("two")).data;
  assert.notEqual(old.usuario.id, next.usuario.id);
  error(await call("GET", "/auth/me", old.token), 401, "SESION_INVALIDA");
});

test("exporta datos propios en un adjunto JSON sin credenciales", async () => {
  await start();
  addHistory();
  db.exec(`
    UPDATE usuario SET google_sub='subject-secreto',idioma='en' WHERE id=1;
    INSERT INTO favorito(usuario_id,linea_id,creado_en) VALUES(1,1,'fecha');
    INSERT INTO preferencia_notificacion VALUES(1,'solicitud',1);
  `);
  const file = await call("GET", "/auth/me/datos", passenger);
  assert.equal(file.status, 200);
  assert.equal(
    file.headers.get("content-disposition"),
    'attachment; filename="voybus-mis-datos.json"',
  );
  assert.match(file.headers.get("content-type"), /^application\/json/);
  assert.equal(file.data.usuario.id, 1);
  assert.deepEqual(file.data.metodos, {
    google: true,
    telefono: null,
    contrasena: true,
  });
  assert.equal(file.data.preferencias.idioma, "en");
  assert.equal(file.data.preferencias.notificaciones.solicitud, true);
  assert.equal(file.data.favoritos.length, 1);
  assert.deepEqual(
    file.data.historial.vinculos.map(({ id }) => id),
    [11, 10],
  );
  assert.deepEqual(
    file.data.historial.solicitudes.map(({ id }) => id),
    [23, 21, 20],
  );
  assert.doesNotMatch(
    JSON.stringify(file.data),
    /password_hash|subject-secreto/,
  );
});

test("borra historial propio cerrado y conserva los vínculos y solicitudes activos", async () => {
  await start();
  addHistory();
  const remove = (token) => call("DELETE", "/viaje/historial", token);
  error(await remove(driver), 403, "ACCESO_DENEGADO");
  assert.deepEqual((await remove(passenger)).data, { borrados: 3 });
  assert.deepEqual((await remove(passenger)).data, { borrados: 0 });
  for (const [table, ids] of [
    ["vinculo_viaje", [11, 12]],
    ["solicitud_parada", [21, 22]],
    ["evento_solicitud", [31, 32]],
  ]) {
    assert.deepEqual(
      db
        .prepare(`SELECT id FROM ${table} ORDER BY id`)
        .all()
        .map(({ id }) => id),
      ids,
    );
  }
  const current = await call("GET", "/viaje/actual", passenger);
  assert.equal(current.data.vinculo.estado, "activo");
  assert.equal(current.data.solicitud.estado, "pendiente");
});

test("acepta reportes anónimos y autenticados con cuota compartida y gestión de admin", async (t) => {
  await start();
  const body = {
    tipo: "error",
    mensaje: "El mapa no carga.",
    plataforma: "android",
    version_app: "1.2.3",
  };
  const report = (token, data = body) => call("POST", "/reportes", token, data);
  error(await report(null, { ...body, tipo: "mal" }), 400, "DATOS_INVALIDOS");
  error(
    await report(null, { ...body, mensaje: "corto" }),
    400,
    "DATOS_INVALIDOS",
  );
  error(
    await report(null, { ...body, mensaje: "x".repeat(1001) }),
    400,
    "DATOS_INVALIDOS",
  );
  const anonymous = await report(null);
  assert.equal(anonymous.status, 201);
  assert.equal(anonymous.data.reporte.usuario_id, null);
  const first = await report(passenger);
  assert.equal(first.status, 201);
  assert.equal(first.data.reporte.usuario_id, 1);
  assert.equal(first.data.reporte.plataforma, "android");
  for (let i = 0; i < 3; i++)
    assert.equal((await report(passenger)).status, 201);
  error(await report(null), 429, "DEMASIADOS_INTENTOS");
  error(await report(passenger), 429, "DEMASIADOS_INTENTOS");

  const list = (token, query = "") =>
    call("GET", "/admin/reportes" + query, token);
  error(await list(null), 401, "SESION_INVALIDA");
  error(await list(passenger), 403, "ACCESO_DENEGADO");
  assert.equal((await list(admin)).data.reportes.length, 5);
  const mark = (token, estado, id = first.data.reporte.id) =>
    call("PATCH", `/admin/reportes/${id}`, token, { estado });
  error(await mark(passenger, "revisado"), 403, "ACCESO_DENEGADO");
  error(await mark(admin, "invalido"), 400, "ESTADO_INVALIDO");
  error(await mark(admin, "revisado", 999), 404, "REPORTE_NO_DISPONIBLE");
  assert.equal((await mark(admin, "revisado")).data.reporte.estado, "revisado");
  assert.equal((await list(admin, "?estado=revisado")).data.reportes.length, 1);

  migrate(db);
  assert.equal((await list(admin, "?estado=nuevo")).data.reportes.length, 4);
  const nextHour = Date.now() + 3600_000;
  t.mock.method(Date, "now", () => nextHour);
  assert.equal((await report(passenger)).status, 201);
});
