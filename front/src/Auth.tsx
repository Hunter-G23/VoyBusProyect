import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, Platform, Text, View } from 'react-native';
import { isRunningInExpoGo } from 'expo';
import { exchangeCodeAsync, makeRedirectUri } from 'expo-auth-session';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { api, ApiError } from './api';
import { session } from './storage';
import type { User } from './types';
import { Back, Button, Field, Notice, useStyles } from './ui';
import { useLanguage } from './i18n';
import { useTheme } from './theme';
import './i18n/auth';
import { PhotoStep } from './PhotoStep';

WebBrowser.maybeCompleteAuthSession();

type SmsMode = 'twilio' | 'dev';
type GoogleClients = Partial<Record<'web' | 'ios' | 'android', string>>;
type Providers = { google: GoogleClients | null; telefono: { modo: SmsMode } | null };
type SignedIn = { token: string; usuario: User };
type PhoneVerification = (SignedIn & { nuevo: false }) | { nuevo: true; registro: string };
type Step = 'login' | 'register' | 'phone' | 'code' | 'name';
type Action = 'email' | 'google' | 'send' | 'resend' | 'verify' | 'name';

const errorKeys: Record<string, string> = {
  CORREO_REGISTRADO: 'emailTaken',
  CUENTA_GOOGLE_DISTINTA: 'googleConflict',
  TELEFONO_REGISTRADO: 'phoneTaken',
  CREDENCIALES_INVALIDAS: 'invalidCredentials',
  GOOGLE_INVALIDO: 'googleError',
  GOOGLE_NO_CONFIGURADO: 'googleUnavailable',
  SMS_NO_DISPONIBLE: 'smsUnavailable',
  TELEFONO_NO_CONFIGURADO: 'smsUnavailable',
  DATOS_INVALIDOS: 'invalidFields',
};

function GoogleButton({ clients, clientId, busy, disabled, run }: {
  clients: GoogleClients; clientId: string; busy: boolean; disabled: boolean;
  run: (getToken: () => Promise<string | undefined>) => void;
}) {
  const { t } = useLanguage();
  const redirectUri = Platform.OS === 'ios'
    ? `com.googleusercontent.apps.${clientId.split('.')[0]}:/oauthredirect`
    : Platform.OS === 'android' ? 'cl.ucn.voybus:/oauthredirect' : `${makeRedirectUri()}/`;
  const [request, , prompt] = Google.useIdTokenAuthRequest({
    webClientId: clients.web,
    iosClientId: clients.ios,
    androidClientId: clients.android,
    selectAccount: true,
    redirectUri,
    shouldAutoExchangeCode: false,
  });
  return <Button title={t('auth.google')} secondary busy={busy} disabled={disabled || !request}
    onPress={() => run(async () => {
      if (!request) return;
      const result = await prompt();
      if (result.type === 'cancel' || result.type === 'dismiss') return;
      if (result.type !== 'success') throw new Error();
      if (result.params.id_token) return result.params.id_token;
      if (!result.params.code || !request.codeVerifier) throw new Error();
      const tokens = await exchangeCodeAsync({
        clientId, code: result.params.code, redirectUri,
        extraParams: { code_verifier: request.codeVerifier },
      }, Google.discovery);
      if (!tokens.idToken) throw new Error();
      return tokens.idToken;
    })} />;
}

export function Auth({ onDone, onBack }: { onDone: (user: User, linked?: boolean) => void; onBack: () => void }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const theme = useTheme();
  const [step, setStep] = useState<Step>('login');
  const [providers, setProviders] = useState<Providers | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [show, setShow] = useState(false);
  const [createdEmail, setCreatedEmail] = useState<string | null>(null);
  const [photoUser, setPhotoUser] = useState<User | null>(null);
  const [phoneInput, setPhoneInput] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [registration, setRegistration] = useState('');
  const [smsMode, setSmsMode] = useState<SmsMode | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [action, setAction] = useState<Action | null>(null);
  const [error, setError] = useState<ApiError | 'google' | null>(null);
  const [codeFormatError, setCodeFormatError] = useState(false);
  const lock = useRef(false);
  const busy = action !== null;
  const register = step === 'register';
  const emailStep = step === 'login' || register;
  const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';
  const googleClientId = providers?.google?.[platform];

  useEffect(() => {
    let active = true;
    void api<Providers>('/auth/proveedores').then(value => { if (active) setProviders(value); }).catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!resendAt) return;
    function tick() {
      const remaining = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) setResendAt(0);
    }
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [resendAt]);

  function go(next: Step) {
    setError(null);
    setCodeFormatError(false);
    setShow(false);
    setStep(next);
  }
  function restartPhone() {
    setResendAt(0);
    setSeconds(0);
    setCode('');
    go('phone');
  }
  function back() {
    if (lock.current) return;
    if (step === 'login') onBack();
    else if (step === 'name') restartPhone();
    else go(step === 'code' ? 'phone' : 'login');
  }
  useEffect(() => {
    if (Platform.OS !== 'android' || photoUser) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => subscription.remove();
  }, [step, onBack, photoUser]);

  async function perform(kind: Action, run: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setAction(kind);
    setError(null);
    setCodeFormatError(false);
    if (Platform.OS !== 'web') Keyboard.dismiss();
    try { await run(); }
    catch (reason) {
      setError(reason instanceof ApiError ? reason : kind === 'google' ? 'google' : new ApiError('', 500));
    } finally {
      lock.current = false;
      setAction(null);
    }
  }
  async function finish(result: SignedIn, isNew = false, linked = false) {
    await session.set(result.token);
    if (isNew) setPhotoUser(result.usuario);
    else onDone(result.usuario, linked);
  }
  function submitEmail() {
    void perform('email', async () => {
      const credentials = { correo: email, contrasena: password };
      if (register) {
        await api('/auth/registro', { ...credentials, nombre: name, confirmacion: confirmation });
        setCreatedEmail(email.trim().toLowerCase());
        setConfirmation('');
        go('login');
      } else {
        const result = await api<SignedIn>('/auth/login', credentials);
        await finish(result, createdEmail !== null && result.usuario.correo === createdEmail);
      }
    });
  }
  function submitGoogle(getToken: () => Promise<string | undefined>) {
    void perform('google', async () => {
      const id_token = await getToken();
      if (!id_token) return;
      const result = await api<SignedIn & { nuevo: boolean; vinculada: boolean }>('/auth/google', { id_token });
      await finish(result, result.nuevo, result.vinculada);
    });
  }
  function startCountdown() {
    setSeconds(30);
    setResendAt(Date.now() + 30000);
  }
  function sendCode() {
    if (lock.current || (step === 'code' && Date.now() < resendAt)) return;
    const input = phoneInput.replace(/[\s()-]/g, '');
    const telefono = step === 'code' ? phone : input.startsWith('+') ? input : '+56' + input;
    if (step === 'phone' && telefono === phone && Date.now() < resendAt) {
      go('code');
      return;
    }
    void perform(step === 'code' ? 'resend' : 'send', async () => {
      try {
        const result = await api<{ modo: SmsMode }>('/auth/telefono/codigo', { telefono });
        setPhone(telefono);
        setSmsMode(result.modo);
        setCode('');
        startCountdown();
        go('code');
      } catch (reason) {
        if (step === 'code' && reason instanceof ApiError && reason.status === 429) startCountdown();
        throw reason;
      }
    });
  }
  function verifyCode() {
    if (lock.current) return;
    if (!/^\d{6}$/.test(code)) {
      setError(null);
      setCodeFormatError(true);
      return;
    }
    void perform('verify', async () => {
      const result = await api<PhoneVerification>('/auth/telefono/verificar', { telefono: phone, codigo: code });
      if (result.nuevo) {
        setRegistration(result.registro);
        go('name');
      } else await finish(result);
    });
  }
  function registerPhone() {
    void perform('name', async () => {
      await finish(await api<SignedIn>('/auth/telefono/registro', { registro: registration, nombre: name }), true);
    });
  }

  const apiError = error instanceof ApiError ? error : null;
  const errorKey = error === 'google' ? 'googleError' : apiError ? (
    apiError.status === 0 ? 'networkError' : apiError.status === 429 ? 'rateLimit' :
    apiError.fields.registro ? 'phoneProofExpired' : errorKeys[apiError.code ?? ''] ?? 'requestError'
  ) : null;
  const fieldError = (key: string, message: string) => apiError?.fields[key] ? t(`auth.${message}`) : undefined;
  const feedback = errorKey && <Notice message={t(`auth.${errorKey}`)} />;
  const phoneAction = step === 'code' ? 'verify' : step === 'name' ? 'name' : 'send';

  if (photoUser) return <PhotoStep user={photoUser} onDone={onDone} />;
  return <View style={[styles.page, { maxWidth: 480, width: '100%', alignSelf: 'center', gap: 24 }]}>
    <Back onPress={back} />
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={styles.title}>{t(`auth.${{
        login: 'welcome', register: 'create', phone: 'phoneTitle', code: 'codeTitle', name: 'nameTitle',
      }[step]}`)}</Text>
      <Text style={styles.subtitle}>{t(`auth.${{
        login: 'loginHelp', register: 'registerHelp', phone: 'phoneHelp', code: 'codeHelp', name: 'nameHelp',
      }[step]}`, { phone })}</Text>
    </View>
    {step === 'login' && <>
      {createdEmail === email.trim().toLowerCase() && <Notice kind="success" message={t('auth.created')} />}
      {(googleClientId || providers?.telefono) && <View style={{ gap: 8 }}>
        {googleClientId && providers?.google && !isRunningInExpoGo() && <GoogleButton clients={providers.google}
          clientId={googleClientId} busy={action === 'google'} disabled={busy} run={submitGoogle} />}
        {googleClientId && isRunningInExpoGo() && <Text style={styles.small}>{t('auth.googleExpoGo')}</Text>}
        {providers?.telefono && <Button title={t('auth.phone')} onPress={() => go('phone')} secondary disabled={busy} />}
      </View>}
    </>}
    {emailStep ? <View style={{ gap: 16 }}>
      {step === 'login' && (googleClientId || providers?.telefono) && <Text accessibilityRole="header" style={styles.label}>{t('auth.emailHeading')}</Text>}
      {register && <Field label={t('auth.name')} value={name} onChangeText={setName}
        error={fieldError('nombre', 'nameInvalid')} autoComplete="name" editable={!busy} />}
      <Field label={t('auth.email')} value={email} onChangeText={value => { setEmail(value); if (apiError?.fields.correo) setError(null); }}
        error={errorKey !== 'emailTaken' ? fieldError('correo', 'emailInvalid') : undefined}
        accessibilityLabel={t('auth.email')} autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
        autoComplete="email" editable={!busy} placeholder={t('auth.emailHint')} />
      <Field label={t('auth.password')} value={password} onChangeText={setPassword} error={fieldError('contrasena', 'passwordHelp')}
        secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} autoComplete={register ? 'new-password' : 'current-password'}
        editable={!busy} onSubmitEditing={() => { if (!register) submitEmail(); }} />
      {register && <>
        <Text style={styles.small}>{t('auth.passwordHelp')}</Text>
        <Field label={t('auth.confirm')} value={confirmation} onChangeText={setConfirmation}
          accessibilityLabel={t('auth.confirm')} error={fieldError('confirmacion', 'passwordMismatch')}
          secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" editable={!busy} />
      </>}
      <Button title={t(show ? 'auth.hide' : 'auth.show')} onPress={() => setShow(!show)} secondary disabled={busy} expanded={show} />
      {feedback}
      {errorKey === 'emailTaken' && <Button title={t('auth.haveAccount')} onPress={() => go('login')} />}
      {errorKey !== 'emailTaken' && <>
        <Button title={t(register ? 'auth.submitRegister' : 'auth.login')} onPress={submitEmail} busy={action === 'email'} disabled={busy} />
        <Button title={t(register ? 'auth.haveAccount' : 'auth.register')} secondary disabled={busy} onPress={() => go(register ? 'login' : 'register')} />
      </>}
    </View> : <View style={{ gap: 16 }}>
      {step === 'phone' && <View style={{ gap: 8 }}>
        <Text style={styles.small}>{t('auth.phonePrefix')}</Text>
        <Field label={t('auth.phoneNumber')} value={phoneInput} onChangeText={setPhoneInput}
          error={fieldError('telefono', 'phoneInvalid')} keyboardType="phone-pad" autoComplete="tel"
          editable={!busy} placeholder={t('auth.phoneHint')} onSubmitEditing={sendCode} autoFocus />
      </View>}
      {step === 'code' && <>
        {smsMode === 'dev' && <Notice kind="info" message={t('auth.devCode')} />}
        <Field key="code" label={t('auth.smsCode')} accessibilityLabel={t('auth.smsCode')} value={code}
          onChangeText={value => { setCode(value); setCodeFormatError(value.length === 6 && !/^\d{6}$/.test(value)); setError(null); }}
          error={codeFormatError ? t('auth.codeFormat') : fieldError('codigo', 'codeInvalid')}
          keyboardType="number-pad" textContentType="oneTimeCode" autoComplete={Platform.OS === 'web' ? 'one-time-code' : 'sms-otp'}
          editable={!busy} onSubmitEditing={verifyCode} autoFocus />
      </>}
      {step === 'name' && <Field key="name" label={t('auth.name')} value={name} onChangeText={setName}
        error={fieldError('nombre', 'nameInvalid')} autoComplete="name" editable={!busy} onSubmitEditing={registerPhone} autoFocus />}
      {feedback}
      {(errorKey === 'phoneTaken' || errorKey === 'phoneProofExpired') ?
        <Button title={t('auth.verifyAgain')} onPress={restartPhone} disabled={busy} /> :
        <Button title={t(`auth.${{ verify: 'verifyCode', name: 'finishRegister', send: 'sendCode' }[phoneAction]}`)}
          onPress={{ verify: verifyCode, name: registerPhone, send: sendCode }[phoneAction]} busy={action === phoneAction} disabled={busy} />}
      {step === 'code' && <Button title={t(seconds ? 'auth.resendIn' : 'auth.resend', { seconds })} secondary
        onPress={sendCode} busy={action === 'resend'} disabled={busy || seconds > 0} />}
    </View>}
    {step === 'login' && <View style={{ borderTopWidth: 1, borderTopColor: theme.edge, paddingTop: 16 }}>
      <Text style={styles.small}>{t('auth.public')}</Text>
    </View>}
  </View>;
}
