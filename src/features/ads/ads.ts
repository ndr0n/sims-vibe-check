/**
 * Starting ads on phones: ask for consent where the law requires it (Google's
 * consent form, set up in AdMob → Privacy & messaging), then start the ad SDK.
 *
 * The web has its own version of this file (ads.web.ts) with no ads at all.
 */

import mobileAds, { AdsConsent, AdsConsentPrivacyOptionsRequirementStatus } from 'react-native-google-mobile-ads';

let started: Promise<boolean> | null = null;

/**
 * Asks for consent if needed and starts the ad SDK, once per app run.
 * Resolves true when ads may be requested. Never throws: if anything fails,
 * the app simply shows no ads.
 */
export function startAds(): Promise<boolean> {
  if (!started) {
    started = (async () => {
      try {
        // Consent information is requested on every start, as Google asks.
        const consent = await AdsConsent.gatherConsent();
        if (!consent.canRequestAds) return false;
        await mobileAds().initialize();
        return true;
      } catch {
        return false;
      }
    })();
  }
  return started;
}

/** True when this person must be offered a way to change their ad choices (Europe, UK and similar). */
export async function privacyChoicesRequired(): Promise<boolean> {
  try {
    const info = await AdsConsent.getConsentInfo();
    return info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
  } catch {
    return false;
  }
}

/** Opens Google's form for changing ad choices. */
export async function showPrivacyChoices(): Promise<void> {
  try {
    await AdsConsent.showPrivacyOptionsForm();
  } catch {
    // Nothing to show; ignore.
  }
}
