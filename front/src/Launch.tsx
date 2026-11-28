import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from './theme';
import { useLanguage } from './i18n';
import { motion, useDelayedLoading, useFadeSlideEntrance, useNativeDriver, useReducedMotion } from './motion';

const logoMark = require('../assets/logo-mark.png');
const word = 'voybus'.split('');
const MARK = 64;
// Non-uniform letter delays: shrinking gaps read as one organic wave and complete under 500 ms.
const LETTER_DELAYS = [70, 105, 135, 160, 180, 195] as const;
const INTRO_MS = 560;

/**
 * Launch sequence: the Costa "V" settles in with a soft spring while speed lines sweep behind it,
 * and the "voybus" wordmark rises with a short non-uniform stagger. Never blocks interaction once
 * ready (tap skips immediately, and pointerEvents drops to none as soon as exit begins).
 * Reduced motion: a crisp fade with zero movement.
 */
export function Launch({ ready, onExit, onDone }: { ready: boolean; onExit: () => void; onDone: () => void }) {
  const theme = useTheme();
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const [introDone, setIntroDone] = useState(false);
  const { slow } = useDelayedLoading(!ready);
  const slowEntrance = useFadeSlideEntrance(slow && introDone ? 'slow' : null, 6);
  const mark = useRef(new Animated.Value(0)).current;
  const speed = useRef(new Animated.Value(0)).current;
  const letters = useRef(word.map(() => new Animated.Value(0))).current;
  const brandOut = useRef(new Animated.Value(0)).current;
  const backdropOut = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduced) {
      Animated.timing(mark, { toValue: 1, duration: motion.reduced, easing: motion.easeOut, useNativeDriver }).start();
      letters.forEach((letter) => letter.setValue(1));
      const hold = setTimeout(() => setIntroDone(true), motion.reduced);
      return () => clearTimeout(hold);
    }
    const intro = Animated.parallel([
      Animated.spring(mark, { toValue: 1, ...motion.panelSpring, useNativeDriver }),
      Animated.timing(speed, { toValue: 1, duration: 280, delay: 30, easing: motion.easeOut, useNativeDriver }),
      ...letters.map((letter, index) => Animated.timing(letter, {
        toValue: 1, duration: motion.enter, delay: LETTER_DELAYS[index] ?? 195, easing: motion.easeOut, useNativeDriver,
      })),
    ]);
    intro.start();
    const hold = setTimeout(() => setIntroDone(true), INTRO_MS);
    return () => { intro.stop(); clearTimeout(hold); };
    // Runs once per launch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Crisp asymmetric exit: shorter than the entrance, immediately releasing pointerEvents to the app underneath.
  useEffect(() => {
    if (!ready || !introDone) return;
    onExit();
    if (reduced) {
      const fade = Animated.timing(backdropOut, { toValue: 1, duration: motion.reduced, easing: motion.easeOut, useNativeDriver });
      fade.start(({ finished }) => { if (finished) onDone(); });
      return () => fade.stop();
    }
    const exit = Animated.parallel([
      Animated.timing(brandOut, { toValue: 1, duration: motion.exit, easing: motion.easeOut, useNativeDriver }),
      Animated.timing(backdropOut, { toValue: 1, duration: 200, delay: 35, easing: motion.easeOut, useNativeDriver }),
    ]);
    exit.start(({ finished }) => { if (finished) onDone(); });
    return () => exit.stop();
    // onExit/onDone are stable callbacks from the caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, introDone, reduced]);

  const backdrop = backdropOut.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const brandOpacity = brandOut.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const settleBack = brandOut.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] });
  const speedLine = (index: number) => ({
    position: 'absolute' as const, right: MARK * 0.55, height: 4, borderRadius: 2,
    width: 50 - index * 12, top: MARK * (0.3 + index * 0.18), backgroundColor: theme.action,
    opacity: speed.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0.5 - index * 0.12, 0] }),
    transform: [{ translateX: speed.interpolate({ inputRange: [0, 1], outputRange: [44, -42 - index * 12] }) }],
  });

  return (
    <Animated.View pointerEvents={ready ? 'none' : 'auto'}
      accessibilityRole="progressbar" accessibilityLabel="VoyBus" accessibilityState={{ busy: !ready }} aria-busy={!ready} accessibilityLiveRegion="polite"
      style={[StyleSheet.absoluteFill, { zIndex: 50, backgroundColor: theme.background, alignItems: 'center',
        justifyContent: 'center', gap: 16, opacity: backdrop }]}>
      <Pressable accessible={false} disabled={!ready} onPress={() => { if (ready) setIntroDone(true); }}
        style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: brandOpacity,
          transform: reduced ? [] : [{ scale: settleBack }] }}>
          <View style={{ width: MARK * 1.17, height: MARK }}>
            {!reduced && [0, 1, 2].map((index) => <Animated.View key={index} style={speedLine(index)} />)}
            <Animated.Image source={logoMark} accessibilityIgnoresInvertColors style={{
              width: MARK * 1.17, height: MARK, tintColor: theme.action, opacity: mark.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
              transform: reduced ? [] : [
                { scale: mark.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) },
                { rotate: mark.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '0deg'] }) },
              ],
            }} />
          </View>
          <View style={{ flexDirection: 'row' }}>
            {word.map((letter, index) => (
              <Animated.Text key={index} style={{
                fontFamily: theme.fonts.bold, fontWeight: theme.fonts.bold ? undefined : '800', fontStyle: 'italic',
                fontSize: 50, letterSpacing: -2.5, color: theme.ink,
                opacity: letters[index]!.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
                transform: reduced ? [] : [
                  { translateY: letters[index]!.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
                  { scale: letters[index]!.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }) },
                ],
              }}>{letter}</Animated.Text>
            ))}
          </View>
        </Animated.View>
      </Pressable>
      {slow && introDone && !ready && (
        <Animated.View style={slowEntrance}>
          <Text style={{ fontFamily: theme.fonts.body, fontSize: 14, color: theme.muted }}>{t('common.stillLoading')}</Text>
        </Animated.View>
      )}
    </Animated.View>
  );
}
