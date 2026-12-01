import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Icons drawn from the direction B designs (24×24 grid, 2px strokes). */
export type IconName =
  | 'search'
  | 'bell'
  | 'home'
  | 'compass'
  | 'rides'
  | 'user'
  | 'more'
  | 'heart'
  | 'heart-outline'
  | 'comment'
  | 'bookmark'
  | 'bookmark-filled'
  | 'back'
  | 'close'
  | 'edit'
  | 'share'
  | 'check'
  | 'sliders'
  | 'lock'
  | 'unlock'
  | 'pause'
  | 'play'
  | 'stop'
  | 'signal'
  | 'turn-right'
  | 'sun'
  | 'moon'
  | 'bike'
  | 'chevron-right'
  | 'curve';

type Props = {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
};

export function Icon({ name, size = 22, color, strokeWidth = 2 }: Props) {
  const s = { stroke: color, strokeWidth, fill: 'none' as const, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const f = { fill: color };

  const body = (() => {
    switch (name) {
      case 'search':
        return (<><Circle cx={11} cy={11} r={7} {...s} /><Path d="M20 20l-4-4" {...s} /></>);
      case 'bell':
        return (<><Path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" {...s} /><Path d="M10 21h4" {...s} /></>);
      case 'home':
        return <Path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" {...s} />;
      case 'compass':
        return (<><Circle cx={12} cy={12} r={9} {...s} /><Path d="M15.5 8.5l-2 5-5 2 2-5z" {...s} /></>);
      case 'rides':
        return (<><Circle cx={6} cy={18} r={2} {...s} /><Circle cx={18} cy={6} r={2} {...s} /><Path d="M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7" {...s} /></>);
      case 'user':
        return (<><Circle cx={12} cy={8} r={4} {...s} /><Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" {...s} /></>);
      case 'more':
        return (<><Circle cx={5} cy={12} r={1.8} {...f} /><Circle cx={12} cy={12} r={1.8} {...f} /><Circle cx={19} cy={12} r={1.8} {...f} /></>);
      case 'heart':
        return <Path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" {...f} />;
      case 'heart-outline':
        return <Path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" {...s} />;
      case 'comment':
        return <Path d="M4 5h16v11H9l-5 4z" {...s} />;
      case 'bookmark':
        return <Path d="M6 3h12v18l-6-4-6 4z" {...s} />;
      case 'bookmark-filled':
        return <Path d="M6 3h12v18l-6-4-6 4z" {...s} fill={color} />;
      case 'back':
        return <Path d="M15 5l-7 7 7 7" {...s} />;
      case 'close':
        return <Path d="M6 6l12 12M18 6L6 18" {...s} />;
      case 'edit':
        return <Path d="M4 20h4L19 9l-4-4L4 16z" {...s} />;
      case 'share':
        return <Path d="M12 3v13M7 8l5-5 5 5M5 14v6h14v-6" {...s} />;
      case 'check':
        return <Path d="M5 12l5 5 9-10" {...s} />;
      case 'sliders':
        return (<><Path d="M4 7h10M18 7h2M4 17h4M12 17h8" {...s} /><Circle cx={16} cy={7} r={2} {...s} /><Circle cx={10} cy={17} r={2} {...s} /></>);
      case 'lock':
        return (<><Rect x={5} y={11} width={14} height={10} rx={2} {...s} /><Path d="M8 11V8a4 4 0 0 1 8 0v3" {...s} /></>);
      case 'unlock':
        return (<><Rect x={5} y={11} width={14} height={10} rx={2} {...s} /><Path d="M8 11V8a4 4 0 0 1 7.5-2" {...s} /></>);
      case 'pause':
        return (<><Rect x={6} y={5} width={4} height={14} rx={1} {...f} /><Rect x={14} y={5} width={4} height={14} rx={1} {...f} /></>);
      case 'play':
        return <Path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5z" {...f} />;
      case 'stop':
        return <Rect x={5} y={5} width={14} height={14} rx={2} {...f} />;
      case 'signal':
        return <Path d="M5 18v-2M9 18v-5M13 18V9M17 18V5" {...s} />;
      case 'turn-right':
        return <Path d="M7 20V10a4 4 0 0 1 4-4h8M15 2l4 4-4 4" {...s} />;
      case 'sun':
        return (<><Circle cx={12} cy={12} r={4} {...s} /><Path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" {...s} /></>);
      case 'moon':
        return <Path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" {...s} />;
      case 'bike':
        return (<><Circle cx={5.25} cy={15.75} r={3.75} {...s} /><Circle cx={18.75} cy={15.75} r={3.75} {...s} /><Path d="M5.25 15.75l4.5-6h4.5l4.5 6M9.75 9.75l-1.5-3H6M14.25 9.75l1.5-3H18" {...s} /></>);
      case 'chevron-right':
        return <Path d="M9 5l7 7-7 7" {...s} />;
      case 'curve':
        return <Path d="M4 19c3 0 3-5 6-5s2 5 5 5 2-14 5-14" {...s} />;
    }
  })();

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {body}
    </Svg>
  );
}
