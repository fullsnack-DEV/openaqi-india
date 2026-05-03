import { PropsWithChildren } from 'react';
import { StyleProp, StyleSheet, Text, TextProps, TextStyle } from 'react-native';

import { Fonts, OpenAqiTokens } from '@/constants/theme';

type AppTextProps = PropsWithChildren<{
  variant?: 'eyebrow' | 'body' | 'bodyStrong' | 'headline' | 'title' | 'metric' | 'caption';
  style?: StyleProp<TextStyle>;
}> &
  TextProps;

export function AppText({ children, variant = 'body', style, ...props }: AppTextProps) {
  return (
    <Text {...props} style={[styles.base, styles[variant], style]}>
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    color: OpenAqiTokens.color.ink,
    fontFamily: Fonts.rounded,
  },
  eyebrow: {
    color: OpenAqiTokens.color.muted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  body: {
    color: OpenAqiTokens.color.muted,
    fontSize: 15,
    lineHeight: 21,
  },
  bodyStrong: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  headline: {
    fontSize: 26,
    fontWeight: '800',
    lineHeight: 31,
  },
  title: {
    fontSize: 36,
    fontWeight: '800',
    lineHeight: 40,
  },
  metric: {
    color: OpenAqiTokens.color.cream,
    fontSize: 104,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 112,
  },
  caption: {
    color: OpenAqiTokens.color.faint,
    fontSize: 12,
    lineHeight: 16,
  },
});
