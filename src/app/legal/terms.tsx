import { Bullets, LegalPage, LegalSection, Paragraph } from '@/components/LegalPage';
import { APP_NAME, DEVELOPER_NAME, MINIMUM_AGE, SUPPORT_EMAIL } from '@/lib/config';

/**
 * DRAFT. Review this with someone qualified before publishing (in particular
 * the liability and governing-law parts, which depend on where you live).
 */
export default function TermsOfUse() {
  return (
    <LegalPage title="Terms of use" updated="11 December 2026">
      <Paragraph>
        These terms are an agreement between you and {DEVELOPER_NAME} (&quot;we&quot;) for using {APP_NAME}. By
        creating an account you accept them.
      </Paragraph>

      <LegalSection title="Who can use the app">
        <Paragraph>
          You must be at least {MINIMUM_AGE} years old, or older if your country requires it to agree to these terms
          by yourself. One account per person. Keep your sign-in secure; you are responsible for what happens in your
          account.
        </Paragraph>
      </LegalSection>

      <LegalSection title="What the app is">
        <Paragraph>
          {APP_NAME} lets you set a few personal &quot;needs&quot; levels and share them with friends you approve. It
          is for fun and for keeping in touch. It is not a medical, mental-health or emergency service, and nobody
          monitors the levels people set. If you or someone you know is in danger, contact your local emergency
          services.
        </Paragraph>
      </LegalSection>

      <LegalSection title="Rules">
        <Paragraph>There is no tolerance for objectionable content or abusive behaviour. You agree not to:</Paragraph>
        <Bullets
          items={[
            'use a username or display name that is hateful, sexual, threatening, or otherwise offensive;',
            'pretend to be another person or organisation;',
            'harass, bully or spam other people, including with repeated friend requests;',
            'try to access other people’s data, or interfere with or overload the service;',
            'use the app for anything illegal.',
          ]}
        />
        <Paragraph>
          You can block and report anyone from their profile. We review reports within 24 hours, and we may change
          offending names, suspend or delete accounts that break these rules, with or without notice.
        </Paragraph>
      </LegalSection>

      <LegalSection title="Your content">
        <Paragraph>
          You keep the rights to what you enter (your names and levels). You give us permission to store it and show
          it to the people the app is designed to show it to, for as long as you have an account.
        </Paragraph>
      </LegalSection>

      <LegalSection title="Ending your account">
        <Paragraph>
          You can delete your account at any time in the app (Profile → Delete account). We may suspend or end
          accounts that break these terms.
        </Paragraph>
      </LegalSection>

      <LegalSection title="The service is provided as it is">
        <Paragraph>
          We try to keep {APP_NAME} working, but we do not promise it will always be available, error-free, or that
          live updates will always arrive. To the extent the law allows, we are not liable for indirect or
          consequential losses from using the app. Nothing in these terms limits rights you have under consumer law
          that cannot be limited.
        </Paragraph>
      </LegalSection>

      <LegalSection title="Changes">
        <Paragraph>
          We may update these terms. If a change is significant we will tell you in the app. Continuing to use the
          app after a change means you accept the new terms.
        </Paragraph>
      </LegalSection>

      <LegalSection title="Apple and Google">
        <Paragraph>
          These terms are between you and us, not Apple or Google. They are not responsible for the app or its
          content, and their own store terms also apply to your use of the app.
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
