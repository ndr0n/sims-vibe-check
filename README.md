# Vibe Check

A phone app for iPhone and Android where you set your own "needs" meters by hand (hunger, energy, fun, social, hygiene, bladder, comfort, environment) and the friends you have accepted see them change live.

The name shown on phones and in the stores is **Vibe Check**, and the permanent IDs use `vibecheck`. Both stores reject apps that use someone else's brand in their name; see [the note on the name](docs/STORE-CHECKLIST.md#the-name) before changing it.

## Try it now (no accounts needed)

```bash
npm install
npm run demo
```

This opens the app in a browser with sample friends whose needs move on their own. Nothing is saved or sent anywhere.

## What is here

| Folder | What it holds |
|---|---|
| `src/app/` | The screens (Expo Router: every file is a screen) |
| `src/components/`, `src/features/`, `src/state/` | The need bar, friends logic, sign-in state, live updates |
| `src/backend/` | One interface with two implementations: the real one (Supabase) and the in-memory demo |
| `supabase/migrations/` | The whole database: tables, privacy rules, friend functions, live-update triggers |
| `supabase/functions/delete-account/` | The server function behind "Delete account" |
| `tests/`, `scripts/` | Automated checks (see below) |
| `docs/` | Setup guide, store checklist, moderation guide |

How live updates work: every app listens on one private channel of its own. When someone saves their needs, the database sends the new values to each of their friends' channels. Removing or blocking someone stops this at once, because the database no longer includes them. As a safety net the app also refetches when it reconnects, when it returns to the foreground, and every 45 seconds.

## Putting it on phones and in the stores

Follow [docs/SETUP.md](docs/SETUP.md) from top to bottom. It lists every account you need, what each costs, and the exact commands. Then use [docs/STORE-CHECKLIST.md](docs/STORE-CHECKLIST.md) for the store forms, and read [docs/MODERATION.md](docs/MODERATION.md) before you have real users.

## Commands

```bash
npm run demo          # the app in a browser with sample data
npm start             # development server (needs a development build on a phone)
npm run typecheck     # TypeScript
npm run lint          # ESLint
npm test              # unit tests (no server needed)

npm run db:start      # local Supabase without Docker (experimental runtime), with the tables applied
npm run db:testers    # two tester accounts on it, and the command to run the app against it
npm run test:db       # database rules: friends, blocking, limits, privacy, account deletion
npm run smoke         # live sync between four test users
npm run check:demo    # walks through the whole app in headless Chrome (demo data)
npm run check:live    # two real users in two browsers against a server (see the script's header)
npm run db:stop

npm run icons         # redraw the app icon and splash image
npm run deploy:db     # push the database to your Supabase project
npm run deploy:function
npm run deploy:web    # publish the privacy policy, terms and invite pages
```

`test:db`, `smoke` and `check:live` create and delete test accounts. Run them against the local stack, or against your hosted project only before it has real users.

## Ads

The phone apps show a Google AdMob banner just above the tab bar (`src/components/AdBanner.tsx`); the website shows none. Before showing ads the app asks for consent where the law requires it, and people who need one get "Privacy choices for ads" on the Profile tab (`src/features/ads/ads.ts`).

Until you add your own IDs the app shows Google's **test ads, which earn nothing**:

1. Create an AdMob account and add the app (Android, and iOS later). AdMob gives you an **app ID** (with a `~`) and, when you create a banner ad unit, an **ad unit ID** (with a `/`).
2. In `app.json`, put the app IDs in the `react-native-google-mobile-ads` plugin entry (`androidAppId`, `iosAppId`) and the banner unit IDs in `extra` → `admobBannerAndroid` / `admobBannerIos`.
3. In AdMob → Privacy & messaging, publish a GDPR message (and on iPhone an IDFA message).
4. Make a new build. Ads only change with a new build, not with an over-the-air update.

Ads do not work in Expo Go or on the web; use a development or store build.


A life-simulation game's control panel, drawn for this app: a sky-blue page, chunky white panels that sit on a darker lower edge, deep blue title plates and a matching bar of tabs, glossy green-to-red meters with a notch at each quarter, round colourful badges and rounded lettering.

- **Portraits carry the mood.** A ring in the colour of the person's overall vibe goes round their picture, and when one need is running low a thought bubble shows which one is on their mind.
- **Mood caption and clock.** Under the name is a one-line caption for the overall mood ("Running on fumes"), and a pill shows the part of the day from the phone's clock. Meters in the red zone pulse gently.
- **Feelings.** Under the portrait is a row of short notes, one for each need that is very low or very high ("Exhausted", "Well fed").
- **Your own needs** are large bars to drag. **A friend's needs** are a compact two-column panel with all eight on screen at once, and a small arrow appears for a few seconds when a level has just moved.

It borrows only what many games of this kind share (meters, status notes, thought bubbles, portraits). No logo, icon, typeface, wording, screen or mood marker from any game is used, and there is deliberately no floating diamond or gem over anyone's head: see [the note on the name](docs/STORE-CHECKLIST.md#the-name). Keep it that way if you change the look.

- Colours for day and night, shapes, shadows and the amount of gloss: `src/theme/theme.ts`.
- The meter colours (green when full, through lime, yellow and orange to red): `src/features/needs/levelColor.ts`.
- When a need gets a note, and when it becomes a thought: `src/features/needs/feelings.ts`. The wording of the notes: `src/features/needs/needs.ts`.
- The portrait, its mood ring and thought bubble: `src/components/Portrait.tsx`. The blue panel around it: `src/components/PortraitPanel.tsx`.
- The compact meter in a friend's panel: `src/components/NeedTile.tsx`. Panels and their title plates: `Card` in `src/components/ui.tsx`.
- Each need's badge colour and icon: `src/components/needIcons.ts`.
- Lettering: [Nunito](https://fonts.google.com/specimen/Nunito) (SIL Open Font License, free for commercial use), loaded in `src/app/_layout.tsx`.
- App icon, splash image and Google Play graphics: edit `scripts/make-icons.mts`, then `npm run icons`. The splash and Android icon background colour are in `app.json`.

## What has been verified, and what has not

Verified on the development machine (Linux, no phone, no Mac):

- TypeScript, lint and `expo-doctor` pass; the iOS, Android and web JavaScript bundles compile.
- Unit tests for the scoring, feelings and thoughts, save queue, live-update merging, age check and demo backend.
- Database rules against a real local Supabase: friend requests, the 100-friend limit, blocking, name filter, who can read what, account deletion.
- Live sync against the same local Supabase, through the app's own code: friends receive an update, strangers and blocked people do not, an unfriended person's open connection stops receiving.
- The real web build with two signed-in users in two browsers: one drags a bar, the other's screen follows.

Not verified, because it needs your accounts or a real device:

- The native iPhone and Android builds themselves (first checked by your first cloud build).
- Sign in with Apple and Sign in with Google.
- Dragging the bars on a real touchscreen, haptics, the share sheet, deep links opening the installed app.
- Anything in the stores.

## Not in version 1

Push notifications, needs that drain on their own over time, home-screen widgets, in-app purchases, Sign in with Apple on Android, and one-tap universal links (invite links open a web page with an "open in app" button).
