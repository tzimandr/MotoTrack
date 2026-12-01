import { Link } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CurveMeter } from '@/components/charts';
import { Icon } from '@/components/icon';
import { RouteMap, type MapLine } from '@/components/route-map';
import { Txt } from '@/components/txt';
import { Card, Chip } from '@/components/ui';
import { discoverRoutes } from '@/data/sample';
import type { Ride, RouteTag } from '@/data/types';
import { useTheme } from '@/theme/settings-context';
import { fonts, radius, space } from '@/theme/typography';
import { formatInt } from '@/utils/format';

type Filter = RouteTag | 'short';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'twisties', label: 'Twisties' },
  { key: 'scenic', label: 'Scenic' },
  { key: 'coastal', label: 'Coastal' },
  { key: 'gravel', label: 'Gravel' },
  { key: 'short', label: 'Under 100 km' },
];

const LINE_COLORS: MapLine['color'][] = ['accent', 'alt', 'muted'];

function matches(route: Ride, filters: Set<Filter>, query: string) {
  for (const f of filters) {
    if (f === 'short' ? route.distanceKm >= 100 : !route.tags.includes(f)) return false;
  }
  const q = query.trim().toLowerCase();
  return !q || route.title.toLowerCase().includes(q) || (route.kind ?? '').toLowerCase().includes(q);
}

export function Discover() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [filters, setFilters] = useState<Set<Filter>>(new Set(['twisties']));
  const [query, setQuery] = useState('');

  const results = useMemo(() => discoverRoutes.filter((r) => matches(r, filters, query)), [filters, query]);

  const toggle = (key: Filter) =>
    setFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const mapLines: MapLine[] = results.slice(0, 3).map((r, i) => ({
    points: r.points,
    color: LINE_COLORS[i],
    dashed: i === 2,
    width: i === 0 ? 5 : 4,
  }));

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: 32 }}
      keyboardDismissMode="on-drag"
    >
      <View style={{ paddingHorizontal: space.screen }}>
        <Txt display size={28} accessibilityRole="header" style={{ marginBottom: 12 }}>
          Discover
        </Txt>
        <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search routes, passes, places"
            placeholderTextColor={colors.muted}
            accessibilityLabel="Search routes"
            returnKeyType="search"
            clearButtonMode="while-editing"
            style={{ flex: 1, color: colors.text, fontFamily: fonts.body[400], fontSize: 15, height: 46 }}
          />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: space.screen, paddingVertical: 12 }}
      >
        {FILTERS.map((f) => (
          <Chip key={f.key} label={f.label} selected={filters.has(f.key)} onPress={() => toggle(f.key)} />
        ))}
      </ScrollView>

      <View style={{ marginHorizontal: space.screen }}>
        {mapLines.length > 0 ? (
          <RouteMap
            lines={mapLines}
            height={220}
            rounded={radius.xl}
            padding={24}
            accessibilityLabel={`Map of ${results.length} routes near Patras`}
          />
        ) : (
          <View style={{ height: 220, borderRadius: radius.xl, backgroundColor: colors.mapLand }} />
        )}
        <Pressable
          accessibilityRole="button"
          style={[styles.fullMap, { backgroundColor: colors.glass, borderColor: colors.border }]}
        >
          <Txt size={13} weight={600}>
            Full map
          </Txt>
        </Pressable>
      </View>

      <View style={styles.sectionHead}>
        <Txt size={16} weight={600} accessibilityRole="header">
          Popular near Patras
        </Txt>
        <Txt size={13} weight={600} color="accent">
          See all
        </Txt>
      </View>

      <View style={{ gap: 10, paddingHorizontal: space.screen }}>
        {results.map((r, i) => (
          <Link key={r.id} href={{ pathname: '/ride/[id]', params: { id: r.id } }} asChild>
            <Pressable accessibilityRole="link" accessibilityLabel={`${r.title}, ${r.distanceKm} km`}>
              {({ pressed }) => (
                <Card style={[styles.row, pressed && { opacity: 0.8 }]}>
                  <View style={[styles.tile, { backgroundColor: colors.surface2 }]}>
                    <Icon
                      name="curve"
                      size={28}
                      strokeWidth={2.4}
                      color={i === 0 ? colors.accent : i === 1 ? colors.alt : colors.muted}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt weight={600} numberOfLines={1}>
                      {r.title}
                    </Txt>
                    <Txt size={12} color="muted" style={{ marginTop: 2 }}>
                      {r.kind} · {formatInt(r.riderCount ?? 0)} riders
                    </Txt>
                    <View style={{ marginTop: 6 }}>
                      <CurveMeter value={r.curviness} />
                    </View>
                  </View>
                  <Txt display size={18}>
                    {Math.round(r.distanceKm)} km
                  </Txt>
                </Card>
              )}
            </Pressable>
          </Link>
        ))}
        {results.length === 0 && (
          <Card style={{ padding: 20, alignItems: 'center', gap: 6 }}>
            <Txt display size={18}>
              No routes match
            </Txt>
            <Txt size={14} color="muted" align="center">
              Try removing a filter or searching for another place.
            </Txt>
          </Card>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  search: {
    height: 48,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  fullMap: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
  },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: space.screen,
    paddingTop: 18,
    paddingBottom: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg },
  tile: { width: 52, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
