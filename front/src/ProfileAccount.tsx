import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Animated, Platform, Text, View } from 'react-native';
import { api, apiJson, ApiError, requestErrorKey } from './api';
import { isGoogleInExpoGo, prepareGoogleOneTap, signInWithGoogle, type GoogleClients } from './googleSignIn';
import { useLanguage } from './i18n';
import { session } from './storage';
import type { SignedInSession, User } from './types';
import { Button, Field, Notice, useStyles } from './ui';
import { useConfirm, usePulse, type ConfirmOptions } from './confirm';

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
        : { key: 'profile.wrongDeletePassword' };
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
  const confirm = useConfirm();
  const [action, setAction] = useState<Action | null>(null);
  const [error, setError] = useState<ErrorInfo | null>(null);
  const [success, setSuccess] = useState('');
  const pulse = usePulse(success);
  const [feedbackAction, setFeedbackAction] = useState<Action | null>(null);
  const [editingPassword, setEditingPassword] = useState(false);
  const [contact, setContact] = useState<Contact | null>(null);
  const [input, setInput] = useState('');
  const [challenge, setChallenge] = useState<{ address: string; dev: boolean } | null>(null);
  const [code, setCode] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const lock = useRef(false);
  const webGoogle = useRef<ReturnType<typeof prepareGoogleOneTap> | null>(null);
  const busy = action !== null;
  const hasPassword = user.tiene_contrasena;

  useEffect(() => {
    if (!resendAt) return;
    const timer = setTimeout(() => setResendAt(0), Math.max(0, resendAt - Date.now()));
    return () => clearTimeout(timer);
  }, [resendAt]);
  useEffect(() => () => webGoogle.current?.cancel(), []);

  function resetFeedback() { setError(null); setSuccess(''); }
  function startContact(value: Contact | null) {
    resetFeedback(); setContact(value);
    webGoogle.current?.cancel(); webGoogle.current = null;
    setInput(value ? user[value] ?? '' : ''); setChallenge(null); setCode(''); setResendAt(0);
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
    startContact(null);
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
  async function sendCode() {
    if (!contact || lock.current || (challenge && Date.now() < resendAt)) return;
    const raw = input.replace(/[\s()-]/g, '');
    const address = challenge?.address ?? (contact === 'correo' ? input.trim().toLowerCase() : raw.startsWith('+') ? raw : '+56' + raw);
    if (contact === 'telefono' ? !/^\+[1-9]\d{7,14}$/.test(address) : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setError({ key: contact === 'telefono' ? 'profile.invalidPhone' : 'profile.invalidEmail', field: contact });
      return;
    }
    if (!challenge && !await confirm({
      title: t('profile.' + (contact === 'telefono' ? user.telefono ? 'changePhone' : 'addPhone' : user.correo ? 'changeEmail' : 'addEmail')),
      message: t('profile.confirm.contact'), confirmLabel: t('profile.sendCode'),
      details: [{ label: t(contact === 'telefono' ? 'profile.phone' : 'profile.email'), before: user[contact] || t('profile.notSet'), after: address }],
    })) return;
    await perform('send', async () => {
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
  const passwordAction = t(hasPassword ? 'profile.changePassword' : 'profile.createPassword');
  function startPassword() {
    resetFeedback();
    setEditingPassword(true);
  }
  function closePassword() {
    setCurrent(''); setPassword(''); setPasswordConfirmation(''); setEditingPassword(false);
  }
  // Confirm when the change is committed, not when the form opens.
  async function changePassword() {
    if (!await confirm({
      title: passwordAction, message: t(hasPassword ? 'profile.warning' : 'profile.createPasswordNotice'),
      confirmLabel: passwordAction,
      details: [{ label: t('auth.password'), before: t(hasPassword ? 'profile.passwordSet' : 'profile.noPassword'), after: t('profile.newPassword') }],
    })) return;
    webGoogle.current?.cancel(); webGoogle.current = null;
    void perform('password', async () => {
      const result = await api<SignedInSession>('/auth/contrasena', {
        ...(hasPassword ? { actual: current } : {}), nueva: password, confirmacion: passwordConfirmation,
      });
      await session.set(result.token);
      closePassword();
      apply(result, hasPassword ? 'profile.changed' : 'profile.passwordCreated');
    });
  }
  async function confirmAction(kind: Destructive) {
    const summaries = {
      unlinkGoogle: { label: t('profile.googleMethod'), before: t('profile.linked'), after: t('profile.unlinked') },
      removePhone: { label: t('profile.phone'), before: user.telefono ?? t('profile.notSet'), after: t('profile.notSet') },
      closeSessions: { label: t('profile.otherSessions'), before: t('profile.sessionOpen'), after: t('profile.sessionClosed') },
      deleteAccount: { label: t('profile.account'), before: user.correo ?? user.telefono ?? user.nombre, after: t('profile.accountDeleted') },
    };
    const options: ConfirmOptions = {
      title: t('profile.' + kind), message: t('profile.confirm.' + kind), tone: 'danger',
      confirmLabel: t('common.confirm'), details: [summaries[kind]],
    };
    let deletePassword: string | undefined;
    if (kind === 'deleteAccount') {
      options.typeToConfirm = 'ELIMINAR';
      if (hasPassword) {
        const result = await confirm({ ...options, requirePassword: true });
        if (!result.ok) return;
        deletePassword = result.password;
      } else if (!await confirm(options)) return;
    } else if (!await confirm(options)) return;
    startContact(null);
    closePassword();
    await perform(kind, async () => {
      if (kind === 'deleteAccount') {
        await apiJson('/auth/me', 'DELETE', { confirmacion: options.typeToConfirm, ...(hasPassword ? { contrasena: deletePassword } : {}) });
        await onDeleted();
      } else if (kind === 'closeSessions') {
        const result = await api<SignedInSession>('/auth/me/cerrar-sesiones', {});
        await session.set(result.token); apply(result, 'profile.sessionsClosed');
      } else {
        const path = kind === 'unlinkGoogle' ? '/auth/me/google' : '/auth/me/telefono';
        apply(await apiJson<{ usuario: User }>(path, 'DELETE'));
      }
    });
  }
  const fieldError = (field: string) => error?.field === field ? t(error.key) : undefined;
  function feedback(...actions: Action[]) {
    if (!feedbackAction || !actions.includes(feedbackAction)) return null;
    if (error && !error.field) return <Notice message={t(error.key)} />;
    return success ? <Animated.View style={pulse}><Notice kind="success" message={t(success)} /></Animated.View> : null;
  }
  const phone = contact === 'telefono';
  return <>
    <Text accessibilityRole="header" style={styles.label}>{t('profile.signInMethods')}</Text>
    <Text style={styles.body}>{t('profile.googleStatus', { status: t(user.google ? 'profile.linked' : 'profile.unlinked') })}</Text>
    <Button secondary title={t(user.google ? 'profile.unlinkGoogle' : 'profile.linkGoogle')} busy={action === 'google'} disabled={busy && action !== 'google'}
      onPress={() => user.google ? void confirmAction('unlinkGoogle') : openGoogle()} />
    {feedback('google', 'unlinkGoogle')}
    <Text style={styles.body}>{user.telefono ? t('profile.phoneMethod', { phone: user.telefono }) : t('profile.noPhone')}</Text>
    <Button secondary title={t(user.telefono ? 'profile.changePhone' : 'profile.addPhone')} disabled={busy} expanded={phone} onPress={() => startContact('telefono')} />
    {user.telefono && <Button secondary title={t('profile.removePhone')} busy={action === 'removePhone'} disabled={busy} onPress={() => void confirmAction('removePhone')} />}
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
    {!user.correo ? <Text style={styles.small}>{t('profile.passwordNeedsEmail')}</Text> : editingPassword ? <>
      {hasPassword && <Field autoFocus label={t('profile.currentPassword')} value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password" error={fieldError('actual')} editable={!busy} />}
      <Field autoFocus={!hasPassword} label={t('profile.newPassword')} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" error={fieldError('nueva')} editable={!busy} />
      <Text style={styles.small}>{t('profile.passwordHelp')}</Text>
      <Field label={t('profile.confirmPassword')} value={passwordConfirmation} onChangeText={setPasswordConfirmation} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="new-password" error={fieldError('confirmacion')} editable={!busy} />
      <Button title={passwordAction} busy={action === 'password'}
        disabled={(busy && action !== 'password') || !password || !passwordConfirmation || (hasPassword && !current)} onPress={() => void changePassword()} />
      <Button secondary title={t('common.cancel')} disabled={busy} onPress={() => { closePassword(); resetFeedback(); }} />
    </> : <Button title={passwordAction} onPress={startPassword} disabled={busy} />}
    {feedback('password')}
    <Button secondary title={t('profile.closeSessions')} busy={action === 'closeSessions'} disabled={busy} onPress={() => void confirmAction('closeSessions')} />
    {feedback('closeSessions')}
    {user.rol === 'pasajero' && <Button secondary title={t('profile.deleteAccount')} busy={action === 'deleteAccount'} disabled={busy} onPress={() => void confirmAction('deleteAccount')} />}
    {feedback('deleteAccount')}
  </>;
}
