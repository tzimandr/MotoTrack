import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackHeader } from '@/components/back-header';
import { ElevationChart } from '@/components/charts';
import { Icon } from '@/components/icon';
import { RouteMap, type MapLine } from '@/components/route-map';
import { Txt } from '@/components/txt';
import { Button, Card, IconButton, Stat } from '@/components/ui';
import { useRide } from '@/data/my-rides';
import { deleteRide, renameRide } from '@/db/rides-db';
import { useRideCloudState } from '@/sync/ride-sync';
import { useTheme } from '@/theme/settings-context';
import { radius, space } from '@/theme/typography';
import { formatHoursMinutes, formatInt, formatKm, formatRideDate } from '@/utils/format';

export function RideSummary({ id, justSaved = false }: { id: string; justSaved?: boolean }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const router = useRouter();
  const ride = useRide(id);
  const [savedRoute, setSavedRoute] = useState(false);
  const cloud = useRideCloudState(id);

  if (!ride) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 8, paddingHorizontal: space.screen }}>
        <BackHeader />
        {ride === undefined ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
        ) : (
          <Txt display size={24} style={{ marginTop: 12 }}>
            Ride not found
          </Txt>
        )}
      </View>
    );
  }

  const hasElevation = ride.elevation.length > 1;
  const peak = hasElevation ? Math.max(...ride.elevation) : 0;
  const segs = ride.segments?.length ? ride.segments : [ride.points];
  // One line per piece between pauses; start dot on the first, finish dot on the last.
  const lines: MapLine[] = segs.map((points) => ({ points, width: 4 }));
  const lastSeg = segs[segs.length - 1] ?? [];

  const onShare = () => {
    Share.share({
      message: `${ride.title} — ${formatKm(ride.distanceKm)} km, ${formatHoursMinutes(ride.movingTimeSec)} moving${
        ride.maxLeanDeg ? `, ${ride.maxLeanDeg}° max lean` : ''
      }. Recorded with Serpantina.`,
    }).catch(() => {});
  };

  const rename = () =>
    Alert.prompt(
      'Rename ride',
      undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Save', onPress: (text?: string) => text && renameRide(ride.id, text).catch(() => {}) },
      ],
      'plain-text',
      ride.title,
    );

  const confirmDelete = () =>
    Alert.alert('Delete this ride?', 'It will be removed from your phone and your Serpantina account. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteRide(ride.id).catch(() => {});
          router.canGoBack() ? router.back() : router.replace('/rides');
        },
      },
    ]);

  const openMenu = () =>
    ActionSheetIOS.showActionSheetWithOptions(
      { options: ['Rename', 'Delete ride', 'Cancel'], destructiveButtonIndex: 1, cancelButtonIndex: 2 },
      (i) => {
        if (i === 0) rename();
        if (i === 1) confirmDelete();
      },
    );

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
          right={ride.own ? <IconButton icon="edit" label="Rename or delete ride" variant="plain" onPress={openMenu} /> : null}
        />

        <Txt display size={28} lineHeight={31} accessibilityRole="header" style={{ marginTop: 10, marginBottom: 4 }}>
          {ride.title}
        </Txt>
        <Txt size={13} color="muted">
          {formatRideDate(ride.startedAt)} · {ride.bike}
          {!ride.own ? ` · ${ride.rider.name}` : ''}
        </Txt>

        <RouteMap
          lines={lines}
          start={segs[0]?.[0]}
          finish={lastSeg[lastSeg.length - 1]}
          height={220}
          rounded={radius.lg}
          interactive
          style={{ marginTop: 14 }}
          accessibilityLabel={`Route map of ${ride.title}`}
        />

        <View style={styles.grid}>
          <Tile><Stat label="Distance" value={formatKm(ride.distanceKm)} unit="km" size={20} /></Tile>
          <Tile><Stat label="Moving time" value={formatHoursMinutes(ride.movingTimeSec)} size={20} /></Tile>
          <Tile><Stat label="Avg speed" value={String(ride.avgSpeedKmh)} unit="km/h" size={20} /></Tile>
          <Tile><Stat label="Max speed" value={String(ride.maxSpeedKmh)} unit="km/h" size={20} /></Tile>
          <Tile><Stat label="Climb" value={formatInt(ride.climbM)} unit="m" size={20} /></Tile>
          <Tile tint><Stat label="Max lean" value={ride.maxLeanDeg ? `${ride.maxLeanDeg}°` : '–'} size={20} accent /></Tile>
        </View>

        {hasElevation && (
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
        )}

        {ride.own && (
          <View style={{ marginTop: 14, gap: 6 }}>
            {cloud ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLiveRegion="polite">
                <Icon name={cloud === 'uploaded' ? 'check' : 'signal'} size={14} color={cloud === 'uploaded' ? colors.accent : colors.muted} />
                <Txt size={12} weight={600} color={cloud === 'uploaded' ? 'accent' : 'muted'}>
                  {cloud === 'uploaded' ? 'Uploaded to your account' : 'Waiting to upload — goes up automatically when you have signal'}
                </Txt>
              </View>
            ) : null}
            <Txt size={12} color="muted" lineHeight={17}>
              Also saved on this phone. Lean angle is estimated from your speed and how sharply you turn.
            </Txt>
          </View>
        )}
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
