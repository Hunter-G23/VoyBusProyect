const { createHash, randomInt, timingSafeEqual } = require("node:crypto");
const { fail } = require("../utils/errors");

const lifetime = 600;
const hour = 3600_000;

function normalizePhone(value) {
  if (typeof value !== "string") return;
  const number = value.replace(/[\s()-]/g, "");
  if (/^9\d{8}$/.test(number)) return "+56" + number;
  if (/^\+[1-9]\d{7,14}$/.test(number)) return number;
}

function phoneField(value) {
  const phone = normalizePhone(value);
  if (!phone)
    fail(400, "DATOS_INVALIDOS", "Revisa los campos indicados.", {
      telefono: "Escribe un teléfono válido.",
    });
  return phone;
}

function invalidCode() {
  fail(400, "DATOS_INVALIDOS", "Revisa los campos indicados.", {
    codigo: "El código no es válido o venció.",
  });
}

function tooManyAttempts() {
  fail(429, "DEMASIADOS_INTENTOS", "Espera antes de solicitar otro código.");
}

function hash(code) {
  return createHash("sha256").update(code).digest();
}

function verificationCodes() {
  const challenges = new Map();
  const sendsByDestination = new Map();
  const sendsByIp = new Map();
  const busy = new Set();
  let nextCleanup = 0;

  function reserveSend(destination, ip, key = destination) {
    const now = Date.now();
    if (now >= nextCleanup) {
      for (const sends of [sendsByDestination, sendsByIp])
        for (const [key, times] of sends)
          if (times.at(-1) <= now - hour) sends.delete(key);
      for (const [number, challenge] of challenges)
        if (challenge.expires <= now) challenges.delete(number);
      nextCleanup = now + 60_000;
    }
    const byDestination = (sendsByDestination.get(destination) || []).filter(
      (t) => t > now - hour,
    );
    const byIp = (sendsByIp.get(ip) || []).filter((t) => t > now - hour);
    if (
      busy.has(key) ||
      byDestination.length >= 5 ||
      byDestination.at(-1) > now - 30_000 ||
      byIp.length >= 20
    )
      tooManyAttempts();
    sendsByDestination.set(destination, [...byDestination, now]);
    sendsByIp.set(ip, [...byIp, now]);
  }

  function beginVerification(key, code) {
    const challenge = challenges.get(key);
    if (
      !challenge ||
      challenge.expires <= Date.now() ||
      challenge.attempts >= 5 ||
      busy.has(key)
    )
      invalidCode();
    challenge.attempts++;
    if (typeof code !== "string" || !/^\d{4,10}$/.test(code)) invalidCode();
    if (challenge.digest && !timingSafeEqual(hash(code), challenge.digest))
      invalidCode();
    return challenge;
  }

  function createCode(expires) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    return { code, challenge: { digest: hash(code), expires, attempts: 0 } };
  }

  return { challenges, busy, reserveSend, beginVerification, createCode };
}

function phoneService(config) {
  const { accountSid, authToken, serviceSid } = config.twilio || {};
  const twilio = accountSid && authToken && serviceSid;
  const mode = twilio ? "twilio" : config.production ? null : "dev";
  const { challenges, busy, reserveSend, beginVerification, createCode } =
    verificationCodes();

  function requireMode() {
    if (!mode)
      fail(
        503,
        "TELEFONO_NO_CONFIGURADO",
        "El inicio por teléfono no está disponible.",
      );
  }

  async function verifyRequest(path, fields) {
    try {
      const response = await fetch(
        `https://verify.twilio.com/v2/Services/${encodeURIComponent(serviceSid)}/${path}`,
        {
          method: "POST",
          headers: {
            Authorization:
              "Basic " +
              Buffer.from(`${accountSid}:${authToken}`).toString("base64"),
          },
          body: new URLSearchParams(fields),
          signal: AbortSignal.timeout(10_000),
        },
      );
      return { response, data: await response.json() };
    } catch {
      fail(503, "SMS_NO_DISPONIBLE", "El servicio de SMS no está disponible.");
    }
  }

  return {
    mode,
    requireMode,
    async send(value, ip) {
      requireMode();
      const phone = phoneField(value);
      reserveSend(phone, ip);
      const expires = Date.now() + lifetime * 1000;
      if (mode === "dev") {
        const { code, challenge } = createCode(expires);
        challenges.set(phone, challenge);
        console.log(`[VoyBus dev] código SMS para ${phone}: ${code}`);
      } else {
        busy.add(phone);
        try {
          const { response, data } = await verifyRequest("Verifications", {
            To: phone,
            Channel: "sms",
          });
          if (response.status === 429) tooManyAttempts();
          if (!response.ok || data.status !== "pending" || !data.sid)
            fail(503, "SMS_NO_DISPONIBLE", "No se pudo enviar el SMS.");
          // Twilio can resend the same verification during its lifetime.
          if (challenges.get(phone)?.sid !== data.sid)
            challenges.set(phone, { sid: data.sid, expires, attempts: 0 });
        } finally {
          busy.delete(phone);
        }
      }
      return { enviado: true, expira_en: lifetime, modo: mode };
    },
    async verify(value, code) {
      requireMode();
      const phone = phoneField(value);
      const challenge = beginVerification(phone, code);
      if (mode === "twilio") {
        busy.add(phone);
        try {
          const { response, data } = await verifyRequest("VerificationCheck", {
            VerificationSid: challenge.sid,
            Code: code,
          });
          if (response.status === 404 || data.code === 60202) {
            challenges.delete(phone);
            invalidCode();
          }
          if (response.status === 429) tooManyAttempts();
          if (!response.ok)
            fail(503, "SMS_NO_DISPONIBLE", "No se pudo verificar el SMS.");
          if (data.status !== "approved") invalidCode();
        } finally {
          busy.delete(phone);
        }
      }
      challenges.delete(phone);
      return phone;
    },
  };
}

module.exports = { normalizePhone, phoneService, verificationCodes, lifetime };
