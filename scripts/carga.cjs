const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { monitorEventLoopDelay, performance } = require("node:perf_hooks");
const { openDatabase, migrate } = require("../backend/src/database/db");
const { seed, demoPassword } = require("../backend/src/database/seed");
const { createApp } = require("../backend/src/app");

async function main() {
  const selftest = process.argv.includes("--selftest");
  const names = ["lineas", "mapa", "vehiculos", "llegadas", "login", "viaje"];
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
    ].filter((_, index) => solo === -1 || index === selected);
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
    const meets = errors === 0 && results.every(({ times }) => percentile(times, .95) <= 2000);
    const report = `# RNF03: prueba de carga\n\nFecha: ${new Date().toISOString()}. Equipo: ${os.type()} ${os.release()}, ${os.arch()}, ${os.cpus()[0].model}, ${Math.round(os.totalmem() / 1024 ** 3)} GiB RAM; Node ${process.version}. Red: loopback HTTP 127.0.0.1, API y clientes en el mismo proceso. Base temporal con seed, GPS simulado desactivado.\n\n${clients} clientes concurrentes, ${count} operaciones por tipo; tiempos en milisegundos, incluyendo lectura de la respuesta. Percentiles por rango más próximo; errores incluidos en los tiempos.\n\n| Operación | p50 | p95 | p99 | Máximo | Errores |\n| --- | ---: | ---: | ---: | ---: | --- |\n${rows.join("\n")}\n\nResultado: **${meets ? "cumple" : "no cumple"}** el criterio aplicado de p95 ≤ 2000 ms y 0 errores en todas las rutas medidas. La ERS establece el límite para catálogo y creación/lectura de solicitudes; esta prueba incluye rutas adicionales y no mide solicitudes ni la propagación a la bandeja (≤ 7 s), que quedan pendientes. Loopback no representa una red real.\n`;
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
