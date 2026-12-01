import { useLocalSearchParams } from 'expo-router';

import { RideSummary } from '@/screens/ride-summary';

export default function RideRoute() {
  const { id, saved } = useLocalSearchParams<{ id: string; saved?: string }>();
  return <RideSummary id={id} justSaved={saved === '1'} />;
}
