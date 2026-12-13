import React, { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AccessibilityInfo, Animated, Easing, Platform, Pressable, View,
  type PressableProps, type StyleProp, type ViewStyle,
} from "react-native";

const easeOut = Easing.bezier(0.23, 1, 0.32, 1);
const easeInOut = Easing.bezier(0.77, 0, 0.175, 1);
const sheetEase = Easing.bezier(0.32, 0.72, 0, 1);

export const motion = {
  press: 120, pressOut: 150, pressScale: 0.97,
  fast: 160, base: 200, screen: 210, enter: 240, exit: 140,
  theme: 220, stagger: 45, spinnerDelay: 300, reduced: 120,
  staggerDelays: [0, 45, 80, 110, 135, 155] as const,
  pressEasing: easeOut,
  easing: easeOut,
  easeOut,
  easeInOut,
  themeEasing: Easing.inOut(Easing.quad),
  // Soft, near-critically-damped spring for panels and sliding indicators.
  panelSpring: { damping: 24, stiffness: 260, mass: 0.9 } as const,
  // Bottom sheet settle: iOS-like drawer curve.
  sheet: 320, sheetEasing: sheetEase,
  // App content entering after the launch sequence (see Launch.tsx).
  appIn: 320,
  // Tab pages sliding a full screen width (App.tsx): ~300 ms settle, a few px of overshoot, ends promptly.
  pageSpring: { damping: 26, stiffness: 240, mass: 1, restDisplacementThreshold: 0.5, restSpeedThreshold: 0.5 } as const,
} as const;
export const useNativeDriver = Platform.OS !== "web";

export type ReduceMotionPreference = "system" | "on" | "off";
let reducedMotion = true;
let motionKnown = false;
let motionOverride: ReduceMotionPreference = "system";
const motionListeners = new Set<() => void>();
let motionSubscription: ReturnType<typeof AccessibilityInfo.addEventListener> | undefined;
let motionVersion = 0;
function effectiveReducedMotion() {
  if (motionOverride === "on") return true;
  if (motionOverride === "off") return false;
  return reducedMotion;
}
export function setReduceMotionPreference(value: ReduceMotionPreference) {
  if (motionOverride === value) return;
  motionOverride = value;
  motionListeners.forEach((notify) => notify());
}
function updateReducedMotion(value: boolean) {
  motionVersion += 1;
  reducedMotion = value;
  motionKnown = true;
  motionListeners.forEach((notify) => notify());
}
function subscribeMotion(listener: () => void) {
  motionListeners.add(listener);
  if (motionListeners.size === 1) {
    // RN Web 0.21 implements this with the prefers-reduced-motion media query.
    const version = motionVersion;
    motionSubscription = AccessibilityInfo.addEventListener("reduceMotionChanged", updateReducedMotion);
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (motionListeners.size && motionVersion === version) updateReducedMotion(value);
    }, () => {
      if (motionListeners.size && motionVersion === version) updateReducedMotion(true);
    });
  }
  return () => {
    motionListeners.delete(listener);
    if (!motionListeners.size) { motionSubscription?.remove(); motionSubscription = undefined; }
  };
}
export function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, effectiveReducedMotion, () => true);
}

/** False until the system reduce-motion setting has been read; one-shot intros wait for it instead of assuming "reduced". */
export function useReducedMotionKnown() {
  return useSyncExternalStore(subscribeMotion, () => motionKnown || motionOverride !== "system", () => false);
}

export function usePressScale(options?: { scale?: number; disabled?: boolean }) {
  const scaleTo = options?.scale ?? motion.pressScale;
  const disabled = options?.disabled ?? false;
  const reduced = useReducedMotion();
  const value = useRef(new Animated.Value(1)).current;
  useEffect(() => { value.stopAnimation(); value.setValue(1); }, [reduced, value]);
  useEffect(() => {
    if (!disabled) return;
    value.stopAnimation();
    Animated.timing(value, { toValue: 1, duration: motion.pressOut, easing: motion.easeOut, useNativeDriver }).start();
  }, [disabled, value]);
  useEffect(() => () => value.stopAnimation(), [value]);
  function animate(pressed: boolean) {
    if (disabled && pressed) return;
    value.stopAnimation();
    Animated.timing(value, {
      toValue: pressed ? (reduced ? 0.88 : scaleTo) : 1,
      duration: pressed ? motion.press : motion.pressOut,
      easing: motion.pressEasing,
      useNativeDriver,
    }).start();
  }
  return {
    style: reduced ? { opacity: value } : { transform: [{ scale: value }] },
    onPressIn: () => animate(true), onPressOut: () => animate(false),
  };
}

export type PressState = { pressed: boolean; focused?: boolean; hovered?: boolean };
export function focusRing(focused: boolean | undefined, color: string): ViewStyle {
  return Platform.OS === "web" && focused
    ? { outlineColor: color, outlineStyle: "solid", outlineWidth: 3, outlineOffset: 2 }
    : {};
}

export function ScalePressable({ style, onPressIn, onPressOut, scaleTo, ...props }: PressableProps & { scaleTo?: number }) {
  const press = usePressScale({ scale: scaleTo, disabled: !!props.disabled });
  const state = props.accessibilityState;
  // RN Web 0.21 forwards ARIA aliases, not the native accessibilityState object.
  const webState = Platform.OS === "web" ? {
    "aria-busy": state?.busy, "aria-disabled": state?.disabled, "aria-selected": state?.selected,
    "aria-checked": state?.checked, "aria-expanded": state?.expanded,
  } : {};
  return React.createElement(Animated.View, { style: [{ minWidth: 0, maxWidth: "100%" }, press.style] },
    React.createElement(Pressable, {
      ...props, ...webState, style,
      onPressIn: (event) => { press.onPressIn(); onPressIn?.(event); },
      onPressOut: (event) => { press.onPressOut(); onPressOut?.(event); },
    }));
}

export type ScreenDirection = "up" | "down" | "left" | "right" | "push" | "pop" | "none";
// Entrances identify the new screen or tab direction without moving content during ordinary updates.
// The direction is frozen when the key changes: later re-renders (layout, data) must not replay the entrance.
// "none": the screen is already moving in some other way (a sliding tab page) and enters as is.
export function useScreenEntrance(key: string | number, direction: ScreenDirection = "up") {
  const reduced = useReducedMotion();
  const [entry, setEntry] = useState({ key, direction });
  if (entry.key !== key) setEntry({ key, direction });
  const current = entry.key === key ? entry.direction : direction;
  const progress = useRef(new Animated.Value(current === "none" ? 1 : 0)).current;
  useEffect(() => {
    if (entry.direction === "none") return;
    progress.stopAnimation();
    progress.setValue(0);
    const duration = reduced ? motion.reduced : entry.direction === "up" || entry.direction === "push" || entry.direction === "pop" ? motion.enter : motion.screen;
    const animation = Animated.timing(progress, {
      toValue: 1, duration, easing: motion.easeOut, useNativeDriver,
    });
    animation.start();
    return () => { animation.stop(); progress.setValue(1); };
    // Only a new key (or a reduced-motion change) starts an entrance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, reduced, progress]);
  if (current === "none") return {};
  if (reduced) return { opacity: progress, transform: [] };
  if (current === "left" || current === "right" || current === "push" || current === "pop") {
    // push/pop: a secondary screen (profile, settings) arrives from the right and leaves back toward it.
    const offset = { right: 16, left: -16, push: 56, pop: -40 }[current];
    return {
      opacity: progress,
      transform: [{ translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) }],
    };
  }
  const offsetY = current === "down" ? -6 : 8;
  return {
    opacity: progress,
    transform: [
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offsetY, 0] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.99, 1] }) },
    ],
  };
}
export function ScreenFade({ transitionKey, direction = "up", children, style }: {
  transitionKey: string | number; direction?: ScreenDirection; children: React.ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const entrance = useScreenEntrance(transitionKey, direction);
  return React.createElement(Animated.View, { style: [style, entrance] }, children);
}

export function useFadeSlideEntrance(key: string | null, offsetY: number, withScale = false) {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(1)).current;
  useLayoutEffect(() => {
    if (key === null) return;
    progress.stopAnimation();
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1, duration: reduced ? motion.reduced : motion.enter,
      easing: motion.easeOut, useNativeDriver,
    });
    animation.start();
    return () => { animation.stop(); progress.setValue(1); };
  }, [key, progress, reduced]);
  if (reduced) return { opacity: progress, transform: [] };
  return {
    opacity: progress,
    transform: withScale
      ? [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offsetY, 0] }) },
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.98, 1] }) },
        ]
      : [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offsetY, 0] }) }],
  };
}

/**
 * Choreographed entrance for a screen's top-level beats (Lead -> Support -> Decoration)
 * with short non-uniform stagger. Collapses to a single simultaneous fade on reduced motion.
 */
export function useChoreography(key: string | number, count = 4) {
  const reduced = useReducedMotion();
  const values = useRef(Array.from({ length: 6 }, () => new Animated.Value(1))).current;
  useLayoutEffect(() => {
    const active = values.slice(0, Math.min(count, 6));
    active.forEach((value) => { value.stopAnimation(); value.setValue(0); });
    const animations = active.map((value, index) => Animated.timing(value, {
      toValue: 1,
      duration: reduced ? motion.reduced : index === 0 ? motion.enter : 220,
      delay: reduced ? 0 : (motion.staggerDelays[index] ?? 155),
      easing: motion.easeOut,
      useNativeDriver,
    }));
    const group = Animated.parallel(animations);
    group.start();
    return () => { group.stop(); active.forEach((value) => value.setValue(1)); };
  }, [key, count, reduced, values]);
  return (index: number, role: "lead" | "support" | "fade" = index === 0 ? "lead" : "support") => {
    const value = values[index];
    if (!value) return {};
    if (reduced || role === "fade") return { opacity: value };
    const rise = role === "lead" ? 10 : 6;
    return {
      opacity: value,
      transform: role === "lead"
        ? [
            { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) },
            { scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) },
          ]
        : [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) }],
    };
  };
}

/**
 * Staggered entrance for the first six rows of a list, each time the list's key mounts
 * (data refreshes on the same key do not replay it). Uses non-uniform shrinking gaps.
 */
export function useListEntrance(listKey: string, count: number, ready = true) {
  const reduced = useReducedMotion();
  const values = useRef(Array.from({ length: 6 }, () => new Animated.Value(1))).current;
  const entered = useRef(new Set<string>()).current;
  useEffect(() => {
    if (!ready || count === 0 || entered.has(listKey)) return;
    entered.add(listKey);
    const items = values.slice(0, Math.min(count, 6));
    items.forEach((value) => { value.stopAnimation(); value.setValue(0); });
    const animations = items.map((value, index) => Animated.timing(value, {
      toValue: 1,
      duration: reduced ? motion.reduced : motion.enter,
      delay: reduced ? 0 : (motion.staggerDelays[index] ?? 155),
      easing: motion.easeOut,
      useNativeDriver,
    }));
    const animation = Animated.parallel(animations);
    animation.start();
    return () => { animation.stop(); items.forEach((value) => value.setValue(1)); };
  }, [listKey, count, ready, reduced, values, entered]);
  return (index: number) => {
    const value = values[index];
    return !value ? {} : {
      opacity: value,
      transform: reduced ? [] : [
        { translateY: value.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) },
        { scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) },
      ],
    };
  };
}

export function useDelayedLoading(active = true) {
  const [visible, setVisible] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    setVisible(false); setSlow(false);
    if (!active) return;
    const show = setTimeout(() => setVisible(true), motion.spinnerDelay);
    const wait = setTimeout(() => setSlow(true), 3000);
    return () => { clearTimeout(show); clearTimeout(wait); };
  }, [active]);
  return { visible: active && visible, slow: active && slow };
}

export function StepTransition({ stepKey, direction = 1, children }: {
  stepKey: string | number; direction?: 1 | -1; children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState({ key: stepKey, children });
  const latest = useRef({ key: stepKey, children, direction });
  latest.current = { key: stepKey, children, direction };
  const opacity = useRef(new Animated.Value(1)).current;
  const shift = useRef(new Animated.Value(0)).current;
  const previous = useRef(children);
  if (stepKey === shown.key) previous.current = children;
  useEffect(() => {
    if (stepKey === shown.key) return;
    const exitDuration = reduced ? 90 : motion.exit;
    const exit = Animated.parallel([
      Animated.timing(opacity, { toValue: 0, duration: exitDuration, easing: motion.easeOut, useNativeDriver }),
      Animated.timing(shift, { toValue: reduced ? 0 : -direction * 8, duration: exitDuration, easing: motion.easeOut, useNativeDriver }),
    ]);
    exit.start(({ finished }) => {
      if (!finished) return;
      shift.setValue(reduced ? 0 : latest.current.direction * 14);
      setShown({ key: latest.current.key, children: latest.current.children });
    });
    return () => exit.stop();
  }, [stepKey, shown.key, direction, reduced, opacity, shift]);
  useEffect(() => {
    const enterDuration = reduced ? motion.reduced : motion.screen;
    const animation = Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: enterDuration, easing: motion.easeOut, useNativeDriver }),
      Animated.timing(shift, { toValue: 0, duration: enterDuration, easing: motion.easeOut, useNativeDriver }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [shown.key, reduced, opacity, shift]);
  return React.createElement(Animated.View, { pointerEvents: stepKey === shown.key ? "auto" : "none", style: {
    opacity, transform: reduced ? [] : [{ translateX: shift }],
  } }, stepKey === shown.key ? children : previous.current);
}

/** Scroll position of the screen's main ScrollView, shared with scroll-driven effects inside it. */
export type ScrollState = {
  y: Animated.Value;
  viewport: number;
  offset: React.RefObject<number>;
  content: React.RefObject<React.ComponentRef<typeof View> | null>;
};
export const ScrollContext = React.createContext<ScrollState | null>(null);

// Items that enter together (one scroll gesture) cascade with shrinking gaps instead of popping at once.
let burstAt = 0;
let burstCount = 0;
function burstDelay() {
  const now = Date.now();
  burstCount = now - burstAt < 160 ? burstCount + 1 : 0;
  burstAt = now;
  return motion.staggerDelays[Math.min(burstCount, 4)] ?? 135;
}

/**
 * Scroll reveal: content below the fold waits hidden and, when scrolling brings it within the
 * viewport, rises 16 px and fades in (260 ms, strong ease-out). Plays once per mount.
 * Content already on screen renders as is, so list entrances above the fold are untouched.
 */
export function ScrollReveal({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const scroll = React.useContext(ScrollContext);
  const reduced = useReducedMotion();
  const self = useRef<React.ComponentRef<typeof View>>(null);
  const progress = useRef(new Animated.Value(1)).current;
  const top = useRef<number | undefined>(undefined);
  const state = useRef<'unknown' | 'waiting' | 'shown'>('unknown');
  const viewport = scroll?.viewport ?? 0;
  const reveal = useCallback((offset: number) => {
    if (state.current !== 'waiting' || top.current === undefined || viewport <= 0) return;
    if (top.current > offset + viewport - 32) return;
    state.current = 'shown';
    Animated.timing(progress, {
      toValue: 1, duration: 260, delay: burstDelay(), easing: motion.easeOut, useNativeDriver, isInteraction: false,
    }).start();
  }, [progress, viewport]);
  const measure = useCallback(() => {
    const content = scroll?.content.current;
    if (reduced || !content || !self.current || state.current === 'shown') return;
    self.current.measureLayout(content, (_x, y) => {
      top.current = y;
      if (state.current === 'unknown') {
        const offset = scroll?.offset.current ?? 0;
        if (viewport > 0 && y > offset + viewport - 32) { state.current = 'waiting'; progress.setValue(0); }
        else state.current = 'shown';
      }
      reveal(scroll?.offset.current ?? 0);
    }, () => {});
  }, [scroll, reduced, viewport, progress, reveal]);
  useEffect(() => {
    if (!scroll || reduced) return;
    const listener = scroll.y.addListener(({ value }) => reveal(value));
    return () => scroll.y.removeListener(listener);
  }, [scroll, reduced, reveal]);
  // A reduced-motion change mid-way must never leave content hidden.
  useEffect(() => { if (reduced) { state.current = 'shown'; progress.setValue(1); } }, [reduced, progress]);
  return React.createElement(Animated.View, { ref: self, onLayout: measure, style: [style, {
    opacity: progress,
    // Translate only: scaling would shrink 48 pt touch targets while they wait below the fold.
    transform: reduced ? [] : [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
  }] }, children);
}
