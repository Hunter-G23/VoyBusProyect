const { transaction, openDatabase, migrate } = require("./db");
const demoPassword = "VoyBusDemo2026!";
// Precomputed for the public demo password so setup can remain synchronous.
const hash =
  "scrypt$32768$8$1$81bae1200c10a627790af61013258912$d032b4ffb15520971078f5c93c2a6c33aad79c53d9413a2479c322897face87a";
function seed(db) {
  if (process.env.NODE_ENV === "production")
    throw new Error("Los datos ficticios no deben cargarse en producción.");
  const data = require("./data/antofagasta.json");
  const now = new Date().toISOString();
  transaction(db, () => {
    const user = db.prepare(
      "INSERT OR IGNORE INTO usuario(nombre,correo,password_hash,rol,activo,creado_en) VALUES(?,?,?,?,?,?)",
    );
    [
      ["Pasajero Demo", "pasajero@example.test", "pasajero", 1],
      ["Pasajera Demo", "pasajera@example.test", "pasajero", 1],
      ["Pasajero Inactivo", "inactivo@example.test", "pasajero", 0],
      ["Conductor Centro", "conductor@example.test", "conductor", 1],
      ["Conductor Norte", "conductor2@example.test", "conductor", 1],
      ["Administrador Demo", "admin@example.test", "administrador", 1],
      ["Conductor Sin Servicio", "sinservicio@example.test", "conductor", 1],
    ].forEach(([nombre, correo, rol, activo]) =>
      user.run(nombre, correo, hash, rol, activo, now),
    );
    const lines = new Map();
    for (const l of data.lineas) {
      db.prepare(
        `INSERT INTO linea(codigo,nombre,color,color_texto,electrica,estado,fuente,modo_estado) VALUES(?,?,?,?,?,'activa',?,'auto')
        ON CONFLICT(codigo) DO UPDATE SET nombre=excluded.nombre,color=excluded.color,
        color_texto=excluded.color_texto,electrica=excluded.electrica,fuente=excluded.fuente`,
      ).run(
        l.codigo,
        l.nombre,
        l.color,
        l.color_texto,
        l.electrica,
        data.fuente,
      );
      lines.set(
        l.codigo,
        db.prepare("SELECT id FROM linea WHERE codigo=?").get(l.codigo).id,
      );
    }
    const stops = new Map();
    for (const p of data.paraderos) {
      db.prepare(
        "INSERT OR IGNORE INTO paradero(codigo,nombre,latitud,longitud) VALUES(?,?,?,?)",
      ).run(p.codigo, p.nombre, p.latitud, p.longitud);
      stops.set(
        p.id,
        db.prepare("SELECT id FROM paradero WHERE codigo=?").get(p.codigo).id,
      );
    }
    const routes = new Map();
    for (const r of data.recorridos) {
      const lineId = lines.get(r.linea);
      let route = db
        .prepare(
          "SELECT id FROM recorrido WHERE linea_id=? AND codigo=? AND sentido=?",
        )
        .get(lineId, r.codigo, r.sentido);
      if (!route) {
        const result = db
          .prepare(
            "INSERT INTO recorrido(linea_id,codigo,nombre,sentido,origen,destino,variante) VALUES(?,?,?,?,?,?,?)",
          )
          .run(
            lineId,
            r.codigo,
            r.nombre,
            r.sentido,
            r.origen,
            r.destino,
            r.variante,
          );
        route = { id: Number(result.lastInsertRowid) };
      }
      routes.set(r.codigo + ":" + r.direction_id, route.id);
      r.paraderos.forEach((id, i) =>
        db
          .prepare(
            "INSERT OR IGNORE INTO recorrido_paradero(recorrido_id,paradero_id,posicion) VALUES(?,?,?)",
          )
          .run(route.id, stops.get(id), i + 1),
      );
    }
    for (const [patente, codigo, activo] of [
      ["DEMO01", "BUS001", 1],
      ["DEMO02", "BUS002", 1],
      ["DEMO03", "BUS003", 0],
      ["DEMO04", "BUS004", 1],
    ])
      db.prepare(
        "INSERT OR IGNORE INTO vehiculo(patente,codigo_vinculacion,activo) VALUES(?,?,?)",
      ).run(patente, codigo, activo);
    for (const [code, email, routeId] of [
      ["BUS001", "conductor@example.test", routes.get("102:0")],
      ["BUS002", "conductor2@example.test", routes.get("103:0")],
    ]) {
      const vehicle = db
        .prepare("SELECT id FROM vehiculo WHERE codigo_vinculacion=?")
        .get(code);
      const driver = db
        .prepare("SELECT id FROM usuario WHERE correo=? AND rol='conductor'")
        .get(email);
      if (!vehicle || !driver)
        throw new Error("No se pudo preparar el servicio de demostración.");
      db.prepare(
        "INSERT OR IGNORE INTO servicio(vehiculo_id,conductor_id,recorrido_id,estado,ultima_posicion,inicio) VALUES(?,?,?,'activo',1,?)",
      ).run(vehicle.id, driver.id, routeId, now);
      // Upgrade an unused legacy demo service, never rewrite a passenger's trip history.
      db.prepare(
        `UPDATE servicio SET recorrido_id=?,ultima_posicion=1 WHERE vehiculo_id=? AND conductor_id=? AND estado='activo'
        AND recorrido_id IN (SELECT r.id FROM recorrido r JOIN linea l ON l.id=r.linea_id WHERE l.codigo IN ('L01','L02'))
        AND NOT EXISTS(SELECT 1 FROM vinculo_viaje WHERE servicio_id=servicio.id)`,
      ).run(routeId, vehicle.id, driver.id);
    }
    seedOperations(db, routes, now);
  });
}
// Turnos, incidencias y comunicados de demostración; sin duplicar si ya están vigentes.
function seedOperations(db, routes, now) {
  const hour = 3600_000;
  const at = (ms) => new Date(Date.parse(now) + ms).toISOString();
  const one = (sql, ...params) => db.prepare(sql).get(...params);
  const admin = one(
    "SELECT id FROM usuario WHERE correo='admin@example.test'",
  ).id;
  const driver = (email) =>
    one("SELECT id FROM usuario WHERE correo=?", email).id;
  const vehicle = (code) =>
    one("SELECT id FROM vehiculo WHERE codigo_vinculacion=?", code).id;
  const withShifts = new Set(
    db
      .prepare("SELECT DISTINCT conductor_id FROM turno WHERE fin>?")
      .all(now)
      .map((r) => r.conductor_id),
  );
  const insertShift = db.prepare(
    "INSERT INTO turno(conductor_id,vehiculo_id,recorrido_id,inicio,fin,creado_por,creado_en) VALUES(?,?,?,?,?,?,?)",
  );
  for (const [email, code, route, from, to] of [
    ["conductor@example.test", "BUS001", "102:0", -hour, 6 * hour],
    ["conductor@example.test", "BUS001", "102:0", 24 * hour, 32 * hour],
    ["conductor2@example.test", "BUS002", "103:0", hour, 9 * hour],
    // Programado cuyo inicio ya pasó: el monitoreo lo muestra como atrasado.
    ["sinservicio@example.test", "BUS004", "104:0", -40 * 60_000, 4 * hour],
  ]) {
    const conductor = driver(email);
    if (withShifts.has(conductor)) continue;
    insertShift.run(
      conductor,
      vehicle(code),
      routes.get(route),
      at(from),
      at(to),
      admin,
      now,
    );
  }
  if (!one("SELECT 1 AS id FROM incidencia")) {
    const service = one(
      "SELECT id FROM servicio WHERE vehiculo_id=? AND estado='activo'",
      vehicle("BUS002"),
    );
    const insertIncident = db.prepare(
      `INSERT INTO incidencia(vehiculo_id,conductor_id,servicio_id,tipo,gravedad,descripcion,estado,creada_en,resuelta_en,resuelta_por)
       VALUES(?,?,?,?,?,?,?,?,?,?)`,
    );
    insertIncident.run(
      vehicle("BUS002"),
      driver("conductor2@example.test"),
      service?.id ?? null,
      "falla_mecanica",
      "media",
      "Falla en el aire acondicionado; el bus sigue en ruta.",
      "abierta",
      at(-45 * 60_000),
      null,
      null,
    );
    db.prepare(
      "UPDATE vehiculo SET estado_operativo='con_falla' WHERE id=?",
    ).run(vehicle("BUS002"));
    insertIncident.run(
      vehicle("BUS001"),
      driver("conductor@example.test"),
      null,
      "congestion",
      "baja",
      "Congestión en el centro; se retrasó una vuelta.",
      "resuelta",
      at(-5 * hour),
      at(-4 * hour),
      admin,
    );
  }
  const line104 =
    one("SELECT id FROM linea WHERE codigo='104'") ??
    one("SELECT id FROM linea ORDER BY codigo LIMIT 1");
  const insertNotice = db.prepare(
    "INSERT INTO comunicado(titulo,mensaje,audiencia,linea_id,inicio,fin,creado_por,creado_en) VALUES(?,?,?,?,?,?,?,?)",
  );
  for (const [titulo, mensaje, audiencia, linea, fin] of [
    [
      "Bienvenida a VoyBus",
      "Esta es una demostración: los buses, turnos y avisos de la red son ficticios.",
      "todos",
      null,
      null,
    ],
    [
      "Desvío en la línea 104",
      "Por trabajos en la vía, la línea 104 circula con desvío cerca del centro.",
      "pasajeros",
      line104?.id ?? null,
      at(7 * 24 * hour),
    ],
  ])
    if (!one("SELECT 1 AS id FROM comunicado WHERE titulo=?", titulo))
      insertNotice.run(
        titulo,
        mensaje,
        audiencia,
        linea,
        at(-hour),
        fin,
        admin,
        now,
      );
}
if (require.main === module) {
  const config = require("../config/env");
  if (config.production)
    throw new Error("Los datos ficticios no deben cargarse en producción.");
  const db = openDatabase(config.dbPath);
  try {
    migrate(db);
    seed(db);
    console.log(
      "Datos ficticios preparados. Contraseña local de demostración: " +
        demoPassword,
    );
  } finally {
    db.close();
  }
}
module.exports = { seed, demoPassword };
