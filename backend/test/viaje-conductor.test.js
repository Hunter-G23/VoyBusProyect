const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { openDatabase, migrate } = require("../src/database/db");
const { createApp } = require("../src/app");
const { signSession } = require("../src/services/session");
const { fixtures } = require("./fixtures");

const config = {
  jwtSecret: "test-only-secret-with-more-than-thirty-two-characters",
  origins: [],
  production: false,
  simularGps: false,
};
const inbox = "/conductor/servicio/solicitudes";
const service = "/conductor/servicio";
const advance = service + "/avance";
const close = service + "/cerrar";
const notices = "/viaje/avisos";
const unlink = "/viaje/desvincular";
const nearbyLink = "/viaje/vincular-cercania";
const linkBody = { codigo_vehiculo: "TEST01" };
const startBody = { vehiculo_id: 4, recorrido_id: 1 };
const destination = { destino_id: 3 };
const receipt = (id) => `/viaje/solicitudes/${id}`;
const cancel = (id) => receipt(id) + "/cancelar";

let db, server, base, time, tokens;
beforeEach(async () => {
  db = openDatabase(":memory:");
  migrate(db);
  fixtures(db);
  time = Date.parse("2026-11-17T12:00:30.000Z");
  tokens = Object.fromEntries(
    [1, 2, 4, 5, 7].map((id) => [
      id,
      signSession(
        { id, rol: id < 4 ? "pasajero" : "conductor" },
        0,
        config.jwtSecret,
      ),
    ]),
  );
  server = createApp(db, config, () => new Date(time)).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

async function call(method, path, user, body, key) {
  const response = await fetch(base + path, {
    method,
    headers: {
      Authorization: `Bearer ${tokens[user]}`,
      ...(body && { "Content-Type": "application/json" }),
      ...(key && { "Idempotency-Key": key }),
    },
    body: JSON.stringify(body),
  });
  return {
    status: response.status,
    data: response.status === 204 ? null : await response.json(),
  };
}

const post = (path, user = 1, body, key) => call("POST", path, user, body, key);
const get = (path, user = 1) => call("GET", path, user);
const patch = (id, estado, user = 4) =>
  call("PATCH", `/conductor/solicitudes/${id}`, user, { estado });
const link = (user = 1) => post("/viaje/vincular", user, linkBody);

function location(distance = 0, latitud = -23.64, longitud = -70.39) {
  return {
    latitud: latitud + (distance * 180) / (6371000 * Math.PI),
    longitud,
    precision_m: 10,
  };
}

function sample(serviceId, age, point = location()) {
  db.prepare(
    "INSERT INTO posicion_vehiculo(servicio_id,latitud,longitud,medida_en) VALUES(?,?,?,?)",
  ).run(
    serviceId,
    point.latitud,
    point.longitud,
    new Date(time - age).toISOString(),
  );
}

function activeCount(table) {
  return db
    .prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE estado='activo'`)
    .get().n;
}

async function createRequest() {
  const response = await post(
    "/viaje/solicitudes",
    1,
    destination,
    "solicitar",
  );
  assert.equal(response.status, 201);
  return response.data.solicitud.id;
}

test("las altas simultáneas de vínculo, servicio y aviso dejan un solo registro activo por titular", async () => {
  const compare = async (make, resource) => {
    const responses = await Promise.all([make(), make()]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 201]);
    assert.deepEqual(responses[0].data[resource], responses[1].data[resource]);
  };
  await compare(() => link(), "vinculo");
  assert.equal(activeCount("vinculo_viaje"), 1);
  const conflictingLink = await post("/viaje/vincular", 1, {
    codigo_vehiculo: "TEST02",
  });
  assert.equal(conflictingLink.status, 409);
  assert.equal(conflictingLink.data.error.campos.vinculo.servicio_id, 1);

  await compare(() => post(service, 7, startBody), "servicio");
  assert.equal(activeCount("servicio"), 3);
  assert.equal(
    db.prepare("SELECT COUNT(*) n FROM servicio WHERE conductor_id=7").get().n,
    1,
  );

  await compare(
    () => post(notices, 2, { paradero_id: 2, ...location() }),
    "aviso",
  );
  assert.equal(activeCount("aviso_espera"), 1);
  migrate(db);
  assert.throws(
    () =>
      db.exec(`INSERT INTO aviso_espera(pasajero_id,paradero_id,estado,creado_en,vence_en)
    VALUES(2,3,'activo','2026-11-17T12:00:30.000Z','2026-11-17T12:20:30.000Z')`),
    /UNIQUE constraint failed/,
  );
});

test("Idempotency-Key conserva el resultado y rechaza cambios de cuerpo en viaje y conductor", async () => {
  const first = await post("/viaje/vincular", 1, linkBody, "vincular");
  assert.equal(first.status, 201);
  assert.equal((await post(unlink)).status, 200);
  assert.deepEqual(await post("/viaje/vincular", 1, linkBody, "vincular"), {
    status: 200,
    data: first.data,
  });
  assert.equal(activeCount("vinculo_viaje"), 0);
  const otherLink = await post(
    "/viaje/vincular",
    1,
    { codigo_vehiculo: "TEST02" },
    "vincular",
  );
  assert.equal(otherLink.status, 409);
  assert.equal(otherLink.data.error.codigo, "CLAVE_REUTILIZADA");

  const started = await post(service, 7, startBody, "iniciar");
  assert.equal(started.status, 201);
  assert.equal((await post(advance, 7, { posicion: 1 })).status, 200);
  assert.deepEqual(
    await post(service, 7, { recorrido_id: 1, vehiculo_id: 4 }, "iniciar"),
    { status: 200, data: started.data },
  );
  const otherStart = await post(
    service,
    7,
    { ...startBody, recorrido_id: 2 },
    "iniciar",
  );
  assert.equal(otherStart.status, 409);
  assert.equal(otherStart.data.error.codigo, "CLAVE_REUTILIZADA");
});

test("RF11 cancela solo la solicitud propia pendiente y RF12 conserva el vínculo cerrado", async () => {
  await link();
  const id = await createRequest();
  const blocked = await post(unlink);
  assert.equal(blocked.status, 409);
  assert.equal(blocked.data.error.campos.estado, "pendiente");
  assert.equal((await post(cancel(id), 2)).status, 404);
  const cancelled = await post(cancel(id));
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.data.solicitud.estado, "cancelada");
  assert.deepEqual(await post(cancel(id)), cancelled);

  const left = await post(unlink);
  assert.equal(left.status, 200);
  assert.equal(left.data.vinculo.estado, "cerrado");
  assert.equal(left.data.vinculo.fin, new Date(time).toISOString());
  time += 1000;
  assert.deepEqual(await post(unlink), left);
  assert.equal((await get("/viaje/actual")).data.vinculo, null);
  assert.equal(
    (await get("/viaje/historial")).data.vinculos[0].id,
    left.data.vinculo.id,
  );
});

test("RF13 ofrece recursos disponibles y devuelve el vigente si conductor o vehículo están ocupados", async () => {
  const options = await get("/conductor/opciones", 7);
  assert.equal(options.status, 200);
  assert.deepEqual(
    options.data.vehiculos.map((v) => v.id),
    [4],
  );
  assert.deepEqual(
    options.data.recorridos.map((r) => r.id),
    [1, 2, 3],
  );
  const driverBusy = await post(service, 4, startBody);
  const vehicleBusy = await post(service, 7, { ...startBody, vehiculo_id: 1 });
  for (const response of [driverBusy, vehicleBusy]) {
    assert.equal(response.status, 409);
    assert.equal(response.data.error.campos.servicio.id, 1);
  }
  assert.equal(driverBusy.data.error.codigo, "CONDUCTOR_OCUPADO");
  assert.equal(vehicleBusy.data.error.codigo, "VEHICULO_OCUPADO");
});

test("RF13 cierre idempotente cierra vínculos y expira solicitudes y avisos del recorrido", async () => {
  await link();
  const id = await createRequest();
  assert.equal((await patch(id, "reconocida")).status, 200);
  const notice = await post(notices, 2, {
    paradero_id: 2,
    linea_id: 1,
    ...location(),
  });
  assert.equal(notice.status, 201);

  const closed = await post(close, 4);
  assert.equal(closed.status, 200);
  assert.equal(closed.data.servicio.estado, "finalizado");
  time += 1000;
  assert.deepEqual(await post(close, 4), closed);
  assert.equal((await get("/viaje/actual")).data.vinculo, null);
  assert.equal(
    (await get("/viaje/historial")).data.vinculos[0].fin,
    closed.data.servicio.fin,
  );
  assert.equal((await get(receipt(id))).data.solicitud.estado, "expirada");
  assert.equal(
    db
      .prepare("SELECT estado FROM aviso_espera WHERE id=?")
      .get(notice.data.aviso.id).estado,
    "expirado",
  );
});

test("RF13 avance igual es idempotente y menor devuelve conflicto", async () => {
  const moved = await post(advance, 4, { posicion: 3 });
  assert.equal(moved.status, 200);
  assert.equal(moved.data.servicio.ultima_posicion, 3);
  assert.deepEqual(await post(advance, 4, { posicion: 3 }), moved);
  const backwards = await post(advance, 4, { posicion: 2 });
  assert.equal(backwards.status, 409);
  assert.equal(backwards.data.error.campos.servicio.ultima_posicion, 3);
  assert.equal((await get(inbox, 4)).data.servicio.ultima_posicion, 3);
});

test("RF15 valida titularidad y transiciones, y publica el estado en el comprobante", async () => {
  await link();
  const id = await createRequest();
  assert.equal((await patch(id, "reconocida", 5)).status, 404);
  assert.equal((await patch(id, "cancelada")).status, 409);
  const acknowledged = await patch(id, "reconocida");
  assert.equal(acknowledged.status, 200);
  assert.equal((await get(receipt(id))).data.solicitud.estado, "reconocida");
  assert.deepEqual(await patch(id, "reconocida"), acknowledged);
  const blocked = await post(cancel(id));
  assert.equal(blocked.status, 409);
  assert.equal(blocked.data.error.campos.estado, "reconocida");
  assert.equal((await post(unlink)).data.error.campos.estado, "reconocida");
  assert.equal((await patch(id, "atendida")).status, 200);
  assert.equal((await patch(id, "atendida")).status, 200);
  assert.equal((await patch(id, "reconocida")).status, 409);
  assert.deepEqual(
    db
      .prepare(
        "SELECT estado_nuevo FROM evento_solicitud WHERE solicitud_id=? ORDER BY id",
      )
      .all(id)
      .map((event) => event.estado_nuevo),
    ["pendiente", "reconocida", "atendida"],
  );

  const next = await post("/viaje/solicitudes", 1, destination, "otro-intento");
  assert.equal(next.status, 201);
  assert.equal((await patch(next.data.solicitud.id, "atendida")).status, 200);
  assert.equal(
    (await get(receipt(next.data.solicitud.id))).data.solicitud.estado,
    "atendida",
  );
});

test("RF19 ordena posiciones frescas y vincula a 30 m, rechaza 80 m, dato viejo y precisión >50 m", async () => {
  sample(1, 0, location(30));
  sample(2, 30000, location(10));
  const closeBy = "/viaje/cercanas?lat=-23.64&lon=-70.39&precision=50";
  const found = await get(closeBy);
  assert.equal(found.status, 200);
  assert.deepEqual(
    found.data.vehiculos.map((v) => v.servicio_id),
    [2, 1],
  );
  assert.equal(
    (await post(nearbyLink, 1, { servicio_id: 1, ...location(110) })).status,
    422,
  );
  assert.equal(
    (await post(nearbyLink, 2, { servicio_id: 1, ...location(70) })).status,
    201,
  );
  assert.equal((await post(unlink, 2)).status, 200);
  assert.equal(
    (
      await post(nearbyLink, 1, {
        servicio_id: 1,
        ...location(),
        precision_m: 51,
      })
    ).status,
    422,
  );
  const linked = await post(nearbyLink, 1, { servicio_id: 1, ...location() });
  assert.equal(linked.status, 201);
  assert.equal(linked.data.vinculo.servicio_id, 1);
  assert.equal(
    (await post(nearbyLink, 1, { servicio_id: 1, ...location() })).status,
    200,
  );
  assert.equal(
    (await post(nearbyLink, 1, { servicio_id: 2, ...location() })).status,
    409,
  );
  time += 30001;
  assert.deepEqual((await get(closeBy)).data.vehiculos, []);
  assert.equal(
    (await post(nearbyLink, 2, { servicio_id: 1, ...location() })).status,
    422,
  );
});

test("RF19 limita a diez intentos por pasajero en una ventana de diez minutos", async () => {
  const body = { servicio_id: 1, ...location() };
  for (let i = 0; i < 10; i++)
    assert.equal((await post(nearbyLink, 1, body)).status, 422);
  assert.equal((await post(nearbyLink, 1, body)).status, 429);
  assert.equal((await post(nearbyLink, 2, body)).status, 422);
  time += 600000;
  sample(1, 0);
  assert.equal((await post(nearbyLink, 1, body)).status, 201);
});

test("aviso actual devuelve el aviso del pasajero y expira al vencer", async () => {
  const path = notices + "/actual";
  assert.deepEqual((await get(path, 1)).data, { aviso: null });
  assert.equal((await get(path, 4)).status, 403);
  const { aviso } = (await post(notices, 1, { paradero_id: 2, ...location() })).data;
  assert.deepEqual((await get(path, 1)).data, { aviso });
  assert.deepEqual((await get(path, 2)).data, { aviso: null });
  time += 1200000;
  assert.deepEqual((await get(path, 1)).data, { aviso: null });
  assert.equal(db.prepare("SELECT estado FROM aviso_espera WHERE id=?").get(aviso.id).estado, "expirado");
});

test("RF20 aviso a 50 m, unicidad, bandeja por línea y atención al pasar", async () => {
  const body = { paradero_id: 2, linea_id: 1, ...location(50) };
  assert.equal(
    (await post(notices, 1, { ...body, ...location(100) })).status,
    422,
  );
  const created = await post(notices, 1, body);
  assert.equal(created.status, 201);
  const { aviso } = created.data;
  assert.equal(Date.parse(aviso.vence_en) - time, 1200000);
  assert.equal((await post(notices, 1, body)).data.aviso.id, aviso.id);
  const conflicting = await post(notices, 1, {
    paradero_id: 3,
    linea_id: 1,
    ...location(50, -23.63, -70.38),
  });
  assert.equal(conflicting.status, 409);
  assert.equal(conflicting.data.error.campos.aviso.id, aviso.id);
  await link(2);
  const onboard = await post(notices, 2, body);
  assert.equal(onboard.status, 409);
  assert.equal(onboard.data.error.codigo, "VIAJE_ACTIVO");

  assert.deepEqual((await get(inbox, 5)).data.avisos, []);
  assert.deepEqual(
    (await get(inbox, 4)).data.avisos.map((a) => a.id),
    [aviso.id],
  );
  assert.equal((await post(advance, 4, { posicion: 2 })).status, 200);
  assert.equal(
    db.prepare("SELECT estado FROM aviso_espera WHERE id=?").get(aviso.id)
      .estado,
    "activo",
  );
  assert.equal((await post(advance, 4, { posicion: 3 })).status, 200);
  assert.equal(
    db.prepare("SELECT estado FROM aviso_espera WHERE id=?").get(aviso.id)
      .estado,
    "atendido",
  );
  assert.deepEqual((await get(inbox, 4)).data.avisos, []);
});

test("RF20 sin línea aparece en ambos recorridos, vence a los 20 minutos y puede cancelarse", async () => {
  const body = { paradero_id: 2, ...location() };
  const created = await post(notices, 1, body);
  assert.equal(created.status, 201);
  const id = created.data.aviso.id;
  for (const driver of [4, 5])
    assert.equal((await get(inbox, driver)).data.avisos[0].id, id);

  time += 1200000;
  assert.deepEqual((await get(inbox, 4)).data.avisos, []);
  assert.equal(
    db.prepare("SELECT estado FROM aviso_espera WHERE id=?").get(id).estado,
    "expirado",
  );
  const replacement = await post(notices, 1, { ...body, ...location(60) });
  assert.equal(replacement.status, 201);
  for (let i = 0; i < 2; i++)
    assert.equal((await call("DELETE", notices + "/actual", 1)).status, 204);
  assert.equal(
    db
      .prepare("SELECT estado FROM aviso_espera WHERE id=?")
      .get(replacement.data.aviso.id).estado,
    "cancelado",
  );
});
