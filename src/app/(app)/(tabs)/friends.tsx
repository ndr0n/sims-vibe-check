import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Friend, FriendRequest } from '@/backend/types';
import { MiniBars } from '@/components/MiniBars';
import { UserRow } from '@/components/UserRow';
import { VibeBadge } from '@/components/VibeBadge';
import { AppText, Banner, Button, Card, EmptyState, IconButton, Loading, Screen, SectionTitle } from '@/components/ui';
import { errorMessage } from '@/backend/errors';
import { vibeOf } from '@/features/needs/vibe';
import { SafetyActions } from '@/features/safety/SafetyActions';
import { shareInvite } from '@/lib/links';
import { timeAgo } from '@/lib/time';
import { useAction } from '@/lib/useAction';
import { useNow } from '@/lib/useNow';
import { useAuth, useMyProfile } from '@/state/AuthProvider';
import { useFriendRequests, useFriends } from '@/state/LiveProvider';
import { queryKeys } from '@/state/queryClient';
import { spacing } from '@/theme/theme';

function FriendCard({ friend, now, onOpen }: { friend: Friend; now: number; onOpen: () => void }) {
  const vibe = vibeOf(friend.needs.levels);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${friend.displayName}, ${vibe.label}`}
      onPress={onOpen}
      testID={`friend-card-${friend.username}`}
      style={({ pressed }) => pressed && styles.pressed}>
      <Card>
        <UserRow user={friend} levels={friend.needs.levels}>
          <View style={styles.vibe}>
            <VibeBadge vibe={vibe} />
            <AppText variant="caption" numberOfLines={1}>
              {timeAgo(friend.needs.updatedAt, now)}
            </AppText>
          </View>
        </UserRow>
        <MiniBars levels={friend.needs.levels} />
      </Card>
    </Pressable>
  );
}

export default function FriendsScreen() {
  const router = useRouter();
  const { backend } = useAuth();
  const profile = useMyProfile();
  const queryClient = useQueryClient();
  const friends = useFriends();
  const requests = useFriendRequests();
  const now = useNow();
  const { busy, run } = useAction();

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
    void queryClient.invalidateQueries({ queryKey: queryKeys.requests });
  };

  const respond = (request: FriendRequest, accept: boolean) =>
    run(`${accept ? 'accept' : 'decline'}-${request.id}`, async () => {
      await backend.respondToFriendRequest(request.id, accept);
      refresh();
    });

  const cancel = (request: FriendRequest) =>
    run(`cancel-${request.id}`, async () => {
      await backend.cancelFriendRequest(request.id);
      refresh();
    });

  const incoming = requests.data?.filter((request) => request.direction === 'incoming') ?? [];
  const outgoing = requests.data?.filter((request) => request.direction === 'outgoing') ?? [];
  const list = friends.data ?? [];

  if (friends.isPending) return <Loading />;

  return (
    <Screen testID="screen-friends">
      <View style={styles.header}>
        <AppText variant="title" style={styles.title}>
          Friends
        </AppText>
        <IconButton
          icon="account-plus"
          label="Add a friend"
          onPress={() => router.push('/add-friend')}
          testID="button-add-friend"
        />
      </View>

      {friends.isError ? <Banner tone="danger" text={errorMessage(friends.error)} /> : null}

      {incoming.length > 0 ? (
        <>
          <SectionTitle>Friend requests</SectionTitle>
          {incoming.map((request) => (
            <Card key={request.id}>
              <UserRow user={request.user} detail={timeAgo(request.createdAt, now)} />
              <View style={styles.requestActions}>
                <Button
                  title="Accept"
                  small
                  onPress={() => respond(request, true)}
                  loading={busy === `accept-${request.id}`}
                  disabled={busy !== null}
                  style={styles.grow}
                  testID={`button-accept-${request.user.username}`}
                />
                <Button
                  title="Decline"
                  small
                  variant="secondary"
                  onPress={() => respond(request, false)}
                  loading={busy === `decline-${request.id}`}
                  disabled={busy !== null}
                  style={styles.grow}
                />
              </View>
              <SafetyActions user={request.user} onBlocked={refresh} />
            </Card>
          ))}
        </>
      ) : null}

      {outgoing.length > 0 ? (
        <>
          <SectionTitle>Waiting for an answer</SectionTitle>
          {outgoing.map((request) => (
            <Card key={request.id}>
              <UserRow user={request.user} detail="request sent">
                <Button
                  title="Cancel"
                  small
                  variant="secondary"
                  onPress={() => cancel(request)}
                  loading={busy === `cancel-${request.id}`}
                  disabled={busy !== null}
                />
              </UserRow>
            </Card>
          ))}
        </>
      ) : null}

      {list.length === 0 ? (
        <EmptyState
          icon="account-heart"
          title="No friends here yet"
          message="Add someone by username or friend code, or send them your invite link.">
          <Button title="Add a friend" icon="account-plus" onPress={() => router.push('/add-friend')} />
          <Button
            title="Share my invite link"
            icon="share-variant"
            variant="secondary"
            onPress={() => void shareInvite(profile.friendCode)}
          />
        </EmptyState>
      ) : (
        <>
          {incoming.length + outgoing.length > 0 ? <SectionTitle>Friends</SectionTitle> : null}
          {list.map((friend) => (
            <FriendCard
              key={friend.id}
              friend={friend}
              now={now}
              onOpen={() => router.push({ pathname: '/friend', params: { id: friend.id } })}
            />
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  requestActions: { flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1 },
  vibe: { alignItems: 'flex-end', gap: 2 },
  // A pressed card sinks towards its lower edge, like the buttons do.
  pressed: { opacity: 0.85, transform: [{ translateY: 2 }] },
});
