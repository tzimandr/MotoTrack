import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDisplayName } from '@/auth/auth-context';
import { MonthBars } from '@/components/charts';
import { Icon } from '@/components/icon';
import { Txt } from '@/components/txt';
import { Avatar, Card, IconButton } from '@/components/ui';
import { useMyRides } from '@/data/my-rides';
import { badges, bikes, me, profileStats } from '@/data/sample';
import { useTheme } from '@/theme/settings-context';
import { radius, space } from '@/theme/typography';
import { formatInt } from '@/utils/format';

const MONTH_LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function Profile() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const router = useRouter();
  const s = profileStats;
  const year = useYearStats();
  const name = useDisplayName();

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: space.screen, paddingBottom: 32, gap: 14 }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Avatar name={name} size={68} highlight ring />
        <View style={{ flex: 1 }}>
          <Txt display size={24} lineHeight={28} accessibilityRole="header">
            {name}
          </Txt>
          <Txt size={13} color="muted" style={{ marginTop: 2 }}>
            {me.city} · {s.followers} followers · {s.following} following
          </Txt>
        </View>
        <IconButton icon="sliders" label="Settings and appearance" variant="outlined" onPress={() => router.push('/settings')} />
      </View>

      <Card style={{ paddingHorizontal: 16, paddingVertical: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Txt size={13} weight={600}>
            {new Date().getFullYear()} so far
          </Txt>
          <Txt size={12} color="muted">
            km per month
          </Txt>
        </View>
        <View style={{ flexDirection: 'row', marginTop: 8 }}>
          <YearStat value={formatInt(year.km)} label="km ridden" />
          <YearStat value={String(year.rides)} label="rides" />
          <YearStat value={`${Math.round(year.hours)} h`} label="in the saddle" />
        </View>
        <View style={{ marginTop: 14 }}>
          <MonthBars values={year.monthlyKm} labels={MONTH_LETTERS.slice(0, year.monthlyKm.length)} />
        </View>
      </Card>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt size={16} weight={600} accessibilityRole="header">
          My garage
        </Txt>
        <Pressable accessibilityRole="button" hitSlop={8} style={{ height: 44, justifyContent: 'center' }}>
          <Txt size={13} weight={600} color="accent">
            + Add bike
          </Txt>
        </Pressable>
      </View>
      <View style={{ gap: 10, marginTop: -6 }}>
        {bikes.map((b) => (
          <Card key={b.id} style={styles.bike}>
            <View style={[styles.bikeTile, { backgroundColor: b.main ? colors.accentTint : colors.surface2 }]}>
              <Icon name="bike" size={30} color={b.main ? colors.accent : colors.muted} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight={600}>{b.name}</Txt>
              <Txt size={12} color="muted" style={{ marginTop: 2 }}>
                {b.year} · {b.note}
              </Txt>
            </View>
            <Txt display size={16}>
              {formatInt(b.km)} km
            </Txt>
          </Card>
        ))}
      </View>

      <Txt size={16} weight={600} accessibilityRole="header" style={{ marginTop: 4 }}>
        Badges
      </Txt>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {badges.map((b) => (
          <View
            key={b.id}
            accessible
            accessibilityLabel={`${b.value} ${b.label}`}
            style={[
              styles.badge,
              b.locked
                ? { backgroundColor: colors.surface2, borderColor: colors.surface2 }
                : { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Txt display size={20} color={b.locked ? 'muted' : 'accent'}>
              {b.value}
            </Txt>
            <Txt size={11} color="muted" align="center">
              {b.label}
            </Txt>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** This calendar year's totals from rides recorded on this phone. */
function useYearStats() {
  const { rides } = useMyRides();
  const now = new Date();
  const thisYear = rides.filter((r) => new Date(r.startedAt).getFullYear() === now.getFullYear());
  const monthlyKm = Array.from({ length: now.getMonth() + 1 }, () => 0);
  for (const r of thisYear) monthlyKm[new Date(r.startedAt).getMonth()] += r.distanceKm;
  return {
    km: thisYear.reduce((a, r) => a + r.distanceKm, 0),
    rides: thisYear.length,
    hours: thisYear.reduce((a, r) => a + r.movingTimeSec, 0) / 3600,
    monthlyKm,
  };
}

function YearStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt display size={24} lineHeight={26}>
        {value}
      </Txt>
      <Txt size={11} color="muted" style={{ marginTop: 3 }}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  bike: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg },
  bikeTile: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  badge: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
  },
});
