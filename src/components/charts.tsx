import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/theme/settings-context';

import { Txt } from './txt';

/** Filled elevation profile. */
export function ElevationChart({ samples, height = 72 }: { samples: number[]; height?: number }) {
  const { colors } = useTheme();
  const [w, setW] = useState(0);
  const max = Math.max(...samples);
  const min = Math.min(...samples);
  const span = Math.max(max - min, 1);
  const pts = samples.map((v, i) => ({
    x: (i / (samples.length - 1)) * w,
    y: 4 + (1 - (v - min) / span) * (height - 8),
  }));
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const area = `${line} L${w} ${height} L0 ${height}Z`;

  return (
    <View
      style={{ height }}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Elevation profile from ${min} to ${max} metres`}
    >
      {w > 0 && (
        <Svg width={w} height={height}>
          <Path d={area} fill={colors.accent} opacity={0.2} />
          <Path d={line} stroke={colors.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
        </Svg>
      )}
    </View>
  );
}

/** Monthly bars; the last (current) month is green. */
export function MonthBars({ values, labels, height = 70 }: { values: number[]; labels: string[]; height?: number }) {
  const { colors } = useTheme();
  const max = Math.max(...values, 1);
  const barArea = height - 16;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Distance per month"
      style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height }}
    >
      {values.map((v, i) => (
        <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
          <View
            style={{
              width: '100%',
              height: Math.max(4, (v / max) * barArea),
              borderRadius: 4,
              backgroundColor: i === values.length - 1 ? colors.accent : colors.track,
            }}
          />
          <Txt size={10} color="muted">
            {labels[i]}
          </Txt>
        </View>
      ))}
    </View>
  );
}

/** Five little segments showing how twisty a route is. */
export function CurveMeter({ value }: { value: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}
      accessible
      accessibilityLabel={`Curves ${value} out of 5`}
    >
      <Txt size={11} color="muted" style={{ marginRight: 4 }}>
        Curves
      </Txt>
      {[0, 1, 2, 3, 4].map((i) => (
        <View
          key={i}
          style={{ width: 14, height: 5, borderRadius: 3, backgroundColor: i < value ? colors.accent : colors.border }}
        />
      ))}
    </View>
  );
}
