/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#f8f3df',
    background: '#061116',
    backgroundElement: 'rgba(255,255,255,0.08)',
    backgroundSelected: 'rgba(255,206,84,0.2)',
    textSecondary: 'rgba(248,243,223,0.68)',
  },
  dark: {
    text: '#f8f3df',
    background: '#061116',
    backgroundElement: 'rgba(255,255,255,0.08)',
    backgroundSelected: 'rgba(255,206,84,0.2)',
    textSecondary: 'rgba(248,243,223,0.68)',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const OpenAqiTokens = {
  color: {
    ink: '#f8f3df',
    muted: 'rgba(248,243,223,0.64)',
    faint: 'rgba(248,243,223,0.36)',
    canvas: '#061116',
    glass: 'rgba(255,255,255,0.09)',
    glassStrong: 'rgba(255,255,255,0.16)',
    border: 'rgba(255,255,255,0.14)',
    amber: '#f6c445',
    cream: '#fff0b0',
    teal: '#1ec7b7',
    navy: '#061116',
    danger: '#ff6b35',
    success: '#35d67a',
  },
  radius: {
    sm: 10,
    md: 16,
    lg: 24,
    xl: 34,
  },
  motion: {
    slow: 9000,
    medium: 650,
    fast: 220,
  },
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
