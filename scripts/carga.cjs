const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { monitorEventLoopDelay, performance } = require("node:perf_hooks");
const { openDatabase, migrate } = require("../backend/src/database/db");
const { seed, demoPassword } = require("../backend/src/database/seed");
const { createApp } = require("../backend/src/app");

async function main() {
  const selftest = process.argv.includes("--selftest");
  const names = ["lineas", "mapa", "vehiculos", "llegadas", "login", "viaje", "solicitudes"];
  const onlyRequests = process.argv[process.argv.indexOf("--solo") + 1] === "solicitudes";
  const solo = process.argv.indexOf("--solo");
  const selected = names.indexOf(process.argv[solo + 1]);
  if (solo !== -1 && selected === -1) {
    throw new Error(`Uso: --solo <${names.join("|")}>`);
  }
  const clients = selftest ? 2 : 20;
  const count = selftest ? 5 : 100;
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "voybus-carga-"));
  process.env.DB_PATH = path.join(temp, "carga.db");
  let db, server;
  try {
    db = openDatabase(process.env.DB_PATH);
    migrate(db);
    seed(db);
    server = createApp(db, {
      jwtSecret: "carga-local-secret-with-more-than-thirty-two-characters",
      origins: [], production: false, simularGps: false,
    }).listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => { server.once("listening", resolve); server.once("error", reject); });
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const credentials = JSON.stringify({ correo: "pasajero@example.test", contrasena: demoPassword });
    const loginOptions = { method: "POST", headers: { "Content-Type": "application/json" }, body: credentials };
    const login = await fetch(base + "/auth/login", loginOptions);
    if (!login.ok) throw new Error(`Inicio de sesión: HTTP ${login.status}`);
    const { token } = await login.json();
    if (!token) throw new Error("Inicio de sesión sin token");
    const stop = db.prepare("SELECT id FROM paradero LIMIT 1").get().id;
    const types = [
      ["GET /red/lineas", "/red/lineas"],
      ["GET /red/mapa", "/red/mapa"],
      ["GET /red/vehiculos", "/red/vehiculos"],
      ["GET /red/paraderos/:id/llegadas", `/red/paraderos/${stop}/llegadas`],
      ["POST /auth/login", "/auth/login", loginOptions],
      ["GET /viaje/actual", "/viaje/actual", { headers: { Authorization: `Bearer ${token}` } }],
    ].filter((_, index) => !onlyRequests && (solo === -1 || index === selected));
    const results = types.map(() => ({ times: [], errors: {} }));
    const jobs = Array.from({ length: count }, () => types.map((_, index) => index)).flat();
    let next = 0;
    async function worker() {
      while (next < jobs.length) {
        const index = jobs[next++];
        const [, route, options] = types[index];
        const start = performance.now();
        try {
          const response = await fetch(base + route, options);
          await response.arrayBuffer();
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
        } catch (error) {
          const key = error.message;
          results[index].errors[key] = (results[index].errors[key] || 0) + 1;
        } finally {
          results[index].times.push(performance.now() - start);
        }
      }
    }
    const delay = monitorEventLoopDelay({ resolution: 10 });
    delay.enable();
    await Promise.all(Array.from({ length: clients }, worker));
    // Solicitudes (RNF03): crear y leer con pasajeros distintos vinculados a BUS001, y propagación a la bandeja.
    const requestPhase = solo === -1 || onlyRequests;
    const propagation = [];
    if (requestPhase) {
      const hash = db.prepare("SELECT password_hash FROM usuario WHERE correo='pasajero@example.test'").get().password_hash;
      const insert = db.prepare("INSERT INTO usuario(nombre,correo,password_hash,rol,creado_en) VALUES(?,?,?,'pasajero',?)");
      const emails = Array.from({ length: count }, (_, i) => `carga${i}@example.test`);
      for (const email of emails) insert.run("Pasajero Carga", email, hash, new Date().toISOString());
      const json = (method, route, token, body) => fetch(base + route, {
        method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      const tokenFor = async (correo) => {
        const r = await json("POST", "/auth/login", null, { correo, contrasena: demoPassword });
        if (!r.ok) throw new Error(`Inicio de sesión de ${correo}: HTTP ${r.status}`);
        return (await r.json()).token;
      };
      // Preparación fuera del cronómetro: sesiones y vínculos.
      const passengers = [];
      let prep = 0;
      await Promise.all(Array.from({ length: clients }, async () => {
        while (prep < emails.length) {
          const email = emails[prep++];
          const token = await tokenFor(email);
          const link = await json("POST", "/viaje/vincular", token, { codigo_vehiculo: "BUS001" });
          if (!link.ok) throw new Error(`Vincular ${email}: HTTP ${link.status}`);
          passengers.push(token);
        }
      }));
      const service = db.prepare("SELECT s.id,s.recorrido_id,s.ultima_posicion FROM servicio s JOIN vehiculo v ON v.id=s.vehiculo_id WHERE v.codigo_vinculacion='BUS001' AND s.estado='activo'").get();
      const destination = db.prepare("SELECT id FROM recorrido_paradero WHERE recorrido_id=? AND posicion>? AND vigente=1 ORDER BY posicion LIMIT 1 OFFSET 2").get(service.recorrido_id, service.ultima_posicion).id;
      const driver = await tokenFor("conductor@example.test");
      const create = { times: [], errors: {} }, read = { times: [], errors: {} }, inbox = { times: [], errors: {} };
      const sent = new Map(); // id -> inicio del POST
      const seen = new Map();
      // El conductor consulta la bandeja cada 5 s, como la app (driver.polling).
      let polling = true;
      const poller = (async () => {
        while (polling || seen.size < sent.size) {
          const start = performance.now();
          const r = await json("GET", "/conductor/servicio/solicitudes", driver);
          const data = await r.json();
          inbox.times.push(performance.now() - start);
          if (!r.ok) inbox.errors[`HTTP ${r.status}`] = (inbox.errors[`HTTP ${r.status}`] || 0) + 1;
          const now = performance.now();
          for (const s of data.solicitudes || []) if (sent.has(s.id) && !seen.has(s.id)) seen.set(s.id, now);
          if (!polling && seen.size >= sent.size) break;
          if (inbox.times.length > 40) break; // tope de seguridad: 200 s
          await new Promise((resolve) => setTimeout(resolve, 5000));
        }
      })();
      let nextRequest = 0;
      const fail = (bucket, key) => { bucket.errors[key] = (bucket.errors[key] || 0) + 1; };
      await Promise.all(Array.from({ length: clients }, async () => {
        while (nextRequest < passengers.length) {
          const i = nextRequest++;
          const token = passengers[i];
          let start = performance.now();
          let id;
          try {
            const r = await json("POST", "/viaje/solicitudes", token, { destino_id: destination, clave_idempotencia: `carga-solicitud-${i}-${Date.now()}` });
            const data = await r.json();
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            id = data.solicitud.id;
            sent.set(id, start);
          } catch (error) { fail(create, error.message); } finally { create.times.push(performance.now() - start); }
          if (id === undefined) continue;
          start = performance.now();
          try {
            const r = await json("GET", `/viaje/solicitudes/${id}`, token);
            await r.arrayBuffer();
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
          } catch (error) { fail(read, error.message); } finally { read.times.push(performance.now() - start); }
        }
      }));
      polling = false;
      await poller;
      for (const [id, start] of sent) propagation.push(seen.has(id) ? seen.get(id) - start : Infinity);
      types.push(["POST /viaje/solicitudes"], ["GET /viaje/solicitudes/:id"], ["GET /conductor/servicio/solicitudes (cada 5 s)"]);
      results.push(create, read, inbox);
    }
    delay.disable();
    const percentile = (values, p) => values[Math.ceil(values.length * p) - 1];
    let errors = 0;
    const rows = results.map(({ times, errors: failures }, index) => {
      times.sort((a, b) => a - b);
      const total = Object.values(failures).reduce((a, b) => a + b, 0);
      errors += total;
      const format = (n) => n.toFixed(2);
      return `| ${types[index][0]} | ${format(percentile(times, .5))} | ${format(percentile(times, .95))} | ${format(percentile(times, .99))} | ${format(times.at(-1))} | ${total}${total ? ` (${Object.entries(failures).map(([k, v]) => `${k}: ${v}`).join(", ")})` : ""} |`;
    });
    propagation.sort((a, b) => a - b);
    const propagationOk = !requestPhase || (propagation.length === count && propagation.at(-1) <= 7000);
    const meets = errors === 0 && propagationOk && results.every(({ times }) => percentile(times, .95) <= 2000);
    const propagationText = requestPhase
      ? `\n\nPropagación a la bandeja del conductor (desde el envío de la solicitud hasta que aparece en una consulta de la bandeja, que se repite cada 5 s como en la app): ${propagation.length} de ${count} solicitudes vistas; p50 ${(percentile(propagation, .5) / 1000).toFixed(2)} s, p95 ${(percentile(propagation, .95) / 1000).toFixed(2)} s, máximo ${(propagation.at(-1) / 1000).toFixed(2)} s. Criterio: ≤ 7 s.`
      : "";
    const report = `# RNF03: prueba de carga\n\nFecha: ${new Date().toISOString()}. Equipo: ${os.type()} ${os.release()}, ${os.arch()}, ${os.cpus()[0].model}, ${Math.round(os.totalmem() / 1024 ** 3)} GiB RAM; Node ${process.version}. Red: loopback HTTP 127.0.0.1, API y clientes en el mismo proceso. Base temporal con seed, GPS simulado desactivado.\n\n${clients} clientes concurrentes, ${count} operaciones por tipo; tiempos en milisegundos, incluyendo lectura de la respuesta. Percentiles por rango más próximo; errores incluidos en los tiempos.\n\n| Operación | p50 | p95 | p99 | Máximo | Errores |\n| --- | ---: | ---: | ---: | ---: | --- |\n${rows.join("\n")}\n\n${propagationText}\n\nResultado: **${meets ? "cumple" : "no cumple"}** el criterio de la ERS: p95 ≤ 2000 ms y 0 errores en catálogo y en creación y lectura de solicitudes${requestPhase ? ", y propagación a la bandeja ≤ 7 s" : ""}. Loopback no representa una red real.\n`;
    console.log(report);
    console.log(`Modo: ${solo === -1 ? "mixto" : names[selected]}. Retardo del event loop p95: ${(delay.percentile(95) / 1e6).toFixed(2)} ms, máximo: ${(delay.max / 1e6).toFixed(2)} ms.`);
    if (!meets) process.exitCode = 1;
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (db) db.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
