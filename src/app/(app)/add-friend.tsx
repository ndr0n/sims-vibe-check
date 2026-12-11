import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { errorMessage } from '@/backend/errors';
import type { FoundUser } from '@/backend/types';
import { AppText, Banner, Button, Card, Screen, TextField } from '@/components/ui';
import { FoundUserCard } from '@/features/friends/FoundUserCard';
import { formatFriendCode } from '@/features/profile/avatars';
import { notify } from '@/lib/confirm';
import { inviteMessage, shareInvite } from '@/lib/links';
import { useAuth, useMyProfile } from '@/state/AuthProvider';
import { spacing } from '@/theme/theme';

type Search =
  | { state: 'idle' }
  | { state: 'searching' }
  | { state: 'found'; user: FoundUser }
  | { state: 'none' }
  | { state: 'error'; text: string };

export default function AddFriendScreen() {
  const { backend } = useAuth();
  const profile = useMyProfile();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<Search>({ state: 'idle' });

  const find = async () => {
    const cleaned = query.trim();
    if (!cleaned) return;
    setSearch({ state: 'searching' });
    try {
      const user = await backend.findUser(cleaned);
      setSearch(user ? { state: 'found', user } : { state: 'none' });
    } catch (error) {
      setSearch({ state: 'error', text: errorMessage(error) });
    }
  };

  const share = async () => {
    const shared = await shareInvite(profile.friendCode);
    if (!shared) {
      await Clipboard.setStringAsync(inviteMessage(profile.friendCode));
      notify('Invite copied', 'Paste it into a message to your friend.');
    }
  };

  return (
    <Screen edges={['left', 'right']} testID="screen-add-friend">
      <Card>
        <TextField
          label="Username or friend code"
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            if (search.state !== 'idle') setSearch({ state: 'idle' });
          }}
          placeholder="@username or ABCD-2345"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          onSubmitEditing={() => void find()}
          hint="Type it exactly. There's no browsing, so people can only find you if you share yours."
          testID="field-find-user"
        />
        <Button
          title="Find"
          icon="magnify"
          onPress={() => void find()}
          loading={search.state === 'searching'}
          disabled={query.trim().length === 0}
          testID="button-find-user"
        />
      </Card>

      {search.state === 'found' ? <FoundUserCard key={search.user.id} user={search.user} /> : null}
      {search.state === 'none' ? (
        <Banner text="Nobody found with that username or code. Check the spelling and try again." />
      ) : null}
      {search.state === 'error' ? <Banner tone="danger" text={search.text} /> : null}

      <View style={styles.or}>
        <AppText variant="caption" center>
          or let them add you
        </AppText>
      </View>

      <Card>
        <AppText variant="label">Your friend code: {formatFriendCode(profile.friendCode)}</AppText>
        <AppText variant="caption">Send your invite link. When they open it, they can send you a request.</AppText>
        <Button title="Share my invite link" icon="share-variant" variant="secondary" onPress={() => void share()} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  or: { paddingVertical: spacing.xs },
});
