import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';

import { OpenAqiTokens } from '@/constants/theme';

type MetricRowProps = {
  items: { label: string; value: string }[];
};

export function MetricRow({ items }: MetricRowProps) {
  return (
    <View style={styles.row}>
      {items.map((item) => (
        <View key={item.label} style={styles.item}>
          <AppText variant="caption">{item.label}</AppText>
          <AppText variant="bodyStrong">{item.value}</AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  item: {
    minWidth: 92,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: OpenAqiTokens.radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: OpenAqiTokens.color.border,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
});
