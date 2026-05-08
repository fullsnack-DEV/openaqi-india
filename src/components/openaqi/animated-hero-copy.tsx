import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { AppText } from "./app-text";

import { Fonts, OpenAqiTokens } from "@/constants/theme";

const CLOUD_DAY_INK = "#122a3a";
const CLOUD_DAY_SUBLINE = "rgba(18,42,58,0.72)";

type CopySlice = {
  headline: string;
  subline: string;
  highlight: string;
};

type AnimatedHeroCopyProps = CopySlice & {
  /** Use darker text treatment when bright cloud passes behind the copy. */
  inkMode?: boolean;
};

export function AnimatedHeroCopy({
  headline,
  inkMode,
  subline,
  highlight,
}: AnimatedHeroCopyProps) {
  const shimmer = useSharedValue(0);
  const progress = useSharedValue(0);
  const slotFromH = useSharedValue(0);
  /** Reduces texture repaint flicker during vertical transform */
  const rollActive = useSharedValue(0);

  const displayedRef = useRef<CopySlice>({ headline, subline, highlight });
  const pendingRef = useRef<CopySlice | null>(null);
  const animationStartedRef = useRef(false);
  const layoutDims = useRef({ from: 0, to: 0 });
  const frozenClipH = useRef<number | null>(null);

  const [roll, setRoll] = useState<{ from: CopySlice; to: CopySlice } | null>(
    null,
  );
  const [heights, setHeights] = useState<{
    fromH: number;
    toH: number;
  } | null>(null);

  useEffect(() => {
    shimmer.value = withRepeat(withTiming(1, { duration: 3800 }), -1, true);
  }, [shimmer]);

  const completeRoll = useCallback(
    (final: CopySlice) => {
      displayedRef.current = final;
      setRoll(null);
      setHeights(null);
      progress.value = 0;
      slotFromH.value = 0;
      rollActive.value = 0;
      animationStartedRef.current = false;
      frozenClipH.current = null;
      layoutDims.current = { from: 0, to: 0 };

      const queued = pendingRef.current;
      pendingRef.current = null;
      if (queued && !sameCopy(queued, final)) {
        setRoll({ from: final, to: queued });
        if (Platform.OS !== "web") {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      }
    },
    [progress, rollActive],
  );

  useEffect(() => {
    const incoming: CopySlice = { headline, subline, highlight };
    if (sameCopy(incoming, displayedRef.current)) {
      return;
    }

    if (roll) {
      pendingRef.current = incoming;
      return;
    }

    layoutDims.current = { from: 0, to: 0 };
    frozenClipH.current = null;
    setRoll({ from: displayedRef.current, to: incoming });
    setHeights(null);
    animationStartedRef.current = false;

    if (Platform.OS !== "web") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, [headline, subline, highlight, roll]);

  const recordSlotHeight = useCallback((which: "from" | "to", h: number) => {
    if (h <= 0) {
      return;
    }
    if (which === "from") {
      layoutDims.current.from = h;
    } else {
      layoutDims.current.to = h;
    }
    const { from, to } = layoutDims.current;
    if (from > 0 && to > 0) {
      setHeights((prev) => (prev ? prev : { fromH: from, toH: to }));
    }
  }, []);

  useEffect(() => {
    if (!roll || !heights || animationStartedRef.current) {
      return;
    }
    const { fromH, toH } = heights;
    if (fromH <= 0 || toH <= 0) {
      return;
    }

    animationStartedRef.current = true;
    frozenClipH.current = Math.max(fromH, toH);
    rollActive.value = 1;
    slotFromH.value = heights.fromH;
    const target = roll.to;
    progress.value = 0;
    progress.value = withTiming(
      1,
      { duration: 520, easing: Easing.inOut(Easing.cubic) },
      (finished) => {
        if (finished) {
          runOnJS(completeRoll)(target);
        }
      },
    );
  }, [roll, heights, progress, completeRoll, slotFromH, rollActive]);

  const rollStyle = useAnimatedStyle(() => {
    const fromH = slotFromH.value;
    if (fromH <= 0) {
      return { transform: [{ translateY: 0 }] };
    }
    const y = interpolate(
      progress.value,
      [0, 1],
      [0, -fromH],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateY: Math.round(y * 2) / 2 }],
    };
  });

  if (roll && !heights) {
    return (
      <View style={styles.container}>
        <HeroCopyInner
          copy={roll.from}
          inkMode={inkMode}
          shimmer={shimmer}
          rollActive={rollActive}
        />
        <View
          style={styles.measureOffscreen}
          pointerEvents="none"
          collapsable={false}
        >
          <View
            collapsable={false}
            onLayout={(e) =>
              recordSlotHeight("from", e.nativeEvent.layout.height)
            }
          >
            <HeroCopyInner
              copy={roll.from}
              inkMode={inkMode}
              shimmer={shimmer}
              measureStatic
              rollActive={rollActive}
            />
          </View>
          <View
            collapsable={false}
            onLayout={(e) =>
              recordSlotHeight("to", e.nativeEvent.layout.height)
            }
          >
            <HeroCopyInner
              copy={roll.to}
              inkMode={inkMode}
              shimmer={shimmer}
              measureStatic
              rollActive={rollActive}
            />
          </View>
        </View>
      </View>
    );
  }

  if (roll && heights) {
    const clipH = frozenClipH.current ?? Math.max(heights.fromH, heights.toH);
    return (
      <View
        style={[styles.clip, { height: clipH }]}
        collapsable={false}
      >
        <Animated.View
          style={rollStyle}
          collapsable={false}
          needsOffscreenAlphaCompositing
          renderToHardwareTextureAndroid
        >
          <View collapsable={false}>
            <HeroCopyInner
              copy={roll.from}
              inkMode={inkMode}
              shimmer={shimmer}
              rollActive={rollActive}
            />
          </View>
          <View collapsable={false}>
            <HeroCopyInner
              copy={roll.to}
              inkMode={inkMode}
              shimmer={shimmer}
              rollActive={rollActive}
            />
          </View>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <HeroCopyInner
        copy={displayedRef.current}
        inkMode={inkMode}
        shimmer={shimmer}
        rollActive={rollActive}
      />
    </View>
  );
}

function sameCopy(a: CopySlice, b: CopySlice) {
  return (
    a.headline === b.headline &&
    a.subline === b.subline &&
    a.highlight === b.highlight
  );
}

function HeroCopyInner({
  copy,
  inkMode,
  shimmer,
  rollActive,
  measureStatic = false,
}: {
  copy: CopySlice;
  inkMode?: boolean;
  shimmer: SharedValue<number>;
  rollActive: SharedValue<number>;
  measureStatic?: boolean;
}) {
  const { headline, subline, highlight } = copy;
  const words = headline.split(" ");
  const normalizedHighlight = normalizeWord(highlight);

  const highlightStyle = useAnimatedStyle(() => {
    if (inkMode) {
      return {
        color: CLOUD_DAY_INK,
        textShadowColor: "rgba(255,255,255,0)",
        textShadowRadius: 0,
      };
    }
    if (rollActive.value > 0.5) {
      return {
        color: OpenAqiTokens.color.cream,
        textShadowColor: "rgba(255,228,152,0.12)",
        textShadowRadius: 5,
      };
    }
    return {
      color: interpolateColor(
        shimmer.value,
        [0, 0.5, 1],
        [OpenAqiTokens.color.cream, "#f4d886", "#fff1bd"],
      ),
      textShadowColor: interpolateColor(
        shimmer.value,
        [0, 1],
        ["rgba(255,228,152,0.08)", "rgba(255,228,152,0.18)"],
      ),
      textShadowRadius: 4 + shimmer.value * 5,
    };
  });

  return (
    <View style={styles.innerBlock}>
      <View style={styles.headline}>
        {words.map((word, index) => {
          const isHighlighted = normalizeWord(word) === normalizedHighlight;
          const suffix = index === words.length - 1 ? "" : " ";
          if (measureStatic && isHighlighted) {
            return (
              <Text key={`${headline}-${word}-${index}`} style={styles.highlight}>
                {word}
                {suffix}
              </Text>
            );
          }
          return isHighlighted ? (
            <Animated.Text
              key={`${headline}-${word}-${index}`}
              style={[
                styles.highlight,
                inkMode ? styles.wordInkDay : null,
                highlightStyle,
              ]}
            >
              {word}
              {suffix}
            </Animated.Text>
          ) : (
            <AppText
              key={`${headline}-${word}-${index}`}
              variant="headline"
              style={[styles.word, inkMode ? styles.wordInkDay : null]}
            >
              {word}
              {suffix}
            </AppText>
          );
        })}
      </View>
      <AppText variant="body" style={[styles.subline, inkMode ? styles.sublineInkDay : null]}>
        {subline}
      </AppText>
    </View>
  );
}

function normalizeWord(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const styles = StyleSheet.create({
  measureOffscreen: {
    position: "absolute",
    opacity: 0,
    left: 0,
    right: 0,
    top: 0,
    zIndex: -1,
  },
  clip: {
    overflow: "hidden",
  },
  container: {
    gap: 8,
  },
  innerBlock: {
    gap: 8,
  },
  headline: {
    width: "82%",
    flexDirection: "row",
    flexWrap: "wrap",
  },
  word: {
    fontSize: 28,
    lineHeight: 34,
  },
  wordInkDay: {
    color: CLOUD_DAY_INK,
  },
  highlight: {
    fontFamily: Fonts.rounded,
    fontSize: 28,
    fontWeight: "900",
    lineHeight: 34,
  },
  subline: {
    color: OpenAqiTokens.color.muted,
  },
  sublineInkDay: {
    color: CLOUD_DAY_SUBLINE,
  },
});
