const fs = require("node:fs");
const path = require("node:path");
const { transaction } = require("./db");

function migrate(db) {
  db.exec("PRAGMA foreign_keys=OFF");
  try {
    migrateSchema(db);
  } finally {
    db.exec("PRAGMA foreign_keys=ON");
  }
}

function migrateSchema(db) {
  transaction(db, () => {
    const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
    db.exec(schema);
    function add(table, column, definition) {
      if (
        db
          .prepare(`PRAGMA table_info(${table})`)
          .all()
          .some((c) => c.name === column)
      )
        return false;
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      return true;
    }
    add("usuario", "sesion_version", "INTEGER NOT NULL DEFAULT 0");
    add(
      "usuario",
      "idioma",
      "TEXT NOT NULL DEFAULT 'es' CHECK(idioma IN ('es','en'))",
    );
    const columns = new Map(
      db
        .prepare("PRAGMA table_info(usuario)")
        .all()
        .map((c) => [c.name, c]),
    );
    const userTable = db
      .prepare("SELECT sql FROM sqlite_schema WHERE name='usuario'")
      .get();
    const rebuildUser =
      columns.get("correo").notnull ||
      columns.get("password_hash").notnull ||
      !columns.has("telefono") ||
      !columns.has("google_sub") ||
      !/\bAUTOINCREMENT\b/i.test(userTable.sql);
    if (rebuildUser) {
      const userSchema = schema
        .match(/CREATE TABLE IF NOT EXISTS usuario \([^;]+;/)[0]
        .replace("IF NOT EXISTS usuario", "usuario_nuevo");
      db.exec(`${userSchema}
        INSERT INTO usuario_nuevo
          (id,nombre,correo,password_hash,rol,activo,creado_en,sesion_version,idioma,telefono,google_sub,google_auto_link)
        SELECT id,nombre,correo,password_hash,rol,activo,creado_en,sesion_version,idioma,
          ${columns.has("telefono") ? "telefono" : "NULL"},
          ${columns.has("google_sub") ? "google_sub" : "NULL"},
          ${columns.has("google_auto_link") ? "google_auto_link" : "1"}
        FROM usuario;
        DROP TABLE usuario;
        ALTER TABLE usuario_nuevo RENAME TO usuario;`);
    }
    add(
      "usuario",
      "google_auto_link",
      "INTEGER NOT NULL DEFAULT 1 CHECK(google_auto_link IN (0,1))",
    );
    add("linea", "color", "TEXT");
    add("linea", "color_texto", "TEXT");
    add(
      "linea",
      "electrica",
      "INTEGER NOT NULL DEFAULT 0 CHECK(electrica IN (0,1))",
    );
    if (
      add(
        "linea",
        "estado",
        "TEXT NOT NULL DEFAULT 'activa' CHECK(estado IN ('activa','inactiva','temporal'))",
      )
    )
      db.exec(
        "UPDATE linea SET estado=CASE WHEN activa=1 THEN 'activa' ELSE 'inactiva' END",
      );
    add("linea", "fuente", "TEXT");
    if (
      add(
        "linea",
        "modo_estado",
        "TEXT NOT NULL DEFAULT 'manual' CHECK(modo_estado IN ('auto','manual'))",
      )
    )
      db.exec(
        "UPDATE linea SET modo_estado='auto' WHERE estado='activa' AND fuente LIKE 'gtfs:%'",
      );
    for (const column of ["modo_anterior", "modo_nuevo"])
      add(
        "linea_estado_evento",
        column,
        `TEXT CHECK(${column} IN ('auto','manual'))`,
      );
    if (add("recorrido", "codigo", "TEXT"))
      db.exec(
        "UPDATE recorrido SET codigo=(SELECT codigo FROM linea WHERE id=recorrido.linea_id)",
      );
    add(
      "recorrido",
      "variante",
      "INTEGER NOT NULL DEFAULT 0 CHECK(variante IN (0,1))",
    );
    const occurrences = db
      .prepare("PRAGMA table_info(recorrido_paradero)")
      .all();
    const rebuildOccurrences = !occurrences.some(
      (column) => column.name === "vigente",
    );
    if (rebuildOccurrences) {
      const occurrenceSchema = schema
        .match(/CREATE TABLE IF NOT EXISTS recorrido_paradero \([^;]+;/)[0]
        .replace(
          "IF NOT EXISTS recorrido_paradero",
          "recorrido_paradero_nuevo",
        );
      db.exec(`${occurrenceSchema}
        INSERT INTO recorrido_paradero_nuevo(id,recorrido_id,paradero_id,posicion)
        SELECT id,recorrido_id,paradero_id,posicion FROM recorrido_paradero;
        DROP TABLE recorrido_paradero;
        ALTER TABLE recorrido_paradero_nuevo RENAME TO recorrido_paradero;`);
    }
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS recorrido_paradero_posicion_vigente
      ON recorrido_paradero(recorrido_id,posicion) WHERE vigente=1`);
    if (
      (rebuildUser || rebuildOccurrences) &&
      db.prepare("PRAGMA foreign_key_check").get()
    )
      throw new Error("La migración encontró referencias inválidas.");
    // Before RF07 all persisted positions were produced by the simulator.
    if (
      add(
        "posicion_vehiculo",
        "origen",
        "TEXT NOT NULL DEFAULT 'gps' CHECK(origen IN ('simulacion','gps'))",
      )
    )
      db.exec("UPDATE posicion_vehiculo SET origen='simulacion'");
    add(
      "vehiculo",
      "estado_operativo",
      "TEXT NOT NULL DEFAULT 'operativo' CHECK(estado_operativo IN ('operativo','con_falla','fuera_de_servicio'))",
    );
    add("servicio", "turno_id", "INTEGER REFERENCES turno(id)");
    db.exec(`CREATE TRIGGER IF NOT EXISTS linea_estado_insert AFTER INSERT ON linea BEGIN
      UPDATE linea SET estado=CASE WHEN NEW.activa=0 AND NEW.estado='activa' THEN 'inactiva' ELSE NEW.estado END,
        activa=CASE WHEN NEW.activa=0 OR NEW.estado!='activa' THEN 0 ELSE 1 END WHERE id=NEW.id;
      END;
      CREATE TRIGGER IF NOT EXISTS linea_estado_update AFTER UPDATE OF estado ON linea
      WHEN NEW.activa != (NEW.estado='activa') BEGIN
        UPDATE linea SET activa=(NEW.estado='activa') WHERE id=NEW.id;
      END;
      CREATE TRIGGER IF NOT EXISTS linea_activa_update AFTER UPDATE OF activa ON linea
      WHEN NEW.activa != (NEW.estado='activa') BEGIN
        UPDATE linea SET estado=CASE WHEN NEW.activa=1 THEN 'activa' ELSE 'inactiva' END WHERE id=NEW.id;
      END;`);
  });
}
if (require.main === module) {
  const { dbPath } = require("../config/env");
  const { openDatabase } = require("./db");
  const db = openDatabase(dbPath);
  try {
    migrate(db);
    console.log("Esquema preparado.");
  } finally {
    db.close();
  }
}
module.exports = { migrate };
