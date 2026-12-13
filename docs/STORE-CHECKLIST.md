# Store checklist

What each store asks for, what the app already does about it, and what you fill in. Do [SETUP.md](SETUP.md) first.

This reflects the store rules as researched in December 2026. Both stores change their forms often; where a form's wording differs from what is written here, answer the form honestly rather than copying from this page. None of this is legal advice.

## The name

The app's public name is **Vibe Check** and its IDs use `vibecheck`.

- Apple's guideline 4.1(c) says you cannot use another developer's brand or product name in your app's name or icon without approval, and guideline 5.2.1 covers trademarks in general.
- Google Play removes apps whose use of a trademark is likely to confuse people about who made them.

Keep other companies' games and brands out of the name, icon, description, keywords and screenshots: describe the app in your own words ("needs meters", "how you're doing") and do not mention any game, its characters or its symbols. A name or listing that suggests a link to someone else's product risks rejection or later removal.

If you still want a different public name, change `"name"` in `app.json`; that is the only place. Store names must also be unused by other apps, so check that your choice is free in both stores before you build. "Vibe Check" is a common phrase and may be taken; think of a fallback such as "Vibe Check: Needs" or a name of your own.

## Already built into the app

| Requirement | Where it is |
|---|---|
| Delete your account inside the app (Apple 5.1.1(v), Google account-deletion policy) | Profile → Delete account |
| A web page explaining account deletion (Google) | `/legal/delete-account` on your site |
| Sign in with Apple offered alongside Google (Apple 4.8) | Sign-in screen on iPhone |
| Apple sign-in revoked on deletion | Server function, once you add the Apple key (SETUP step 6) |
| User-generated content rules (Apple 1.2, Google UGC policy): terms that forbid abuse, a filter, a way to report, a way to block, contact details | Onboarding checkbox and Terms; name filter in the database; Report and Block wherever another person's name appears (a friend's screen, each friend request, and anyone found by username, code or invite link); a Blocked people list on the Profile tab; support email on the Profile tab |
| Privacy policy reachable in the app and on the web | Profile tab, sign-in screen, `/legal/privacy` |
| Age gate | Onboarding asks for a date of birth and refuses under 13; the date is not stored |
| Ads: a Google AdMob banner above the tab bar, Google's consent form where required, "Privacy choices for ads" on the Profile tab | Declare ads and the data AdMob collects (see below) |
| Export compliance | `ITSAppUsesNonExemptEncryption` is set to `false` in `app.json` (the app only uses standard HTTPS), so Apple does not ask on every upload |

The only content users can write is a username and a display name (no chat, no status text, no photos). That keeps moderation small, but the stores still count it as user-generated content.

## What the app collects (for both stores' privacy forms)

| Data | Why | Linked to the person | Used for tracking |
|---|---|---|---|
| Email address (from Apple, Google, or a tester account) | Sign-in | Yes | No |
| Account ID | Sign-in, friendships | Yes | No |
| Username, display name, emoji avatar | Shown to friends | Yes | No |
| Needs levels and when they last changed | The app's purpose; shown to accepted friends | Yes | No |
| Friend list, requests, blocks, reports | Friend features and safety | Yes | No |

Collected by Google AdMob, the ad provider, in the phone apps (not on the website): the device's advertising ID, IP address (approximate location), device and app information, and ad interactions. It is shared with Google for advertising and fraud prevention, and on iPhone used for tracking only if the person allows it.

Not collected: precise location, contacts, photos, purchases, health data. The date of birth is checked on the device and never sent.

Data is encrypted in transit. It is stored by Supabase, your hosting provider, which acts on your behalf; the stores do not count that as "sharing" or "selling".

## App Store (Apple)

Before submitting:

- [ ] Apple Developer Program membership is active.
- [ ] A build is in TestFlight and you have tested Sign in with Apple, Continue with Google, adding a friend, live updates, block, report, and Delete account on a real iPhone.
- [ ] The web pages are live (SETUP step 4).

In App Store Connect:

- [ ] **Name** (30 characters at most) and **Subtitle** (30 at most). See the draft text below.
- [ ] **Category:** Social Networking.
- [ ] **Privacy Policy URL:** `https://<your site>/legal/privacy`. **Support URL:** your site's home page.
- [ ] **App Privacy** answers, from the table above: Contact Info → Email Address; Identifiers → User ID; User Content → Other User Content. For each: used for App Functionality, linked to the user, not used for tracking. For the ads: Identifiers → Device ID, Usage Data → Advertising Data, Location → Coarse Location, Diagnostics → Other diagnostic data, used for Third-Party Advertising; Device ID and Advertising Data used for tracking.
- [ ] **App Tracking Transparency:** set up an IDFA message in AdMob → Privacy & messaging, so iPhone users are asked before ads use their advertising identifier.
- [ ] **Age rating** questionnaire: the app has user-generated content (names only), no chat, no web browsing, contains ads, no gambling. If the form lets you set a higher rating than it calculates, choose 13+ to match the app's own age gate.
- [ ] **Sign-in information for review:** the reviewer account's email and password (SETUP step 8), plus a note such as: "Choose 'Sign in with a tester account' on the sign-in screen. The account already has one friend. Block and Report are on a friend's screen, on each friend request, and on anyone you look up under Add friend; Delete account is on the Profile tab."
- [ ] **Screenshots** for the 6.9-inch iPhone size (1290 × 2796 or 1320 × 2868 pixels). The app is set to iPhone only (`"supportsTablet": false` in `app.json`), so no iPad screenshots are needed.
- [ ] **Price:** free, or a paid tier. A paid app needs the Paid Apps agreement, tax forms and bank details first. Apple keeps 30%, or 15% if you join the Small Business Program.
- [ ] **EU trader status** (Digital Services Act): declare whether you are a trader. If you earn money from the app you probably are, and Apple then shows your address, phone number and email on the store page in the EU.
- [ ] Press **Add for Review**. Uploading a build does not submit it.

## Google Play

Before submitting:

- [ ] AdMob account set up, with your own app IDs in the `react-native-google-mobile-ads` entry of `app.json` and your banner ad unit IDs in `admobBannerAndroid` / `admobBannerIos`, then a new build. Until then the app shows Google's test ads, which earn nothing.
- [ ] A GDPR message published in AdMob → Privacy & messaging, so people in Europe and the UK are asked for consent.

- [ ] Play Console account verified (identity, and an Android device for personal accounts).
- [ ] A closed test with at least 12 testers has run for 14 days (new personal accounts only).

In Play Console:

- [ ] **App name** (30 characters at most), **short description** (80 at most), **full description** (4,000 at most).
- [ ] **Category:** Social.
- [ ] **Privacy policy:** `https://<your site>/legal/privacy`.
- [ ] **App access:** "All or some functionality is restricted", with the reviewer account's email and password and the same note as for Apple.
- [ ] **Data safety:** from the table above: Personal info → Email address, User IDs, Name; App activity → Other user-generated content. Collected, not shared, encrypted in transit, required for the app to work. For the ads, add: Device or other IDs (advertising ID), Location → Approximate location, App activity → App interactions, App info and performance → Diagnostics; collected and shared with Google for Advertising or marketing and Fraud prevention. Account deletion: yes, with the URL `https://<your site>/legal/delete-account`.
- [ ] **Content rating** questionnaire: users can interact (they see each other's names and needs), there is no chat, and there are block and report tools.
- [ ] **Target audience:** choose only the age groups from 13 up. Including younger groups brings in Google's Families rules, which this app is not built for.
- [ ] **Ads:** Yes, the app contains ads.
- [ ] **Advertising ID** declaration (Policy → App content): yes, the app uses it, for Advertising or marketing.
- [ ] **Graphics:** app icon 512 × 512, feature graphic 1024 × 500 (both are in `assets/store/`), and at least two phone screenshots.
- [ ] **Price:** free or paid. This choice is permanent in one direction: a free app can never be made paid. A paid app needs a payments profile, and your address becomes public.
- [ ] Apply for production access once the closed test is complete.

## Screenshots

The best screenshots come from a real phone (TestFlight or the Android test build). For a quick first set in the right size, the demo can produce them:

```bash
EXPO_PUBLIC_DEMO=1 npx expo export --platform web --output-dir dist-demo
SCREENSHOT_SIZE=store npx tsx scripts/web-demo-check.mts dist-demo store-screenshots
```

This writes 1290 × 2796 images of every main screen into `store-screenshots/`. They show the "Demo mode" banner and your computer's fonts rather than the phone's, so treat them as placeholders.

## Draft listing text

Edit freely. Keep the game's name out of all of it.

**Name:** Vibe Check

**Subtitle (Apple) / short description (Google):** Set your needs. See how your friends are really doing, live.
(For Apple's 30-character subtitle: "Share your needs with friends".)

**Description:**

> How are you, really? Vibe Check turns that into eight simple meters: hunger, energy, fun, social, hygiene, bladder, comfort and environment. Slide each one to where you are right now.
>
> Your friends see your meters move as you change them, and you see theirs. One glance tells you who is thriving, who is running low, and who could use a snack, a nap or some company.
>
> • Eight needs, set by hand in seconds
> • An overall vibe, from "Thriving" to "Send help"
> • Live updates: no refreshing, no posting
> • Only friends you accept can see your needs
> • Add friends by username, friend code, QR code or invite link
> • Block and report tools, and no public profiles to browse
>
> Vibe Check is for fun and for staying close to your friends. It is not a medical or emergency service.

**Keywords (Apple, 100 characters at most):** mood,friends,status,needs,meter,check in,energy,social,wellbeing,feelings

## Open questions for you

- **US state age-verification laws.** Texas, Utah and Louisiana have passed laws that put age-checking duties on app stores and developers. Whether and how they apply to this app is a legal question this project could not settle. Apple and Google both publish developer guidance on them; read it before releasing in the United States.
- **Your privacy policy and terms** are drafts. In particular the sections on legal bases, international transfers, liability and governing law depend on where you live and should be reviewed by someone qualified.
