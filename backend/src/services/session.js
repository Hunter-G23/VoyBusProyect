const jwt = require("jsonwebtoken");

function sessionDuration(role) {
  return role === "administrador" ? 3600 : 30 * 24 * 3600;
}

function signSession(user, version, secret) {
  return jwt.sign({ sv: version }, secret, {
    algorithm: "HS256",
    subject: String(user.id),
    expiresIn: sessionDuration(user.rol),
    issuer: "voybus",
    audience: "voybus-app",
  });
}

function sessionCookieOptions(config) {
  return {
    httpOnly: true,
    secure: config.production,
    sameSite: "lax",
    path: "/api",
  };
}

module.exports = { sessionDuration, signSession, sessionCookieOptions };
