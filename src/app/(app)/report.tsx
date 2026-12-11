import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { REPORT_REASONS, type ReportReason } from '@/backend/types';
import { Icon } from '@/components/Icon';
import { AppText, Button, Card, Screen, TextField } from '@/components/ui';
import { notify } from '@/lib/confirm';
import { returnToTab } from '@/lib/navigation';
import { useAction } from '@/lib/useAction';
import { useAuth } from '@/state/AuthProvider';
import { queryKeys } from '@/state/queryClient';
import { spacing } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

const REASON_LABELS: Record<ReportReason, string> = {
  offensive_name: 'Offensive name or username',
  harassment: 'Harassment or bullying',
  impersonation: 'Pretending to be someone else',
  spam: 'Spam',
  other: 'Something else',
};

/** Report a person. Opened as /report?id=…&name=… */
export default function ReportScreen() {
  const { id, name } = useLocalSearchParams<{ id?: string; name?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { backend } = useAuth();
  const queryClient = useQueryClient();
  const { busy, run } = useAction();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);

  const send = async () => {
    if (!id || !reason) return;
    const sent = await run('send', async () => {
      await backend.reportUser(id, reason, details.trim() || undefined);
      if (alsoBlock) await backend.blockUser(id);
    });
    if (!sent) return;
    void queryClient.invalidateQueries({ queryKey: queryKeys.friends });
    void queryClient.invalidateQueries({ queryKey: queryKeys.blocked });
    notify('Report sent', 'Thanks. We review reports within 24 hours.');
    returnToTab(router, '/friends');
  };

  return (
    <Screen edges={['left', 'right']} testID="screen-report">
      <AppText variant="heading">Report {name ?? 'this person'}</AppText>
      <AppText muted>Tell us what&apos;s wrong. They won&apos;t know who reported them.</AppText>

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
              style={styles.reason}>
              <Icon
                name={selected ? 'radiobox-marked' : 'radiobox-blank'}
                size={22}
                color={selected ? theme.primary : theme.textMuted}
              />
              <AppText style={styles.reasonText}>{REASON_LABELS[option]}</AppText>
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
      />

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: alsoBlock }}
        accessibilityLabel="Also block this person"
        onPress={() => setAlsoBlock((value) => !value)}
        style={styles.reason}>
        <Icon
          name={alsoBlock ? 'checkbox-marked' : 'checkbox-blank-outline'}
          size={22}
          color={alsoBlock ? theme.primary : theme.textMuted}
        />
        <AppText style={styles.reasonText}>Also block this person</AppText>
      </Pressable>

      <View>
        <Button title="Send report" onPress={() => void send()} disabled={!reason || !id} loading={busy === 'send'} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  reasons: { gap: spacing.xs },
  reason: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  reasonText: { flex: 1 },
  details: { minHeight: 80, textAlignVertical: 'top' },
});
