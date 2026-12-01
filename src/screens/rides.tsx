import { Link } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RouteMap } from '@/components/route-map';
import { Txt } from '@/components/txt';
import { Card, Stat } from '@/components/ui';
import { myRides } from '@/data/sample';
import { useTheme } from '@/theme/settings-context';
import { radius, space } from '@/theme/typography';
import { formatDurationLong, formatInt, formatKm, formatRideDate } from '@/utils/format';

/** Your own recorded rides. (Not in the mockups — built in the same style.) */
export function Rides() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const totalKm = myRides.reduce((s, r) => s + r.distanceKm, 0);
  const totalSec = myRides.reduce((s, r) => s + r.movingTimeSec, 0);
  const totalClimb = myRides.reduce((s, r) => s + r.climbM, 0);

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: space.screen, paddingBottom: 32, gap: 10 }}
      data={myRides}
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
          <Txt size={16} weight={600} style={{ marginTop: 6 }}>
            Recent
          </Txt>
        </View>
      }
      renderItem={({ item, index }) => (
        <Link href={{ pathname: '/ride/[id]', params: { id: item.id } }} asChild>
          <Pressable accessibilityRole="link" accessibilityLabel={`${item.title}, ${formatKm(item.distanceKm)} km`}>
            {({ pressed }) => (
              <Card style={[styles.row, pressed && { opacity: 0.8 }]}>
                <RouteMap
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
                    {formatDurationLong(item.movingTimeSec)} · {item.maxLeanDeg}° max lean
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
