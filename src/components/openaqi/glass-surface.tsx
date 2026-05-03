import { BlurView } from 'expo-blur';
import { PropsWithChildren } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';

import { OpenAqiTokens } from '@/constants/theme';

type GlassSurfaceProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  intensity?: number;
}>;

export function GlassSurface({ children, style, intensity = 24 }: GlassSurfaceProps) {
  return (
    <BlurView intensity={intensity} tint="dark" style={[styles.surface, style]}>
      {children}
    </BlurView>
  );
}

const styles = StyleSheet.create({
  surface: {
    overflow: 'hidden',
    borderRadius: OpenAqiTokens.radius.lg,
    borderColor: OpenAqiTokens.color.border,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: OpenAqiTokens.color.glass,
  },
});
