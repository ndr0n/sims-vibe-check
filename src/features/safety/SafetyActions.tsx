import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PublicProfile } from '../../backend/types';
import { Button } from '../../components/ui';
import { confirm } from '../../lib/confirm';
import { useAction } from '../../lib/useAction';
import { useAuth } from '../../state/AuthProvider';
import { queryKeys } from '../../state/queryClient';
import { spacing } from '../../theme/theme';
import { ReportModal } from './ReportModal';

interface SafetyActionsProps {
  user: PublicProfile;
  /** Called after the person has been blocked (directly, or as part of a report). */
  onBlocked?: () => void;
}

/**
 * "Block" and "Report" for one person. Shown wherever someone else's name
 * appears: friends, friend requests, and people found by username or link.
 */
export function SafetyActions({ user, onBlocked }: SafetyActionsProps) {
  const { backend } = useAuth();
  const queryClient = useQueryClient();
  const { busy, run } = useAction();
  const [reporting, setReporting] = useState(false);

  const block = async () => {
    const yes = await confirm({
      title: `Block ${user.displayName}?`,
      message:
        "They won't be able to find you, see your needs, or send you requests, and any friendship or request between you is removed. They aren't told.",
      confirmLabel: 'Block',
      destructive: true,
    });
    if (!yes) return;
    const done = await run('block', () => backend.blockUser(user.id));
    if (!done) return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
    void queryClient.invalidateQueries({ queryKey: queryKeys.requests });
    void queryClient.invalidateQueries({ queryKey: queryKeys.blocked });
    onBlocked?.();
  };

  return (
    <View style={styles.row}>
      <Button
        title="Block"
        icon="block-helper"
        variant="ghost"
        small
        onPress={() => void block()}
        loading={busy === 'block'}
        testID={`button-block-${user.username}`}
      />
      <Button
        title="Report"
        icon="flag-outline"
        variant="ghost"
        small
        onPress={() => setReporting(true)}
        disabled={busy !== null}
        testID={`button-report-${user.username}`}
      />
      <ReportModal
        user={user}
        visible={reporting}
        onClose={(result) => {
          setReporting(false);
          if (result.blocked) onBlocked?.();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
});
