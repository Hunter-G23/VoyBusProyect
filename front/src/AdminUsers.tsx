import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { ApiError } from './api';
import {
  buildUsersPath,
  createDriver,
  isFlagActive,
  updateUser,
  type AdminUser,
  type AdminUsersResponse,
  type UserRole,
} from './adminApi';
import { useLanguage } from './i18n';
import './i18n/admin';
import { useTheme } from './theme';
import { Back, Button, Empty, Field, Notice, Segmented, SkeletonRows, useStyles } from './ui';
import { useResource } from './useResource';
import { useConfirm, useUndoToast } from './confirm';

const roles: UserRole[] = ['pasajero', 'conductor', 'administrador'];

function roleLabelKey(role: UserRole): string {
  return role === 'conductor' ? 'common.driver' : role === 'administrador' ? 'common.administrator' : 'common.passenger';
}

export function AdminUsers({ onBack }: { onBack?: () => void }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<'' | '1' | '0'>('');
  const [page, setPage] = useState(1);

  const [showCreate, setShowCreate] = useState(false);
  const [driverName, setDriverName] = useState('');
  const [driverEmail, setDriverEmail] = useState('');
  const [driverPassword, setDriverPassword] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createFields, setCreateFields] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState('');
  const createLock = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 220);
    return () => clearTimeout(timer);
  }, [search]);

  const path = buildUsersPath({ q: debounced, rol: roleFilter, activo: statusFilter, pagina: page });
  const users = useResource<AdminUsersResponse>(path);
  const reloadUsers = useRef(users.reload);
  reloadUsers.current = users.reload;

  async function submitDriver() {
    if (createLock.current) return;
    const nombre = driverName.trim();
    const correo = driverEmail.trim();
    if (!nombre || !correo || driverPassword.length < 8) {
      setCreateError(t('admin.users.requiredFields'));
      return;
    }
    const ok = await confirm({
      title: t('admin.users.confirmCreateTitle'),
      message: t('admin.users.confirmCreateMessage', { name: nombre }),
      details: [
        { label: t('admin.users.driverName'), after: nombre },
        { label: t('admin.users.driverEmail'), after: correo },
        { label: t('admin.users.detailRole'), before: t('admin.users.noAccount'), after: t('common.driver') },
      ],
      confirmLabel: t('admin.confirmAction'),
      cancelLabel: t('common.cancel'),
      tone: 'default',
    });
    if (!ok) return;
    createLock.current = true;
    setCreating(true);
    setCreateError('');
    setCreateFields({});
    setBanner('');
    try {
      const res = await createDriver({ nombre, correo, contrasena: driverPassword });
      setDriverName('');
      setDriverEmail('');
      setDriverPassword('');
      setShowCreate(false);
      setBanner(t('admin.users.driverCreated', { name: res.usuario?.nombre ?? nombre }));
      await users.reload();
    } catch (reason) {
      if (reason instanceof ApiError) setCreateFields(reason.fields);
      setCreateError((reason as Error).message);
    } finally {
      createLock.current = false;
      setCreating(false);
    }
  }

  const list = users.data?.usuarios ?? [];
  const pageSize = users.data?.limite ?? users.data?.por_pagina;
  const totalPages = users.data?.paginas ?? (users.data?.total && pageSize
    ? Math.max(1, Math.ceil(users.data.total / pageSize))
    : undefined);
  const hasPrev = page > 1;
  const hasNext = totalPages ? page < totalPages : false;

  return (
    <View style={{ gap: 16 }}>
      {onBack && <Back onPress={onBack} />}
      <Text accessibilityRole="header" style={styles.title}>{t('admin.users.title')}</Text>
      <Text style={styles.subtitle}>{t('admin.users.intro')}</Text>

      <Button
        title={t('admin.users.newDriver')}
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
            label={t('admin.users.driverName')}
            value={driverName}
            onChangeText={setDriverName}
            error={createFields.nombre}
            editable={!creating}
            autoComplete="name"
          />
          <Field
            label={t('admin.users.driverEmail')}
            value={driverEmail}
            onChangeText={setDriverEmail}
            error={createFields.correo}
            editable={!creating}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
          />
          <Field
            label={t('admin.users.driverPassword')}
            value={driverPassword}
            onChangeText={setDriverPassword}
            error={createFields.contrasena}
            editable={!creating}
            secureTextEntry
            autoCapitalize="none"
          />
          <Text style={styles.small}>{t('admin.users.driverPasswordHelp')}</Text>
          {!!createError && <Notice message={createError} />}
          <View style={styles.row}>
            <Button
              title={t('admin.users.createDriverSubmit')}
              busy={creating}
              onPress={() => void submitDriver()}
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

      <Field
        label={t('admin.users.search')}
        placeholder={t('admin.users.searchPlaceholder')}
        value={search}
        onChangeText={setSearch}
        autoCapitalize="none"
      />

      <Segmented
        label={t('admin.users.roleFilter')}
        compact
        value={roleFilter}
        onChange={(value) => {
          setRoleFilter(value);
          setPage(1);
        }}
        options={[
          { value: '', label: t('admin.all') },
          { value: 'pasajero', label: t('common.passenger') },
          { value: 'conductor', label: t('common.driver') },
          { value: 'administrador', label: t('common.administrator') },
        ]}
      />

      <Segmented
        label={t('admin.users.statusFilter')}
        compact
        value={statusFilter}
        onChange={(value) => {
          setStatusFilter(value);
          setPage(1);
        }}
        options={[
          { value: '', label: t('admin.all') },
          { value: '1', label: t('admin.onlyActive') },
          { value: '0', label: t('admin.onlyInactive') },
        ]}
      />

      {users.loading && !users.data && !users.error && <SkeletonRows count={4} />}
      {!!users.error && <Notice message={users.error} stale={!!users.data} retry={users.reload} />}
      {users.data && list.length === 0 && (
        <Empty title={t('admin.users.empty')} text={t('admin.users.emptyHelp')} />
      )}

      {list.map((user) => (
        <UserRow
          key={user.id}
          user={user}
          onUpdated={() => reloadUsers.current(true)}
        />
      ))}

      {(hasPrev || hasNext) && (
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Button
            title={t('admin.prevPage')}
            secondary
            disabled={!hasPrev || users.loading}
            onPress={() => setPage((p) => Math.max(1, p - 1))}
          />
          <Text style={styles.small}>
            {totalPages ? t('admin.pageOf', { page, pages: totalPages }) : t('admin.pageNumber', { page })}
          </Text>
          <Button
            title={t('admin.nextPage')}
            secondary
            disabled={!hasNext || users.loading}
            onPress={() => setPage((p) => p + 1)}
          />
        </View>
      )}
    </View>
  );
}

function UserRow({ user, onUpdated }: { user: AdminUser; onUpdated: () => Promise<void> }) {
  const { t } = useLanguage();
  const theme = useTheme();
  const styles = useStyles();
  const confirm = useConfirm();
  const { showUndo } = useUndoToast();
  const active = isFlagActive(user.activo);
  const [selectedRole, setSelectedRole] = useState<UserRole>(user.rol);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    setSelectedRole(user.rol);
  }, [user.rol]);

  async function applyChange(kind: 'toggle' | 'role') {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const changingRole = kind === 'role';
      const role = t(roleLabelKey(selectedRole));
      const name = user.nombre;
      const toggling = active ? 'confirmDeactivate' : 'confirmActivate';
      const ok = await confirm({
        title: t(changingRole ? 'admin.users.confirmRoleTitle' : `admin.users.${toggling}Title`),
        message: changingRole
          ? t('admin.users.confirmRole', { name, role })
          : t(`admin.users.${toggling}`, { name }),
        details: changingRole
          ? [{ label: t('admin.users.detailRole'), before: t(roleLabelKey(user.rol)), after: role }]
          : [{
            label: t('admin.statusLabel'),
            before: t(active ? 'admin.statusActive' : 'admin.statusInactive'),
            after: t(active ? 'admin.statusInactive' : 'admin.statusActive'),
          }],
        confirmLabel: t('common.confirm'),
        tone: !changingRole && active ? 'danger' : 'default',
      });
      if (!ok) return;
      await updateUser(user.id, changingRole ? { rol: selectedRole } : { activo: !active });
      setSaved(true);
      await onUpdated();
      if (!changingRole && active) {
        showUndo({
          message: t('admin.users.deactivatedUndo', { name }),
          onUndo: async () => {
            await updateUser(user.id, { activo: true });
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
    <View testID={`admin-user-${user.id}`} style={[styles.panel, { borderWidth: 1, borderColor: theme.edge }]}>
      <View style={[styles.row, { justifyContent: 'space-between' }]}>
        <View style={styles.grow}>
          <Text style={styles.label}>{user.nombre}</Text>
          <Text style={styles.small}>{user.correo || user.telefono || t('admin.users.noContact')}</Text>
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

      <Segmented
        label={t('admin.users.roleSelector', { name: user.nombre })}
        compact
        value={selectedRole}
        disabled={busy}
        onChange={(value) => {
          setSelectedRole(value);
          setError('');
          setSaved(false);
        }}
        options={roles.map((role) => ({ value: role, label: t(roleLabelKey(role)) }))}
      />

      {!!error && <Notice message={error} />}
      {saved && <Notice kind="success" message={t('admin.users.updated')} />}

      <View style={styles.row}>
        <Button
          title={t('admin.users.changeRole')}
          secondary
          disabled={busy || selectedRole === user.rol}
          onPress={() => void applyChange('role')}
          style={styles.grow}
        />
        <Button
          title={active ? t('admin.deactivate') : t('admin.activate')}
          secondary
          disabled={busy}
          onPress={() => void applyChange('toggle')}
          style={styles.grow}
        />
      </View>
    </View>
  );
}
