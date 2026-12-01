/**
 * Alpine Pass (direction B) colour roles.
 * Both themes share the same role names, so every screen switches theme
 * by swapping one object. Values come from the design's colour table.
 */
export type Palette = {
  /** Screen ground */
  bg: string;
  /** Cards, tab bar */
  surface: string;
  /** Icon tiles, locked badges */
  surface2: string;
  /** Card outlines, dividers */
  border: string;
  /** Headings and body */
  text: string;
  /** Labels, metadata */
  muted: string;
  /** Buttons, route line, active tab */
  accent: string;
  /** Text on accent buttons */
  onAccent: string;
  /** Highlights, saved pill */
  accentTint: string;
  /** Map background */
  mapLand: string;
  /** Sea, lakes */
  mapWater: string;
  /** Roads drawn on the map */
  mapRoad: string;
  /** Tab bar background */
  nav: string;
  /** Floating panels over the map */
  glass: string;
  /** Second route colour on maps */
  alt: string;
  /** Inactive chart bars, switch tracks */
  track: string;
  /** Recording dot */
  rec: string;
};

export const light: Palette = {
  bg: '#F3F4EF',
  surface: '#FFFFFF',
  surface2: '#E8EAE3',
  border: '#D5D7CF',
  text: '#14181F',
  muted: '#5B6470',
  accent: '#0B7A5E',
  onAccent: '#FFFFFF',
  accentTint: '#DCEFE8',
  mapLand: '#E3E8DD',
  mapWater: '#C7DCE3',
  mapRoad: '#FFFFFF',
  nav: '#FFFFFF',
  glass: 'rgba(255,255,255,0.94)',
  alt: '#3C6FD8',
  track: '#C9CDC2',
  rec: '#E5484D',
};

export const dark: Palette = {
  bg: '#101412',
  surface: '#1A201D',
  surface2: '#252C28',
  border: '#2E3631',
  text: '#EEF0EA',
  muted: '#A3ACA6',
  accent: '#3FBF94',
  onAccent: '#0B1A14',
  accentTint: '#1D3A30',
  mapLand: '#17201B',
  mapWater: '#13262D',
  mapRoad: '#2A342E',
  nav: '#151A17',
  glass: 'rgba(16,20,18,0.92)',
  alt: '#6E9BFF',
  track: '#3A443E',
  rec: '#E5484D',
};

export const palettes = { light, dark } as const;
export type Scheme = keyof typeof palettes;
