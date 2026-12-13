import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, BackHandler, Keyboard, Linking, Platform, Share, Text, View } from 'react-native';
import { getMediaLibraryPermissionsAsync } from 'expo-image-picker';
import { getForegroundPermissionsAsync } from 'expo-location';
import type { NotificationType, TripHistoryResponse, User } from './types';
import { API_URL, api, apiJson, ApiError, requestErrorKey } from './api';
import { session } from './storage';
import { Avatar, Back, Button, Empty, Field, SkeletonRows, MenuRow, Notice, Segmented, useStyles } from './ui';
import { useTheme } from './theme';
import { useLanguage } from './i18n';
import './i18n/profile';
import { chooseAndUploadPhoto } from './PhotoStep';
import { useNotificationPreferences } from './notify';
import { useResource } from './useResource';
import { useFavorites } from './favorites';
import { motion, useNativeDriver, useReducedMotion } from './motion';
import { AccessibilitySettings } from './AccessibilitySettings';
import { ProfileAccount } from './ProfileAccount';
import { ProfileHelp } from './ProfileHelp';
import { useConfirm, usePulse, useUndoToast } from './confirm';
export type ProfileProps = { user: User; onUserChange: (user: User) => void; onLogout: () => Promise<void>; onDeleted: () => Promise<void>; onBack: () => void; onFavorites?: () => void; section: ProfileSection | null; onSectionChange: (section: ProfileSection | null) => void };
export type ProfileSection = 'edit' | 'history' | 'preferences' | 'privacy' | 'account' | 'accessibility' | 'help';
type Action = 'name' | 'photo' | 'removePhoto' | 'preferences' | 'logout' | 'export' | 'eraseHistory' | 'openSettings';
const headingFocusProps = Platform.OS === 'web' ? { tabIndex: -1 } : {};
function focusHeading(heading: React.ComponentRef<typeof Text> | null) {
  if (!heading) return;
  if (Platform.OS === 'web') heading.focus();
  else AccessibilityInfo.sendAccessibilityEvent(heading, 'focus');
}
export function Profile({ user, onUserChange, onLogout, onDeleted, onBack, onFavorites, section, onSectionChange }: ProfileProps) {
  const styles = useStyles(); const { t, language, error: languageError } = useLanguage();
  const confirm = useConfirm();
  const { showUndo } = useUndoToast();
  const { storageError } = useTheme();
  const notifications = useNotificationPreferences();
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(1)).current;
  const previousSection = useRef(section);
  const heading = useRef<React.ComponentRef<typeof Text>>(null);
  const [name, setName] = useState(user.nombre);
  const lock = useRef(false);
  const accountBusy = useRef(false);
  const [action, setAction] = useState<Action | null>(null); const busy = action !== null;
  const [feedbackSection, setFeedbackSection] = useState(section);
  const [error, setError] = useState(''); const [success, setSuccess] = useState(''); const [fields, setFields] = useState<Record<string, string>>({});
  const pulse = usePulse(success);
  const [photoVersion, setPhotoVersion] = useState(0); const [headers, setHeaders] = useState<Record<string, string>>(); const [photoReady, setPhotoReady] = useState(false);
  const history = useResource<TripHistoryResponse>((section === 'history' || !section) && user.rol === 'pasajero' ? '/viaje/historial' : null);
  const favorites = useFavorites(user, user.rol === 'pasajero' && !section);
  const theme = useTheme();
  const [photoError, setPhotoError] = useState('');
  useEffect(() => { let active = true; setPhotoReady(false); setPhotoError('');
    session.get().then(token => { if (active) { setHeaders(token && Platform.OS !== 'web' ? { Authorization: `Bearer ${token}` } : undefined); setPhotoReady(true); } }).catch(reason => { if (active) setPhotoError((reason as Error).message); });
    return () => { active = false; };
  }, [user, photoVersion]);
  useLayoutEffect(() => {
    if (previousSection.current === section) return;
    previousSection.current = section;
    focusHeading(heading.current);
    if (reduced) return;
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, duration: motion.screen, easing: motion.easing, useNativeDriver });
    animation.start();
    return () => { animation.stop(); progress.setValue(1); };
  }, [section, reduced, progress]);
  const select = useCallback((value: ProfileSection | null) => {
    if (lock.current || accountBusy.current) return;
    if (Platform.OS !== 'web') Keyboard.dismiss();
    setError(''); setSuccess(''); setFields({});
    onSectionChange(value);
  }, [onSectionChange]);
  const back = useCallback(() => {
    if (section) select(null);
    else onBack();
  }, [section, select, onBack]);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => subscription.remove();
  }, [back]);
  async function perform(kind: Action, run: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    if (Platform.OS !== 'web') Keyboard.dismiss();
    setAction(kind); setFeedbackSection(section); setError(''); setSuccess(''); setFields({});
    try { await run(); }
    catch (reason) {
      if (reason instanceof ApiError) setFields(reason.fields);
      setError(section === 'privacy' ? t(requestErrorKey(reason)) : (reason as Error).message);
    }
    finally { lock.current = false; setAction(null); }
  }
  async function saveName() {
    if (name.trim() && name.trim() !== user.nombre && !await confirm({
      title: t('profile.saveName'), message: t('profile.confirm.name'), confirmLabel: t('profile.saveName'),
      details: [{ label: t('profile.name'), before: user.nombre, after: name.trim() }],
    })) return;
    await perform('name', async () => {
    const before = user.nombre;
    const { usuario } = await apiJson<{ usuario: User }>('/auth/me', 'PATCH', { nombre: name });
    onUserChange(usuario);
    if (usuario.nombre === before) { setSuccess(t('profile.saved')); return; }
    showUndo({ message: t('profile.nameSaved'), onUndo: async () => {
      const current = (await api<{ usuario: User }>('/auth/me')).usuario;
      if (current.id !== usuario.id || current.nombre !== usuario.nombre) throw new Error();
      const restored = await apiJson<{ usuario: User }>('/auth/me', 'PATCH', { nombre: before });
      onUserChange(restored.usuario);
      setName(value => value === name ? restored.usuario.nombre : value);
      setSuccess(t('profile.nameRestored'));
    } });
  }); }
  async function removePhoto() {
    if (!await confirm({
      title: t('profile.removePhoto'), message: t('profile.confirm.removePhoto'), tone: 'danger', confirmLabel: t('common.confirm'),
      details: [{ label: t('profile.photoLabel'), before: t('profile.customPhoto'), after: t('profile.defaultPhoto') }],
    })) return;
    await perform('removePhoto', async () => {
      await apiJson('/auth/me/foto', 'DELETE');
      setPhotoVersion(value => value + 1); onUserChange({ ...user, tiene_foto: false }); setSuccess(t('profile.saved'));
    });
  }
  async function logout() {
    if (!await confirm({
      title: t('profile.logout'), message: t('profile.confirm.logout'), confirmLabel: t('common.confirm'),
      details: [{ label: t('profile.thisSession'), before: t('profile.sessionOpen'), after: t('profile.sessionClosed') }],
    })) return;
    await perform('logout', onLogout);
  }
  async function exportData() {
    await perform('export', async () => {
      const data = await api<unknown>('/auth/me/datos');
      const message = JSON.stringify(data, null, 2);
      const fileName = 'voybus-mis-datos.json';
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([message], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url; link.download = fileName;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setSuccess(t('profile.downloadStarted'));
      } else {
        const result = await Share.share({ title: fileName, message });
        if (result.action === Share.sharedAction) setSuccess(t('profile.dataShared'));
      }
    });
  }
  async function eraseHistory() {
    if (!await confirm({
      title: t('profile.eraseHistory'), message: t('profile.confirm.eraseHistory'), tone: 'danger', confirmLabel: t('common.confirm'),
      details: [{ label: t('profile.history'), before: t('profile.historyKept'), after: t('profile.historyCleared') }],
    })) return;
    await perform('eraseHistory', async () => {
      const { borrados } = await apiJson<{ borrados: number }>('/viaje/historial', 'DELETE');
      setSuccess(t('profile.historyErased', { count: borrados }));
    });
  }
  function date(value: string) { const date = new Date(value); return Number.isFinite(date.getTime()) ? date.toLocaleString(language === 'es' ? 'es-CL' : 'en-GB') : t('profile.invalidDate'); }
  const fieldErrors = feedbackSection === section ? fields : {};
  const preferenceError = languageError || notifications.error || (storageError ? t('common.storageError') : '');
  const screenError = (feedbackSection === section ? error : '') || (section === 'preferences' ? preferenceError : !section ? photoError : '');
  return <View style={{ flex: 1, overflow: 'hidden' }}>
    <Animated.View style={[styles.page, { flex: 1 }, !reduced && {
      opacity: progress,
      transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [section ? 24 : -24, 0] }) }],
    }]}>
      <Back onPress={back} />
      {section ? <Text key={section} ref={heading} accessible accessibilityRole="header" {...headingFocusProps} style={styles.title}>{t(`profile.${section}`)}</Text> : <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Avatar photoUrl={photoReady && user.tiene_foto ? `${API_URL}/auth/me/foto?v=${photoVersion}` : null} headers={headers} label={user.nombre} size={72} />
          <View style={{ gap: 4, flex: 1 }}>
            <Text ref={heading} accessible accessibilityRole="header" {...headingFocusProps} style={[styles.title, { fontSize: 30, lineHeight: 34 }]}>{user.nombre}</Text>
            <Text style={styles.body} numberOfLines={1}>{user.correo ?? user.telefono}</Text>
            <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: theme.surface }}>
              <Text style={[styles.small, { color: theme.ink }]}>{t(`common.${user.rol === 'conductor' ? 'driver' : user.rol === 'administrador' ? 'administrator' : 'passenger'}`)}</Text>
            </View>
          </View>
        </View>
        {user.rol === 'pasajero' && <View accessibilityRole="summary" style={{ flexDirection: 'row', gap: 8 }}>
          {([
            ['trips', history.data?.vinculos.length], ['requests', history.data?.solicitudes.length], ['favorites', favorites.loading ? undefined : favorites.favorites.length],
          ] as const).map(([key, count]) => <View key={key} accessible accessibilityLabel={`${count ?? '—'} ${t(`profile.stat.${key}`)}`}
            style={{ flex: 1, padding: 12, borderRadius: 12, backgroundColor: theme.paper, borderWidth: 1, borderColor: theme.edge, gap: 2 }}>
            <Text style={{ fontFamily: theme.fonts.display, fontSize: 30, lineHeight: 32, color: theme.ink }}>{count ?? '—'}</Text>
            <Text style={styles.small}>{t(`profile.stat.${key}`)}</Text>
          </View>)}
        </View>}
        {([
          ['groupAccount', [['edit', 'person-outline'], ...(user.rol === 'pasajero' ? [['history', 'time-outline'] as const] : []), ['account', 'lock-closed-outline']]],
          ['groupApp', [['preferences', 'settings-outline'], ['accessibility', 'map-outline']]],
          ['groupSupport', [['privacy', 'shield-checkmark-outline'], ['help', 'help-circle-outline']]],
        ] as const).map(([group, rows]) => <View key={group} style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={[styles.small, { fontFamily: theme.fonts.semibold, textTransform: 'uppercase', letterSpacing: 0.6 }]}>{t(`profile.${group}`)}</Text>
          {rows.map(([value, icon]) => <MenuRow key={value} title={t(`profile.${value}`)} icon={icon} onPress={() => select(value)} />)}
        </View>)}
      </>}
      {!!screenError && <Notice message={screenError} />}
      {feedbackSection === section && !!success && <Animated.View style={pulse}><Notice kind="success" message={success} /></Animated.View>}
      {section === 'edit' && <>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: 14, backgroundColor: theme.paper, borderWidth: 1, borderColor: theme.edge }}>
          <Avatar photoUrl={photoReady && user.tiene_foto ? `${API_URL}/auth/me/foto?v=${photoVersion}` : null} headers={headers} label={user.nombre} size={88} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.label}>{t('profile.photoTitle')}</Text>
            <Text style={styles.small}>{t('profile.photoNote')}</Text>
          </View>
        </View>
        <Field label={t('profile.name')} value={name} onChangeText={setName} error={fieldErrors.nombre} editable={!busy} autoComplete="name" />
        <Button title={t('profile.saveName')} onPress={() => void saveName()} busy={action === 'name'} disabled={busy && action !== 'name'} />
        <Button title={t('profile.photo')} secondary busy={action === 'photo'} disabled={busy && action !== 'photo'} onPress={() => void perform('photo', async () => { const updated = await chooseAndUploadPhoto(); if (updated) { onUserChange(updated); setPhotoVersion(value => value + 1); setSuccess(t('profile.saved')); } })} />
        {user.tiene_foto && <Button title={t('profile.removePhoto')} secondary busy={action === 'removePhoto'} disabled={busy} onPress={() => void removePhoto()} />}
      </>}
      {section === 'history' && <>
        {!history.data && !history.error && <SkeletonRows count={3} />}
        {!!history.error && <Notice message={history.error} stale={!!history.data} retry={history.reload} />}
        {history.data && !history.data.vinculos.length && !history.data.solicitudes.length && <Empty icon="time-outline" title={t('profile.emptyHistory')} text={t('profile.historyHelp')} />}
        {history.data?.vinculos.map(link => <View key={`link-${link.id}`} style={styles.listRow}><View style={styles.grow}>
          <Text style={styles.label}>{t('profile.closed', { line: link.linea, direction: link.sentido })}</Text><Text style={styles.small}>{t('profile.historyDate', { date: date(link.fin ?? link.inicio) })}</Text>
        </View></View>)}
        {history.data?.solicitudes.map(request => <View key={`request-${request.id}`} style={styles.listRow}><View style={styles.grow}>
          <Text style={styles.label}>{t('profile.historyRequest', { id: request.id, name: request.paradero })}</Text><Text style={styles.body}>{t(`profile.state.${request.estado}`)}</Text><Text style={styles.small}>{t('profile.historyDate', { date: date(request.creada_en) })}</Text>
        </View></View>)}
      </>}
      {section === 'preferences' && <>
        <AppearancePreferences busy={busy} perform={run => perform('preferences', run)} />
        <Text style={styles.label}>{t('profile.notifications')}</Text>
        {notifications.loading && <Text accessibilityLiveRegion="polite" aria-live="polite" style={styles.small}>{t('common.loading')}</Text>}
        {(['estado_linea_favorita', 'solicitud'] as NotificationType[]).map(type => <View key={type} style={{ gap: 8 }}>
          <Text style={styles.body}>{t(type === 'solicitud' ? 'profile.requestNotifications' : 'profile.lineNotifications')}</Text>
          <Segmented label={t(type === 'solicitud' ? 'profile.requestNotifications' : 'profile.lineNotifications')} value={notifications.preferences[type] ? 'on' : 'off'} disabled={busy || notifications.loading} onChange={value => void perform('preferences', async () => { await notifications.setPreference(type, value === 'on'); })} options={[{ value: 'on', label: t('profile.yes') }, { value: 'off', label: t('profile.no') }]} />
        </View>)}
        <Text style={styles.small}>{t('profile.notificationHelp')}</Text>
      </>}
      {section === 'accessibility' && <AccessibilitySettings />}
      {section === 'account' && <ProfileAccount user={user} onUserChange={onUserChange} onDeleted={onDeleted} onBusyChange={value => { accountBusy.current = value; }} />}
      {section === 'help' && <ProfileHelp />}
      {section === 'privacy' && <>
        <Text style={styles.body}>{t('profile.privacyText')}</Text>
        <Button title={t('profile.downloadData')} busy={action === 'export'} disabled={busy && action !== 'export'} onPress={() => void exportData()} />
        {user.rol === 'pasajero' && <Button title={t('profile.eraseHistory')} secondary busy={action === 'eraseHistory'} disabled={busy} onPress={() => void eraseHistory()} />}
        <PermissionStatuses />
        {Platform.OS === 'web' ? <Text style={styles.small}>{t('profile.browserPermissions')}</Text>
          : <Button title={t('profile.openSettings')} secondary busy={action === 'openSettings'} disabled={busy && action !== 'openSettings'}
              onPress={() => void perform('openSettings', () => Linking.openSettings())} />}
      </>}
      {!section && <Button title={t('profile.logout')} onPress={() => void logout()} busy={action === 'logout'} disabled={busy} secondary />}
    </Animated.View>
  </View>;
}

/** Language and theme: stored on the device, so they also work without signing in. */
export function AppearancePreferences({ busy, perform }: { busy: boolean; perform: (action: () => Promise<void>) => Promise<void> }) {
  const theme = useTheme(); const styles = useStyles(); const { t, language, setLanguage } = useLanguage();
  return <>
    <Text style={styles.label}>{t('profile.language')}</Text>
    <Segmented label={t('profile.language')} value={language} disabled={busy} onChange={value => void perform(() => setLanguage(value))} options={[{ value: 'es', label: t('profile.spanish') }, { value: 'en', label: t('profile.english') }]} />
    <Text style={styles.label}>{t('profile.theme')}</Text>
    <Segmented label={t('profile.theme')} value={theme.preference} disabled={busy} onChange={value => void perform(() => theme.setPreference(value))} options={[{ value: 'system', label: t('profile.system') }, { value: 'light', label: t('profile.light') }, { value: 'dark', label: t('profile.dark') }]} />
  </>;
}

type PermissionState = 'granted' | 'denied' | 'undetermined' | 'limited' | 'unavailable' | 'loading';
const permissions = ['location', 'notifications', 'photos'] as const;
function PermissionStatuses() {
  const { t } = useLanguage(); const styles = useStyles();
  const [states, setStates] = useState<PermissionState[]>([]);
  useEffect(() => {
    let active = true;
    let revision = 0;
    async function read(permission: (typeof permissions)[number]): Promise<PermissionState> {
      if (Platform.OS === 'web') {
        if (permission === 'notifications' && typeof Notification !== 'undefined') {
          return Notification.permission === 'default' ? 'undetermined' : Notification.permission;
        }
        if (permission !== 'location' || !navigator.permissions) return 'unavailable';
        const { state } = await navigator.permissions.query({ name: 'geolocation' });
        return state === 'prompt' ? 'undetermined' : state;
      }
      if (permission === 'location') return (await getForegroundPermissionsAsync()).status;
      if (permission === 'photos') {
        const result = await getMediaLibraryPermissionsAsync();
        return result.accessPrivileges === 'limited' ? 'limited' : result.status;
      }
      const notifications = await import('expo-notifications');
      const result = await notifications.getPermissionsAsync();
      return result.ios?.status === notifications.IosAuthorizationStatus.PROVISIONAL ? 'limited' : result.status;
    }
    async function refresh() {
      const current = ++revision;
      const results = await Promise.all(permissions.map(permission => read(permission).catch(() => 'unavailable' as const)));
      if (active && current === revision) setStates(results);
    }
    void refresh();
    if (Platform.OS === 'web') {
      window.addEventListener('focus', refresh);
      return () => { active = false; window.removeEventListener('focus', refresh); };
    }
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { active = false; listener.remove(); };
  }, []);
  return <>
    <Text accessibilityRole="header" style={styles.label}>{t('profile.permissions')}</Text>
    {permissions.map((permission, index) => <Text key={permission} style={styles.body}>
      {t('profile.permissionStatus', { permission: t('profile.permission.' + permission), status: t('profile.permission.' + (states[index] ?? 'loading')) })}
    </Text>)}
  </>;
}

export function GuestSettings({ onBack, onLogin }: { onBack: () => void; onLogin: () => void }) {
  const styles = useStyles(); const { t } = useLanguage();
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [section, setSection] = useState<'accessibility' | 'help' | null>(null);
  const heading = useRef<React.ComponentRef<typeof Text>>(null);
  const previous = useRef(section);
  useLayoutEffect(() => {
    if (previous.current !== section) { previous.current = section; focusHeading(heading.current); }
  }, [section]);
  const back = useCallback(() => {
    if (section) setSection(null);
    else onBack();
  }, [section, onBack]);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => subscription.remove();
  }, [back]);
  async function perform(action: () => Promise<void>) {
    if (busy) return; setBusy(true); setError('');
    try { await action(); } catch (reason) { setError((reason as Error).message); } finally { setBusy(false); }
  }
  return <View style={styles.page}>
    <Back onPress={back} />
    <Text key={section ?? 'preferences'} ref={heading} accessible accessibilityRole="header" {...headingFocusProps} style={styles.title}>
      {t('profile.' + (section ?? 'preferences'))}
    </Text>
    {section === 'accessibility' && <AccessibilitySettings />}
    {section === 'help' && <ProfileHelp />}
    {!section && <>
      <AppearancePreferences busy={busy} perform={perform} />
      {!!error && <Notice message={error} />}
      <MenuRow title={t('profile.accessibility')} icon="map-outline" onPress={() => setSection('accessibility')} />
      <MenuRow title={t('profile.help')} icon="help-circle-outline" onPress={() => setSection('help')} />
      <Text style={styles.small}>{t('profile.guestHelp')}</Text>
      <Button secondary title={t('common.login')} onPress={onLogin} />
    </>}
  </View>;
}
