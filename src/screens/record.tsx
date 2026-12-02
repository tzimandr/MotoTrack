import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { toCoord } from '@/components/route-map';
import { Txt } from '@/components/txt';
import { Button } from '@/components/ui';
import { MIN_RIDE_M, useRecorder } from '@/recording/use-recorder';
import { dark } from '@/theme/colors';
import { useSettings } from '@/theme/settings-context';
import { radius, space } from '@/theme/typography';
import { formatClock } from '@/utils/format';

const CAMERA_ALTITUDE = 1400; // metres above the road — about a few streets wide

function gpsLabel(accuracy: number | null, lastFixAt: number | null, now: number) {
  if (accuracy == null || lastFixAt == null || now - lastFixAt > 10_000) return { text: 'Searching for GPS…', ok: false };
  if (accuracy <= 10) return { text: 'GPS strong', ok: true };
  if (accuracy <= 25) return { text: 'GPS good', ok: true };
  return { text: 'GPS weak', ok: false };
}

export function Record() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { colors, settings } = useSettings();
  const mapPalette = settings.darkMapWhileRecording ? dark : colors;
  const rec = useRecorder();
  const { status } = rec;

  const [locked, setLocked] = useState(false);
  const [follow, setFollow] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const mapRef = useRef<MapView>(null);
  const centredOnce = useRef(false);
  const checkedUnfinished = useRef(false);

  // 1-second tick for the ride clock and GPS freshness.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Keep the screen awake during a ride (Settings → Keep screen on).
  useEffect(() => {
    if (status === 'idle' || !settings.keepScreenOn) return;
    activateKeepAwakeAsync('ride').catch(() => {});
    return () => {
      deactivateKeepAwake('ride').catch(() => {});
    };
  }, [status, settings.keepScreenOn]);

  // Follow the rider.
  useEffect(() => {
    if (!rec.position || !mapRef.current || !mapReady) return;
    if (!centredOnce.current) {
      mapRef.current.setCamera({ center: toCoord(rec.position), altitude: CAMERA_ALTITUDE, heading: 0, pitch: 0 });
      centredOnce.current = true;
    } else if (follow) {
      mapRef.current.animateCamera({ center: toCoord(rec.position) }, { duration: 800 });
    }
  }, [rec.position, follow, mapReady]);

  // A ride left unfinished last time (app closed or crashed)?
  useEffect(() => {
    if (checkedUnfinished.current) return;
    checkedUnfinished.current = true;
    rec
      .getUnfinishedRide()
      .then((row) => {
        if (!row) return;
        Alert.alert(
          'Unfinished ride found',
          'Serpantina was closed during a ride. What would you like to do with it?',
          [
            { text: 'Continue riding', onPress: () => rec.recover(row).catch(() => {}) },
            {
              text: 'Save it',
              onPress: async () => {
                await rec.recover(row);
                const r = await rec.finish();
                if (r.id) router.replace({ pathname: '/ride/[id]', params: { id: r.id, saved: '1' } });
                else await rec.discard();
              },
            },
            { text: 'Discard', style: 'destructive', onPress: () => rec.recover(row).then(rec.discard).catch(() => {}) },
          ],
          { cancelable: false },
        );
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const gps = gpsLabel(rec.accuracy, rec.lastFixAt, now);
  const canStart = rec.permission === 'granted' && gps.ok;

  const sheetHeight = Math.min(400, height * 0.48);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await rec.start();
      setFollow(true);
    } catch {
      Alert.alert('Couldn’t start recording', 'Something went wrong saving the ride on your phone. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const togglePause = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    if (status === 'recording') rec.pause();
    else rec.resume();
  };

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    const wasRecording = status === 'recording';
    try {
      const r = await rec.finish();
      if (r.id) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        router.replace({ pathname: '/ride/[id]', params: { id: r.id, saved: '1' } });
        return;
      }
      Alert.alert('Ride too short to save', `Rides under ${MIN_RIDE_M} m aren’t kept.`, [
        { text: 'Keep riding', onPress: () => wasRecording && rec.resume() },
        { text: 'Discard', style: 'destructive', onPress: () => rec.discard().then(() => router.back()) },
      ]);
    } catch {
      Alert.alert('Couldn’t save the ride', 'Your ride is still on the phone. Try finishing again.');
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (status === 'idle') return router.back();
    Alert.alert('Discard this ride?', 'The recording so far will be deleted.', [
      { text: 'Keep it', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => rec.discard().then(() => router.back()) },
    ]);
  };

  const recording = status === 'recording';
  const elapsed = rec.elapsedSec();
  const speed = gps.ok ? Math.round(rec.stats.speedKmh) : 0;
  const lean = Math.round(rec.stats.leanDeg);
  const leanText = lean === 0 ? '0°' : `${Math.abs(lean)}° ${lean < 0 ? 'L' : 'R'}`;

  return (
    <View style={{ flex: 1, backgroundColor: mapPalette.mapLand }}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        mapType="mutedStandard"
        userInterfaceStyle={mapPalette === dark ? 'dark' : 'light'}
        showsPointsOfInterests={false}
        showsCompass={false}
        pitchEnabled={false}
        rotateEnabled={false}
        mapPadding={{ top: insets.top + 60, right: 0, bottom: sheetHeight - radius.sheet, left: 0 }}
        onMapReady={() => setMapReady(true)}
        onPanDrag={() => follow && setFollow(false)}
        loadingEnabled
        loadingBackgroundColor={mapPalette.mapLand}
      >
        {rec.segments.map((seg, i) =>
          seg.length > 1 ? (
            <Polyline
              key={i}
              coordinates={seg.map(toCoord)}
              strokeColor={mapPalette.accent}
              strokeWidth={6}
              lineCap="round"
              lineJoin="round"
            />
          ) : null,
        )}
        {rec.position && (
          <Marker coordinate={toCoord(rec.position)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={[styles.halo, { backgroundColor: `${mapPalette.accent}38` }]}>
              <View style={[styles.me, { backgroundColor: mapPalette.accent, borderColor: mapPalette.surface }]} />
            </View>
          </Marker>
        )}
      </MapView>

      {/* Top overlays */}
      <View style={[styles.topRow, { top: insets.top + 8 }]}>
        {recording ? (
          <Glass bg={mapPalette.glass}>
            <View style={[styles.recDot, { backgroundColor: colors.rec }]} />
            <Txt size={13} weight={700} letterSpacing={1} color={mapPalette.text}>
              REC
            </Txt>
          </Glass>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={status === 'idle' ? 'Close' : 'Discard ride'} onPress={close}>
            <Glass bg={mapPalette.glass}>
              <Icon name="close" size={16} color={mapPalette.text} />
              <Txt size={13} weight={700} letterSpacing={status === 'paused' ? 1 : 0} color={mapPalette.text}>
                {status === 'paused' ? 'PAUSED' : 'Close'}
              </Txt>
            </Glass>
          </Pressable>
        )}
        {rec.permission === 'granted' && (
          <Glass bg={mapPalette.glass}>
            <Icon name="signal" size={16} color={gps.ok ? mapPalette.text : colors.rec} />
            <Txt size={13} color={mapPalette.text}>
              {gps.text}
            </Txt>
          </Glass>
        )}
      </View>

      {!follow && rec.position && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Re-centre map on my position"
          onPress={() => setFollow(true)}
          style={[styles.recentre, { top: insets.top + 56 }]}
        >
          <Glass bg={mapPalette.glass}>
            <Icon name="compass" size={16} color={mapPalette.accent} />
            <Txt size={13} weight={600} color={mapPalette.text}>
              Re-centre
            </Txt>
          </Glass>
        </Pressable>
      )}

      {rec.backgroundGapSec != null && (
        <View style={[styles.banner, { top: insets.top + (follow ? 56 : 104), backgroundColor: mapPalette.glass }]}>
          <Txt size={13} weight={600} color={mapPalette.text} style={{ flex: 1 }} lineHeight={18}>
            GPS stopped for {formatGap(rec.backgroundGapSec)} while Serpantina was in the background. Keep the app open
            while you ride.
          </Txt>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={rec.dismissBackgroundGap} hitSlop={10}>
            <Icon name="close" size={18} color={mapPalette.muted} />
          </Pressable>
        </View>
      )}

      {/* Bottom sheet */}
      <View style={[styles.sheet, { height: sheetHeight, backgroundColor: colors.bg, paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={[styles.grabber, { backgroundColor: colors.border }]} />

        {rec.permission === 'granted' ? (
          <>
            <View style={styles.speedRow} accessible accessibilityLabel={`Speed ${speed} kilometres per hour`}>
              <Txt display size={92} lineHeight={92} letterSpacing={-3}>
                {speed}
              </Txt>
              <Txt size={16} weight={600} color="muted" style={{ paddingBottom: 12 }}>
                km/h
              </Txt>
            </View>

            <View style={styles.tiles}>
              <LiveTile value={(rec.stats.distanceM / 1000).toFixed(1)} label="km" />
              <LiveTile value={formatClock(elapsed)} label="time" />
              <LiveTile value={leanText} label="lean" />
              <LiveTile value={rec.stats.altitudeM != null ? String(Math.round(rec.stats.altitudeM)) : '–'} label="m alt." />
            </View>

            <View style={{ flex: 1 }} />

            <View style={styles.controls}>
              {status === 'idle' ? (
                <>
                  <View style={styles.sideSlot} />
                  <BigButton label="Start recording" onPress={start} disabled={!canStart || busy}>
                    {busy ? (
                      <ActivityIndicator color={colors.onAccent} />
                    ) : (
                      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.onAccent }} />
                    )}
                  </BigButton>
                  <View style={styles.sideSlot} />
                </>
              ) : (
                <>
                  <SideButton
                    label={locked ? 'Unlock controls' : 'Lock screen controls'}
                    icon={locked ? 'lock' : 'unlock'}
                    active={locked}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                      setLocked((v) => !v);
                    }}
                  />
                  <BigButton label={recording ? 'Pause recording' : 'Resume recording'} onPress={togglePause} disabled={locked || busy}>
                    <Icon name={recording ? 'pause' : 'play'} size={34} color={colors.onAccent} />
                  </BigButton>
                  <SideButton label="Finish ride (hold)" icon="stop" onLongPress={finish} disabled={locked || busy} />
                </>
              )}
            </View>
            <Txt size={12} color="muted" align="center" style={{ marginTop: 12 }}>
              {status === 'idle'
                ? canStart
                  ? 'Mount your phone, then tap to start · keep the app open while riding'
                  : 'Waiting for a GPS fix — go outside with a clear view of the sky'
                : locked
                  ? 'Controls locked · tap the lock to unlock'
                  : status === 'paused'
                    ? 'Paused · tap ▶ to continue · hold ■ to finish'
                    : 'Big controls for gloves · Hold ■ to finish'}
            </Txt>
          </>
        ) : (
          <PermissionPanel state={rec.permission} onRetry={rec.requestPermission} />
        )}
      </View>
    </View>
  );
}

function formatGap(sec: number) {
  return sec < 90 ? `${sec} s` : `${Math.round(sec / 60)} min`;
}

function PermissionPanel({ state, onRetry }: { state: string; onRetry: () => void }) {
  const { colors } = useSettings();
  if (state === 'checking') return <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />;
  const servicesOff = state === 'services-off';
  return (
    <View style={{ marginTop: 20, gap: 10 }}>
      <Txt display size={24}>
        {servicesOff ? 'Location Services are off' : 'Serpantina needs your location'}
      </Txt>
      <Txt size={14} color="muted" lineHeight={20}>
        {servicesOff
          ? 'Turn on Location Services in Settings → Privacy & Security → Location Services, then come back.'
          : 'To record rides, allow location access “While Using the App”. Your location stays on your phone.'}
      </Txt>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <Button label="Open Settings" onPress={() => Linking.openSettings().catch(() => {})} />
        <Button label="Try again" variant="secondary" onPress={onRetry} />
      </View>
    </View>
  );
}

function Glass({ bg, children }: { bg: string; children: ReactNode }) {
  return <View style={[styles.glass, { backgroundColor: bg }]}>{children}</View>;
}

function LiveTile({ value, label }: { value: string; label: string }) {
  const { colors } = useSettings();
  return (
    <View style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Txt display size={20} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Txt>
      <Txt size={11} color="muted">
        {label}
      </Txt>
    </View>
  );
}

function BigButton({
  label,
  onPress,
  disabled,
  children,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  const { colors } = useSettings();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.big,
        { backgroundColor: colors.accent, opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] },
      ]}
    >
      {children}
    </Pressable>
  );
}

function SideButton({
  label,
  icon,
  onPress,
  onLongPress,
  disabled,
  active,
}: {
  label: string;
  icon: 'lock' | 'unlock' | 'stop';
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  const { colors } = useSettings();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={700}
      style={({ pressed }) => [
        styles.side,
        {
          backgroundColor: active ? colors.accentTint : colors.surface,
          borderColor: active ? colors.accent : colors.border,
          opacity: disabled ? 0.4 : 1,
          transform: [{ scale: pressed ? 0.94 : 1 }],
        },
      ]}
    >
      <Icon name={icon} size={icon === 'stop' ? 22 : 24} color={active ? colors.accent : colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topRow: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  glass: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recDot: { width: 10, height: 10, borderRadius: 5 },
  recentre: { position: 'absolute', right: 16 },
  banner: {
    position: 'absolute',
    left: 16,
    right: 16,
    padding: 12,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  halo: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  me: { width: 20, height: 20, borderRadius: 10, borderWidth: 3 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingTop: 12,
    paddingHorizontal: space.screen,
  },
  grabber: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center' },
  speedRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 8, marginTop: 10 },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 14 },
  tile: { flex: 1, paddingVertical: 10, paddingHorizontal: 4, borderRadius: radius.md, borderWidth: 1, alignItems: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sideSlot: { width: 64, height: 64 },
  side: { width: 64, height: 64, borderRadius: 32, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  big: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
});
