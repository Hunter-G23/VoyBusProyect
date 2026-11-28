import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from './i18n';
import { mapPalette } from './mapStyle';
import { useNativeDriver, useReducedMotion } from './motion';
import { useTheme } from './theme';

export function MapLoading({ loading }: { loading: boolean }) {
  const theme = useTheme();
  const palette = mapPalette(theme.scheme);
  const { t } = useLanguage();
  const label = t('map.loading');
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    opacity.setValue(1);
    if (reduced) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 0.5, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver, isInteraction: false }),
      Animated.timing(opacity, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver, isInteraction: false }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [opacity, reduced]);

  return (
    <View testID="map-loading-overlay" accessibilityRole="progressbar" accessibilityLabel={label}
      accessibilityState={{ busy: loading }} pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: palette.land, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '18%', backgroundColor: palette.water }} />
      <View style={{ position: 'absolute', left: '10%', top: '-10%', width: '14%', height: '48%', borderRadius: 100, backgroundColor: palette.water }} />
      <View style={{ position: 'absolute', left: '9%', top: '28%', width: '16%', height: '48%', borderRadius: 100, backgroundColor: palette.water }} />
      <View style={{ position: 'absolute', left: '10%', top: '65%', width: '13%', height: '45%', borderRadius: 100, backgroundColor: palette.water }} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
        <View style={{ position: 'absolute', top: '18%', left: '18%', width: '100%', height: 3, backgroundColor: palette.road, transform: [{ rotate: '-12deg' }] }} />
        <View style={{ position: 'absolute', top: '37%', left: '18%', width: '100%', height: 2, backgroundColor: palette.roadMinor, transform: [{ rotate: '-12deg' }] }} />
        <View style={{ position: 'absolute', top: '59%', left: '18%', width: '100%', height: 3, backgroundColor: palette.road, transform: [{ rotate: '-12deg' }] }} />
        <View style={{ position: 'absolute', top: '80%', left: '18%', width: '100%', height: 2, backgroundColor: palette.roadMinor, transform: [{ rotate: '-12deg' }] }} />
        <View style={{ position: 'absolute', top: '45%', left: '5%', width: '110%', height: 3, backgroundColor: palette.roadMinor, transform: [{ rotate: '65deg' }] }} />
        <View style={{ position: 'absolute', top: '50%', left: '32%', width: '110%', height: 2, backgroundColor: palette.road, transform: [{ rotate: '65deg' }] }} />
      </Animated.View>
      <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: theme.edge, backgroundColor: theme.surface }}>
        <ActivityIndicator color={theme.action} />
        <Text style={{ color: theme.ink, marginLeft: 8 }}>{label}</Text>
      </View>
    </View>
  );
}
