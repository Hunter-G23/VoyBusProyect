import React, { useEffect, useRef } from "react";
import { Animated, Image, Text, View } from "react-native";
import type { Line } from "./types";
import { useTheme } from "./theme";
import { useLanguage } from "./i18n";
import { usePreferences } from "./preferences";
import { lineColors } from "./ui";
import { motion, ScrollContext, useChoreography, useNativeDriver, useReducedMotion } from "./motion";

const logoMark = require("../assets/logo-mark.png");
const FLIP_STAGGER = 38;

/**
 * Portada de Líneas: el letrero de un paradero de la costanera de Antofagasta, con el mar y La Portada detrás.
 * Las placas del letrero son las líneas reales del catálogo, con sus colores GTFS; las que no operan quedan
 * apagadas y tachadas. Al llegar los datos, las placas giran como un letrero de destino (rotateX escalonado);
 * con scroll, el mar se desplaza más lento que la página.
 */
export function LinesHeader({ lines }: { lines: Line[] | undefined }) {
  const theme = useTheme();
  const { t } = useLanguage();
  const { textScale } = usePreferences();
  const reduced = useReducedMotion();
  const scroll = React.useContext(ScrollContext);
  const slot = useChoreography("lines-header", 2);
  const ready = !!lines?.length;
  const flips = useRef<Animated.Value[]>([]).current;
  while (flips.length < (lines?.length ?? 0)) flips.push(new Animated.Value(0));
  useEffect(() => {
    if (!ready) return;
    const flip = Animated.stagger(reduced ? 0 : FLIP_STAGGER, flips.map((value) => Animated.timing(value, {
      toValue: 1, duration: reduced ? motion.reduced : 340, easing: motion.easeOut, useNativeDriver,
    })));
    flip.start();
    return () => { flip.stop(); flips.forEach((value) => value.setValue(1)); };
  }, [ready, reduced, flips]);
  const byState = (state: string) => (lines ?? []).filter((line) => (line.estado ?? "activa") === state);
  const active = byState("activa"); const temporary = byState("temporal"); const inactive = byState("inactiva");
  const codes = (items: Line[]) => items.map((line) => line.codigo).join(" · ");
  const y = scroll && !reduced ? scroll.y : null;
  const drift = y ? { transform: [{ translateX: y.interpolate({ inputRange: [0, 200], outputRange: [0, -28], extrapolate: "clamp" }) }] } : null;
  const plateSize = Math.round(17 * textScale);

  return <View style={{ borderRadius: 16, overflow: "hidden", backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.edge }}>
    <View style={{ padding: 16, paddingBottom: 0, gap: 14 }}>
      <Animated.View style={slot(0, "lead")}>
        <Text accessibilityRole="header" style={{ fontFamily: theme.fonts.display, fontWeight: theme.fonts.display ? undefined : "800",
          fontSize: Math.round(44 * textScale), lineHeight: Math.round(46 * textScale), letterSpacing: -0.5, color: theme.ink }}>{t("lines.title")}</Text>
        <Text style={{ fontFamily: theme.fonts.semibold, fontSize: Math.round(15 * textScale), color: theme.muted }}>{t("lines.intro")}</Text>
      </Animated.View>

      {ready && <Animated.View style={[{ flexDirection: "row", alignItems: "stretch", gap: 0 }, slot(1, "support")]}>
        {/* The stop sign: a plate on a post, like the ones along the costanera. */}
        <View style={{ alignItems: "flex-start", flexShrink: 1 }}>
          <View accessible accessibilityLabel={t("lines.operating", { active: active.length, total: lines.length })}
            style={{ backgroundColor: theme.plate, borderRadius: 10, borderWidth: 1, borderColor: theme.edge, padding: 8, gap: 8, maxWidth: 300 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Image source={logoMark} accessibilityIgnoresInvertColors style={{ width: 23, height: 20, tintColor: theme.onPlate }} />
              <Text style={{ fontFamily: theme.fonts.heading, fontWeight: theme.fonts.heading ? undefined : "700", fontSize: plateSize,
                color: theme.onPlate, flexShrink: 1 }}>{t("lines.operating", { active: active.length, total: lines.length })}</Text>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
              {lines.map((line, index) => <Plate key={line.id} line={line} size={plateSize} flip={flips[index]!} reduced={reduced} />)}
            </View>
          </View>
          <View style={{ width: 5, height: 18, marginLeft: 18, backgroundColor: theme.plate, borderWidth: 1, borderTopWidth: 0, borderColor: theme.edge }} />
        </View>
      </Animated.View>}
    </View>

    {/* The coast: the shore where the stop stands, the sea, and La Portada, the arch of layered rock off the northern shore. */}
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={[{ height: ready ? 22 : 14, marginHorizontal: -40, zIndex: -1 }, drift]}>
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: theme.sea, borderTopWidth: 2, borderTopColor: theme.edge }} />
      {[{ left: 70, width: 34 }, { left: 150, width: 22 }, { left: 230, width: 40 }, { left: 330, width: 26 }].map((wave, index) =>
        <View key={index} style={{ position: "absolute", top: 8 + (index % 2) * 5, left: wave.left, width: wave.width, height: 2, borderRadius: 1,
          backgroundColor: theme.paper, opacity: 0.6 }} />)}
      <View style={{ position: "absolute", right: 64, bottom: 6, width: 62, height: 42, borderTopLeftRadius: 28, borderTopRightRadius: 12,
        backgroundColor: theme.muted, overflow: "hidden", alignItems: "center", justifyContent: "flex-end" }}>
        {[13, 24].map((top) => <View key={top} style={{ position: "absolute", top, left: 0, right: 0, height: 2, backgroundColor: theme.surface, opacity: 0.35 }} />)}
        <View style={{ width: 20, height: 22, marginRight: 10, borderTopLeftRadius: 10, borderTopRightRadius: 10, backgroundColor: theme.sea }} />
      </View>
    </Animated.View>

    {ready && (temporary.length > 0 || inactive.length > 0) && <View style={{ paddingHorizontal: 16, paddingVertical: 12, gap: 6, backgroundColor: theme.paper,
      borderTopWidth: 1, borderTopColor: theme.edge }}>
      {temporary.length > 0 && <StatusLine color={theme.temporaryInk} label={t("lines.temporaryNow")} codes={codes(temporary)} />}
      {inactive.length > 0 && <StatusLine color={theme.error} label={t("lines.inactiveNow")} codes={codes(inactive)} />}
    </View>}
  </View>;
}

/** One line on the stop sign, in its GTFS colour; it flips into place like a destination board. */
function Plate({ line, size, flip, reduced }: { line: Line; size: number; flip: Animated.Value; reduced: boolean }) {
  const theme = useTheme();
  const official = lineColors[line.codigo.replace(/(?:N|Y\d+)$/, "")];
  const running = (line.estado ?? "activa") === "activa";
  const background = official?.background ?? (line.color && /^#[0-9a-f]{6}$/i.test(line.color) ? line.color : theme.action);
  const ink = official?.text ?? (line.color_texto && /^#[0-9a-f]{6}$/i.test(line.color_texto) ? line.color_texto : theme.onAction);
  return <Animated.View style={{
    minWidth: size * 2.6, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5, alignItems: "center",
    backgroundColor: running ? background : "transparent", borderWidth: 1, borderColor: running ? background : theme.border,
    opacity: running ? flip : flip.interpolate({ inputRange: [0, 1], outputRange: [0, 0.7] }),
    transform: reduced ? [] : [{ perspective: 400 }, { rotateX: flip.interpolate({ inputRange: [0, 1], outputRange: ["-90deg", "0deg"] }) }],
  }}>
    <Text style={{ fontFamily: theme.fonts.heading, fontWeight: theme.fonts.heading ? undefined : "700", fontSize: size, lineHeight: Math.round(size * 1.2),
      color: running ? ink : theme.onPlate, textDecorationLine: running ? "none" : "line-through" }}>{line.codigo}</Text>
  </Animated.View>;
}

function StatusLine({ color, label, codes }: { color: string; label: string; codes: string }) {
  const theme = useTheme();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
    <Text style={{ fontFamily: theme.fonts.body, fontSize: 15, color: theme.ink, flexShrink: 1 }}>
      {label}{codes ? <Text style={{ fontFamily: theme.fonts.semibold }}>{` ${codes}`}</Text> : null}
    </Text>
  </View>;
}
