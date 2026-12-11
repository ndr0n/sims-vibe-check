import { useRouter } from 'expo-router';

import { Button, EmptyState, Screen } from '@/components/ui';

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <EmptyState icon="link-variant" title="Nothing here" message="That page doesn't exist.">
        <Button title="Go home" testID="button-go-home" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </EmptyState>
    </Screen>
  );
}
