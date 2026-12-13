import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useTheme } from './theme';
import { useLanguage } from './i18n';
import { motion, useDelayedLoading, useFadeSlideEntrance, useNativeDriver, useReducedMotion, useReducedMotionKnown } from './motion';

const logoMark = require('../assets/logo-mark.png');
// La micro llega al paradero: aparece chica a lo lejos, se acerca, frena (la suspensión se hunde y rebota)
// y recién detenida corre a un lado para dejar salir el nombre desde detrás.
const ARRIVE_DELAY = 120;
const ARRIVE_MS = 1000;
const STOP_AT = ARRIVE_DELAY + ARRIVE_MS;
const REVEAL_AT = STOP_AT + 60;
const REVEAL_MS = 560;
const TAGLINE_AT = REVEAL_AT + 380;
const INTRO_MS = 2150;
// Apparent size of something approaching at constant height: 1 / distance. Far away it barely grows,
// the last metres fill the view, and the braking curve (ease-out) slows the final ones.
const APPROACH = { inputRange: [0, 0.5, 0.75, 0.9, 1], scale: [0.2, 0.333, 0.5, 0.714, 1], rise: [-30, -25, -18, -10, 0] };

/**
 * Launch sequence (about 2.1 s): the bus arrives at the stop from the distance, brakes with a suspension dip, then
 * slides aside while the "voybus" wordmark is drawn out from behind it; the tagline follows. Never blocks interaction
 * once ready (tap skips immediately, and pointerEvents drops to none as soon as exit begins).
 * Reduced motion: a crisp fade with zero movement.
 */
export function Launch({ ready, onExit, onDone }: { ready: boolean; onExit: () => void; onDone: () => void }) {
  const theme = useTheme();
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const known = useReducedMotionKnown();
  const { width: screen } = useWindowDimensions();
  const [introDone, setIntroDone] = useState(false);
  const { slow } = useDelayedLoading(!ready);
  const slowEntrance = useFadeSlideEntrance(slow && introDone ? 'slow' : null, 6);
  const arrive = useRef(new Animated.Value(0)).current;
  const brake = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const tagline = useRef(new Animated.Value(0)).current;
  const brandOut = useRef(new Animated.Value(0)).current;
  const backdropOut = useRef(new Animated.Value(0)).current;
  const mark = screen < 360 ? 60 : 76;
  const fontSize = Math.round(mark * 0.72);
  const [wordWidth, setWordWidth] = useState(mark * 2.2);

  // Waits until the reduce-motion setting is known: starting on the default would fade the bus in at once.
  useEffect(() => {
    if (!known) return;
    if (reduced) {
      reveal.setValue(1);
      const fade = Animated.parallel([arrive, tagline].map((value) => Animated.timing(value, {
        toValue: 1, duration: motion.reduced, easing: motion.easeOut, useNativeDriver,
      })));
      fade.start();
      const hold = setTimeout(() => setIntroDone(true), motion.reduced);
      return () => { fade.stop(); clearTimeout(hold); };
    }
    const intro = Animated.parallel([
      Animated.timing(arrive, { toValue: 1, duration: ARRIVE_MS, delay: ARRIVE_DELAY, easing: Easing.out(Easing.cubic), useNativeDriver }),
      Animated.sequence([
        Animated.delay(STOP_AT - 90),
        Animated.timing(brake, { toValue: 1, duration: 110, easing: motion.easeOut, useNativeDriver }),
        Animated.spring(brake, { toValue: 0, damping: 7, stiffness: 260, mass: 0.6, useNativeDriver }),
      ]),
      Animated.timing(reveal, { toValue: 1, duration: REVEAL_MS, delay: REVEAL_AT, easing: Easing.bezier(0.65, 0, 0.35, 1), useNativeDriver }),
      Animated.timing(tagline, { toValue: 1, duration: 420, delay: TAGLINE_AT, easing: motion.easeOut, useNativeDriver }),
    ]);
    intro.start();
    const hold = setTimeout(() => setIntroDone(true), INTRO_MS);
    return () => { intro.stop(); clearTimeout(hold); };
    // Runs once per launch, as soon as the motion preference is known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known]);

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
  const approach = (outputRange: number[]) => arrive.interpolate({ inputRange: APPROACH.inputRange, outputRange });
  // Until the name comes out, the bus alone is centred on screen.
  const centre = reveal.interpolate({ inputRange: [0, 1], outputRange: [wordWidth / 2, 0] });

  return (
    <Animated.View pointerEvents={ready ? 'none' : 'auto'}
      accessibilityRole="progressbar" accessibilityLabel="VoyBus" accessibilityState={{ busy: !ready }} aria-busy={!ready} accessibilityLiveRegion="polite"
      style={[StyleSheet.absoluteFill, { zIndex: 50, backgroundColor: theme.background, alignItems: 'center',
        justifyContent: 'center', gap: 16, opacity: backdrop }]}>
      <Pressable accessible={false} disabled={!ready} onPress={() => { if (ready) setIntroDone(true); }}
        style={{ alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ flexDirection: 'row', alignItems: 'center', opacity: brandOpacity,
          transform: reduced ? [] : [{ translateX: centre }, { scale: settleBack }] }}>
          <View style={{ width: mark * 1.17, height: mark, zIndex: 1 }}>
            {/* Shadow on the road: a smudge far away, a firm ellipse once the bus is at the stop. */}
            {!reduced && <Animated.View style={{ position: 'absolute', left: mark * 0.06, right: mark * 0.06, bottom: -mark * 0.1, height: mark * 0.13,
              borderRadius: 999, backgroundColor: theme.ink, opacity: approach([0, 0.04, 0.08, 0.12, 0.16]),
              transform: [{ translateY: approach(APPROACH.rise) }, { scale: approach(APPROACH.scale) },
                { scaleX: brake.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }} />}
            <Animated.Image source={logoMark} accessibilityIgnoresInvertColors style={{
              width: mark * 1.17, height: mark, tintColor: theme.action, transformOrigin: 'bottom',
              opacity: reduced ? arrive : arrive.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 1] }),
              transform: reduced ? [] : [
                { translateY: Animated.add(approach(APPROACH.rise), brake.interpolate({ inputRange: [0, 1], outputRange: [0, mark * 0.04] })) },
                { scale: approach(APPROACH.scale) },
                // Braking: the front dips on its suspension (seen head-on, it squats), then rebounds.
                { scaleY: brake.interpolate({ inputRange: [0, 1], outputRange: [1, 0.93] }) },
                { scaleX: brake.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) },
              ],
            }} />
          </View>
          {/* The name is clipped at the bus's side, so it is drawn out from behind it. */}
          <View onLayout={(event) => setWordWidth(event.nativeEvent.layout.width)} style={{ overflow: 'hidden', paddingLeft: mark * 0.16, paddingRight: 6 }}>
            <Animated.Text style={{
              fontFamily: theme.fonts.bold, fontWeight: theme.fonts.bold ? undefined : '800', fontStyle: 'italic',
              fontSize, letterSpacing: -fontSize * 0.05, color: theme.ink,
              opacity: reduced ? arrive : 1,
              // 16 px more: the italic "s" overhangs its box and would peek out before the reveal.
              transform: reduced ? [] : [{ translateX: reveal.interpolate({ inputRange: [0, 1], outputRange: [-wordWidth - 16, 0] }) }],
            }}>voybus</Animated.Text>
          </View>
        </Animated.View>
        <Animated.Text style={{ marginTop: 18, textAlign: 'center', fontFamily: theme.fonts.semibold, fontSize: 16, color: theme.muted,
          opacity: Animated.multiply(tagline, brandOpacity),
          transform: reduced ? [] : [{ translateY: tagline.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
          {t('common.tagline')}
        </Animated.Text>
      </Pressable>
      {slow && introDone && !ready && (
        <Animated.View style={slowEntrance}>
          <Text style={{ fontFamily: theme.fonts.body, fontSize: 14, color: theme.muted }}>{t('common.stillLoading')}</Text>
        </Animated.View>
      )}
    </Animated.View>
  );
}
