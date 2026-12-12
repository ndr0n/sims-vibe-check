import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { NeedTile } from '@/components/NeedTile';
import { PortraitPanel } from '@/components/PortraitPanel';
import { AppText, Button, Card, EmptyState, Loading, Screen } from '@/components/ui';
import { NEEDS } from '@/features/needs/needs';
import { SafetyActions } from '@/features/safety/SafetyActions';
import { confirm } from '@/lib/confirm';
import { returnToTab } from '@/lib/navigation';
import { timeAgo } from '@/lib/time';
import { useAction } from '@/lib/useAction';
import { useNow } from '@/lib/useNow';
import { useAuth } from '@/state/AuthProvider';
import { useFriends } from '@/state/LiveProvider';
import { queryKeys } from '@/state/queryClient';
import { alpha } from '@/theme/color';
import { fonts, spacing } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

/** One friend's needs, live and read-only. Opened as /friend?id=… */
export default function FriendScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { backend } = useAuth();
  const queryClient = useQueryClient();
  const friends = useFriends();
  const now = useNow();
  const { busy, run } = useAction();

  if (friends.isPending) return <Loading />;

  const friend = friends.data?.find((entry) => entry.id === id);
  if (!friend) {
    return (
      <Screen edges={['left', 'right']}>
        <EmptyState
          icon="account-remove-outline"
          title="Not in your friends"
          message="This person is no longer in your friends list.">
          <Button title="Back to friends" onPress={() => returnToTab(router, '/friends')} />
        </EmptyState>
      </Screen>
    );
  }

  const leave = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
    returnToTab(router, '/friends');
  };

  const remove = async () => {
    const yes = await confirm({
      title: `Remove ${friend.displayName}?`,
      message: "You'll stop seeing each other's needs. You can add each other again later.",
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!yes) return;
    if (await run('remove', () => backend.removeFriend(friend.id))) leave();
  };

  return (
    <Screen edges={['left', 'right']} testID="screen-friend">
      <PortraitPanel
        emoji={friend.avatarEmoji}
        color={friend.avatarColor}
        levels={friend.needs.levels}
        title={friend.displayName}
        subtitle={`@${friend.username}`}
      />

      {/* Read-only, so the meters can be small: all eight fit on screen at once. */}
      <Card
        title="Needs"
        titleIcon="heart-pulse"
        titleAside={
          <AppText
            variant="caption"
            color={alpha(theme.onChrome, 0.92)}
            style={styles.plateNote}
            numberOfLines={1}
            testID="friend-updated">
            Updated {timeAgo(friend.needs.updatedAt, now)}
          </AppText>
        }
        style={styles.needs}>
        {NEEDS.map((need) => (
          <NeedTile key={need.key} need={need} level={friend.needs.levels[need.key]} />
        ))}
      </Card>

      <View style={styles.actions}>
        <Button
          title="Remove friend"
          variant="secondary"
          icon="account-remove-outline"
          onPress={() => void remove()}
          loading={busy === 'remove'}
          disabled={busy !== null}
          testID="button-remove-friend"
        />
        <SafetyActions user={friend} onBlocked={leave} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  plateNote: { fontFamily: fonts.bold },
  needs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.lg },
  actions: { gap: spacing.sm },
});
