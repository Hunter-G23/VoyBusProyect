const { Router, json } = require("express");
const { authenticate, requireRole } = require("../middlewares/auth");
function photoRoutes(controller, repo, config) {
  const router = Router();
  router.put(
    "/auth/me/foto",
    authenticate(repo, config),
    json({ limit: "704kb" }),
    controller.putPhoto,
  );
  return router;
}
function routes(controller, repo, config) {
  const router = Router();
  const auth = authenticate(repo, config);
  const passenger = requireRole("pasajero");
  const driver = requireRole("conductor");
  const admin = requireRole("administrador");
  router.post("/auth/registro", controller.register);
  router.post("/auth/login", controller.login);
  router.get("/auth/proveedores", controller.providers);
  router.post("/auth/google", controller.google);
  router.post("/auth/telefono/codigo", controller.phoneCode);
  router.post("/auth/telefono/verificar", controller.phoneVerify);
  router.post("/auth/telefono/registro", controller.phoneRegister);
  // Logout clears even expired/missing sessions; only a valid session is revoked.
  const optionalSession = (req, res, next) =>
    auth(req, res, (error) => next(error?.status === 401 ? undefined : error));
  router.post("/auth/logout", optionalSession, controller.logout);
  router.get("/auth/me", auth, controller.me);
  router.patch("/auth/me", auth, controller.updateMe);
  router.delete("/auth/me", auth, passenger, controller.deleteAccount);
  router.post("/auth/me/google", auth, controller.linkGoogle);
  router.delete("/auth/me/google", auth, controller.unlinkGoogle);
  router.post("/auth/me/telefono", auth, controller.linkPhone);
  router.delete("/auth/me/telefono", auth, controller.unlinkPhone);
  router.post("/auth/me/correo/codigo", auth, controller.emailCode);
  router.post("/auth/me/correo", auth, controller.changeEmail);
  router.post("/auth/me/cerrar-sesiones", auth, controller.closeSessions);
  router.get("/auth/me/datos", auth, controller.exportData);
  router.post("/auth/contrasena", auth, controller.password);
  router.get("/auth/me/foto", auth, controller.photo);
  router.delete("/auth/me/foto", auth, controller.deletePhoto);
  router.patch("/auth/me/preferencias", auth, controller.preferences);
  router.get("/favoritos", auth, passenger, controller.favorites);
  router.post("/favoritos", auth, passenger, controller.createFavorite);
  router.delete("/favoritos/:id", auth, passenger, controller.deleteFavorite);
  router.get("/viaje/historial", auth, passenger, controller.history);
  router.delete("/viaje/historial", auth, passenger, controller.deleteHistory);
  router.post("/reportes", optionalSession, controller.createReport);
  router.get("/admin/reportes", auth, admin, controller.reports);
  router.patch("/admin/reportes/:id", auth, admin, controller.updateReport);
  router.patch(
    "/admin/lineas/:id/estado",
    auth,
    requireRole("administrador"),
    controller.lineState,
  );
  router.get(
    "/admin/lineas/eventos",
    auth,
    requireRole("administrador"),
    controller.lineEvents,
  );
  router.get("/admin/usuarios", auth, admin, controller.adminUsers);
  router.post("/admin/conductores", auth, admin, controller.adminCreateDriver);
  router.patch("/admin/usuarios/:id", auth, admin, controller.adminUpdateUser);
  router.get("/admin/vehiculos", auth, admin, controller.adminVehicles);
  router.post("/admin/vehiculos", auth, admin, controller.adminSaveVehicle);
  router.patch(
    "/admin/vehiculos/:id",
    auth,
    admin,
    controller.adminSaveVehicle,
  );
  router.get("/admin/lineas", auth, admin, controller.adminLines);
  router.post("/admin/lineas", auth, admin, controller.adminSaveLine);
  router.patch("/admin/lineas/:id", auth, admin, controller.adminSaveLine);
  router.get("/admin/recorridos", auth, admin, controller.adminRoutes);
  router.post("/admin/recorridos", auth, admin, controller.adminSaveRoute);
  router.patch("/admin/recorridos/:id", auth, admin, controller.adminSaveRoute);
  router.get("/admin/paraderos", auth, admin, controller.adminStops);
  router.post("/admin/paraderos", auth, admin, controller.adminSaveStop);
  router.patch("/admin/paraderos/:id", auth, admin, controller.adminSaveStop);
  router.get(
    "/admin/recorridos/:id/paraderos",
    auth,
    admin,
    controller.adminRouteStops,
  );
  router.put(
    "/admin/recorridos/:id/paraderos",
    auth,
    admin,
    controller.adminReplaceRouteStops,
  );
  router.get("/admin/turnos", auth, admin, controller.adminShifts);
  router.post("/admin/turnos", auth, admin, controller.adminCreateShift);
  router.patch("/admin/turnos/:id", auth, admin, controller.adminUpdateShift);
  router.get("/admin/monitoreo", auth, admin, controller.monitoring);
  router.get("/admin/incidencias", auth, admin, controller.adminIncidents);
  router.patch(
    "/admin/incidencias/:id",
    auth,
    admin,
    controller.adminResolveIncident,
  );
  router.get("/admin/comunicados", auth, admin, controller.adminNotices);
  router.post("/admin/comunicados", auth, admin, controller.adminCreateNotice);
  router.patch(
    "/admin/comunicados/:id",
    auth,
    admin,
    controller.adminUpdateNotice,
  );
  router.get("/comunicados", optionalSession, controller.notices);
  router.get("/red/lineas", controller.lines);
  router.get("/red/lineas/:id/recorridos", controller.routes);
  router.get("/red/recorridos/:id/paraderos", controller.stops);
  router.get("/red/vehiculos", controller.vehicles);
  router.get("/red/mapa", controller.map);
  router.get("/red/paraderos/:id/llegadas", controller.arrivals);
  router.get("/viaje/actual", auth, passenger, controller.current);
  router.get("/viaje/cercanas", auth, passenger, controller.nearby);
  router.post("/viaje/vincular", auth, passenger, controller.link);
  router.post(
    "/viaje/vincular-cercania",
    auth,
    passenger,
    controller.linkNearby,
  );
  router.post("/viaje/desvincular", auth, passenger, controller.unlink);
  router.post("/viaje/avisos", auth, passenger, controller.createNotice);
  router.get("/viaje/avisos/actual", auth, passenger, controller.currentNotice);
  router.delete(
    "/viaje/avisos/actual",
    auth,
    passenger,
    controller.cancelNotice,
  );
  router.post("/viaje/solicitudes", auth, passenger, controller.createRequest);
  router.get("/viaje/solicitudes/:id", auth, passenger, controller.request);
  router.post(
    "/viaje/solicitudes/:id/cancelar",
    auth,
    passenger,
    controller.cancelRequest,
  );
  router.get("/conductor/opciones", auth, driver, controller.serviceOptions);
  router.post("/conductor/servicio", auth, driver, controller.startService);
  router.post(
    "/conductor/servicio/cerrar",
    auth,
    driver,
    controller.closeService,
  );
  router.post(
    "/conductor/servicio/avance",
    auth,
    driver,
    controller.advanceService,
  );
  router.patch(
    "/conductor/solicitudes/:id",
    auth,
    driver,
    controller.updateRequest,
  );
  router.get("/conductor/servicio/solicitudes", auth, driver, controller.inbox);
  router.get("/conductor/turnos", auth, driver, controller.driverShifts);
  router.post(
    "/conductor/servicio/posicion",
    auth,
    driver,
    controller.driverPosition,
  );
  router.put(
    "/conductor/vehiculo/estado",
    auth,
    driver,
    controller.driverVehicleState,
  );
  router.get(
    "/conductor/incidencias",
    auth,
    driver,
    controller.driverIncidents,
  );
  return router;
}
module.exports = { routes, photoRoutes };
