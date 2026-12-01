import { Text, type TextProps, type TextStyle } from 'react-native';

import type { Palette } from '@/theme/colors';
import { useTheme } from '@/theme/settings-context';
import { fonts } from '@/theme/typography';

type DisplayWeight = keyof typeof fonts.display;
type BodyWeight = keyof typeof fonts.body;

type Props = TextProps & {
  /** Space Grotesk for headings and numbers, Inter for body text */
  display?: boolean;
  weight?: DisplayWeight | BodyWeight;
  size?: number;
  /** A palette role ("muted", "accent"…) or any colour string */
  color?: keyof Palette | (string & {});
  align?: TextStyle['textAlign'];
  lineHeight?: number;
  letterSpacing?: number;
};

/** The one text component every screen uses, so fonts and colours stay on-theme. */
export function Txt({
  display = false,
  weight,
  size = 15,
  color = 'text',
  align,
  lineHeight,
  letterSpacing,
  style,
  ...rest
}: Props) {
  const { colors } = useTheme();
  const fontFamily = display
    ? fonts.display[(weight && weight >= 500 ? weight : 700) as DisplayWeight] ?? fonts.display[700]
    : fonts.body[(weight ?? 400) as BodyWeight] ?? fonts.body[400];
  const resolved = color in colors ? colors[color as keyof Palette] : color;

  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily,
          fontSize: size,
          color: resolved,
          textAlign: align,
          lineHeight,
          letterSpacing: letterSpacing ?? (display && size >= 24 ? -0.5 : undefined),
        },
        style,
      ]}
    />
  );
}
