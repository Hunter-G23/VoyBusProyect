const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { openDatabase, migrate } = require("../src/database/db");
const { fixtures, password } = require("./fixtures");
const { seed } = require("../src/database/seed");
const { createApp } = require("../src/app");
const { repository } = require("../src/models/repository");
const { simuladorService } = require("../src/services/simulador");

const HOUR = 3600_000;
let db, server, base;
let clock = new Date("2026-11-17T15:00:00.000Z");
const tokens = {};
const temp = mkdtempSync(path.join(tmpdir(), "voybus-e3-"));
const config = {
  jwtSecret: "test-only-secret-with-more-than-thirty-two-characters",
  origins: ["http://localhost:8081"],
  production: false,
};
const at = (ms) => new Date(clock.getTime() + ms).toISOString();
async function call(method, url, body, token) {
  const response = await fetch(base + url, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  return { status: response.status, data: text ? JSON.parse(text) : null };
}
const shift = (extra = {}) => ({
  conductor_id: 7,
  vehiculo_id: 4,
  recorrido_id: 1,
  inicio: at(HOUR),
  fin: at(5 * HOUR),
  ...extra,
});
const createShift = (extra) =>
  call("POST", "/admin/turnos", shift(extra), tokens.admin);

before(async () => {
  db = openDatabase(path.join(temp, "e3.db"));
  migrate(db);
  fixtures(db);
  server = createApp(db, config, () => clock).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
  for (const [key, correo] of [
    ["p", "pasajero@example.test"],
    ["d", "conductor@example.test"],
    ["d2", "conductor2@example.test"],
    ["d7", "sinservicio@example.test"],
    ["admin", "admin@example.test"],
  ]) {
    const response = await call("POST", "/auth/login", {
      correo,
      contrasena: password,
    });
    assert.equal(response.status, 200);
    tokens[key] = response.data.token;
  }
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
  rmSync(temp, { recursive: true, force: true });
});

test("turnos: alta con forma del contrato y permisos por rol", async () => {
  const created = await createShift();
  assert.equal(created.status, 201);
  const { turno } = created.data;
  assert.equal(turno.estado, "programado");
  assert.equal(turno.inicio, at(HOUR));
  assert.deepEqual(turno.conductor, { id: 7, nombre: "Unassigned Driver" });
  assert.deepEqual(turno.vehiculo, {
    id: 4,
    patente: "TEST04",
    codigo_vinculacion: "TEST04",
    estado_operativo: "operativo",
  });
  assert.deepEqual(turno.recorrido, {
    id: 1,
    nombre: "Test outbound",
    sentido: "Ida",
    linea: "T01",
    color: null,
  });
  assert.equal(turno.servicio_id, null);
  const list = await call("GET", "/admin/turnos", undefined, tokens.admin);
  assert.deepEqual(
    list.data.turnos.map((t) => t.id),
    [turno.id],
  );
  assert.equal(
    (
      await call(
        "GET",
        `/admin/turnos?desde=${at(10 * HOUR)}`,
        undefined,
        tokens.admin,
      )
    ).data.turnos.length,
    0,
  );
  for (const token of [tokens.p, tokens.d]) {
    assert.equal(
      (await call("GET", "/admin/turnos", undefined, token)).status,
      403,
    );
    assert.equal(
      (await call("POST", "/admin/turnos", shift(), token)).status,
      403,
    );
    assert.equal(
      (
        await call(
          "PATCH",
          `/admin/turnos/${turno.id}`,
          { estado: "cancelado" },
          token,
        )
      ).status,
      403,
    );
  }
  assert.equal((await call("GET", "/admin/turnos")).status, 401);
  assert.equal(
    (
      await call(
        "PATCH",
        `/admin/turnos/${turno.id}`,
        { estado: "cancelado" },
        tokens.admin,
      )
    ).status,
    200,
  );
});

test("turnos: validación de campos, catálogo y duración", async () => {
  const bad = async (extra, status, code) => {
    const response = await createShift(extra);
    assert.equal(response.status, status, JSON.stringify(extra));
    if (code) assert.equal(response.data.error.codigo, code);
  };
  await bad({ conductor_id: "x" }, 400, "DATOS_INVALIDOS");
  await bad({ vehiculo_id: -1 }, 400, "DATOS_INVALIDOS");
  await bad({ recorrido_id: 1.5 }, 400, "DATOS_INVALIDOS");
  await bad({ inicio: "mañana" }, 400, "DATOS_INVALIDOS");
  await bad({ inicio: "2026-02-30T10:00:00Z" }, 400, "DATOS_INVALIDOS");
  await bad({ fin: at(HOUR) }, 400, "DATOS_INVALIDOS");
  await bad({ fin: at(HOUR + 13 * HOUR) }, 400, "DATOS_INVALIDOS");
  await bad({ conductor_id: 1 }, 404, "CONDUCTOR_NO_DISPONIBLE");
  await bad({ conductor_id: 999 }, 404, "CONDUCTOR_NO_DISPONIBLE");
  await bad({ vehiculo_id: 3 }, 404, "VEHICULO_NO_DISPONIBLE");
  await bad({ recorrido_id: 999 }, 404, "RECORRIDO_NO_DISPONIBLE");
  assert.equal((await createShift({ fin: at(13 * HOUR) })).status, 201);
  assert.equal(
    (
      await call(
        "PATCH",
        "/admin/turnos/999",
        { fin: at(2 * HOUR) },
        tokens.admin,
      )
    ).status,
    404,
  );
  db.exec("DELETE FROM turno");
});

test("turnos: solape de conductor o vehículo da 409, adyacentes y cancelados no", async () => {
  const first = (await createShift()).data.turno;
  const overlap = async (extra) => {
    const response = await createShift(extra);
    assert.equal(response.status, 409);
    assert.equal(response.data.error.codigo, "TURNO_SOLAPADO");
  };
  await overlap({ vehiculo_id: 1, inicio: at(2 * HOUR), fin: at(3 * HOUR) });
  await overlap({ conductor_id: 4, inicio: at(HOUR), fin: at(2 * HOUR) });
  assert.equal(
    (await createShift({ inicio: at(5 * HOUR), fin: at(6 * HOUR) })).status,
    201,
  );
  const edit = await call(
    "PATCH",
    `/admin/turnos/${first.id}`,
    { fin: at(5.5 * HOUR) },
    tokens.admin,
  );
  assert.equal(edit.status, 409);
  assert.equal(edit.data.error.codigo, "TURNO_SOLAPADO");
  const moved = await call(
    "PATCH",
    `/admin/turnos/${first.id}`,
    { vehiculo_id: 2, fin: at(4 * HOUR) },
    tokens.admin,
  );
  assert.equal(moved.status, 200);
  assert.equal(moved.data.turno.vehiculo.id, 2);
  assert.equal(moved.data.turno.fin, at(4 * HOUR));
  await call(
    "PATCH",
    `/admin/turnos/${first.id}`,
    { estado: "cancelado" },
    tokens.admin,
  );
  assert.equal(
    (await createShift({ inicio: at(HOUR), fin: at(2 * HOUR) })).status,
    201,
  );
  db.exec("DELETE FROM turno");
});

test("turnos: solo los programados se editan o cancelan", async () => {
  const { turno } = (await createShift()).data;
  const patch = (body) =>
    call("PATCH", `/admin/turnos/${turno.id}`, body, tokens.admin);
  assert.equal((await patch({})).status, 400);
  assert.equal((await patch({ estado: "completado" })).status, 400);
  assert.equal((await patch({ inicio: null })).status, 400);
  const cancelled = await patch({ estado: "cancelado" });
  assert.equal(cancelled.data.turno.estado, "cancelado");
  for (const body of [{ estado: "cancelado" }, { fin: at(3 * HOUR) }]) {
    const again = await patch(body);
    assert.equal(again.status, 409);
    assert.equal(again.data.error.codigo, "TURNO_NO_EDITABLE");
  }
  db.exec("UPDATE turno SET estado='en_curso'");
  assert.equal(
    (await patch({ estado: "cancelado" })).data.error.codigo,
    "TURNO_NO_EDITABLE",
  );
  db.exec("DELETE FROM turno");
});

test("conductor: turnos propios sin cancelados y con permisos", async () => {
  const own = (await createShift({ conductor_id: 7 })).data.turno;
  const cancelled = (
    await createShift({
      conductor_id: 7,
      vehiculo_id: 2,
      inicio: at(10 * HOUR),
      fin: at(11 * HOUR),
    })
  ).data.turno;
  await createShift({
    conductor_id: 5,
    vehiculo_id: 2,
    inicio: at(20 * HOUR),
    fin: at(21 * HOUR),
  });
  await call(
    "PATCH",
    `/admin/turnos/${cancelled.id}`,
    { estado: "cancelado" },
    tokens.admin,
  );
  const response = await call("GET", "/conductor/turnos", undefined, tokens.d7);
  assert.equal(response.status, 200);
  assert.deepEqual(
    response.data.turnos.map((t) => t.id),
    [own.id],
  );
  assert.equal(
    (await call("GET", "/conductor/turnos", undefined, tokens.p)).status,
    403,
  );
  assert.equal(
    (await call("GET", "/conductor/turnos", undefined, tokens.admin)).status,
    403,
  );
  db.exec("DELETE FROM turno");
});

test("servicio con turno: horario, en_curso, idempotencia, completado al cerrar", async () => {
  const { turno } = (
    await createShift({ inicio: at(2 * HOUR), fin: at(6 * HOUR) })
  ).data;
  const start = (body, token = tokens.d7) =>
    call("POST", "/conductor/servicio", body, token);
  const early = await start({ turno_id: turno.id });
  assert.equal(early.status, 409);
  assert.equal(early.data.error.codigo, "TURNO_FUERA_DE_HORARIO");
  assert.equal(
    (await start({ turno_id: turno.id }, tokens.d2 ?? tokens.d)).status,
    404,
  );
  assert.equal((await start({ turno_id: "x" })).status, 400);
  const before = clock;
  clock = new Date(before.getTime() + 1.6 * HOUR);
  try {
    const started = await start({ turno_id: turno.id });
    assert.equal(started.status, 201);
    assert.equal(started.data.servicio.turno_id, turno.id);
    assert.equal(started.data.servicio.vehiculo_id, 4);
    assert.equal(started.data.servicio.recorrido_id, 1);
    const again = await start({ turno_id: turno.id });
    assert.equal(again.status, 200);
    assert.equal(again.data.servicio.id, started.data.servicio.id);
    const mine = (await call("GET", "/conductor/turnos", undefined, tokens.d7))
      .data.turnos[0];
    assert.equal(mine.estado, "en_curso");
    assert.equal(mine.servicio_id, started.data.servicio.id);
    const inbox = await call(
      "GET",
      "/conductor/servicio/solicitudes",
      undefined,
      tokens.d7,
    );
    assert.equal(inbox.data.servicio.turno_id, turno.id);
    assert.equal(inbox.data.servicio.estado_operativo, "operativo");
    assert.ok(Array.isArray(inbox.data.comunicados));
    const closed = await call(
      "POST",
      "/conductor/servicio/cerrar",
      {},
      tokens.d7,
    );
    assert.equal(closed.data.servicio.estado, "finalizado");
    const done = (await call("GET", "/admin/turnos", undefined, tokens.admin))
      .data.turnos[0];
    assert.equal(done.estado, "completado");
    const retry = await start({ turno_id: turno.id });
    assert.equal(retry.status, 409);
    assert.equal(retry.data.error.codigo, "TURNO_NO_DISPONIBLE");
    // Otro turno cuyo horario ya terminó.
    const late = (await createShift({ inicio: at(-3 * HOUR), fin: at(-HOUR) }))
      .data.turno;
    const expired = await start({ turno_id: late.id });
    assert.equal(expired.data.error.codigo, "TURNO_FUERA_DE_HORARIO");
    // Sin turno sigue funcionando.
    assert.equal(
      (await start({ vehiculo_id: 4, recorrido_id: 1 })).status,
      201,
    );
    await call("POST", "/conductor/servicio/cerrar", {}, tokens.d7);
  } finally {
    clock = before;
    db.exec(
      "DELETE FROM servicio WHERE turno_id IS NOT NULL OR conductor_id=7",
    );
    db.exec("DELETE FROM turno");
  }
});

test("estado del vehículo: crea incidencia, el admin la resuelve y vuelve a operativo", async () => {
  const put = (body, token = tokens.d) =>
    call("PUT", "/conductor/vehiculo/estado", body, token);
  assert.equal(
    (await put({ estado_operativo: "roto", tipo: "otro", gravedad: "baja" }))
      .status,
    400,
  );
  assert.equal((await put({ estado_operativo: "con_falla" })).status, 400);
  assert.equal(
    (
      await put({
        estado_operativo: "con_falla",
        tipo: "otro",
        gravedad: "grave",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await put({
        estado_operativo: "con_falla",
        tipo: "otro",
        gravedad: "baja",
        descripcion: "x".repeat(501),
      })
    ).status,
    400,
  );
  assert.equal(
    (await put({ estado_operativo: "operativo" }, tokens.d7)).data.error.codigo,
    "SIN_SERVICIO",
  );
  assert.equal(
    (await put({ estado_operativo: "operativo" }, tokens.p)).status,
    403,
  );
  assert.equal(
    (await put({ estado_operativo: "operativo" }, tokens.admin)).status,
    403,
  );

  const first = await put({
    estado_operativo: "con_falla",
    tipo: "falla_mecanica",
    gravedad: "alta",
    descripcion: " Frenos ",
  });
  assert.equal(first.status, 200);
  assert.equal(first.data.estado_operativo, "con_falla");
  const { incidencia } = first.data;
  assert.equal(incidencia.estado, "abierta");
  assert.equal(incidencia.descripcion, "Frenos");
  assert.deepEqual(incidencia.vehiculo, { id: 1, patente: "TEST01" });
  assert.deepEqual(incidencia.conductor, { id: 4, nombre: "Driver A" });
  assert.equal(incidencia.servicio_id, 1);
  const second = await put({
    estado_operativo: "fuera_de_servicio",
    tipo: "accidente",
    gravedad: "media",
  });
  assert.equal(second.data.estado_operativo, "fuera_de_servicio");

  const vehicles = (
    await call("GET", "/admin/vehiculos", undefined, tokens.admin)
  ).data.vehiculos;
  const bus = vehicles.find((v) => v.id === 1);
  assert.equal(bus.estado_operativo, "fuera_de_servicio");
  assert.equal(bus.incidencias_abiertas, 2);
  assert.equal(vehicles.find((v) => v.id === 2).incidencias_abiertas, 0);
  const own = await call("GET", "/conductor/incidencias", undefined, tokens.d);
  assert.equal(own.data.incidencias.length, 2);
  assert.equal(
    (await call("GET", "/conductor/incidencias", undefined, tokens.d2)).data
      .incidencias.length,
    0,
  );
  assert.equal(
    (
      await call(
        "GET",
        "/admin/incidencias?estado=otra",
        undefined,
        tokens.admin,
      )
    ).status,
    400,
  );
  assert.equal(
    (await call("GET", "/admin/incidencias", undefined, tokens.d)).status,
    403,
  );

  // Volver a operativo no cierra incidencias.
  assert.equal(
    (await put({ estado_operativo: "operativo" })).data.incidencia,
    null,
  );
  const open = (
    await call(
      "GET",
      "/admin/incidencias?estado=abierta",
      undefined,
      tokens.admin,
    )
  ).data.incidencias;
  assert.equal(open.length, 2);
  assert.ok(open[0].id > open[1].id);

  // Resolver una deja la otra abierta; el estado cambia solo al resolver la última.
  await put({ estado_operativo: "con_falla", tipo: "aseo", gravedad: "baja" });
  const resolve = (id, token = tokens.admin) =>
    call("PATCH", `/admin/incidencias/${id}`, { estado: "resuelta" }, token);
  assert.equal((await resolve(open[0].id, tokens.d)).status, 403);
  assert.equal(
    (
      await call(
        "PATCH",
        `/admin/incidencias/${open[0].id}`,
        { estado: "abierta" },
        tokens.admin,
      )
    ).status,
    400,
  );
  assert.equal((await resolve(999)).status, 404);
  const resolved = await resolve(open[0].id);
  assert.equal(resolved.data.incidencia.estado, "resuelta");
  assert.ok(resolved.data.incidencia.resuelta_en);
  assert.equal(
    db.prepare("SELECT estado_operativo e FROM vehiculo WHERE id=1").get().e,
    "con_falla",
  );
  const again = await resolve(open[0].id);
  assert.equal(
    again.data.incidencia.resuelta_en,
    resolved.data.incidencia.resuelta_en,
  );
  await resolve(open[1].id);
  const last = (
    await call(
      "GET",
      "/admin/incidencias?estado=abierta",
      undefined,
      tokens.admin,
    )
  ).data.incidencias;
  assert.equal(last.length, 1);
  await resolve(last[0].id);
  assert.equal(
    db.prepare("SELECT estado_operativo e FROM vehiculo WHERE id=1").get().e,
    "operativo",
  );
  assert.equal(
    (
      await call(
        "GET",
        "/admin/incidencias?estado=resuelta",
        undefined,
        tokens.admin,
      )
    ).data.incidencias.length,
    3,
  );
});

test("vehículo fuera de servicio no inicia servicio ni recibe turnos", async () => {
  const { turno } = (await createShift({ inicio: at(0), fin: at(4 * HOUR) }))
    .data;
  await call(
    "POST",
    "/conductor/servicio",
    { vehiculo_id: 4, recorrido_id: 1 },
    tokens.d7,
  );
  await call(
    "PUT",
    "/conductor/vehiculo/estado",
    {
      estado_operativo: "fuera_de_servicio",
      tipo: "falla_mecanica",
      gravedad: "alta",
    },
    tokens.d7,
  );
  await call("POST", "/conductor/servicio/cerrar", {}, tokens.d7);
  const blocked = await call(
    "POST",
    "/conductor/servicio",
    { vehiculo_id: 4, recorrido_id: 1 },
    tokens.d7,
  );
  assert.equal(blocked.status, 409);
  assert.equal(blocked.data.error.codigo, "VEHICULO_FUERA_DE_SERVICIO");
  assert.equal(
    (
      await call(
        "POST",
        "/conductor/servicio",
        { turno_id: turno.id },
        tokens.d7,
      )
    ).data.error.codigo,
    "VEHICULO_FUERA_DE_SERVICIO",
  );
  assert.equal(
    (await createShift({ inicio: at(10 * HOUR), fin: at(11 * HOUR) })).data
      .error.codigo,
    "VEHICULO_FUERA_DE_SERVICIO",
  );
  const options = (
    await call("GET", "/conductor/opciones", undefined, tokens.d7)
  ).data;
  assert.ok(!options.vehiculos.some((v) => v.id === 4));
  const { incidencias } = (
    await call(
      "GET",
      "/admin/incidencias?estado=abierta",
      undefined,
      tokens.admin,
    )
  ).data;
  for (const i of incidencias)
    await call(
      "PATCH",
      `/admin/incidencias/${i.id}`,
      { estado: "resuelta" },
      tokens.admin,
    );
  assert.equal(
    (
      await call(
        "POST",
        "/conductor/servicio",
        { turno_id: turno.id },
        tokens.d7,
      )
    ).status,
    201,
  );
  await call("POST", "/conductor/servicio/cerrar", {}, tokens.d7);
  db.exec("DELETE FROM incidencia WHERE conductor_id=7");
  db.exec("DELETE FROM servicio WHERE conductor_id=7");
  db.exec("DELETE FROM turno");
});

test("posición GPS: validación, precisión, límite de 2 s y simulador", async () => {
  const send = (body, token = tokens.d) =>
    call("POST", "/conductor/servicio/posicion", body, token);
  const good = { latitud: -23.64, longitud: -70.4, precision: 12 };
  assert.equal((await send({ ...good, latitud: 91 })).status, 400);
  assert.equal((await send({ ...good, longitud: "x" })).status, 400);
  assert.equal((await send({ latitud: -23.6 })).status, 400);
  assert.equal((await send({ ...good, precision: -1 })).status, 400);
  const poor = await send({ ...good, precision: 100.5 });
  assert.equal(poor.status, 422);
  assert.equal(poor.data.error.codigo, "PRECISION_INSUFICIENTE");
  assert.equal((await send(good, tokens.d7)).status, 409);
  assert.equal((await send(good, tokens.p)).status, 403);
  assert.equal((await send(good, tokens.admin)).status, 403);
  assert.equal(
    db.prepare("SELECT COUNT(*) n FROM posicion_vehiculo").get().n,
    0,
  );

  assert.equal((await send(good)).status, 204);
  const row = db.prepare("SELECT * FROM posicion_vehiculo").get();
  assert.deepEqual(
    {
      servicio: row.servicio_id,
      lat: row.latitud,
      origen: row.origen,
      medida: row.medida_en,
    },
    { servicio: 1, lat: -23.64, origen: "gps", medida: at(0) },
  );
  const fast = await send({ latitud: -23.641, longitud: -70.4 });
  assert.equal(fast.status, 429);
  assert.equal(fast.data.error.codigo, "DEMASIADAS_POSICIONES");
  // Otro conductor solo escribe en su propio servicio.
  assert.equal(
    (await send({ latitud: -23.5, longitud: -70.3 }, tokens.d2)).status,
    204,
  );
  assert.deepEqual(
    db
      .prepare("SELECT servicio_id s FROM posicion_vehiculo ORDER BY id")
      .all()
      .map((r) => r.s),
    [1, 2],
  );
  clock = new Date(clock.getTime() + 2100);
  assert.equal((await send({ latitud: -23.641, longitud: -70.4 })).status, 204);

  // El simulador no pisa un servicio con GPS reciente, pero sí al que lleva más de 30 s sin GPS.
  const simulator = simuladorService(db, repository(db), () => clock);
  clock = new Date(clock.getTime() + 35_000);
  assert.equal((await send(good)).status, 204);
  simulator.step();
  const simulated = () =>
    db
      .prepare(
        "SELECT servicio_id s FROM posicion_vehiculo WHERE origen='simulacion' ORDER BY id",
      )
      .all()
      .map((r) => r.s);
  assert.deepEqual(simulated(), [2]);
  clock = new Date(clock.getTime() + 31_000);
  simulator.step();
  assert.deepEqual(simulated(), [2, 1, 2]);
});

test("monitoreo: resumen coherente con servicios, incidencias y turnos", async () => {
  db.exec(
    "DELETE FROM incidencia; UPDATE vehiculo SET estado_operativo='operativo'",
  );
  db.exec("DELETE FROM turno");
  clock = new Date("2026-11-17T15:00:00.000Z");
  db.exec("DELETE FROM posicion_vehiculo");
  for (const [id, ms, origen] of [
    [1, -60_000, "gps"],
    [2, -5000, "simulacion"],
  ])
    db.prepare(
      "INSERT INTO posicion_vehiculo(servicio_id,latitud,longitud,medida_en,origen) VALUES(?,?,?,?,?)",
    ).run(id, -23.6, -70.4, at(ms), origen);
  await call(
    "PUT",
    "/conductor/vehiculo/estado",
    { estado_operativo: "con_falla", tipo: "congestion", gravedad: "baja" },
    tokens.d2,
  );
  const late = (
    await createShift({ conductor_id: 7, inicio: at(-HOUR), fin: at(3 * HOUR) })
  ).data.turno;
  await createShift({
    conductor_id: 4,
    vehiculo_id: 1,
    inicio: at(-5 * 60_000),
    fin: at(HOUR),
  });
  await createShift({
    conductor_id: 4,
    vehiculo_id: 1,
    inicio: at(2 * HOUR),
    fin: at(3 * HOUR),
  });
  const old = (
    await createShift({
      conductor_id: 5,
      vehiculo_id: 2,
      recorrido_id: 3,
      inicio: at(-9 * HOUR),
      fin: at(-8 * HOUR),
    })
  ).data.turno;
  assert.equal(
    (await call("GET", "/admin/monitoreo", undefined, tokens.d)).status,
    403,
  );
  assert.equal(
    (await call("GET", "/admin/monitoreo", undefined, tokens.p)).status,
    403,
  );
  const { status, data } = await call(
    "GET",
    "/admin/monitoreo",
    undefined,
    tokens.admin,
  );
  assert.equal(status, 200);
  assert.equal(data.generado_en, at(0));
  const { resumen } = data;
  const services = db
    .prepare("SELECT COUNT(*) n FROM servicio WHERE estado='activo'")
    .get().n;
  assert.equal(resumen.servicios_activos, services);
  assert.equal(data.servicios.length, services);
  assert.equal(
    resumen.vehiculos_operativos +
      resumen.vehiculos_con_falla +
      resumen.vehiculos_fuera_de_servicio,
    db.prepare("SELECT COUNT(*) n FROM vehiculo WHERE activo=1").get().n,
  );
  assert.equal(resumen.vehiculos_con_falla, 1);
  assert.equal(resumen.incidencias_abiertas, 1);
  assert.equal(data.incidencias.length, 1);
  assert.equal(data.incidencias[0].vehiculo.id, 2);
  assert.equal(
    resumen.solicitudes_activas,
    data.servicios.reduce((n, s) => n + s.solicitudes_activas, 0),
  );
  assert.equal(resumen.turnos_hoy, 4);
  assert.equal(resumen.turnos_sin_iniciar, 2);
  assert.deepEqual(
    data.turnos_atrasados.map((t) => t.id),
    [late.id],
  );
  assert.notEqual(old.id, late.id);
  const monitor = data.servicios.find((s) => s.id === 1);
  assert.deepEqual(Object.keys(monitor).sort(), [
    "conductor",
    "id",
    "inicio",
    "linea",
    "pasajeros",
    "posicion",
    "posicion_fresca",
    "recorrido",
    "solicitudes_activas",
    "turno_id",
    "ultima_parada",
    "vehiculo",
  ]);
  assert.equal(monitor.posicion_fresca, false);
  assert.equal(monitor.posicion.origen, "gps");
  const fresh = data.servicios.find((x) => x.id === 2);
  assert.equal(fresh.posicion_fresca, true);
  assert.equal(fresh.posicion.origen, "simulacion");
  assert.deepEqual(monitor.linea, { codigo: "T01", color: null });
  assert.equal(
    data.servicios.find((s) => s.id === 2).vehiculo.estado_operativo,
    "con_falla",
  );
  db.exec("DELETE FROM turno");
});

test("comunicados: validación, audiencia, línea y vigencia", async () => {
  const post = (body, token = tokens.admin) =>
    call("POST", "/admin/comunicados", body, token);
  const valid = {
    titulo: "Aviso general",
    mensaje: "Mensaje de prueba para todos",
    audiencia: "todos",
  };
  assert.equal((await post(valid, tokens.d)).status, 403);
  assert.equal((await post(valid, tokens.p)).status, 403);
  for (const extra of [
    { titulo: "ab" },
    { mensaje: "corto" },
    { audiencia: "nadie" },
    { linea_id: 999 },
    { linea_id: "x" },
    { inicio: "ayer" },
    { fin: at(-HOUR) },
  ])
    assert.equal(
      (await post({ ...valid, ...extra })).status,
      400,
      JSON.stringify(extra),
    );
  const general = (await post(valid)).data.comunicado;
  assert.equal(general.activo, true);
  assert.equal(general.linea, null);
  assert.equal(general.fin, null);
  const driversOnly = (
    await post({
      ...valid,
      titulo: "Solo conductores",
      audiencia: "conductores",
    })
  ).data.comunicado;
  const passengersLine2 = (
    await post({
      ...valid,
      titulo: "Pasajeros línea 2",
      audiencia: "pasajeros",
      linea_id: 2,
    })
  ).data.comunicado;
  assert.deepEqual(passengersLine2.linea, { id: 2, codigo: "T02" });
  const future = (await post({ ...valid, titulo: "Futuro", inicio: at(HOUR) }))
    .data.comunicado;
  const expired = (
    await post({
      ...valid,
      titulo: "Vencido",
      inicio: at(-2 * HOUR),
      fin: at(-HOUR),
    })
  ).data.comunicado;

  const titles = async (url, token) =>
    (await call("GET", url, undefined, token)).data.comunicados
      .map((c) => c.titulo)
      .sort();
  assert.deepEqual(await titles("/comunicados"), [
    "Aviso general",
    "Pasajeros línea 2",
  ]);
  assert.deepEqual(await titles("/comunicados", tokens.p), [
    "Aviso general",
    "Pasajeros línea 2",
  ]);
  assert.deepEqual(await titles("/comunicados?linea_id=1", tokens.p), [
    "Aviso general",
  ]);
  assert.deepEqual(await titles("/comunicados?linea_id=2"), [
    "Aviso general",
    "Pasajeros línea 2",
  ]);
  assert.deepEqual(await titles("/comunicados", tokens.d), [
    "Aviso general",
    "Solo conductores",
  ]);
  assert.equal((await call("GET", "/comunicados?linea_id=x")).status, 400);
  const inbox = await call(
    "GET",
    "/conductor/servicio/solicitudes",
    undefined,
    tokens.d,
  );
  assert.deepEqual(inbox.data.comunicados.map((c) => c.titulo).sort(), [
    "Aviso general",
    "Solo conductores",
  ]);
  assert.equal(
    (await call("GET", "/comunicados", undefined, "token-invalido")).status,
    200,
  );

  const admin = await call(
    "GET",
    "/admin/comunicados",
    undefined,
    tokens.admin,
  );
  assert.equal(admin.data.comunicados.length, 5);
  assert.equal(
    (await call("GET", "/admin/comunicados", undefined, tokens.d)).status,
    403,
  );

  const patch = (id, body, token = tokens.admin) =>
    call("PATCH", `/admin/comunicados/${id}`, body, token);
  assert.equal(
    (await patch(general.id, { activo: false }, tokens.d)).status,
    403,
  );
  assert.equal((await patch(general.id, {})).status, 400);
  assert.equal((await patch(general.id, { activo: "no" })).status, 400);
  assert.equal((await patch(general.id, { fin: at(-1) })).status, 400);
  assert.equal((await patch(999, { activo: false })).status, 404);
  assert.equal(
    (await patch(general.id, { activo: false })).data.comunicado.activo,
    false,
  );
  assert.deepEqual(await titles("/comunicados"), ["Pasajeros línea 2"]);
  assert.equal(
    (await patch(general.id, { activo: true, titulo: "Aviso editado" })).data
      .comunicado.titulo,
    "Aviso editado",
  );
  assert.equal(
    (await patch(general.id, { fin: at(HOUR) })).data.comunicado.fin,
    at(HOUR),
  );
  assert.equal(
    (await patch(general.id, { fin: null })).data.comunicado.fin,
    null,
  );
  // Al pasar el tiempo el futuro aparece y el que vence desaparece.
  assert.equal(
    (await patch(driversOnly.id, { fin: at(30 * 60_000) })).status,
    200,
  );
  clock = new Date(clock.getTime() + 90 * 60_000);
  assert.deepEqual(await titles("/comunicados", tokens.d), [
    "Aviso editado",
    "Futuro",
  ]);
  assert.ok(future.id && expired.id);
});

test("migración: columnas nuevas sobre una base vieja, repetible y con valores por defecto", () => {
  const old = openDatabase(":memory:");
  try {
    old.exec(`CREATE TABLE vehiculo(id INTEGER PRIMARY KEY,patente TEXT NOT NULL UNIQUE,codigo_vinculacion TEXT NOT NULL UNIQUE,activo INTEGER NOT NULL DEFAULT 1);
      CREATE TABLE servicio(id INTEGER PRIMARY KEY,vehiculo_id INTEGER NOT NULL,conductor_id INTEGER NOT NULL,recorrido_id INTEGER NOT NULL,estado TEXT NOT NULL,ultima_posicion INTEGER NOT NULL DEFAULT 0,inicio TEXT NOT NULL,fin TEXT);
      INSERT INTO vehiculo VALUES(1,'OLD','OLD',1);`);
    migrate(old);
    migrate(old);
    assert.equal(
      old.prepare("SELECT estado_operativo e FROM vehiculo").get().e,
      "operativo",
    );
    assert.ok(
      old
        .prepare("PRAGMA table_info(servicio)")
        .all()
        .some((c) => c.name === "turno_id"),
    );
    for (const table of ["turno", "incidencia", "comunicado"])
      assert.ok(
        old.prepare("SELECT 1 FROM sqlite_schema WHERE name=?").get(table),
      );
  } finally {
    old.close();
  }
});

test("seed: turnos, incidencias y comunicados de demostración sin duplicar", () => {
  const demo = openDatabase(":memory:");
  try {
    migrate(demo);
    seed(demo);
    seed(demo);
    const count = (table) =>
      demo.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n;
    assert.equal(count("turno"), 4);
    assert.equal(count("incidencia"), 2);
    assert.equal(count("comunicado"), 2);
    assert.deepEqual(
      demo
        .prepare(
          "SELECT estado e,COUNT(*) n FROM incidencia GROUP BY estado ORDER BY estado",
        )
        .all()
        .map((r) => ({ ...r })),
      [
        { e: "abierta", n: 1 },
        { e: "resuelta", n: 1 },
      ],
    );
    assert.equal(
      demo
        .prepare(
          "SELECT COUNT(*) n FROM vehiculo WHERE estado_operativo='con_falla'",
        )
        .get().n,
      1,
    );
    assert.ok(
      demo.prepare("SELECT 1 FROM comunicado WHERE linea_id IS NOT NULL").get(),
    );
    assert.deepEqual(demo.prepare("PRAGMA foreign_key_check").all(), []);
  } finally {
    demo.close();
  }
});
