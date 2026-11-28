const jwt = require("jsonwebtoken");
const { fail } = require("../utils/errors");
const {
  sessionDuration,
  signSession,
  sessionCookieOptions,
} = require("../services/session");
function authenticate(repo, config) {
  return (req, res, next) => {
    try {
      let token;
      if (req.headers.authorization) {
        const match = /^Bearer (\S+)$/.exec(req.headers.authorization);
        if (!match) fail(401, "SESION_INVALIDA", "Vuelve a iniciar sesión.");
        token = match[1];
      } else {
        token = req.headers.cookie
          ?.split(";")
          .map((x) => x.trim())
          .find((x) => x.startsWith("voybus_session="))
          ?.slice(15);
      }
      let payload;
      try {
        payload = jwt.verify(token, config.jwtSecret, {
          algorithms: ["HS256"],
          issuer: "voybus",
          audience: "voybus-app",
        });
      } catch {
        fail(
          401,
          "SESION_INVALIDA",
          "Tu sesión venció o no es válida. Vuelve a ingresar.",
        );
      }
      const user = repo.userById(Number(payload.sub));
      if (
        !user?.activo ||
        !Number.isSafeInteger(payload.sv) ||
        payload.sv !== repo.sessionVersion(user.id)
      )
        fail(
          401,
          "SESION_INVALIDA",
          "Tu sesión venció o no es válida. Vuelve a ingresar.",
        );
      req.user = user;
      const renewalWindow =
        user.rol === "administrador" ? 55 * 60 : sessionDuration(user.rol) / 2;
      if (payload.exp - Math.floor(Date.now() / 1000) < renewalWindow) {
        const renewed = signSession(user, payload.sv, config.jwtSecret);
        res.set("X-Session-Token", renewed);
        if (!req.headers.authorization)
          res.cookie("voybus_session", renewed, {
            ...sessionCookieOptions(config),
            maxAge: sessionDuration(user.rol) * 1000,
          });
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
const requireRole = (role) => (req, res, next) => {
  if (req.user.rol !== role)
    return next(
      Object.assign(new Error("No tienes permiso para realizar esta acción."), {
        status: 403,
        codigo: "ACCESO_DENEGADO",
      }),
    );
  next();
};
module.exports = { authenticate, requireRole };
