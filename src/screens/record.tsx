import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { RouteMap } from '@/components/route-map';
import { Txt } from '@/components/txt';
import { simulatedElevation, simulatedRoute } from '@/data/sample';
import { dark } from '@/theme/colors';
import { useSettings } from '@/theme/settings-context';
import { radius, space } from '@/theme/typography';
import { formatClock } from '@/utils/format';
import type { LatLng } from '@/utils/geo';

type Status = 'ready' | 'recording' | 'paused';

type Live = {
  elapsedSec: number;
  distanceKm: number;
  speedKmh: number;
  leanDeg: number; // negative = left
  progress: number; // index along simulatedRoute (fractional)
};

const START: Live = { elapsedSec: 0, distanceKm: 0, speedKmh: 0, leanDeg: 0, progress: 0 };

/** Point at a fractional index along the route. */
function pointAt(route: LatLng[], progress: number): LatLng {
  const i = Math.min(Math.floor(progress), route.length - 2);
  const f = Math.min(progress - i, 1);
  const a = route[i];
  const b = route[i + 1];
  return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f };
}

/**
 * Recording screen.
 * Step 2: the ride is SIMULATED along a sample route so the screen can be built and
 * tested in Expo Go. Step 3 swaps the simulation for expo-location GPS updates.
 */
export function Record() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { colors, settings } = useSettings();
  const mapPalette = settings.darkMapWhileRecording ? dark : colors;

  const [status, setStatus] = useState<Status>('ready');
  const [locked, setLocked] = useState(false);
  const [live, setLive] = useState<Live>(START);
  const target = useRef(70);

  // Simulated GPS + sensor tick, once a second while recording.
  useEffect(() => {
    if (status !== 'recording') return;
    const id = setInterval(() => {
      setLive((prev) => {
        if (Math.random() < 0.15) target.current = 45 + Math.random() * 65;
        const speed = Math.max(0, prev.speedKmh + (target.current - prev.speedKmh) * 0.35 + (Math.random() - 0.5) * 6);
        const lean = Math.max(-46, Math.min(46, prev.leanDeg * 0.4 + (Math.random() - 0.5) * 70 * (speed / 110)));
        const last = simulatedRoute.length - 1;
        return {
          elapsedSec: prev.elapsedSec + 1,
          distanceKm: prev.distanceKm + speed / 3600,
          speedKmh: speed,
          leanDeg: lean,
          progress: (prev.progress + speed / 260) % last,
        };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [status]);

  // Keep the screen awake during a ride (Settings → Keep screen on).
  useEffect(() => {
    if (status === 'ready' || !settings.keepScreenOn) return;
    activateKeepAwakeAsync('ride').catch(() => {});
    return () => {
      deactivateKeepAwake('ride').catch(() => {});
    };
  }, [status, settings.keepScreenOn]);

  const position = pointAt(simulatedRoute, live.progress);
  const travelled = useMemo(
    () => [...simulatedRoute.slice(0, Math.floor(live.progress) + 1), position],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [live.progress],
  );
  const ahead = useMemo(
    () => [position, ...simulatedRoute.slice(Math.floor(live.progress) + 1)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [live.progress],
  );
  const altitude = simulatedElevation[Math.round((live.progress / (simulatedRoute.length - 1)) * (simulatedElevation.length - 1))] ?? 0;

  const sheetHeight = Math.min(400, height * 0.48);
  const mapHeight = height - sheetHeight + radius.sheet;

  const start = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setStatus('recording');
  };
  const togglePause = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    setStatus((s) => (s === 'recording' ? 'paused' : 'recording'));
  };
  const finish = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    // Sample ride stands in for the one just recorded until saving exists (step 3).
    router.replace({ pathname: '/ride/[id]', params: { id: 'm-kalavryta', saved: '1' } });
  };
  const close = () => {
    if (status === 'ready') return router.back();
    Alert.alert('Discard this ride?', 'The recording so far will be lost.', [
      { text: 'Keep riding', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => router.back() },
    ]);
  };

  const recording = status === 'recording';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <RouteMap
        lines={
          status === 'ready'
            ? [{ points: simulatedRoute, color: 'muted', dashed: true }]
            : [
                { points: ahead, color: 'muted', dashed: true },
                { points: travelled, width: 6 },
              ]
        }
        fitTo={simulatedRoute}
        position={position}
        palette={mapPalette}
        height={mapHeight}
        padding={48}
        style={StyleSheet.absoluteFill}
      />

      {/* Top overlays */}
      <View style={[styles.topRow, { top: insets.top + 8 }]}>
        {status === 'recording' ? (
          <Glass bg={mapPalette.glass}>
            <View style={[styles.recDot, { backgroundColor: colors.rec }]} />
            <Txt size={13} weight={700} letterSpacing={1} color={mapPalette.text}>
              REC
            </Txt>
          </Glass>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={status === 'ready' ? 'Close' : 'Discard ride'} onPress={close}>
            <Glass bg={mapPalette.glass}>
              <Icon name="close" size={16} color={mapPalette.text} />
              <Txt size={13} weight={700} letterSpacing={status === 'paused' ? 1 : 0} color={mapPalette.text}>
                {status === 'paused' ? 'PAUSED' : 'Close'}
              </Txt>
            </Glass>
          </Pressable>
        )}
        <Glass bg={mapPalette.glass}>
          <Icon name="signal" size={16} color={mapPalette.text} />
          <Txt size={13} color={mapPalette.text}>
            GPS strong
          </Txt>
        </Glass>
      </View>

      {status !== 'ready' && (
        <View style={[styles.turn, { top: insets.top + 56, backgroundColor: mapPalette.glass }]}>
          <Icon name="turn-right" size={22} color={mapPalette.accent} strokeWidth={2.2} />
          <View>
            <Txt display size={18} lineHeight={20} color={mapPalette.text}>
              1.4 km
            </Txt>
            <Txt size={12} color={mapPalette.muted}>
              Right towards Kalavryta
            </Txt>
          </View>
        </View>
      )}

      {/* Bottom sheet */}
      <View style={[styles.sheet, { height: sheetHeight, backgroundColor: colors.bg, paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={[styles.grabber, { backgroundColor: colors.border }]} />

        <View style={styles.speedRow} accessible accessibilityLabel={`Speed ${Math.round(live.speedKmh)} kilometres per hour`}>
          <Txt display size={92} lineHeight={92} letterSpacing={-3}>
            {Math.round(live.speedKmh)}
          </Txt>
          <Txt size={16} weight={600} color="muted" style={{ paddingBottom: 12 }}>
            km/h
          </Txt>
        </View>

        <View style={styles.tiles}>
          <LiveTile value={live.distanceKm.toFixed(1)} label="km" />
          <LiveTile value={formatClock(live.elapsedSec)} label="time" />
          <LiveTile
            value={`${Math.abs(Math.round(live.leanDeg))}°${Math.abs(live.leanDeg) >= 1 ? (live.leanDeg < 0 ? ' L' : ' R') : ''}`}
            label="lean"
          />
          <LiveTile value={String(altitude)} label="m alt." />
        </View>

        <View style={{ flex: 1 }} />

        <View style={styles.controls}>
          {status === 'ready' ? (
            <>
              <View style={styles.sideSlot} />
              <BigButton label="Start recording" onPress={start}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: colors.onAccent }} />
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
              <BigButton
                label={recording ? 'Pause recording' : 'Resume recording'}
                onPress={togglePause}
                disabled={locked}
              >
                <Icon name={recording ? 'pause' : 'play'} size={34} color={colors.onAccent} />
              </BigButton>
              <SideButton label="Finish ride (hold)" icon="stop" onLongPress={finish} disabled={locked} />
            </>
          )}
        </View>
        <Txt size={12} color="muted" align="center" style={{ marginTop: 12 }}>
          {status === 'ready'
            ? 'Simulated ride for now · real GPS comes next'
            : locked
              ? 'Controls locked · tap the lock to unlock'
              : 'Big controls for gloves · Hold ■ to finish'}
        </Txt>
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
  turn: {
    position: 'absolute',
    left: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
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
