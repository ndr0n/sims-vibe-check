import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { REPORT_REASONS, type PublicProfile, type ReportReason } from '../../backend/types';
import { Icon } from '../../components/Icon';
import { AppText, Button, Card, Screen, TextField } from '../../components/ui';
import { notify } from '../../lib/confirm';
import { useAction } from '../../lib/useAction';
import { useAuth } from '../../state/AuthProvider';
import { queryKeys } from '../../state/queryClient';
import { spacing } from '../../theme/theme';
import { useTheme } from '../../theme/useTheme';

const REASON_LABELS: Record<ReportReason, string> = {
  offensive_name: 'Offensive name or username',
  harassment: 'Harassment or bullying',
  impersonation: 'Pretending to be someone else',
  spam: 'Spam',
  other: 'Something else',
};

interface ReportModalProps {
  user: PublicProfile;
  visible: boolean;
  /** Called when the form closes. `blocked` is true when the person was also blocked. */
  onClose: (result: { sent: boolean; blocked: boolean }) => void;
}

/**
 * The report form, as a sheet over whatever screen it was opened from.
 * It can be opened anywhere a person's name appears: a friend, a friend
 * request, or someone found by username or invite link.
 */
export function ReportModal({ user, visible, onClose }: ReportModalProps) {
  const theme = useTheme();
  const { backend } = useAuth();
  const queryClient = useQueryClient();
  const { busy, run } = useAction();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);

  const close = (result: { sent: boolean; blocked: boolean }) => {
    setReason(null);
    setDetails('');
    setAlsoBlock(true);
    onClose(result);
  };

  const send = async () => {
    if (!reason) return;
    const sent = await run('send', async () => {
      await backend.reportUser(user.id, reason, details.trim() || undefined);
      if (alsoBlock) await backend.blockUser(user.id);
    });
    if (!sent) return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
    void queryClient.invalidateQueries({ queryKey: queryKeys.requests });
    void queryClient.invalidateQueries({ queryKey: queryKeys.blocked });
    notify('Report sent', 'Thanks. We review reports within 24 hours.');
    close({ sent: true, blocked: alsoBlock });
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => close({ sent: false, blocked: false })}>
      <Screen edges={['top', 'bottom', 'left', 'right']} testID="report-form">
        <View style={styles.titleRow}>
          <AppText variant="heading" style={styles.title} numberOfLines={2}>
            Report {user.displayName}
          </AppText>
          <Button
            title="Cancel"
            variant="ghost"
            small
            onPress={() => close({ sent: false, blocked: false })}
            testID="button-cancel-report"
          />
        </View>
        <AppText muted>
          @{user.username} · Tell us what&apos;s wrong. They won&apos;t know who reported them.
        </AppText>

        <Card style={styles.reasons}>
          {REPORT_REASONS.map((option) => {
            const selected = option === reason;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={REASON_LABELS[option]}
                onPress={() => setReason(option)}
                testID={`report-reason-${option}`}
                style={styles.option}>
                <Icon
                  name={selected ? 'radiobox-marked' : 'radiobox-blank'}
                  size={22}
                  color={selected ? theme.primary : theme.textMuted}
                />
                <AppText style={styles.optionText}>{REASON_LABELS[option]}</AppText>
              </Pressable>
            );
          })}
        </Card>

        <TextField
          label="Anything to add? (optional)"
          value={details}
          onChangeText={setDetails}
          maxLength={500}
          multiline
          placeholder="What happened?"
          style={styles.details}
          testID="field-report-details"
        />

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: alsoBlock }}
          accessibilityLabel="Also block this person"
          onPress={() => setAlsoBlock((value) => !value)}
          testID="checkbox-also-block"
          style={styles.option}>
          <Icon
            name={alsoBlock ? 'checkbox-marked' : 'checkbox-blank-outline'}
            size={22}
            color={alsoBlock ? theme.primary : theme.textMuted}
          />
          <AppText style={styles.optionText}>Also block this person</AppText>
        </Pressable>

        <Button
          title="Send report"
          onPress={() => void send()}
          disabled={!reason}
          loading={busy === 'send'}
          testID="button-send-report"
        />
      </Screen>
    </Modal>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1 },
  reasons: { gap: spacing.xs },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  optionText: { flex: 1 },
  details: { minHeight: 80, textAlignVertical: 'top' },
});
