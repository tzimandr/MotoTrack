import { useState } from 'react';
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { Palette } from '@/theme/colors';
import { useTheme } from '@/theme/settings-context';
import { projectLines, smoothPath, type LatLng, type XY } from '@/utils/geo';

export type SketchLine = {
  points: LatLng[];
  /** Palette role or colour; default accent */
  color?: 'accent' | 'alt' | 'muted' | (string & {});
  dashed?: boolean;
  width?: number;
  /** Draw start (hollow) and finish (filled) dots */
  ends?: boolean;
};

type Props = {
  lines: SketchLine[];
  height: number;
  /** Picks one of the decorative backgrounds */
  seed?: number;
  rounded?: number;
  /** Live position marker (recording) */
  position?: LatLng;
  /** Force a palette, e.g. dark map while recording */
  palette?: Palette;
  padding?: number;
  /** Extra lines included when fitting the view but not drawn (keeps framing steady) */
  fitTo?: LatLng[];
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/**
 * Small drawn map: decorative land/water/roads with the GPS line on top.
 * Used for list thumbnails, where a real map per row would be slow.
 * Screens with room for a map use RouteMap (Apple Maps) instead.
 */
export function RouteSketch({
  lines,
  height,
  seed = 0,
  rounded = 0,
  position,
  palette,
  padding = 22,
  fitTo,
  style,
  accessibilityLabel,
}: Props) {
  const theme = useTheme();
  const c = palette ?? theme.colors;
  const [width, setWidth] = useState(0);

  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  const colorOf = (role: SketchLine['color']) =>
    role === undefined || role === 'accent' ? c.accent : role === 'alt' ? c.alt : role === 'muted' ? c.muted : role;

  let projected: XY[][] = [];
  let pos: XY | undefined;
  if (width > 0) {
    const extra = [...(fitTo ? [fitTo] : []), ...(position ? [[position]] : [])];
    const all = projectLines([...lines.map((l) => l.points), ...extra], width, height, padding);
    projected = all.slice(0, lines.length);
    if (position) pos = all[all.length - 1][0];
  }

  const w = width;
  const h = height;
  const bg = BACKGROUNDS[seed % BACKGROUNDS.length];

  return (
    <View
      onLayout={onLayout}
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[{ height, borderRadius: rounded, overflow: 'hidden', backgroundColor: c.mapLand, borderCurve: 'continuous' }, style]}
    >
      {w > 0 && (
        <Svg width={w} height={h}>
          <Rect width={w} height={h} fill={c.mapLand} />
          <Path d={bg.water(w, h)} fill={c.mapWater} />
          {bg.roads(w, h).map((d, i) => (
            <Path key={i} d={d} stroke={c.mapRoad} strokeWidth={i === 0 ? 6 : 4} fill="none" />
          ))}

          {projected.map((pts, i) => {
            const line = lines[i];
            const color = colorOf(line.color);
            return (
              <Path
                key={`l${i}`}
                d={smoothPath(pts)}
                stroke={color}
                strokeWidth={line.width ?? 4}
                strokeDasharray={line.dashed ? '1 9' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            );
          })}

          {projected.map((pts, i) => {
            const line = lines[i];
            if (!line.ends || pts.length < 2) return null;
            const a = pts[0];
            const b = pts[pts.length - 1];
            const color = colorOf(line.color);
            const loop = Math.hypot(a.x - b.x, a.y - b.y) < 4;
            return (
              <G key={`e${i}`}>
                {!loop && <Circle cx={b.x} cy={b.y} r={6} fill={color} stroke={c.surface} strokeWidth={2} />}
                <Circle cx={a.x} cy={a.y} r={6} fill={c.surface} stroke={loop ? color : c.text} strokeWidth={2} />
              </G>
            );
          })}

          {pos && (
            <>
              <Circle cx={pos.x} cy={pos.y} r={22} fill={c.accent} opacity={0.22} />
              <Circle cx={pos.x} cy={pos.y} r={10} fill={c.accent} stroke={c.surface} strokeWidth={3} />
            </>
          )}
        </Svg>
      )}
    </View>
  );
}

type Bg = { water: (w: number, h: number) => string; roads: (w: number, h: number) => string[] };

// Decorative backgrounds, in fractions of width/height (from the design mockups).
const BACKGROUNDS: Bg[] = [
  {
    water: (w, h) =>
      `M0 ${h * 0.79} C${w * 0.17} ${h * 0.73} ${w * 0.26} ${h * 0.9} ${w * 0.43} ${h * 0.85} S${w * 0.75} ${h * 0.67} ${w} ${h * 0.75} L${w} ${h} L0 ${h}Z`,
    roads: (w, h) => [
      `M-10 ${h * 0.27} L${w * 0.34} ${h * 0.47} L${w * 0.6} ${h * 0.2} L${w + 10} ${h * 0.4}`,
      `M${w * 0.26} -10 L${w * 0.32} ${h + 10}`,
      `M${w * 0.69} -10 C${w * 0.66} ${h * 0.33} ${w * 0.78} ${h * 0.6} ${w * 0.72} ${h + 10}`,
    ],
  },
  {
    water: (w, h) =>
      `M0 0 L${w} 0 L${w} ${h * 0.18} C${w * 0.8} ${h * 0.32} ${w * 0.66} ${h * 0.18} ${w * 0.49} ${h * 0.32} S${w * 0.17} ${h * 0.27} 0 ${h * 0.41}Z`,
    roads: (w, h) => [
      `M-10 ${h * 0.68} L${w * 0.34} ${h * 0.59} L${w * 0.66} ${h * 0.77} L${w + 10} ${h * 0.64}`,
      `M${w * 0.43} ${h * 0.27} L${w * 0.49} ${h + 10}`,
    ],
  },
  {
    water: (w, h) =>
      `M0 ${h * 0.19} C${w * 0.2} ${h * 0.31} ${w * 0.17} 0 ${w * 0.4} ${h * 0.06} L${w * 0.4} 0 L0 0Z`,
    roads: (w, h) => [
      `M-10 ${h * 0.56} L${w * 0.37} ${h * 0.5} L${w * 0.69} ${h * 0.75} L${w + 10} ${h * 0.62}`,
      `M${w * 0.57} -10 L${w * 0.66} ${h + 10}`,
    ],
  },
];
