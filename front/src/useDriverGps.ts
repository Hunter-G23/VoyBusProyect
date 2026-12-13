import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { api, ApiError } from './api';

export type GpsState = 'off' | 'starting' | 'active' | 'denied' | 'unavailable' | 'weak' | 'error';
type Fix = { latitud: number; longitud: number; precision: number | null };
const SEND_MS = 5000;
const MAX_PRECISION_M = 100; // el servidor rechaza muestras peores (PRECISION_INSUFICIENTE)

/** Envía la última posición del conductor cada 5 s mientras `enabled`. Limpia el watcher al apagar o desmontar. */
export function useDriverGps(enabled: boolean) {
  const [state, setState] = useState<GpsState>('off');
  const [sentAt, setSentAt] = useState<number | null>(null);
  useEffect(() => {
    if (!enabled) { setState('off'); setSentAt(null); return; }
    let alive = true; let fix: Fix | null = null; let sending = false; let stop = () => {};
    setState('starting');
    async function send() {
      if (!fix || sending) return;
      if (fix.precision !== null && fix.precision > MAX_PRECISION_M) { setState('weak'); return; }
      sending = true;
      try {
        await api('/conductor/servicio/posicion', fix.precision === null
          ? { latitud: fix.latitud, longitud: fix.longitud } : fix);
        if (alive) { setSentAt(Date.now()); setState('active'); }
      } catch (reason) {
        // 429: el servidor ya tiene una muestra reciente; no es un fallo.
        if (alive) setState(reason instanceof ApiError && reason.status === 429 ? 'active' : 'error');
      } finally { sending = false; }
    }
    function onFix(latitud: number, longitud: number, accuracy: number | null | undefined) {
      const first = !fix;
      fix = { latitud, longitud, precision: typeof accuracy === 'number' && Number.isFinite(accuracy) ? Math.round(accuracy) : null };
      if (first) void send();
    }
    void (async () => {
      try {
        if (Platform.OS === 'web') {
          if (!globalThis.navigator?.geolocation) { setState('unavailable'); return; }
          const id = navigator.geolocation.watchPosition(
            ({ coords }) => onFix(coords.latitude, coords.longitude, coords.accuracy),
            (reason) => { if (alive) setState(reason.code === 1 ? 'denied' : 'unavailable'); },
            { enableHighAccuracy: true },
          );
          stop = () => navigator.geolocation.clearWatch(id);
          return;
        }
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!alive) return;
        if (permission.status !== 'granted') { setState('denied'); return; }
        const watch = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 4000, distanceInterval: 0 },
          ({ coords }) => onFix(coords.latitude, coords.longitude, coords.accuracy),
        );
        if (!alive) { watch.remove(); return; }
        stop = () => watch.remove();
      } catch { if (alive) setState('unavailable'); }
    })();
    const timer = setInterval(() => void send(), SEND_MS);
    return () => { alive = false; clearInterval(timer); stop(); };
  }, [enabled]);
  return { state, sentAt };
}
