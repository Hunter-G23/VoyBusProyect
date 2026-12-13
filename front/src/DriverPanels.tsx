import React, { useEffect, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { apiJson } from './api';
import type { EstadoOperativo, Incidencia, IncidenciaTipo, Turno } from './types';
import { Button, Empty, Field, Icon, Notice, Segmented, useStyles } from './ui';
import { useTheme } from './theme';
import { useLanguage } from './i18n';
import { useConfirm, usePulse } from './confirm';
import { useDriverGps } from './useDriverGps';
import { focusRing, motion, ScalePressable, useFadeSlideEntrance, useListEntrance, useNativeDriver, useReducedMotion, type PressState } from './motion';
import './i18n/driver';

const states: EstadoOperativo[] = ['operativo', 'con_falla', 'fuera_de_servicio'];
const types: IncidenciaTipo[] = ['falla_mecanica', 'accidente', 'congestion', 'desvio', 'aseo', 'otro'];
const severities = ['baja', 'media', 'alta'] as const;
const EARLY_MS = 30 * 60000; // el servidor permite iniciar desde 30 min antes (TURNO_FUERA_DE_HORARIO)

function useWhen() {
  const { t, language } = useLanguage();
  const locale = language === 'es' ? 'es-CL' : 'en-GB';
  const clock = (value: string) => new Date(value).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const day = (value: string) => {
    const date = new Date(value); const today = new Date(); today.setHours(0, 0, 0, 0);
    const diff = Math.round((new Date(date).setHours(0, 0, 0, 0) - today.getTime()) / 86400000);
    return diff === 0 ? t('driver.today') : diff === 1 ? t('driver.tomorrow')
      : date.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  };
  return { clock, day };
}

/** «Mis turnos»: hoy y próximos días, con botón para iniciar el que corresponde. */
export function ShiftList({ turnos, action, disabled, onStart }: {
  turnos: Turno[]; action: string; disabled: boolean; onStart: (turno: Turno) => void;
}) {
  const styles = useStyles(); const theme = useTheme(); const { t } = useLanguage(); const { clock, day } = useWhen();
  const today = new Date().setHours(0, 0, 0, 0);
  const list = turnos.filter(turno => turno.estado !== 'cancelado' && Date.parse(turno.inicio) >= today);
  const now = Date.now();
  const entrance = useListEntrance('driver-shifts', list.length);
  return <View style={{ gap: 12 }}>
    <Text accessibilityRole="header" style={styles.section}>{t('driver.myShifts')}</Text>
    {!list.length && <Empty title={t('driver.noShifts')} text={t('driver.noShiftsHelp')} />}
    {list.map((turno, index) => {
      const route = t('driver.routeOption', { line: turno.recorrido.linea, route: turno.recorrido.nombre, direction: turno.recorrido.sentido });
      const start = Date.parse(turno.inicio); const end = Date.parse(turno.fin);
      const startable = turno.estado === 'programado' && now >= start - EARLY_MS && now <= end;
      return <Animated.View key={turno.id} testID={`driver-shift-${turno.id}`} style={[styles.panel, entrance(index)]}>
        <View style={styles.row}>
          <Icon name="calendar-outline" color={theme.action} />
          <Text style={styles.label}>{t('driver.shiftWhen', { day: day(turno.inicio), from: clock(turno.inicio), to: clock(turno.fin) })}</Text>
        </View>
        <Text style={styles.body}>{route}</Text>
        <Text style={styles.small}>{t('driver.shiftVehicle', { code: turno.vehiculo.codigo_vinculacion, plate: turno.vehiculo.patente })} · {t(`driver.shift.${turno.estado}`)}</Text>
        {turno.estado === 'programado' && (startable
          ? <Button title={t('driver.startShift')} accessibilityLabel={t('driver.startShiftFor', { route })} disabled={disabled}
              busy={action === `shift-${turno.id}`} onPress={() => onStart(turno)} />
          : <Text style={styles.small}>{now > end ? t('driver.shiftOver') : t('driver.shiftNotYet', { time: clock(new Date(start - EARLY_MS).toISOString()) })}</Text>)}
      </Animated.View>;
    })}
  </View>;
}

/** Estado operativo del vehículo (RF41): si no es operativo exige tipo y gravedad y crea una incidencia. */
export function VehicleStatePanel({ current, onSaved }: { current: EstadoOperativo; onSaved: () => void }) {
  const styles = useStyles(); const { t } = useLanguage(); const confirm = useConfirm();
  const [estado, setEstado] = useState(current);
  const [tipo, setTipo] = useState<IncidenciaTipo>('falla_mecanica');
  const [gravedad, setGravedad] = useState<(typeof severities)[number]>('media');
  const [descripcion, setDescripcion] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState('');
  useEffect(() => setEstado(current), [current]);
  const report = estado !== 'operativo';
  const reportEntrance = useFadeSlideEntrance(report ? 'report' : null, 6);
  const pulse = usePulse(message);
  async function save() {
    if (estado === 'fuera_de_servicio' && !await confirm({
      title: t('driver.confirmOutTitle'), message: t('driver.confirmOutMessage'), confirmLabel: t('driver.confirmOut'),
      cancelLabel: t('common.cancel'), tone: 'danger',
      details: [{ label: t('driver.detailVehicleState'), before: t(`driver.state.${current}`), after: t(`driver.state.${estado}`) }],
    })) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const text = descripcion.trim();
      const result = await apiJson<{ estado_operativo: EstadoOperativo; incidencia: Incidencia | null }>('/conductor/vehiculo/estado', 'PUT',
        report ? { estado_operativo: estado, tipo, gravedad, ...(text ? { descripcion: text } : {}) } : { estado_operativo: estado });
      setMessage(t(result.incidencia ? 'driver.stateSavedIncident' : 'driver.stateSaved')); setDescripcion('');
      onSaved();
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  return <View style={styles.panel}>
    <Text accessibilityRole="header" style={styles.section}>{t('driver.vehicleState')}</Text>
    <Text accessibilityLiveRegion="polite" style={styles.body}>{t('driver.vehicleStateNow', { state: t(`driver.state.${current}`) })}</Text>
    <Segmented label={t('driver.newState')} value={estado} onChange={setEstado} disabled={busy}
      options={states.map(value => ({ value, label: t(`driver.state.${value}`) }))} />
    {report && <Animated.View style={[{ gap: 12 }, reportEntrance]}>
      <Text style={styles.label}>{t('driver.incidentType')}</Text>
      <Segmented label={t('driver.incidentType')} value={tipo} onChange={setTipo} disabled={busy} compact
        options={types.map(value => ({ value, label: t(`driver.type.${value}`) }))} />
      <Text style={styles.label}>{t('driver.severity')}</Text>
      <Segmented label={t('driver.severity')} value={gravedad} onChange={setGravedad} disabled={busy} compact
        options={severities.map(value => ({ value, label: t(`driver.severity.${value}`) }))} />
      <Field label={t('driver.description')} value={descripcion} onChangeText={setDescripcion} maxLength={500} multiline editable={!busy} />
    </Animated.View>}
    {!!error && <Notice message={error} />}
    {!!message && <Animated.View style={pulse}><Notice kind="success" message={message} /></Animated.View>}
    <Button title={t('driver.saveState')} busy={busy} disabled={busy || (estado === current && !report)} onPress={() => void save()} />
  </View>;
}

export function IncidentList({ incidencias }: { incidencias: Incidencia[] }) {
  const styles = useStyles(); const theme = useTheme(); const { t } = useLanguage(); const { clock, day } = useWhen();
  const entrance = useListEntrance('driver-incidents', Math.min(incidencias.length, 5));
  return <View style={{ gap: 8 }}>
    <Text accessibilityRole="header" style={styles.section}>{t('driver.myIncidents')}</Text>
    {!incidencias.length && <Text style={styles.small}>{t('driver.noIncidents')}</Text>}
    {!!incidencias.length && <View style={styles.list}>
      {incidencias.slice(0, 5).map((item, index) => <Animated.View key={item.id} style={[styles.listRow, entrance(index)]}>
        <Icon name={item.estado === 'abierta' ? 'alert-circle-outline' : 'checkmark-circle-outline'} color={item.estado === 'abierta' ? theme.error : theme.action} />
        <View style={styles.grow}>
          <Text style={styles.label}>{t('driver.incidentRow', { type: t(`driver.type.${item.tipo}`), severity: t(`driver.severity.${item.gravedad}`) })}</Text>
          <Text style={styles.small}>{t(`driver.incident.${item.estado}`)} · {day(item.creada_en)} {clock(item.creada_en)}</Text>
          {!!item.descripcion && <Text style={styles.small}>{item.descripcion}</Text>}
        </View>
      </Animated.View>)}
    </View>}
  </View>;
}

// Interruptor dibujado con Views (el Switch web es un input de 40x20 que incumple los 48 px). Solo mueve transform/opacity.
function Toggle({ on }: { on: boolean }) {
  const theme = useTheme(); const reduced = useReducedMotion();
  const progress = React.useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    const animation = Animated.timing(progress, { toValue: on ? 1 : 0, duration: reduced ? motion.reduced : motion.fast, easing: motion.easeOut, useNativeDriver });
    animation.start();
    return () => animation.stop();
  }, [on, reduced, progress]);
  return <View pointerEvents="none" style={{ width: 52, height: 32, borderRadius: 16, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.surface, overflow: 'hidden' }}>
    <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: theme.action, opacity: progress }} />
    <Animated.View style={{ position: 'absolute', top: 3, left: 3, width: 24, height: 24, borderRadius: 12,
      backgroundColor: on ? theme.onAction : theme.ink, transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }} />
  </View>;
}

/** Interruptor «Compartir mi ubicación»: envía GPS cada 5 s mientras está encendido y el panel montado (servicio activo). */
export function GpsPanel() {
  const styles = useStyles(); const theme = useTheme(); const { t } = useLanguage();
  const [on, setOn] = useState(false);
  const { state, sentAt } = useDriverGps(on);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [on]);
  return <View style={styles.panel}>
    <ScalePressable accessibilityRole="switch" accessibilityLabel={t('driver.gpsShare')} accessibilityState={{ checked: on }} scaleTo={0.985}
      onPress={() => setOn(value => !value)}
      style={({ focused }: PressState) => [styles.row, { minHeight: 48, justifyContent: 'space-between', flexWrap: 'nowrap' }, focusRing(focused, theme.action)]}>
      <Text style={[styles.label, { flex: 1 }]}>{t('driver.gpsShare')}</Text>
      <Toggle on={on} />
    </ScalePressable>
    <Text style={styles.small}>{t('driver.gpsHelp')}</Text>
    {on && <Text accessibilityLiveRegion="polite" style={styles.body}>{t(`driver.gps.${state}`)}</Text>}
    {on && sentAt !== null && <Text style={styles.small}>{t('driver.gpsLast', { count: Math.max(0, Math.round((now - sentAt) / 1000)) })}</Text>}
  </View>;
}
