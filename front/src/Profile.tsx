import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, BackHandler, Keyboard, Platform, Text, View } from 'react-native';
import type { NotificationType, TripHistoryResponse, User } from './types';
import { API_URL, api, apiJson, ApiError } from './api';
import { session } from './storage';
import { Avatar, Back, Button, Empty, Field, SkeletonRows, MenuRow, Notice, Segmented, useStyles } from './ui';
import { useTheme } from './theme';
import { useLanguage } from './i18n';
import './i18n/profile';
import { chooseAndUploadPhoto } from './PhotoStep';
import { useNotificationPreferences } from './notify';
import { useResource } from './useResource';
import { motion, useNativeDriver, useReducedMotion } from './motion';
export type ProfileProps = { user: User; onUserChange: (user: User) => void; onLogout: () => Promise<void>; onBack: () => void; onFavorites?: () => void; section: ProfileSection | null; onSectionChange: (section: ProfileSection | null) => void };
export type ProfileSection = 'edit' | 'history' | 'preferences' | 'privacy' | 'security';
type Action = 'name' | 'photo' | 'removePhoto' | 'preferences' | 'password' | 'logout';
const headingFocusProps = Platform.OS === 'web' ? { tabIndex: -1 } : {};
export function Profile({ user, onUserChange, onLogout, onBack, onFavorites, section, onSectionChange }: ProfileProps) {
  const styles = useStyles(); const { t, language, error: languageError } = useLanguage();
  const { storageError } = useTheme();
  const notifications = useNotificationPreferences();
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(1)).current;
  const previousSection = useRef(section);
  const heading = useRef<React.ComponentRef<typeof Text>>(null);
  const [name, setName] = useState(user.nombre); const [actual, setActual] = useState(''); const [password, setPassword] = useState(''); const [confirmation, setConfirmation] = useState('');
  const [action, setAction] = useState<Action | null>(null); const busy = action !== null;
  const [feedbackSection, setFeedbackSection] = useState(section);
  const [error, setError] = useState(''); const [success, setSuccess] = useState(''); const [fields, setFields] = useState<Record<string, string>>({});
  const [photoVersion, setPhotoVersion] = useState(0); const [headers, setHeaders] = useState<Record<string, string>>(); const [photoReady, setPhotoReady] = useState(false);
  const history = useResource<TripHistoryResponse>(section === 'history' && user.rol === 'pasajero' ? '/viaje/historial' : null);
  const [photoError, setPhotoError] = useState('');
  const hasPassword = user.tiene_contrasena;
  useEffect(() => { let active = true; setPhotoReady(false); setPhotoError('');
    session.get().then(token => { if (active) { setHeaders(token && Platform.OS !== 'web' ? { Authorization: `Bearer ${token}` } : undefined); setPhotoReady(true); } }).catch(reason => { if (active) setPhotoError((reason as Error).message); });
    return () => { active = false; };
  }, [user, photoVersion]);
  useLayoutEffect(() => {
    if (previousSection.current === section) return;
    previousSection.current = section;
    if (heading.current) {
      if (Platform.OS === 'web') heading.current.focus();
      else AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
    }
    if (reduced) return;
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, duration: motion.screen, easing: motion.easing, useNativeDriver });
    animation.start();
    return () => { animation.stop(); progress.setValue(1); };
  }, [section, reduced, progress]);
  const select = useCallback((value: ProfileSection | null) => {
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
    if (busy) return;
    if (Platform.OS !== 'web') Keyboard.dismiss();
    setAction(kind); setFeedbackSection(section); setError(''); setSuccess(''); setFields({});
    try { await run(); }
    catch (reason) { const failure = reason as Error; if (reason instanceof ApiError) setFields(reason.fields); setError(failure.message); }
    finally { setAction(null); }
  }
  async function saveName() { await perform('name', async () => {
    const result = await apiJson<{ usuario: User }>('/auth/me', 'PATCH', { nombre: name }); onUserChange(result.usuario); setSuccess(t('profile.saved'));
  }); }
  async function changePassword() {
    await perform('password', async () => {
      try {
        const result = await api<{ token: string; usuario: User }>('/auth/contrasena', {
          ...(hasPassword ? { actual } : {}), nueva: password, confirmacion: confirmation,
        });
        await session.set(result.token); onUserChange(result.usuario); setActual(''); setPassword(''); setConfirmation('');
        setSuccess(t(hasPassword ? 'profile.changed' : 'profile.passwordCreated'));
      } catch (reason) {
        if (!(reason instanceof ApiError) || reason.code !== 'CONTRASENA_INCORRECTA') throw reason;
        setFields({ actual: t('profile.wrongCurrent') });
      }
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
        <Avatar photoUrl={photoReady && user.tiene_foto ? `${API_URL}/auth/me/foto?v=${photoVersion}` : null} headers={headers} label={user.nombre} size={80} />
        <View style={{ gap: 6 }}>
          <Text ref={heading} accessible accessibilityRole="header" {...headingFocusProps} style={styles.title}>{user.nombre}</Text>
          <Text style={styles.body}>{user.correo ?? user.telefono}</Text>
          <Text style={styles.small}>{t(`common.${user.rol === 'conductor' ? 'driver' : user.rol === 'administrador' ? 'administrator' : 'passenger'}`)}</Text>
        </View>
        <View style={{ gap: 8 }}>
          <MenuRow title={t('profile.edit')} icon="person-outline" onPress={() => select('edit')} />
          {onFavorites && <MenuRow title={t('profile.favorites')} icon="heart-outline" onPress={onFavorites} />}
          {user.rol === 'pasajero' && <MenuRow title={t('profile.history')} icon="time-outline" onPress={() => select('history')} />}
          {([
            ['preferences', 'settings-outline'], ['privacy', 'shield-checkmark-outline'], ['security', 'lock-closed-outline'],
          ] as const).map(([value, icon]) => <MenuRow key={value} title={t(`profile.${value}`)} icon={icon} onPress={() => select(value)} />)}
        </View>
      </>}
      {!!screenError && <Notice message={screenError} />}
      {feedbackSection === section && !!success && <Notice kind="success" message={success} />}
      {section === 'edit' && <>
        <Field label={t('profile.name')} value={name} onChangeText={setName} error={fieldErrors.nombre} editable={!busy} autoComplete="name" />
        <Button title={t('profile.saveName')} onPress={() => void saveName()} busy={action === 'name'} disabled={busy && action !== 'name'} />
        <Button title={t('profile.photo')} secondary busy={action === 'photo'} disabled={busy && action !== 'photo'} onPress={() => void perform('photo', async () => { const updated = await chooseAndUploadPhoto(); if (updated) { onUserChange(updated); setPhotoVersion(value => value + 1); setSuccess(t('profile.saved')); } })} />
        <Button title={t('profile.removePhoto')} secondary busy={action === 'removePhoto'} disabled={busy && action !== 'removePhoto'} onPress={() => void perform('removePhoto', async () => { await apiJson('/auth/me/foto', 'DELETE'); setPhotoVersion(value => value + 1); onUserChange({ ...user, tiene_foto: false }); setSuccess(t('profile.saved')); })} />
      </>}
      {section === 'history' && <>
        {!history.data && !history.error && <SkeletonRows count={3} />}
        {!!history.error && <Notice message={history.error} stale={!!history.data} retry={history.reload} />}
        {history.data && !history.data.vinculos.length && !history.data.solicitudes.length && <Empty title={t('profile.emptyHistory')} text={t('profile.historyHelp')} />}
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
      {section === 'privacy' && <Text style={styles.body}>{t('profile.privacyText')}</Text>}
      {section === 'security' && <>
        <View style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={styles.label}>{t('profile.signInMethods')}</Text>
          {user.google && <Text style={styles.body}>{t('profile.googleMethod')}</Text>}
          {user.telefono && <Text style={styles.body}>{t('profile.phoneMethod', { phone: user.telefono })}</Text>}
          {user.correo && hasPassword && <Text style={styles.body}>{t('profile.emailMethod', { email: user.correo })}</Text>}
        </View>
        <Notice kind="info" message={t(hasPassword ? 'profile.warning' : 'profile.createPasswordNotice')} />
        {!user.correo && <Text style={styles.small}>{t('profile.passwordNeedsEmail')}</Text>}
        {hasPassword && <Field label={t('profile.currentPassword')} value={actual} onChangeText={setActual} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" error={fieldErrors.actual} editable={!busy} />}
        <Field label={t('profile.newPassword')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" error={fieldErrors.nueva} editable={!busy} />
        <Text style={styles.small}>{t('profile.passwordHelp')}</Text>
        <Field label={t('profile.confirmPassword')} value={confirmation} onChangeText={setConfirmation} secureTextEntry autoCapitalize="none" autoCorrect={false} error={fieldErrors.confirmacion} editable={!busy} />
        <Button title={t(hasPassword ? 'profile.changePassword' : 'profile.createPassword')} onPress={() => void changePassword()} busy={action === 'password'} disabled={busy && action !== 'password'} />
      </>}
      {!section && <Button title={t('profile.logout')} onPress={() => void perform('logout', onLogout)} busy={action === 'logout'} disabled={busy && action !== 'logout'} secondary />}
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

/** Settings for visitors without an account: appearance only (notifications and data need a session). */
export function GuestSettings({ onBack, onLogin }: { onBack: () => void; onLogin: () => void }) {
  const styles = useStyles(); const { t } = useLanguage();
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function perform(action: () => Promise<void>) {
    if (busy) return; setBusy(true); setError('');
    try { await action(); } catch (reason) { setError((reason as Error).message); } finally { setBusy(false); }
  }
  return <View style={styles.page}>
    <Back onPress={onBack} />
    <Text accessibilityRole="header" style={styles.title}>{t('profile.preferences')}</Text>
    <AppearancePreferences busy={busy} perform={perform} />
    {!!error && <Notice message={error} />}
    <Text style={styles.small}>{t('profile.guestHelp')}</Text>
    <Button secondary title={t('common.login')} onPress={onLogin} />
  </View>;
}
