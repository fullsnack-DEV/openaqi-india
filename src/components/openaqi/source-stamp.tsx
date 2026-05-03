import { CheckCircle2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';

import { OpenAqiTokens } from '@/constants/theme';

type SourceStampProps = {
  source: string;
  station: string;
  time?: string;
  stale?: boolean;
};

export function SourceStamp({ source, station, time, stale }: SourceStampProps) {
  return (
    <View style={styles.container}>
      <View style={styles.verified}>
        <CheckCircle2 color={stale ? OpenAqiTokens.color.danger : OpenAqiTokens.color.teal} size={13} />
        <AppText variant="caption" style={styles.source}>
          {source.toUpperCase()} {stale ? 'stale' : 'verified'}
        </AppText>
      </View>
      <AppText variant="caption" numberOfLines={1} style={styles.station}>
        {station} · {time ?? 'latest'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 4,
  },
  verified: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  source: {
    color: OpenAqiTokens.color.muted,
    fontWeight: '700',
  },
  station: {
    maxWidth: '94%',
  },
});
