import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type GoogleClients = Partial<Record<'web' | 'ios' | 'android', string>>;

export const isGoogleInExpoGo = Platform.OS !== 'web' && Constants.executionEnvironment === 'storeClient';

export async function signInWithGoogle(ids: GoogleClients): Promise<string | null> {
  if (isGoogleInExpoGo || Platform.OS === 'web') return null;

  let sdk: typeof import('@react-native-google-signin/google-signin');
  try {
    sdk = require('@react-native-google-signin/google-signin');
  } catch (error) {
    throw new Error('Google Sign-In native module unavailable', { cause: error });
  }

  const { GoogleSignin, isErrorWithCode, statusCodes } = sdk;
  try {
    GoogleSignin.configure({ webClientId: ids.web, iosClientId: ids.ios });
    if (Platform.OS === 'android' && !(await GoogleSignin.hasPlayServices())) throw new Error('Google Play Services unavailable');
    const result = await GoogleSignin.signIn();
    if (result.type === 'cancelled') return null;
    if (!result.data.idToken) throw new Error('Missing Google ID token');
    return result.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.SIGN_IN_CANCELLED) return null;
    throw error;
  }
}

type GoogleIdentity = {
  initialize(options: {
    client_id: string;
    callback: (response: { credential: string }) => void;
    auto_select: boolean;
    cancel_on_tap_outside: boolean;
  }): void;
  prompt(): void;
  cancel(): void;
};

let scriptLoad: Promise<GoogleIdentity> | undefined;

function loadGoogleIdentity(): Promise<GoogleIdentity> {
  if (scriptLoad) return scriptLoad;
  const browser = window as Window & { google?: { accounts: { id: GoogleIdentity } } };
  if (browser.google) return Promise.resolve(browser.google.accounts.id);

  scriptLoad = new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script');
    function fail() {
      script.remove();
      reject(new Error('Google Identity Services unavailable'));
    }
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      if (browser.google) resolve(browser.google.accounts.id);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  }).catch(error => {
    scriptLoad = undefined;
    throw error;
  });
  return scriptLoad;
}

export function prepareGoogleOneTap(clientId: string, onCredential: (credential: string) => void) {
  let active = true;
  let identity: GoogleIdentity | undefined;
  return {
    async prompt() {
      const loaded = await loadGoogleIdentity();
      if (!active) return;
      if (!identity) {
        loaded.initialize({
          client_id: clientId,
          callback: ({ credential }) => { if (active && credential) onCredential(credential); },
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        identity = loaded;
      }
      identity.prompt();
    },
    cancel() {
      active = false;
      identity?.cancel();
    },
  };
}
