# Setup: from this folder to both stores

Work through this from top to bottom. Each step ends with something you can check before moving on. Steps 1–4 cost nothing; step 6 needs the paid Apple membership and step 7 the paid Google one.

Menu names in the Supabase, Apple and Google websites change now and then. If a label below does not match exactly, look for the nearest equivalent.

## What you will need

| Account | Cost | Needed for |
|---|---|---|
| Supabase | Free to start | The database, sign-in and live updates |
| Expo | Free | Building the apps in the cloud, hosting the web pages |
| Google Cloud | Free | "Continue with Google" |
| Apple Developer Program | $99 per year | Any iPhone build, Sign in with Apple, the App Store |
| Google Play Console | $25 once | Google Play |

On your computer: Node.js 20 or newer and git. No Mac, Xcode or Android Studio is needed.

Three things are permanent once chosen, so decide them before you build:

- **The Android application ID and iOS bundle identifier**, for example `com.yourname.vibecheck`. They can never be changed after the first store upload. Use a name you own; do not put another company's brand in it.
- **Free or paid on Google Play.** An app published as free there can never become paid.
- **The public name.** See [the note on the name](STORE-CHECKLIST.md#the-name).

## 1. Try the demo

```bash
npm install
npm run demo
```

A browser opens with sample friends. Click through everything; this is exactly the app you will ship, with pretend data.

## 2. Create the server (Supabase)

1. Sign up at supabase.com and create a project. Choose a region near your users and save the database password it shows you.
2. In the project, open **Project Settings → API Keys**. Copy the **Project URL** and the **publishable key** (it starts with `sb_publishable_`).
3. Put both into `app.json`, under `expo` → `extra`:

   ```json
   "extra": {
     "supabaseUrl": "https://abcdefghijklmnopqrst.supabase.co",
     "supabasePublishableKey": "sb_publishable_...",
   ```

   These two values are meant to be public: they are inside every copy of the app. **Never put the secret key (`sb_secret_...`) in this file or anywhere in this folder.**

4. Send the database and the account-deletion function to your project:

   ```bash
   npx supabase login
   npx supabase link --project-ref abcdefghijklmnopqrst
   npm run deploy:db
   npm run deploy:function
   ```

   The project ref is the first part of your Project URL. `deploy:db` asks for the database password from step 1.

   Do **not** run `supabase config push`. The `supabase/config.jsonc` in this folder holds settings for local testing, and pushing it would overwrite your project's sign-in settings with them.

5. In **Authentication → Sign In / Providers → Email**, leave **Confirm email** switched on. The app has no public email sign-up; email and password exist only for the tester and store-reviewer accounts you create yourself.

6. Create two tester accounts: **Authentication → Users → Add user → Create new user**, with an email, a password, and **Auto Confirm User** ticked. The email addresses do not need to exist (for example `tester1@yourdomain.com`).

**Check it.** Optional but worth doing once, before you have real users: run the live-sync test against your project. It creates four temporary accounts and deletes them again. Copy the secret key from **Project Settings → API Keys** into the command only; do not save it anywhere.

```bash
SUPABASE_URL=https://abcdefghijklmnopqrst.supabase.co \
SUPABASE_PUBLISHABLE_KEY=sb_publishable_... \
SUPABASE_SECRET_KEY=sb_secret_... \
npm run smoke
```

Every line should say `PASS`. Then run the real app in a browser:

```bash
npm run web
```

Open it in two different browsers (or one normal window and one private window). In each, choose **Tester sign-in** at the bottom of the first page, then **Sign in with a tester account**, and sign in with one of your two testers. Create profiles, add each other, and drag a bar in one window while watching the other.

Notes on the free Supabase plan: a project is paused after about a week without use (you restart it from the dashboard), and it allows 200 people connected at the same time. The paid plan starts at $25 per month.

## 3. Build the Android app and install it on a phone

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

The first time, it asks you to:

- create an Expo project for this app: say yes (it writes an ID into `app.json`);
- choose the **Android application ID**: this is the permanent one;
- generate a signing key (keystore): say yes and let Expo keep it.

After 10–20 minutes it prints a link and a QR code. Open it on an Android phone to install the app, then sign in with a tester account.

This is the first time the native app is built, so it is the first real check of the Android build. If the build fails, the build page shows the log; the error is usually near the end.

Commit the changes it made to `app.json`:

```bash
git add app.json && git commit -m "Add Expo project and Android application ID"
```

## 4. Publish the web pages

Both stores require a public privacy policy, and Google also requires a public page explaining how to delete an account. The same project produces them.

1. Fill in the rest of `extra` in `app.json`:

   ```json
     "supportEmail": "you@example.com",
     "developerName": "Your name or company",
   ```

   `supportEmail` is shown in the app and the policies, and both stores publish it. Use an address you read.

2. Publish:

   ```bash
   npm run deploy:web
   ```

   The first time it asks you to pick a web address, such as `vibe-check`. Your site is then at `https://vibe-check.expo.app`.

3. Put that address into `app.json` as `"webUrl": "https://vibe-check.expo.app"` (no slash at the end) and run `npm run deploy:web` again, so invite links point at it.

4. In Supabase, **Authentication → URL Configuration**: set **Site URL** to the same address, and add `vibecheck://**` to **Redirect URLs** (needed for Google sign-in in the next step).

5. Read `src/app/legal/privacy.tsx` and `src/app/legal/terms.tsx`. They are drafts written for this app, not legal advice. Have them reviewed, edit what does not fit you, and deploy again.

**Check it.** These four pages must open without signing in:

- `https://vibe-check.expo.app/legal/privacy`
- `https://vibe-check.expo.app/legal/terms`
- `https://vibe-check.expo.app/legal/delete-account`
- `https://vibe-check.expo.app/invite?code=ABCD2345`

The values in `app.json` are baked into each build. After changing them, deploy the web pages again and make new app builds.

## 5. Turn on "Continue with Google"

1. In the Google Cloud console, create a project.
2. Set up the **OAuth consent screen** (Google now calls this area "Google Auth Platform"): user type **External**, your app name, your support email, and the privacy policy address from step 4. Then publish it ("In production"). The app only asks for the basic email and profile information, which needs no extra review from Google.
3. Create credentials: **OAuth client ID**, application type **Web application**. Under **Authorized redirect URIs** add:

   ```
   https://abcdefghijklmnopqrst.supabase.co/auth/v1/callback
   ```

4. Copy the client ID and client secret into Supabase: **Authentication → Sign In / Providers → Google**, switch it on, paste both, save.

**Check it.** Open the Android app from step 3 (no new build is needed), tap **Continue with Google**, and finish onboarding. Google sign-in opens a browser and returns to the app; it does not work in the Expo Go app or in the web version.

## 6. iPhone

You need the Apple Developer Program membership first ($99 per year; approval can take a day or two).

```bash
npx eas-cli@latest build --platform ios --profile production
```

It asks for the **bundle identifier** (permanent), then signs in to your Apple account and creates the certificates for you. Say yes to its suggestions.

Then, in Supabase, **Authentication → Sign In / Providers → Apple**: switch it on and enter your bundle identifier under **Client IDs**. The secret key field there is only for sign-in through a website and can stay empty.

Send the build to Apple:

```bash
npx eas-cli@latest submit --platform ios
```

This uploads to App Store Connect. After about 15 minutes of processing the build appears under **TestFlight**. Install the TestFlight app on an iPhone, add yourself as a tester, and try Sign in with Apple and Continue with Google.

This is the first real check of the iPhone build and of Sign in with Apple.

### Revoking Apple sign-in when an account is deleted (recommended)

Apple asks apps to revoke their Sign in with Apple access when a user deletes their account. The server function does this once it has a key:

1. On developer.apple.com: **Certificates, Identifiers & Profiles → Keys → +**, tick **Sign in with Apple**, choose your app as the primary App ID, and download the `.p8` file (it can be downloaded only once).
2. Note the **Key ID** shown there and your **Team ID** (under Membership details).
3. Store them with the function (the `.p8` file stays outside this folder):

   ```bash
   npx supabase secrets set APPLE_TEAM_ID=XXXXXXXXXX APPLE_KEY_ID=YYYYYYYYYY APPLE_CLIENT_ID=com.yourname.vibecheck
   npx supabase secrets set APPLE_PRIVATE_KEY="$(cat ~/Downloads/AuthKey_YYYYYYYYYY.p8)"
   ```

Without these, deleting an account still deletes everything; only the revocation is skipped.

## 7. Google Play

1. Create a Google Play Console account ($25 once). New personal accounts must verify their identity and an Android device before they can publish.
2. In the console, create the app (name, language, **App**, free or paid).
3. Build the store version:

   ```bash
   npx eas-cli@latest build --platform android --profile production
   ```

4. Download the `.aab` file from the build page and upload it in the console under **Testing → Closed testing**. Uploading by hand is the simplest way for the first release. (Later you can automate it with `npx eas-cli@latest submit --platform android`, which needs a Google service account key; `eas.json` is already set up to upload to the internal track as a draft.)
5. New personal accounts must run a closed test with **at least 12 testers for 14 days** before Google allows a public release. Invite testers by email from the same page and send them the opt-in link.
6. When the 14 days are done, apply for production access in the console.

## 8. Store listings and review

Follow [STORE-CHECKLIST.md](STORE-CHECKLIST.md). Before you submit to either store:

- Create a **reviewer account** (an email-and-password user, as in step 2.6). Sign in with it once, finish onboarding, and make it friends with your second tester account, so reviewers see a friend with needs. Give both stores this email and password in their "app access" / "sign-in information" fields.
- Read [MODERATION.md](MODERATION.md). Both stores expect reports of abuse to be handled within 24 hours.

On the App Store, uploading with `eas submit` only gets the build to TestFlight. Sending it for review is a button in App Store Connect once the listing is complete.

## Releasing updates

- **App changes:** raise `"version"` in `app.json` (for example `1.0.1`), build both platforms with `--profile production`, and upload as before. Build numbers increase automatically.
- **Database changes:** add a new file in `supabase/migrations/` (never edit one that has already been deployed), then `npm run deploy:db`.
- **Web pages:** `npm run deploy:web`.

## Working on the app yourself

- `npm run demo` needs nothing.
- For a phone with live reload, make a development build once (`npx eas-cli@latest build --platform android --profile development`), install it, then run `npm start`. The Expo Go app from the stores only supports the newest Expo version and cannot do Google sign-in, so do not rely on it.
- To try the real app (not the demo) as two people on your own computer, with no accounts anywhere:

  ```bash
  npm run db:start      # a complete Supabase on this computer
  npm run db:testers    # makes two tester accounts and prints the next command
  ```

  Run the command it prints (it is `npm run web` with the local server's address in front), then open the app in two windows that do not share a login: one normal and one private window, or two browsers. In each, choose **Tester sign-in** at the bottom of the first page, then **Sign in with a tester account**. Create a profile in each, add each other by username, and drag a bar in one window while watching the other. `npm run db:stop` when you are done.
- `npm run db:start` runs a complete Supabase on your computer without Docker, using the Supabase CLI's experimental "native" runtime. It downloads its parts into `~/.supabase` the first time. `npm run db:stop` stops it and keeps the data; `npx supabase stack destroy` removes the stack. Then `npm run test:db`, `npm run smoke` and the browser checks in `scripts/` run against it.

## If something does not work

| What you see | Likely cause |
|---|---|
| The app says it "isn't connected to a server" | `supabaseUrl` / `supabasePublishableKey` are empty in `app.json`, or the build was made before you filled them in |
| Sign-in with a tester account says the email or password is wrong | The user was created without **Auto Confirm User**, or in a different Supabase project |
| Google sign-in returns to the app but nothing happens | `vibecheck://**` is missing from Supabase's Redirect URLs |
| Google shows "redirect_uri_mismatch" | The redirect URI in the Google client does not exactly match `https://<your ref>.supabase.co/auth/v1/callback` |
| Sign in with Apple fails with an "audience" error | The bundle identifier is missing from **Client IDs** in Supabase's Apple provider |
| Friends' bars only update every 45 seconds | The live channel is not connecting. Run the `npm run smoke` command from step 2; if the line about private channels joining says FAIL, the database was not fully deployed (`npm run deploy:db`) |
| "Delete account" fails | The function is not deployed (`npm run deploy:function`). Its logs are under **Edge Functions → delete-account → Logs** |
