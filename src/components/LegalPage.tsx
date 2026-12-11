import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '../theme/theme';
import { AppText, Screen } from './ui';

/** Layout for the privacy policy, terms and deletion pages (in the app and on the website). */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <View style={styles.header}>
        <AppText variant="title">{title}</AppText>
        <AppText variant="caption">Last updated: {updated}</AppText>
      </View>
      {children}
    </Screen>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

export function Paragraph({ children }: { children: ReactNode }) {
  return <AppText>{children}</AppText>;
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <View style={styles.bullets}>
      {items.map((item, index) => (
        <View key={index} style={styles.bullet}>
          <AppText muted>•</AppText>
          <AppText style={styles.bulletText}>{item}</AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  section: { gap: spacing.sm },
  bullets: { gap: spacing.xs },
  bullet: { flexDirection: 'row', gap: spacing.sm },
  bulletText: { flex: 1 },
});
