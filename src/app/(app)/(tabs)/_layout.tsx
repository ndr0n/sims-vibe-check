import { Tabs } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/Icon';
import { useFriendRequests } from '@/state/LiveProvider';
import { useTheme } from '@/theme/useTheme';

/** The tab bar hands icons a colour that may be a platform colour object; ours are always plain strings. */
function tabIcon(name: IconName) {
  function TabIcon({ color, size }: { color: unknown; size: number }) {
    return <Icon name={name} color={typeof color === 'string' ? color : undefined} size={size} />;
  }
  return TabIcon;
}

const NeedsTabIcon = tabIcon('chart-bar');
const FriendsTabIcon = tabIcon('account-multiple');
const ProfileTabIcon = tabIcon('account-circle');

export default function TabsLayout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const requests = useFriendRequests();
  const incoming = requests.data?.filter((request) => request.direction === 'incoming').length ?? 0;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        // Room for an icon with its label underneath, above the home indicator.
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
          height: 60 + insets.bottom,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        sceneStyle: { backgroundColor: theme.background },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'My needs',
          tabBarIcon: NeedsTabIcon,
        }}
      />
      <Tabs.Screen
        name="friends"
        options={{
          title: 'Friends',
          tabBarBadge: incoming > 0 ? incoming : undefined,
          tabBarIcon: FriendsTabIcon,
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: 'Profile',
          tabBarIcon: ProfileTabIcon,
        }}
      />
    </Tabs>
  );
}
