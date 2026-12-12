import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/Icon';
import { NeedRow } from '@/components/NeedRow';
import { PortraitPanel } from '@/components/PortraitPanel';
import { AppText, Banner, Card, Loading, Screen } from '@/components/ui';
import type { InboxStatus } from '@/backend/types';
import { NEEDS } from '@/features/needs/needs';
import type { SaveStatus } from '@/features/needs/saveQueue';
import { IS_DEMO } from '@/lib/config';
import { useMyProfile } from '@/state/AuthProvider';
import { useInboxStatus, useMyNeeds } from '@/state/LiveProvider';
import { alpha } from '@/theme/color';
import { fonts, radius, raisedShadow, spacing } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

/**
 * Whether friends are seeing the latest. It sits above the bars, so a failed
 * save or a lost connection is in view while a bar is being dragged.
 */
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
      <AppText variant="caption" color={color} style={styles.statusText}>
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

  return (
    <Screen testID="screen-my-needs">
      {IS_DEMO ? <Banner text="Demo mode: sample friends, nothing is saved or shared." /> : null}

      <PortraitPanel
        emoji={profile.avatarEmoji}
        color={profile.avatarColor}
        levels={levels}
        title="My needs"
        subtitle={`${profile.displayName} · @${profile.username}`}
      />

      <SyncStatus saveStatus={saveStatus} inboxStatus={inboxStatus} />

      <Card
        title="Needs"
        titleIcon="heart-pulse"
        titleAside={
          <AppText variant="caption" color={alpha(theme.onChrome, 0.92)} style={styles.plateNote}>
            Drag or tap a bar
          </AppText>
        }
        style={styles.needs}>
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  statusText: { fontFamily: fonts.bold },
  plateNote: { fontFamily: fonts.bold },
  needs: { gap: spacing.md + 2 },
});
