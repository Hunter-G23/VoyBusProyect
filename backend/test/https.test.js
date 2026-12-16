const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const { openDatabase, migrate } = require("../src/database/db");
const { createApp } = require("../src/app");
const { fixtures } = require("./fixtures");

// RNF02: en producción la API solo responde por HTTPS (detrás de un proxy TLS).
const db = openDatabase(":memory:");
migrate(db);
fixtures(db);
const config = { jwtSecret: "fixture-secret-at-least-thirty-two-characters", origins: [], googleClientIds: {} };
let server;
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  db.close();
});

async function start(overrides) {
  if (server) await new Promise((resolve) => server.close(resolve));
  server = createApp(db, { ...config, ...overrides }).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  return `http://127.0.0.1:${server.address().port}/api`;
}

test("RNF02 con HTTPS exigido rechaza HTTP plano sin procesar credenciales", async () => {
  const base = await start({ production: true, requireHttps: true });
  const login = await fetch(base + "/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ correo: "pasajero@example.test", contrasena: "cualquiera" }),
  });
  assert.equal(login.status, 426);
  assert.equal((await login.json()).error.codigo, "HTTPS_REQUERIDO");
  assert.equal((await fetch(base + "/red/lineas")).status, 426);
});

test("RNF02 acepta HTTPS informado por el proxy y agrega HSTS", async () => {
  const base = await start({ production: true, requireHttps: true });
  const response = await fetch(base + "/red/lineas", { headers: { "X-Forwarded-Proto": "https" } });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("strict-transport-security"), /max-age=31536000/);
});

test("RNF02 el chequeo de salud responde por HTTP para el balanceador", async () => {
  const base = await start({ production: true, requireHttps: true });
  assert.equal((await fetch(base + "/health")).status, 200);
});

test("RNF02 en desarrollo HTTP sigue disponible", async () => {
  const base = await start({ production: false });
  const response = await fetch(base + "/red/lineas");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("strict-transport-security"), null);
});

test("RNF02 la configuración exige HTTPS en producción salvo que se desactive", () => {
  const load = (env) => {
    const keep = { ...process.env };
    Object.assign(process.env, { JWT_SECRET: "x".repeat(40) }, env);
    delete require.cache[require.resolve("../src/config/env")];
    try { return require("../src/config/env").requireHttps; } finally {
      for (const key of Object.keys(process.env)) if (!(key in keep)) delete process.env[key];
      Object.assign(process.env, keep);
      delete require.cache[require.resolve("../src/config/env")];
    }
  };
  assert.equal(load({ NODE_ENV: "production" }), true);
  assert.equal(load({ NODE_ENV: "production", REQUIRE_HTTPS: "false" }), false);
  assert.equal(load({ NODE_ENV: "development" }), false);
});
