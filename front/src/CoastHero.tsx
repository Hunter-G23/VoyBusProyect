import React, { useLayoutEffect, useRef } from "react";
import { Animated, Text, View } from "react-native";
import { useTheme } from "./theme";
import { motion, ScrollContext, useChoreography, useNativeDriver, useReducedMotion } from "./motion";

const coastHeroImage = require("../assets/coast-hero.png");

export function CoastHero({ title, subtitle }: { title: string; subtitle: string }) {
  const theme = useTheme();
  const isDark = theme.scheme === "dark";
  const scroll = React.useContext(ScrollContext);
  const reduced = useReducedMotion();
  const slot = useChoreography(`hero-${title}`, 2);
  const backdrop = useRef(new Animated.Value(0)).current;
  useLayoutEffect(() => {
    backdrop.stopAnimation();
    backdrop.setValue(0);
    const anim = Animated.timing(backdrop, {
      toValue: 1, duration: reduced ? motion.reduced : 280, easing: motion.easeOut, useNativeDriver,
    });
    anim.start();
    return () => { anim.stop(); backdrop.setValue(1); };
  }, [title, reduced, backdrop]);
  // Parallax: the coast drifts slower than the page, and stretches when an iOS pull-down overscrolls.
  const y = scroll && !reduced ? scroll.y : null;
  const imageScale = y
    ? Animated.multiply(
        backdrop.interpolate({ inputRange: [0, 1], outputRange: [1.05, 1] }),
        y.interpolate({ inputRange: [-140, 0], outputRange: [1.55, 1.2], extrapolate: "clamp" }),
      )
    : backdrop.interpolate({ inputRange: [0, 1], outputRange: [1.26, 1.2] });
  const imageMotion = !reduced ? {
    transform: [
      ...(y ? [{ translateY: y.interpolate({ inputRange: [0, 160], outputRange: [0, 40], extrapolate: "clamp" }) }] : []),
      { scale: imageScale },
    ],
  } : null;
  const titleMotion = y ? {
    transform: [{ translateY: y.interpolate({ inputRange: [0, 160], outputRange: [0, 18], extrapolate: "clamp" }) }],
    opacity: y.interpolate({ inputRange: [0, 140], outputRange: [1, 0.35], extrapolate: "clamp" }),
  } : null;
  const targetOpacity = isDark ? 0.22 : 1;
  return (
    <View style={{
      position: "relative",
      minHeight: 106,
      borderRadius: 14,
      overflow: "hidden",
      backgroundColor: isDark ? theme.paper : theme.surface,
      borderWidth: isDark ? 1 : 0,
      borderColor: theme.edge,
      justifyContent: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
    }}>
      <Animated.Image
        source={coastHeroImage}
        resizeMode="cover"
        accessible={false}
        aria-hidden
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          width: "100%",
          height: "100%",
          opacity: backdrop.interpolate({ inputRange: [0, 1], outputRange: [0, targetOpacity] }),
          ...imageMotion,
        }}
      />
      <Animated.View style={[{ maxWidth: "70%", gap: 3 }, titleMotion]}>
        <Animated.View style={slot(0, "lead")}>
          <Text
            accessibilityRole="header"
            style={{
              fontFamily: theme.fonts.bold,
              fontWeight: theme.fonts.bold ? undefined : "700",
              fontSize: 34,
              lineHeight: 38,
              letterSpacing: -0.8,
              color: theme.ink,
            }}
          >
            {title}
          </Text>
        </Animated.View>
        <Animated.View style={slot(1, "support")}>
          <Text
            style={{
              fontFamily: theme.fonts.medium,
              fontSize: 13,
              lineHeight: 18,
              color: theme.muted,
            }}
          >
            {subtitle}
          </Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
