const { fail } = require("./errors");

function invalid(field, message) {
  fail(400, "DATOS_INVALIDOS", "Revisa los campos indicados.", {
    [field]: message,
  });
}

function idField(value, field) {
  const ok =
    (typeof value === "number" || typeof value === "string") &&
    /^[1-9]\d*$/.test(String(value)) &&
    Number.isSafeInteger(Number(value));
  if (!ok) invalid(field, "Indica un identificador entero positivo.");
  return Number(value);
}

const isoPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
// Returns the canonical UTC form so stored dates compare as plain strings.
function isoField(value, field) {
  if (
    typeof value !== "string" ||
    !isoPattern.test(value) ||
    Number.isNaN(Date.parse(value))
  )
    invalid(
      field,
      "Indica una fecha ISO en UTC, por ejemplo 2026-11-28T12:00:00Z.",
    );
  return new Date(value).toISOString();
}

function textField(value, field, min, max) {
  if (typeof value !== "string") invalid(field, "Escribe un texto.");
  const text = value.trim();
  if (text.length < min || text.length > max)
    invalid(field, `Escribe entre ${min} y ${max} caracteres.`);
  return text;
}

function enumField(value, field, options) {
  if (!options.includes(value))
    invalid(field, `Elige uno de: ${options.join(", ")}.`);
  return value;
}

module.exports = { invalid, idField, isoField, textField, enumField };
