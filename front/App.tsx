import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Animated, findNodeHandle, Keyboard, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, SafeAreaView, Text, TextInput, useWindowDimensions, View,
  type PanResponderGestureState,
  type GestureResponderEvent,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold } from "@expo-google-fonts/barlow";
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold } from "@expo-google-fonts/barlow-condensed";
import { API_URL, api, setSessionExpired } from "./src/api";
import { session } from "./src/storage";
import type { Line, Route, Stop, User } from "./src/types";
import type { MapFocusTarget } from "./src/mapTypes";
import { Auth } from "./src/Auth";
import { Lines } from "./src/Lines";
import { Favorites } from "./src/FavoritesScreen";
import { GuestSettings, Profile, type ProfileSection } from "./src/Profile";
import { AdminLines } from "./src/AdminLines";
import { AdminReports } from "./src/AdminReports";
import { VehicleMap } from "./src/VehicleMap";
import { Trip } from "./src/Trip";
import { Driver } from "./src/Driver";
import { Avatar, Brand, HeaderButton, Icon, Loading, Notice, styles, type IconName } from "./src/ui";
import { requestShortcut, type Shortcut } from "./src/shortcuts";
import { ThemeProvider, useTheme } from "./src/theme";
import { LanguageProvider, t, useLanguage } from "./src/i18n";
import { NotificationProvider, useInAppNotice, useNotificationPreferences } from "./src/notify";
import {
  focusRing, motion, ScreenFade, ScrollContext, useNativeDriver, usePressScale, useReducedMotion,
  type PressState, type ScreenDirection,
} from "./src/motion";
import { Launch } from "./src/Launch";

export default function App() {
  const [loaded, fontError] = useFonts({
    Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold,
    BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold,
  });
  // An explicit font failure releases the gate and selects system font families.
  if (!loaded && !fontError) return null;
  return <ThemeProvider fontsLoaded={loaded}><SessionApp /></ThemeProvider>;
}

type Tab = "lines" | "map" | "favorites" | "trip";
type Screen = "main" | "profile" | "admin" | "reports" | "settings";
type AuthNotice = "sessionExpired" | "googleLinked" | "accountDeleted";
const tabOrder: Record<Tab, number> = { map: 0, lines: 1, favorites: 2, trip: 3 };
const tabKeys: readonly Tab[] = ["map", "lines", "favorites", "trip"];
type SidePage = { key: string; tab: Tab; side: 1 | -1 };
const screenDepth: Record<Screen, number> = { main: 0, profile: 1, settings: 1, admin: 1, reports: 2 };

function SessionApp() {
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<Tab>("map");
  const [screen, setScreen] = useState<Screen>("main");
  const [auth, setAuth] = useState(false);
  const [boot, setBoot] = useState(true);
  const [error, setError] = useState("");
  const [authNotice, setAuthNotice] = useState<AuthNotice | null>(null);
  const [launched, setLaunched] = useState(false);
  const reduced = useReducedMotion();
  const appIn = useRef(new Animated.Value(0)).current;
  function reveal() {
    Animated.timing(appIn, {
      toValue: 1, duration: reduced ? motion.reduced : motion.appIn, easing: motion.easeOut, useNativeDriver,
    }).start();
  }
  useEffect(() => {
    setSessionExpired(() => {
      if (Platform.OS === "web") void api("/auth/logout", {}).catch(() => {});
      setUser(null); setAuth(false); setScreen("main"); setTab("map");
      setError(""); setAuthNotice("sessionExpired");
    });
    let mounted = true;
    api<{ usuario: User }>("/auth/me")
      .then((data) => { if (mounted) setUser(data.usuario); })
      .catch(() => {
        /* Public catalog remains available when offline or signed out. */
      })
      .finally(() => { if (mounted) setBoot(false); });
    return () => { mounted = false; setSessionExpired(); };
  }, []);
  async function logout() {
    try {
      await api("/auth/logout", {});
      await session.remove();
      setUser(null); setAuth(false); setScreen("main"); setTab("map"); setError(""); setAuthNotice(null);
    } catch (reason) {
      setError((reason as Error).message);
    }
  }
  async function accountDeleted() {
    try {
      await session.remove();
      setError("");
    } catch {
      setError(t("common.storageError"));
    } finally {
      setUser(null); setAuth(false); setScreen("main"); setTab("map"); setAuthNotice("accountDeleted");
    }
  }
  return <LanguageProvider user={user}><NotificationProvider user={user}>
    <View style={{ flex: 1 }}>
      <Animated.View style={{ flex: 1, opacity: appIn,
        transform: reduced ? [] : [{ translateY: appIn.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
        <Shell user={user} setUser={setUser} tab={tab} setTab={setTab} screen={screen} setScreen={setScreen}
          auth={auth} setAuth={setAuth} boot={boot} error={error} authNotice={authNotice}
          onAuthDone={(value, linked) => {
            setUser(value); setAuth(false); setScreen("main"); setError("");
            setAuthNotice(linked ? "googleLinked" : null);
          }} logout={logout} accountDeleted={accountDeleted} />
      </Animated.View>
      {!launched && <Launch ready={!boot} onExit={reveal} onDone={() => setLaunched(true)} />}
    </View>
  </NotificationProvider></LanguageProvider>;
}

type ShellProps = {
  user: User | null; setUser: (user: User) => void; tab: Tab; setTab: (tab: Tab) => void;
  screen: Screen; setScreen: (screen: Screen) => void; auth: boolean; setAuth: (auth: boolean) => void;
  boot: boolean; error: string; authNotice: AuthNotice | null;
  onAuthDone: (value: User, linked?: boolean) => void; logout: () => Promise<void>; accountDeleted: () => Promise<void>;
};
const DismissArea = Platform.OS === "web" ? View : Pressable;
const dismissAreaProps = Platform.OS === "web" ? {} : { accessible: false, onPress: Keyboard.dismiss };

function dismissKeyboardOnTap(event: GestureResponderEvent) {
  const focused = TextInput.State.currentlyFocusedInput();
  if (!focused || event.nativeEvent.touches.length || event.target === focused || event.nativeEvent.target === findNodeHandle(focused)) return;
  // Let a tapped field take focus before deciding whether to dismiss the current one.
  setTimeout(() => {
    if (TextInput.State.currentlyFocusedInput() === focused) Keyboard.dismiss();
  }, 0);
}

function Shell({ user, setUser, tab, setTab, screen, setScreen, auth, setAuth, boot, error, authNotice, onAuthDone, logout, accountDeleted }: ShellProps) {
  const theme = useTheme();
  const language = useLanguage();
  const { t } = language;
  const { width } = useWindowDimensions();
  const notifications = useNotificationPreferences();
  const { notification, dismiss } = useInAppNotice();
  const [photoHeaders, setPhotoHeaders] = useState<Record<string, string> | undefined>();
  const [photoReady, setPhotoReady] = useState(false);
  const [profileSection, setProfileSection] = useState<ProfileSection | null>(null);
  const [selectedLine, setSelectedLine] = useState<Line | null>(null);
  const [mapTarget, setMapTarget] = useState<MapFocusTarget>();
  const mapRequestId = useRef(0);
  const prevNav = useRef({ tab, screen, auth });
  const inLayer = auth || screen !== "main";
  const wasInLayer = prevNav.current.auth || prevNav.current.screen !== "main";
  let screenDirection: ScreenDirection = "up";
  if (inLayer && !wasInLayer) screenDirection = auth ? "up" : "push";
  else if (!inLayer && wasInLayer) screenDirection = prevNav.current.auth ? "down" : "pop";
  else if (inLayer && screen !== prevNav.current.screen) screenDirection = screenDepth[screen] >= screenDepth[prevNav.current.screen] ? "push" : "pop";
  else if (!inLayer && tab !== prevNav.current.tab) {
    screenDirection = tabOrder[tab] > tabOrder[prevNav.current.tab] ? "right" : "left";
  }
  useEffect(() => { prevNav.current = { tab, screen, auth }; }, [tab, screen, auth]);
  useEffect(() => {
    let mounted = true;
    setPhotoReady(false);
    if (!user) { setPhotoHeaders(undefined); return; }
    void session.get().then((token) => {
      if (!mounted) return;
      setPhotoHeaders(token && Platform.OS !== "web" ? { Authorization: `Bearer ${token}` } : undefined);
      setPhotoReady(true);
    }).catch(() => { if (mounted) setPhotoReady(false); });
    return () => { mounted = false; };
  }, [user]);
  const reduced = useReducedMotion();
  const owner = user?.id ?? "public";
  const pageKey = boot ? "boot" : auth ? "auth" : screen !== "main" ? screen : user?.rol === "conductor" ? "driver" : tab;
  const viewKey = `${pageKey}-${owner}`;
  const currentTab = pageKey in tabOrder ? pageKey as Tab : null;
  // Patrón 4, deslizar entre pestañas: each tab is a full-width page. `pan` is the current page's x;
  // the side page (leaving after a tap, or peeking during a swipe) sits one screen width beside it.
  const pan = useRef(new Animated.Value(0)).current;
  const panAt = useRef(0);
  const dragShift = useRef(new Animated.Value(0)).current;
  const [side, setSide] = useState<SidePage | null>(null);
  const [swiping, setSwiping] = useState(false);
  const [slideId, setSlideId] = useState(0);
  const [shown, setShown] = useState({ key: viewKey, tab: currentTab, owner });
  if (shown.key !== viewKey) {
    // Set before this render paints, so the new page never shows a frame in its resting place.
    setShown({ key: viewKey, tab: currentTab, owner });
    if (shown.tab && currentTab && shown.owner === owner && !reduced) {
      const start = side?.tab === currentTab ? panAt.current + side.side * width
        : Math.sign(tabOrder[currentTab] - tabOrder[shown.tab]) * width;
      pan.setValue(start); panAt.current = start;
      setSide({ key: shown.key, tab: shown.tab, side: tabOrder[shown.tab] > tabOrder[currentTab] ? 1 : -1 });
      setSlideId((id) => id + 1);
    } else {
      pan.setValue(0); panAt.current = 0; setSide(null);
    }
  }
  useEffect(() => {
    if (!slideId) return;
    const settle = Animated.spring(pan, { toValue: 0, ...motion.pageSpring, useNativeDriver });
    settle.start(({ finished }) => { if (finished) { panAt.current = 0; setSide(null); } });
    return () => settle.stop();
  }, [slideId, pan]);
  const scroll = useRef<React.ElementRef<typeof Animated.ScrollView>>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollContent = useRef<React.ComponentRef<typeof View>>(null);
  const scrollOffset = useRef(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const contentHeights = useRef<Record<string, number>>({});
  const scrollState = React.useMemo(() => ({ y: scrollY, viewport: viewportHeight, offset: scrollOffset, content: scrollContent }), [scrollY, viewportHeight]);
  const maxScroll = contentHeight - viewportHeight;
  const divider = useRef(new Animated.Value(0)).current;
  const dividerVisible = useRef(false);
  const onScroll = React.useMemo(() => Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver },
  ), [scrollY]);
  useLayoutEffect(() => {
    dividerVisible.current = false;
    scrollOffset.current = 0;
    scrollY.setValue(0);
    setContentHeight(contentHeights.current[viewKey] ?? 0);
    // The new page starts at the top: the header divider fades out instead of blinking off.
    const fade = Animated.timing(divider, { toValue: 0, duration: motion.fast, easing: motion.easeOut, useNativeDriver });
    fade.start();
    return () => fade.stop();
  }, [viewKey, scrollY, divider]);
  useLayoutEffect(() => {
    const listener = scrollY.addListener(({ value }) => {
      scrollOffset.current = value;
      const visible = value > 8;
      if (visible === dividerVisible.current) return;
      dividerVisible.current = visible;
      Animated.timing(divider, {
        toValue: visible ? 1 : 0, duration: reduced ? motion.reduced : motion.fast,
        easing: motion.easeOut, useNativeDriver,
      }).start();
    });
    return () => scrollY.removeListener(listener);
  }, [scrollY, divider, reduced]);
  function resetContentScroll() {
    scroll.current?.scrollTo({ y: 0, animated: false });
    scrollOffset.current = 0;
    scrollY.setValue(0);
  }
  function selectProfileSection(section: ProfileSection | null) {
    resetContentScroll();
    setProfileSection(section);
  }
  function dismissKeyboard() {
    if (Platform.OS !== "web") Keyboard.dismiss();
  }
  const login = () => { dismissKeyboard(); setScreen("main"); setAuth(true); };
  const goTab = (value: Tab) => {
    dismissKeyboard();
    if (value !== "map") setMapTarget(undefined);
    setScreen("main"); setTab(value);
  };
  // Horizontal swipe on Lines, Favorites and My trip (never on the map, whose gestures belong to the map).
  const swipeable = !reduced && !!currentTab && currentTab !== "map";
  const swipeLatest = useRef({ swipeable, tab: currentTab, owner, width, goTab });
  swipeLatest.current = { swipeable, tab: currentTab, owner, width, goTab };
  const peekTab = useRef<Tab | null>(null);
  const swipe = useRef((() => {
    function release(_: unknown, gesture: PanResponderGestureState) {
      const { width: pageWidth, goTab: go } = swipeLatest.current;
      const neighbor = peekTab.current;
      peekTab.current = null;
      setSwiping(false);
      Animated.spring(dragShift, { toValue: 0, ...motion.pageSpring, useNativeDriver }).start();
      const flick = Math.abs(gesture.vx) > 0.35 && Math.sign(gesture.vx) === Math.sign(gesture.dx);
      if (neighbor && (Math.abs(gesture.dx) > pageWidth * 0.3 || flick)) { go(neighbor); return; }
      Animated.spring(pan, { toValue: 0, ...motion.pageSpring, useNativeDriver }).start(({ finished }) => {
        if (finished) { panAt.current = 0; setSide(null); }
      });
    }
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) => swipeLatest.current.swipeable
        && Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        pan.stopAnimation(); dragShift.stopAnimation();
        peekTab.current = null; setSide(null); setSwiping(true);
      },
      onPanResponderMove: (_, gesture) => {
        const { tab: from, owner: id, width: pageWidth } = swipeLatest.current;
        if (!from) return;
        const step = gesture.dx < 0 ? 1 : -1;
        const neighbor = tabKeys[tabOrder[from] + step] ?? null;
        // Past the first or last tab the page resists instead of following 1:1.
        const x = neighbor ? gesture.dx : gesture.dx / 4;
        pan.setValue(x); panAt.current = x; dragShift.setValue(-x / pageWidth);
        if (neighbor !== peekTab.current) {
          peekTab.current = neighbor;
          setSide(neighbor ? { key: `${neighbor}-${id}`, tab: neighbor, side: step } : null);
        }
      },
      onPanResponderRelease: release,
      onPanResponderTerminate: release,
    });
  })()).current;
  function openStop(stop: Stop, route: Route) {
    setMapTarget({ stopId: stop.paradero_id, routeId: route.id, requestId: ++mapRequestId.current });
    goTab("map");
  }
  const isProfile = !boot && !auth && screen === "profile" && !!user;
  const isProfileSection = isProfile && profileSection !== null;
  const preferenceError = isProfile ? "" : language.error || notifications.error || (theme.storageError ? t("common.storageError") : "");
  const isMap = !boot && !auth && screen === "main" && user?.rol !== "conductor" && tab === "map";
  const notices = (!!error || !!preferenceError || !!notification || !!authNotice) ? (
    <View style={{ padding: 16, paddingBottom: 0, gap: 12 }}>
      {!!error && <Notice message={error} />}
      {authNotice && (authNotice === "accountDeleted"
        ? <Notice kind="success" message={t("profile.accountDeleted")} />
        : <Notice kind="info" message={t(`auth.${authNotice}`)} />)}
      {!!preferenceError && <Notice message={preferenceError} />}
      {notification && <View style={{ gap: 8 }}>
        <Notice kind="info" message={t("common.notification", notification)} />
        <HeaderButton title={t("common.close")} onPress={dismiss} />
      </View>}
    </View>
  ) : null;
  const pageFrame = { flex: 1, width: "100%", maxWidth: 960, alignSelf: "center" } as const;
  const tabContent = (pageTab: Tab) => <>
    {user?.rol === "administrador" && <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
      <HeaderButton title={t("common.adminLines")} onPress={() => setScreen("admin")} />
    </View>}
    {pageTab === "lines" ? <Lines selectedLine={selectedLine} user={user} onLogin={login} onTrip={() => goTab("trip")} onOpenStop={openStop}
      onLineNavigation={resetContentScroll} />
      : pageTab === "favorites" ? <Favorites user={user} onLogin={login} onLines={() => { setSelectedLine(null); goTab("lines"); }} onOpenLine={(line) => { setSelectedLine(line); goTab("lines"); }} />
        : <Trip user={user} onLogin={login} />}
  </>;
  function renderPage(key: string, pageTab: Tab | null, active: boolean, x: Animated.Value | Animated.AnimatedAddition) {
    // A page that arrives sliding is already moving; it must not also fade in from blank.
    const direction: ScreenDirection = side ? "none" : screenDirection;
    const hidden = active ? {} : {
      pointerEvents: "none" as const, accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const, "aria-hidden": true,
    };
    return <Animated.View key={key} {...hidden} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, transform: [{ translateX: x }] }}>
      {pageTab === "map" ? <ScreenFade transitionKey={key} direction={direction} style={pageFrame}>
        <DismissArea {...dismissAreaProps}>
          {notices}
          {user?.rol === "administrador" && <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
            <HeaderButton title={t("common.adminLines")} onPress={() => setScreen("admin")} />
          </View>}
        </DismissArea>
        <View style={{ flex: 1, minHeight: 0 }}>
          <VehicleMap focusTarget={mapTarget} />
        </View>
      </ScreenFade>
        : <Animated.ScrollView ref={active ? scroll : undefined} onScroll={active ? onScroll : undefined} scrollEventThrottle={16}
          scrollEnabled={Platform.OS === "web" || !swiping}
          onLayout={(event) => setViewportHeight(event.nativeEvent.layout.height)}
          onContentSizeChange={(_width, height) => { contentHeights.current[key] = height; if (active) setContentHeight(height); }}
          contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === "web" ? "none" : "on-drag"}
          onTouchEnd={Platform.OS === "web" ? undefined : dismissKeyboardOnTap}>
          <ScrollContext.Provider value={active ? scrollState : null}>
            <ScreenFade transitionKey={key} direction={direction} style={pageFrame}>
              <View collapsable={false} ref={active ? scrollContent : undefined} style={{ flex: 1 }}>
                {notices}
                {pageTab ? tabContent(pageTab)
                  : boot ? <View style={styles.page}><Loading /></View> : auth ? <Auth onDone={onAuthDone} onBack={() => setAuth(false)} />
                  : screen === "profile" && user ? <Profile user={user} onUserChange={setUser} onLogout={logout} onDeleted={accountDeleted}
                    section={profileSection} onSectionChange={selectProfileSection}
                    onBack={() => setScreen("main")} onFavorites={user.rol === "conductor" ? undefined : () => goTab("favorites")} />
                  : screen === "admin" && user?.rol === "administrador" ? <AdminLines onBack={() => setScreen("main")} onReports={() => setScreen("reports")} />
                  : screen === "reports" && user?.rol === "administrador" ? <AdminReports onBack={() => setScreen("admin")} />
                  : screen === "settings" && !user ? <GuestSettings onBack={() => setScreen("main")} onLogin={login} />
                  : user?.rol === "conductor" ? <Driver />
                  : tabContent(tab)}
              </View>
            </ScreenFade>
          </ScrollContext.Provider>
        </Animated.ScrollView>}
    </Animated.View>;
  }
  return <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
    <StatusBar style={theme.scheme === "dark" ? "light" : "dark"} />
    <View style={{ flex: 1 }}>
      {!isProfileSection && <DismissArea {...dismissAreaProps} style={{ backgroundColor: theme.paper }}>
        <View style={{ width: "100%", maxWidth: 960, alignSelf: "center", paddingHorizontal: 16, paddingVertical: 4,
          flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1, flexDirection: "row", alignItems: "center", minWidth: 85 }}>
            <Brand size={22} />
          </View>
          {width >= (user ? 300 : 440) && <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Icon name="location-outline" size={14} color={theme.muted} />
            <Text style={{ fontFamily: theme.fonts.semibold, fontSize: 12, color: theme.muted }}>{t("common.city")}</Text>
          </View>}
          {user ? <Avatar photoUrl={photoReady && user.tiene_foto ? `${API_URL}/auth/me/foto` : null} headers={photoHeaders}
            label={`${t("common.profile")}: ${user.nombre}`} onPress={() => { dismissKeyboard(); setProfileSection(null); setAuth(false); setScreen("profile"); }} />
            : <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <HeaderButton title="" accessibilityLabel={t("common.settings")} icon="settings-outline"
                onPress={() => { dismissKeyboard(); setAuth(false); setScreen("settings"); }} />
              <HeaderButton title={t("common.login")} icon="person-circle-outline" onPress={login} />
            </View>}
        </View>
        <View pointerEvents="none" style={{ height: 1, backgroundColor: theme.edge }} />
        <Animated.View pointerEvents="none" style={{
          position: "absolute", bottom: 0, left: 0, right: 0, height: 1, backgroundColor: theme.border,
          opacity: divider.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: "clamp" }),
        }} />
        {/* Scroll progress as a route: a bus dot travels the line while the screen scrolls. */}
        {!isMap && maxScroll > 80 && <Animated.View pointerEvents="none" accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants" style={{ position: "absolute", left: 0, right: 0, bottom: -1, height: 9,
            justifyContent: "center", opacity: divider }}>
          <Animated.View style={{ height: 2, width: width, backgroundColor: theme.action, transformOrigin: "left",
            transform: [{ scaleX: scrollY.interpolate({ inputRange: [0, maxScroll], outputRange: [0, 1], extrapolate: "clamp" }) }] }} />
          <Animated.View style={{ position: "absolute", left: 0, width: 9, height: 9, borderRadius: 5,
            backgroundColor: theme.action, borderWidth: 2, borderColor: theme.paper,
            transform: [{ translateX: scrollY.interpolate({ inputRange: [0, maxScroll], outputRange: [0, width - 9], extrapolate: "clamp" }) }] }} />
        </Animated.View>}
      </DismissArea>}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={{ flex: 1, overflow: "hidden" }} {...swipe.panHandlers}>
          {[...(side ? [renderPage(side.key, side.tab, false, Animated.add(pan, side.side * width))] : []),
            renderPage(viewKey, currentTab, true, pan)]}
        </View>
      </KeyboardAvoidingView>
      {!auth && !isProfileSection && user?.rol !== "conductor" && <DismissArea {...dismissAreaProps} style={{ backgroundColor: theme.paper, borderTopWidth: 1, borderTopColor: theme.edge }}>
        <TabBar tab={screen === "main" ? tab : null} onChange={goTab} drag={dragShift} />
      </DismissArea>}
    </View>
  </SafeAreaView>;
}

const tabs = [
  { key: "map", icon: "map-outline", activeIcon: "map" },
  { key: "lines", icon: "list-outline", activeIcon: "list" },
  { key: "favorites", icon: "star-outline", activeIcon: "star" },
  { key: "trip", icon: "navigate-outline", activeIcon: "navigate" },
] as const;

/** Tab icon with a subtle settle spring when its tab becomes active. */
function TabIcon({ icon, activeIcon, active }: {
  icon: React.ComponentProps<typeof Icon>["name"];
  activeIcon: React.ComponentProps<typeof Icon>["name"];
  active: boolean;
}) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    scale.stopAnimation();
    if (!active || reduced) { scale.setValue(1); return; }
    scale.setValue(0.9);
    const pop = Animated.spring(scale, { toValue: 1, damping: 16, stiffness: 280, mass: 0.8, useNativeDriver });
    pop.start();
    return () => pop.stop();
  }, [active, reduced, scale]);
  return <Animated.View style={{ transform: reduced ? [] : [{ scale }] }}>
    <Icon name={active ? activeIcon : icon} color={active ? theme.action : theme.muted} size={20} />
  </Animated.View>;
}

// Mantener presionada una pestaña abre sus atajos (patrón «hold for shortcuts»).
const tabShortcuts: Partial<Record<Tab, readonly { key: Shortcut; icon: IconName }[]>> = {
  map: [{ key: "locate", icon: "locate-outline" }, { key: "searchStop", icon: "search-outline" }],
  lines: [{ key: "searchLine", icon: "search-outline" }],
  trip: [{ key: "scanQr", icon: "qr-code-outline" }],
};

function TabButton({ item, active, label, onPress, onLongPress }: {
  item: (typeof tabs)[number]; active: boolean; label: string; onPress: () => void; onLongPress?: () => void;
}) {
  const theme = useTheme();
  const { t } = useLanguage();
  const press = usePressScale({ scale: 0.96 });
  return <Pressable accessibilityRole="tab" accessibilityLabel={label}
    accessibilityState={{ selected: active }} aria-selected={active} onPress={onPress}
    onLongPress={onLongPress} delayLongPress={350}
    accessibilityHint={onLongPress ? t("common.shortcutsHint") : undefined}
    accessibilityActions={onLongPress ? [{ name: "longpress", label: t("common.shortcuts") }] : undefined}
    onAccessibilityAction={(event) => { if (event.nativeEvent.actionName === "longpress") onLongPress?.(); }}
    onPressIn={press.onPressIn} onPressOut={press.onPressOut}
    style={({ focused }: PressState) => [{
      flex: 1, minWidth: 48, minHeight: 58, paddingHorizontal: 2, paddingVertical: 6,
      alignItems: "center", justifyContent: "center", borderRadius: 8,
    }, focusRing(focused, theme.action)]}>
    <Animated.View style={[{ alignItems: "center", justifyContent: "center", gap: 2, alignSelf: "stretch" }, press.style]}>
      <TabIcon icon={item.icon} activeIcon={item.activeIcon} active={active} />
      <Text style={{ fontFamily: active ? theme.fonts.bold : theme.fonts.semibold, fontSize: 13, textAlign: "center", alignSelf: "stretch",
        color: active ? theme.action : theme.muted }}>{label}</Text>
    </Animated.View>
  </Pressable>;
}

/** Menú de atajos que crece desde la pestaña mantenida. */
function ShortcutMenu({ tab, anchor, onPick, onClose }: {
  tab: Tab; anchor: { x: number; y: number; width: number }; onPick: (shortcut: Shortcut) => void; onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const window = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const show = reduced
      ? Animated.timing(progress, { toValue: 1, duration: motion.reduced, easing: motion.easeOut, useNativeDriver })
      : Animated.spring(progress, { toValue: 1, ...motion.panelSpring, useNativeDriver });
    show.start();
    return () => show.stop();
  }, [progress, reduced]);
  const items = tabShortcuts[tab] ?? [];
  const menuWidth = 248;
  const index = tabs.findIndex((item) => item.key === tab);
  const center = anchor.x + (index + 0.5) * anchor.width / tabs.length;
  const left = Math.min(Math.max(12, center - menuWidth / 2), window.width - menuWidth - 12);
  const grow = reduced ? [] : [
    { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) },
    { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
  ];
  return <Modal transparent visible animationType="none" onRequestClose={onClose}>
    <Pressable accessibilityRole="button" accessibilityLabel={t("common.close")} onPress={onClose} style={{ flex: 1 }}>
      <Animated.View accessibilityRole="menu" accessibilityLabel={t("common.shortcuts")} onStartShouldSetResponder={() => true}
        style={{ position: "absolute", left, bottom: window.height - anchor.y + 8, width: menuWidth, padding: 6, borderRadius: 16,
          backgroundColor: theme.paper, borderWidth: 1, borderColor: theme.edge, opacity: progress, transform: grow, transformOrigin: "bottom",
          shadowColor: theme.ink, shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
        <Text style={{ color: theme.muted, fontFamily: theme.fonts.semibold, fontSize: 13, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 4 }}>
          {t("common.shortcuts")}
        </Text>
        {items.map((item) => <Pressable key={item.key} accessibilityRole="menuitem" onPress={() => onPick(item.key)}
          style={({ pressed, focused }: PressState & { pressed: boolean }) => [{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 12,
            paddingHorizontal: 12, borderRadius: 10, backgroundColor: pressed ? theme.surface : "transparent" }, focusRing(focused, theme.action)]}>
          <Icon name={item.icon} size={20} color={theme.action} />
          <Text style={{ color: theme.ink, fontFamily: theme.fonts.semibold, fontSize: 16 }}>{t(`common.shortcut.${item.key}`)}</Text>
        </Pressable>)}
      </Animated.View>
    </Pressable>
  </Modal>;
}

function TabBar({ tab: current, onChange, drag }: { tab: Tab | null; onChange: (tab: Tab) => void; drag: Animated.Value }) {
  // Outside the tabs (profile, settings, admin) no tab is selected; the indicator stays put and fades out.
  const lastTab = useRef<Tab>(current ?? "map");
  if (current) lastTab.current = current;
  const tab = lastTab.current;
  const theme = useTheme();
  const { t } = useLanguage();
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const bar = useRef<React.ComponentRef<typeof View>>(null);
  const [menu, setMenu] = useState<{ tab: Tab; anchor: { x: number; y: number; width: number } } | null>(null);
  const openMenu = (key: Tab) => bar.current?.measureInWindow((x, y, measured) => setMenu({ tab: key, anchor: { x, y, width: measured } }));
  const picked = useRef<Shortcut | null>(null);
  const pick = (shortcut: Shortcut) => {
    const target = menu?.tab;
    picked.current = shortcut;
    setMenu(null);
    if (target) onChange(target);
  };
  // After the menu unmounts: the modal returns focus to the tab on close, which would undo a focusing shortcut.
  useEffect(() => {
    if (menu || !picked.current) return;
    const shortcut = picked.current;
    picked.current = null;
    const frame = requestAnimationFrame(() => requestShortcut(shortcut));
    return () => cancelAnimationFrame(frame);
  }, [menu]);
  const target = tabs.findIndex((item) => item.key === tab) * width / tabs.length;
  const previousWidth = useRef(0);
  const x = useRef(new Animated.Value(target)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const selected = useRef(new Animated.Value(current ? 1 : 0)).current;
  useEffect(() => {
    const fade = Animated.timing(selected, { toValue: current ? 1 : 0, duration: reduced ? motion.reduced : motion.fast, easing: motion.easeOut, useNativeDriver });
    fade.start();
    return () => fade.stop();
  }, [current, reduced, selected]);
  useLayoutEffect(() => {
    const resized = previousWidth.current !== width;
    previousWidth.current = width;
    if (reduced || resized) {
      x.stopAnimation();
      x.setValue(target);
    }
    if (resized || width === 0) return;
    if (reduced) {
      opacity.stopAnimation();
      opacity.setValue(0);
      const fade = Animated.timing(opacity, { toValue: 1, duration: motion.reduced, easing: motion.easeOut, useNativeDriver });
      fade.start();
      return () => { fade.stop(); opacity.setValue(1); };
    }
    x.stopAnimation();
    const slide = Animated.spring(x, { toValue: target, ...motion.panelSpring, useNativeDriver });
    slide.start();
    return () => slide.stop();
  }, [target, width, reduced, x, opacity]);
  return <View ref={bar} accessibilityRole="tablist" accessibilityLabel={t("common.sections")}
    onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    style={{ flexDirection: "row", width: "100%", maxWidth: 640, alignSelf: "center" }}>
    {width > 0 && <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={{ position: "absolute", top: 0, bottom: 4, left: 0, width: width / tabs.length, paddingHorizontal: 4, paddingTop: 4,
        // During a swipe the indicator follows the finger (drag is the fraction of a page dragged).
        transform: [{ translateX: Animated.add(x, Animated.multiply(drag, width / tabs.length)) }], opacity: Animated.multiply(opacity, selected) }}>
      <View style={{ flex: 1, borderRadius: 10, backgroundColor: theme.surface }} />
      <View style={{ position: "absolute", top: 0, width: 28, height: 3, borderRadius: 2, backgroundColor: theme.action, alignSelf: "center" }} />
    </Animated.View>}
    {tabs.map((item) => <TabButton key={item.key} item={item} active={current === item.key}
      label={t(`common.tabs.${item.key}`)} onPress={() => onChange(item.key)}
      onLongPress={tabShortcuts[item.key] ? () => openMenu(item.key) : undefined} />)}
    {menu && <ShortcutMenu tab={menu.tab} anchor={menu.anchor} onPick={pick} onClose={() => setMenu(null)} />}
  </View>;
}
