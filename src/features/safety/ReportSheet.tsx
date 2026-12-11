import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { errorMessage } from '../../backend/errors';
import { REPORT_REASONS, type PublicProfile, type ReportReason } from '../../backend/types';
import { Icon } from '../../components/Icon';
import { AppText, Banner, Button, Card, Screen, TextField } from '../../components/ui';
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

interface ReportSheetProps {
  user: PublicProfile;
  /** Called when the sheet closes. `blocked` is true when the person was also blocked. */
  onClose: (result: { blocked: boolean }) => void;
}

interface Outcome {
  blocked: boolean;
  /** Set when the report went through but the block did not. */
  blockProblem: string;
}

/**
 * The report form, as a full-screen sheet. After sending, the same sheet
 * shows the confirmation, so nothing pops up while it is closing.
 *
 * It is shown by ReportProvider at the top of the app rather than inside the
 * card it was opened from: reporting usually blocks the person too, which
 * removes their card from the screen underneath.
 */
export function ReportSheet({ user, onClose }: ReportSheetProps) {
  const theme = useTheme();
  const { backend } = useAuth();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const close = () => onClose({ blocked: outcome?.blocked ?? false });

  const send = async () => {
    if (!reason || sending) return;
    setSending(true);
    setProblem('');
    try {
      await backend.reportUser(user.id, reason, details.trim() || undefined);
    } catch (error) {
      setProblem(errorMessage(error));
      setSending(false);
      return;
    }

    // The report is stored. A failed block must not make the person send it twice.
    let blocked = false;
    let blockProblem = '';
    if (alsoBlock) {
      try {
        await backend.blockUser(user.id);
        blocked = true;
      } catch (error) {
        blockProblem = errorMessage(error);
      }
    }
    if (blocked) {
      void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
      void queryClient.invalidateQueries({ queryKey: queryKeys.requests });
      void queryClient.invalidateQueries({ queryKey: queryKeys.blocked });
    }
    setSending(false);
    setOutcome({ blocked, blockProblem });
  };

  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      {outcome ? (
        <Screen edges={['top', 'bottom', 'left', 'right']} testID="report-sent">
          <View style={styles.sent}>
            <Icon name="check-circle-outline" size={64} color={theme.success} />
            <AppText variant="heading" center>
              Report sent
            </AppText>
            <AppText muted center>
              Thanks. We review reports within 24 hours.
            </AppText>
            {outcome.blocked ? (
              <AppText muted center>
                {user.displayName} is now blocked. You can undo that under Profile → Blocked people.
              </AppText>
            ) : null}
          </View>
          {outcome.blockProblem ? (
            <Banner tone="danger" text={`We couldn't block them (${outcome.blockProblem}) You can try Block again.`} />
          ) : null}
          <Button title="Done" onPress={close} testID="button-report-done" />
        </Screen>
      ) : (
        <Screen edges={['top', 'bottom', 'left', 'right']} testID="report-form">
          <View style={styles.titleRow}>
            <AppText variant="heading" style={styles.title} numberOfLines={2}>
              Report {user.displayName}
            </AppText>
            <Button title="Cancel" variant="ghost" small onPress={close} testID="button-cancel-report" />
          </View>
          <AppText muted>@{user.username} · Tell us what&apos;s wrong. They won&apos;t know who reported them.</AppText>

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

          {problem ? <Banner tone="danger" text={problem} /> : null}

          <Button
            title="Send report"
            onPress={() => void send()}
            disabled={!reason}
            loading={sending}
            testID="button-send-report"
          />
        </Screen>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1 },
  reasons: { gap: spacing.xs },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  optionText: { flex: 1 },
  details: { minHeight: 80, textAlignVertical: 'top' },
  sent: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
});
