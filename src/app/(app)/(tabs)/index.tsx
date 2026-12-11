import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Icon, type IconName } from '@/components/Icon';
import { NeedRow } from '@/components/NeedRow';
import { VibeBadge } from '@/components/VibeBadge';
import { AppText, Banner, Card, Loading, Screen } from '@/components/ui';
import type { InboxStatus } from '@/backend/types';
import { NEEDS, needDefinition } from '@/features/needs/needs';
import type { SaveStatus } from '@/features/needs/saveQueue';
import { vibeOf } from '@/features/needs/vibe';
import { IS_DEMO } from '@/lib/config';
import { useMyProfile } from '@/state/AuthProvider';
import { useInboxStatus, useMyNeeds } from '@/state/LiveProvider';
import { alpha } from '@/theme/color';
import { panelShadow, radius, raisedShadow, spacing, verticalGradient } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

function SyncStatus({ saveStatus, inboxStatus }: { saveStatus: SaveStatus; inboxStatus: InboxStatus }) {
  const theme = useTheme();
  let icon: IconName = 'cloud-check-outline';
  let text = 'Live — friends see your changes right away';
  let color = theme.success;
  if (saveStatus === 'error') {
    icon = 'cloud-alert';
    text = "Couldn't save — trying again";
    color = theme.danger;
  } else if (saveStatus === 'saving' || saveStatus === 'pending') {
    icon = 'cloud-sync-outline';
    text = 'Saving…';
    color = theme.textMuted;
  } else if (inboxStatus !== 'live') {
    icon = 'wifi-off';
    text = inboxStatus === 'connecting' ? 'Connecting…' : 'Offline — reconnecting';
    color = theme.warning;
  }
  return (
    <View
      style={[styles.status, { backgroundColor: theme.surface, boxShadow: raisedShadow(theme) }]}
      testID="sync-status"
      accessibilityLiveRegion="polite">
      <Icon name={icon} size={16} color={color} />
      <AppText variant="caption" color={color}>
        {text}
      </AppText>
    </View>
  );
}

export default function MyNeedsScreen() {
  const theme = useTheme();
  const profile = useMyProfile();
  const { loaded, levels, saveStatus, store } = useMyNeeds();
  const inboxStatus = useInboxStatus();

  if (!loaded) return <Loading />;

  const vibe = vibeOf(levels);
  const lowest = needDefinition(vibe.lowest);

  return (
    <Screen testID="screen-my-needs">
      {IS_DEMO ? <Banner text="Demo mode: sample friends, nothing is saved or shared." /> : null}

      <View
        style={[
          styles.hero,
          {
            backgroundColor: theme.heroBottom,
            backgroundImage: verticalGradient(theme.heroTop, theme.heroBottom),
            boxShadow: `${panelShadow(theme)}, inset 0px 2px 0px rgba(255, 255, 255, 0.35)`,
          },
        ]}>
        <View style={styles.header}>
          <Avatar emoji={profile.avatarEmoji} color={profile.avatarColor} size={64} />
          <View style={styles.headerText}>
            <AppText variant="title" color={theme.onHero} numberOfLines={1}>
              My needs
            </AppText>
            <AppText color={alpha(theme.onHero, 0.88)} numberOfLines={1}>
              {profile.displayName} · @{profile.username}
            </AppText>
          </View>
        </View>
        <View style={styles.vibeRow}>
          <VibeBadge vibe={vibe} large />
          <AppText variant="caption" color={alpha(theme.onHero, 0.92)} style={styles.lowest} numberOfLines={1}>
            Lowest: {lowest.label} ({levels[vibe.lowest]})
          </AppText>
        </View>
      </View>

      <SyncStatus saveStatus={saveStatus} inboxStatus={inboxStatus} />

      <Card style={styles.needs}>
        {NEEDS.map((need) => (
          <NeedRow
            key={need.key}
            need={need}
            level={levels[need.key]}
            onPreview={(level) => store.preview(need.key, level)}
            onCommit={(level) => store.commit(need.key, level)}
          />
        ))}
      </Card>

      <AppText variant="caption" center>
        Drag a bar, or tap where you want it.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1, minWidth: 0 },
  vibeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  lowest: { flex: 1, textAlign: 'right' },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  needs: { gap: spacing.lg + 2 },
});
