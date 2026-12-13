import React, { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Animated, BackHandler, Image, Keyboard, Platform, Text, View } from 'react-native';
import { api, ApiError } from './api';
import { isGoogleInExpoGo, prepareGoogleOneTap, signInWithGoogle, type GoogleClients } from './googleSignIn';
import { session } from './storage';
import type { User } from './types';
import { Back, Button, Field, Notice, useStyles } from './ui';
import { useLanguage } from './i18n';
import { light, useTheme } from './theme';
import './i18n/auth';
import { StepTransition, useChoreography } from './motion';
import { PhotoStep } from './PhotoStep';

type SmsMode = 'twilio' | 'dev';
type Providers = { google: GoogleClients | null; telefono: { modo: SmsMode } | null };
type SignedIn = { token: string; usuario: User };
type PhoneVerification = (SignedIn & { nuevo: false }) | { nuevo: true; registro: string };
type Step = 'login' | 'register' | 'phone' | 'code' | 'name';
type Action = 'email' | 'google' | 'send' | 'resend' | 'verify' | 'name';

const googleMark = require('../assets/google-g.png');
// Warm the image cache at startup: on iOS the mark otherwise arrived late inside the
// animated entrance and only showed after a re-render (press). Must be visible at rest.
const googleMarkUri = Platform.OS === 'web' ? undefined : Image.resolveAssetSource(googleMark)?.uri;
if (googleMarkUri) void Image.prefetch(googleMarkUri).catch(() => {});
const stepOrder: Record<Step, number> = { login: 0, register: 1, phone: 1, code: 2, name: 3 };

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

export function Auth({ onDone, onBack }: { onDone: (user: User, linked?: boolean) => void; onBack: () => void }) {
  const { t } = useLanguage();
  const styles = useStyles();
  const theme = useTheme();
  const [step, setStep] = useState<Step>('login');
  const [stepDir, setStepDir] = useState<1 | -1>(1);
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
  const [error, setError] = useState<ApiError | 'googleError' | 'googleExpoGo' | 'googleUnavailable' | null>(null);
  const [codeFormatError, setCodeFormatError] = useState(false);
  const lock = useRef(false);
  const busy = action !== null;
  const register = step === 'register';
  const emailStep = step === 'login' || register;
  const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';
  const googleClients = providers?.google;
  const webClientId = googleClients?.web;
  const slot = useChoreography(`auth-${step}`, 4);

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
    setStepDir(stepOrder[next] >= stepOrder[step] ? 1 : -1);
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
      setError(reason instanceof ApiError ? reason : kind === 'google' ? 'googleError' : new ApiError('', 500));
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
  async function submitGoogle(id_token: string) {
    const result = await api<SignedIn & { nuevo: boolean; vinculada: boolean }>('/auth/google', { id_token });
    await finish(result, result.nuevo, result.vinculada);
  }
  const onGoogleCredential = useEffectEvent((credential: string) => {
    if (step === 'login' && !photoUser) void perform('google', () => submitGoogle(credential));
  });
  const webLogin = platform === 'web' && step === 'login' && !photoUser;
  const webGoogle = useRef<ReturnType<typeof prepareGoogleOneTap> | null>(null);
  useEffect(() => {
    if (!webLogin || !webClientId) return;
    const google = prepareGoogleOneTap(webClientId, credential => onGoogleCredential(credential));
    webGoogle.current = google;
    void google.prompt().catch(() => {});
    return () => {
      webGoogle.current = null;
      google.cancel();
    };
  }, [webLogin, webClientId]);

  function openGoogle() {
    if (isGoogleInExpoGo) {
      setError('googleExpoGo');
      return;
    }
    if (!webClientId || !googleClients?.[platform]) {
      setError('googleUnavailable');
      return;
    }
    if (platform === 'web') {
      const google = webGoogle.current;
      setError(null);
      void google?.prompt().catch(() => { if (webGoogle.current === google) setError('googleError'); });
    } else {
      void perform('google', async () => {
        const token = await signInWithGoogle(googleClients);
        if (token) await submitGoogle(token);
      });
    }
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
  const errorKey = typeof error === 'string' ? error : apiError ? (
    apiError.status === 0 ? 'networkError' : apiError.status === 429 ? 'rateLimit' :
    apiError.fields.registro ? 'phoneProofExpired' : errorKeys[apiError.code ?? ''] ?? 'requestError'
  ) : null;
  const fieldError = (key: string, message: string) => apiError?.fields[key] ? t(`auth.${message}`) : undefined;
  const feedback = errorKey && <Notice message={t(`auth.${errorKey}`)} />;
  const googleFeedback = step === 'login' && !!errorKey?.startsWith('google');
  const phoneAction = step === 'code' ? 'verify' : step === 'name' ? 'name' : 'send';

  if (photoUser) return <PhotoStep user={photoUser} onDone={onDone} />;
  return <View style={[styles.page, { maxWidth: 480, width: '100%', alignSelf: 'center', gap: 24 }]}>
    <Back onPress={back} />
    <StepTransition stepKey={step} direction={stepDir}>
      <View style={{ gap: 24 }}>
        <Animated.View style={[{ gap: 8 }, slot(0, 'lead')]}>
          <Text accessibilityRole="header" style={styles.title}>{t(`auth.${{
            login: 'welcome', register: 'create', phone: 'phoneTitle', code: 'codeTitle', name: 'nameTitle',
          }[step]}`)}</Text>
          <Text style={styles.subtitle}>{t(`auth.${{
            login: 'loginHelp', register: 'registerHelp', phone: 'phoneHelp', code: 'codeHelp', name: 'nameHelp',
          }[step]}`, { phone })}</Text>
        </Animated.View>
        {step === 'login' && <Animated.View style={[{ gap: 8 }, slot(1, 'support')]}>
          {createdEmail === email.trim().toLowerCase() && <Notice kind="success" message={t('auth.created')} />}
          <Button title={t('auth.google')} secondary busy={action === 'google'} disabled={busy} onPress={openGoogle}
            style={{ backgroundColor: theme.scheme === 'light' ? light.onAction : theme.paper }}
            leading={<View collapsable={false} style={{ width: 20, height: 20 }}>
              <Image source={googleMark} fadeDuration={0} resizeMode="contain" style={{ width: 20, height: 20 }} accessible={false} />
            </View>} />
          {googleFeedback && feedback}
          {providers?.telefono && <Button title={t('auth.phone')} onPress={() => go('phone')} secondary disabled={busy} />}
        </Animated.View>}
        {emailStep ? <Animated.View style={[{ gap: 16 }, slot(step === 'login' ? 2 : 1, 'support')]}>
          {step === 'login' && <Text accessibilityRole="header" style={styles.label}>{t('auth.emailHeading')}</Text>}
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
          {!googleFeedback && feedback}
          {errorKey === 'emailTaken' && <Button title={t('auth.haveAccount')} onPress={() => go('login')} />}
          {errorKey !== 'emailTaken' && <>
            <Button title={t(register ? 'auth.submitRegister' : 'auth.login')} onPress={submitEmail} busy={action === 'email'} disabled={busy} />
            <Button title={t(register ? 'auth.haveAccount' : 'auth.register')} secondary disabled={busy} onPress={() => go(register ? 'login' : 'register')} />
          </>}
        </Animated.View> : <Animated.View style={[{ gap: 16 }, slot(1, 'support')]}>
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
        </Animated.View>}
        {step === 'login' && <Animated.View style={[{ borderTopWidth: 1, borderTopColor: theme.edge, paddingTop: 16 }, slot(3, 'fade')]}>
          <Text style={styles.small}>{t('auth.public')}</Text>
        </Animated.View>}
      </View>
    </StepTransition>
  </View>;
}
