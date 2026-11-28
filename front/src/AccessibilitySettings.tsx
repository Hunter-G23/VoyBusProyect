import React, { useState } from "react";
import { Text, View } from "react-native";
import { useLanguage } from "./i18n";
import { usePreferences, type ReduceMotionPreference, type TextScale } from "./preferences";
import { useTheme } from "./theme";
import { Notice, Segmented, useStyles } from "./ui";

export function AccessibilitySettings() {
  const theme = useTheme();
  const styles = useStyles();
  const { t } = useLanguage();
  const prefs = usePreferences();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError(t("common.storageError"));
    } finally {
      setBusy(false);
    }
  }

  const toggleOptions = [
    { value: "on" as const, label: t("common.on") },
    { value: "off" as const, label: t("common.off") },
  ];
  const displayError = error || (prefs.storageError ? t("common.storageError") : "");

  return (
    <View style={{ gap: 16, minWidth: 0 }}>
      <Text accessibilityRole="header" style={styles.section}>
        {t("common.mapAndAccessibility")}
      </Text>

      {!!displayError && <Notice message={displayError} />}

      <View style={{ gap: 8 }}>
        <Text style={styles.label}>{t("common.textSize")}</Text>
        <Segmented<TextScale>
          label={t("common.textSize")}
          value={prefs.textScale}
          disabled={busy}
          onChange={(value) => void save(() => prefs.setTextScale(value))}
          options={[
            { value: 1, label: t("common.textNormal") },
            { value: 1.15, label: t("common.textLarge") },
            { value: 1.3, label: t("common.textExtraLarge") },
          ]}
        />
        <View
          accessibilityLiveRegion="polite"
          style={{
            gap: 4,
            padding: 12,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: theme.border,
            backgroundColor: theme.surface,
          }}
        >
          <Text style={styles.small}>{t("common.textPreviewLabel")}</Text>
          <Text style={styles.label}>{t("common.textPreviewTitle")}</Text>
          <Text style={styles.body}>{t("common.textPreviewBody")}</Text>
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={styles.label}>{t("common.reduceMotion")}</Text>
        <Segmented<ReduceMotionPreference>
          label={t("common.reduceMotion")}
          value={prefs.reduceMotion}
          disabled={busy}
          onChange={(value) => void save(() => prefs.setReduceMotion(value))}
          options={[
            { value: "system", label: t("common.motionSystem") },
            { value: "on", label: t("common.motionOn") },
            { value: "off", label: t("common.motionOff") },
          ]}
        />
      </View>

      <View style={{ gap: 8 }}>
        <Text style={styles.label}>{t("common.highContrast")}</Text>
        <Segmented<"on" | "off">
          label={t("common.highContrast")}
          value={prefs.highContrast ? "on" : "off"}
          disabled={busy}
          onChange={(value) => void save(() => prefs.setHighContrast(value === "on"))}
          options={toggleOptions}
        />
        <Text style={styles.small}>{t("common.highContrastHelp")}</Text>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={styles.label}>{t("common.highlightFavorites")}</Text>
        <Segmented<"on" | "off">
          label={t("common.highlightFavorites")}
          value={prefs.highlightFavorites ? "on" : "off"}
          disabled={busy}
          onChange={(value) => void save(() => prefs.setHighlightFavorites(value === "on"))}
          options={toggleOptions}
        />
        <Text style={styles.small}>{t("common.highlightFavoritesHelp")}</Text>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={styles.label}>{t("common.showElectricOnly")}</Text>
        <Segmented<"on" | "off">
          label={t("common.showElectricOnly")}
          value={prefs.showElectricOnly ? "on" : "off"}
          disabled={busy}
          onChange={(value) => void save(() => prefs.setShowElectricOnly(value === "on"))}
          options={toggleOptions}
        />
        <Text style={styles.small}>{t("common.showElectricOnlyHelp")}</Text>
      </View>
    </View>
  );
}
