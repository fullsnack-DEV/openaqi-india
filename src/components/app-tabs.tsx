import {
    TabList,
    Tabs,
    TabSlot,
    TabTrigger,
    TabTriggerSlotProps,
} from "expo-router/ui";
import {
    Activity,
    Building2,
    MapPin,
    MoreHorizontal,
} from "lucide-react-native";
import React from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "./openaqi/app-text";

import { OpenAqiTokens } from "@/constants/theme";

const TABS = [
  { name: "nearby", href: "/", label: "Nearby", icon: MapPin },
  { name: "cities", href: "/cities", label: "Cities", icon: Building2 },
  { name: "trends", href: "/trends", label: "Trends", icon: Activity },
  { name: "more", href: "/more", label: "More", icon: MoreHorizontal },
] as const;

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <View style={styles.tabList}>
          {TABS.map((tab) => (
            <TabTrigger key={tab.name} name={tab.name} href={tab.href} asChild>
              <TabButton label={tab.label} Icon={tab.icon} />
            </TabTrigger>
          ))}
        </View>
      </TabList>
    </Tabs>
  );
}

function TabButton({
  label,
  Icon,
  isFocused,
  ...props
}: TabTriggerSlotProps & {
  label: string;
  Icon: typeof MapPin;
}) {
  const color = isFocused
    ? OpenAqiTokens.color.amber
    : OpenAqiTokens.color.faint;

  return (
    <Pressable {...props} style={styles.tabButton}>
      <Icon color={color} size={20} strokeWidth={isFocused ? 2.6 : 2} />
      <AppText
        variant="caption"
        style={[styles.tabText, isFocused && styles.tabTextActive]}
      >
        {label}
      </AppText>
      {isFocused ? <View style={styles.activeLine} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: {
    height: "100%",
  },
  tabList: {
    position: "absolute",
    left: 18,
    right: 18,
    bottom: 22,
    height: 62,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: OpenAqiTokens.color.border,
    backgroundColor: "rgba(6,17,22,0.78)",
    borderRadius: 26,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
  },
  tabButton: {
    flex: 1,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  tabText: {
    fontWeight: "700",
  },
  tabTextActive: {
    color: OpenAqiTokens.color.ink,
  },
  activeLine: {
    position: "absolute",
    bottom: 2,
    width: 28,
    height: 2,
    borderRadius: 2,
    backgroundColor: OpenAqiTokens.color.amber,
  },
});
