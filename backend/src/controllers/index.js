const { sessionCookieOptions } = require("../services/session");

const asyncAction = (action) => async (req, res, next) => {
  try {
    await action(req, res);
  } catch (error) {
    next(error);
  }
};
function controllers(services, config) {
  const cookieOptions = sessionCookieOptions(config);
  function replaceRenewedSession(res) {
    if (res.hasHeader("X-Session-Token")) {
      res.removeHeader("X-Session-Token");
      res.removeHeader("Set-Cookie");
    }
  }
  function respondSession(res, data, status = 200) {
    if (data.token)
      res.cookie("voybus_session", data.token, {
        ...cookieOptions,
        maxAge: data.expira_en * 1000,
      });
    res.status(status).json(data);
  }
  const post = (action) => (req, res) => {
    const { data, replay } = action(
      req.user.id,
      req.body,
      req.get("Idempotency-Key"),
      req.params.id,
    );
    res.status(!replay && (data.creado || data.creada) ? 201 : 200).json(data);
  };
  return {
    register: asyncAction(async (req, res) =>
      res.status(201).json({ usuario: await services.auth.register(req.body) }),
    ),
    login: asyncAction(async (req, res) => {
      respondSession(res, await services.auth.login(req.body));
    }),
    providers: (req, res) => res.json(services.auth.providers()),
    google: asyncAction(async (req, res) =>
      respondSession(res, await services.auth.google(req.body)),
    ),
    phoneCode: asyncAction(async (req, res) =>
      res.json(await services.auth.phoneCode(req.body, req.ip)),
    ),
    phoneVerify: asyncAction(async (req, res) =>
      respondSession(res, await services.auth.phoneVerify(req.body)),
    ),
    phoneRegister: (req, res) =>
      respondSession(res, services.auth.phoneRegister(req.body), 201),
    logout: (req, res) => {
      if (req.user) services.auth.logout(req.user.id);
      replaceRenewedSession(res);
      res.clearCookie("voybus_session", cookieOptions).status(204).end();
    },
    me: (req, res) => res.json({ usuario: req.user }),
    updateMe: (req, res) =>
      res.json({ usuario: services.auth.update(req.user.id, req.body) }),
    linkGoogle: asyncAction(async (req, res) =>
      res.json({
        usuario: await services.auth.linkGoogle(req.user.id, req.body),
      }),
    ),
    unlinkGoogle: (req, res) =>
      res.json({ usuario: services.auth.unlinkGoogle(req.user.id) }),
    linkPhone: asyncAction(async (req, res) =>
      res.json({
        usuario: await services.auth.linkPhone(req.user.id, req.body),
      }),
    ),
    unlinkPhone: (req, res) =>
      res.json({ usuario: services.auth.unlinkPhone(req.user.id) }),
    emailCode: asyncAction(async (req, res) =>
      res.json(await services.auth.emailCode(req.user.id, req.body, req.ip)),
    ),
    changeEmail: (req, res) =>
      res.json({ usuario: services.auth.changeEmail(req.user.id, req.body) }),
    closeSessions: (req, res) => {
      const data = services.auth.closeSessions(req.user.id);
      replaceRenewedSession(res);
      respondSession(res, data);
    },
    deleteAccount: asyncAction(async (req, res) => {
      await services.auth.deleteAccount(req.user.id, req.body || {});
      replaceRenewedSession(res);
      res.clearCookie("voybus_session", cookieOptions).status(204).end();
    }),
    exportData: (req, res) => {
      const usuario = req.user;
      res.set(
        "Access-Control-Expose-Headers",
        "X-Session-Token, Content-Disposition",
      );
      res.attachment("voybus-mis-datos.json").json({
        usuario,
        metodos: {
          google: usuario.google,
          telefono: usuario.telefono,
          contrasena: Boolean(usuario.correo && usuario.tiene_contrasena),
        },
        preferencias: {
          idioma: usuario.idioma,
          notificaciones: usuario.notificaciones,
        },
        favoritos: services.favoritos.list(usuario.id),
        historial: services.viaje.history(usuario.id, true),
      });
    },
    password: asyncAction(async (req, res) => {
      const data = await services.auth.password(req.user.id, req.body);
      replaceRenewedSession(res);
      respondSession(res, data);
    }),
    photo: (req, res) => {
      const photo = services.auth.photo(req.user.id);
      res
        .set({
          "Content-Type": photo.tipo,
          "Cache-Control": "private, no-store",
        })
        .send(Buffer.from(photo.datos));
    },
    putPhoto: (req, res) =>
      res.json({
        usuario: services.auth.putPhoto(req.user.id, req.body || {}),
      }),
    deletePhoto: (req, res) => {
      services.auth.deletePhoto(req.user.id);
      res.status(204).end();
    },
    preferences: (req, res) =>
      res.json({ usuario: services.auth.preferences(req.user.id, req.body) }),
    favorites: (req, res) =>
      res.json({ favoritos: services.favoritos.list(req.user.id) }),
    createFavorite: (req, res) => {
      const data = services.favoritos.create(req.user.id, req.body);
      res.status(data.creado ? 201 : 200).json(data);
    },
    deleteFavorite: (req, res) => {
      services.favoritos.remove(req.user.id, req.params.id);
      res.status(204).end();
    },
    history: (req, res) => res.json(services.viaje.history(req.user.id)),
    deleteHistory: (req, res) =>
      res.json(services.viaje.deleteHistory(req.user.id)),
    createReport: (req, res) =>
      res.status(201).json({
        reporte: services.reportes.create(req.user?.id, req.ip, req.body),
      }),
    reports: (req, res) =>
      res.json({ reportes: services.reportes.list(req.query.estado) }),
    updateReport: (req, res) =>
      res.json({
        reporte: services.reportes.update(req.params.id, req.body.estado),
      }),
    lineState: (req, res) =>
      res.json({
        linea: services.admin.state(req.user.id, req.params.id, req.body),
      }),
    lineEvents: (req, res) =>
      res.json({ eventos: services.admin.events(req.query.linea_id) }),
    adminUsers: (req, res) => res.json(services.admin.users(req.query)),
    adminCreateDriver: asyncAction(async (req, res) => {
      const usuario = await services.admin.createDriver(req.user.id, req.body);
      res.status(201).json({ usuario });
    }),
    adminUpdateUser: (req, res) =>
      res.json({
        usuario: services.admin.updateUser(
          req.user.id,
          req.params.id,
          req.body,
        ),
      }),
    adminVehicles: (req, res) =>
      res.json({ vehiculos: services.admin.vehicles() }),
    adminSaveVehicle: (req, res) =>
      res.status(req.params.id ? 200 : 201).json({
        vehiculo: services.admin.saveVehicle(req.body, req.params.id),
      }),
    adminLines: (req, res) => res.json({ lineas: services.admin.lines() }),
    adminSaveLine: (req, res) =>
      res.status(req.params.id ? 200 : 201).json({
        linea: services.admin.saveLine(req.body, req.params.id),
      }),
    adminRoutes: (req, res) =>
      res.json({ recorridos: services.admin.routes(req.query.linea_id) }),
    adminSaveRoute: (req, res) =>
      res.status(req.params.id ? 200 : 201).json({
        recorrido: services.admin.saveRoute(req.body, req.params.id),
      }),
    adminStops: (req, res) => res.json({ paraderos: services.admin.stops() }),
    adminSaveStop: (req, res) =>
      res.status(req.params.id ? 200 : 201).json({
        paradero: services.admin.saveStop(req.body, req.params.id),
      }),
    adminRouteStops: (req, res) =>
      res.json({ paraderos: services.admin.routeStops(req.params.id) }),
    adminReplaceRouteStops: (req, res) =>
      res.json({
        paraderos: services.admin.replaceRouteStops(req.params.id, req.body),
      }),
    adminShifts: (req, res) => res.json(services.turnos.list(req.query)),
    adminCreateShift: (req, res) =>
      res
        .status(201)
        .json({ turno: services.turnos.create(req.user.id, req.body) }),
    adminUpdateShift: (req, res) =>
      res.json({ turno: services.turnos.update(req.params.id, req.body) }),
    monitoring: (req, res) => res.json(services.operacion.monitoring()),
    adminIncidents: (req, res) =>
      res.json(services.operacion.incidents(req.query)),
    adminResolveIncident: (req, res) =>
      res.json({
        incidencia: services.operacion.resolveIncident(
          req.user.id,
          req.params.id,
          req.body,
        ),
      }),
    adminNotices: (req, res) => res.json(services.operacion.adminNotices()),
    adminCreateNotice: (req, res) =>
      res.status(201).json({
        comunicado: services.operacion.createNotice(req.user.id, req.body),
      }),
    adminUpdateNotice: (req, res) =>
      res.json({
        comunicado: services.operacion.updateNotice(req.params.id, req.body),
      }),
    notices: (req, res) =>
      res.json(services.operacion.notices(req.user, req.query)),
    driverShifts: (req, res) => res.json(services.turnos.forDriver(req.user.id)),
    driverPosition: (req, res) => {
      services.operacion.addPosition(req.user.id, req.body);
      res.status(204).end();
    },
    driverVehicleState: (req, res) =>
      res.json(services.operacion.setVehicleState(req.user.id, req.body)),
    driverIncidents: (req, res) =>
      res.json(services.operacion.driverIncidents(req.user.id)),
    lines: (req, res) =>
      res.json({ lineas: services.red.lines(req.query.todas === "1") }),
    routes: (req, res) => res.json(services.red.routes(req.params.id)),
    stops: (req, res) => res.json(services.red.stops(req.params.id)),
    vehicles: (req, res) => res.json(services.red.vehicles()),
    map: (req, res) =>
      res.type("application/json; charset=utf-8").send(services.red.mapJson()),
    arrivals: (req, res) => res.json(services.red.arrivals(req.params.id)),
    current: (req, res) => res.json(services.viaje.current(req.user.id)),
    link: post(services.viaje.link),
    createRequest: post(services.viaje.createRequest),
    cancelRequest: post(services.viaje.cancelRequest),
    unlink: post(services.viaje.unlink),
    nearby: (req, res) => res.json(services.viaje.nearby(req.query)),
    linkNearby: post(services.viaje.linkNearby),
    createNotice: post(services.viaje.createNotice),
    currentNotice: (req, res) => res.json(services.viaje.currentNotice(req.user.id)),
    cancelNotice: (req, res) => {
      services.viaje.cancelNotice(req.user.id);
      res.status(204).end();
    },
    request: (req, res) =>
      res.json({
        solicitud: services.viaje.getRequest(req.user.id, req.params.id),
      }),
    inbox: (req, res) =>
      res.json(services.conductor.inbox(req.user.id, req.query.servicio_id)),
    serviceOptions: (req, res) => res.json(services.conductor.options()),
    startService: post(services.conductor.startService),
    closeService: post(services.conductor.closeService),
    advanceService: post(services.conductor.advanceService),
    updateRequest: (req, res) =>
      res.json(
        services.conductor.updateRequest(req.user.id, req.params.id, req.body),
      ),
  };
}
module.exports = { controllers };
