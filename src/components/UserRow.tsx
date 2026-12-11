import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PublicProfile } from '../backend/types';
import { spacing } from '../theme/theme';
import { Avatar } from './Avatar';
import { AppText } from './ui';

interface UserRowProps {
  user: PublicProfile;
  detail?: string;
  children?: ReactNode;
  avatarSize?: number;
}

/** Avatar, name and @username, with room on the right for buttons. */
export function UserRow({ user, detail, children, avatarSize = 44 }: UserRowProps) {
  return (
    <View style={styles.row}>
      <Avatar emoji={user.avatarEmoji} color={user.avatarColor} size={avatarSize} />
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
  names: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
