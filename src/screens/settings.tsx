import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth, useDisplayName } from '@/auth/auth-context';
import { BackHeader } from '@/components/back-header';
import { Txt } from '@/components/txt';
import { Card, SectionLabel } from '@/components/ui';
import { syncRides, useSyncStatus } from '@/sync/ride-sync';
import { dark, light, type Palette } from '@/theme/colors';
import { useSettings, type Settings, type ThemeMode } from '@/theme/settings-context';
import { radius, space } from '@/theme/typography';

const MODES: { mode: ThemeMode; label: string }[] = [
  { mode: 'light', label: 'Light' },
  { mode: 'dark', label: 'Dark' },
  { mode: 'system', label: 'System' },
];

type ToggleKey = Exclude<keyof Settings, 'themeMode'>;

const TOGGLES: { key: ToggleKey; label: string; sub: string }[] = [
  { key: 'darkMapWhileRecording', label: 'Dark map while recording', sub: 'Less glare at night, whatever theme you pick' },
  { key: 'darkAtSunset', label: 'Switch to dark at sunset', sub: 'Uses your location’s sunset time' },
  { key: 'keepScreenOn', label: 'Keep screen on', sub: 'Screen never sleeps during a ride' },
];

export function AppearanceSettings() {
  const insets = useSafeAreaInsets();
  const { settings, update, colors } = useSettings();
  const { user, signOut } = useAuth();
  const name = useDisplayName();
  const sync = useSyncStatus();
  const syncing = sync.state === 'syncing';
  const syncText = syncing
    ? 'Uploading…'
    : sync.state === 'offline'
      ? `No connection — ${sync.pending || 'some'} ride${sync.pending === 1 ? '' : 's'} waiting`
      : sync.state === 'error'
        ? `Upload failed: ${sync.lastError ?? 'unknown error'}`
        : sync.pending > 0
          ? `${sync.pending} ride${sync.pending === 1 ? '' : 's'} waiting to upload`
          : 'All rides uploaded';

  const confirmSignOut = () => {
    Alert.alert('Sign out?', sync.pending > 0
        ? `${sync.pending} ride${sync.pending === 1 ? ' hasn’t' : 's haven’t'} been uploaded yet. They stay on this phone and upload next time you sign in.`
        : 'Rides saved on this phone stay here. You can sign back in any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut().catch(() => {}) },
    ]);
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: space.screen, paddingBottom: insets.bottom + 24 }}
    >
      <BackHeader label="Settings" backLabel="Back to profile" />
      <Txt display size={28} accessibilityRole="header" style={{ marginTop: 8, marginBottom: 4 }}>
        Appearance
      </Txt>
      <Txt size={14} color="muted" lineHeight={20}>
        Choose how Serpantina looks. Tap an option to switch straight away.
      </Txt>

      <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={styles.modes}>
        {MODES.map(({ mode, label }) => {
          const selected = settings.themeMode === mode;
          return (
            <Pressable
              key={mode}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={label}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                update({ themeMode: mode });
              }}
              style={[
                styles.mode,
                { backgroundColor: colors.surface, borderColor: selected ? colors.accent : colors.border },
              ]}
            >
              <ThemePreview mode={mode} />
              <Txt weight={600} size={14}>
                {label}
              </Txt>
            </Pressable>
          );
        })}
      </View>
      <Txt size={12} color="muted" style={{ marginTop: 10 }}>
        System follows your iPhone’s Light/Dark setting.
      </Txt>

      <View style={{ marginTop: 24 }}>
        <SectionLabel>While riding</SectionLabel>
        <Card style={{ overflow: 'hidden', borderRadius: radius.lg }}>
          {TOGGLES.map((t, i) => (
            <View
              key={t.key}
              style={[styles.toggleRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}
            >
              <View style={{ flex: 1 }}>
                <Txt weight={500}>{t.label}</Txt>
                <Txt size={12} color="muted" lineHeight={16} style={{ marginTop: 2 }}>
                  {t.sub}
                </Txt>
              </View>
              <Switch
                accessibilityLabel={t.label}
                value={settings[t.key]}
                onValueChange={(v) => update({ [t.key]: v } as Partial<Settings>)}
                trackColor={{ true: colors.accent, false: colors.track }}
                ios_backgroundColor={colors.track}
              />
            </View>
          ))}
        </Card>
      </View>

      <View style={{ marginTop: 24 }}>
        <SectionLabel>Account</SectionLabel>
        <Card style={{ overflow: 'hidden', borderRadius: radius.lg }}>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Txt weight={500}>{name}</Txt>
              <Txt size={12} color="muted" style={{ marginTop: 2 }}>
                {user?.email ?? ''}
              </Txt>
            </View>
          </View>
          <View style={[styles.toggleRow, { borderTopWidth: 1, borderTopColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Txt weight={500}>Cloud sync</Txt>
              <Txt
                size={12}
                color={sync.state === 'error' ? colors.rec : 'muted'}
                lineHeight={16}
                style={{ marginTop: 2 }}
                accessibilityLiveRegion="polite"
              >
                {syncText}
              </Txt>
            </View>
            {syncing ? (
              <ActivityIndicator color={colors.accent} />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Upload rides now"
                hitSlop={8}
                onPress={() => {
                  if (!user) return;
                  Haptics.selectionAsync().catch(() => {});
                  syncRides(user.id).catch(() => {});
                }}
                style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}
              >
                <Txt size={13} weight={600} color="accent">
                  Upload now
                </Txt>
              </Pressable>
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={confirmSignOut}
            style={({ pressed }) => [
              styles.toggleRow,
              { borderTopWidth: 1, borderTopColor: colors.border, minHeight: 48 },
              pressed && { opacity: 0.6 },
            ]}
          >
            <Txt weight={600} color={colors.rec}>
              Sign out
            </Txt>
          </Pressable>
        </Card>
      </View>
    </ScrollView>
  );
}

/** Tiny phone mock-up in each theme's colours. */
function ThemePreview({ mode }: { mode: ThemeMode }) {
  const half = (p: Palette, side: 'left' | 'right' | 'full') => (
    <View
      style={{
        flex: 1,
        backgroundColor: p.bg,
        paddingVertical: 8,
        paddingLeft: side === 'right' ? 0 : 7,
        paddingRight: side === 'left' ? 0 : 7,
        gap: 5,
      }}
    >
      <View style={{ height: 8, width: side === 'full' ? 34 : side === 'left' ? '100%' : 10, borderRadius: 4, backgroundColor: p.text }} />
      <View style={{ height: 34, borderRadius: 6, backgroundColor: p.surface, borderWidth: 1, borderColor: p.border }} />
      {side === 'full' && (
        <>
          <View style={{ height: 22, borderRadius: 6, backgroundColor: p.surface, borderWidth: 1, borderColor: p.border }} />
          <View style={{ height: 12, width: 12, borderRadius: 6, backgroundColor: p.accent, alignSelf: 'center', marginTop: 'auto' }} />
        </>
      )}
    </View>
  );

  return (
    <View style={[styles.preview, { borderColor: mode === 'dark' ? dark.border : light.border }]}>
      {mode === 'light' && half(light, 'full')}
      {mode === 'dark' && half(dark, 'full')}
      {mode === 'system' && (
        <>
          {half(light, 'left')}
          {half(dark, 'right')}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  modes: { flexDirection: 'row', gap: 10, marginTop: 18 },
  mode: {
    flex: 1,
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 2,
    alignItems: 'center',
    gap: 8,
  },
  preview: {
    width: 72,
    height: 112,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
});
