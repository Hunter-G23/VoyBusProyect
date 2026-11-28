const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { openDatabase, migrate } = require("../src/database/db");
const { createApp } = require("../src/app");
const { signSession } = require("../src/services/session");
const { fixtures, password } = require("./fixtures");

const config = {
  jwtSecret: "fixture-secret-at-least-thirty-two-characters",
  origins: [],
  production: false,
};
let db, server, base, adminToken;

const session = (id, rol) => signSession({ id, rol }, 0, config.jwtSecret);

beforeEach(async () => {
  db = openDatabase(":memory:");
  migrate(db);
  fixtures(db);
  server = createApp(db, config).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
  adminToken = session(6, "administrador");
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

async function call(method, path, body, status = 200, token = adminToken) {
  const response = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json();
  assert.equal(
    response.status,
    status,
    `${method} ${path}: ${JSON.stringify(data)}`,
  );
  if (status >= 400) {
    assert.equal(typeof data.error?.codigo, "string");
    assert.equal(typeof data.error?.mensaje, "string");
  }
  return data;
}

test("todas las rutas administrativas exigen sesión de administrador", async () => {
  const passenger = session(1, "pasajero");
  const driver = session(4, "conductor");
  for (const [method, path] of [
    ["GET", "/usuarios"],
    ["POST", "/conductores"],
    ["PATCH", "/usuarios/1"],
    ...["vehiculos", "lineas", "recorridos", "paraderos"].flatMap((name) => [
      ["GET", `/${name}`],
      ["POST", `/${name}`],
      ["PATCH", `/${name}/1`],
    ]),
    ["GET", "/recorridos/1/paraderos"],
    ["PUT", "/recorridos/1/paraderos"],
  ]) {
    for (const [token, status] of [
      [null, 401],
      [passenger, 403],
      [driver, 403],
    ])
      await call(method, "/admin" + path, undefined, status, token);
  }
});

test("lista usuarios con búsqueda literal, filtros, paginado y sin secretos", async () => {
  const page = await call(
    "GET",
    "/admin/usuarios?q=EXAMPLE.TEST&rol=conductor&activo=true&pagina=2&limite=1",
  );
  assert.equal(page.total, 3);
  assert.deepEqual([page.pagina, page.limite], [2, 1]);
  assert.deepEqual(
    page.usuarios.map((user) => user.id),
    [5],
  );
  assert.ok(
    page.usuarios.every((user) => !Object.hasOwn(user, "password_hash")),
  );
  assert.equal(
    (await call("GET", "/admin/usuarios?activo=0")).usuarios[0].id,
    3,
  );
  assert.equal((await call("GET", "/admin/usuarios?q=%25")).total, 0);
  for (const query of ["rol=auxiliar", "activo=2", "pagina=0", "limite=101"])
    await call("GET", `/admin/usuarios?${query}`, undefined, 400);
});

test("un conductor creado por admin puede iniciar sesión", async () => {
  const body = {
    nombre: "Nuevo conductor",
    correo: " Nuevo@Example.test ",
    contrasena: "Temporal2026!",
  };
  const { usuario } = await call("POST", "/admin/conductores", body, 201);
  assert.equal(usuario.correo, "nuevo@example.test");
  assert.equal(usuario.rol, "conductor");
  assert.ok(!Object.hasOwn(usuario, "password_hash"));
  assert.ok(!Object.hasOwn(usuario, "contrasena"));
  const login = await call("POST", "/auth/login", body, 200, null);
  assert.equal(login.usuario.id, usuario.id);
  assert.equal(login.usuario.rol, "conductor");
  assert.ok(login.token);
  assert.equal(
    db
      .prepare("SELECT accion FROM usuario_admin_evento WHERE usuario_id=?")
      .get(usuario.id).accion,
    "creacion",
  );
  await call(
    "POST",
    "/admin/conductores",
    { ...body, correo: "NUEVO@example.test" },
    409,
  );
  db.prepare(
    "UPDATE usuario SET correo='MixedCase@example.test' WHERE id=7",
  ).run();
  await call(
    "POST",
    "/admin/conductores",
    { ...body, correo: "mixedcase@example.test" },
    409,
  );
  for (const invalid of [
    { nombre: " " },
    { correo: "incorrecto" },
    { contrasena: "corta" },
    { contrasena: "😀".repeat(19) },
    { confirmacion: "diferente" },
    { rol: "administrador" },
  ])
    await call("POST", "/admin/conductores", { ...body, ...invalid }, 400);
  await call(
    "POST",
    "/auth/login",
    { correo: body.correo, contrasena: "TEST01" },
    401,
    null,
  );
});

test("usuario desactivado pierde acceso en la siguiente petición", async () => {
  const passenger = session(1, "pasajero");
  await call("GET", "/auth/me", undefined, 200, passenger);
  const { usuario } = await call("PATCH", "/admin/usuarios/1", {
    activo: false,
  });
  assert.equal(usuario.activo, 0);
  assert.ok(!Object.hasOwn(usuario, "password_hash"));
  await call("GET", "/auth/me", undefined, 401, passenger);
  await call(
    "POST",
    "/auth/login",
    { correo: usuario.correo, contrasena: password },
    401,
    null,
  );
  const enabled = await call("PATCH", "/admin/usuarios/1", { activo: 1 });
  assert.equal(enabled.usuario.activo, 1);
  await call("GET", "/auth/me", undefined, 401, passenger);
  await call(
    "POST",
    "/auth/login",
    { correo: usuario.correo, contrasena: password },
    200,
    null,
  );
});

test("cambio de rol revoca la sesión y registra actor, fecha y valores", async () => {
  const token = session(7, "conductor");
  await call("GET", "/auth/me", undefined, 200, token);
  const { usuario } = await call("PATCH", "/admin/usuarios/7", {
    rol: "administrador",
  });
  assert.equal(usuario.rol, "administrador");
  await call("GET", "/auth/me", undefined, 401, token);
  assert.equal(
    db.prepare("SELECT sesion_version FROM usuario WHERE id=7").get()
      .sesion_version,
    1,
  );
  const event = db
    .prepare("SELECT * FROM usuario_admin_evento WHERE usuario_id=7")
    .get();
  assert.equal(event.admin_id, 6);
  assert.equal(event.accion, "actualizacion");
  assert.deepEqual(JSON.parse(event.anterior), { rol: "conductor", activo: 1 });
  assert.deepEqual(JSON.parse(event.nuevo), {
    rol: "administrador",
    activo: 1,
  });
  assert.ok(Number.isFinite(Date.parse(event.fecha)));
  await call("PATCH", "/admin/usuarios/6", { activo: false });
});

test("rechaza rol desconocido, último admin activo y cambios a conductor en servicio", async () => {
  await call("PATCH", "/admin/usuarios/1", { rol: "auxiliar" }, 400);
  await call("PATCH", "/admin/usuarios/1", { activo: "false" }, 400);
  await call("PATCH", "/admin/usuarios/999", { activo: false }, 404);
  await call("PATCH", "/admin/usuarios/3", { rol: "administrador" });
  for (const change of [{ activo: false }, { rol: "pasajero" }]) {
    assert.equal(
      (await call("PATCH", "/admin/usuarios/6", change, 409)).error.codigo,
      "ULTIMO_ADMINISTRADOR",
    );
    assert.equal(
      (await call("PATCH", "/admin/usuarios/4", change, 409)).error.codigo,
      "SERVICIO_ACTIVO",
    );
  }
  assert.equal(
    db.prepare("SELECT COUNT(*) AS total FROM usuario_admin_evento").get()
      .total,
    1,
  );
});

test("registra, lista, normaliza, edita y desactiva vehículos conservando servicios", async () => {
  const { vehiculo } = await call(
    "POST",
    "/admin/vehiculos",
    {
      patente: " ab1234 ",
      codigo_vinculacion: " codigo-nuevo ",
    },
    201,
  );
  assert.equal(vehiculo.patente, "AB1234");
  assert.equal(vehiculo.codigo_vinculacion, "CODIGO-NUEVO");
  const edited = await call("PATCH", `/admin/vehiculos/${vehiculo.id}`, {
    patente: " bb1234 ",
  });
  assert.equal(edited.vehiculo.patente, "BB1234");
  const list = await call("GET", "/admin/vehiculos");
  assert.ok(list.vehiculos.some((v) => v.id === vehiculo.id && v.activo === 1));
  assert.ok(list.vehiculos.some((v) => v.id === 3 && v.activo === 0));
  for (const conflict of [
    { patente: " test01 ", codigo_vinculacion: "OTRO" },
    { patente: "OTRA", codigo_vinculacion: " test02 " },
  ])
    await call("POST", "/admin/vehiculos", conflict, 409);
  await call(
    "PATCH",
    `/admin/vehiculos/${vehiculo.id}`,
    { patente: "test01" },
    409,
  );
  await call(
    "PATCH",
    `/admin/vehiculos/${vehiculo.id}`,
    { codigo_vinculacion: "test02" },
    409,
  );
  await call("PATCH", "/admin/vehiculos/1", { activo: false }, 409);
  db.exec("UPDATE servicio SET estado='finalizado' WHERE id=1");
  assert.equal(
    (await call("PATCH", "/admin/vehiculos/1", { activo: false })).vehiculo
      .activo,
    0,
  );
  assert.equal(
    db.prepare("SELECT vehiculo_id FROM servicio WHERE id=1").get().vehiculo_id,
    1,
  );
  assert.equal(
    (await call("PATCH", "/admin/vehiculos/1", { activo: true })).vehiculo
      .activo,
    1,
  );
});

test("administra líneas y recorridos, y el mapa refleja los cambios", async () => {
  const map = () => call("GET", "/red/mapa", undefined, 200, null);
  await map();
  const { linea } = await call(
    "POST",
    "/admin/lineas",
    { codigo: "L99", nombre: "Línea nueva" },
    201,
  );
  await call(
    "POST",
    "/admin/lineas",
    { codigo: "l99", nombre: "Duplicada" },
    409,
  );
  await call("PATCH", `/admin/lineas/${linea.id}`, { codigo: "T01" }, 409);
  await call("PATCH", `/admin/lineas/${linea.id}`, {
    codigo: "L98",
    nombre: "Línea editada",
  });
  await call("PATCH", "/admin/lineas/1", { activa: false }, 409);
  const body = {
    linea_id: linea.id,
    codigo: "R99",
    nombre: "Ruta nueva",
    sentido: "Ida",
    origen: "A",
    destino: "B",
  };
  const { recorrido } = await call("POST", "/admin/recorridos", body, 201);
  await call(
    "POST",
    "/admin/recorridos",
    { ...body, codigo: "r99", sentido: "ida" },
    409,
  );
  await call("POST", "/admin/recorridos", { ...body, linea_id: 999 }, 404);
  await call("PATCH", "/admin/recorridos/1", { activo: false }, 409);
  await call("PATCH", "/admin/recorridos/1", { nombre: "No cambia" }, 409);
  const path = `/admin/recorridos/${recorrido.id}`;
  await call("PATCH", path, { destino: "C" });
  const updatedMap = await map();
  assert.equal(
    updatedMap.lineas.find((row) => row.id === linea.id).nombre,
    "Línea editada",
  );
  const publicRoute = updatedMap.recorridos.find(
    (row) => row.id === recorrido.id,
  );
  assert.equal(publicRoute.destino, "C");
  assert.equal(publicRoute.linea, "L98");
  await call("PATCH", path, { activo: false });
  await call("PATCH", `/admin/lineas/${linea.id}`, { activa: false });
  assert.equal(
    (await call("GET", "/admin/lineas")).lineas.find(
      (row) => row.id === linea.id,
    ).activa,
    0,
  );
  assert.equal(
    (await call("GET", `/admin/recorridos?linea_id=${linea.id}`)).recorridos[0]
      .activo,
    0,
  );
  const disabledMap = await map();
  assert.equal(
    disabledMap.lineas.find((row) => row.id === linea.id).estado,
    "inactiva",
  );
  assert.ok(!disabledMap.recorridos.some((row) => row.id === recorrido.id));
});

test("administra paraderos y refleja coordenadas, ocurrencias y desactivación en el mapa", async () => {
  const map = () => call("GET", "/red/mapa", undefined, 200, null);
  await map();
  const body = {
    codigo: "P99",
    nombre: "Nuevo",
    latitud: -23.65,
    longitud: -70.4,
  };
  const { paradero } = await call("POST", "/admin/paraderos", body, 201);
  const stopPath = `/admin/paraderos/${paradero.id}`;
  await call("POST", "/admin/paraderos", { ...body, codigo: "tp01" }, 409);
  await call("PATCH", stopPath, { codigo: "TP01" }, 409);
  for (const coords of [
    { latitud: 91 },
    { longitud: -181 },
    { latitud: null },
    { longitud: "0" },
  ]) {
    await call(
      "POST",
      "/admin/paraderos",
      { ...body, codigo: "P100", ...coords },
      400,
    );
    await call("PATCH", stopPath, coords, 400);
  }
  assert.equal(
    (await map()).paraderos.find((row) => row.id === paradero.id).nombre,
    "Nuevo",
  );
  await call("PATCH", stopPath, { latitud: -23.66, nombre: "Editado" });
  const updated = (await map()).paraderos.find((row) => row.id === paradero.id);
  assert.equal(updated.latitud, -23.66);
  assert.equal(updated.nombre, "Editado");

  const path = "/admin/recorridos/2/paraderos";
  const before = await call("GET", path);
  await call(
    "PUT",
    path,
    {
      paraderos: [
        { paradero_id: 1, posicion: 1 },
        { paradero_id: 2, posicion: 1 },
      ],
    },
    400,
  );
  await call(
    "PUT",
    path,
    { paraderos: [{ paradero_id: 1 }, { paradero_id: 999 }] },
    404,
  );
  await call(
    "PUT",
    path,
    { paraderos: [{ paradero_id: 1, posicion: 0 }] },
    400,
  );
  await call("PUT", "/admin/recorridos/1/paraderos", { paraderos: [] }, 409);
  assert.deepEqual(await call("GET", path), before);
  const visits = {
    paraderos: [
      { paradero_id: paradero.id },
      { paradero_id: 2 },
      { paradero_id: paradero.id },
    ],
  };
  const changed = await call("PUT", path, visits);
  assert.deepEqual(
    changed.paraderos.map((row) => row.paradero_id),
    [paradero.id, 2, paradero.id],
  );
  assert.deepEqual(await call("PUT", path, visits), changed);
  assert.deepEqual(await call("GET", path), changed);
  assert.deepEqual(
    (await map()).recorridos
      .find((row) => row.id === 2)
      .paraderos.map((row) => row.paradero_id),
    [paradero.id, 2, paradero.id],
  );
  await call("PATCH", stopPath, { activo: false });
  assert.ok(!(await map()).paraderos.some((row) => row.id === paradero.id));
  assert.deepEqual(
    (await map()).recorridos
      .find((row) => row.id === 2)
      .paraderos.map((row) => row.paradero_id),
    [2],
  );
  assert.deepEqual(await call("GET", path), changed);
  assert.equal(
    (await call("GET", "/admin/paraderos")).paraderos.find(
      (row) => row.id === paradero.id,
    ).activo,
    0,
  );
});

test("reemplazar la secuencia conserva las ocurrencias referenciadas y publica solo las vigentes", async () => {
  db.exec(`UPDATE servicio SET estado='finalizado' WHERE id=1;
    INSERT INTO vinculo_viaje(id,pasajero_id,servicio_id,estado,inicio) VALUES(1,1,1,'cerrado','2026-11-17');
    INSERT INTO solicitud_parada(vinculo_id,destino_id,clave_idempotencia,estado,creada_en,actualizada_en)
    VALUES(1,2,'historica','atendida','2026-11-17','2026-11-17');`);
  await call("PUT", "/admin/recorridos/1/paraderos", {
    paraderos: [
      { paradero_id: 2, posicion: 4 },
      { paradero_id: 1, posicion: 1 },
    ],
  });
  const historical = db
    .prepare(
      `SELECT rp.id,rp.paradero_id,rp.posicion,rp.vigente
    FROM solicitud_parada s JOIN recorrido_paradero rp ON rp.id=s.destino_id`,
    )
    .get();
  assert.deepEqual(
    { ...historical },
    { id: 2, paradero_id: 2, posicion: 2, vigente: 0 },
  );
  const publicStops = await call(
    "GET",
    "/red/recorridos/1/paraderos",
    undefined,
    200,
    null,
  );
  assert.deepEqual(
    publicStops.paraderos.map((row) => row.posicion),
    [1, 4],
  );
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
});
