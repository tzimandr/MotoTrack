import type { BottomTabBarProps } from 'expo-router/tabs';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/settings-context';

import { Icon, type IconName } from './icon';
import { Txt } from './txt';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Feed', icon: 'home' },
  discover: { label: 'Discover', icon: 'compass' },
  rides: { label: 'Rides', icon: 'rides' },
  profile: { label: 'Profile', icon: 'user' },
};

/**
 * Direction B tab bar: four tabs with the green Record button raised in the middle.
 * Record opens a full-screen modal rather than a tab, so the bar hides while riding.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  const router = useRouter();

  const renderTab = (index: number) => {
    const route = state.routes[index];
    if (!route) return null;
    const meta = TABS[route.name];
    if (!meta) return null;
    const focused = state.index === index;
    const options = descriptors[route.key]?.options;

    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!focused && !event.defaultPrevented) {
        Haptics.selectionAsync().catch(() => {});
        navigateToTab(route.key);
      }
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={options?.tabBarAccessibilityLabel ?? meta.label}
        onPress={onPress}
        style={styles.tab}
      >
        <Icon name={meta.icon} size={24} color={focused ? colors.accent : colors.muted} />
        <Txt size={11} weight={focused ? 600 : 500} color={focused ? colors.text : colors.muted}>
          {meta.label}
        </Txt>
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.nav, borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      {renderTab(0)}
      {renderTab(1)}
      <View style={styles.recordSlot}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start recording a ride"
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            router.push('/record');
          }}
          style={({ pressed }) => [
            styles.record,
            { backgroundColor: colors.accent, borderColor: colors.bg, transform: [{ scale: pressed ? 0.94 : 1 }] },
          ]}
        >
          <View style={[styles.recordDot, { backgroundColor: colors.onAccent }]} />
        </Pressable>
      </View>
      {renderTab(2)}
      {renderTab(3)}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  tab: {
    width: 64,
    minHeight: 44,
    alignItems: 'center',
    gap: 4,
  },
  recordSlot: {
    width: 70,
    alignItems: 'center',
  },
  record: {
    width: 70,
    height: 70,
    marginTop: -27,
    borderRadius: 35,
    borderWidth: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
});
