import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { ApiError } from './api';
import {
  createLine,
  createRoute,
  createStop,
  isFlagActive,
  saveRouteStops,
  updateLine,
  updateRoute,
  updateStop,
  type AdminLine,
  type AdminRoute,
  type AdminStop,
} from './adminApi';
import type { Stop } from './types';
import { useLanguage } from './i18n';
import './i18n/admin';
import { useTheme } from './theme';
import { Back, Button, Empty, Field, Notice, Segmented, SkeletonRows, useStyles } from './ui';
import { useResource } from './useResource';
import { useConfirm, useUndoToast } from './confirm';

type NetworkTab = 'lines' | 'stops';

type SequenceItem = {
  key: string;
  paradero_id: number;
  codigo: string;
  nombre: string;
};

function parseCoord(raw: string, min: number, max: number): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}

export function AdminNetwork({ onBack }: { onBack?: () => void }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const [tab, setTab] = useState<NetworkTab>('lines');
  const [selectedLine, setSelectedLine] = useState<AdminLine | null>(null);
  const [selectedRoute, setSelectedRoute] = useState<AdminRoute | null>(null);

  if (tab === 'lines' && selectedLine && selectedRoute) {
    return (
      <RouteSequenceView
        route={selectedRoute}
        onBack={() => setSelectedRoute(null)}
      />
    );
  }

  if (tab === 'lines' && selectedLine) {
    return (
      <LineRoutesView
        line={selectedLine}
        onBack={() => setSelectedLine(null)}
        onSelectRoute={(route) => setSelectedRoute(route)}
      />
    );
  }

  return (
    <View style={{ gap: 16 }}>
      {onBack && <Back onPress={onBack} />}
      <Text accessibilityRole="header" style={styles.title}>{t('admin.network.title')}</Text>
      <Text style={styles.subtitle}>{t('admin.network.intro')}</Text>

      <Segmented
        label={t('admin.network.mode')}
        value={tab}
        onChange={(value) => {
          setTab(value);
          setSelectedLine(null);
          setSelectedRoute(null);
        }}
        options={[
          { value: 'lines', label: t('admin.network.tabLines') },
          { value: 'stops', label: t('admin.network.tabStops') },
        ]}
      />

      {tab === 'lines' ? (
        <NetworkLinesView onSelectLine={(line) => setSelectedLine(line)} />
      ) : (
        <NetworkStopsView />
      )}
    </View>
  );
}

function NetworkLinesView({ onSelectLine }: { onSelectLine: (line: AdminLine) => void }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const lines = useResource<{ lineas: AdminLine[] }>('/admin/lineas');
  const [showCreate, setShowCreate] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState('');
  const lock = useRef(false);

  async function submitCreate() {
    if (lock.current) return;
    const codigo = code.trim().toUpperCase();
    const nombre = name.trim();
    if (!codigo || !nombre) {
      setError(t('admin.network.requiredFields'));
      return;
    }
    lock.current = true;
    setCreating(true);
    setError('');
    setFields({});
    setBanner('');
    try {
      const res = await createLine({ codigo, nombre });
      setCode('');
      setName('');
      setShowCreate(false);
      setBanner(t('admin.network.lineCreated', { code: res.linea?.codigo ?? codigo }));
      await lines.reload();
    } catch (reason) {
      if (reason instanceof ApiError) setFields(reason.fields);
      setError((reason as Error).message);
    } finally {
      lock.current = false;
      setCreating(false);
    }
  }

  const list = lines.data?.lineas ?? [];

  return (
    <View style={{ gap: 14 }}>
      <Button
        title={t('admin.network.newLine')}
        secondary={showCreate}
        expanded={showCreate}
        disabled={creating}
        onPress={() => {
          setShowCreate((prev) => !prev);
          setError('');
          setFields({});
        }}
      />

      {showCreate && (
        <View style={styles.panel}>
          <Field
            label={t('admin.network.lineCode')}
            value={code}
            onChangeText={(value) => setCode(value.toUpperCase())}
            error={fields.codigo}
            editable={!creating}
            autoCapitalize="characters"
          />
          <Field
            label={t('admin.network.lineName')}
            value={name}
            onChangeText={setName}
            error={fields.nombre}
            editable={!creating}
          />
          {!!error && <Notice message={error} />}
          <View style={styles.row}>
            <Button title={t('admin.create')} busy={creating} onPress={() => void submitCreate()} style={styles.grow} />
            <Button title={t('common.cancel')} secondary disabled={creating} onPress={() => setShowCreate(false)} />
          </View>
        </View>
      )}

      {!!banner && <Notice kind="success" message={banner} />}
      {lines.loading && !lines.data && !lines.error && <SkeletonRows count={4} />}
      {!!lines.error && <Notice message={lines.error} stale={!!lines.data} retry={lines.reload} />}
      {lines.data && list.length === 0 && (
        <Empty title={t('admin.network.linesEmpty')} text={t('admin.network.linesEmptyHelp')} />
      )}

      {list.map((line) => (
        <NetworkLineRow
          key={line.id}
          line={line}
          onRoutes={() => onSelectLine(line)}
          onUpdated={async () => {
            await lines.reload();
          }}
        />
      ))}
    </View>
  );
}

function NetworkLineRow({
  line,
  onRoutes,
  onUpdated,
}: {
  line: AdminLine;
  onRoutes: () => void;
  onUpdated: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  const confirm = useConfirm();
  const { showUndo } = useUndoToast();
  const active = isFlagActive(line.activa ?? line.activo);

  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState(line.codigo);
  const [name, setName] = useState(line.nombre);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    setCode(line.codigo);
    setName(line.nombre);
  }, [line.codigo, line.nombre]);

  async function saveEdit() {
    if (lock.current) return;
    const codigo = code.trim().toUpperCase();
    const nombre = name.trim();
    if (!codigo || !nombre) {
      setError(t('admin.network.requiredFields'));
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    setFields({});
    setSaved(false);
    try {
      await updateLine(line.id, { codigo, nombre });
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
        title: t(active ? 'admin.network.confirmDeactivateLineTitle' : 'admin.network.confirmActivateLineTitle'),
        message: t(active ? 'admin.network.confirmDeactivateLine' : 'admin.network.confirmActivateLine', { code: line.codigo }),
        details: [{
          label: t('admin.statusLabel'),
          before: t(active ? 'admin.statusActive' : 'admin.statusInactive'),
          after: t(active ? 'admin.statusInactive' : 'admin.statusActive'),
        }],
        confirmLabel: t('common.confirm'),
        tone: active ? 'danger' : 'default',
      });
      if (!ok) return;
      await updateLine(line.id, { activa: !active });
      setSaved(true);
      await onUpdated();
      if (active) {
        showUndo({
          message: t('admin.network.lineDeactivatedUndo', { code: line.codigo }),
          onUndo: async () => {
            await updateLine(line.id, { activa: true });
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
    <View testID={`admin-net-line-${line.codigo}`} style={[styles.panel, { borderWidth: 1, borderColor: theme.edge }]}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={styles.grow}>
          <Text style={styles.label}>{line.codigo} · {line.nombre}</Text>
        </View>
        <StatusBadge active={active} />
      </View>

      {!!error && <Notice message={error} />}
      {saved && <Notice kind="success" message={t('admin.network.lineUpdated')} />}

      {editing ? (
        <View style={{ gap: 10 }}>
          <Field
            label={t('admin.network.lineCode')}
            value={code}
            onChangeText={(value) => setCode(value.toUpperCase())}
            error={fields.codigo}
            editable={!busy}
            autoCapitalize="characters"
          />
          <Field
            label={t('admin.network.lineName')}
            value={name}
            onChangeText={setName}
            error={fields.nombre}
            editable={!busy}
          />
          <View style={styles.row}>
            <Button title={t('admin.saveChanges')} busy={busy} onPress={() => void saveEdit()} style={styles.grow} />
            <Button title={t('common.cancel')} secondary disabled={busy} onPress={() => setEditing(false)} />
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          <Button title={t('admin.network.viewRoutes')} disabled={busy} onPress={onRoutes} style={styles.grow} />
          <Button title={t('admin.edit')} secondary disabled={busy} onPress={() => { setEditing(true); setError(''); setSaved(false); }} />
          <Button
            title={active ? t('admin.deactivate') : t('admin.activate')}
            secondary
            disabled={busy}
            onPress={() => void toggleActive()}
          />
        </View>
      )}
    </View>
  );
}

function LineRoutesView({
  line,
  onBack,
  onSelectRoute,
}: {
  line: AdminLine;
  onBack: () => void;
  onSelectRoute: (route: AdminRoute) => void;
}) {
  const { t } = useLanguage();
  const styles = useStyles();
  const routes = useResource<{ recorridos: AdminRoute[] }>(`/admin/recorridos?linea_id=${line.id}`);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [direction, setDirection] = useState('');
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState('');
  const lock = useRef(false);

  async function submitCreate() {
    if (lock.current) return;
    const nombre = name.trim();
    const sentido = direction.trim();
    const origen = origin.trim();
    const destino = destination.trim();
    if (!nombre || !sentido || !origen || !destino) {
      setError(t('admin.network.requiredFields'));
      return;
    }
    lock.current = true;
    setCreating(true);
    setError('');
    setFields({});
    setBanner('');
    try {
      await createRoute(line.id, { nombre, sentido, origen, destino });
      setName('');
      setDirection('');
      setOrigin('');
      setDestination('');
      setShowCreate(false);
      setBanner(t('admin.network.routeCreated'));
      await routes.reload();
    } catch (reason) {
      if (reason instanceof ApiError) setFields(reason.fields);
      setError((reason as Error).message);
    } finally {
      lock.current = false;
      setCreating(false);
    }
  }

  const list = routes.data?.recorridos ?? [];

  return (
    <View style={{ gap: 14 }}>
      <Back onPress={onBack} />
      <Text accessibilityRole="header" style={styles.title}>{t('admin.network.routesTitle', { code: line.codigo })}</Text>
      <Text style={styles.subtitle}>{line.nombre}</Text>

      <Button
        title={t('admin.network.newRoute')}
        secondary={showCreate}
        expanded={showCreate}
        disabled={creating}
        onPress={() => {
          setShowCreate((prev) => !prev);
          setError('');
          setFields({});
        }}
      />

      {showCreate && (
        <View style={styles.panel}>
          <Field label={t('admin.network.routeName')} value={name} onChangeText={setName} error={fields.nombre} editable={!creating} />
          <Field label={t('admin.network.routeDirection')} value={direction} onChangeText={setDirection} error={fields.sentido} editable={!creating} />
          <Field label={t('admin.network.routeOrigin')} value={origin} onChangeText={setOrigin} error={fields.origen} editable={!creating} />
          <Field label={t('admin.network.routeDestination')} value={destination} onChangeText={setDestination} error={fields.destino} editable={!creating} />
          {!!error && <Notice message={error} />}
          <View style={styles.row}>
            <Button title={t('admin.create')} busy={creating} onPress={() => void submitCreate()} style={styles.grow} />
            <Button title={t('common.cancel')} secondary disabled={creating} onPress={() => setShowCreate(false)} />
          </View>
        </View>
      )}

      {!!banner && <Notice kind="success" message={banner} />}
      {routes.loading && !routes.data && !routes.error && <SkeletonRows count={3} />}
      {!!routes.error && <Notice message={routes.error} stale={!!routes.data} retry={routes.reload} />}
      {routes.data && list.length === 0 && (
        <Empty title={t('admin.network.routesEmpty')} text={t('admin.network.routesEmptyHelp')} />
      )}

      {list.map((route) => (
        <NetworkRouteRow
          key={route.id}
          route={route}
          onStops={() => onSelectRoute(route)}
          onUpdated={async () => {
            await routes.reload();
          }}
        />
      ))}
    </View>
  );
}

function NetworkRouteRow({
  route,
  onStops,
  onUpdated,
}: {
  route: AdminRoute;
  onStops: () => void;
  onUpdated: () => Promise<void>;
}) {
  const { t } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  const confirm = useConfirm();
  const { showUndo } = useUndoToast();
  const active = isFlagActive(route.activo);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(route.nombre);
  const [direction, setDirection] = useState(route.sentido);
  const [origin, setOrigin] = useState(route.origen);
  const [destination, setDestination] = useState(route.destino);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    setName(route.nombre);
    setDirection(route.sentido);
    setOrigin(route.origen);
    setDestination(route.destino);
  }, [route.nombre, route.sentido, route.origen, route.destino]);

  async function saveEdit() {
    if (lock.current) return;
    const nombre = name.trim();
    const sentido = direction.trim();
    const origen = origin.trim();
    const destino = destination.trim();
    if (!nombre || !sentido || !origen || !destino) {
      setError(t('admin.network.requiredFields'));
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    setFields({});
    setSaved(false);
    try {
      await updateRoute(route.id, { nombre, sentido, origen, destino });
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
        title: t(active ? 'admin.network.confirmDeactivateRouteTitle' : 'admin.network.confirmActivateRouteTitle'),
        message: t(active ? 'admin.network.confirmDeactivateRoute' : 'admin.network.confirmActivateRoute', { name: route.nombre }),
        details: [{
          label: t('admin.statusLabel'),
          before: t(active ? 'admin.statusActive' : 'admin.statusInactive'),
          after: t(active ? 'admin.statusInactive' : 'admin.statusActive'),
        }],
        confirmLabel: t('common.confirm'),
        tone: active ? 'danger' : 'default',
      });
      if (!ok) return;
      await updateRoute(route.id, { activo: !active });
      setSaved(true);
      await onUpdated();
      if (active) {
        showUndo({
          message: t('admin.network.routeDeactivatedUndo', { name: route.nombre }),
          onUndo: async () => {
            await updateRoute(route.id, { activo: true });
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
    <View testID={`admin-net-route-${route.id}`} style={[styles.panel, { borderWidth: 1, borderColor: theme.edge }]}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={styles.grow}>
          <Text style={styles.label}>{route.nombre}</Text>
          <Text style={styles.small}>
            {t('admin.network.routeSummary', { direction: route.sentido, origin: route.origen, destination: route.destino })}
          </Text>
        </View>
        <StatusBadge active={active} />
      </View>

      {!!error && <Notice message={error} />}
      {saved && <Notice kind="success" message={t('admin.network.routeUpdated')} />}

      {editing ? (
        <View style={{ gap: 10 }}>
          <Field label={t('admin.network.routeName')} value={name} onChangeText={setName} error={fields.nombre} editable={!busy} />
          <Field label={t('admin.network.routeDirection')} value={direction} onChangeText={setDirection} error={fields.sentido} editable={!busy} />
          <Field label={t('admin.network.routeOrigin')} value={origin} onChangeText={setOrigin} error={fields.origen} editable={!busy} />
          <Field label={t('admin.network.routeDestination')} value={destination} onChangeText={setDestination} error={fields.destino} editable={!busy} />
          <View style={styles.row}>
            <Button title={t('admin.saveChanges')} busy={busy} onPress={() => void saveEdit()} style={styles.grow} />
            <Button title={t('common.cancel')} secondary disabled={busy} onPress={() => setEditing(false)} />
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          <Button title={t('admin.network.editStops')} disabled={busy} onPress={onStops} style={styles.grow} />
          <Button title={t('admin.edit')} secondary disabled={busy} onPress={() => { setEditing(true); setError(''); setSaved(false); }} />
          <Button
            title={active ? t('admin.deactivate') : t('admin.activate')}
            secondary
            disabled={busy}
            onPress={() => void toggleActive()}
          />
        </View>
      )}
    </View>
  );
}

function RouteSequenceView({ route, onBack }: { route: AdminRoute; onBack: () => void }) {
  const { t } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  const confirm = useConfirm();
  const currentStops = useResource<{ paraderos: Stop[] }>(`/red/recorridos/${route.id}/paraderos`);
  const catalog = useResource<{ paraderos: AdminStop[] }>('/admin/paraderos');

  const [sequence, setSequence] = useState<SequenceItem[]>([]);
  const [savedStopIds, setSavedStopIds] = useState<number[] | null>(null);
  const [dirty, setDirty] = useState(false);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const nextKey = useRef(0);
  const lock = useRef(false);

  useEffect(() => {
    if (!currentStops.data) return;
    const items = currentStops.data.paraderos.map((stop) => ({
      key: `seq-${++nextKey.current}`,
      paradero_id: stop.paradero_id ?? stop.id,
      codigo: stop.codigo,
      nombre: stop.nombre,
    }));
    setSequence(items);
    setSavedStopIds(items.map((item) => item.paradero_id));
    setDirty(false);
  }, [currentStops.data]);

  const matches = useMemo(() => {
    const all = (catalog.data?.paraderos ?? []).filter((stop) => isFlagActive(stop.activo));
    const q = search.trim().toLowerCase();
    const filtered = q
      ? all.filter((stop) => stop.codigo.toLowerCase().includes(q) || stop.nombre.toLowerCase().includes(q))
      : all;
    return filtered.slice(0, 12);
  }, [catalog.data, search]);

  function move(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= sequence.length) return;
    setSequence((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      if (item) next.splice(target, 0, item);
      return next;
    });
    setDirty(true);
    setSaved(false);
  }

  function removeAt(index: number) {
    setSequence((prev) => prev.filter((_, i) => i !== index));
    setDirty(true);
    setSaved(false);
  }

  function addStop(stop: AdminStop) {
    setSequence((prev) => [
      ...prev,
      { key: `seq-${++nextKey.current}`, paradero_id: stop.id, codigo: stop.codigo, nombre: stop.nombre },
    ]);
    setDirty(true);
    setSaved(false);
  }

  async function save() {
    if (lock.current || savedStopIds === null || currentStops.loading) return;
    lock.current = true;
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const stopIds = sequence.map((item) => item.paradero_id);
      const unmatchedBefore: (number | null)[] = [...savedStopIds];
      const keptIndices = stopIds.flatMap((id) => {
        const index = unmatchedBefore.indexOf(id);
        if (index === -1) return [];
        unmatchedBefore[index] = null;
        return [index];
      });
      const originalOrder = [...keptIndices].sort((a, b) => a - b);
      const ok = await confirm({
        title: t('admin.network.confirmSequenceTitle'),
        message: t('admin.network.confirmSequenceMessage', { route: route.nombre }),
        details: [
          { label: t('admin.network.detailStopsCount'), before: String(savedStopIds.length), after: String(stopIds.length) },
          {
            label: t('admin.network.detailChanges'),
            after: t('admin.network.sequenceSummary', {
              added: stopIds.length - keptIndices.length,
              removed: savedStopIds.length - keptIndices.length,
              moved: keptIndices.filter((index, position) => index !== originalOrder[position]).length,
            }),
          },
        ],
        confirmLabel: t('common.confirm'),
      });
      if (!ok) return;
      await saveRouteStops(route.id, stopIds);
      setSavedStopIds(stopIds);
      setDirty(false);
      setSaved(true);
      await currentStops.reload();
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  return (
    <View style={{ gap: 14 }}>
      <Back onPress={onBack} />
      <Text accessibilityRole="header" style={styles.title}>{t('admin.network.sequenceTitle', { route: route.nombre })}</Text>
      <Text style={styles.subtitle}>{t('admin.network.sequenceIntro')}</Text>

      {currentStops.loading && !currentStops.data && !currentStops.error && <SkeletonRows count={4} />}
      {!!currentStops.error && <Notice message={currentStops.error} stale={!!currentStops.data} retry={currentStops.reload} />}
      {!!error && <Notice message={error} retry={dirty ? save : undefined} />}
      {saved && <Notice kind="success" message={t('admin.network.sequenceSaved')} />}

      {currentStops.data && sequence.length === 0 && (
        <Empty title={t('admin.network.sequenceEmpty')} text={t('admin.network.sequenceEmptyHelp')} />
      )}

      {sequence.map((item, index) => (
        <View key={item.key} style={[styles.panel, { borderWidth: 1, borderColor: theme.edge }]}>
          <Text style={styles.label}>{index + 1}. {item.codigo} · {item.nombre}</Text>
          <View style={styles.row}>
            <Button
              title={t('admin.network.moveUp')}
              accessibilityLabel={t('admin.network.moveUpStop', { name: item.nombre })}
              secondary
              disabled={saving || index === 0}
              onPress={() => move(index, -1)}
            />
            <Button
              title={t('admin.network.moveDown')}
              accessibilityLabel={t('admin.network.moveDownStop', { name: item.nombre })}
              secondary
              disabled={saving || index === sequence.length - 1}
              onPress={() => move(index, 1)}
            />
            <Button
              title={t('common.remove')}
              accessibilityLabel={t('admin.network.removeStop', { name: item.nombre })}
              secondary
              disabled={saving}
              onPress={() => removeAt(index)}
            />
          </View>
        </View>
      ))}

      <Button
        title={t('admin.network.saveSequence')}
        busy={saving}
        disabled={!dirty || savedStopIds === null || currentStops.loading}
        onPress={() => void save()}
      />

      <View style={[styles.panel, { borderWidth: 1, borderColor: theme.edge }]}>
        <Field
          label={t('admin.network.addStopSearch')}
          placeholder={t('admin.network.addStopPlaceholder')}
          value={search}
          onChangeText={setSearch}
          editable={!saving}
        />
        {catalog.loading && !catalog.data && !catalog.error && <SkeletonRows count={2} />}
        {!!catalog.error && <Notice message={catalog.error} stale={!!catalog.data} retry={catalog.reload} />}
        {catalog.data && matches.length === 0 && (
          <Text style={styles.small}>{t('admin.network.noStopMatches')}</Text>
        )}
        {matches.map((stop) => (
          <View key={stop.id} style={styles.listRow}>
            <View style={styles.grow}>
              <Text style={styles.label}>{stop.codigo}</Text>
              <Text style={styles.small}>{stop.nombre}</Text>
            </View>
            <Button
              title={t('admin.network.addStop')}
              accessibilityLabel={t('admin.network.addStopLabel', { name: stop.nombre })}
              secondary
              disabled={saving}
              onPress={() => addStop(stop)}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

function NetworkStopsView() {
  const { t } = useLanguage();
  const styles = useStyles();
  const stops = useResource<{ paraderos: AdminStop[] }>('/admin/paraderos');

  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState('');
  const lock = useRef(false);

  const latInvalid = lat.trim().length > 0 && parseCoord(lat, -90, 90) === null;
  const lngInvalid = lng.trim().length > 0 && parseCoord(lng, -180, 180) === null;

  async function submitCreate() {
    if (lock.current) return;
    const codigo = code.trim().toUpperCase();
    const nombre = name.trim();
    const latitud = parseCoord(lat, -90, 90);
    const longitud = parseCoord(lng, -180, 180);
    if (!codigo || !nombre || latitud === null || longitud === null) {
      setError(
        latitud === null
          ? t('admin.network.invalidLat')
          : longitud === null
            ? t('admin.network.invalidLng')
            : t('admin.network.requiredFields'),
      );
      return;
    }
    lock.current = true;
    setCreating(true);
    setError('');
    setFields({});
    setBanner('');
    try {
      const res = await createStop({ codigo, nombre, latitud, longitud });
      setCode('');
      setName('');
      setLat('');
      setLng('');
      setShowCreate(false);
      setBanner(t('admin.network.stopCreated', { code: res.paradero?.codigo ?? codigo }));
      await stops.reload();
    } catch (reason) {
      if (reason instanceof ApiError) setFields(reason.fields);
      setError((reason as Error).message);
    } finally {
      lock.current = false;
      setCreating(false);
    }
  }

  const filtered = useMemo(() => {
    const all = stops.data?.paraderos ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return all;
    return all.filter((stop) => stop.codigo.toLowerCase().includes(q) || stop.nombre.toLowerCase().includes(q));
  }, [stops.data, search]);

  return (
    <View style={{ gap: 14 }}>
      <Button
        title={t('admin.network.newStop')}
        secondary={showCreate}
        expanded={showCreate}
        disabled={creating}
        onPress={() => {
          setShowCreate((prev) => !prev);
          setError('');
          setFields({});
        }}
      />

      {showCreate && (
        <View style={styles.panel}>
          <Field
            label={t('admin.network.stopCode')}
            value={code}
            onChangeText={(value) => setCode(value.toUpperCase())}
            error={fields.codigo}
            editable={!creating}
            autoCapitalize="characters"
          />
          <Field
            label={t('admin.network.stopName')}
            value={name}
            onChangeText={setName}
            error={fields.nombre}
            editable={!creating}
          />
          <Field
            label={t('admin.network.latitude')}
            value={lat}
            onChangeText={setLat}
            error={fields.latitud ?? (latInvalid ? t('admin.network.invalidLat') : undefined)}
            editable={!creating}
            keyboardType="numbers-and-punctuation"
          />
          <Field
            label={t('admin.network.longitude')}
            value={lng}
            onChangeText={setLng}
            error={fields.longitud ?? (lngInvalid ? t('admin.network.invalidLng') : undefined)}
            editable={!creating}
            keyboardType="numbers-and-punctuation"
          />
          <Text style={styles.small}>{t('admin.network.coordsHelp')}</Text>
          {!!error && <Notice message={error} />}
          <View style={styles.row}>
            <Button title={t('admin.create')} busy={creating} onPress={() => void submitCreate()} style={styles.grow} />
            <Button title={t('common.cancel')} secondary disabled={creating} onPress={() => setShowCreate(false)} />
          </View>
        </View>
      )}

      {!!banner && <Notice kind="success" message={banner} />}

      <Field
        label={t('admin.network.stopSearch')}
        placeholder={t('admin.network.addStopPlaceholder')}
        value={search}
        onChangeText={setSearch}
      />

      {stops.loading && !stops.data && !stops.error && <SkeletonRows count={4} />}
      {!!stops.error && <Notice message={stops.error} stale={!!stops.data} retry={stops.reload} />}
      {stops.data && filtered.length === 0 && (
        <Empty title={t('admin.network.stopsEmpty')} text={t('admin.network.stopsEmptyHelp')} />
      )}

      {filtered.map((stop) => (
        <NetworkStopRow
          key={stop.id}
          stop={stop}
          onUpdated={async () => {
            await stops.reload();
          }}
        />
      ))}
    </View>
  );
}

function NetworkStopRow({ stop, onUpdated }: { stop: AdminStop; onUpdated: () => Promise<void> }) {
  const { t } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  const confirm = useConfirm();
  const { showUndo } = useUndoToast();
  const active = isFlagActive(stop.activo);

  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState(stop.codigo);
  const [name, setName] = useState(stop.nombre);
  const [lat, setLat] = useState(String(stop.latitud));
  const [lng, setLng] = useState(String(stop.longitud));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    setCode(stop.codigo);
    setName(stop.nombre);
    setLat(String(stop.latitud));
    setLng(String(stop.longitud));
  }, [stop.codigo, stop.nombre, stop.latitud, stop.longitud]);

  const latInvalid = lat.trim().length > 0 && parseCoord(lat, -90, 90) === null;
  const lngInvalid = lng.trim().length > 0 && parseCoord(lng, -180, 180) === null;

  async function saveEdit() {
    if (lock.current) return;
    const codigo = code.trim().toUpperCase();
    const nombre = name.trim();
    const latitud = parseCoord(lat, -90, 90);
    const longitud = parseCoord(lng, -180, 180);
    if (!codigo || !nombre || latitud === null || longitud === null) {
      setError(
        latitud === null
          ? t('admin.network.invalidLat')
          : longitud === null
            ? t('admin.network.invalidLng')
            : t('admin.network.requiredFields'),
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    setFields({});
    setSaved(false);
    try {
      await updateStop(stop.id, { codigo, nombre, latitud, longitud });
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
        title: t(active ? 'admin.network.confirmDeactivateStopTitle' : 'admin.network.confirmActivateStopTitle'),
        message: t(active ? 'admin.network.confirmDeactivateStop' : 'admin.network.confirmActivateStop', { code: stop.codigo }),
        details: [{
          label: t('admin.statusLabel'),
          before: t(active ? 'admin.statusActive' : 'admin.statusInactive'),
          after: t(active ? 'admin.statusInactive' : 'admin.statusActive'),
        }],
        confirmLabel: t('common.confirm'),
        tone: active ? 'danger' : 'default',
      });
      if (!ok) return;
      await updateStop(stop.id, { activo: !active });
      setSaved(true);
      await onUpdated();
      if (active) {
        showUndo({
          message: t('admin.network.stopDeactivatedUndo', { code: stop.codigo }),
          onUndo: async () => {
            await updateStop(stop.id, { activo: true });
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
    <View testID={`admin-net-stop-${stop.codigo}`} style={[styles.panel, { borderWidth: 1, borderColor: theme.edge }]}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={styles.grow}>
          <Text style={styles.label}>{stop.codigo} · {stop.nombre}</Text>
          <Text style={styles.small}>{stop.latitud}, {stop.longitud}</Text>
        </View>
        <StatusBadge active={active} />
      </View>

      {!!error && <Notice message={error} />}
      {saved && <Notice kind="success" message={t('admin.network.stopUpdated')} />}

      {editing ? (
        <View style={{ gap: 10 }}>
          <Field
            label={t('admin.network.stopCode')}
            value={code}
            onChangeText={(value) => setCode(value.toUpperCase())}
            error={fields.codigo}
            editable={!busy}
            autoCapitalize="characters"
          />
          <Field label={t('admin.network.stopName')} value={name} onChangeText={setName} error={fields.nombre} editable={!busy} />
          <Field
            label={t('admin.network.latitude')}
            value={lat}
            onChangeText={setLat}
            error={fields.latitud ?? (latInvalid ? t('admin.network.invalidLat') : undefined)}
            editable={!busy}
            keyboardType="numbers-and-punctuation"
          />
          <Field
            label={t('admin.network.longitude')}
            value={lng}
            onChangeText={setLng}
            error={fields.longitud ?? (lngInvalid ? t('admin.network.invalidLng') : undefined)}
            editable={!busy}
            keyboardType="numbers-and-punctuation"
          />
          <View style={styles.row}>
            <Button title={t('admin.saveChanges')} busy={busy} onPress={() => void saveEdit()} style={styles.grow} />
            <Button title={t('common.cancel')} secondary disabled={busy} onPress={() => setEditing(false)} />
          </View>
        </View>
      ) : (
        <View style={styles.row}>
          <Button
            title={t('admin.edit')}
            secondary
            disabled={busy}
            onPress={() => { setEditing(true); setError(''); setSaved(false); }}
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
    </View>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  const { t } = useLanguage();
  const theme = useTheme();
  return (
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
  );
}
