import * as Haptics from 'expo-haptics';
import { useState, type ReactNode } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { ElevationChart } from '@/components/charts';
import { Icon } from '@/components/icon';
import { RouteMap } from '@/components/route-map';
import { Txt } from '@/components/txt';
import { Button, Card, IconButton, Stat } from '@/components/ui';
import { findRide } from '@/data/sample';
import { useTheme } from '@/theme/settings-context';
import { radius, space } from '@/theme/typography';
import { formatHoursMinutes, formatInt, formatKm, formatRideDate } from '@/utils/format';

export function RideSummary({ id, justSaved = false }: { id: string; justSaved?: boolean }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const ride = findRide(id);
  const [savedRoute, setSavedRoute] = useState(false);

  if (!ride) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 8, paddingHorizontal: space.screen }}>
        <BackHeader />
        <Txt display size={24} style={{ marginTop: 12 }}>
          Ride not found
        </Txt>
      </View>
    );
  }

  const peak = Math.max(...ride.elevation);

  const onShare = () => {
    Share.share({
      message: `${ride.title} — ${formatKm(ride.distanceKm)} km, ${formatHoursMinutes(ride.movingTimeSec)} moving, ${ride.maxLeanDeg}° max lean. Recorded with MotoTrack.`,
    }).catch(() => {});
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: space.screen, paddingBottom: 24 }}>
        <BackHeader
          center={
            justSaved ? (
              <View style={[styles.savedPill, { backgroundColor: colors.accentTint }]}>
                <Icon name="check" size={14} color={colors.accent} strokeWidth={3} />
                <Txt size={12} weight={700} color="accent">
                  Ride saved
                </Txt>
              </View>
            ) : undefined
          }
          right={<IconButton icon="edit" label="Edit ride" variant="plain" />}
        />

        <Txt display size={28} lineHeight={31} accessibilityRole="header" style={{ marginTop: 10, marginBottom: 4 }}>
          {ride.title}
        </Txt>
        <Txt size={13} color="muted">
          {formatRideDate(ride.startedAt)} · {ride.bike}
          {ride.rider.id !== 'me' ? ` · ${ride.rider.name}` : ''}
        </Txt>

        <RouteMap
          lines={[{ points: ride.points, ends: true }]}
          height={170}
          seed={2}
          rounded={radius.lg}
          style={{ marginTop: 14 }}
          accessibilityLabel={`Route map of ${ride.title}`}
        />

        <View style={styles.grid}>
          <Tile><Stat label="Distance" value={formatKm(ride.distanceKm)} unit="km" size={20} /></Tile>
          <Tile><Stat label="Moving time" value={formatHoursMinutes(ride.movingTimeSec)} size={20} /></Tile>
          <Tile><Stat label="Avg speed" value={String(ride.avgSpeedKmh)} unit="km/h" size={20} /></Tile>
          <Tile><Stat label="Max speed" value={String(ride.maxSpeedKmh)} unit="km/h" size={20} /></Tile>
          <Tile><Stat label="Climb" value={formatInt(ride.climbM)} unit="m" size={20} /></Tile>
          <Tile tint><Stat label="Max lean" value={`${ride.maxLeanDeg}°`} size={20} accent /></Tile>
        </View>

        <Card style={{ marginTop: 14, padding: 14, borderRadius: radius.lg }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Txt size={12} weight={600}>
              Elevation
            </Txt>
            <Txt size={12} color="muted">
              peak {formatInt(peak)} m
            </Txt>
          </View>
          <ElevationChart samples={ride.elevation} />
        </Card>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Button label="Share ride" icon="share" onPress={onShare} />
        <Button
          label={savedRoute ? 'Route saved' : 'Save as route'}
          icon={savedRoute ? 'check' : undefined}
          variant="secondary"
          onPress={() => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            setSavedRoute((v) => !v);
          }}
        />
      </View>
    </View>
  );
}

function Tile({ children, tint = false }: { children: ReactNode; tint?: boolean }) {
  return (
    <Card tint={tint} style={styles.tile}>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  savedPill: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  tile: { width: '31.6%', flexGrow: 1, padding: 12, borderRadius: radius.md },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: space.screen, paddingTop: 10 },
});
