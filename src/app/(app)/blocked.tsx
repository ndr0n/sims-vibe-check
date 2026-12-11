import { useQuery, useQueryClient } from '@tanstack/react-query';

import { errorMessage } from '@/backend/errors';
import { UserRow } from '@/components/UserRow';
import { Banner, Button, Card, EmptyState, Loading, Screen } from '@/components/ui';
import { useAction } from '@/lib/useAction';
import { useAuth } from '@/state/AuthProvider';
import { queryKeys } from '@/state/queryClient';

export default function BlockedScreen() {
  const { backend } = useAuth();
  const queryClient = useQueryClient();
  const blocked = useQuery({ queryKey: queryKeys.blocked, queryFn: () => backend.listBlocked() });
  const { busy, run } = useAction();

  if (blocked.isPending) return <Loading />;

  const unblock = (id: string) =>
    run(id, async () => {
      await backend.unblockUser(id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.blocked });
    });

  const list = blocked.data ?? [];

  return (
    <Screen edges={['left', 'right']} testID="screen-blocked">
      {blocked.isError ? <Banner tone="danger" text={errorMessage(blocked.error)} /> : null}
      {list.length === 0 ? (
        <EmptyState
          icon="shield-off-outline"
          title="Nobody blocked"
          message="People you block can't find you, see your needs, or send you requests."
        />
      ) : (
        list.map((person) => (
          <Card key={person.id}>
            <UserRow user={person}>
              <Button
                title="Unblock"
                small
                variant="secondary"
                onPress={() => void unblock(person.id)}
                loading={busy === person.id}
                disabled={busy !== null}
                testID={`button-unblock-${person.username}`}
              />
            </UserRow>
          </Card>
        ))
      )}
    </Screen>
  );
}
