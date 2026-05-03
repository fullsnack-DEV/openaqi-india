import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';

import { AppText } from './app-text';

import { calculateAqi } from '@/domain/aqi';
import { StationSample } from '@/domain/types';

type AqiTrendChartProps = {
  samples: StationSample[];
};

const WIDTH = 330;
const HEIGHT = 210;

export function AqiTrendChart({ samples }: AqiTrendChartProps) {
  const path = Skia.Path.Make();
  const values = samples.map((sample) => calculateAqi(sample)?.value ?? 0).filter((value) => value > 0);
  const max = Math.max(...values, 220);
  const min = Math.min(...values, 0);
  const range = Math.max(max - min, 1);

  values.forEach((value, index) => {
    const x = (index / Math.max(values.length - 1, 1)) * WIDTH;
    const y = HEIGHT - 34 - ((value - min) / range) * (HEIGHT - 68);
    if (index === 0) {
      path.moveTo(x, y);
    } else {
      path.lineTo(x, y);
    }
  });

  return (
    <View style={styles.wrap}>
      <Canvas style={styles.canvas}>
        <Path path={path} color="#f6c445" style="stroke" strokeWidth={4} strokeCap="round" strokeJoin="round" />
        <Path path={path} color="rgba(255,255,255,0.42)" style="stroke" strokeWidth={1} />
      </Canvas>
      <View style={styles.labels}>
        <AppText variant="caption">24h ago</AppText>
        <AppText variant="caption">now</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
  },
  canvas: {
    width: WIDTH,
    height: HEIGHT,
  },
  labels: {
    width: WIDTH,
    marginTop: -18,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
