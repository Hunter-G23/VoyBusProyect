const express = require("express");
const cors = require("cors");
const { repository } = require("./models/repository");
const { authService } = require("./services/auth");
const { redService } = require("./services/red");
const { mapTrafficService } = require("./services/mapTraffic");
const { visibleLines } = require("./services/lineState");
const { viajeService } = require("./services/viaje");
const { conductorService } = require("./services/conductor");
const { favoritosService } = require("./services/favoritos");
const { adminService } = require("./services/admin");
const { turnosService } = require("./services/turnos");
const { operacionService } = require("./services/operacion");
const { reportesService } = require("./services/reportes");
const { controllers } = require("./controllers");
const { routes, photoRoutes } = require("./routes");
function createApp(db, config, now = () => new Date(), verifyGoogle) {
  const app = express();
  app.disable("x-powered-by");
  const repo = repository(db);
  const traffic = mapTrafficService(db, repo, config);
  const visible = () => visibleLines(traffic.vehicles(now()));
  const turnos = turnosService(db, now);
  const services = {
    auth: authService(db, repo, config, verifyGoogle),
    red: redService(db, traffic, visible, config, now),
    viaje: viajeService(db, repo, now),
    conductor: conductorService(db, now),
    favoritos: favoritosService(db, visible),
    admin: adminService(db, visible, traffic.invalidateNetwork),
    reportes: reportesService(db),
    turnos,
    operacion: operacionService(db, repo, turnos, now),
  };
  const controller = controllers(services, config);
  if (config.requireHttps) {
    // RNF02: fuera de desarrollo las credenciales no viajan por HTTP. El proxy TLS informa X-Forwarded-Proto.
    app.set("trust proxy", 1);
    app.use((req, res, next) => {
      if (req.secure) {
        res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
        return next();
      }
      if (req.path === "/api/health") return next();
      res.status(426).json({
        error: { codigo: "HTTPS_REQUERIDO", mensaje: "Esta API solo acepta conexiones seguras (HTTPS)." },
      });
    });
  }
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    });
    // Native requests have no Origin. Browser writes must come from an explicit allowed origin.
    const origin = req.headers.origin;
    if (origin && !config.origins.includes(origin))
      return res.status(403).json({
        error: {
          codigo: "ORIGEN_NO_PERMITIDO",
          mensaje: "Origen de la aplicación no autorizado.",
        },
      });
    next();
  });
  app.use(
    cors({
      origin: config.origins,
      credentials: true,
      exposedHeaders: ["X-Session-Token"],
    }),
  );
  // Only the authenticated photo route may consume a larger JSON body.
  app.use("/api", photoRoutes(controller, repo, config));
  app.use(express.json({ limit: "16kb" }));
  app.use((req, res, next) => {
    if (
      ["POST", "PUT", "PATCH"].includes(req.method) &&
      (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
    )
      req.body = {};
    next();
  });
  app.get("/api/health", (req, res) =>
    res.json({ estado: "ok", proyecto: "VoyBus" }),
  );
  app.use("/api", routes(controller, repo, config));
  app.use((req, res) =>
    res.status(404).json({
      error: {
        codigo: "RUTA_NO_ENCONTRADA",
        mensaje: "Este recurso no está disponible.",
      },
    }),
  );
  app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed")
      return res.status(400).json({
        error: {
          codigo: "JSON_INVALIDO",
          mensaje: "El contenido enviado no es válido.",
        },
      });
    if (error.type === "entity.too.large")
      return res.status(413).json({
        error: {
          codigo: "CONTENIDO_EXTENSO",
          mensaje: "El contenido enviado es demasiado extenso.",
        },
      });
    const status = error.status || 500;
    const expose =
      status < 500 ||
      (status === 503 &&
        [
          "GOOGLE_NO_CONFIGURADO",
          "TELEFONO_NO_CONFIGURADO",
          "SMS_NO_DISPONIBLE",
          "CORREO_NO_CONFIGURADO",
          "CORREO_NO_DISPONIBLE",
        ].includes(error.codigo));
    if (status >= 500) console.error("Error interno en", req.method, req.path); // No bodies, secrets or tokens.
    res.status(status).json({
      error: {
        codigo: expose ? error.codigo : "ERROR_INTERNO",
        mensaje: expose
          ? error.message
          : "No pudimos completar la operación. Inténtalo nuevamente.",
        ...(error.campos ? { campos: error.campos } : {}),
      },
    });
  });
  return app;
}
module.exports = { createApp };
