const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const { openDatabase, migrate } = require("../src/database/db");
const { createApp } = require("../src/app");
const { fixtures, password } = require("./fixtures");

const config = {
  jwtSecret: "fixture-secret-at-least-thirty-two-characters",
  origins: ["http://localhost:8081"],
  googleClientIds: { web: "test-web", android: "test-android" },
};
const passengerDuration = 30 * 24 * 3600;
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
    async (options) => {
      assert.deepEqual(options.audience, ["test-web", "test-android"]);
      const payload = claims[options.idToken];
      if (!payload) throw new Error("Unrecognized test token");
      return payload;
    },
  ).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}/api/auth`;
}

async function call(path, body, token, headers = {}) {
  const response = await fetch(base + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    headers: response.headers,
    data: await response.json(),
  };
}

const google = (id_token) => call("/google", { id_token });
const login = (correo, contrasena = password) =>
  call("/login", { correo, contrasena });
const send = (telefono) => call("/telefono/codigo", { telefono });
const verify = (telefono, codigo) =>
  call("/telefono/verificar", { telefono, codigo });

test("publica proveedores disponibles y crea un pasajero de Google una sola vez", async () => {
  await start();
  assert.deepEqual((await call("/proveedores")).data, {
    google: config.googleClientIds,
    telefono: { modo: "dev" },
  });
  assert.equal((await google("invalid")).data.error.codigo, "GOOGLE_INVALIDO");
  claims.first = {
    sub: "new-sub",
    email: "  NUEVA@example.test ",
    email_verified: false,
  };
  assert.equal((await google("first")).status, 401);
  claims.first.email_verified = true;
  const created = await google("first");
  assert.equal(created.status, 200);
  assert.equal(created.data.nuevo, true);
  assert.equal(created.data.vinculada, false);
  assert.equal(created.data.expira_en, passengerDuration);
  assert.equal(created.data.usuario.nombre, "nueva");
  assert.equal(created.data.usuario.correo, "nueva@example.test");
  assert.equal(created.data.usuario.rol, "pasajero");
  assert.equal(created.data.usuario.google, true);
  assert.equal(created.data.usuario.tiene_contrasena, false);
  assert.equal(created.data.usuario.telefono, null);
  assert.doesNotMatch(
    JSON.stringify(created.data.usuario),
    /new-sub|password_hash/,
  );
  claims.first.email = "pasajero@example.test";
  const later = await google("first");
  assert.equal(later.data.nuevo, false);
  assert.equal(later.data.usuario.id, created.data.usuario.id);
  const register = await call("/registro", {
    correo: "NUEVA@example.test",
    nombre: "Duplicada",
    contrasena: password,
    confirmacion: password,
  });
  assert.equal(register.status, 409);
  assert.equal(register.data.error.codigo, "CORREO_REGISTRADO");
});

test("Google vincula el correo, invalida clave y sesión, y rechaza otro sub", async () => {
  await start();
  const email = "pasajero@example.test";
  const previous = await login(email);
  claims.link = {
    sub: "link-sub",
    email,
    email_verified: true,
    name: "Nombre de Google",
  };
  const linked = await google("link");
  assert.equal(linked.status, 200);
  assert.equal(linked.data.vinculada, true);
  assert.equal(linked.data.nuevo, false);
  assert.equal(linked.data.usuario.id, previous.data.usuario.id);
  assert.equal(linked.data.usuario.tiene_contrasena, false);
  assert.equal(jwt.decode(linked.data.token).sv, 1);
  assert.equal((await call("/me", undefined, previous.data.token)).status, 401);
  assert.equal((await call("/me", undefined, linked.data.token)).status, 200);
  const invalid = await login(email);
  assert.equal(invalid.status, 401);
  assert.deepEqual(invalid.data, (await login("ausente@example.test")).data);
  claims.other = { ...claims.link, sub: "different-sub" };
  const conflict = await google("other");
  assert.equal(conflict.status, 409);
  assert.equal(conflict.data.error.codigo, "CUENTA_GOOGLE_DISTINTA");

  db.prepare("UPDATE usuario SET activo=0 WHERE id=?").run(
    linked.data.usuario.id,
  );
  assert.deepEqual((await google("link")).data, invalid.data);
});

test("crea la primera contraseña sin actual y permite iniciar sesión con ella", async () => {
  await start();
  claims.first = {
    sub: "password-sub",
    email: "clave@example.test",
    email_verified: true,
  };
  const original = await google("first");
  const created = await call(
    "/contrasena",
    { nueva: password, confirmacion: password },
    original.data.token,
  );
  assert.equal(created.status, 200);
  assert.equal(created.data.usuario.tiene_contrasena, true);
  assert.equal((await call("/me", undefined, original.data.token)).status, 401);
  assert.equal(
    (await login("clave@example.test")).data.usuario.id,
    created.data.usuario.id,
  );
});

function devCodes(t) {
  let clock = Date.now();
  t.mock.method(Date, "now", () => clock);
  const log = t.mock.method(console, "log", () => {});
  return {
    lastCode: () => /: (\d{6})$/.exec(log.mock.calls.at(-1).arguments[0])[1],
    advance: (seconds) => {
      clock += seconds * 1000;
    },
  };
}

test("SMS dev normaliza, verifica una vez, registra y vuelve a la misma cuenta", async (t) => {
  await start();
  const { lastCode, advance } = devCodes(t);
  const phone = "+56912345678";
  const invalid = await send("000");
  assert.equal(invalid.status, 400);
  assert.ok(invalid.data.error.campos.telefono);
  assert.deepEqual((await send("(9) 1234-5678")).data, {
    enviado: true,
    expira_en: 600,
    modo: "dev",
  });
  const code = lastCode();
  const checked = await verify(phone, code);
  assert.equal(checked.data.nuevo, true);
  assert.equal(jwt.decode(checked.data.registro).sub, phone);
  assert.equal(
    jwt.decode(checked.data.registro).proposito,
    "telefono-registro",
  );
  assert.equal(
    (await call("/me", undefined, checked.data.registro)).status,
    401,
  );
  assert.equal((await verify(phone, code)).status, 400);

  const body = { registro: checked.data.registro, nombre: "Pasajera nueva" };
  const registered = await call("/telefono/registro", body);
  assert.equal(registered.status, 201);
  assert.equal(registered.data.usuario.telefono, phone);
  assert.equal(registered.data.usuario.correo, null);
  assert.equal(registered.data.usuario.tiene_contrasena, false);
  const duplicate = await call("/telefono/registro", body);
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.data.error.codigo, "TELEFONO_REGISTRADO");

  advance(30);
  assert.equal((await send(phone)).status, 200);
  const later = await verify(phone, lastCode());
  assert.equal(later.data.nuevo, false);
  assert.equal(later.data.usuario.id, registered.data.usuario.id);
});

test("SMS invalida tras cinco fallos, vence y aplica los tres límites de envío", async (t) => {
  await start();
  const { lastCode, advance } = devCodes(t);
  const phone = "+56912345678";
  assert.equal((await send(phone)).status, 200);
  const code = lastCode();
  const wrong = code === "000000" ? "111111" : "000000";
  const limited = await send("912345678");
  assert.equal(limited.status, 429);
  assert.equal(limited.data.error.codigo, "DEMASIADOS_INTENTOS");
  for (let i = 0; i < 5; i++) {
    const response = await verify(phone, wrong);
    assert.equal(response.status, 400);
    assert.ok(response.data.error.campos.codigo);
  }
  assert.equal((await verify(phone, code)).status, 400);
  for (let i = 0; i < 4; i++) {
    advance(30);
    assert.equal((await send(phone)).status, 200);
  }
  advance(600);
  assert.equal((await verify(phone, lastCode())).status, 400);
  assert.equal((await send(phone)).status, 429);
  for (let i = 0; i < 15; i++)
    assert.equal(
      (await send(`+56987654${String(i).padStart(3, "0")}`)).status,
      200,
    );
  assert.equal((await send("+56987654999")).status, 429);
  advance(3600);
  assert.equal((await send(phone)).status, 200);
});

test("producción sin credenciales desactiva proveedores y el envío dev", async (t) => {
  await start({ production: true, googleClientIds: {} });
  const log = t.mock.method(console, "log", () => {});
  assert.deepEqual((await call("/proveedores")).data, {
    google: null,
    telefono: null,
  });
  const googleLogin = await google("unavailable");
  assert.equal(googleLogin.status, 503);
  assert.equal(googleLogin.data.error.codigo, "GOOGLE_NO_CONFIGURADO");
  assert.equal((await send("+56912345678")).status, 503);
  assert.equal((await verify("+56912345678", "123456")).status, 503);
  assert.equal((await call("/telefono/registro", {})).status, 503);
  assert.equal(log.mock.callCount(), 0);
});

test("Twilio Verify inicia y verifica por REST sin imprimir el código", async (t) => {
  const twilio = {
    accountSid: "ACfake",
    authToken: "secret",
    serviceSid: "VAfake",
  };
  await start({ production: true, twilio });
  const fetchHttp = globalThis.fetch;
  const log = t.mock.method(console, "log", () => {});
  const requests = [];
  t.mock.method(globalThis, "fetch", (url, options) => {
    if (!url.startsWith("https://verify.twilio.com/"))
      return fetchHttp(url, options);
    requests.push([
      url,
      options.method,
      options.headers.Authorization,
      Object.fromEntries(options.body),
    ]);
    return Promise.resolve(
      Response.json(
        url.endsWith("/Verifications")
          ? { status: "pending", sid: "VEfake" }
          : { status: "approved" },
      ),
    );
  });
  const phone = "+56912345678";
  assert.deepEqual((await call("/proveedores")).data.telefono, {
    modo: "twilio",
  });
  assert.equal((await send(phone)).data.modo, "twilio");
  assert.equal((await verify(phone, "123456")).data.nuevo, true);
  assert.equal((await verify(phone, "123456")).status, 400);
  const url = "https://verify.twilio.com/v2/Services/VAfake/";
  const auth = "Basic " + Buffer.from("ACfake:secret").toString("base64");
  assert.deepEqual(requests, [
    [url + "Verifications", "POST", auth, { To: phone, Channel: "sms" }],
    [
      url + "VerificationCheck",
      "POST",
      auth,
      { VerificationSid: "VEfake", Code: "123456" },
    ],
  ]);
  assert.equal(log.mock.callCount(), 0);
});

test("renueva según el rol y expone X-Session-Token a CORS", async (t) => {
  await start();
  const { advance } = devCodes(t);
  const admin = await login("admin@example.test");
  const passenger = await login("pasajero@example.test");
  assert.equal(admin.data.expira_en, 3600);
  assert.equal(passenger.data.expira_en, passengerDuration);
  assert.match(passenger.headers.get("set-cookie"), /Max-Age=2592000/);
  const me = (token) =>
    call("/me", undefined, token, { Origin: config.origins[0] });
  const header = "x-session-token";
  assert.equal((await me(admin.data.token)).headers.get(header), null);
  assert.equal((await me(passenger.data.token)).headers.get(header), null);
  advance(301);
  const renewed = await me(admin.data.token);
  assert.equal(
    renewed.headers.get("access-control-expose-headers"),
    "X-Session-Token",
  );
  const renewedAdmin = jwt.decode(renewed.headers.get(header));
  assert.equal(renewedAdmin.exp - renewedAdmin.iat, 3600);
  assert.equal(renewedAdmin.sub, String(admin.data.usuario.id));
  assert.equal(renewedAdmin.sv, jwt.decode(admin.data.token).sv);
  const web = await call("/me", undefined, undefined, {
    Cookie: admin.headers.get("set-cookie").split(";")[0],
  });
  assert.match(web.headers.get("set-cookie"), /Max-Age=3600/);
  advance(3600);
  const expired = await me(admin.data.token);
  assert.equal(expired.status, 401);
  assert.equal(expired.headers.get(header), null);
  advance(passengerDuration / 2);
  const renewedPassenger = jwt.decode(
    (await me(passenger.data.token)).headers.get(header),
  );
  assert.equal(renewedPassenger.exp - renewedPassenger.iat, passengerDuration);
});
