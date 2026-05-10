import { ScrollView, StyleSheet, View } from "react-native";

import { AppText } from "./app-text";

import { OpenAqiTokens } from "@/constants/theme";
import { formatDuration } from "@/domain/aqi";
import { ExposureSegment } from "@/domain/types";

type ExposureTimelineProps = {
  segments: ExposureSegment[];
};

const TIER_ORDER = ["Clean", "Caution", "Poor"] as const;

function tierMinutes(segments: ExposureSegment[], label: string): number {
  return segments.find((s) => s.label === label)?.minutes ?? 0;
}

/** Horizontal chips — no progress bar; shows how long you spent in each band today. */
export function MiniExposureSummary({ segments }: ExposureTimelineProps) {
  const poor = tierMinutes(segments, "Poor");
  const total = segments.reduce((s, x) => s + x.minutes, 0);

  return (
    <View style={styles.miniWrap}>
      <View style={styles.miniHeader}>
        <AppText variant="caption" style={styles.miniTitle}>
          {"Today's air mix"}
        </AppText>
        <AppText variant="caption" style={styles.miniMeta}>
          {total <= 0
            ? "No timeline samples yet"
            : `${formatDuration(poor)} in poor air`}
        </AppText>
      </View>
      {total > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
          contentContainerStyle={styles.chipRowScroll}
        >
          {TIER_ORDER.map((label) => {
            const seg = segments.find((s) => s.label === label);
            if (!seg || seg.minutes <= 0) {
              return null;
            }
            return (
              <View
                key={label}
                style={[
                  styles.chip,
                  {
                    backgroundColor: `${seg.color}18`,
                    borderColor: `${seg.color}55`,
                  },
                ]}
              >
                <View
                  style={[styles.chipDot, { backgroundColor: seg.color }]}
                />
                <AppText variant="caption" style={styles.chipLabel}>
                  {label}
                </AppText>
                <AppText variant="caption" style={styles.chipValue}>
                  {formatDuration(seg.minutes)}
                </AppText>
              </View>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

/** Trends screen — same idea with a short explanation, no strip chart. */
export function ExposureSummary({ segments }: ExposureTimelineProps) {
  const poor = tierMinutes(segments, "Poor");
  const total = segments.reduce((s, x) => s + x.minutes, 0);

  return (
    <View style={styles.fullWrap}>
      <View style={styles.fullHeader}>
        <AppText variant="bodyStrong">Exposure split</AppText>
        <AppText variant="caption" style={styles.fullSub}>
          Time in each air-quality band from your recent readings (15-minute steps).
        </AppText>
      </View>
      <AppText variant="caption" style={styles.fullStat}>
        {total <= 0
          ? "No samples in range yet."
          : `Worst stretch: ${formatDuration(poor)} in poor air`}
      </AppText>
      {total > 0 ? (
        <View style={styles.chipColumn}>
          {TIER_ORDER.map((label) => {
            const seg = segments.find((s) => s.label === label);
            if (!seg || seg.minutes <= 0) {
              return null;
            }
            return (
              <View
                key={label}
                style={[
                  styles.chipLarge,
                  {
                    backgroundColor: `${seg.color}14`,
                    borderColor: `${seg.color}44`,
                  },
                ]}
              >
                <View style={styles.chipLargeLeft}>
                  <View
                    style={[styles.chipDotLg, { backgroundColor: seg.color }]}
                  />
                  <AppText variant="bodyStrong" style={styles.chipTitle}>
                    {label}
                  </AppText>
                </View>
                <AppText variant="bodyStrong" style={styles.chipDuration}>
                  {formatDuration(seg.minutes)}
                </AppText>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  miniWrap: {
    gap: 10,
    width: "100%",
  },
  miniHeader: {
    alignItems: "baseline",
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  miniTitle: {
    color: OpenAqiTokens.color.muted,
    letterSpacing: 0.2,
  },
  miniMeta: {
    color: OpenAqiTokens.color.faint,
    flex: 1,
    textAlign: "right",
  },
  chipScroll: {
    flexGrow: 0,
    width: "100%",
  },
  chipRowScroll: {
    alignItems: "center",
    flexDirection: "row",
    flexGrow: 1,
    gap: 8,
    paddingRight: 8,
  },
  chip: {
    alignItems: "center",
    borderRadius: OpenAqiTokens.radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipDot: {
    borderRadius: 4,
    height: 7,
    width: 7,
  },
  chipLabel: {
    color: OpenAqiTokens.color.muted,
    fontSize: 11,
  },
  chipValue: {
    color: OpenAqiTokens.color.ink,
    fontSize: 11,
    fontWeight: "600",
  },
  fullWrap: {
    gap: 12,
    width: "100%",
  },
  fullHeader: {
    gap: 6,
  },
  fullSub: {
    color: OpenAqiTokens.color.muted,
    lineHeight: 18,
  },
  fullStat: {
    color: OpenAqiTokens.color.faint,
  },
  chipColumn: {
    gap: 10,
    marginTop: 4,
  },
  chipLarge: {
    alignItems: "center",
    borderRadius: OpenAqiTokens.radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  chipLargeLeft: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
  },
  chipDotLg: {
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  chipTitle: {
    color: OpenAqiTokens.color.ink,
  },
  chipDuration: {
    color: OpenAqiTokens.color.ink,
    fontVariant: ["tabular-nums"],
  },
});
