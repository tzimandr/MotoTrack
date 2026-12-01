import * as Haptics from 'expo-haptics';
import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Ride } from '@/data/types';
import { useTheme } from '@/theme/settings-context';
import { formatDurationLong, formatFeedDate, formatKm } from '@/utils/format';

import { Icon } from './icon';
import { RouteMap } from './route-map';
import { Txt } from './txt';
import { Avatar, Card, IconButton, Stat } from './ui';

/** A ride in the feed: rider, title, map, three stats, like / comment / save. */
export function RideCard({ ride, index = 0 }: { ride: Ride; index?: number }) {
  const { colors } = useTheme();
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <Card style={{ overflow: 'hidden' }}>
      <View style={styles.head}>
        <Avatar name={ride.rider.name} highlight={index === 0} />
        <View style={{ flex: 1 }}>
          <Txt weight={600}>{ride.rider.name}</Txt>
          <Txt size={12} color="muted">
            {formatFeedDate(ride.startedAt)} · {ride.bike}
          </Txt>
        </View>
        <IconButton icon="more" label="More options" variant="plain" />
      </View>

      <Txt display size={20} lineHeight={24} style={{ marginHorizontal: 14, marginBottom: 10 }}>
        {ride.title}
      </Txt>

      <Link href={{ pathname: '/ride/[id]', params: { id: ride.id } }} asChild>
        <Pressable accessibilityRole="link" accessibilityLabel={`Open ride: ${ride.title}`}>
          <RouteMap lines={[{ points: ride.points, ends: true }]} height={150} seed={index} />
        </Pressable>
      </Link>

      <View style={styles.stats}>
        <View style={{ flex: 1 }}>
          <Stat label="Distance" value={`${formatKm(ride.distanceKm)} km`} />
        </View>
        <View style={{ flex: 1 }}>
          <Stat label="Moving time" value={formatDurationLong(ride.movingTimeSec)} />
        </View>
        <View style={{ flex: 1 }}>
          <Stat label="Max lean" value={`${ride.maxLeanDeg}°`} />
        </View>
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Like, ${ride.likes + (liked ? 1 : 0)} likes`}
          accessibilityState={{ selected: liked }}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setLiked((v) => !v);
          }}
          style={styles.action}
        >
          <Icon name={liked ? 'heart' : 'heart-outline'} size={20} color={liked ? colors.accent : colors.muted} />
          <Txt size={13} weight={liked ? 600 : 500} color={liked ? colors.accent : colors.muted}>
            {ride.likes + (liked ? 1 : 0)}
          </Txt>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Comments, ${ride.comments}`} style={styles.action}>
          <Icon name="comment" size={20} color={colors.muted} />
          <Txt size={13} weight={500} color="muted">
            {ride.comments}
          </Txt>
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: saved }}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setSaved((v) => !v);
          }}
          style={styles.action}
        >
          <Icon name={saved ? 'bookmark-filled' : 'bookmark'} size={20} color={saved ? colors.accent : colors.muted} />
          <Txt size={13} weight={500} color={saved ? colors.accent : colors.muted}>
            {saved ? 'Saved' : 'Save route'}
          </Txt>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 6, paddingTop: 12, paddingBottom: 8 },
  stats: { flexDirection: 'row', paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, paddingBottom: 4 },
  action: { height: 44, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
});
