'use strict';

const fs = require('fs');
const path = require('path');

const DATA_PATH = path.join(__dirname, '..', 'backend', 'src', 'database', 'data', 'antofagasta.json');
const UMBRAL_METROS = 300;
const RADIO_TIERRA_M = 6371000;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function haversineMeters(p1, p2) {
  const [lat1, lon1] = p1;
  const [lat2, lon2] = p2;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return RADIO_TIERRA_M * c;
}

function formatCoord(p) {
  return `[${p[0].toFixed(6)}, ${p[1].toFixed(6)}]`;
}

function main() {
  const raw = fs.readFileSync(DATA_PATH, 'utf8');
  const data = JSON.parse(raw);
  const tramos = [];

  for (const rec of data.recorridos || []) {
    const shape = rec.shape || [];
    for (let i = 0; i < shape.length - 1; i++) {
      const inicio = shape[i];
      const fin = shape[i + 1];
      const largo = haversineMeters(inicio, fin);
      if (largo > UMBRAL_METROS) {
        tramos.push({
          recorrido: rec.codigo,
          linea: rec.linea,
          sentido: rec.sentido,
          indice: i,
          inicio,
          fin,
          largo,
        });
      }
    }
  }

  tramos.sort((a, b) => b.largo - a.largo);

  console.log(`Total tramos > ${UMBRAL_METROS} m: ${tramos.length}\n`);
  console.log('recorrido | linea | sentido | idx | inicio | fin | largo_m');
  console.log('--- | --- | --- | --- | --- | --- | ---');
  for (const t of tramos) {
    console.log(
      `${t.recorrido} | ${t.linea} | ${t.sentido} | ${t.indice} | ${formatCoord(t.inicio)} | ${formatCoord(t.fin)} | ${Math.round(t.largo)}`
    );
  }
}

main();
