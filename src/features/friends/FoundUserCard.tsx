import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { FoundUser, Relation } from '../../backend/types';
import { UserRow } from '../../components/UserRow';
import { AppText, Button, Card } from '../../components/ui';
import { success } from '../../lib/haptics';
import { useAction } from '../../lib/useAction';
import { useAuth } from '../../state/AuthProvider';
import { queryKeys } from '../../state/queryClient';
import { SafetyActions } from '../safety/SafetyActions';

const RELATION_TEXT: Record<Exclude<Relation, 'none' | 'request_received'>, string> = {
  self: "That's you!",
  friend: "You're already friends.",
  request_sent: 'Request sent. They need to accept it.',
  blocked: "You've blocked this person. Unblock them in Profile → Blocked people first.",
};

/** A person found by username, code or invite link, with the right next step. */
export function FoundUserCard({ user }: { user: FoundUser }) {
  const { backend } = useAuth();
  const queryClient = useQueryClient();
  const { busy, run } = useAction();
  const [relation, setRelation] = useState<Relation>(user.relation);

  const add = () =>
    run('add', async () => {
      const result = await backend.sendFriendRequest(user.id);
      setRelation(result === 'requested' ? 'request_sent' : 'friend');
      success();
      void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
      void queryClient.invalidateQueries({ queryKey: queryKeys.requests });
    });

  return (
    <Card>
      <UserRow user={user} />
      {relation === 'none' ? (
        <Button title="Send friend request" icon="account-plus" onPress={add} loading={busy === 'add'} testID="button-send-request" />
      ) : relation === 'request_received' ? (
        <Button title="Accept their request" icon="account-check" onPress={add} loading={busy === 'add'} />
      ) : (
        <AppText muted testID="found-user-status">
          {RELATION_TEXT[relation]}
        </AppText>
      )}
      {relation !== 'self' && relation !== 'blocked' ? (
        <SafetyActions user={user} onBlocked={() => setRelation('blocked')} />
      ) : null}
    </Card>
  );
}
