import React, { useEffect, useRef, useState } from 'react';
import { Animated, Keyboard, Text, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { api, ApiError, useIdempotentPost } from './api';
import { storage } from './storage';
import { useResource } from './useResource';
import type { Attempt, CurrentTrip, Request, Stop, User } from './types';
import { Button, Empty, Field, Icon, SkeletonRows, Notice, Steps, useStyles } from './ui';
import { focusRing, ScalePressable, ScrollReveal, StepTransition, useFadeSlideEntrance, type PressState } from './motion';
import { useTheme } from './theme';
import { useLanguage } from './i18n';
import './i18n/trip';
import { notify, useNotificationPreferences } from './notify';
import { useUserLocation } from './useUserLocation';
import type { UserLocation } from './mapTypes';
import { useConfirm, usePulse } from './confirm';
import { QrScanner } from './QrScanner';
import { useShortcut } from './shortcuts';
import { codeFromQr } from './QrCode';
import { PassengerComunicados } from './Comunicados';

type NearbyVehicle = { servicio_id: number; vehiculo: string; linea: string; distancia_m: number };

export function Trip({ user, onLogin }: { user: User | null; onLogin: () => void }) {
  const styles = useStyles(); const { t } = useLanguage(); const theme = useTheme();
  if (!user) return <View style={styles.page}>
    <Text accessibilityRole="header" style={styles.title}>{t('trip.welcome')}</Text>
    <Text style={styles.subtitle}>{t('trip.intro')}</Text>
    <View style={styles.panel}><Icon name="bus-outline" size={40} color={theme.action} />
      <Text style={styles.section}>{t('trip.account')}</Text><Text style={styles.body}>{t('trip.accountHelp')}</Text>
      <Button title={t('trip.login')} onPress={onLogin} />
    </View>
  </View>;
  if (user.rol !== 'pasajero') return <View style={styles.page}><Empty title={t('trip.passenger')} text={t('trip.passengerHelp')} /></View>;
  return <PassengerTrip key={user.id} user={user} />;
}
function PassengerTrip({ user }: { user: User }) {
  const styles = useStyles(); const theme = useTheme(); const { t, language } = useLanguage();
  const confirm = useConfirm();
  const notifications = useNotificationPreferences();
  const current = useResource<CurrentTrip>('/viaje/actual');
  const [code, setCode] = useState(''); const [action, setAction] = useState(''); const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [scanning, setScanning] = useState(false);
  const successPulse = usePulse(success);
  const [proximity, setProximity] = useState(false);
  const [nearby, setNearby] = useState<{ location: UserLocation; vehicles: NearbyVehicle[] } | null>(null);
  const [nearbyVehicle, setNearbyVehicle] = useState<NearbyVehicle | null>(null);
  const location = useUserLocation();
  const locating = proximity && location.status === 'locating';
  const busy = !!action || locating;
  const post = useIdempotentPost();
  const [selected, setSelected] = useState<number | null>(null); const [attempt, setAttempt] = useState<Attempt | null>(null); const [ready, setReady] = useState(false);
  const lock = useRef(false); const storageKey = `voybus-attempt-${user.id}`;
  const link = current.data?.vinculo;
  const stops = useResource<{ paraderos: Stop[] }>(link ? `/red/recorridos/${link.recorrido_id}/paraderos` : null);
  const initialReceipt = current.data?.solicitud;
  const [receiptId, setReceiptId] = useState<number | null>(null);
  const [savedReceipt, setSavedReceipt] = useState<Request | null>(null);
  const receipt = useResource<{ solicitud: Request }>(receiptId ? `/viaje/solicitudes/${receiptId}` : null, true);
  const fetchedReceipt = receipt.data?.solicitud;
  const request = !link ? null : fetchedReceipt?.id === receiptId &&
    (!savedReceipt || fetchedReceipt.actualizada_en >= savedReceipt.actualizada_en)
    ? fetchedReceipt : savedReceipt ?? initialReceipt;
  useShortcut('scanQr', () => { if (!link) { setError(''); setScanning(true); } });
  const hasActive = !!request && ['pendiente', 'reconocida'].includes(request.estado);
  const receiptPulse = usePulse(request?.estado === 'cancelada' ? request.id : null);
  const previous = useRef<{ id: number; state: string } | null>(null);
  useEffect(() => {
    if (!request) return;
    if (previous.current?.id === request.id && previous.current.state !== request.estado && notifications.preferences.solicitud) {
      void notify(t('trip.notification'), t(`trip.state.${request.estado}`)).catch(reason => setError((reason as Error).message));
    }
    previous.current = { id: request.id, state: request.estado };
  }, [request?.id, request?.estado, notifications.preferences.solicitud]);
  useEffect(() => { if (initialReceipt) setReceiptId(initialReceipt.id); }, [initialReceipt?.id]);
  useEffect(() => {
    if (attempt && request?.clave_idempotencia === attempt.clave_idempotencia) {
      storage.remove(storageKey).then(() => setAttempt(null)).catch(() => setError(t('trip.clearError')));
    }
  }, [attempt, request?.clave_idempotencia, storageKey]);
  useEffect(() => {
    let active = true;
    storage.get(storageKey).then(value => {
      if (!active) return;
      if (value) {
        try { const data = JSON.parse(value) as Attempt;
          if (typeof data.clave_idempotencia !== 'string' || !Number.isInteger(data.destino_id)) throw new Error('invalid attempt');
          setAttempt(data); setSelected(data.destino_id);
        } catch { setError(t('trip.invalidAttempt')); }
      }
      setReady(true);
    }).catch(() => { if (active) { setReady(true); setError(t('trip.restoreError')); } });
    return () => { active = false; };
  }, [storageKey]);
  async function perform(name: string, work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setAction(name); setError(''); setSuccess('');
    try { await work(); }
    catch (reason) { setError((reason as Error).message); }
    finally { setAction(''); lock.current = false; }
  }
  function linkVehicle(value = code) {
    Keyboard.dismiss();
    return perform('link', async () => {
      await post('/viaje/vincular', { codigo_vehiculo: value });
      setProximity(false); setNearby(null); setNearbyVehicle(null);
      await current.reload(true);
    });
  }
  function onScan(text: string) {
    setScanning(false);
    const scanned = codeFromQr(text);
    if (!/^[\w-]{2,40}$/.test(scanned)) { setError(t('trip.scanInvalid')); return; }
    setCode(scanned);
    void linkVehicle(scanned);
  }
  function findNearby() {
    Keyboard.dismiss(); setError(''); setNearby(null); setNearbyVehicle(null); setProximity(true);
    location.locate((found) => void perform('nearby', async () => {
      const { latitud, longitud, precision_m } = found;
      try {
        const result = await api<{ vehiculos: NearbyVehicle[] }>(`/viaje/cercanas?lat=${latitud}&lon=${longitud}&precision=${precision_m ?? ''}`);
        setNearby({ location: found, vehicles: result.vehiculos });
      } catch (reason) {
        if (reason instanceof ApiError && reason.status === 422) { setError(t('trip.locationPrecision')); return; }
        throw reason;
      }
    }), false);
  }
  async function linkNearby() {
    if (!nearbyVehicle || !nearby) return;
    if (!await confirm({
      title: t('trip.boardNearby'), message: t('trip.confirmNearbyHelp'), confirmLabel: t('common.confirm'),
      details: [{ label: t('trip.link'), before: t('trip.noLinkedVehicle'),
        after: t('trip.vehicle', { code: nearbyVehicle.vehiculo, line: nearbyVehicle.linea }) }],
    })) return;
    return perform('nearbyLink', async () => {
      try {
        await post('/viaje/vincular-cercania', { servicio_id: nearbyVehicle.servicio_id, ...nearby.location });
      } catch (reason) {
        if (reason instanceof ApiError && reason.status === 422) {
          setNearby(null); setNearbyVehicle(null); setError(t('trip.vehicleTooFar')); return;
        }
        throw reason;
      }
      setProximity(false); setNearby(null); setNearbyVehicle(null);
      await current.reload(true);
      setSuccess(t('trip.linkedSuccess'));
    });
  }
  async function cancelRequest() {
    if (request?.estado !== 'pendiente') return;
    if (!await confirm({
      title: t('trip.cancel'), message: t('trip.cancelConfirmHelp'), confirmLabel: t('trip.cancelConfirm'),
      cancelLabel: t('trip.keepRequest'), tone: 'danger',
      details: [{ label: t('trip.destination', { name: request.paradero, code: request.paradero_codigo }),
        before: t('trip.state.pendiente'), after: t('trip.state.cancelada') }],
    })) return;
    return perform('cancel', async () => {
      try {
        const result = await post<{ solicitud: Request }>(`/viaje/solicitudes/${request.id}/cancelar`, {});
        setSavedReceipt(result.solicitud); setReceiptId(result.solicitud.id);
        setSelected(null);
      } catch (reason) {
        if (reason instanceof ApiError && reason.status === 409) {
          await receipt.reload(true); setError(t('trip.cancelConflict')); return;
        }
        throw reason;
      }
      await receipt.reload(true);
    });
  }
  async function leave() {
    if (!link) return;
    if (hasActive) { setError(t(request?.estado === 'pendiente' ? 'trip.leaveBlocked' : 'trip.leaveAcknowledged')); return; }
    if (!await confirm({
      title: t('trip.leave'), message: t('trip.leaveConfirmHelp'), confirmLabel: t('trip.leaveConfirm'), cancelLabel: t('trip.keepTrip'),
      details: [{ label: t('trip.link'), before: t('trip.vehicle', { code: link.codigo_vinculacion, line: link.linea }),
        after: t('trip.noLinkedVehicle') }],
    })) return;
    return perform('leave', async () => {
      try { await post('/viaje/desvincular', {}, link.id); }
      catch (reason) {
        if (reason instanceof ApiError && reason.code === 'SOLICITUD_ACTIVA') {
          await current.reload(true); await receipt.reload(true);
          setError(t('trip.leaveConflict')); return;
        }
        throw reason;
      }
      setSavedReceipt(null); setReceiptId(null); setSelected(null); setCode('');
      current.replace({ vinculo: null, solicitud: null });
      setSuccess(t('trip.leftSuccess'));
    });
  }
  async function send() {
    if (lock.current || !selected || !ready) return; lock.current = true; setAction('send'); setError('');
    try {
      const intent = attempt || { destino_id: selected, clave_idempotencia: Crypto.randomUUID() };
      await storage.set(storageKey, JSON.stringify(intent)); setAttempt(intent);
      const result = await api<{ solicitud: Request }>('/viaje/solicitudes', intent, { idempotencyKey: intent.clave_idempotencia });
      setSavedReceipt(result.solicitud); setReceiptId(result.solicitud.id); await storage.remove(storageKey); setAttempt(null); await current.reload(true);
    } catch (reason) {
      setError((reason as Error).message);
      if (reason instanceof ApiError && reason.status > 0 && reason.status < 500) {
        try { await storage.remove(storageKey); setAttempt(null); }
        catch { setError(t('trip.restoreError')); }
        await current.reload();
      }
    } finally { setAction(''); lock.current = false; }
  }
  const selectedStop = stops.data?.paraderos.find(item => item.id === selected);
  const step = request ? 2 : link ? 1 : 0;
  const receiptEntrance = useFadeSlideEntrance(request ? `${request.id}-${request.estado}` : null, 8);
  const date = request ? new Date(request.actualizada_en) : null;
  const time = date && Number.isFinite(date.getTime()) ? date.toLocaleString(language === 'es' ? 'es-CL' : 'en-GB') : t('trip.invalidTime');
  return <View style={styles.page} onStartShouldSetResponder={() => { Keyboard.dismiss(); return false; }}>
    <Text accessibilityRole="header" style={styles.title}>{t('trip.title')}</Text>
    <Text style={styles.subtitle}>{t(link ? 'trip.linkedHelp' : 'trip.board')}</Text>
    {current.loading && !current.data && !current.error && <SkeletonRows count={3} />}
    {!!current.error && <Notice message={current.error} stale={!!current.data} retry={busy ? undefined : current.reload} />}
    <StepTransition stepKey={step}><View style={{ gap: 22 }}>
      {current.data && !link && <View style={styles.panel}>
        <Icon name="bus-outline" size={30} color={theme.action} /><Text style={styles.section}>{t('trip.link')}</Text>
        <Field label={t('trip.code')} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} returnKeyType="done" onSubmitEditing={() => { Keyboard.dismiss(); if (code.trim() && !busy) void linkVehicle(); }} placeholder={t('trip.codeHint')} editable={!busy} />
        <Button title={t('trip.linkAction')} onPress={() => void linkVehicle()} busy={action === 'link'} disabled={busy || !code.trim()} />
        <Button title={t('trip.scan')} onPress={() => { setError(''); setScanning(open => !open); }} disabled={busy} secondary expanded={scanning} />
        {scanning && <QrScanner onScan={onScan} onClose={() => setScanning(false)} />}
        <Button title={t('trip.nearby')} onPress={findNearby} busy={locating || action === 'nearby'} disabled={busy} secondary />
        {proximity && ['denied', 'unavailable', 'insecure'].includes(location.status) && <Notice message={t('trip.locationError')} />}
        {nearby?.vehicles.length === 0 && <Notice kind="info" message={t('trip.noNearby')} />}
        {nearby?.vehicles.map(vehicle => <Button key={vehicle.servicio_id} secondary disabled={busy}
          title={t('trip.nearbyVehicle', { code: vehicle.vehiculo, line: vehicle.linea, distance: Math.round(vehicle.distancia_m) })}
          expanded={vehicle.servicio_id === nearbyVehicle?.servicio_id} onPress={() => setNearbyVehicle(vehicle)} />)}
        {nearbyVehicle && <Button title={t('trip.boardNearby')} onPress={() => void linkNearby()} busy={action === 'nearbyLink'} disabled={busy} />}
      </View>}
      {link && <>
        <View style={[styles.panel, { borderWidth: 2, borderColor: theme.border }]}>
          <Icon name="bus-outline" size={30} color={theme.action} /><Text style={styles.section}>{t('trip.vehicle', { code: link.codigo_vinculacion, line: link.linea })}</Text>
          <Text style={styles.body}>{link.recorrido}</Text><Text style={styles.small}>{t('trip.vehicleDetails', { direction: link.sentido, plate: link.patente })}</Text>
        </View>
        {request && <Animated.View style={[styles.panel, receiptEntrance]} accessibilityLiveRegion="polite">
          <Icon name={hasActive ? 'checkmark-circle-outline' : 'receipt-outline'} color={theme.action} />
          <Animated.Text accessibilityRole="header" aria-live="polite" style={[styles.section, receiptPulse]}>{t(`trip.state.${request.estado}`)}</Animated.Text>
          <Text style={styles.body}>{t('trip.destination', { name: request.paradero, code: request.paradero_codigo })}</Text>
          <Text style={styles.small}>{t('trip.receipt', { id: request.id, time })}</Text>
          <Text style={styles.body}>{t(request.estado === 'pendiente' ? 'trip.pendingHelp' : 'trip.stateHelp')}</Text>
          {!!receipt.error && <Notice message={receipt.error} stale retry={busy ? undefined : receipt.reload} />}
          <Button title={t('trip.refresh')} onPress={() => void receipt.reload()} busy={receipt.loading} disabled={busy} secondary />
          {request.estado === 'pendiente' && <Button title={t('trip.cancel')} onPress={() => void cancelRequest()} busy={action === 'cancel'} disabled={busy} secondary />}
          <Text style={styles.small}>{t('trip.polling')}</Text>
        </Animated.View>}
        {link.servicio_estado !== 'activo' ? <Empty title={t('trip.ended')} text={t('trip.endedHelp')} /> : !hasActive && <>
          <Text accessibilityRole="header" style={styles.section}>{t('trip.where')}</Text><Text style={styles.subtitle}>{t('trip.chooseHelp')}</Text>
          {stops.loading && !stops.data && !stops.error && <SkeletonRows count={4} />}
          {!!stops.error && <Notice message={stops.error} stale={!!stops.data} retry={busy ? undefined : stops.reload} />}
          {stops.data?.paraderos.length === 0 && <Empty title={t('trip.empty')} text={t('trip.emptyHelp')} />}
          <View accessibilityRole="radiogroup" accessibilityLabel={t('trip.where')} style={styles.list}>
            {stops.data?.paraderos.map(stop => {
              const passed = stop.posicion <= link.ultima_posicion; const checked = selected === stop.id; const disabled = passed || busy || !!attempt;
              return <ScrollReveal key={stop.id}><ScalePressable accessibilityRole="radio" accessibilityLabel={t('trip.radio', { code: stop.codigo, name: stop.nombre, passed: passed ? t('trip.passedSuffix') : '' })} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={() => setSelected(stop.id)}
                style={({ focused, pressed }: PressState) => [styles.listRow, { backgroundColor: checked || pressed ? theme.surface : theme.background, opacity: passed ? 0.55 : 1 }, focusRing(focused, theme.action)]}>
                <Icon name={passed ? 'checkmark-circle-outline' : checked ? 'radio-button-on' : 'radio-button-off'} color={passed ? theme.muted : theme.action} />
                <View style={styles.grow}><Text style={styles.label}>{stop.nombre}</Text><Text style={styles.small}>{stop.codigo} · {passed ? t('trip.passed') : t('trip.stop', { position: stop.posicion })}</Text></View>
              </ScalePressable></ScrollReveal>;
            })}
          </View>
          {attempt && <Text style={styles.body}>{t('trip.uncertain')}</Text>}
          <Button title={attempt ? t('trip.retry') : selectedStop ? t('trip.send', { name: selectedStop.nombre }) : t('trip.select')} onPress={() => void send()} busy={action === 'send'} disabled={busy || !selected || !ready || !!stops.error} />
        </>}
        <Button title={t('trip.leave')} busy={action === 'leave'} disabled={busy || !!attempt} secondary onPress={() => void leave()} />
      </>}
    </View></StepTransition>
    {!!error && <Notice message={error} />}
    {!!success && <Animated.View style={successPulse}><Notice kind="success" message={success} /></Animated.View>}
    {attempt && <Button title={t('trip.check')} onPress={() => void current.reload()} secondary busy={current.loading} disabled={busy} />}
    {/* La acción va primero; el progreso y los avisos acompañan debajo. */}
    <Steps current={step} />
    <PassengerComunicados max={1} />
  </View>;
}
