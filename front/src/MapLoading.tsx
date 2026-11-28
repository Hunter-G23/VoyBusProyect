import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from './i18n';
import { mapPalette } from './mapStyle';
import { motion, useFadeSlideEntrance, useNativeDriver, useReducedMotion } from './motion';
import { useTheme } from './theme';

export function MapLoading({ loading }: { loading: boolean }) {
  const theme = useTheme();
  const palette = mapPalette(theme.scheme);
  const { t } = useLanguage();
  const label = t('map.loading');
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(400);
  const sweep = useRef(new Animated.Value(0)).current;
  const pillEntrance = useFadeSlideEntrance(loading ? 'map-pill' : null, 6, true);

  useEffect(() => {
    sweep.setValue(0);
    if (!loading || reduced) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(sweep, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver, isInteraction: false }),
      Animated.delay(240),
      Animated.timing(sweep, { toValue: 0, duration: 0, useNativeDriver, isInteraction: false }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [loading, sweep, reduced]);

  const bandColor = theme.scheme === 'dark' ? theme.ink : theme.paper;
  const bandOpacity = theme.scheme === 'dark' ? 0.06 : 0.42;

  return (
    <View testID="map-loading-overlay" accessibilityRole="progressbar" accessibilityLabel={label}
      accessibilityState={{ busy: loading }} pointerEvents="none"
      onLayout={(event) => setWidth(Math.max(240, event.nativeEvent.layout.width))}
      style={[StyleSheet.absoluteFill, { backgroundColor: palette.land, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '18%', backgroundColor: palette.water }} />
      <View style={{ position: 'absolute', left: '10%', top: '-10%', width: '14%', height: '48%', borderRadius: 100, backgroundColor: palette.water }} />
      <View style={{ position: 'absolute', left: '9%', top: '28%', width: '16%', height: '48%', borderRadius: 100, backgroundColor: palette.water }} />
      <View style={{ position: 'absolute', left: '10%', top: '65%', width: '13%', height: '45%', borderRadius: 100, backgroundColor: palette.water }} />
      <View style={StyleSheet.absoluteFill}>
        <View style={{ position: 'absolute', top: '18%', left: '18%', width: '100%', height: 3, backgroundColor: palette.road, transform: [{ rotate: '-12deg' }] }} />
        <View style={{ position: 'absolute', top: '37%', left: '18%', width: '100%', height: 2, backgroundColor: palette.roadMinor, transform: [{ rotate: '-12deg' }] }} />
        <View style={{ position: 'absolute', top: '59%', left: '18%', width: '100%', height: 3, backgroundColor: palette.road, transform: [{ rotate: '-12deg' }] }} />
        <View style={{ position: 'absolute', top: '80%', left: '18%', width: '100%', height: 2, backgroundColor: palette.roadMinor, transform: [{ rotate: '-12deg' }] }} />
        <View style={{ position: 'absolute', top: '45%', left: '5%', width: '110%', height: 3, backgroundColor: palette.roadMinor, transform: [{ rotate: '65deg' }] }} />
        <View style={{ position: 'absolute', top: '50%', left: '32%', width: '110%', height: 2, backgroundColor: palette.road, transform: [{ rotate: '65deg' }] }} />
      </View>
      {!reduced && loading && (
        <Animated.View style={{
          position: 'absolute', top: 0, bottom: 0, width: 140, flexDirection: 'row',
          transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-160, width + 160] }) }],
        }}>
          <View style={{ flex: 1, backgroundColor: bandColor, opacity: bandOpacity * 0.4 }} />
          <View style={{ flex: 1.4, backgroundColor: bandColor, opacity: bandOpacity }} />
          <View style={{ flex: 1, backgroundColor: bandColor, opacity: bandOpacity * 0.4 }} />
        </Animated.View>
      )}
      <Animated.View style={[{
        minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16,
        borderRadius: 22, borderWidth: 1, borderColor: theme.edge, backgroundColor: theme.surface,
      }, pillEntrance]}>
        <ActivityIndicator animating={!reduced} hidesWhenStopped={false} color={theme.action} />
        <Text style={{ color: theme.ink, fontFamily: theme.fonts.medium, marginLeft: 8 }}>{label}</Text>
      </Animated.View>
    </View>
  );
}
