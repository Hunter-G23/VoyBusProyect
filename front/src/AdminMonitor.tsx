import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Platform, Text, View } from 'react-native';
import { resolveIncidencia } from './adminApi';
import { useConfirm, usePulse } from './confirm';
import { useListEntrance } from './motion';
import { useLanguage } from './i18n';
import './i18n/admin';
import type { EstadoOperativo, Incidencia, Monitoreo, ServicioMonitor, Turno } from './types';
import { useTheme } from './theme';
import { Button, Empty, Notice, SkeletonRows, lineColors, useStyles } from './ui';
import { useResource } from './useResource';

const REFRESH_MS = 10000;

/** Línea con la franja de su color GTFS; el texto usa el tema para mantener el contraste. */
export function LineTag({ code, color }: { code: string; color: string | null }) {
  const theme = useTheme();
  const bar = color && /^#[0-9a-f]{6}$/i.test(color) ? color : lineColors[code.replace(/(?:N|Y\d+)$/, '')]?.background ?? theme.ink;
  return (
    <View style={{ minWidth: 56, minHeight: 40, borderLeftWidth: 4, borderLeftColor: bar, justifyContent: 'center', paddingLeft: 9 }}>
      <Text style={{ fontFamily: theme.fonts.heading, fontSize: 26, lineHeight: 30, color: theme.ink, fontWeight: theme.fonts.heading ? undefined : '700' }}>{code}</Text>
    </View>
  );
}

export function EstadoBadge({ estado }: { estado: EstadoOperativo }) {
  const { t } = useLanguage();
  const theme = useTheme();
  const tone = estado === 'operativo'
    ? { bg: theme.activeSurface, fg: theme.activeInk }
    : estado === 'con_falla' ? { bg: theme.temporarySurface, fg: theme.temporaryInk } : { bg: theme.inactiveSurface, fg: theme.error };
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: tone.bg, alignSelf: 'flex-start' }}>
      <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 13, color: tone.fg }}>{t(`admin.estado.${estado}`)}</Text>
    </View>
  );
}

export const clock = (iso: string, language: string) => {
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) ? date.toLocaleTimeString(language === 'es' ? 'es-CL' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) : '--:--';
};

/** «actualizado hace N s»: su propio reloj evita redibujar toda la pantalla cada segundo. */
function Ago({ since }: { since: Date | null }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!since) return null;
  return <Text style={styles.small}>{t('admin.monitor.updated', { seconds: Math.max(0, Math.floor((now - since.getTime()) / 1000)) })}</Text>;
}

function Tile({ label, value, style }: { label: string; value: number; style: object }) {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <Animated.View accessible accessibilityLabel={`${label}: ${value}`}
      style={[styles.panel, { flexGrow: 1, flexBasis: 140, minWidth: 140, gap: 2, borderWidth: 1, borderColor: theme.edge }, style]}>
      <Text style={{ fontFamily: theme.fonts.bold, fontSize: 30, lineHeight: 36, color: theme.ink }}>{value}</Text>
      <Text style={styles.small}>{label}</Text>
    </Animated.View>
  );
}

function ServiceCard({ service }: { service: ServicioMonitor }) {
  const { t, language } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  const position = service.posicion;
  const ageMin = position ? Math.max(0, Math.round((Date.now() - new Date(position.medida_en).getTime()) / 60000)) : 0;
  const signal = !position
    ? t('admin.monitor.noSignal')
    : service.posicion_fresca
      ? t('admin.monitor.positionFresh', { time: clock(position.medida_en, language), origin: t(`admin.monitor.origin.${position.origen}`) })
      : t('admin.monitor.positionStale', { minutes: ageMin, origin: t(`admin.monitor.origin.${position.origen}`) });
  return (
    <View testID={`admin-service-${service.id}`} style={[styles.panel, { borderWidth: 1, borderColor: theme.edge, gap: 8 }]}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={[styles.row, styles.grow]}>
          <LineTag code={service.linea.codigo} color={service.linea.color} />
          <View style={styles.grow}>
            <Text style={styles.label}>{service.recorrido.nombre}</Text>
            <Text style={styles.small}>{service.recorrido.sentido}</Text>
          </View>
        </View>
        <EstadoBadge estado={service.vehiculo.estado_operativo} />
      </View>
      <Text style={styles.body}>{t('admin.monitor.driverVehicle', { driver: service.conductor.nombre, plate: service.vehiculo.patente })}</Text>
      <Text style={[styles.small, !position || !service.posicion_fresca ? { color: theme.error } : null]}>{signal}</Text>
      <Text style={styles.small}>{t('admin.monitor.load', { passengers: service.pasajeros, requests: service.solicitudes_activas })}</Text>
    </View>
  );
}

function DelayedShift({ turno }: { turno: Turno }) {
  const { t, language } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  return (
    <View accessibilityRole="alert" style={{ padding: 12, borderRadius: 8, backgroundColor: theme.temporarySurface, gap: 2 }}>
      <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 16, color: theme.temporaryInk }}>
        {t('admin.monitor.delayedLine', { driver: turno.conductor.nombre, plate: turno.vehiculo.patente, line: turno.recorrido.linea })}
      </Text>
      <Text style={[styles.small, { color: theme.temporaryInk }]}>{t('admin.monitor.delayedSince', { time: clock(turno.inicio, language) })}</Text>
    </View>
  );
}

function IncidentCard({ incidencia, busy, disabled, onResolve }: {
  incidencia: Incidencia; busy: boolean; disabled: boolean; onResolve: () => void;
}) {
  const { t, language } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  const type = t(`admin.monitor.tipo.${incidencia.tipo}`);
  return (
    <View testID={`admin-incident-${incidencia.id}`} style={[styles.panel, { borderWidth: 1, borderColor: theme.edge, gap: 6 }]}>
      <Text style={styles.label}>{t('admin.monitor.incidentTitle', { type, plate: incidencia.vehiculo.patente })}</Text>
      <Text style={styles.small}>
        {t('admin.monitor.incidentMeta', {
          severity: t(`admin.monitor.gravedad.${incidencia.gravedad}`), driver: incidencia.conductor.nombre, time: clock(incidencia.creada_en, language),
        })}
      </Text>
      {!!incidencia.descripcion && <Text style={styles.body}>{incidencia.descripcion}</Text>}
      <Button secondary title={t('admin.monitor.resolve')}
        accessibilityLabel={t('admin.monitor.resolveLabel', { type, plate: incidencia.vehiculo.patente })}
        busy={busy} disabled={disabled} onPress={onResolve} />
    </View>
  );
}

export function AdminMonitor() {
  const { t } = useLanguage();
  const styles = useStyles();
  const confirm = useConfirm();
  const monitor = useResource<Monitoreo>('/admin/monitoreo');
  const [working, setWorking] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const lock = useRef(false);
  const reload = useRef(monitor.reload);
  reload.current = monitor.reload;

  // useResource sondea cada 5 s si se le pide; el tablero necesita 10 s y solo con la pantalla visible.
  useEffect(() => {
    const visible = () => AppState.currentState === 'active' && (Platform.OS !== 'web' || document.visibilityState === 'visible');
    const timer = setInterval(() => { if (visible()) void reload.current(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  async function resolve(incidencia: Incidencia) {
    if (lock.current) return;
    lock.current = true;
    setWorking(incidencia.id);
    setError('');
    setBanner('');
    try {
      const ok = await confirm({
        title: t('admin.monitor.confirmResolveTitle'),
        message: t('admin.monitor.confirmResolve', { plate: incidencia.vehiculo.patente }),
        details: [{ label: t('admin.statusLabel'), before: t('admin.monitor.open'), after: t('admin.monitor.resolved') }],
        confirmLabel: t('common.confirm'),
      });
      if (!ok) return;
      await resolveIncidencia(incidencia.id);
      setBanner(t('admin.monitor.resolvedDone', { plate: incidencia.vehiculo.patente }));
      await monitor.reload(true);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      lock.current = false;
      setWorking(null);
    }
  }

  const data = monitor.data;
  const summary = data?.resumen;
  const tiles = useListEntrance('monitor-summary', summary ? 6 : 0);
  const tile = (index: number) => tiles(Math.min(index, 5)); // los 8 cuadros comparten los 6 valores del escalonado
  const services = useListEntrance('monitor-services', data?.servicios.length ?? 0);
  const incidents = useListEntrance('monitor-incidents', data?.incidencias.length ?? 0);
  const pulse = usePulse(banner);
  return (
    <View style={{ gap: 16 }}>
      <Text accessibilityRole="header" style={styles.title}>{t('admin.monitor.title')}</Text>
      <Text style={styles.subtitle}>{t('admin.monitor.intro')}</Text>
      <Ago since={monitor.updated} />
      {monitor.loading && !data && !monitor.error && <SkeletonRows count={4} />}
      {!!monitor.error && <Notice message={monitor.error} stale={!!data} retry={monitor.reload} />}
      {!!banner && <Animated.View style={pulse}><Notice kind="success" message={banner} /></Animated.View>}
      {!!error && <Notice message={error} />}

      {summary && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Tile style={tile(0)} label={t('admin.monitor.sum.services')} value={summary.servicios_activos} />
          <Tile style={tile(1)} label={t('admin.monitor.sum.operational')} value={summary.vehiculos_operativos} />
          <Tile style={tile(2)} label={t('admin.monitor.sum.faulty')} value={summary.vehiculos_con_falla} />
          <Tile style={tile(3)} label={t('admin.monitor.sum.out')} value={summary.vehiculos_fuera_de_servicio} />
          <Tile style={tile(4)} label={t('admin.monitor.sum.incidents')} value={summary.incidencias_abiertas} />
          <Tile style={tile(5)} label={t('admin.monitor.sum.requests')} value={summary.solicitudes_activas} />
          <Tile style={tile(6)} label={t('admin.monitor.sum.shiftsToday')} value={summary.turnos_hoy} />
          <Tile style={tile(7)} label={t('admin.monitor.sum.shiftsPending')} value={summary.turnos_sin_iniciar} />
        </View>
      )}

      {data && data.turnos_atrasados.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={styles.section}>{t('admin.monitor.delayedTitle')}</Text>
          {data.turnos_atrasados.map((turno) => <DelayedShift key={turno.id} turno={turno} />)}
        </View>
      )}

      {data && (
        <View style={{ gap: 10 }}>
          <Text accessibilityRole="header" style={styles.section}>{t('admin.monitor.servicesTitle')}</Text>
          {data.servicios.length === 0
            ? <Empty title={t('admin.monitor.noServices')} text={t('admin.monitor.noServicesHelp')} />
            : data.servicios.map((service, index) => <Animated.View key={service.id} style={services(index)}><ServiceCard service={service} /></Animated.View>)}
        </View>
      )}

      {data && (
        <View style={{ gap: 10 }}>
          <Text accessibilityRole="header" style={styles.section}>{t('admin.monitor.incidentsTitle')}</Text>
          {data.incidencias.length === 0
            ? <Empty title={t('admin.monitor.noIncidents')} text={t('admin.monitor.noIncidentsHelp')} />
            : data.incidencias.map((incidencia, index) => (
              <Animated.View key={incidencia.id} style={incidents(index)}>
                <IncidentCard incidencia={incidencia} busy={working === incidencia.id}
                  disabled={working !== null && working !== incidencia.id} onResolve={() => void resolve(incidencia)} />
              </Animated.View>
            ))}
        </View>
      )}
    </View>
  );
}
