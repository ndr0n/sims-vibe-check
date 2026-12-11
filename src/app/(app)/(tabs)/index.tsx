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
import { spacing } from '@/theme/theme';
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
    <View style={styles.status} testID="sync-status" accessibilityLiveRegion="polite">
      <Icon name={icon} size={16} color={color} />
      <AppText variant="caption" color={color}>
        {text}
      </AppText>
    </View>
  );
}

export default function MyNeedsScreen() {
  const profile = useMyProfile();
  const { loaded, levels, saveStatus, store } = useMyNeeds();
  const inboxStatus = useInboxStatus();

  if (!loaded) return <Loading />;

  const vibe = vibeOf(levels);
  const lowest = needDefinition(vibe.lowest);

  return (
    <Screen testID="screen-my-needs">
      {IS_DEMO ? <Banner text="Demo mode: sample friends, nothing is saved or shared." /> : null}

      <View style={styles.header}>
        <Avatar emoji={profile.avatarEmoji} color={profile.avatarColor} size={56} />
        <View style={styles.headerText}>
          <AppText variant="title" numberOfLines={1}>
            My needs
          </AppText>
          <AppText muted numberOfLines={1}>
            {profile.displayName} · @{profile.username}
          </AppText>
        </View>
      </View>

      <Card>
        <View style={styles.vibeRow}>
          <VibeBadge vibe={vibe} large />
          <AppText variant="caption" style={styles.lowest} numberOfLines={1}>
            Lowest: {lowest.label} ({levels[vibe.lowest]})
          </AppText>
        </View>
        <SyncStatus saveStatus={saveStatus} inboxStatus={inboxStatus} />
      </Card>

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
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1, minWidth: 0 },
  vibeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  lowest: { flex: 1, textAlign: 'right' },
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  needs: { gap: spacing.lg },
});
