import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from './i18n';
import { mapPalette } from './mapStyle';
import { useDelayedLoading, useFadeSlideEntrance, useNativeDriver, useReducedMotion } from './motion';
import { useTheme } from './theme';

// Plain land colour, identical to the WebView/html and the map's background layer, so the
// map fades in over the same base instead of cross-fading two different geographies.
export function MapLoading() {
  const theme = useTheme();
  const land = mapPalette(theme.scheme).land;
  const { t } = useLanguage();
  const label = t('map.loading');
  const reduced = useReducedMotion();
  // Fast loads (cache) never flash the pill: it only appears after spinnerDelay.
  const { visible } = useDelayedLoading(true);
  const [width, setWidth] = useState(400);
  const sweep = useRef(new Animated.Value(0)).current;
  const pillEntrance = useFadeSlideEntrance(visible ? 'map-pill' : null, 6, true);

  useEffect(() => {
    sweep.setValue(0);
    if (reduced) return;
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(sweep, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver, isInteraction: false }),
      Animated.delay(300),
      Animated.timing(sweep, { toValue: 0, duration: 0, useNativeDriver, isInteraction: false }),
    ]));
    animation.start();
    return () => animation.stop();
  }, [sweep, reduced]);

  const bandColor = theme.scheme === 'dark' ? theme.ink : theme.paper;
  const peak = theme.scheme === 'dark' ? 0.05 : 0.5;
  const band = Math.max(160, width * 0.5);

  return (
    <View testID="map-loading-overlay" accessibilityRole="progressbar" accessibilityLabel={label}
      accessibilityState={{ busy: true }} pointerEvents="none"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[StyleSheet.absoluteFill, { backgroundColor: land, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
      {!reduced && (
        <Animated.View style={{
          position: 'absolute', top: 0, bottom: 0, left: 0, width: band, flexDirection: 'row',
          transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-band, width] }) }],
        }}>
          {[0.15, 0.4, 0.7, 1, 0.7, 0.4, 0.15].map((step, index) => (
            <View key={index} style={{ flex: 1, backgroundColor: bandColor, opacity: peak * step }} />
          ))}
        </Animated.View>
      )}
      {visible && (
        <Animated.View style={[{
          minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16,
          borderRadius: 22, borderWidth: 1, borderColor: theme.edge, backgroundColor: theme.surface,
        }, pillEntrance]}>
          <ActivityIndicator animating={!reduced} hidesWhenStopped={false} color={theme.action} />
          <Text style={{ color: theme.ink, fontFamily: theme.fonts.medium, marginLeft: 8 }}>{label}</Text>
        </Animated.View>
      )}
    </View>
  );
}
