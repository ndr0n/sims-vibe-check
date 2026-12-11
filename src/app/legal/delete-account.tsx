import * as Linking from 'expo-linking';

import { Bullets, LegalPage, LegalSection, Paragraph } from '@/components/LegalPage';
import { Button } from '@/components/ui';
import { APP_NAME, DEVELOPER_NAME, SUPPORT_EMAIL } from '@/lib/config';

/**
 * The public "how to delete your account" page. Google Play asks for its web
 * address in the Data safety form, so it must work without signing in.
 */
export default function DeleteAccountInfo() {
  const subject = encodeURIComponent(`Delete my ${APP_NAME} account`);
  const body = encodeURIComponent(
    `Please delete my ${APP_NAME} account and all its data.\n\nMy username: @\nThe email or sign-in method I used: `,
  );
  return (
    <LegalPage title={`Delete your ${APP_NAME} account`} updated="11 December 2026">
      <Paragraph>
        {APP_NAME} is run by {DEVELOPER_NAME}. You can delete your account and its data at any time, in either of
        these ways.
      </Paragraph>

      <LegalSection title="In the app (immediate)">
        <Bullets
          items={[
            `Open ${APP_NAME} and sign in.`,
            'Go to the Profile tab.',
            'Tap Delete account, then confirm.',
          ]}
        />
      </LegalSection>

      <LegalSection title="Without the app">
        <Paragraph>
          Email {SUPPORT_EMAIL} from the address you signed up with, and tell us your username. We delete the account
          within 30 days and reply to confirm.
        </Paragraph>
        <Button
          title="Email a deletion request"
          icon="email-outline"
          variant="secondary"
          onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`)}
        />
      </LegalSection>

      <LegalSection title="What is deleted">
        <Bullets
          items={[
            'Your profile: username, display name and avatar',
            'Your needs levels',
            'Your friends, friend requests and block list',
            'Your sign-in record for this app, including your email address',
          ]}
        />
      </LegalSection>

      <LegalSection title="What is kept">
        <Paragraph>
          Reports of abuse are kept for up to one year. A report about you keeps the username and display name you had
          when it was made, but is no longer connected to an account. Backups and server logs held by our hosting
          provider expire on their normal schedule (up to 30 days).
        </Paragraph>
      </LegalSection>
    </LegalPage>
  );
}
