import React from 'react';
import { Animated, ScrollView, Text, View } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import { apiJson, useIdempotentPost } from './api';
import { useResource } from './useResource';
import type { Comunicado, EstadoOperativo, Incidencia, Inbox, Route, Stop, Turno } from './types';
import { Button, Empty, Icon, SkeletonRows, Notice, useStyles } from './ui';
import { useTheme } from './theme';
import { useLanguage } from './i18n';
import { useFadeSlideEntrance, useListEntrance, ScrollReveal } from './motion';
import { useConfirm } from './confirm';
import { notify } from './notify';
import { QrCode, qrPayload } from './QrCode';
import { Comunicados } from './Comunicados';
import { GpsPanel, IncidentList, ShiftList, VehicleStatePanel } from './DriverPanels';
import './i18n/driver';
// Campos que agrega la Entrega 3 a la bandeja (contrato en .orquestar/tareas/entrega3-contrato.md).
type DriverInbox = Inbox & {
  servicio: { estado_operativo?: EstadoOperativo; turno_id?: number | null } | null; comunicados?: Comunicado[];
};
type Options = {
  vehiculos: { id: number; codigo_vinculacion: string; patente: string }[];
  recorridos: (Route & { linea: string })[];
};

export function Driver() {
  const theme = useTheme(); const styles = useStyles(); const { t, language } = useLanguage();
  const confirm = useConfirm();
  const inbox = useResource<DriverInbox>('/conductor/servicio/solicitudes', true); const service = inbox.data?.servicio;
  const options = useResource<Options>(inbox.data && !service ? '/conductor/opciones' : null);
  const routeStops = useResource<{ paraderos: Stop[] }>(service ? `/red/recorridos/${service.recorrido_id}/paraderos` : null);
  const shifts = useResource<{ turnos: Turno[] }>(inbox.data && !service ? '/conductor/turnos' : null, true);
  const incidents = useResource<{ incidencias: Incidencia[] }>(service ? '/conductor/incidencias' : null);
  const [showQr, setShowQr] = useState(false);
  const knownShifts = useRef<Set<number> | null>(null);
  const [vehicleId, setVehicleId] = useState<number>();
  const [routeId, setRouteId] = useState<number>();
  const [action, setAction] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(false);
  const post = useIdempotentPost();
  const busy = !!action;
  const vehicles = options.data?.vehiculos.map(vehicle => ({
    id: vehicle.id, label: t('driver.vehicleOption', { code: vehicle.codigo_vinculacion, plate: vehicle.patente }),
  })) ?? [];
  const routes = options.data?.recorridos.map(route => ({
    id: route.id, label: t('driver.routeOption', { line: route.linea, route: route.nombre, direction: route.sentido }),
  })) ?? [];
  const serviceStops = routeStops.data?.paraderos;
  const nextStop = serviceStops?.find(stop => stop.posicion > (service?.ultima_posicion ?? 0));
  const currentStop = serviceStops?.find(stop => stop.posicion === service?.ultima_posicion);
  async function perform(name: string, work: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true; setAction(name); setError('');
    try {
      await work();
      if (name === 'close') {
        setVehicleId(undefined);
        setRouteId(undefined);
        inbox.replace({ servicio: null, solicitudes: [], paraderos: [], avisos: [] });
      }
    } catch (reason) {
      setError((reason as Error).message);
      if (name === 'start') await options.reload(true);
    } finally {
      await inbox.reload(true); setAction(''); lock.current = false;
    }
  }
  const stopCount = inbox.data?.paraderos.length ?? 0;
  const entrance = useListEntrance('driver-inbox', stopCount + (inbox.data?.solicitudes.length ?? 0), !!service);
  const contentEntrance = useFadeSlideEntrance(service ? `service-${service.codigo_vinculacion}` : inbox.data ? 'no-service' : null, 8);
  const qrEntrance = useFadeSlideEntrance(showQr ? 'qr' : null, 8, true);
  const count = (value: number) => t(value === 1 ? 'driver.one' : 'driver.many', { count: value });
  const noticeCount = (value: number) => t(value === 1 ? 'driver.oneNotice' : 'driver.manyNotices', { count: value });
  const time = (value: string | Date) => { const date = new Date(value); return Number.isFinite(date.getTime()) ? date.toLocaleTimeString(language === 'es' ? 'es-CL' : 'en-GB') : t('driver.invalidTime'); };

  // Avisa de los turnos que aparecen respecto de la carga anterior (la primera carga solo fija la referencia).
  useEffect(() => {
    const list = shifts.data?.turnos;
    if (!list) return;
    const previous = knownShifts.current;
    knownShifts.current = new Set(list.map(turno => turno.id));
    if (!previous) return;
    for (const turno of list.filter(item => item.estado === 'programado' && !previous.has(item.id))) {
      const route = t('driver.routeOption', { line: turno.recorrido.linea, route: turno.recorrido.nombre, direction: turno.recorrido.sentido });
      void notify(t('driver.shiftNewTitle'), t('driver.shiftNewBody', { route, when: new Date(turno.inicio).toLocaleString(language === 'es' ? 'es-CL' : 'en-GB') })).catch(() => {});
    }
  }, [shifts.data]);
  useEffect(() => { if (!service) setShowQr(false); }, [service?.id]);

  async function requestStart() {
    const vehicle = vehicles.find(item => item.id === vehicleId);
    const route = routes.find(item => item.id === routeId);
    if (!vehicle || !route) return;
    const ok = await confirm({
      title: t('driver.confirmStartTitle'),
      message: t('driver.confirmStartMessage'),
      details: [
        { label: t('driver.detailVehicle'), after: vehicle.label },
        { label: t('driver.detailRoute'), after: route.label },
      ],
      confirmLabel: t('driver.confirmStart'),
      cancelLabel: t('common.cancel'),
      tone: 'default',
    });
    if (!ok) return;
    await perform('start', () => post('/conductor/servicio', { vehiculo_id: vehicleId, recorrido_id: routeId }));
  }

  function startShift(turno: Turno) {
    return perform(`shift-${turno.id}`, async () => { await post('/conductor/servicio', { turno_id: turno.id }); await shifts.reload(true); });
  }

  async function requestClose() {
    if (!service) return;
    setError('');
    const requestsText = count(inbox.data?.solicitudes.length ?? 0);
    const noticesText = noticeCount(inbox.data?.avisos?.length ?? 0);
    const ok = await confirm({
      title: t('driver.close'),
      message: t('driver.closeSummary', { code: service.codigo_vinculacion, requests: requestsText, notices: noticesText }),
      details: [
        { label: t('driver.detailService'), before: `${service.codigo_vinculacion} · ${service.linea}`, after: t('driver.statusClosed') },
        { label: t('driver.detailImpact'), after: t('driver.closeImpact', { requests: requestsText, notices: noticesText }) },
      ],
      confirmLabel: t('driver.confirmClose'),
      cancelLabel: t('driver.keepService'),
      tone: 'danger',
    });
    if (!ok) return;
    await perform('close', () => post('/conductor/servicio/cerrar', {}, service.id));
  }

  async function requestComplete(item: Inbox['solicitudes'][number]) {
    const currentStatus = t(item.estado === 'pendiente' ? 'driver.pending' : 'driver.acknowledged');
    const ok = await confirm({
      title: t('driver.confirmCompleteTitle'),
      message: t('driver.confirmCompleteMessage', { id: item.id, stop: item.paradero }),
      details: [
        { label: t('driver.detailRequest', { id: item.id }), before: currentStatus, after: t('driver.complete') },
        { label: t('driver.detailStop'), after: item.paradero },
      ],
      confirmLabel: t('driver.confirmComplete'),
      cancelLabel: t('common.cancel'),
      tone: 'default',
    });
    if (!ok) return;
    await perform(`done-${item.id}`, () => apiJson(`/conductor/solicitudes/${item.id}`, 'PATCH', { estado: 'atendida' }));
  }
  return <View style={styles.page}>
    <Text accessibilityRole="header" style={styles.title}>{t('driver.title')}</Text><Text style={styles.subtitle}>{t('driver.intro')}</Text>
    {inbox.loading && !inbox.data && !inbox.error && <SkeletonRows count={3} />}
    {!!inbox.error && <Notice message={inbox.error} retry={busy ? undefined : inbox.reload} stale={!!inbox.data} />}
    {!!error && <Notice message={error} />}
    {inbox.data && <Animated.View style={[{ gap: 16 }, contentEntrance]}>
      <Comunicados items={inbox.data.comunicados} />
      {service && <View style={[styles.panel, { borderWidth: 2, borderColor: theme.border }]}>
        <Icon name="bus-outline" color={theme.action} size={30} /><Text style={styles.section}>{service.codigo_vinculacion}</Text>
        <Text style={styles.body}>{t('driver.service', { line: service.linea, direction: service.sentido })}</Text>
        <Text style={styles.small}>{t('driver.details', { route: service.recorrido, plate: service.patente })}</Text>
        <Text accessibilityLiveRegion="polite" style={styles.body}>{t('driver.activeService')}</Text>
        <Text accessibilityLiveRegion="polite" style={styles.body}>{currentStop
          ? t('driver.currentStop', { name: currentStop.nombre })
          : t('driver.currentPosition', { position: service.ultima_posicion })}</Text>
        {!!routeStops.error && <Notice message={routeStops.error} retry={busy ? undefined : routeStops.reload} />}
        {!routeStops.data && !routeStops.error && <SkeletonRows count={1} />}
        {nextStop && <Button title={t('driver.advance', { name: nextStop.nombre })} disabled={busy || !!routeStops.error}
          busy={action === 'advance'} onPress={() => void perform('advance', () => post('/conductor/servicio/avance', { posicion: nextStop.posicion }, service.id))} />}
        {routeStops.data && !nextStop && <Text style={styles.small}>{t('driver.lastStop')}</Text>}
        <Button title={t(showQr ? 'driver.hideQr' : 'driver.showQr')} secondary expanded={showQr} onPress={() => setShowQr(open => !open)} />
        {showQr && <Animated.View style={[{ gap: 12 }, qrEntrance]}>
          <QrCode value={qrPayload(service.codigo_vinculacion)} size={260} label={t('driver.qrLabel', { code: service.codigo_vinculacion })} />
          <Text style={[styles.code, { alignSelf: 'center' }]}>{service.codigo_vinculacion}</Text>
          <Text style={styles.small}>{t('driver.qrHelp')}</Text>
        </Animated.View>}
        <Button title={t('driver.close')} secondary busy={action === 'close'} disabled={busy} onPress={() => void requestClose()} />
      </View>}
      {service && <ScrollReveal><GpsPanel /></ScrollReveal>}
      {service && <ScrollReveal><VehicleStatePanel current={service.estado_operativo ?? 'operativo'} onSaved={() => { void inbox.reload(true); void incidents.reload(true); }} /></ScrollReveal>}
      {service && <ScrollReveal><IncidentList incidencias={incidents.data?.incidencias ?? []} /></ScrollReveal>}
      {!service && <View style={{ gap: 12 }}>
        <Empty title={t('driver.noService')} text={t('driver.noServiceHelp')} />
        {!!shifts.error && <Notice message={shifts.error} retry={busy ? undefined : shifts.reload} stale={!!shifts.data} />}
        {!shifts.data && !shifts.error && <SkeletonRows count={2} />}
        {shifts.data && <ShiftList turnos={shifts.data.turnos} action={action} disabled={busy} onStart={turno => void startShift(turno)} />}
        <Text accessibilityRole="header" style={styles.section}>{t('driver.manualTitle')}</Text>
        {!options.data && !options.error && <SkeletonRows count={2} />}
        {!!options.error && <Notice message={options.error} retry={busy ? undefined : options.reload} stale={!!options.data} />}
        {options.data && <View style={styles.panel}>
          <ServiceChoice title={t('driver.chooseVehicle')} items={vehicles} selected={vehicleId} onSelect={setVehicleId} disabled={busy} />
          <ServiceChoice title={t('driver.chooseRoute')} items={routes} selected={routeId} onSelect={setRouteId} disabled={busy} />
          <Button title={t('driver.start')} busy={action === 'start'}
            disabled={busy || !vehicles.some(item => item.id === vehicleId) || !routes.some(item => item.id === routeId)}
            onPress={() => void requestStart()} />
        </View>}
      </View>}
      {service && <>
        <Text accessibilityRole="header" style={styles.section}>{t('driver.next')}</Text><Text accessibilityLiveRegion="polite" style={styles.small}>{count(inbox.data?.solicitudes.length ?? 0)}</Text>
        {!inbox.data?.paraderos.length ? <Empty title={t('driver.empty')} text={t('driver.emptyHelp')} /> : <View style={styles.list}>
          {inbox.data.paraderos.map((stop, index) => <ScrollReveal key={stop.destino_id}><Animated.View style={[styles.listRow, entrance(index)]}>
            <Icon name="location-outline" color={theme.action} /><View style={styles.grow}><Text style={styles.label}>{stop.nombre}</Text><Text style={styles.small}>{t('driver.stop', { code: stop.codigo, position: stop.posicion })}</Text><Text style={styles.body}>{count(stop.cantidad)}</Text></View>
          </Animated.View></ScrollReveal>)}
        </View>}
        {!!inbox.data?.solicitudes.length && <View style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={styles.section}>{t('driver.receipts')}</Text>
          {inbox.data.solicitudes.map((item, index) => <ScrollReveal key={item.id}><Animated.View testID={`driver-request-${item.id}`} style={[styles.panel, entrance(stopCount + index)]}>
            <Text style={styles.label}>{t('driver.request', { id: item.id })}</Text>
            <Text style={styles.body}>{item.paradero}</Text><Text style={styles.small}>{t(item.estado === 'pendiente' ? 'driver.pending' : 'driver.acknowledged')} · {time(item.creada_en)}</Text>
            {item.estado === 'pendiente' && <Button title={t('driver.acknowledge')} secondary disabled={busy} busy={action === `ack-${item.id}`}
              onPress={() => void perform(`ack-${item.id}`, () => apiJson(`/conductor/solicitudes/${item.id}`, 'PATCH', { estado: 'reconocida' }))} />}
            <Button title={t('driver.complete')} disabled={busy} busy={action === `done-${item.id}`}
              onPress={() => void requestComplete(item)} />
          </Animated.View></ScrollReveal>)}
        </View>}
        {!!inbox.data.avisos?.length && <View style={styles.list}>
          <Text accessibilityRole="header" style={styles.section}>{t('driver.waitNotices')}</Text>
          {inbox.data.avisos.map(notice => <View key={notice.id} style={styles.listRow}>
            <Icon name="location-outline" color={theme.action} />
            <View style={styles.grow}>
              <Text style={styles.label}>{notice.paradero} · {notice.paradero_codigo}</Text>
              <Text style={styles.small}>{notice.linea_id === null ? t('driver.anyLine') : t('driver.noticeLine', { line: service.linea })}</Text>
              <Text style={styles.small}>{t('driver.noticeAge', { count: Math.max(0, Math.floor((Date.now() - Date.parse(notice.creado_en)) / 60000)) })}</Text>
            </View>
          </View>)}
        </View>}
        {inbox.updated && <Text style={styles.small}>{t('driver.updated', { time: time(inbox.updated) })}</Text>}
        <Text style={styles.small}>{t('driver.polling')}</Text>
      </>}
      <Button title={t('driver.refresh')} onPress={() => { void inbox.reload(); void options.reload(); }} busy={inbox.loading} disabled={busy} secondary />
    </Animated.View>}
  </View>;
}

function ServiceChoice({ title, items, selected, onSelect, disabled }: {
  title: string; items: { id: number; label: string }[]; selected?: number;
  onSelect: (id: number) => void; disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { t } = useLanguage(); const styles = useStyles();
  const choice = items.find(item => item.id === selected);
  return <View style={{ gap: 8 }}>
    <Button title={choice ? t('driver.chosenOption', { title, choice: choice.label }) : title} secondary
      expanded={open} disabled={disabled || !items.length} onPress={() => setOpen(value => !value)} />
    {!items.length && <Text style={styles.small}>{t('driver.noOptions')}</Text>}
    {open && <ScrollView nestedScrollEnabled style={{ maxHeight: 240 }} contentContainerStyle={{ gap: 8 }}>
      {items.map(item => <Button key={item.id} title={item.label} secondary={item.id !== selected} disabled={disabled}
        onPress={() => { onSelect(item.id); setOpen(false); }} />)}
    </ScrollView>}
  </View>;
}
