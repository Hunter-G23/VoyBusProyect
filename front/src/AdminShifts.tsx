import React, { useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { ApiError } from './api';
import {
  addDays,
  createTurno,
  dateText,
  isFlagActive,
  parseLocal,
  timeText,
  updateTurno,
  type AdminLine,
  type AdminRoute,
  type AdminUser,
  type AdminVehicle,
  type TurnoInput,
} from './adminApi';
import { clock, LineTag } from './AdminMonitor';
import { useConfirm, usePulse } from './confirm';
import { useLanguage } from './i18n';
import './i18n/admin';
import { focusRing, ScalePressable, useFadeSlideEntrance, useListEntrance, type PressState } from './motion';
import { useTheme } from './theme';
import type { Turno, TurnoEstado } from './types';
import { Button, Empty, Field, Icon, Notice, Segmented, SkeletonRows, useStyles } from './ui';
import { useResource } from './useResource';

type Option = { id: number; label: string; hint?: string; disabled?: boolean };
type Translate = ReturnType<typeof useLanguage>['t'];

/** Lista de opciones excluyentes (radio) con soporte para deshabilitar opciones; objetivos de 48 px. */
function Picker({ label, options, value, onChange, error, disabled }: {
  label: string; options: Option[]; value: number | null; onChange: (id: number) => void; error?: string; disabled?: boolean;
}) {
  const theme = useTheme();
  const styles = useStyles();
  return (
    <View style={{ gap: 7 }}>
      <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 16, color: theme.ink }}>{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 6 }}>
        {options.map((option) => {
          const checked = option.id === value;
          const off = disabled || option.disabled;
          return (
            <ScalePressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.hint ? `${option.label}, ${option.hint}` : option.label}
              accessibilityState={{ checked, disabled: !!off }} disabled={off} onPress={() => onChange(option.id)}
              style={({ focused }: PressState) => [{
                minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: checked ? 2 : 1,
                borderColor: checked ? theme.action : theme.border, backgroundColor: checked ? theme.surface : theme.paper,
                flexDirection: 'row', alignItems: 'center', gap: 10, opacity: off ? 0.55 : 1,
              }, focusRing(focused, theme.action)]}>
              <Icon name={checked ? 'radio-button-on' : 'radio-button-off'} size={20} />
              <Text style={[styles.body, { flex: 1, minWidth: 0 }]}>{option.label}</Text>
              {!!option.hint && <Text style={styles.small}>{option.hint}</Text>}
            </ScalePressable>
          );
        })}
      </View>
      {!!error && <Text accessibilityRole="alert" style={{ color: theme.error, fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 20 }}>{error}</Text>}
    </View>
  );
}

function serverError(reason: unknown, t: Translate): { message: string; fields: Record<string, string> } {
  if (!(reason instanceof ApiError)) return { message: (reason as Error).message, fields: {} };
  const known: Record<string, string> = {
    TURNO_SOLAPADO: 'admin.shifts.overlap',
    TURNO_NO_EDITABLE: 'admin.shifts.notEditable',
    VEHICULO_FUERA_DE_SERVICIO: 'admin.shifts.vehicleOut',
  };
  return { message: reason.code && known[reason.code] ? t(known[reason.code]!) : reason.message, fields: reason.fields };
}

function TurnoForm({ turno, defaultDate, onSaved, onCancel }: {
  turno: Turno | null; defaultDate: string; onSaved: (date: string) => void; onCancel: () => void;
}) {
  const { t } = useLanguage();
  const styles = useStyles();
  const drivers = useResource<{ usuarios: AdminUser[] }>('/admin/usuarios?rol=conductor&activo=1&limite=100');
  const vehicles = useResource<{ vehiculos: AdminVehicle[] }>('/admin/vehiculos');
  const routes = useResource<{ recorridos: AdminRoute[] }>('/admin/recorridos');
  const lines = useResource<{ lineas: AdminLine[] }>('/admin/lineas');
  const start = turno ? new Date(turno.inicio) : null;
  const end = turno ? new Date(turno.fin) : null;
  const [driverId, setDriverId] = useState<number | null>(turno?.conductor.id ?? null);
  const [vehicleId, setVehicleId] = useState<number | null>(turno?.vehiculo.id ?? null);
  const [routeId, setRouteId] = useState<number | null>(turno?.recorrido.id ?? null);
  const [date, setDate] = useState(start ? dateText(start) : defaultDate);
  const [from, setFrom] = useState(start ? timeText(start) : '08:00');
  const [to, setTo] = useState(end ? timeText(end) : '16:00');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const entrance = useFadeSlideEntrance(`turno-form-${turno?.id ?? 'new'}`, 8);

  const loading =!drivers.data || !vehicles.data || !routes.data || !lines.data;
  const failed = drivers.error || vehicles.error || routes.error || lines.error;
  const codes = new Map((lines.data?.lineas ?? []).map((line) => [line.id, line.codigo]));
  const driverOptions: Option[] = (drivers.data?.usuarios ?? []).filter((user) => isFlagActive(user.activo))
    .map((user) => ({ id: user.id, label: user.nombre }));
  const vehicleOptions: Option[] = (vehicles.data?.vehiculos ?? []).filter((v) => isFlagActive(v.activo) || v.id === vehicleId)
    .map((v) => {
      const out = v.estado_operativo === 'fuera_de_servicio';
      return { id: v.id, label: v.patente, disabled: out, hint: out ? t('admin.estado.fuera_de_servicio') : v.estado_operativo === 'con_falla' ? t('admin.estado.con_falla') : undefined };
    });
  const routeOptions: Option[] = (routes.data?.recorridos ?? []).filter((r) => isFlagActive(r.activo) || r.id === routeId)
    .map((r) => ({ id: r.id, label: `${codes.get(r.linea_id ?? -1) ?? '?'} · ${r.nombre}`, hint: r.sentido }));

  async function submit() {
    if (lock.current) return;
    const next: Record<string, string> = {};
    if (driverId === null) next.conductor_id = t('admin.shifts.pickDriver');
    if (vehicleId === null) next.vehiculo_id = t('admin.shifts.pickVehicle');
    if (routeId === null) next.recorrido_id = t('admin.shifts.pickRoute');
    const startDate = parseLocal(date, from);
    const endDate = parseLocal(date, to);
    if (!parseLocal(date)) next.fecha = t('admin.shifts.dateInvalid');
    if (!startDate && parseLocal(date)) next.inicio = t('admin.shifts.timeInvalid');
    if (!endDate && parseLocal(date)) next.fin = t('admin.shifts.timeInvalid');
    if (startDate && endDate) {
      if (endDate <= startDate) next.fin = t('admin.shifts.endAfterStart');
      else if (endDate.getTime() - startDate.getTime() > 12 * 3600000) next.fin = t('admin.shifts.tooLong');
    }
    setFields(next);
    setError('');
    if (Object.keys(next).length || !startDate || !endDate) return;
    const body: TurnoInput = {
      conductor_id: driverId!, vehiculo_id: vehicleId!, recorrido_id: routeId!,
      inicio: startDate.toISOString(), fin: endDate.toISOString(),
    };
    lock.current = true;
    setBusy(true);
    try {
      if (turno) await updateTurno(turno.id, body);
      else await createTurno(body);
      onSaved(date);
    } catch (reason) {
      const parsed = serverError(reason, t);
      setFields(parsed.fields);
      setError(parsed.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <Animated.View style={[styles.panel, entrance]}>
      <Text accessibilityRole="header" style={styles.section}>{t(turno ? 'admin.shifts.editTitle' : 'admin.shifts.newTitle')}</Text>
      {loading && !failed && <SkeletonRows count={3} />}
      {!!failed && <Notice message={failed} retry={() => { void drivers.reload(); void vehicles.reload(); void routes.reload(); void lines.reload(); }} />}
      {!loading && (
        <>
          <Picker label={t('admin.shifts.driver')} options={driverOptions} value={driverId} onChange={setDriverId} error={fields.conductor_id} disabled={busy} />
          <Picker label={t('admin.shifts.vehicle')} options={vehicleOptions} value={vehicleId} onChange={setVehicleId} error={fields.vehiculo_id} disabled={busy} />
          <Picker label={t('admin.shifts.route')} options={routeOptions} value={routeId} onChange={setRouteId} error={fields.recorrido_id} disabled={busy} />
          <Field label={t('admin.shifts.date')} placeholder="AAAA-MM-DD" value={date} onChangeText={setDate} error={fields.fecha}
            editable={!busy} autoCapitalize="none" keyboardType="numbers-and-punctuation" />
          <View style={styles.row}>
            <Button secondary title={t('admin.shifts.today')} disabled={busy} onPress={() => setDate(dateText(new Date()))} style={styles.grow} />
            <Button secondary title={t('admin.shifts.tomorrow')} disabled={busy} onPress={() => setDate(dateText(addDays(new Date(), 1)))} style={styles.grow} />
          </View>
          <Field label={t('admin.shifts.startTime')} placeholder="HH:MM" value={from} onChangeText={setFrom} error={fields.inicio}
            editable={!busy} autoCapitalize="none" keyboardType="numbers-and-punctuation" />
          <Field label={t('admin.shifts.endTime')} placeholder="HH:MM" value={to} onChangeText={setTo} error={fields.fin}
            editable={!busy} autoCapitalize="none" keyboardType="numbers-and-punctuation" />
          {!!error && <Notice message={error} />}
          <View style={styles.row}>
            <Button title={t(turno ? 'admin.saveChanges' : 'admin.shifts.assign')} busy={busy} onPress={() => void submit()} style={styles.grow} />
            <Button secondary title={t('common.cancel')} disabled={busy} onPress={onCancel} />
          </View>
        </>
      )}
    </Animated.View>
  );
}

function ShiftBadge({ estado }: { estado: TurnoEstado }) {
  const { t } = useLanguage();
  const theme = useTheme();
  const tone = estado === 'en_curso' ? { bg: theme.activeSurface, fg: theme.activeInk }
    : estado === 'cancelado' ? { bg: theme.inactiveSurface, fg: theme.error }
      : estado === 'programado' ? { bg: theme.temporarySurface, fg: theme.temporaryInk } : { bg: theme.surface, fg: theme.muted };
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: tone.bg, alignSelf: 'flex-start' }}>
      <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 13, color: tone.fg }}>{t(`admin.shifts.estado.${estado}`)}</Text>
    </View>
  );
}

function ShiftRow({ turno, disabled, onEdit, onCancel }: { turno: Turno; disabled: boolean; onEdit: () => void; onCancel: () => void }) {
  const { t, language } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  return (
    <View testID={`admin-turno-${turno.id}`} style={[styles.panel, { borderWidth: 1, borderColor: theme.edge, gap: 8 }]}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={[styles.row, styles.grow]}>
          <LineTag code={turno.recorrido.linea} color={turno.recorrido.color} />
          <View style={styles.grow}>
            <Text style={styles.label}>{turno.recorrido.nombre}</Text>
            <Text style={styles.small}>{turno.recorrido.sentido}</Text>
          </View>
        </View>
        <ShiftBadge estado={turno.estado} />
      </View>
      <Text style={styles.body}>{t('admin.monitor.driverVehicle', { driver: turno.conductor.nombre, plate: turno.vehiculo.patente })}</Text>
      <Text style={styles.small}>{t('admin.shifts.schedule', { from: clock(turno.inicio, language), to: clock(turno.fin, language) })}</Text>
      {turno.estado === 'programado' && (
        <View style={styles.row}>
          <Button secondary title={t('admin.edit')} accessibilityLabel={t('admin.shifts.editLabel', { driver: turno.conductor.nombre })}
            disabled={disabled} onPress={onEdit} style={styles.grow} />
          <Button secondary title={t('admin.shifts.cancelShift')} accessibilityLabel={t('admin.shifts.cancelLabel', { driver: turno.conductor.nombre })}
            disabled={disabled} onPress={onCancel} style={styles.grow} />
        </View>
      )}
    </View>
  );
}

export function AdminShifts() {
  const { t } = useLanguage();
  const styles = useStyles();
  const confirm = useConfirm();
  const today = dateText(new Date());
  const tomorrow = dateText(addDays(new Date(), 1));
  const [dayText, setDayText] = useState(today);
  const [day, setDay] = useState(today);
  const [form, setForm] = useState<{ turno: Turno | null } | null>(null);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const from = parseLocal(day) ?? new Date();
  const path = `/admin/turnos?desde=${encodeURIComponent(from.toISOString())}&hasta=${encodeURIComponent(addDays(from, 1).toISOString())}`;
  const shifts = useResource<{ turnos: Turno[] }>(path);

  function pickDay(value: string) {
    setDayText(value);
    if (parseLocal(value)) setDay(value);
  }

  async function cancel(turno: Turno) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setBanner('');
    try {
      const ok = await confirm({
        title: t('admin.shifts.confirmCancelTitle'),
        message: t('admin.shifts.confirmCancel', { driver: turno.conductor.nombre, plate: turno.vehiculo.patente }),
        details: [{ label: t('admin.statusLabel'), before: t('admin.shifts.estado.programado'), after: t('admin.shifts.estado.cancelado') }],
        confirmLabel: t('common.confirm'),
        tone: 'danger',
      });
      if (!ok) return;
      await updateTurno(turno.id, { estado: 'cancelado' });
      setBanner(t('admin.shifts.cancelled'));
      await shifts.reload(true);
    } catch (reason) {
      setError(serverError(reason, t).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const list = shifts.data?.turnos ?? [];
  // Clave tomada de los datos y no de `day`: al cambiar de día los datos viejos siguen un render y gastarían la entrada.
  const entrance = useListEntrance(`admin-shifts-${list[0] ? dateText(new Date(list[0].inicio)) : ''}`, list.length);
  const pulse = usePulse(banner);
  return (
    <View style={{ gap: 16 }}>
      <Text accessibilityRole="header" style={styles.title}>{t('admin.shifts.title')}</Text>
      <Text style={styles.subtitle}>{t('admin.shifts.intro')}</Text>

      {!form && (
        <Button title={t('admin.shifts.new')} onPress={() => { setForm({ turno: null }); setBanner(''); setError(''); }} />
      )}
      {form && (
        <TurnoForm key={form.turno?.id ?? 'new'} turno={form.turno} defaultDate={day}
          onCancel={() => setForm(null)}
          onSaved={(date) => {
            setForm(null);
            setBanner(t(form.turno ? 'admin.shifts.updated' : 'admin.shifts.created'));
            pickDay(date);
            void shifts.reload(true);
          }} />
      )}

      {!!banner && <Animated.View style={pulse}><Notice kind="success" message={banner} /></Animated.View>}
      {!!error && <Notice message={error} />}

      <Field label={t('admin.shifts.day')} placeholder="AAAA-MM-DD" value={dayText} onChangeText={pickDay}
        error={parseLocal(dayText) ? undefined : t('admin.shifts.dateInvalid')} autoCapitalize="none" keyboardType="numbers-and-punctuation" />
      <Segmented<'today' | 'tomorrow' | 'other'> label={t('admin.shifts.dayShortcuts')} value={day === today ? 'today' : day === tomorrow ? 'tomorrow' : 'other'}
        options={[{ value: 'today', label: t('admin.shifts.today') }, { value: 'tomorrow', label: t('admin.shifts.tomorrow') }]}
        onChange={(value) => pickDay(value === 'tomorrow' ? tomorrow : today)} />

      {shifts.loading && !shifts.data && !shifts.error && <SkeletonRows count={3} />}
      {!!shifts.error && <Notice message={shifts.error} stale={!!shifts.data} retry={shifts.reload} />}
      {shifts.data && list.length === 0 && <Empty title={t('admin.shifts.empty')} text={t('admin.shifts.emptyHelp')} />}
      {list.map((turno, index) => (
        <Animated.View key={turno.id} style={entrance(index)}>
          <ShiftRow turno={turno} disabled={busy}
            onEdit={() => { setForm({ turno }); setBanner(''); setError(''); }} onCancel={() => void cancel(turno)} />
        </Animated.View>
      ))}
    </View>
  );
}
