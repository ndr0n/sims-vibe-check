import { Link } from 'expo-router';

import { Bullets, LegalPage, LegalSection, Paragraph } from '@/components/LegalPage';
import { APP_NAME, DEVELOPER_NAME, MINIMUM_AGE, SUPPORT_EMAIL } from '@/lib/config';
import { useTheme } from '@/theme/useTheme';

/**
 * DRAFT. Review this with someone qualified before publishing, and fill in
 * EXPO_PUBLIC_DEVELOPER_NAME and EXPO_PUBLIC_SUPPORT_EMAIL (see docs/SETUP.md).
 * If you change what the app collects, change this page and the store
 * data-safety forms to match.
 */
export default function PrivacyPolicy() {
  const theme = useTheme();
  return (
    <LegalPage title="Privacy policy" updated="13 December 2026">
      <Paragraph>
        {APP_NAME} is run by {DEVELOPER_NAME} (&quot;we&quot;). This page explains what the app collects, why, and
        what you can do about it. Questions: {SUPPORT_EMAIL}.
      </Paragraph>

      <LegalSection title="What we collect">
        <Bullets
          items={[
            'Account details from the way you sign in: your email address and an account identifier from Apple or Google. If you use Sign in with Apple and hide your email, we only get the relay address Apple creates.',
            'Your profile: the username, display name, emoji and colour you choose, and a friend code we generate.',
            'Your needs: the eight levels you set, and when you last changed them.',
            'Your connections: friend requests, friends, and people you have blocked.',
            'Reports you send about other people, including any details you type.',
            'Technical data our hosting provider needs to run the service, such as IP address and request logs.',
          ]}
        />
        <Paragraph>
          We ask for your date of birth once to check you are old enough. It is checked on your device and is not
          saved or sent to us. We keep only the date you confirmed you meet the age requirement.
        </Paragraph>
        <Paragraph>
          We do not collect your contacts, location or photos. The app has no third-party analytics.
        </Paragraph>
      </LegalSection>

      <LegalSection title="Ads">
        <Paragraph>
          The phone apps show a banner ad from Google AdMob. To show it, Google receives your device&apos;s
          advertising identifier, your IP address and basic information about your device and the app. Google may
          use this to show you ads that match your interests, and to measure and prevent fraud. We never share your
          needs, friends, profile or email address with Google or any advertiser.
        </Paragraph>
        <Paragraph>
          Where the law requires it (for example in the European Economic Area and the United Kingdom), the app asks
          for your consent before showing ads, and you can change your choice at any time in Profile → Privacy
          choices for ads. On iPhone, the app asks before it lets ads use your advertising identifier. You can also
          reset or limit your advertising identifier in your phone&apos;s settings. See{' '}
          <Link href="https://policies.google.com/technologies/ads" style={{ color: theme.primary }}>
            how Google uses data for ads
          </Link>
          .
        </Paragraph>
        <Paragraph>This website shows no ads.</Paragraph>
      </LegalSection>

      <LegalSection title="Who can see what">
        <Bullets
          items={[
            'Your needs are visible only to you and to people you have accepted as friends. Removing or blocking someone stops this immediately.',
            'Your username, display name and avatar are shown to your friends, to people you exchange friend requests with, and to anyone who looks you up by your exact username or friend code.',
            'Your email address is never shown to other people.',
          ]}
        />
      </LegalSection>

      <LegalSection title="Why we use it">
        <Bullets
          items={[
            'To provide the app: signing you in, saving your needs, and showing them to your friends (performance of our agreement with you).',
            'To keep the service safe: filtering names, handling reports and blocks, and preventing abuse (our legitimate interest in a safe service).',
            'To meet legal obligations where they apply.',
          ]}
        />
        <Paragraph>
          We do not sell your data. The only data used for advertising is what Google collects to show the banner
          ad, described under &quot;Ads&quot; above.
        </Paragraph>
      </LegalSection>

      <LegalSection title="Who processes it for us">
        <Bullets
          items={[
            'Supabase (database, sign-in and live updates) stores the data listed above on our behalf.',
            'Apple and Google handle sign-in when you choose them. They learn that you signed in to this app.',
            'Google AdMob shows the banner ad in the phone apps and receives the data described under "Ads".',
            'Expo hosts this website.',
          ]}
        />
        <Paragraph>
          These providers may process data outside your country. Where required, transfers rely on the safeguards
          those providers offer, such as standard contractual clauses.
        </Paragraph>
      </LegalSection>

      <LegalSection title="How long we keep it">
        <Paragraph>
          We keep your data while you have an account. When you delete your account, your profile, needs, friends,
          requests, blocks and sign-in are deleted straight away. Reports of abuse are kept for up to one year so we
          can deal with repeat problems; a report keeps the username and display name of the reported person as
          they were at the time, but is no longer connected to an account once that account is deleted. Hosting
          backups and logs expire on our provider&apos;s normal schedule.
        </Paragraph>
      </LegalSection>

      <LegalSection title="Your choices and rights">
        <Bullets
          items={[
            'Change your profile at any time in the app.',
            <>
              Delete your account and data in the app (Profile → Delete account), or see{' '}
              <Link href="/legal/delete-account" style={{ color: theme.primary }}>
                how to delete your account
              </Link>
              .
            </>,
            'Depending on where you live, you may have the right to access, correct, delete, restrict or export your data, to object to how it is used, and to complain to your data protection authority. Email us to use these rights.',
          ]}
        />
      </LegalSection>

      <LegalSection title="Children">
        <Paragraph>
          {APP_NAME} is not for children under {MINIMUM_AGE}, or under the age at which you can agree to data
          processing by yourself in your country if that is higher. If you believe a child has created an account,
          email us and we will delete it.
        </Paragraph>
      </LegalSection>

      <LegalSection title="Changes">
        <Paragraph>
          If we change this policy we will update the date above, and tell you in the app if the change is
          significant.
        </Paragraph>
      </LegalSection>

      <LegalSection title="Contact">
        <Paragraph>
          {DEVELOPER_NAME} · {SUPPORT_EMAIL}
        </Paragraph>
      </LegalSection>
    </LegalPage>
  );
}
