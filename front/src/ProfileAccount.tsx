import React, { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, Text, View } from 'react-native';
import { api, apiJson, ApiError, requestErrorKey } from './api';
import { isGoogleInExpoGo, prepareGoogleOneTap, signInWithGoogle, type GoogleClients } from './googleSignIn';
import { useLanguage } from './i18n';
import { session } from './storage';
import type { SignedInSession, User } from './types';
import { Button, Field, Notice, useStyles } from './ui';

type Contact = 'telefono' | 'correo';
type Destructive = 'unlinkGoogle' | 'removePhone' | 'closeSessions' | 'deleteAccount';
type Action = Destructive | 'google' | 'send' | 'verify' | 'password';
type ErrorInfo = { key: string; field?: string };
const accountErrors: Record<string, string> = {
  GOOGLE_EN_USO: 'profile.googleTaken',
  GOOGLE_INVALIDO: 'auth.googleError',
  GOOGLE_NO_CONFIGURADO: 'auth.googleUnavailable',
  ULTIMO_METODO: 'profile.lastMethod',
  TELEFONO_REGISTRADO: 'auth.phoneTaken',
  TELEFONO_NO_CONFIGURADO: 'auth.smsUnavailable',
  SMS_NO_DISPONIBLE: 'auth.smsUnavailable',
  CORREO_REGISTRADO: 'auth.emailTaken',
  CORREO_NO_CONFIGURADO: 'profile.mailUnavailable',
  CORREO_NO_DISPONIBLE: 'profile.mailUnavailable',
  VIAJE_ACTIVO: 'profile.activeTrip',
};

function accountError(reason: unknown, action: Action): ErrorInfo {
  if (reason instanceof ApiError) {
    if (reason.code === 'CONTRASENA_INCORRECTA') {
      return action === 'password'
        ? { key: 'profile.wrongCurrent', field: 'actual' }
        : { key: 'profile.wrongDeletePassword', field: 'contrasena' };
    }
    const key = accountErrors[reason.code ?? ''];
    if (key) return { key };
    for (const [field, key] of [
      ['codigo', 'profile.invalidCode'], ['telefono', 'profile.invalidPhone'],
      ['correo', 'profile.invalidEmail'], ['nueva', 'profile.passwordHelp'],
      ['confirmacion', 'profile.passwordMismatch'],
    ] as const) {
      if (reason.fields[field]) return { key, field };
    }
  }
  return { key: action === 'google' && !(reason instanceof ApiError) ? 'auth.googleError' : requestErrorKey(reason) };
}

export function ProfileAccount({ user, onUserChange, onDeleted, onBusyChange }: {
  user: User; onUserChange: (user: User) => void; onDeleted: () => Promise<void>; onBusyChange: (busy: boolean) => void;
}) {
  const { t } = useLanguage();
  const styles = useStyles();
  const [action, setAction] = useState<Action | null>(null);
  const [error, setError] = useState<ErrorInfo | null>(null);
  const [success, setSuccess] = useState('');
  const [feedbackAction, setFeedbackAction] = useState<Action | null>(null);
  const [confirm, setConfirm] = useState<Destructive | null>(null);
  const [deleteText, setDeleteText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [contact, setContact] = useState<Contact | null>(null);
  const [input, setInput] = useState('');
  const [challenge, setChallenge] = useState<{ address: string; dev: boolean } | null>(null);
  const [code, setCode] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const lock = useRef(false);
  const confirmationHeading = useRef<React.ComponentRef<typeof Text>>(null);
  const webGoogle = useRef<ReturnType<typeof prepareGoogleOneTap> | null>(null);
  const busy = action !== null;
  const hasPassword = user.tiene_contrasena;

  useEffect(() => {
    if (!resendAt) return;
    const timer = setTimeout(() => setResendAt(0), Math.max(0, resendAt - Date.now()));
    return () => clearTimeout(timer);
  }, [resendAt]);
  useEffect(() => () => webGoogle.current?.cancel(), []);
  useLayoutEffect(() => {
    if (!confirm || confirm === 'deleteAccount' || !confirmationHeading.current) return;
    if (Platform.OS === 'web') confirmationHeading.current.focus();
    else AccessibilityInfo.sendAccessibilityEvent(confirmationHeading.current, 'focus');
  }, [confirm]);

  function resetFeedback() { setError(null); setSuccess(''); }
  function startContact(value: Contact | null) {
    resetFeedback(); setConfirm(null); setContact(value);
    webGoogle.current?.cancel(); webGoogle.current = null;
    setInput(value ? user[value] ?? '' : ''); setChallenge(null); setCode(''); setResendAt(0);
  }
  function ask(value: Destructive | null) {
    startContact(null); setConfirm(value); setDeleteText(''); setDeletePassword('');
  }
  async function perform(kind: Action, run: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; onBusyChange(true);
    setAction(kind); setFeedbackAction(kind); resetFeedback();
    try { await run(); }
    catch (reason) { setError(accountError(reason, kind)); }
    finally { lock.current = false; onBusyChange(false); setAction(null); }
  }
  function apply(result: { usuario: User }, message = 'profile.saved') {
    onUserChange(result.usuario); setSuccess(message);
  }
  async function linkGoogle(id_token: string) {
    apply(await api<{ usuario: User }>('/auth/me/google', { id_token }));
  }
  const onGoogleCredential = useEffectEvent((credential: string) => {
    webGoogle.current?.cancel();
    webGoogle.current = null;
    if (!user.google) void perform('google', () => linkGoogle(credential));
  });
  function openGoogle() {
    ask(null);
    if (isGoogleInExpoGo) { setFeedbackAction('google'); setError({ key: 'auth.googleExpoGo' }); return; }
    void perform('google', async () => {
      const { google } = await api<{ google: GoogleClients | null }>('/auth/proveedores');
      const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';
      if (!google?.web || !google[platform]) { setError({ key: 'auth.googleUnavailable' }); return; }
      if (platform === 'web') {
        webGoogle.current?.cancel();
        webGoogle.current = prepareGoogleOneTap(google.web, credential => onGoogleCredential(credential));
        await webGoogle.current.prompt();
      } else {
        const token = await signInWithGoogle(google);
        if (token) await linkGoogle(token);
      }
    });
  }
  function sendCode() {
    if (!contact || lock.current || (challenge && Date.now() < resendAt)) return;
    const raw = input.replace(/[\s()-]/g, '');
    const address = challenge?.address ?? (contact === 'correo' ? input.trim().toLowerCase() : raw.startsWith('+') ? raw : '+56' + raw);
    if (contact === 'telefono' ? !/^\+[1-9]\d{7,14}$/.test(address) : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError({ key: contact === 'telefono' ? 'profile.invalidPhone' : 'profile.invalidEmail', field: contact });
      return;
    }
    void perform('send', async () => {
      const path = contact === 'telefono' ? '/auth/telefono/codigo' : '/auth/me/correo/codigo';
      const result = await api<{ modo: string }>(path, { [contact]: address });
      setChallenge({ address, dev: result.modo === 'dev' }); setCode(''); setResendAt(Date.now() + 30000);
    });
  }
  function verifyCode() {
    if (!contact || !challenge || !/^\d{6}$/.test(code)) return;
    void perform('verify', async () => {
      const result = await api<{ usuario: User }>('/auth/me/' + contact, { [contact]: challenge.address, codigo: code });
      startContact(null); apply(result);
    });
  }
  function changePassword() {
    webGoogle.current?.cancel(); webGoogle.current = null;
    setConfirm(null);
    void perform('password', async () => {
      const result = await api<SignedInSession>('/auth/contrasena', {
        ...(hasPassword ? { actual: current } : {}), nueva: password, confirmacion: passwordConfirmation,
      });
      await session.set(result.token);
      setCurrent(''); setPassword(''); setPasswordConfirmation('');
      apply(result, hasPassword ? 'profile.changed' : 'profile.passwordCreated');
    });
  }
  function confirmAction() {
    if (!confirm) return;
    void perform(confirm, async () => {
      if (confirm === 'deleteAccount') {
        await apiJson('/auth/me', 'DELETE', { confirmacion: deleteText, ...(hasPassword ? { contrasena: deletePassword } : {}) });
        await onDeleted();
      } else if (confirm === 'closeSessions') {
        const result = await api<SignedInSession>('/auth/me/cerrar-sesiones', {});
        await session.set(result.token); apply(result, 'profile.sessionsClosed');
      } else {
        const path = confirm === 'unlinkGoogle' ? '/auth/me/google' : '/auth/me/telefono';
        apply(await apiJson<{ usuario: User }>(path, 'DELETE'));
      }
      setConfirm(null); setDeleteText(''); setDeletePassword('');
    });
  }
  const fieldError = (field: string) => error?.field === field ? t(error.key) : undefined;
  function feedback(...actions: Action[]) {
    if (!feedbackAction || !actions.includes(feedbackAction)) return null;
    if (error && !error.field) return <Notice message={t(error.key)} />;
    return success ? <Notice kind="success" message={t(success)} /> : null;
  }
  function confirmation(kind: Destructive) {
    return confirm === kind && <View style={{ gap: 12 }}>
      <Text ref={confirmationHeading} accessible {...(Platform.OS === 'web' ? { tabIndex: -1 } : {})} style={styles.body}>
        {t('profile.confirm.' + kind)}
      </Text>
      {kind === 'deleteAccount' && <>
        <Field autoFocus label={t('profile.deleteText')} value={deleteText} onChangeText={setDeleteText} editable={!busy} autoCapitalize="characters" autoCorrect={false} />
        {hasPassword && <Field label={t('profile.currentPassword')} value={deletePassword} onChangeText={setDeletePassword} editable={!busy} secureTextEntry autoComplete="current-password" error={fieldError('contrasena')} />}
      </>}
      <Button title={t('profile.confirmAction')} busy={action === kind} disabled={(busy && action !== kind) ||
        (kind === 'deleteAccount' && (deleteText !== 'ELIMINAR' || (hasPassword && !deletePassword)))} onPress={confirmAction} />
      <Button secondary title={t('common.cancel')} disabled={busy} onPress={() => ask(null)} />
    </View>;
  }
  const phone = contact === 'telefono';
  return <>
    <Text accessibilityRole="header" style={styles.label}>{t('profile.signInMethods')}</Text>
    <Text style={styles.body}>{t('profile.googleStatus', { status: t(user.google ? 'profile.linked' : 'profile.unlinked') })}</Text>
    <Button secondary title={t(user.google ? 'profile.unlinkGoogle' : 'profile.linkGoogle')} busy={action === 'google'} disabled={busy && action !== 'google'}
      onPress={() => user.google ? ask('unlinkGoogle') : openGoogle()} />
    {confirmation('unlinkGoogle')}
    {feedback('google', 'unlinkGoogle')}
    <Text style={styles.body}>{user.telefono ? t('profile.phoneMethod', { phone: user.telefono }) : t('profile.noPhone')}</Text>
    <Button secondary title={t(user.telefono ? 'profile.changePhone' : 'profile.addPhone')} disabled={busy} expanded={phone} onPress={() => startContact('telefono')} />
    {user.telefono && <Button secondary title={t('profile.removePhone')} disabled={busy} onPress={() => ask('removePhone')} />}
    {confirmation('removePhone')}
    {feedback('removePhone')}
    <Text style={styles.body}>{user.correo ? t('profile.emailStatus', { email: user.correo }) : t('profile.noEmail')}</Text>
    <Button secondary title={t(user.correo ? 'profile.changeEmail' : 'profile.addEmail')} disabled={busy} expanded={contact === 'correo'} onPress={() => startContact('correo')} />
    {contact && <View style={{ gap: 12 }}>
      {challenge ? <>
        <Notice kind="info" message={t(challenge.dev ? 'profile.devCode' : 'profile.sentCode', { address: challenge.address })} />
        <Field key="code" autoFocus label={t('profile.code')} value={code} onChangeText={value => setCode(value.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad" autoComplete="one-time-code" editable={!busy} error={fieldError('codigo')} />
        <Button title={t('profile.verifyCode')} busy={action === 'verify'} disabled={(busy && action !== 'verify') || code.length !== 6} onPress={verifyCode} />
        <Button secondary title={t(resendAt ? 'profile.resendWait' : 'profile.resendCode')} busy={action === 'send'}
          disabled={!!resendAt || (busy && action !== 'send')} onPress={sendCode} />
      </> : <>
        <Field key={contact} autoFocus label={t(phone ? 'profile.phone' : 'profile.email')} value={input} onChangeText={setInput}
          keyboardType={phone ? 'phone-pad' : 'email-address'} autoComplete={phone ? 'tel' : 'email'} autoCapitalize="none" autoCorrect={false} editable={!busy} error={fieldError(contact)} />
        <Button title={t('profile.sendCode')} busy={action === 'send'} disabled={(busy && action !== 'send') || !input.trim()} onPress={sendCode} />
      </>}
      <Button secondary title={t('common.cancel')} disabled={busy} onPress={() => startContact(null)} />
    </View>}
    {feedback('send', 'verify')}
    <Text accessibilityRole="header" style={styles.label}>{t(hasPassword ? 'profile.passwordSet' : 'profile.noPassword')}</Text>
    <Notice kind="info" message={t(hasPassword ? 'profile.warning' : 'profile.createPasswordNotice')} />
    {user.correo ? <>
      {hasPassword && <Field label={t('profile.currentPassword')} value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" error={fieldError('actual')} editable={!busy} />}
      <Field label={t('profile.newPassword')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" error={fieldError('nueva')} editable={!busy} />
      <Text style={styles.small}>{t('profile.passwordHelp')}</Text>
      <Field label={t('profile.confirmPassword')} value={passwordConfirmation} onChangeText={setPasswordConfirmation} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" error={fieldError('confirmacion')} editable={!busy} />
      <Button title={t(hasPassword ? 'profile.changePassword' : 'profile.createPassword')} busy={action === 'password'}
        disabled={(busy && action !== 'password') || !password || !passwordConfirmation || (hasPassword && !current)} onPress={changePassword} />
    </> : <Text style={styles.small}>{t('profile.passwordNeedsEmail')}</Text>}
    {feedback('password')}
    <Button secondary title={t('profile.closeSessions')} disabled={busy} onPress={() => ask('closeSessions')} />
    {confirmation('closeSessions')}
    {feedback('closeSessions')}
    {user.rol === 'pasajero' && <Button secondary title={t('profile.deleteAccount')} disabled={busy} onPress={() => ask('deleteAccount')} />}
    {confirmation('deleteAccount')}
    {feedback('deleteAccount')}
  </>;
}
