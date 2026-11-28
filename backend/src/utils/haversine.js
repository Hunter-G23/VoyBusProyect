const radians = (degrees) => (degrees * Math.PI) / 180;

function haversine(a, b) {
  const lat = radians(b.latitud - a.latitud);
  const lon = radians(b.longitud - a.longitud);
  const h =
    Math.sin(lat / 2) ** 2 +
    Math.cos(radians(a.latitud)) *
      Math.cos(radians(b.latitud)) *
      Math.sin(lon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

module.exports = { haversine };
