import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme/settings-context';
import { radius } from '@/theme/typography';
import { initials } from '@/utils/format';

import { Icon, type IconName } from './icon';
import { Txt } from './txt';

/** White (light) / dark-green (dark) card with a hairline border. */
export function Card({
  children,
  style,
  tint = false,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tint?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.card,
        tint
          ? { backgroundColor: colors.accentTint, borderColor: colors.accentTint }
          : { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** 44×44 round button (minimum touch size). */
export function IconButton({
  icon,
  label,
  onPress,
  variant = 'surface',
  size = 44,
  iconSize = 20,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  variant?: 'surface' | 'outlined' | 'plain';
  size?: number;
  iconSize?: number;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        },
        variant === 'surface' && { backgroundColor: colors.surface },
        variant === 'outlined' && {
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        },
      ]}
    >
      <Icon name={icon} size={iconSize} color={colors.text} />
    </Pressable>
  );
}

/** Filter / segment pill. */
export function Chip({
  label,
  selected,
  onPress,
  style = 'accent',
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** "accent" = green when on (Discover), "ink" = text-coloured when on (Feed) */
  style?: 'accent' | 'ink';
}) {
  const { colors } = useTheme();
  const onBg = style === 'accent' ? colors.accent : colors.text;
  const onFg = style === 'accent' ? colors.onAccent : colors.bg;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        selected
          ? { backgroundColor: onBg, borderColor: onBg }
          : {
              backgroundColor: style === 'accent' ? colors.surface : 'transparent',
              borderColor: colors.border,
            },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Txt size={style === 'accent' ? 13 : 14} weight={selected ? 600 : 500} color={selected ? onFg : colors.text}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Avatar({
  name,
  size = 40,
  highlight = false,
  ring = false,
}: {
  name: string;
  size?: number;
  highlight?: boolean;
  ring?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: highlight ? colors.accentTint : colors.surface2,
        borderWidth: ring ? 3 : 0,
        borderColor: colors.accent,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Txt
        display={ring}
        weight={700}
        size={ring ? size * 0.32 : 14}
        color={highlight ? colors.accent : colors.text}
      >
        {initials(name)}
      </Txt>
    </View>
  );
}

/** Label above a big number (feed card, summary tiles). */
export function Stat({
  label,
  value,
  unit,
  size = 18,
  labelFirst = true,
  accent = false,
}: {
  label: string;
  value: string;
  unit?: string;
  size?: number;
  labelFirst?: boolean;
  accent?: boolean;
}) {
  const { colors } = useTheme();
  const number = (
    <Txt display size={size} color={accent ? colors.accent : colors.text} style={{ marginTop: labelFirst ? 2 : 0 }}>
      {value}
      {unit ? (
        <Txt size={Math.round(size * 0.6)} weight={500} color="muted">
          {' '}
          {unit}
        </Txt>
      ) : null}
    </Txt>
  );
  const caption = (
    <Txt size={11} color={accent ? colors.text : 'muted'} style={{ marginTop: labelFirst ? 0 : 4 }}>
      {label}
    </Txt>
  );
  return <View>{labelFirst ? (<>{caption}{number}</>) : (<>{number}{caption}</>)}</View>;
}

/** Full-width primary / secondary button (56 tall, glove-friendly). */
export function Button({
  label,
  icon,
  onPress,
  variant = 'primary',
  style,
  ...rest
}: {
  label: string;
  icon?: IconName;
  onPress?: () => void;
  variant?: 'primary' | 'secondary';
  style?: StyleProp<ViewStyle>;
} & Omit<PressableProps, 'style' | 'children'>) {
  const { colors } = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      {...rest}
      style={({ pressed }) => [
        styles.button,
        primary
          ? { backgroundColor: colors.accent }
          : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={primary ? colors.onAccent : colors.text} strokeWidth={2.4} /> : null}
      <Txt size={16} weight={primary ? 700 : 600} color={primary ? colors.onAccent : colors.text}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Uppercase section label used in Settings. */
export function SectionLabel({ children }: { children: string }) {
  return (
    <Txt size={13} weight={600} color="muted" letterSpacing={0.8} style={{ textTransform: 'uppercase', marginBottom: 8 }}>
      {children}
    </Txt>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderCurve: 'continuous',
  },
  chip: {
    height: 36,
    paddingHorizontal: 15,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: {
    flex: 1,
    height: 54,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
