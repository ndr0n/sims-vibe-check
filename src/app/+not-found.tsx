import { useRouter } from 'expo-router';

import { Button, EmptyState, Screen } from '@/components/ui';
import { returnToTab } from '@/lib/navigation';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <EmptyState icon="link-variant" title="Nothing here" message="That page doesn't exist.">
        <Button title="Go home" onPress={() => returnToTab(router, '/')} />
      </EmptyState>
    </Screen>
  );
}
