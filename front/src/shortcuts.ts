import { useEffect } from 'react';

/** Atajos de «mantener presionado» en la barra de pestañas (patrón 8 de navegación). */
export type Shortcut = 'scanQr' | 'locate' | 'searchStop' | 'searchLine';

// Queda pendiente hasta que la pantalla de destino lo consuma: la pestaña puede montarse después del pedido.
let pending: Shortcut | null = null;
const listeners = new Set<() => void>();

export function requestShortcut(shortcut: Shortcut) {
  pending = shortcut;
  listeners.forEach(listener => listener());
}

/** Ejecuta `run` cuando se pide `shortcut`, también si se pidió justo antes de montar la pantalla. */
export function useShortcut(shortcut: Shortcut, run: () => void) {
  useEffect(() => {
    const check = () => {
      if (pending !== shortcut) return;
      pending = null;
      run();
    };
    check();
    listeners.add(check);
    return () => { listeners.delete(check); };
  });
}
