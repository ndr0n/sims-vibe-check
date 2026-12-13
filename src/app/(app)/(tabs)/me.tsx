import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { QrCode } from '@/components/QrCode';
import { AppText, Banner, Button, Card, Divider, ListRow, Screen } from '@/components/ui';
import { privacyChoicesRequired, showPrivacyChoices } from '@/features/ads/ads';
import { formatFriendCode } from '@/features/profile/avatars';
import { APP_NAME, APP_VERSION, IS_DEMO, SUPPORT_EMAIL } from '@/lib/config';
import { confirm, notify } from '@/lib/confirm';
import { inviteMessage, inviteUrl, shareInvite } from '@/lib/links';
import { useAuth, useMyProfile } from '@/state/AuthProvider';
import { spacing } from '@/theme/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const { signOut } = useAuth();
  const profile = useMyProfile();
  const [showQr, setShowQr] = useState(false);
  const [copied, setCopied] = useState(false);
  // People in Europe, the UK and similar places get a way to change their ad choices.
  const [adChoices, setAdChoices] = useState(false);
  useEffect(() => {
    let active = true;
    void privacyChoicesRequired().then((required) => {
      if (active) setAdChoices(required);
    });
    return () => {
      active = false;
    };
  }, []);

  const copyCode = async () => {
    await Clipboard.setStringAsync(formatFriendCode(profile.friendCode));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    const shared = await shareInvite(profile.friendCode);
    if (!shared) {
      // No share sheet here (some browsers): copy the message instead.
      await Clipboard.setStringAsync(inviteMessage(profile.friendCode));
      notify('Invite copied', 'Paste it into a message to your friend.');
    }
  };

  const askSignOut = async () => {
    const yes = await confirm({ title: 'Sign out?', confirmLabel: 'Sign out' });
    if (yes) await signOut();
  };

  return (
    <Screen testID="screen-profile">
      <AppText variant="title">Profile</AppText>

      {IS_DEMO ? <Banner text="Demo mode: sample friends, nothing is saved or shared." /> : null}

      <Card>
        <View style={styles.profileRow}>
          <Avatar emoji={profile.avatarEmoji} color={profile.avatarColor} size={64} />
          <View style={styles.names}>
            <AppText variant="heading" numberOfLines={1}>
              {profile.displayName}
            </AppText>
            <AppText muted numberOfLines={1}>
              @{profile.username}
            </AppText>
          </View>
          <Button
            title="Edit"
            small
            variant="secondary"
            icon="pencil-outline"
            onPress={() => router.push('/edit-profile')}
            testID="button-edit-profile"
          />
        </View>
      </Card>

      <Card title="Your friend code" titleIcon="account-plus">
        <AppText variant="title" style={styles.code} selectable testID="friend-code">
          {formatFriendCode(profile.friendCode)}
        </AppText>
        <AppText variant="caption">
          Friends can add you with this code, your username, or your invite link. You approve every request.
        </AppText>
        <View style={styles.codeActions}>
          <Button
            title={copied ? 'Copied' : 'Copy code'}
            small
            variant="secondary"
            icon={copied ? 'check' : 'content-copy'}
            onPress={() => void copyCode()}
            style={styles.grow}
          />
          <Button
            title="Share invite"
            small
            icon="share-variant"
            onPress={() => void share()}
            style={styles.grow}
            testID="button-share-invite"
          />
        </View>
        <Button
          title={showQr ? 'Hide QR code' : 'Show QR code'}
          small
          variant="ghost"
          icon="qrcode"
          onPress={() => setShowQr((value) => !value)}
          testID="button-toggle-qr"
        />
        {showQr ? (
          <View style={styles.qr}>
            <QrCode value={inviteUrl(profile.friendCode)} />
            <AppText variant="caption" center>
              A friend can scan this with their phone camera.
            </AppText>
          </View>
        ) : null}
      </Card>

      <Card style={styles.list}>
        <ListRow
          icon="account-cancel-outline"
          title="Blocked people"
          onPress={() => router.push('/blocked')}
          testID="button-blocked-people"
        />
        <Divider />
        <ListRow icon="lock-outline" title="Privacy policy" onPress={() => router.push('/legal/privacy')} />
        <Divider />
        {adChoices ? (
          <>
            <ListRow icon="tune-variant" title="Privacy choices for ads" onPress={() => void showPrivacyChoices()} />
            <Divider />
          </>
        ) : null}
        <ListRow icon="file-document-outline" title="Terms of use" onPress={() => router.push('/legal/terms')} />
        <Divider />
        <ListRow
          icon="email-outline"
          title="Contact support"
          onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(APP_NAME)}`)}
        />
      </Card>

      <Card style={styles.list}>
        <ListRow icon="logout" title="Sign out" onPress={() => void askSignOut()} testID="button-sign-out" />
        <Divider />
        <ListRow
          icon="trash-can-outline"
          title="Delete account"
          danger
          onPress={() => router.push('/delete-account')}
          testID="button-delete-account"
        />
      </Card>

      <AppText variant="caption" center>
        {APP_NAME} {APP_VERSION}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  names: { flex: 1, minWidth: 0 },
  code: { letterSpacing: 2 },
  codeActions: { flexDirection: 'row', gap: spacing.sm },
  grow: { flex: 1 },
  qr: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm },
  list: { gap: 0, paddingVertical: spacing.xs },
});
