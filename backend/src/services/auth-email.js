const { fail } = require("../utils/errors");
const { verificationCodes, lifetime } = require("./auth-phone");

function emailService(config) {
  const { apiKey, from } = config.resend || {};
  const mode = apiKey && from ? "resend" : config.production ? null : "dev";
  const { challenges, busy, reserveSend, beginVerification, createCode } =
    verificationCodes();

  function requireMode() {
    if (!mode)
      fail(
        503,
        "CORREO_NO_CONFIGURADO",
        "El envío de correo no está disponible.",
      );
  }

  return {
    async send(id, correo, ip) {
      requireMode();
      const key = `${id}:${correo}`;
      reserveSend(correo, ip, key);
      const { code, challenge } = createCode(Date.now() + lifetime * 1000);
      if (mode === "resend") {
        busy.add(key);
        try {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from,
              to: [correo],
              subject: "Código de verificación de VoyBus",
              text: `Tu código es ${code}. Vence en 10 minutos.`,
            }),
            signal: AbortSignal.timeout(10_000),
          });
          if (!response.ok) throw new Error("Resend rechazó el envío.");
        } catch {
          fail(503, "CORREO_NO_DISPONIBLE", "No se pudo enviar el correo.");
        } finally {
          busy.delete(key);
        }
      } else {
        console.log(`[VoyBus dev] código de correo para ${correo}: ${code}`);
      }
      challenges.set(key, challenge);
      return { enviado: true, expira_en: lifetime, modo: mode };
    },
    verify(id, correo, code) {
      requireMode();
      const key = `${id}:${correo}`;
      beginVerification(key, code);
      challenges.delete(key);
    },
  };
}

module.exports = { emailService };
