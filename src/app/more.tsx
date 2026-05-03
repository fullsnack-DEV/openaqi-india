import * as Haptics from "expo-haptics";
import {
  CloudRain,
  CloudSun,
  Info,
  Moon,
  RadioTower,
  ShieldCheck,
  Snowflake,
  Sun,
  SunMedium,
} from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { useProvidersQuery } from "@/api/queries";
import { AppText } from "@/components/openaqi/app-text";
import { GlassSurface } from "@/components/openaqi/glass-surface";
import { Screen } from "@/components/openaqi/screen";
import { OpenAqiTokens } from "@/constants/theme";
import { useDisplayWeatherCondition } from "@/hooks/use-display-weather-condition";
import {
  type AtmospherePreviewMode,
  useAtmospherePreviewStore,
} from "@/store/atmosphere-preview";

const PREVIEW_OPTIONS: {
  mode: AtmospherePreviewMode;
  label: string;
  hint: string;
}[] = [
  { mode: "auto", label: "Auto", hint: "Follow station data" },
  { mode: "rain", label: "Rain", hint: "Monsoon backdrop" },
  { mode: "summer", label: "Summer", hint: "Heat haze + vapour" },
  { mode: "winter", label: "Winter", hint: "Cool snow tones" },
  { mode: "sun", label: "Sun", hint: "Clear bright sky" },
];

function PreviewChipIcon({
  mode,
  selected,
}: {
  mode: AtmospherePreviewMode;
  selected: boolean;
}) {
  const on = OpenAqiTokens.color.ink;
  const off =
    mode === "rain"
      ? OpenAqiTokens.color.teal
      : mode === "summer"
        ? OpenAqiTokens.color.amber
        : mode === "winter"
          ? "rgba(200, 230, 255, 0.85)"
          : mode === "sun"
            ? OpenAqiTokens.color.amber
            : OpenAqiTokens.color.muted;
  const c = selected ? on : off;
  const size = 16;
  switch (mode) {
    case "auto":
      return <SunMedium color={c} size={size} />;
    case "rain":
      return <CloudRain color={c} size={size} />;
    case "summer":
      return <CloudSun color={c} size={size} />;
    case "winter":
      return <Snowflake color={c} size={size} />;
    case "sun":
      return <Sun color={c} size={size} />;
  }
}

export default function MoreScreen() {
  const providersQuery = useProvidersQuery();
  const previewMode = useAtmospherePreviewStore((s) => s.mode);
  const setPreviewMode = useAtmospherePreviewStore((s) => s.setMode);
  const forceNightPreview = useAtmospherePreviewStore((s) => s.forceNightPreview);
  const setForceNightPreview = useAtmospherePreviewStore(
    (s) => s.setForceNightPreview,
  );
  const condition = useDisplayWeatherCondition("haze");

  const onSelectPreview = (mode: AtmospherePreviewMode) => {
    setPreviewMode(mode);
    void Haptics.selectionAsync();
  };

  const onSelectNightLive = () => {
    setForceNightPreview(false);
    void Haptics.selectionAsync();
  };

  const onSelectNightForce = () => {
    setForceNightPreview(true);
    void Haptics.selectionAsync();
  };

  return (
    <Screen condition={condition} style={styles.screen}>
      <View style={styles.header}>
        <View>
          <AppText variant="eyebrow">More</AppText>
          <AppText variant="headline">Data trust</AppText>
        </View>
        <ShieldCheck color={OpenAqiTokens.color.teal} size={24} />
      </View>

      <GlassSurface style={styles.card}>
        <View style={styles.row}>
          <RadioTower color={OpenAqiTokens.color.amber} size={22} />
          <View style={styles.rowText}>
            <AppText variant="bodyStrong">Open Air Quality Platform</AppText>
            <AppText variant="body">
              Live and historical AQ data from OAQ, signed through the public
              broker session.
            </AppText>
          </View>
        </View>
      </GlassSurface>

      <GlassSurface style={styles.card}>
        <View style={styles.row}>
          <Info color={OpenAqiTokens.color.teal} size={22} />
          <View style={styles.rowText}>
            <AppText variant="bodyStrong">Providers</AppText>
            {(providersQuery.data ?? []).map((provider) => (
              <AppText
                key={provider.id}
                variant="caption"
                style={styles.provider}
              >
                {provider.name}: {provider.attribution}
              </AppText>
            ))}
            {!providersQuery.data?.length ? (
              <AppText variant="caption">
                CPCB, Airnet, and Aurassure attribution loads from OAQ.
              </AppText>
            ) : null}
          </View>
        </View>
      </GlassSurface>

      <GlassSurface style={styles.card}>
        <View style={styles.previewHeader}>
          <CloudSun color={OpenAqiTokens.color.teal} size={22} />
          <View style={styles.previewHeaderText}>
            <AppText variant="bodyStrong">Season & weather preview</AppText>
            <AppText variant="caption">
              Try rain, summer heat, winter snow, or clear sun on every tab. Auto
              blends Open-Meteo (WMO codes at the station) with station sensors when
              you open Nearby or Trends.
            </AppText>
          </View>
        </View>
        <View style={styles.segment}>
          {PREVIEW_OPTIONS.map(({ mode, label, hint }) => {
            const selected = previewMode === mode;
            return (
              <Pressable
                key={mode}
                accessibilityLabel={`${label}. ${hint}`}
                onPress={() => onSelectPreview(mode)}
                style={[
                  styles.segmentChip,
                  selected && styles.segmentChipSelected,
                ]}
              >
                <PreviewChipIcon mode={mode} selected={selected} />
                <AppText
                  variant="caption"
                  style={[
                    styles.segmentLabel,
                    selected && styles.segmentLabelSelected,
                  ]}
                >
                  {label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <AppText variant="caption" style={styles.nightSectionLabel}>
          Night sky (all tabs)
        </AppText>
        <View style={styles.segment}>
          <Pressable
            accessibilityHint="Use real sunset and sunrise for dark gradients"
            accessibilityLabel="Live night detection"
            onPress={onSelectNightLive}
            style={[
              styles.segmentChip,
              !forceNightPreview && styles.segmentChipSelected,
            ]}
          >
            <SunMedium
              color={
                !forceNightPreview
                  ? OpenAqiTokens.color.ink
                  : OpenAqiTokens.color.muted
              }
              size={16}
            />
            <AppText
              variant="caption"
              style={[
                styles.segmentLabel,
                !forceNightPreview && styles.segmentLabelSelected,
              ]}
            >
              Live
            </AppText>
          </Pressable>
          <Pressable
            accessibilityHint="Force dark gradients and moving night veil"
            accessibilityLabel="Simulate night"
            onPress={onSelectNightForce}
            style={[
              styles.segmentChip,
              forceNightPreview && styles.segmentChipSelected,
            ]}
          >
            <Moon
              color={
                forceNightPreview
                  ? OpenAqiTokens.color.ink
                  : "rgba(200, 220, 255, 0.85)"
              }
              size={16}
            />
            <AppText
              variant="caption"
              style={[
                styles.segmentLabel,
                forceNightPreview && styles.segmentLabelSelected,
              ]}
            >
              Night
            </AppText>
          </Pressable>
        </View>
      </GlassSurface>

      <GlassSurface style={styles.card}>
        <AppText variant="bodyStrong">Design system status</AppText>
        <AppText variant="body">
          Tokens, glass surfaces, weather backdrops, AQI number treatment, Skia
          exposure timeline, and query wiring are ready for the first feature
          pass.
        </AppText>
      </GlassSurface>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingBottom: 92,
    gap: 16,
  },
  header: {
    paddingTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  card: {
    padding: 16,
    gap: 12,
  },
  row: {
    flexDirection: "row",
    gap: 12,
  },
  rowText: {
    flex: 1,
    gap: 8,
  },
  provider: {
    color: OpenAqiTokens.color.muted,
  },
  previewHeader: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  previewHeaderText: {
    flex: 1,
    gap: 6,
  },
  segment: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  segmentChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(6,17,22,0.25)",
  },
  segmentChipSelected: {
    backgroundColor: OpenAqiTokens.color.teal,
    borderColor: OpenAqiTokens.color.teal,
  },
  segmentLabel: {
    color: OpenAqiTokens.color.ink,
  },
  segmentLabelSelected: {
    color: OpenAqiTokens.color.ink,
    fontWeight: "600",
  },
  nightSectionLabel: {
    marginTop: 10,
    color: OpenAqiTokens.color.muted,
  },
});
