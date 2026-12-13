import React, { useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Button, Notice, SkeletonRows } from './ui';
import { useFadeSlideEntrance } from './motion';
import { useTheme } from './theme';
import { useLanguage } from './i18n';
import './i18n/trip';

/** Lector de QR del pasajero. Sin permiso o sin cámara explica el motivo; el campo manual del padre sigue disponible. */
export function QrScanner({ onScan, onClose }: { onScan: (text: string) => void; onClose: () => void }) {
  const theme = useTheme(); const { t } = useLanguage();
  const [permission, requestPermission] = useCameraPermissions();
  const [failed, setFailed] = useState(false);
  const done = useRef(false); // la cámara dispara varias lecturas del mismo QR: solo se entrega la primera
  const asked = useRef(false);
  useEffect(() => {
    if (!permission || permission.granted || !permission.canAskAgain || asked.current) return;
    asked.current = true;
    void requestPermission().catch(() => setFailed(true));
  }, [permission]);
  const camera = permission?.granted && !failed;
  // Sin escala: la vista previa nativa de la cámara no siempre sigue la escala del padre.
  const cameraEntrance = useFadeSlideEntrance(camera ? 'camera' : null, 8);
  return <View style={{ gap: 12 }}>
    {!permission && <SkeletonRows count={1} />}
    {permission && !permission.granted && <>
      <Notice kind="info" message={t(permission.canAskAgain ? 'trip.scanPermission' : 'trip.scanDenied')} />
      {permission.canAskAgain && <Button title={t('trip.scanAllow')} onPress={() => void requestPermission().catch(() => setFailed(true))} />}
    </>}
    {camera && <Animated.View style={[{ height: 280, borderRadius: 12, overflow: 'hidden', backgroundColor: theme.plate }, cameraEntrance]}>
      <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        accessibilityLabel={t('trip.scanCamera')} onMountError={() => setFailed(true)}
        onBarcodeScanned={({ data }) => { if (done.current) return; done.current = true; onScan(data); }} />
    </Animated.View>}
    {failed && <Notice message={t('trip.scanNoCamera')} />}
    <Button title={t('trip.scanClose')} secondary onPress={onClose} />
  </View>;
}
