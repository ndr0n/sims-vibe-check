import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { NeedRow } from '@/components/NeedRow';
import { VibeBadge } from '@/components/VibeBadge';
import { AppText, Button, Card, EmptyState, Loading, Screen } from '@/components/ui';
import { NEEDS } from '@/features/needs/needs';
import { vibeOf } from '@/features/needs/vibe';
import { confirm } from '@/lib/confirm';
import { timeAgo } from '@/lib/time';
import { useAction } from '@/lib/useAction';
import { useNow } from '@/lib/useNow';
import { useAuth } from '@/state/AuthProvider';
import { useFriends } from '@/state/LiveProvider';
import { queryKeys } from '@/state/queryClient';
import { spacing } from '@/theme/theme';

/** One friend's needs, live and read-only. Opened as /friend?id=… */
export default function FriendScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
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
          <Button title="Back to friends" onPress={() => router.replace('/friends')} />
        </EmptyState>
      </Screen>
    );
  }

  const vibe = vibeOf(friend.needs.levels);

  const leave = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
    router.replace('/friends');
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

  const block = async () => {
    const yes = await confirm({
      title: `Block ${friend.displayName}?`,
      message: "They'll be removed from your friends and won't be able to find you or send you requests. They aren't told.",
      confirmLabel: 'Block',
      destructive: true,
    });
    if (!yes) return;
    if (await run('block', () => backend.blockUser(friend.id))) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.blocked });
      leave();
    }
  };

  return (
    <Screen edges={['left', 'right']} testID="screen-friend">
      <Stack.Screen options={{ title: friend.displayName }} />

      <View style={styles.header}>
        <Avatar emoji={friend.avatarEmoji} color={friend.avatarColor} size={84} />
        <AppText variant="title" center numberOfLines={1}>
          {friend.displayName}
        </AppText>
        <AppText muted center>
          @{friend.username}
        </AppText>
        <View style={styles.badge}>
          <VibeBadge vibe={vibe} large />
        </View>
        <AppText variant="caption" center testID="friend-updated">
          Updated {timeAgo(friend.needs.updatedAt, now)}
        </AppText>
      </View>

      <Card style={styles.needs}>
        {NEEDS.map((need) => (
          <NeedRow key={need.key} need={need} level={friend.needs.levels[need.key]} />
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
        <Button
          title="Block"
          variant="secondary"
          icon="block-helper"
          onPress={() => void block()}
          loading={busy === 'block'}
          disabled={busy !== null}
        />
        <Button
          title="Report"
          variant="ghost"
          icon="flag-outline"
          onPress={() => router.push({ pathname: '/report', params: { id: friend.id, name: friend.displayName } })}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.xs },
  badge: { marginTop: spacing.sm, alignItems: 'center' },
  needs: { gap: spacing.lg },
  actions: { gap: spacing.sm },
});
