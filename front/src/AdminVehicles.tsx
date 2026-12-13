import React, { useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { ApiError } from './api';
import {
  createVehicle,
  isFlagActive,
  updateVehicle,
  type AdminVehicle,
} from './adminApi';
import { useLanguage } from './i18n';
import './i18n/admin';
import { useTheme } from './theme';
import { Back, Button, Empty, Field, Notice, SkeletonRows, useStyles } from './ui';
import { useResource } from './useResource';
import { useConfirm, usePulse, useUndoToast } from './confirm';
import { useFadeSlideEntrance } from './motion';
import { EstadoBadge } from './AdminMonitor';
import { QrCode, qrPayload } from './QrCode';

function normalizeCode(value: string): string {
  return value.toUpperCase();
}

export function AdminVehicles({ onBack }: { onBack?: () => void }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const vehicles = useResource<{ vehiculos: AdminVehicle[] }>('/admin/vehiculos');

  const [showCreate, setShowCreate] = useState(false);
  const [plate, setPlate] = useState('');
  const [linkCode, setLinkCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createFields, setCreateFields] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState('');
  const lock = useRef(false);

  async function submitCreate() {
    if (lock.current) return;
    const patente = normalizeCode(plate).trim();
    const codigo_vinculacion = normalizeCode(linkCode).trim();
    if (!patente || !codigo_vinculacion) {
      setCreateError(t('admin.vehicles.requiredFields'));
      return;
    }
    lock.current = true;
    setCreating(true);
    setCreateError('');
    setCreateFields({});
    setBanner('');
    try {
      const res = await createVehicle({ patente, codigo_vinculacion });
      setPlate('');
      setLinkCode('');
      setShowCreate(false);
      setBanner(t('admin.vehicles.created', { plate: res.vehiculo?.patente ?? patente }));
      await vehicles.reload();
    } catch (reason) {
      if (reason instanceof ApiError) setCreateFields(reason.fields);
      setCreateError((reason as Error).message);
    } finally {
      lock.current = false;
      setCreating(false);
    }
  }

  const list = vehicles.data?.vehiculos ?? [];

  return (
    <View style={{ gap: 16 }}>
      {onBack && <Back onPress={onBack} />}
      <Text accessibilityRole="header" style={styles.title}>{t('admin.vehicles.title')}</Text>
      <Text style={styles.subtitle}>{t('admin.vehicles.intro')}</Text>

      <Button
        title={t('admin.vehicles.new')}
        secondary={showCreate}
        expanded={showCreate}
        disabled={creating}
        onPress={() => {
          setShowCreate((prev) => !prev);
          setCreateError('');
          setCreateFields({});
        }}
      />

      {showCreate && (
        <View style={styles.panel}>
          <Field
            label={t('admin.vehicles.plate')}
            placeholder={t('admin.vehicles.platePlaceholder')}
            value={plate}
            onChangeText={(value) => setPlate(normalizeCode(value))}
            error={createFields.patente}
            editable={!creating}
            autoCapitalize="characters"
          />
          <Field
            label={t('admin.vehicles.linkCode')}
            placeholder={t('admin.vehicles.linkCodePlaceholder')}
            value={linkCode}
            onChangeText={(value) => setLinkCode(normalizeCode(value))}
            error={createFields.codigo_vinculacion}
            editable={!creating}
            autoCapitalize="characters"
          />
          {!!createError && <Notice message={createError} />}
          <View style={styles.row}>
            <Button
              title={t('admin.vehicles.createSubmit')}
              busy={creating}
              onPress={() => void submitCreate()}
              style={styles.grow}
            />
            <Button
              title={t('common.cancel')}
              secondary
              disabled={creating}
              onPress={() => {
                setShowCreate(false);
                setCreateError('');
                setCreateFields({});
              }}
            />
          </View>
        </View>
      )}

      {!!banner && <Notice kind="success" message={banner} />}
      {vehicles.loading && !vehicles.data && !vehicles.error && <SkeletonRows count={4} />}
      {!!vehicles.error && <Notice message={vehicles.error} stale={!!vehicles.data} retry={vehicles.reload} />}
      {vehicles.data && list.length === 0 && (
        <Empty title={t('admin.vehicles.empty')} text={t('admin.vehicles.emptyHelp')} />
      )}

      {list.map((vehicle) => (
        <VehicleRow
          key={vehicle.id}
          vehicle={vehicle}
          onUpdated={async () => {
            await vehicles.reload();
          }}
        />
      ))}
    </View>
  );
}

function VehicleRow({ vehicle, onUpdated }: { vehicle: AdminVehicle; onUpdated: () => Promise<void> }) {
  const { t } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  const confirm = useConfirm();
  const { showUndo } = useUndoToast();
  const active = isFlagActive(vehicle.activo);

  const [editing, setEditing] = useState(false);
  const [plate, setPlate] = useState(vehicle.patente);
  const [linkCode, setLinkCode] = useState(vehicle.codigo_vinculacion);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const qrEntrance = useFadeSlideEntrance(qrOpen ? 'qr' : null, 8, true);
  const savedPulse = usePulse(saved);
  const lock = useRef(false);

  useEffect(() => {
    setPlate(vehicle.patente);
    setLinkCode(vehicle.codigo_vinculacion);
  }, [vehicle.patente, vehicle.codigo_vinculacion]);

  async function saveEdit() {
    if (lock.current) return;
    const patente = normalizeCode(plate).trim();
    const codigo_vinculacion = normalizeCode(linkCode).trim();
    if (!patente || !codigo_vinculacion) {
      setError(t('admin.vehicles.requiredFields'));
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    setFields({});
    setSaved(false);
    try {
      await updateVehicle(vehicle.id, { patente, codigo_vinculacion });
      setEditing(false);
      setSaved(true);
      await onUpdated();
    } catch (reason) {
      if (reason instanceof ApiError) setFields(reason.fields);
      setError((reason as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function toggleActive() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const ok = await confirm({
        title: t(active ? 'admin.vehicles.confirmDeactivateTitle' : 'admin.vehicles.confirmActivateTitle'),
        message: t(active ? 'admin.vehicles.confirmDeactivate' : 'admin.vehicles.confirmActivate', { plate: vehicle.patente }),
        details: [{
          label: t('admin.statusLabel'),
          before: t(active ? 'admin.statusActive' : 'admin.statusInactive'),
          after: t(active ? 'admin.statusInactive' : 'admin.statusActive'),
        }],
        confirmLabel: t('common.confirm'),
        tone: active ? 'danger' : 'default',
      });
      if (!ok) return;
      await updateVehicle(vehicle.id, { activo: !active });
      setSaved(true);
      await onUpdated();
      if (active) {
        showUndo({
          message: t('admin.vehicles.deactivatedUndo', { plate: vehicle.patente }),
          onUndo: async () => {
            await updateVehicle(vehicle.id, { activo: true });
            await onUpdated();
          },
        });
      }
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <View testID={`admin-vehicle-${vehicle.id}`} style={[styles.panel, { borderWidth: 1, borderColor: theme.edge }]}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={styles.grow}>
          <Text style={styles.label}>{vehicle.patente}</Text>
          <Text style={styles.small}>{t('admin.vehicles.codeLabel', { code: vehicle.codigo_vinculacion })}</Text>
          {vehicle.incidencias_abiertas !== undefined && (
            <Text style={styles.small}>{t('admin.vehicles.openIncidents', { count: vehicle.incidencias_abiertas })}</Text>
          )}
        </View>
        <View
          style={{
            paddingHorizontal: 8,
            paddingVertical: 4,
            borderRadius: 6,
            backgroundColor: active ? theme.activeSurface : theme.inactiveSurface,
          }}
        >
          <Text
            style={{
              fontFamily: theme.fonts.semibold,
              fontSize: 13,
              color: active ? theme.activeInk : theme.error,
            }}
          >
            {active ? t('admin.statusActive') : t('admin.statusInactive')}
          </Text>
        </View>
      </View>

      {vehicle.estado_operativo && <EstadoBadge estado={vehicle.estado_operativo} />}
      {!!error && <Notice message={error} />}
      {saved && <Animated.View style={savedPulse}><Notice kind="success" message={t('admin.vehicles.updated')} /></Animated.View>}

      {editing ? (
        <View style={{ gap: 10 }}>
          <Field
            label={t('admin.vehicles.plate')}
            value={plate}
            onChangeText={(value) => setPlate(normalizeCode(value))}
            error={fields.patente}
            editable={!busy}
            autoCapitalize="characters"
          />
          <Field
            label={t('admin.vehicles.linkCode')}
            value={linkCode}
            onChangeText={(value) => setLinkCode(normalizeCode(value))}
            error={fields.codigo_vinculacion}
            editable={!busy}
            autoCapitalize="characters"
          />
          <View style={styles.row}>
            <Button title={t('admin.saveChanges')} busy={busy} onPress={() => void saveEdit()} style={styles.grow} />
            <Button
              title={t('common.cancel')}
              secondary
              disabled={busy}
              onPress={() => {
                setEditing(false);
                setPlate(vehicle.patente);
                setLinkCode(vehicle.codigo_vinculacion);
                setError('');
                setFields({});
              }}
            />
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          <Button
            title={t('admin.edit')}
            secondary
            disabled={busy}
            onPress={() => {
              setEditing(true);
              setError('');
              setSaved(false);
            }}
            style={styles.grow}
          />
          <Button
            title={active ? t('admin.deactivate') : t('admin.activate')}
            secondary
            disabled={busy}
            onPress={() => void toggleActive()}
            style={styles.grow}
          />
        </View>
      )}

      <Button
        title={t(qrOpen ? 'admin.vehicles.hideQr' : 'admin.vehicles.showQr')}
        accessibilityLabel={t(qrOpen ? 'admin.vehicles.hideQrLabel' : 'admin.vehicles.showQrLabel', { plate: vehicle.patente })}
        secondary
        expanded={qrOpen}
        onPress={() => setQrOpen((prev) => !prev)}
      />
      {qrOpen && (
        <Animated.View style={[{ gap: 8 }, qrEntrance]}>
          <QrCode value={qrPayload(vehicle.codigo_vinculacion)} label={t('admin.vehicles.qrLabel', { plate: vehicle.patente })} />
          <Text style={[styles.small, { textAlign: 'center' }]}>{t('admin.vehicles.qrHelp', { code: vehicle.codigo_vinculacion })}</Text>
        </Animated.View>
      )}
    </View>
  );
}
