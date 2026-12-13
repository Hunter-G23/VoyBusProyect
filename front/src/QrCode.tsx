import React, { useMemo } from 'react';
import { View } from 'react-native';
import QRCode from 'qrcode';

/** Texto que codifica el QR de vinculación (RF43). */
export const qrPayload = (code: string) => `voybus:vincular:${code}`;
/** Acepta el QR escaneado o el código escrito a mano. */
export const codeFromQr = (text: string) => text.trim().replace(/^voybus:vincular:/i, '');

// QR dibujado con Views: sin SVG ni dependencias nativas. Fondo blanco fijo porque los lectores necesitan contraste real.
export function QrCode({ value, size = 220, label }: { value: string; size?: number; label: string }) {
  const rows = useMemo(() => {
    const { modules } = QRCode.create(value, { errorCorrectionLevel: 'M' });
    return Array.from({ length: modules.size }, (_, y) => Array.from({ length: modules.size }, (_, x) => !!modules.get(x, y)));
  }, [value]);
  const quiet = 4;
  const cell = Math.floor(size / (rows.length + quiet * 2));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}
      style={{ backgroundColor: '#FFFFFF', padding: cell * quiet, alignSelf: 'center', borderRadius: 12 }}>
      {rows.map((row, y) => (
        <View key={y} style={{ flexDirection: 'row' }}>
          {row.map((dark, x) => <View key={x} style={{ width: cell, height: cell, backgroundColor: dark ? '#000000' : '#FFFFFF' }} />)}
        </View>
      ))}
    </View>
  );
}
