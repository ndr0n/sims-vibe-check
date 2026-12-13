import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { BannerAd, BannerAdSize, TestIds } from 'react-native-google-mobile-ads';

import { startAds } from '../features/ads/ads';
import { ADMOB_BANNER_ANDROID, ADMOB_BANNER_IOS, IS_DEMO } from '../lib/config';
import { useTheme } from '../theme/useTheme';

/** The real ad unit for this phone, or Google's test unit while none is set. */
const UNIT_ID = (Platform.OS === 'ios' ? ADMOB_BANNER_IOS : ADMOB_BANNER_ANDROID) || TestIds.ADAPTIVE_BANNER;

/**
 * A banner ad that sits just above the tab bar. It takes no space at all until
 * consent is settled and an ad has loaded, and disappears again if none can
 * be shown. The website has its own version of this file with no ad.
 */
export function AdBanner() {
  const theme = useTheme();
  const [allowed, setAllowed] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    if (!IS_DEMO) {
      void startAds().then((canShow) => {
        if (active) setAllowed(canShow);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  if (!allowed || failed) return null;
  return (
    <View style={[styles.slot, { backgroundColor: theme.surface }]} testID="ad-banner">
      <BannerAd
        unitId={UNIT_ID}
        size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { alignItems: 'center' },
});
