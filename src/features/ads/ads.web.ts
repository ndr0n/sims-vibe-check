/** The website shows no ads. (Phones use ads.ts.) */

export function startAds(): Promise<boolean> {
  return Promise.resolve(false);
}

export function privacyChoicesRequired(): Promise<boolean> {
  return Promise.resolve(false);
}

export function showPrivacyChoices(): Promise<void> {
  return Promise.resolve();
}
