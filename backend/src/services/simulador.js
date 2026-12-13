const { transaction } = require("../database/db");

function simuladorService(db, repo, now) {
  let paso = 0;
  let timer;

  function step() {
    const medidaEn = now().toISOString();
    // A real GPS sample in the last 30 s wins over the simulation.
    const gpsSince = new Date(now().getTime() - 30_000).toISOString();
    transaction(db, () => {
      for (const servicio of repo.activeVehicles()) {
        if (repo.hasGpsSince(servicio.servicio_id, gpsSince)) continue;
        const paraderos = repo.routeStops(servicio.recorrido_id);
        if (!paraderos.length) continue;
        // Cada tramo toma seis pasos (30 s); en los extremos se invierte el avance.
        const ultimo = paraderos.length - 1;
        const ciclo = ultimo ? (paso / 6) % (2 * ultimo) : 0;
        const avance = ciclo <= ultimo ? ciclo : 2 * ultimo - ciclo;
        const indice = Math.floor(avance);
        const origen = paraderos[indice];
        const destino = paraderos[Math.min(indice + 1, ultimo)];
        const fraccion = avance - indice;
        repo.addPosition(
          servicio.servicio_id,
          origen.latitud + (destino.latitud - origen.latitud) * fraccion,
          origen.longitud + (destino.longitud - origen.longitud) * fraccion,
          medidaEn,
          "simulacion",
        );
      }
    });
    paso += 1;
  }

  return {
    step,
    start() {
      if (!timer)
        timer = setInterval(() => {
          try {
            step();
          } catch (error) {
            console.error("Error en el simulador de posiciones:", error);
          }
        }, 5000);
    },
    stop() {
      clearInterval(timer);
      timer = undefined;
    },
  };
}

module.exports = { simuladorService };
