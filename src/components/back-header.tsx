import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { IconButton } from './ui';
import { Txt } from './txt';

/** Back chevron + small label on the left, optional pill/action on the right. */
export function BackHeader({
  label,
  center,
  right,
  backLabel = 'Back',
}: {
  label?: string;
  center?: ReactNode;
  right?: ReactNode;
  backLabel?: string;
}) {
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
        <IconButton
          icon="back"
          label={backLabel}
          variant="plain"
          iconSize={22}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        {label ? (
          <Txt size={15} color="muted">
            {label}
          </Txt>
        ) : null}
      </View>
      {center}
      <View style={{ flex: 1, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}
