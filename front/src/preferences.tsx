import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { storage } from "./storage";
import { setReduceMotionPreference, type ReduceMotionPreference } from "./motion";

export type TextScale = 1 | 1.15 | 1.3;
export type { ReduceMotionPreference };
export type DevicePreferences = {
  textScale: TextScale;
  reduceMotion: ReduceMotionPreference;
  highContrast: boolean;
  highlightFavorites: boolean;
  showElectricOnly: boolean;
};

const STORAGE_KEY = "voybus-preferences";
const defaults: DevicePreferences = {
  textScale: 1,
  reduceMotion: "system",
  highContrast: false,
  highlightFavorites: false,
  showElectricOnly: false,
};

function parsePreferences(raw: string | null): DevicePreferences {
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return defaults;
    const textScale: TextScale = parsed.textScale === 1.15 || parsed.textScale === 1.3 ? parsed.textScale : 1;
    const reduceMotion: ReduceMotionPreference =
      parsed.reduceMotion === "on" || parsed.reduceMotion === "off" ? parsed.reduceMotion : "system";
    return {
      textScale,
      reduceMotion,
      highContrast: parsed.highContrast === true,
      highlightFavorites: parsed.highlightFavorites === true,
      showElectricOnly: parsed.showElectricOnly === true,
    };
  } catch {
    return defaults;
  }
}

export type PreferencesValue = DevicePreferences & {
  ready: boolean;
  storageError: string;
  setTextScale: (value: TextScale) => Promise<void>;
  setReduceMotion: (value: ReduceMotionPreference) => Promise<void>;
  setHighContrast: (value: boolean) => Promise<void>;
  setHighlightFavorites: (value: boolean) => Promise<void>;
  setShowElectricOnly: (value: boolean) => Promise<void>;
};

const PreferencesContext = createContext<PreferencesValue>({
  ...defaults,
  ready: true,
  storageError: "",
  setTextScale: async () => {},
  setReduceMotion: async () => {},
  setHighContrast: async () => {},
  setHighlightFavorites: async () => {},
  setShowElectricOnly: async () => {},
});

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<DevicePreferences>(defaults);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const latest = useRef<DevicePreferences>(defaults);
  latest.current = prefs;

  useEffect(() => {
    let mounted = true;
    void storage.get(STORAGE_KEY).then((stored) => {
      if (!mounted) return;
      const loaded = parsePreferences(stored);
      latest.current = loaded;
      setPrefs(loaded);
      setReduceMotionPreference(loaded.reduceMotion);
    }).catch((reason: unknown) => {
      if (mounted) setStorageError(String(reason));
    }).finally(() => {
      if (mounted) setReady(true);
    });
    return () => { mounted = false; };
  }, []);

  async function update<K extends keyof DevicePreferences>(key: K, value: DevicePreferences[K]) {
    const next: DevicePreferences = { ...latest.current, [key]: value };
    try {
      await storage.set(STORAGE_KEY, JSON.stringify(next));
      latest.current = next;
      if (key === "reduceMotion") setReduceMotionPreference(next.reduceMotion);
      setStorageError("");
      setPrefs(next);
    } catch (reason) {
      setStorageError(String(reason));
      throw reason;
    }
  }

  const value: PreferencesValue = {
    ...prefs,
    ready,
    storageError,
    setTextScale: (value) => update("textScale", value),
    setReduceMotion: (value) => update("reduceMotion", value),
    setHighContrast: (value) => update("highContrast", value),
    setHighlightFavorites: (value) => update("highlightFavorites", value),
    setShowElectricOnly: (value) => update("showElectricOnly", value),
  };

  return <PreferencesContext.Provider value={value}>{ready ? children : null}</PreferencesContext.Provider>;
}

export function usePreferences() {
  return useContext(PreferencesContext);
}
