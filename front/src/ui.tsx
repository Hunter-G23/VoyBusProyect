import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Animated, Easing, Image, Platform, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { light, useTheme } from "./theme";
import { useLanguage } from "./i18n";
import { usePreferences } from "./preferences";
import { focusRing, motion, ScalePressable, useDelayedLoading, useFadeSlideEntrance, useNativeDriver, useReducedMotion, type PressState } from "./motion";
import type { Line, LineStatus } from "./types";

// Compatibility for screens restyled by later units. New screens use useTheme().
export const colors = {
  ...light, green: light.action, greenPressed: light.actionPressed,
  line: light.edge, yellow: light.signal, onDark: light.plateMuted,
};
export const styles = StyleSheet.create({
  page: { gap: 16, padding: 16, paddingBottom: 28 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: "700", color: colors.ink },
  subtitle: { fontSize: 16, lineHeight: 24, color: colors.muted },
  section: { fontSize: 22, lineHeight: 28, fontWeight: "700", color: colors.ink },
  body: { fontSize: 16, lineHeight: 24, color: colors.ink },
  small: { fontSize: 14, lineHeight: 20, color: colors.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  grow: { flex: 1 },
  list: { borderTopWidth: 1, borderTopColor: colors.line },
  listRow: { minHeight: 60, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line, flexDirection: "row", alignItems: "center", gap: 12 },
  panel: { backgroundColor: colors.paper, borderRadius: 12, padding: 16, gap: 12 },
  label: { fontSize: 16, fontWeight: "600", color: colors.ink },
  code: { backgroundColor: colors.ink, color: "#FFFFFF", paddingHorizontal: 10, paddingVertical: 8, borderRadius: 6, fontWeight: "700", fontSize: 24, overflow: "hidden" },
});
export type IconName = React.ComponentProps<typeof Ionicons>["name"];
export function useStyles() {
  const theme = useTheme();
  const { textScale } = usePreferences();
  const scale = (size: number) => Math.round(size * textScale);
  return {
    ...styles,
    page: { ...styles.page, minWidth: 0, paddingHorizontal: 16 },
    title: { ...styles.title, fontSize: scale(styles.title.fontSize), lineHeight: scale(styles.title.lineHeight), color: theme.ink, fontFamily: theme.fonts.bold, fontWeight: theme.fonts.bold ? undefined : styles.title.fontWeight },
    section: { ...styles.section, fontSize: scale(styles.section.fontSize), lineHeight: scale(styles.section.lineHeight), color: theme.ink, fontFamily: theme.fonts.bold, fontWeight: theme.fonts.bold ? undefined : styles.section.fontWeight, flexShrink: 1 },
    body: { ...styles.body, fontSize: scale(styles.body.fontSize), lineHeight: scale(styles.body.lineHeight), color: theme.ink, fontFamily: theme.fonts.body },
    subtitle: { ...styles.subtitle, fontSize: scale(styles.subtitle.fontSize), lineHeight: scale(styles.subtitle.lineHeight), color: theme.muted, fontFamily: theme.fonts.body },
    small: { ...styles.small, fontSize: scale(styles.small.fontSize), lineHeight: scale(styles.small.lineHeight), color: theme.muted, fontFamily: theme.fonts.body },
    label: { ...styles.label, fontSize: scale(styles.label.fontSize), ...(textScale === 1 ? {} : { lineHeight: scale(22) }), color: theme.ink, fontFamily: theme.fonts.semibold },
    code: { ...styles.code, fontSize: scale(styles.code.fontSize) },
    row: { ...styles.row, flexWrap: "wrap" as const },
    grow: { flex: 1, minWidth: 0 },
    list: { ...styles.list, borderTopColor: theme.edge },
    listRow: { ...styles.listRow, minWidth: 48, borderBottomColor: theme.edge },
    panel: { ...styles.panel, padding: 16, backgroundColor: theme.paper },
  };
}

function SegmentPill({ label, active, slideDir, disabled, compact, textScale, onPress }: {
  label: string; active: boolean; slideDir: 1 | -1; disabled: boolean; compact: boolean; textScale: number; onPress: () => void;
}) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current;
  const glide = useRef(new Animated.Value(0)).current;
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      progress.setValue(active ? 1 : 0);
      glide.setValue(0);
      return;
    }
    progress.stopAnimation();
    glide.stopAnimation();
    if (active) {
      glide.setValue(reduced ? 0 : -slideDir * 10);
      const anim = Animated.parallel([
        Animated.timing(progress, { toValue: 1, duration: reduced ? motion.reduced : motion.base, easing: motion.easeOut, useNativeDriver }),
        ...(reduced ? [] : [Animated.spring(glide, { toValue: 0, ...motion.panelSpring, useNativeDriver })]),
      ]);
      anim.start();
      return () => anim.stop();
    }
    const exit = Animated.timing(progress, { toValue: 0, duration: reduced ? motion.reduced : motion.exit, easing: motion.easeOut, useNativeDriver });
    exit.start();
    return () => exit.stop();
  }, [active, slideDir, reduced, progress, glide]);
  return <ScalePressable accessibilityRole="radio" accessibilityLabel={label}
    accessibilityState={{ checked: active, disabled }} disabled={disabled} onPress={onPress}
    style={({ focused, pressed, hovered }: PressState) => [{
      minHeight: 48, minWidth: 48, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 8,
      borderWidth: 1, borderColor: active ? theme.action : hovered && !disabled ? theme.ink : theme.border,
      backgroundColor: pressed && !active ? theme.surface : theme.paper,
      flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%", overflow: "hidden",
    }, focusRing(focused, theme.action)]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {
      borderRadius: 7, backgroundColor: theme.action, opacity: progress,
      transform: reduced ? [] : [
        { translateX: glide },
        { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
      ],
    }]} />
    {!compact && <Animated.View style={{ transform: reduced ? [] : [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }}>
      <Icon name={active ? "radio-button-on" : "radio-button-off"} size={18} color={active ? theme.onAction : theme.ink} />
    </Animated.View>}
    <Text style={{ color: active ? theme.onAction : theme.ink, fontFamily: theme.fonts.semibold, fontSize: Math.round((compact ? 14 : 16) * textScale), flexShrink: 1 }}>{label}</Text>
  </ScalePressable>;
}

export function Segmented<T extends string | number>({ label, options, value, onChange, disabled = false, compact = false }: {
  label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void; disabled?: boolean; compact?: boolean;
}) {
  const { textScale } = usePreferences();
  const activeIndex = options.findIndex((option) => option.value === value);
  const prevIndex = useRef(activeIndex);
  const slideDir: 1 | -1 = activeIndex >= prevIndex.current ? 1 : -1;
  useEffect(() => { if (activeIndex >= 0) prevIndex.current = activeIndex; }, [activeIndex]);
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {options.map((option) => <SegmentPill key={option.value} label={option.label} active={option.value === value}
      slideDir={slideDir} disabled={disabled} compact={compact} textScale={textScale} onPress={() => onChange(option.value)} />)}
  </View>;
}

export function Icon({ name, size = 23, color }: { name: IconName; size?: number; color?: string }) {
  const theme = useTheme();
  return <Ionicons name={name} size={size} color={color ?? theme.ink}
    accessibilityElementsHidden importantForAccessibility="no" accessible={false} aria-hidden />;
}

export type ButtonProps = {
  title: string; onPress: () => void; busy?: boolean; disabled?: boolean; secondary?: boolean;
  accessibilityLabel?: string; style?: StyleProp<ViewStyle>;
  expanded?: boolean; leading?: React.ReactNode;
};
export function Button({ title, onPress, busy = false, disabled = false, secondary = false, accessibilityLabel, style, expanded, leading }: ButtonProps) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [showBusy, setShowBusy] = useState(busy);
  const busyAnim = useRef(new Animated.Value(busy ? 1 : 0)).current;
  useEffect(() => {
    if (busy) setShowBusy(true);
    busyAnim.stopAnimation();
    const anim = Animated.timing(busyAnim, {
      toValue: busy ? 1 : 0,
      duration: reduced ? motion.reduced : busy ? motion.fast : motion.exit,
      easing: motion.easeOut,
      useNativeDriver,
    });
    anim.start(({ finished }) => { if (finished && !busy) setShowBusy(false); });
    return () => anim.stop();
  }, [busy, reduced, busyAnim]);
  const contentStyle = {
    opacity: busyAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: reduced ? [] : [{ scale: busyAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.94] }) }],
  };
  const label = <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 16, fontWeight: theme.fonts.semibold ? undefined : "600",
    color: secondary ? theme.ink : theme.onAction, textAlign: "center", flexShrink: leading ? 1 : undefined }}>{title}</Text>;
  return <ScalePressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title}
    accessibilityState={{ disabled: disabled || busy, busy, expanded }} disabled={disabled || busy} onPress={onPress}
    style={({ pressed, focused, hovered }: PressState) => [{
      minHeight: 48, minWidth: 48, paddingHorizontal: 16, paddingVertical: 10,
      borderRadius: 8, borderWidth: 1,
      borderColor: secondary ? theme.border : (pressed ? theme.actionPressed : theme.action),
      backgroundColor: secondary ? (pressed ? theme.edge : theme.surface) : pressed ? theme.actionPressed : theme.action,
      alignItems: "center", justifyContent: "center", opacity: disabled ? 0.65 : 1,
    }, hovered && !disabled && !busy ? { borderColor: secondary ? theme.ink : theme.actionPressed } : {}, focusRing(focused, theme.action), style]}>
    <Animated.View style={[{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, maxWidth: "100%" }, contentStyle]}>
      {leading}{label}
    </Animated.View>
    {showBusy && <Animated.View style={[local.busy, {
      opacity: busyAnim,
      transform: reduced ? [] : [{ scale: busyAnim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
    }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <ActivityIndicator animating={!reduced} hidesWhenStopped={false} color={secondary ? theme.ink : theme.onAction} />
    </Animated.View>}
  </ScalePressable>;
}

export function FavoriteButton({ saved, onPress, ...props }: Omit<ButtonProps, "onPress" | "secondary" | "leading"> & {
  saved: boolean; onPress: (pulse: () => Promise<void>) => void;
}) {
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const reducePulse = useRef(reduced);
  useLayoutEffect(() => { reducePulse.current = reduced; }, [reduced]);
  useLayoutEffect(() => () => { scale.stopAnimation(); scale.setValue(1); }, [scale, reduced]);
  async function pulse() {
    if (reducePulse.current) return;
    scale.setValue(1);
    const up = Animated.timing(scale, { toValue: 1.18, duration: motion.press, easing: motion.easeOut, useNativeDriver });
    const down = Animated.timing(scale, { toValue: 1, duration: motion.pressOut, easing: motion.easeOut, useNativeDriver });
    await new Promise<void>((resolve) => Animated.sequence([up, down]).start(() => resolve()));
  }
  return <Button {...props} secondary onPress={() => onPress(pulse)} leading={
    <Animated.View style={{ transform: [{ scale: reduced ? 1 : scale }] }}>
      <Icon name={saved ? "heart" : "heart-outline"} size={20} />
    </Animated.View>
  } />;
}

export function MenuRow({ title, icon, onPress }: {
  title: string; icon: IconName; onPress: () => void;
}) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const shift = useRef(new Animated.Value(0)).current;
  function nudge(active: boolean) {
    shift.stopAnimation();
    if (reduced) { shift.setValue(0); return; }
    Animated.timing(shift, {
      toValue: active ? 1 : 0, duration: active ? motion.press : motion.pressOut, easing: motion.easeOut, useNativeDriver,
    }).start();
  }
  return <ScalePressable accessibilityRole="button" accessibilityLabel={title}
    onPress={onPress}
    onPressIn={() => nudge(true)} onPressOut={() => nudge(false)}
    onHoverIn={() => nudge(true)} onHoverOut={() => nudge(false)}
    style={({ focused, pressed, hovered }: PressState) => [{
      minHeight: 48, minWidth: 48, paddingHorizontal: 12, paddingVertical: 8,
      borderRadius: 8, borderWidth: 1,
      borderColor: pressed || hovered ? theme.action : theme.border,
      backgroundColor: pressed || hovered ? theme.surface : theme.paper,
      flexDirection: "row", alignItems: "center", gap: 10,
    }, focusRing(focused, theme.action)]}>
    <Icon name={icon} />
    <Text style={{ flex: 1, minWidth: 0, fontFamily: theme.fonts.semibold, fontWeight: theme.fonts.semibold ? undefined : "600",
      fontSize: 18, color: theme.ink }}>{title}</Text>
    <Animated.View style={{ transform: reduced ? [] : [{ translateX: shift.interpolate({ inputRange: [0, 1], outputRange: [0, 3] }) }] }}>
      <Icon name="chevron-forward" size={20} />
    </Animated.View>
  </ScalePressable>;
}

export function HeaderButton({ title, onPress, disabled = false, accessibilityLabel, icon }: {
  title: string; onPress: () => void; disabled?: boolean; accessibilityLabel?: string; icon?: IconName;
}) {
  const theme = useTheme();
  // 48 pt touch target around a softer 40 pt pill that matches the Costa/Pulso header.
  return <ScalePressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title}
    accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ focused }: PressState) => [{ minHeight: 48, minWidth: 48, justifyContent: "center", borderRadius: 24,
      opacity: disabled ? 0.65 : 1 }, focusRing(focused, theme.action)]}>
    {({ pressed, hovered }: PressState) => <View style={{ minHeight: 40, minWidth: 40, paddingHorizontal: title ? 14 : 10, borderRadius: 20,
      flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center",
      backgroundColor: pressed || hovered ? theme.edge : theme.surface }}>
      {icon && <Icon name={icon} size={20} color={theme.action} />}
      {!!title && <Text style={{ fontFamily: theme.fonts.semibold, fontWeight: theme.fonts.semibold ? undefined : "600", fontSize: 15,
        color: theme.ink, flexShrink: 1 }}>{title}</Text>}
    </View>}
  </ScalePressable>;
}

const logoMark = require("../assets/logo-mark.png");
/** VoyBus mark (Costa "V") tinted with the theme action colour, plus the lowercase wordmark. */
export function Brand({ size = 26 }: { size?: number }) {
  const theme = useTheme();
  return <View accessibilityRole="header" accessibilityLabel="VoyBus" style={{ flexDirection: "row", alignItems: "center", gap: size * 0.22 }}>
    <Image source={logoMark} accessibilityIgnoresInvertColors
      style={{ width: size * 1.17, height: size, tintColor: theme.action }} />
    <Text style={{ fontFamily: theme.fonts.bold, fontWeight: theme.fonts.bold ? undefined : "800", fontStyle: "italic",
      fontSize: size * 0.92, letterSpacing: -size * 0.06, color: theme.ink }}>voybus</Text>
  </View>;
}

export function Field({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const focusAnim = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const prevError = useRef(error);
  const errorEntrance = useFadeSlideEntrance(error ? error : null, -4);
  useEffect(() => {
    focusAnim.stopAnimation();
    const anim = Animated.timing(focusAnim, {
      toValue: focused ? 1 : 0, duration: reduced ? motion.reduced : motion.fast, easing: motion.easeOut, useNativeDriver,
    });
    anim.start();
    return () => anim.stop();
  }, [focused, reduced, focusAnim]);
  useEffect(() => {
    const appeared = !!error && error !== prevError.current;
    prevError.current = error;
    if (!appeared || reduced) { shake.setValue(0); return; }
    shake.stopAnimation();
    shake.setValue(0);
    const anim = Animated.sequence([
      Animated.timing(shake, { toValue: -4, duration: 45, easing: motion.easeOut, useNativeDriver }),
      Animated.timing(shake, { toValue: 4, duration: 60, easing: motion.easeOut, useNativeDriver }),
      Animated.timing(shake, { toValue: -2, duration: 50, easing: motion.easeOut, useNativeDriver }),
      Animated.timing(shake, { toValue: 0, duration: 55, easing: motion.easeOut, useNativeDriver }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [error, reduced, shake]);
  const ringColor = error ? theme.error : theme.action;
  return <View style={{ gap: 7 }}>
    <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 16, color: focused && !error ? theme.action : theme.ink }}>{label}</Text>
    <Animated.View style={{ position: "relative", transform: reduced ? [] : [{ translateX: shake }] }}>
      <TextInput {...props} accessibilityRole={props.accessibilityRole ?? (Platform.OS === "web" ? "textbox" : undefined)}
        accessibilityLabel={props.accessibilityLabel ?? (error ? `${label}. ${error}` : label)}
        accessibilityState={{ ...props.accessibilityState, disabled: props.editable === false }}
        placeholderTextColor={theme.muted}
        onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
        style={[{
          minHeight: 48, minWidth: 48, borderWidth: 1, borderColor: error ? theme.error : focused ? theme.action : theme.border,
          borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontFamily: theme.fonts.body,
          fontSize: 16, color: theme.ink, backgroundColor: theme.paper,
        }, focusRing(focused, theme.action), props.style]} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {
        borderRadius: 10, borderWidth: 2, borderColor: ringColor, opacity: focusAnim,
        transform: reduced ? [] : [{ scale: focusAnim.interpolate({ inputRange: [0, 1], outputRange: [0.99, 1] }) }],
      }]} />
    </Animated.View>
    {!!error && <Animated.View style={errorEntrance}>
      <Text accessibilityRole="alert" style={{ color: theme.error, fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 20 }}>{error}</Text>
    </Animated.View>}
  </View>;
}

export type NoticeKind = "error" | "stale" | "info" | "success" | "simulated";
export function Notice({ message, retry, stale = false, kind }: { message: string; retry?: () => unknown; stale?: boolean; kind?: NoticeKind }) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [retrying, setRetrying] = useState(false);
  async function runRetry() {
    setRetrying(true);
    try { await retry?.(); } finally { setRetrying(false); }
  }
  const { t } = useLanguage();
  const type = kind ?? (stale ? "stale" : "error");
  const noticeKey = `${type}:${message}`;
  const entrance = useFadeSlideEntrance(noticeKey, -6, true);
  const iconPop = useRef(new Animated.Value(1)).current;
  useLayoutEffect(() => {
    if (reduced) { iconPop.setValue(1); return; }
    iconPop.setValue(0.88);
    const anim = Animated.timing(iconPop, { toValue: 1, duration: motion.enter, easing: motion.easeOut, useNativeDriver });
    anim.start();
    return () => anim.stop();
  }, [noticeKey, reduced, iconPop]);
  const color = type === "error" ? theme.error : type === "simulated" ? theme.signalInk : theme.ink;
  const icons: Record<NoticeKind, IconName> = { error: "alert-circle-outline", stale: "time-outline", info: "information-circle-outline", success: "checkmark-circle-outline", simulated: "navigate-outline" };
  return <Animated.View accessibilityRole={type === "error" ? "alert" : undefined} accessibilityLiveRegion="polite" aria-live="polite"
    style={[{ gap: 10, padding: 12, borderRadius: 8, backgroundColor: type === "simulated" ? theme.signal : theme.surface }, entrance]}>
    <View style={[styles.row, { alignItems: "flex-start" }]}>
      <Animated.View style={{ transform: reduced ? [] : [{ scale: iconPop }] }}>
        <Icon name={icons[type]} color={color} />
      </Animated.View>
      <Text style={{ color, flex: 1, fontFamily: theme.fonts.body, fontSize: 16, lineHeight: 24 }}>
        {type === "stale" ? `${t("common.stale")} ` : ""}{message}
      </Text>
    </View>
    {retry && <Button title={t("common.retry")} onPress={() => void runRetry()} busy={retrying} secondary />}
  </Animated.View>;
}

/** Placeholder rows for lists while their data loads; sober horizontal shimmer while busy, static fade on reduced motion. */
export function SkeletonRows({ count = 3 }: { count?: number }) {
  const theme = useTheme();
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const { visible, slow } = useDelayedLoading(true);
  const [rowWidth, setRowWidth] = useState(320);
  const fade = useRef(new Animated.Value(0)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible) { fade.setValue(0); sweep.setValue(0); return; }
    const enter = Animated.timing(fade, {
      toValue: 1, duration: reduced ? motion.reduced : motion.fast, easing: motion.easeOut, useNativeDriver,
    });
    enter.start();
    if (reduced) return () => enter.stop();
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(sweep, { toValue: 1, duration: 1250, easing: Easing.inOut(Easing.quad), useNativeDriver, isInteraction: false }),
      Animated.delay(220),
      Animated.timing(sweep, { toValue: 0, duration: 0, useNativeDriver, isInteraction: false }),
    ]));
    loop.start();
    return () => { enter.stop(); loop.stop(); };
  }, [visible, reduced, fade, sweep]);
  if (!visible) return null;
  const bandColor = theme.scheme === "dark" ? theme.ink : theme.paper;
  const bandOpacity = theme.scheme === "dark" ? 0.08 : 0.6;
  const translateX = sweep.interpolate({ inputRange: [0, 1], outputRange: [-110, rowWidth + 110] });
  const block = (width: number | `${number}%`, height: number, radius = 6) => (
    <View style={{ width, height, borderRadius: radius, backgroundColor: theme.edge, overflow: "hidden" }}>
      {!reduced && <Animated.View pointerEvents="none" style={{
        position: "absolute", top: 0, bottom: 0, width: 96, flexDirection: "row",
        transform: [{ translateX }],
      }}>
        <View style={{ flex: 1, backgroundColor: bandColor, opacity: bandOpacity * 0.4 }} />
        <View style={{ flex: 1.4, backgroundColor: bandColor, opacity: bandOpacity }} />
        <View style={{ flex: 1, backgroundColor: bandColor, opacity: bandOpacity * 0.4 }} />
      </Animated.View>}
    </View>
  );
  const label = slow ? t("common.stillLoading") : t("common.loading");
  return <Animated.View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} aria-busy
    accessibilityLiveRegion="polite" onLayout={(event) => setRowWidth(Math.max(180, event.nativeEvent.layout.width))}
    style={{ gap: 14, paddingVertical: 8, opacity: fade }}>
    <View style={{ gap: 14 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: count }, (_, index) => <View key={index} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {block(36, 36, 8)}
        <View style={{ flex: 1, gap: 8 }}>{block(`${72 - (index % 3) * 12}%`, 14)}{block("40%", 12)}</View>
      </View>)}
    </View>
    {slow && <Text style={{ color: theme.muted, fontFamily: theme.fonts.body, fontSize: 14 }}>{t("common.stillLoading")}</Text>}
  </Animated.View>;
}

export function Loading({ message, active = true }: { message?: string; active?: boolean }) {
  const theme = useTheme();
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const { visible, slow } = useDelayedLoading(active);
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(opacity, { toValue: visible ? 1 : 0, duration: motion.reduced, useNativeDriver });
    animation.start(); return () => animation.stop();
  }, [visible, opacity]);
  if (!visible) return null;
  return <Animated.View accessibilityRole="progressbar" accessibilityLabel={slow ? t("common.stillLoading") : message ?? t("common.loading")}
    accessibilityState={{ busy: true }} aria-busy accessibilityLiveRegion="polite" style={[styles.row, { paddingVertical: 20, opacity }]}>
    <ActivityIndicator animating={!reduced} hidesWhenStopped={false} color={theme.action} />
    <Text style={{ flex: 1, color: theme.ink, fontFamily: theme.fonts.body, fontSize: 16, lineHeight: 24 }}>{slow ? t("common.stillLoading") : message ?? t("common.loading")}</Text>
  </Animated.View>;
}
export function Empty({ title, text, icon }: { title: string; text: string; icon?: IconName }) {
  const theme = useTheme();
  const entrance = useFadeSlideEntrance(title, 6);
  return <Animated.View style={[{ gap: 10, paddingVertical: 24 }, entrance]}>
    {icon && <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: theme.surface, alignItems: "center", justifyContent: "center", marginBottom: 4 }}>
      <Icon name={icon} size={28} color={theme.action} />
    </View>}
    <Text accessibilityRole="header" style={{ fontFamily: theme.fonts.bold, fontSize: 22, color: theme.ink }}>{title}</Text>
    <Text style={{ fontFamily: theme.fonts.body, fontSize: 16, lineHeight: 24, color: theme.muted }}>{text}</Text>
  </Animated.View>;
}
export function Back({ onPress, label }: { onPress: () => void; label?: string }) {
  const { t } = useLanguage();
  return <View style={{ alignSelf: "flex-start" }}><HeaderButton title={label ?? t("common.back")} onPress={onPress} icon="arrow-back" /></View>;
}

export const lineColors: Record<string, { background: string; text: string }> = {
  "102": { background: "#005BAA", text: "#FFFFFF" }, "103": { background: "#005BAA", text: "#FFFFFF" },
  "104": { background: "#007DBD", text: "#FFFFFF" }, "107": { background: "#A92023", text: "#FFFFFF" },
  "112": { background: "#A92023", text: "#FFFFFF" }, "108": { background: "#066A40", text: "#FFFFFF" },
  "110": { background: "#5A8400", text: "#FFFFFF" }, "111": { background: "#C9500E", text: "#FFFFFF" },
  "114": { background: "#CC9B00", text: "#132F35" }, "119": { background: "#CC9B00", text: "#132F35" },
  "121": { background: "#AD0101", text: "#FFFFFF" }, "129": { background: "#4E0963", text: "#FFFFFF" },
  E01: { background: "#598200", text: "#FFFFFF" },
};
function statusLabelKey(status: LineStatus) {
  return `common.${status === "activa" ? "active" : status === "inactiva" ? "inactive" : "temporary"}`;
}
function hexLuminance(hex: string) {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
function hexContrast(a: string, b: string) {
  const [hi = 0, lo = 0] = [hexLuminance(a), hexLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Status dot; an active line plays one calm settle ripple on arrival (no decorative infinite loop) and rests with a soft halo. */
export function StatusDot({ color, live }: { color: string; live: boolean }) {
  const reduced = useReducedMotion();
  const ring = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    ring.stopAnimation();
    if (!live || reduced) { ring.setValue(0); return; }
    ring.setValue(0);
    const once = Animated.timing(ring, { toValue: 1, duration: 650, easing: motion.easeOut, useNativeDriver, isInteraction: false });
    once.start();
    return () => once.stop();
  }, [live, reduced, ring]);
  return <View style={{ width: 7, height: 7, alignItems: "center", justifyContent: "center" }}>
    {live && <View style={{ position: "absolute", width: 7, height: 7, borderRadius: 4, backgroundColor: color, opacity: 0.22, transform: [{ scale: 1.85 }] }} />}
    {live && !reduced && <Animated.View style={{ position: "absolute", width: 7, height: 7, borderRadius: 4, backgroundColor: color,
      opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
      transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 2.5] }) }] }} />}
    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color }} />
  </View>;
}

export function LinePlate({ line, onPress, subtitle, status }: { line: Line; onPress?: () => void; subtitle?: string; status?: LineStatus }) {
  const theme = useTheme();
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const chevron = useRef(new Animated.Value(0)).current;
  const base = line.codigo.replace(/(?:N|Y\d+)$/, "");
  const official = lineColors[base];
  const gtfsColor = line.color && /^#[0-9a-f]{6}$/i.test(line.color) ? line.color : official?.background ?? theme.ink;
  const numberColor = theme.scheme === "dark"
    ? theme.ink
    : hexContrast(gtfsColor, theme.background) >= 4.5 ? gtfsColor : theme.ink;
  const electric = !!line.electrica || base === "E01";
  const label = [line.codigo, line.nombre];
  if (electric) label.push(t("common.electric"));
  if (status) label.push(t(statusLabelKey(status)));
  function nudge(active: boolean) {
    chevron.stopAnimation();
    if (reduced) { chevron.setValue(0); return; }
    Animated.timing(chevron, { toValue: active ? 1 : 0, duration: active ? motion.press : motion.pressOut, easing: motion.easeOut, useNativeDriver }).start();
  }
  const content = <>
    <View style={{
      minWidth: 56, maxWidth: "100%", minHeight: 40,
      borderLeftWidth: 3.5, borderLeftColor: gtfsColor,
      justifyContent: "center", paddingLeft: 9, paddingVertical: 2,
    }}>
      <Text style={{
        fontFamily: theme.fonts.heading, fontSize: 29, lineHeight: 32, letterSpacing: -0.8,
        fontWeight: theme.fonts.heading ? undefined : "700", color: numberColor,
      }}>{line.codigo}</Text>
    </View>
    <View style={{ flexGrow: 1, flexBasis: 100, minWidth: 0, gap: 4 }}>
      <Text style={{ fontFamily: theme.fonts.semibold, fontWeight: theme.fonts.semibold ? undefined : "600", fontSize: 16, lineHeight: 20, color: theme.ink }}>{line.nombre}</Text>
      {!!subtitle && <Text style={{ fontFamily: theme.fonts.body, fontSize: 14, color: theme.muted }}>{subtitle}</Text>}
      {(electric || !!status) && <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        {status && <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <StatusDot live={status === "activa"}
            color={status === "activa" ? theme.activeInk : status === "inactiva" ? theme.muted : theme.temporaryInk} />
          <Text style={{
            fontFamily: theme.fonts.medium, fontSize: 13,
            color: status === "temporal" ? theme.temporaryInk : theme.muted,
          }}>{t(statusLabelKey(status))}</Text>
        </View>}
        {electric && <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
          <Icon name="flash" size={13} color={theme.scheme === "dark" ? theme.action : theme.activeInk} />
          <Text style={{
            flexShrink: 1, fontFamily: theme.fonts.semibold, fontSize: 13,
            color: theme.scheme === "dark" ? theme.action : theme.activeInk,
          }}>{t("common.electric")}</Text>
        </View>}
      </View>}
    </View>
    {!!onPress && <Animated.View style={{ transform: reduced ? [] : [{ translateX: chevron.interpolate({ inputRange: [0, 1], outputRange: [0, 3] }) }] }}>
      <Icon name="chevron-forward" color={theme.muted} size={17} />
    </Animated.View>}
  </>;
  const plate: ViewStyle = {
    minHeight: 72, minWidth: 48, paddingVertical: 11, paddingHorizontal: 4, gap: 12,
    flexDirection: "row", flexWrap: "wrap", alignItems: "center",
    borderBottomWidth: 1, borderBottomColor: theme.edge,
  };
  return onPress ? <ScalePressable scaleTo={0.985} accessibilityRole="button" accessibilityLabel={label.join(", ")}
    accessibilityState={{ disabled: false }} onPress={onPress}
    onPressIn={() => nudge(true)} onPressOut={() => nudge(false)}
    onHoverIn={() => nudge(true)} onHoverOut={() => nudge(false)}
    style={({ focused, pressed, hovered }: PressState) => [plate, (pressed || hovered) && { backgroundColor: theme.surface, borderRadius: 8 }, focusRing(focused, theme.action)]}>{content}</ScalePressable>
    : <View style={plate}>{content}</View>;
}

export function StatusChip({ status }: { status: LineStatus }) {
  const theme = useTheme();
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const lastStatus = useRef(status);
  const [outgoing, setOutgoing] = useState<LineStatus | null>(null);
  const progress = useRef(new Animated.Value(1)).current;
  useLayoutEffect(() => {
    const previous = lastStatus.current;
    lastStatus.current = status;
    if (previous === status) { setOutgoing(null); return; }
    progress.stopAnimation();
    progress.setValue(0);
    setOutgoing(previous);
    const animation = Animated.timing(progress, {
      toValue: 1, duration: reduced ? motion.reduced : motion.base, easing: motion.easeOut, useNativeDriver,
    });
    animation.start(({ finished }) => { if (finished) setOutgoing(null); });
    return () => { animation.stop(); progress.setValue(1); };
  }, [status, reduced, progress]);
  function chip(state: LineStatus, opacity: Animated.Value | Animated.AnimatedInterpolation<number>, overlay = false) {
    const backgroundColor = state === "activa" ? theme.activeSurface : state === "inactiva" ? theme.inactiveSurface : theme.temporarySurface;
    const color = state === "activa" ? theme.activeInk : state === "inactiva" ? theme.error : theme.temporaryInk;
    const transform = reduced ? [] : overlay
      ? [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0.94] }) }, { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }]
      : [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }, { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [3, 0] }) }];
    return <Animated.View pointerEvents="none" accessibilityElementsHidden={overlay}
      importantForAccessibility={overlay ? "no-hide-descendants" : undefined} aria-hidden={overlay || undefined}
      style={[{ borderRadius: 5, paddingHorizontal: 6, paddingVertical: 3, flexDirection: "row", alignItems: "center", gap: 4, backgroundColor, opacity, transform },
        overlay && { position: "absolute", top: 0, left: 0, maxWidth: "100%" }]}>
      <Icon name={state === "activa" ? "checkmark-circle" : state === "inactiva" ? "close-circle" : "time-outline"} size={14} color={color} />
      <Text style={{ color, fontFamily: theme.fonts.semibold, fontSize: 13, flexShrink: 1 }}>{t(statusLabelKey(state))}</Text>
    </Animated.View>;
  }
  return <View accessible accessibilityRole="text" accessibilityLabel={t(statusLabelKey(status))} style={{ alignSelf: "flex-start", maxWidth: "100%" }}>
    {chip(status, progress)}
    {outgoing && chip(outgoing, progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }), true)}
  </View>;
}

function StepMark({ state, number }: { state: "completed" | "current" | "pending"; number: number }) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(1)).current;
  const previous = useRef(state);
  useLayoutEffect(() => {
    const completed = state === "completed" && previous.current !== state;
    previous.current = state;
    if (!completed) return;
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, duration: reduced ? motion.reduced : motion.enter, easing: motion.easeOut, useNativeDriver });
    animation.start();
    return () => { animation.stop(); progress.setValue(1); };
  }, [state, progress, reduced]);
  return <Animated.View style={{ minWidth: 28, minHeight: 28, borderRadius: 14, alignItems: "center", justifyContent: "center",
    borderWidth: state === "current" ? 3 : 2, borderStyle: state === "pending" ? "dashed" : "solid",
    borderColor: state === "pending" ? theme.muted : theme.action, backgroundColor: state === "completed" ? theme.action : "transparent",
    opacity: reduced ? progress : 1,
    transform: [{ scale: reduced ? 1 : progress.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
  }}>
    <Text style={{ fontFamily: theme.fonts.bold, color: state === "completed" ? theme.onAction : state === "current" ? theme.action : theme.muted, fontSize: 15 }}>{number}</Text>
  </Animated.View>;
}
export function Steps({ current, labels }: { current: number; labels?: readonly [string, string, string] }) {
  const theme = useTheme();
  const { t } = useLanguage();
  const names = labels ?? [t("common.linked"), t("common.destination"), t("common.receipt")];
  const icons: IconName[] = ["link-outline", "location-outline", "ticket-outline"];
  return <View accessibilityLabel={t("common.steps")} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {names.map((label, index) => {
      const state = index < current ? "completed" : index === current ? "current" : "pending";
      const color = state === "pending" ? theme.muted : theme.ink;
      return <View key={index} accessible accessibilityRole="text" accessibilityLabel={t("common.step", { number: index + 1, label, state: t(`common.${state}`) })}
        style={{ flex: 1, minWidth: 90, gap: 6, paddingVertical: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <StepMark state={state} number={index + 1} />
          <View style={{ flex: 1, borderTopWidth: 2, borderStyle: "dotted", borderColor: theme.muted }} />
          <Icon name={state === "completed" ? "checkmark-circle" : icons[index] ?? "ticket-outline"} size={18} color={color} />
        </View>
        <Text style={{ fontFamily: state === "current" ? theme.fonts.bold : theme.fonts.semibold, color, fontSize: 16 }}>{label}</Text>
        <Text style={{ fontFamily: theme.fonts.body, color: theme.muted, fontSize: 13 }}>{t(`common.${state}`)}</Text>
      </View>;
    })}
  </View>;
}

export function Avatar({ photoUrl, headers, onPress, label, size = 48 }: {
  photoUrl?: string | null; headers?: Record<string, string>; onPress?: () => void; label?: string; size?: number;
}) {
  const theme = useTheme();
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const reveal = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    setFailed(false);
    setLoaded(false);
    reveal.stopAnimation();
    reveal.setValue(0);
  }, [photoUrl, headers, reveal]);
  function handleLoad() {
    setLoaded(true);
    reveal.stopAnimation();
    Animated.timing(reveal, {
      toValue: 1, duration: reduced ? motion.reduced : motion.enter, easing: motion.easeOut, useNativeDriver,
    }).start();
  }
  const diameter = Math.max(48, size);
  const shape: ViewStyle = {
    width: diameter, height: diameter, borderRadius: diameter / 2,
    alignItems: "center", justifyContent: "center", backgroundColor: theme.plate,
    borderWidth: 2, borderColor: theme.border, overflow: "hidden",
  };
  const showPhoto = !!photoUrl && !failed;
  const content = <>
    {(!showPhoto || !loaded) && <Icon name="person" color={theme.onPlate} size={diameter * 0.55} />}
    {showPhoto && <Animated.Image source={{ uri: photoUrl, headers }} onLoad={handleLoad} onError={() => setFailed(true)} accessible={false} aria-hidden
      style={{
        position: "absolute", width: diameter - 4, height: diameter - 4, borderRadius: diameter / 2,
        opacity: reveal,
        transform: reduced ? [] : [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) }],
      }} />}
  </>;
  return onPress ? <ScalePressable accessibilityRole="button" accessibilityLabel={label ?? t("common.profile")}
    accessibilityState={{ disabled: false }} onPress={onPress}
    style={({ focused, pressed, hovered }: PressState) => [shape, pressed || hovered ? { borderColor: theme.action } : {}, focusRing(focused, theme.action)]}>{content}</ScalePressable>
    : <View accessible accessibilityRole="image" accessibilityLabel={label ?? t("common.profile")} style={shape}>{content}</View>;
}
const local = StyleSheet.create({ busy: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" } });
