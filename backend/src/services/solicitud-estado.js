function setRequestState(db, id, actor, previous, state, date) {
  db.prepare(
    "UPDATE solicitud_parada SET estado=?,actualizada_en=? WHERE id=?",
  ).run(state, date, id);
  db.prepare(
    "INSERT INTO evento_solicitud(solicitud_id,actor_id,estado_anterior,estado_nuevo,fecha) VALUES(?,?,?,?,?)",
  ).run(id, actor, previous, state, date);
}

module.exports = { setRequestState };
