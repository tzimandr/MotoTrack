import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RideCard } from '@/components/ride-card';
import { Txt } from '@/components/txt';
import { Card, Chip, IconButton } from '@/components/ui';
import { useMyRides } from '@/data/my-rides';
import { discoverRoutes, rides } from '@/data/sample';
import type { Ride } from '@/data/types';
import { useTheme } from '@/theme/settings-context';
import { space } from '@/theme/typography';
import { formatHoursMinutes } from '@/utils/format';

type Segment = 'following' | 'nearby' | 'clubs';

const SOURCES: Record<Segment, Ride[]> = {
  following: rides,
  nearby: discoverRoutes.slice(0, 3),
  clubs: [],
};

export function Feed() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [segment, setSegment] = useState<Segment>('following');
  const data = SOURCES[segment];
  const week = useWeekStats();

  const header = (
    <View>
      <View style={styles.titleRow}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }} />
          <Txt display size={24} accessibilityRole="header">
            Serpantina
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <IconButton icon="search" label="Search" />
          <IconButton icon="bell" label="Notifications" />
        </View>
      </View>

      <Card style={{ padding: 16, marginTop: 4 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Txt size={13} weight={500} color="muted">
            Last 7 days
          </Txt>
          {week.changePct != null && (
            <Txt size={12} weight={600} color={week.changePct >= 0 ? 'accent' : 'muted'}>
              {week.changePct >= 0 ? '+' : ''}
              {week.changePct}% vs week before
            </Txt>
          )}
        </View>
        <View style={{ flexDirection: 'row', marginTop: 10 }}>
          <WeekStat value={String(Math.round(week.km))} unit="km" label="Distance" />
          <WeekStat value={formatHoursMinutes(week.timeSec)} unit="h" label="Ride time" />
          <WeekStat value={String(week.rides)} label="Rides" />
        </View>
      </Card>

      <View style={styles.chips}>
        <Chip style="ink" label="Following" selected={segment === 'following'} onPress={() => setSegment('following')} />
        <Chip style="ink" label="Nearby" selected={segment === 'nearby'} onPress={() => setSegment('nearby')} />
        <Chip style="ink" label="Clubs" selected={segment === 'clubs'} onPress={() => setSegment('clubs')} />
      </View>
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: space.screen, paddingBottom: 32, gap: 14 }}
      data={data}
      keyExtractor={(r) => r.id}
      ListHeaderComponent={header}
      renderItem={({ item, index }) => <RideCard ride={item} index={index} />}
      ListEmptyComponent={
        <Card style={{ padding: 20, alignItems: 'center', gap: 6 }}>
          <Txt display size={18}>
            No club rides yet
          </Txt>
          <Txt size={14} color="muted" align="center">
            Join a riding club to see its group rides here.
          </Txt>
        </Card>
      }
    />
  );
}

const DAY = 86_400_000;

/** Your last 7 days vs the 7 before, from rides recorded on this phone. */
function useWeekStats() {
  const { rides: mine } = useMyRides();
  const now = Date.now();
  const age = (iso: string) => now - new Date(iso).getTime();
  const thisWeek = mine.filter((r) => age(r.startedAt) <= 7 * DAY);
  const lastWeek = mine.filter((r) => age(r.startedAt) > 7 * DAY && age(r.startedAt) <= 14 * DAY);
  const km = thisWeek.reduce((s, r) => s + r.distanceKm, 0);
  const prevKm = lastWeek.reduce((s, r) => s + r.distanceKm, 0);
  return {
    km,
    timeSec: thisWeek.reduce((s, r) => s + r.movingTimeSec, 0),
    rides: thisWeek.length,
    changePct: prevKm > 0 ? Math.round(((km - prevKm) / prevKm) * 100) : null,
  };
}

function WeekStat({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt display size={26} lineHeight={28}>
        {value}
        {unit ? (
          <Txt size={14} weight={500} color="muted">
            {' '}
            {unit}
          </Txt>
        ) : null}
      </Txt>
      <Txt size={12} color="muted" style={{ marginTop: 4 }}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10 },
  chips: { flexDirection: 'row', gap: 8, paddingTop: 18 },
});
