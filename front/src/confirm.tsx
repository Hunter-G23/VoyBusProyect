import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { t } from './i18n';
import { focusRing, motion, useNativeDriver, useReducedMotion, type PressState } from './motion';
import { useTheme } from './theme';

export type ConfirmDetail = { label: string; before?: string; after: string };
type BaseOptions = {
  title: string; message: string; details?: ConfirmDetail[]; confirmLabel: string; cancelLabel?: string;
  tone?: 'default' | 'danger'; typeToConfirm?: string;
};
export type ConfirmOptions = BaseOptions & { requirePassword?: false };
export type ConfirmPasswordOptions = BaseOptions & { requirePassword: true };
export type ConfirmPasswordResult = { ok: true; password: string } | { ok: false };

type Confirm = {
  (options: ConfirmPasswordOptions): Promise<ConfirmPasswordResult>;
  (options: ConfirmOptions): Promise<boolean>;
};
export type UndoOptions = { message: string; onUndo: () => void | Promise<void>; durationMs?: number };

type Options = ConfirmOptions | ConfirmPasswordOptions;
type Result = boolean | ConfirmPasswordResult;
type Theme = ReturnType<typeof useTheme>;
type Prompt = { options: Options; theme: Theme; resolve: (result: Result) => void };
type Toast = { message: string; theme: Theme; onUndo?: UndoOptions['onUndo']; durationMs?: number };
const cancelled = (options: Options): Result => options.requirePassword ? { ok: false } : false;
const ConfirmContext = createContext<{
  ask: (options: Options, theme: Theme) => Promise<Result>;
  showToast: (toast: Toast) => void;
}>(null!);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const pending = useRef<Prompt | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const latestToast = useRef<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pulse = usePulse(toast?.onUndo ? toast : null);
  const ask = useCallback((options: Options, theme: Theme) => new Promise<Result>(resolve => {
    if (pending.current) { resolve(cancelled(options)); return; }
    // An open keyboard (the field just edited) would cover the dialog's buttons on phones.
    if (Platform.OS !== 'web') Keyboard.dismiss();
    pending.current = { options, theme, resolve };
    setPrompt(pending.current);
  }), []);
  const finish = useCallback((result: Result) => {
    const current = pending.current;
    pending.current = null;
    setPrompt(null);
    current?.resolve(result);
  }, []);
  const showToast = useCallback((next: Toast | null) => {
    clearTimeout(timer.current);
    latestToast.current = next;
    setToast(next);
    if (next) timer.current = setTimeout(() => {
      latestToast.current = null;
      setToast(null);
    }, next.durationMs ?? 7000);
  }, []);
  useEffect(() => () => {
    clearTimeout(timer.current);
    if (pending.current) pending.current.resolve(cancelled(pending.current.options));
    pending.current = null;
    latestToast.current = null;
  }, []);
  async function undo(current: Toast) {
    if (latestToast.current !== current) return;
    showToast(null);
    try { await current.onUndo?.(); }
    catch {
      if (!latestToast.current) showToast({ message: t('common.undoError'), theme: current.theme });
    }
  }
  return <ConfirmContext.Provider value={{ ask, showToast }}>
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} aria-hidden={!!prompt} accessibilityElementsHidden={!!prompt}
        importantForAccessibility={prompt ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {toast && !prompt && <View pointerEvents="box-none" style={styles.toastPosition}>
        <Animated.View style={[styles.toast, { backgroundColor: toast.theme.paper, borderColor: toast.theme.border }, pulse]}>
          <Text accessibilityLiveRegion="polite" aria-live="polite" style={[styles.body, { flex: 1, color: toast.theme.ink }]}>
            {toast.message}
          </Text>
          {toast.onUndo && <DialogButton title={t('common.undo')} theme={toast.theme} onPress={() => void undo(toast)} />}
        </Animated.View>
      </View>}
      {prompt && <Confirmation prompt={prompt} finish={finish} />}
    </View>
  </ConfirmContext.Provider>;
}

export function useConfirm(): Confirm {
  const { ask } = useContext(ConfirmContext);
  const theme = useTheme();
  return useCallback((options: Options) => ask(options, theme), [ask, theme]) as Confirm;
}

export function useUndoToast() {
  const { showToast } = useContext(ConfirmContext);
  const theme = useTheme();
  return { showUndo: (options: UndoOptions) => showToast({ ...options, theme }) };
}

export function usePulse(success: unknown) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!success || reduced) return;
    const timing = { duration: motion.fast, easing: motion.easing, useNativeDriver };
    const animation = Animated.sequence([
      Animated.timing(scale, { ...timing, toValue: 1.025 }),
      Animated.timing(scale, { ...timing, toValue: 1 }),
    ]);
    animation.start();
    return () => { animation.stop(); scale.setValue(1); };
  }, [success, reduced, scale]);
  return { transform: [{ scale }] };
}

function Confirmation({ prompt: { options, theme }, finish }: { prompt: Prompt; finish: (result: Result) => void }) {
  const [phrase, setPhrase] = useState('');
  const [password, setPassword] = useState('');
  const initial = useRef<React.ComponentRef<typeof Pressable>>(null);
  const reduced = useReducedMotion();
  const danger = options.tone === 'danger';
  const disabled = (!!options.typeToConfirm && phrase !== options.typeToConfirm) || (options.requirePassword && !password);
  const cancel = () => finish(cancelled(options));
  function focusInitial() {
    if (!initial.current) return;
    if (Platform.OS === 'web') initial.current.focus();
    else AccessibilityInfo.sendAccessibilityEvent(initial.current, 'focus');
  }
  const typeLabel = t('common.typeToConfirm', { phrase: options.typeToConfirm ?? '' });
  const passwordLabel = t('common.confirmPassword');
  const inputStyle = [styles.input, { color: theme.ink, borderColor: theme.border, backgroundColor: theme.background }];
  const labelStyle = [styles.body, { color: theme.ink }];
  return <Modal transparent visible animationType={reduced ? 'none' : 'fade'}
    accessibilityLabel={options.title} onRequestClose={cancel} onShow={focusInitial}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
      <Pressable accessible={false} tabIndex={-1} aria-hidden onPress={cancel}
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.ink, opacity: 0.42 }]} />
      <View accessibilityViewIsModal onAccessibilityEscape={cancel}
        style={[styles.panel, { backgroundColor: theme.paper, borderColor: theme.border }]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={{ color: theme.ink, fontWeight: '700', fontSize: 22 }}>{options.title}</Text>
          <Text style={labelStyle}>{options.message}</Text>
          {options.details?.map(({ label, before, after }, index) => <View key={index}
            style={[styles.detail, { backgroundColor: theme.surface }]}>
            <Text style={[labelStyle, { fontWeight: '600' }]}>{label}</Text>
            <Text style={labelStyle}>{before === undefined ? after : t('common.changeSummary', { before, after })}</Text>
          </View>)}
          {options.typeToConfirm && <View style={{ gap: 4 }}>
            <Text style={labelStyle}>{typeLabel}</Text>
            <TextInput accessibilityLabel={typeLabel} value={phrase} onChangeText={setPhrase} style={inputStyle}
              autoCapitalize="characters" autoCorrect={false} />
          </View>}
          {options.requirePassword && <View style={{ gap: 4 }}>
            <Text style={labelStyle}>{passwordLabel}</Text>
            <TextInput accessibilityLabel={passwordLabel} value={password} onChangeText={setPassword} style={inputStyle}
              secureTextEntry autoComplete="current-password" autoCapitalize="none" autoCorrect={false} />
          </View>}
          <DialogButton title={options.cancelLabel ?? t('common.cancel')} theme={theme} onPress={cancel}
            buttonRef={danger || disabled ? initial : undefined} />
          <DialogButton title={options.confirmLabel} theme={theme} primary danger={danger} disabled={disabled}
            buttonRef={!danger && !disabled ? initial : undefined}
            onPress={() => finish(options.requirePassword ? { ok: true, password } : true)} />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

function DialogButton({ title, onPress, theme, disabled, primary, danger, buttonRef }: {
  title: string; onPress: () => void; theme: Theme; disabled?: boolean; primary?: boolean; danger?: boolean;
  buttonRef?: React.Ref<React.ComponentRef<typeof Pressable>>;
}) {
  const backgroundColor = danger ? theme.inactiveSurface : primary ? theme.action : theme.surface;
  const color = danger ? theme.error : primary ? theme.onAction : theme.ink;
  return <Pressable ref={buttonRef} accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({ focused, pressed }: PressState) => [styles.button, { backgroundColor, borderColor: danger ? theme.error : theme.border,
      opacity: disabled ? 0.6 : pressed ? 0.8 : 1 }, focusRing(focused, theme.action)]}>
    <Text style={{ color, textAlign: 'center', fontSize: 16, fontWeight: '600' }}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  panel: { width: '100%', maxWidth: 420, maxHeight: '100%', borderRadius: 16, borderWidth: 1 },
  content: { padding: 16, gap: 12 },
  body: { fontSize: 16, lineHeight: 22 },
  detail: { padding: 10, gap: 4, borderRadius: 8 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 8, padding: 10, fontSize: 16 },
  button: { minHeight: 48, minWidth: 48, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', borderRadius: 8, borderWidth: 1 },
  toastPosition: { position: 'absolute', left: 16, right: 16, bottom: 84, alignItems: 'center', zIndex: 10 },
  toast: { width: '100%', maxWidth: 420, gap: 12, padding: 8, paddingLeft: 14, borderWidth: 1,
    borderRadius: 12, flexDirection: 'row', alignItems: 'center' },
});
