import { Building2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';

import { OpenAqiTokens } from '@/constants/theme';
import { StationReading } from '@/domain/types';

type StationMapPreviewProps = {
  stations: StationReading[];
};

export function StationMapPreview({ stations }: StationMapPreviewProps) {
  return (
    <View style={styles.mapFallback}>
      <Building2 color={OpenAqiTokens.color.muted} size={28} />
      <AppText variant="body">
        {stations.length > 0 ? 'Map preview loads on device builds.' : 'Search or allow location to load stations.'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  mapFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
});
