import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PublicProfile } from '../backend/types';
import type { NeedLevels } from '../features/needs/needs';
import { spacing } from '../theme/theme';
import { Avatar } from './Avatar';
import { Portrait } from './Portrait';
import { AppText } from './ui';

interface UserRowProps {
  user: PublicProfile;
  detail?: string;
  children?: ReactNode;
  avatarSize?: number;
  /** A friend's needs: the picture then gets its mood ring and thought bubble. */
  levels?: NeedLevels;
}

/** Picture, name and @username, with room on the right for buttons. */
export function UserRow({ user, detail, children, avatarSize = 44, levels }: UserRowProps) {
  return (
    <View style={[styles.row, levels !== undefined && styles.rowWithPortrait]}>
      {levels !== undefined ? (
        <Portrait emoji={user.avatarEmoji} color={user.avatarColor} levels={levels} size={avatarSize} />
      ) : (
        <Avatar emoji={user.avatarEmoji} color={user.avatarColor} size={avatarSize} />
      )}
      <View style={styles.names}>
        <AppText variant="label" numberOfLines={1}>
          {user.displayName}
        </AppText>
        <AppText variant="caption" numberOfLines={1}>
          @{user.username}
          {detail ? ` · ${detail}` : ''}
        </AppText>
      </View>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  // A portrait already keeps room on its right for the thought bubble.
  rowWithPortrait: { gap: spacing.xs },
  names: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
