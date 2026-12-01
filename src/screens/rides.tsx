import { Link, useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RouteSketch } from '@/components/route-sketch';
import { Txt } from '@/components/txt';
import { Button, Card, Stat } from '@/components/ui';
import { useMyRides } from '@/data/my-rides';
import { useTheme } from '@/theme/settings-context';
import { radius, space } from '@/theme/typography';
import { formatDurationLong, formatInt, formatKm, formatRideDate } from '@/utils/format';

const DAY = 86_400_000;

/** Rides recorded on this phone. */
export function Rides() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const router = useRouter();
  const { rides, loading, error } = useMyRides();

  const recent = rides.filter((r) => Date.now() - new Date(r.startedAt).getTime() <= 30 * DAY);
  const totalKm = recent.reduce((s, r) => s + r.distanceKm, 0);
  const totalSec = recent.reduce((s, r) => s + r.movingTimeSec, 0);
  const totalClimb = recent.reduce((s, r) => s + r.climbM, 0);

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: space.screen, paddingBottom: 32, gap: 10 }}
      data={rides}
      keyExtractor={(r) => r.id}
      ListHeaderComponent={
        <View style={{ gap: 14, marginBottom: 4 }}>
          <Txt display size={28} accessibilityRole="header">
            My rides
          </Txt>
          <Card style={{ padding: 16, flexDirection: 'row' }}>
            <View style={{ flex: 1 }}>
              <Stat label="Last 30 days" value={formatInt(totalKm)} unit="km" size={22} />
            </View>
            <View style={{ flex: 1 }}>
              <Stat label="Moving time" value={formatDurationLong(totalSec)} size={22} />
            </View>
            <View style={{ flex: 1 }}>
              <Stat label="Climb" value={formatInt(totalClimb)} unit="m" size={22} />
            </View>
          </Card>
          {rides.length > 0 && (
            <Txt size={16} weight={600} style={{ marginTop: 6 }}>
              Recent
            </Txt>
          )}
        </View>
      }
      ListEmptyComponent={
        loading ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
        ) : (
          <Card style={{ padding: 20, gap: 8, marginTop: 6 }}>
            <Txt display size={20}>
              {error ? 'Couldn’t open your rides' : 'No rides yet'}
            </Txt>
            <Txt size={14} color="muted" lineHeight={20}>
              {error
                ? error
                : 'Tap the green button to record your first ride. It’s saved on your phone, even without signal.'}
            </Txt>
            {!error && (
              <View style={{ flexDirection: 'row', marginTop: 8 }}>
                <Button label="Record a ride" onPress={() => router.push('/record')} />
              </View>
            )}
          </Card>
        )
      }
      renderItem={({ item, index }) => (
        <Link href={{ pathname: '/ride/[id]', params: { id: item.id } }} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={`${item.title}, ${formatKm(item.distanceKm)} km`}>
            {({ pressed }) => (
              <Card style={[styles.row, pressed && { opacity: 0.8 }]}>
                <RouteSketch
                  lines={[{ points: item.points, width: 3 }]}
                  height={64}
                  seed={index}
                  padding={8}
                  rounded={12}
                  style={{ width: 64 }}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt weight={600} numberOfLines={1}>
                    {item.title}
                  </Txt>
                  <Txt size={12} color="muted" style={{ marginTop: 2 }}>
                    {formatRideDate(item.startedAt)} · {item.bike}
                  </Txt>
                  <Txt size={12} color="muted" style={{ marginTop: 2 }}>
                    {formatDurationLong(item.movingTimeSec)}
                    {item.maxLeanDeg > 0 ? ` · ${item.maxLeanDeg}° max lean` : ''}
                  </Txt>
                </View>
                <Txt display size={18}>
                  {formatKm(item.distanceKm)}
                  <Txt size={12} weight={500} color="muted">
                    {' '}
                    km
                  </Txt>
                </Txt>
              </Card>
            )}
          </Pressable>
        </Link>
      )}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: radius.lg },
});
