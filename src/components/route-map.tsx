import { useMemo, useRef } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { dark, type Palette } from '@/theme/colors';
import { useTheme } from '@/theme/settings-context';
import type { LatLng } from '@/utils/geo';

export type MapLine = {
  points: LatLng[];
  /** Palette role or colour; default accent */
  color?: 'accent' | 'alt' | 'muted' | (string & {});
  dashed?: boolean;
  width?: number;
  /** Draw start (hollow) and finish (filled) dots */
  ends?: boolean;
};

type Props = {
  lines: MapLine[];
  height: number;
  rounded?: number;
  /** Force a palette, e.g. always-dark map */
  palette?: Palette;
  /** Start / finish dots not tied to one line (rides with pauses) */
  start?: LatLng;
  finish?: LatLng;
  /** Let the user pan and zoom (summary screen) */
  interactive?: boolean;
  /** Space between the route and the map edge, in points */
  padding?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

export const toCoord = (p: LatLng) => ({ latitude: p.lat, longitude: p.lng });

/** A region that contains all points, used before the map is ready. */
export function regionFor(points: LatLng[]) {
  if (!points.length) return { latitude: 38.2466, longitude: 21.7346, latitudeDelta: 0.2, longitudeDelta: 0.2 };
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.5, 0.005),
    longitudeDelta: Math.max((maxLng - minLng) * 1.5, 0.005),
  };
}

/**
 * Apple Maps with one or more route lines, framed to fit them.
 * Static by default (taps pass through to the card underneath).
 */
export function RouteMap({
  lines,
  height,
  rounded = 0,
  palette,
  start,
  finish,
  interactive = false,
  padding = 28,
  style,
  accessibilityLabel,
}: Props) {
  const theme = useTheme();
  const c = palette ?? theme.colors;
  const isDark = palette ? palette === dark : theme.scheme === 'dark';
  const ref = useRef<MapView>(null);

  const all = useMemo(() => lines.flatMap((l) => l.points), [lines]);
  const initialRegion = useMemo(() => regionFor(all), [all]);

  const colorOf = (role: MapLine['color']) =>
    role === undefined || role === 'accent' ? c.accent : role === 'alt' ? c.alt : role === 'muted' ? c.muted : role;

  const fit = () => {
    if (all.length < 2) return;
    ref.current?.fitToCoordinates(all.map(toCoord), {
      edgePadding: { top: padding, right: padding, bottom: padding, left: padding },
      animated: false,
    });
  };

  return (
    <View
      accessible={!!accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      pointerEvents={interactive ? 'auto' : 'none'}
      style={[{ height, borderRadius: rounded, overflow: 'hidden', backgroundColor: c.mapLand, borderCurve: 'continuous' }, style]}
    >
      <MapView
        ref={ref}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        onMapReady={fit}
        mapType="mutedStandard"
        userInterfaceStyle={isDark ? 'dark' : 'light'}
        showsPointsOfInterests={false}
        showsCompass={false}
        showsScale={false}
        scrollEnabled={interactive}
        zoomEnabled={interactive}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        loadingEnabled
        loadingBackgroundColor={c.mapLand}
      >
        {lines.map((l, i) =>
          l.points.length > 1 ? (
            <Polyline
              key={`l${i}`}
              coordinates={l.points.map(toCoord)}
              strokeColor={colorOf(l.color)}
              strokeWidth={l.width ?? 4}
              lineDashPattern={l.dashed ? [1, 8] : undefined}
              lineCap="round"
              lineJoin="round"
            />
          ) : null,
        )}
        {lines.map((l, i) => {
          if (!l.ends || l.points.length < 2) return null;
          const a = l.points[0];
          const b = l.points[l.points.length - 1];
          const color = colorOf(l.color);
          return [
            <Marker key={`s${i}`} coordinate={toCoord(a)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
              <View style={[styles.dot, { backgroundColor: c.surface, borderColor: c.text }]} />
            </Marker>,
            <Marker key={`f${i}`} coordinate={toCoord(b)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
              <View style={[styles.dot, { backgroundColor: color, borderColor: c.surface }]} />
            </Marker>,
          ];
        })}
        {start && (
          <Marker coordinate={toCoord(start)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={[styles.dot, { backgroundColor: c.surface, borderColor: c.text }]} />
          </Marker>
        )}
        {finish && (
          <Marker coordinate={toCoord(finish)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={[styles.dot, { backgroundColor: c.accent, borderColor: c.surface }]} />
          </Marker>
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
});
