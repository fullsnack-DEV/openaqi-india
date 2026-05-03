import "react-native-gesture-handler";
import "react-native-reanimated";

import {
    DarkTheme,
    DefaultTheme,
    ThemeProvider,
} from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import React from "react";
import { useColorScheme } from "react-native";

import AppTabs from "@/components/app-tabs";
import { AppQueryProvider } from "@/providers/query-client";

export default function TabLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AppQueryProvider>
        <StatusBar style="light" />
        <AppTabs />
      </AppQueryProvider>
    </ThemeProvider>
  );
}
