import React, { useEffect, useRef, useState } from "react";
import { Animated, Keyboard, StyleSheet, Text, TextInput, View } from "react-native";
import type { Line, LineStatus, Route, Stop, User } from "./types";
import { useResource } from "./useResource";
import { Back, Button, Empty, FavoriteButton, Icon, LinePlate, SkeletonRows, Notice, Segmented, useStyles } from "./ui";
import { useTheme } from "./theme";
import { useLanguage } from "./i18n";
import "./i18n/lines";
import { useShortcut } from "./shortcuts";
import {
  focusRing, motion, ScalePressable, ScrollReveal, StepTransition, useChoreography,
  useFadeSlideEntrance, useListEntrance, useNativeDriver, useReducedMotion, type PressState,
} from "./motion";
import { addFavorite, removeFavorite, useFavorites } from "./favorites";
import { LinesHeader } from "./LinesHeader";

export type LinesProps = {
  onTrip: () => void; user?: User | null; onLogin?: () => void; selectedLine?: Line | null; onLineNavigation?: () => void;
  onOpenStop: (stop: Stop, route: Route) => void;
};
function searchable(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function Lines({ onTrip, user = null, onLogin, selectedLine, onLineNavigation, onOpenStop }: LinesProps) {
  const { t } = useLanguage();
  const styles = useStyles();
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [line, setLine] = useState<Line | null>(selectedLine ?? null);
  const [route, setRoute] = useState<Route | null>(null);
  const [filter, setFilter] = useState<"all" | LineStatus>("all");
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [reminder, setReminder] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const searchFocusAnim = useRef(new Animated.Value(0)).current;
  const clearAnim = useRef(new Animated.Value(0)).current;
  const catalog = useResource<{ lineas: Line[]; version?: string }>("/red/lineas?todas=1", true);
  const routes = useResource<{ recorridos: Route[] }>(line ? `/red/lineas/${line.id}/recorridos` : null);
  const stops = useResource<{ paraderos: Stop[] }>(route ? `/red/recorridos/${route.id}/paraderos` : null);
  const saved = useFavorites(user);
  useEffect(() => { if (selectedLine) { setLine(selectedLine); setRoute(null); } }, [selectedLine]);
  useEffect(() => {
    searchFocusAnim.stopAnimation();
    Animated.timing(searchFocusAnim, {
      toValue: searchFocused ? 1 : 0, duration: reduced ? motion.reduced : motion.fast, easing: motion.easeOut, useNativeDriver,
    }).start();
  }, [searchFocused, reduced, searchFocusAnim]);
  const hasQuery = query.length > 0;
  useEffect(() => {
    clearAnim.stopAnimation();
    Animated.timing(clearAnim, {
      toValue: hasQuery ? 1 : 0, duration: reduced ? motion.reduced : motion.fast, easing: motion.easeOut, useNativeDriver,
    }).start();
  }, [hasQuery, reduced, clearAnim]);
  const needle = searchable(query.trim());
  const list = catalog.data?.lineas.filter((item) =>
    (filter === "all" || (item.estado ?? "activa") === filter) &&
    (!needle || searchable(`${item.codigo} ${item.nombre}`).includes(needle))
  ) ?? [];
  const searchRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  useShortcut('searchLine', () => searchRef.current?.focus());
  const catalogControls = useChoreography("lines-catalog-controls", 2);
  const catalogEntrance = useListEntrance("lines-catalog", list.length, !line && !!catalog.data);
  const detailSlot = useChoreography(line ? `line-detail-${line.id}` : "catalog", 3);
  const stopsEntrance = useListEntrance(`line-stops-${route?.id ?? 0}`, stops.data?.paraderos.length ?? 0, !!line && !!route);
  const routeEntrance = useFadeSlideEntrance(route ? `route-${route.id}` : null, 8, true);
  const resource = line ? routes : catalog;
  async function toggle(pulse: () => Promise<void>, routeId?: number) {
    if (!line || busy) return;
    setBusy(true); setError("");
    try {
      const input = { linea_id: line.id, recorrido_id: routeId };
      const favorite = saved.find(input);
      if (favorite) await removeFavorite(user, favorite);
      else if (await addFavorite(user, input)) setReminder(true);
      void pulse();
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  const lineSaved = !!line && !!saved.find({ linea_id: line.id });
  const routeSaved = !!line && !!route && !!saved.find({ linea_id: line.id, recorrido_id: route.id });
  const version = catalog.data?.version ?? catalog.data?.lineas.find((item) => item.fuente)?.fuente?.replace(/^gtfs:/, "");
  return <View style={styles.page} onStartShouldSetResponder={() => { Keyboard.dismiss(); return false; }}>
    <StepTransition stepKey={line ? `line-${line.id}` : "catalog"} direction={line ? 1 : -1}><View style={{ gap: 16 }}>
    {line && <Back label={t("lines.list")} onPress={() => { Keyboard.dismiss(); setLine(null); setRoute(null); onLineNavigation?.(); }} />}
    {line
      ? <Animated.View style={detailSlot(0, "lead")}><Text accessibilityRole="header" style={styles.title}>{line.nombre}</Text></Animated.View>
      : <LinesHeader lines={catalog.data?.lineas} />}
    {reminder && <View accessibilityLiveRegion="polite" style={{ gap: 8 }}>
      <Notice kind="info" message={t("lines.reminder")} />
      {onLogin && <Button title={t("lines.login")} onPress={onLogin} />}
      <Button secondary title={t("lines.dismiss")} onPress={() => setReminder(false)} />
    </View>}
    {!!error && <Notice message={t(error)} />}
    {!!saved.error && <Notice message={t(saved.error)} retry={saved.reload} stale={saved.favorites.length > 0} />}
    {!line && <Animated.View style={[{ gap: 10 }, catalogControls(1, "support")]}>
      <View style={[{ position: "relative", flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 12, paddingRight: 4, borderRadius: 10,
        borderWidth: 1, borderColor: searchFocused ? theme.action : theme.border, backgroundColor: theme.paper }, focusRing(searchFocused, theme.action)]}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, {
          borderRadius: 10, borderWidth: 2, borderColor: theme.action, opacity: searchFocusAnim,
          transform: reduced ? [] : [{ scale: searchFocusAnim.interpolate({ inputRange: [0, 1], outputRange: [0.99, 1] }) }],
        }]} />
        <Icon name="search-outline" size={19} color={searchFocused ? theme.action : theme.muted} />
        <TextInput ref={searchRef} accessibilityRole="searchbox" accessibilityLabel={t("lines.search")}
          placeholder={t("lines.search")} placeholderTextColor={theme.muted}
          autoCorrect={false} autoCapitalize="none" returnKeyType="search" value={query} onChangeText={setQuery}
          onSubmitEditing={() => Keyboard.dismiss()}
          onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)}
          style={{ flex: 1, minWidth: 48, minHeight: 48, fontSize: 16, fontFamily: theme.fonts.body, color: theme.ink }} />
        {hasQuery && <Animated.View style={{
          opacity: clearAnim,
          transform: reduced ? [] : [{ scale: clearAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
        }}>
          <ScalePressable accessibilityRole="button" accessibilityLabel={t("lines.clearSearch")}
            onPress={() => { setQuery(""); searchRef.current?.focus(); }}
            style={({ focused, pressed }: PressState) => [{
              minWidth: 44, minHeight: 44, borderRadius: 8, alignItems: "center", justifyContent: "center",
              backgroundColor: pressed ? theme.surface : "transparent",
            }, focusRing(focused, theme.action)]}>
            <Icon name="close-circle" size={20} color={theme.muted} />
          </ScalePressable>
        </Animated.View>}
      </View>
      <Segmented compact label={t("lines.filter")} value={filter} onChange={(value) => { Keyboard.dismiss(); setFilter(value); }} options={[
        { value: "all", label: t("lines.all") }, { value: "activa", label: t("lines.active") },
        { value: "inactiva", label: t("lines.inactive") }, { value: "temporal", label: t("lines.temporary") },
      ]} />
      {catalog.data && <Text accessibilityLiveRegion="polite" style={styles.small}>
        {t(list.length === 1 ? "lines.result" : "lines.results", { count: list.length })}
      </Text>}
    </Animated.View>}
    {resource.loading && !resource.data && !resource.error && <SkeletonRows count={line ? 3 : 6} />}
    {!!resource.error && <Notice message={resource.error} retry={resource.reload} stale={!!resource.data} />}
    {!line && !!list.length && <View style={{ borderTopWidth: 1, borderTopColor: theme.edge }}>
      {list.map((item, index) => <Animated.View key={item.id} style={catalogEntrance(index)}>
        <ScrollReveal>
          <LinePlate line={item} status={item.estado ?? "activa"} onPress={() => { Keyboard.dismiss(); setLine(item); onLineNavigation?.(); }} />
        </ScrollReveal>
      </Animated.View>)}
    </View>}
    {!line && catalog.data && !list.length && <View style={{ gap: 12 }}>
      <Empty title={t("lines.noResults")} text={t("lines.noResultsHelp")} />
      {(query.length > 0 || filter !== "all") && <Button secondary title={t("lines.clearFilters")} onPress={() => { Keyboard.dismiss(); setQuery(""); setFilter("all"); }} />}
    </View>}
    {line && <>
      <Animated.View style={[{ gap: 16 }, detailSlot(1, "support")]}>
        <LinePlate line={line} status={catalog.data?.lineas.find((item) => item.id === line.id)?.estado ?? line.estado ?? "activa"} />
        {(!user || user.rol === "pasajero") && <FavoriteButton key={line.id} saved={lineSaved} title={t(lineSaved ? "lines.remove" : "lines.add")} busy={busy} disabled={saved.loading || !!saved.error} onPress={(pulse) => void toggle(pulse)} />}
      </Animated.View>
      <Animated.View style={[{ gap: 16 }, detailSlot(2, "support")]}>
        <Text accessibilityRole="header" style={styles.section}>{t("lines.routes")}</Text>
        <Segmented label={t("lines.routes")} value={route?.id ?? -1} onChange={(id) => setRoute(routes.data?.recorridos.find((item) => item.id === id) ?? null)}
          options={[...(routes.data?.recorridos ?? [])].sort((a, b) => Number(!!a.variante) - Number(!!b.variante)).map((item) => ({ value: item.id, label: t("lines.route", { code: item.codigo ?? line.codigo, direction: item.sentido, name: item.nombre }) }))} />
        {routes.data?.recorridos.length === 0 && <Empty title={t("lines.empty")} text={t("lines.emptyHelp")} />}
      </Animated.View>
    </>}
    {line && route && <Animated.View style={[{ gap: 16 }, routeEntrance]}>
      <LinePlate line={{ ...line, codigo: route.codigo ?? line.codigo, nombre: route.nombre }} subtitle={route.sentido} />
      {(!user || user.rol === "pasajero") && <FavoriteButton key={route.id} saved={routeSaved} title={t(routeSaved ? "lines.remove" : "lines.add")} busy={busy} disabled={saved.loading || !!saved.error} onPress={(pulse) => void toggle(pulse, route.id)} />}
      <Text accessibilityRole="header" style={styles.section}>{t("lines.stops")}</Text>
      {stops.loading && !stops.data && !stops.error && <SkeletonRows count={5} />}
      {!!stops.error && <Notice message={stops.error} stale={!!stops.data} retry={stops.reload} />}
      <View testID="ordered-stops" accessibilityRole="list" style={styles.list}>
        {stops.data?.paraderos.map((stop, index) => <Animated.View accessibilityRole="listitem" key={stop.id} style={stopsEntrance(index)}>
          <ScrollReveal><ScalePressable scaleTo={0.985} accessibilityRole="button" accessibilityLabel={t("lines.openStop", { name: stop.nombre, code: stop.codigo })}
            onPress={() => onOpenStop(stop, route)}
            style={({ focused, pressed, hovered }: PressState) => [styles.listRow, { minHeight: 48, paddingHorizontal: 8,
              backgroundColor: focused || pressed || hovered ? theme.surface : theme.paper }, focusRing(focused, theme.action)]}>
            <Text testID="stop-position" style={styles.label}>{stop.posicion}</Text>
            <View style={styles.grow}><Text style={styles.body}>{stop.nombre}</Text><Text style={styles.small}>{stop.codigo}</Text></View>
            <Icon name="map-outline" size={20} color={theme.action} />
          </ScalePressable></ScrollReveal>
        </Animated.View>)}
      </View>
      {stops.data?.paraderos.length === 0 && <Empty title={t("lines.empty")} text={t("lines.emptyHelp")} />}
      <Button title={t("lines.trip")} onPress={onTrip} />
    </Animated.View>}
    {!!version && <Text style={styles.small}>{t("lines.attribution", { version })}</Text>}
    </View></StepTransition>
  </View>;
}
