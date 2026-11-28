import React from 'react';
import { Animated, ScrollView, Text, View } from 'react-native';
import { useRef, useState } from 'react';
import { apiJson, useIdempotentPost } from './api';
import { useResource } from './useResource';
import type { Inbox, Route, Stop } from './types';
import { Button, Empty, Icon, SkeletonRows, Notice, useStyles } from './ui';
import { useTheme } from './theme';
import { useLanguage } from './i18n';
import { useFadeSlideEntrance, useListEntrance, ScrollReveal } from './motion';
import './i18n/driver';
type Options = {
  vehiculos: { id: number; codigo_vinculacion: string; patente: string }[];
  recorridos: (Route & { linea: string })[];
};

export function Driver() {
  const theme = useTheme(); const styles = useStyles(); const { t, language } = useLanguage();
  const inbox = useResource<Inbox>('/conductor/servicio/solicitudes', true); const service = inbox.data?.servicio;
  const options = useResource<Options>(inbox.data && !service ? '/conductor/opciones' : null);
  const routeStops = useResource<{ paraderos: Stop[] }>(service ? `/red/recorridos/${service.recorrido_id}/paraderos` : null);
  const [vehicleId, setVehicleId] = useState<number>();
  const [routeId, setRouteId] = useState<number>();
  const [confirmClose, setConfirmClose] = useState(false);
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
      setConfirmClose(false);
      if (name === 'close') { setVehicleId(undefined); setRouteId(undefined); }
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
  const count = (count: number) => t(count === 1 ? 'driver.one' : 'driver.many', { count });
  const time = (value: string | Date) => { const date = new Date(value); return Number.isFinite(date.getTime()) ? date.toLocaleTimeString(language === 'es' ? 'es-CL' : 'en-GB') : t('driver.invalidTime'); };
  return <View style={styles.page}>
    <Text accessibilityRole="header" style={styles.title}>{t('driver.title')}</Text><Text style={styles.subtitle}>{t('driver.intro')}</Text>
    {inbox.loading && !inbox.data && !inbox.error && <SkeletonRows count={3} />}
    {!!inbox.error && <Notice message={inbox.error} retry={busy ? undefined : inbox.reload} stale={!!inbox.data} />}
    {!!error && <Notice message={error} />}
    {inbox.data && <Animated.View style={[{ gap: 16 }, contentEntrance]}>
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
        {nextStop && <Button title={t('driver.advance', { name: nextStop.nombre })} disabled={busy || confirmClose || !!routeStops.error}
          busy={action === 'advance'} onPress={() => void perform('advance', () => post('/conductor/servicio/avance', { posicion: nextStop.posicion }, service.id))} />}
        {routeStops.data && !nextStop && <Text style={styles.small}>{t('driver.lastStop')}</Text>}
        {confirmClose ? <>
          <Notice kind="info" message={t('driver.closeHelp')} />
          <Button title={t('driver.confirmClose')} busy={action === 'close'} disabled={busy}
            onPress={() => void perform('close', () => post('/conductor/servicio/cerrar', {}, service.id))} />
          <Button title={t('driver.keepService')} secondary disabled={busy} onPress={() => setConfirmClose(false)} />
        </> : <Button title={t('driver.close')} secondary disabled={busy} onPress={() => { setError(''); setConfirmClose(true); }} />}
      </View>}
      {!service && <View style={{ gap: 12 }}>
        <Empty title={t('driver.noService')} text={t('driver.noServiceHelp')} />
        {!options.data && !options.error && <SkeletonRows count={2} />}
        {!!options.error && <Notice message={options.error} retry={busy ? undefined : options.reload} stale={!!options.data} />}
        {options.data && <View style={styles.panel}>
          <ServiceChoice title={t('driver.chooseVehicle')} items={vehicles} selected={vehicleId} onSelect={setVehicleId} disabled={busy} />
          <ServiceChoice title={t('driver.chooseRoute')} items={routes} selected={routeId} onSelect={setRouteId} disabled={busy} />
          <Button title={t('driver.start')} busy={action === 'start'}
            disabled={busy || !vehicles.some(item => item.id === vehicleId) || !routes.some(item => item.id === routeId)}
            onPress={() => void perform('start', () => post('/conductor/servicio', { vehiculo_id: vehicleId, recorrido_id: routeId }))} />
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
            {item.estado === 'pendiente' && <Button title={t('driver.acknowledge')} secondary disabled={busy || confirmClose} busy={action === `ack-${item.id}`}
              onPress={() => void perform(`ack-${item.id}`, () => apiJson(`/conductor/solicitudes/${item.id}`, 'PATCH', { estado: 'reconocida' }))} />}
            <Button title={t('driver.complete')} disabled={busy || confirmClose} busy={action === `done-${item.id}`}
              onPress={() => void perform(`done-${item.id}`, () => apiJson(`/conductor/solicitudes/${item.id}`, 'PATCH', { estado: 'atendida' }))} />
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
