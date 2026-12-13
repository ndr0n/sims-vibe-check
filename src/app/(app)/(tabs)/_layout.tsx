import { BottomTabBar, Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AdBanner } from '@/components/AdBanner';
import { Icon, type IconName } from '@/components/Icon';
import { useFriendRequests } from '@/state/LiveProvider';
import { alpha } from '@/theme/color';
import { fonts, verticalGradient } from '@/theme/theme';
import { useTheme } from '@/theme/useTheme';

/** The tab bar hands icons a colour that may be a platform colour object; ours are always plain strings. */
function tabIcon(name: IconName) {
  function TabIcon({ color, size }: { color: unknown; size: number }) {
    return <Icon name={name} color={typeof color === 'string' ? color : undefined} size={size} />;
  }
  return TabIcon;
}

const NeedsTabIcon = tabIcon('heart-pulse');
const FriendsTabIcon = tabIcon('account-multiple');
const ProfileTabIcon = tabIcon('account-circle');

/** The banner ad sits directly above the bar of tabs. */
function TabBarWithAd(props: BottomTabBarProps) {
  return (
    <View>
      <AdBanner />
      <BottomTabBar {...props} />
    </View>
  );
}

export default function TabsLayout() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const requests = useFriendRequests();
  const incoming = requests.data?.filter((request) => request.direction === 'incoming').length ?? 0;

  return (
    <Tabs
      // Rendered as a component (not called as a function), so its hooks belong to it.
      tabBar={(props) => <TabBarWithAd {...props} />}
      screenOptions={{
        headerShown: false,
        // A deep blue dock, with the tab you are on as a raised white button.
        tabBarActiveTintColor: theme.onChromeActive,
        tabBarInactiveTintColor: alpha(theme.onChrome, 0.86),
        tabBarActiveBackgroundColor: theme.chromeActive,
        tabBarItemStyle: { marginHorizontal: 10, marginVertical: 5, borderRadius: 18, overflow: 'hidden' },
        // Room for an icon with its label underneath, above the home indicator.
        tabBarStyle: {
          backgroundColor: theme.chromeBottom,
          backgroundImage: verticalGradient(theme.chromeTop, theme.chromeBottom),
          borderTopWidth: 0,
          height: 68 + insets.bottom,
          paddingTop: 0,
          boxShadow: `inset 0px 2px 0px rgba(255, 255, 255, 0.28), 0px -4px 16px ${theme.shadow}`,
        },
        tabBarLabelStyle: { fontSize: 12, fontFamily: fonts.heavy },
        tabBarBadgeStyle: { fontSize: 11, fontFamily: fonts.black, backgroundColor: theme.danger, color: '#FFFFFF' },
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
